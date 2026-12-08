import { apiLogin, bearer, expect, expectApiError, test } from "../support/fixtures";

const wibDaysAgo = (n: number) => new Date(Date.now() + 7 * 3600_000 - n * 86_400_000).toISOString().slice(0, 10);

test("AUD-05: Location dari POST /payees bisa dibaca dengan GET", async ({ api }) => {
  const token = await apiLogin(api, "kimi");
  const created = await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "7701000006", nickname: "Belang" } });
  const location = created.headers()["location"];
  const detail = await api.get(location, { headers: bearer(token) });
  expect(detail.status()).toBe(200);
  expect(await detail.json()).toEqual(await created.json());
  await expectApiError(await api.get("/api/v1/payees/pye_tidak-ada", { headers: bearer(token) }), 404, "PAYEE_NOT_FOUND");
});

test("AUD-07: tanggal setelah hari ini ditolak", async ({ api }) => {
  const token = await apiLogin(api, "kimi");
  const tomorrow = wibDaysAgo(-1);
  const body = await expectApiError(await api.get(`/api/v1/transactions?to=${tomorrow}`, { headers: bearer(token) }), 400, "VALIDATION_ERROR");
  expect(body.error.fields).toEqual({ to: "Tanggal tidak boleh setelah hari ini." });
  const fromBody = await expectApiError(await api.get(`/api/v1/transactions?from=${tomorrow}`, { headers: bearer(token) }), 400, "VALIDATION_ERROR");
  expect(fromBody.error.fields).toEqual({ from: "Tanggal tidak boleh setelah hari ini." });
  expect((await api.get(`/api/v1/transactions?to=${wibDaysAgo(0)}`, { headers: bearer(token) })).status()).toBe(200);
});

test("AUD-13: nominal 0 atau negatif adalah error validasi", async ({ api }) => {
  const token = await apiLogin(api, "kimi");
  const body = await expectApiError(
    await api.post("/api/v1/transfers", {
      headers: { ...bearer(token), "Idempotency-Key": crypto.randomUUID() },
      data: { accountNumber: "7701000002", amount: 0 },
    }),
    400,
    "VALIDATION_ERROR",
  );
  expect(body.error.fields).toEqual({ amount: "Nominal harus lebih dari 0." });
});
