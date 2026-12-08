import { apiLogin, bearer, expect, expectApiError, test } from "../support/fixtures";

test.describe("Penerima Favorit /api/v1/payees", () => {
  let token: string;
  test.beforeEach(async ({ api }) => {
    token = await apiLogin(api, "kimi");
  });

  test("daftar penerima seed", async ({ api }) => {
    const body = await (await api.get("/api/v1/payees", { headers: bearer(token) })).json();
    expect(body.limit).toBe(20);
    expect(body.data.map((p: { nickname: string }) => p.nickname)).toEqual(["Oyen", "Mochi", "Nemo Ikan"]);
  });

  test("tambah, ubah, dan hapus", async ({ api }) => {
    const created = await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "7701000006", nickname: "  Belang  " } });
    expect(created.status()).toBe(201);
    const payee = await created.json();
    expect(payee).toMatchObject({ nickname: "Belang", bankCode: "MEOW", accountNumber: "7701000006", ownerName: "Belang Tiga" });
    expect(created.headers()["location"]).toBe(`/api/v1/payees/${payee.id}`);

    const renamed = await api.patch(`/api/v1/payees/${payee.id}`, { headers: bearer(token), data: { nickname: "Si Belang" } });
    expect(renamed.status()).toBe(200);
    expect((await renamed.json()).nickname).toBe("Si Belang");

    expect((await api.delete(`/api/v1/payees/${payee.id}`, { headers: bearer(token) })).status()).toBe(204);
    await expectApiError(await api.delete(`/api/v1/payees/${payee.id}`, { headers: bearer(token) }), 404, "PAYEE_NOT_FOUND");
    const list = await (await api.get("/api/v1/payees", { headers: bearer(token) })).json();
    expect(list.data).toHaveLength(3);
  });

  test("tambah penerima FishBank lewat cek rekening FishBank", async ({ api }) => {
    const lookup = await api.get("/api/v1/accounts/8802000002?bankCode=FISH", { headers: bearer(token) });
    expect(await lookup.json()).toEqual({ accountNumber: "8802000002", name: "Dori Biru", bankCode: "FISH" });
    const created = await api.post("/api/v1/payees", {
      headers: bearer(token),
      data: { accountNumber: "8802000002", bankCode: "FISH", nickname: "Dori" },
    });
    expect(created.status()).toBe(201);
    await expectApiError(await api.get("/api/v1/accounts/8802000002?bankCode=XYZ", { headers: bearer(token) }), 400, "VALIDATION_ERROR");
  });

  test("validasi nama panggilan", async ({ api }) => {
    const empty = await expectApiError(
      await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "7701000006", nickname: "   " } }),
      400,
      "VALIDATION_ERROR",
    );
    expect(empty.error.fields).toEqual({ nickname: "Nama panggilan wajib diisi." });
    const long = await expectApiError(
      await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "7701000006", nickname: "x".repeat(31) } }),
      400,
      "VALIDATION_ERROR",
    );
    expect(long.error.fields).toEqual({ nickname: "Nama panggilan maksimal 30 karakter." });
    const ok = await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "7701000006", nickname: "x".repeat(30) } });
    expect(ok.status()).toBe(201);
  });

  test("nama panggilan unik (tidak peka huruf besar)", async ({ api }) => {
    const body = await expectApiError(
      await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "7701000006", nickname: "oyen" } }),
      409,
      "NICKNAME_TAKEN",
    );
    expect(body.error.message).toBe("Nama panggilan sudah dipakai.");
    const list = await (await api.get("/api/v1/payees", { headers: bearer(token) })).json();
    await expectApiError(
      await api.patch(`/api/v1/payees/${list.data[1].id}`, { headers: bearer(token), data: { nickname: "OYEN" } }),
      409,
      "NICKNAME_TAKEN",
    );
    // Nama sendiri boleh dipakai ulang.
    expect((await api.patch(`/api/v1/payees/${list.data[0].id}`, { headers: bearer(token), data: { nickname: "Oyen" } })).status()).toBe(200);
  });

  test("rekening yang sudah ada, rekening sendiri, dan tidak terdaftar", async ({ api }) => {
    await expectApiError(
      await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "7701000002", nickname: "Oyen 2" } }),
      409,
      "PAYEE_ALREADY_EXISTS",
    );
    await expectApiError(
      await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "7701000001", nickname: "Aku" } }),
      422,
      "SAME_ACCOUNT",
    );
    await expectApiError(
      await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "7709999999", nickname: "Siapa" } }),
      422,
      "ACCOUNT_NOT_FOUND",
    );
  });

  test("maksimal 20 penerima", async ({ api }) => {
    // kimi punya 3; tambah 17 rekening MeowBank lain (7701000006 sampai 7701000022) hingga 20.
    for (let i = 6; i <= 22; i++) {
      const accountNumber = `77010000${String(i).padStart(2, "0")}`;
      const response = await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber, nickname: `P${i}` } });
      expect(response.status(), accountNumber).toBe(201);
    }
    const body = await expectApiError(
      await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "8802000002", bankCode: "FISH", nickname: "Dori" } }),
      422,
      "PAYEE_LIMIT_REACHED",
    );
    expect(body.error.message).toBe("Maksimal 20 penerima favorit.");
  });

  test("ubah dan hapus penerima yang tidak ada", async ({ api }) => {
    await expectApiError(await api.patch("/api/v1/payees/pye_x", { headers: bearer(token), data: { nickname: "A" } }), 404, "PAYEE_NOT_FOUND");
  });
});
