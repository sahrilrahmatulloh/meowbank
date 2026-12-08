import { apiLogin, bearer, expect, expectApiError, test } from "../support/fixtures";

interface Tx {
  id: string;
  reference: string;
  type: "credit" | "debit";
  amount: number;
  description: string;
  balanceAfter: number;
  createdAt: string;
}

const wibDate = (iso: string) => new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 10);
const daysAgo = (n: number) => wibDate(new Date(Date.now() - n * 86_400_000).toISOString());

test.describe("GET /api/v1/transactions", () => {
  let token: string;
  test.beforeEach(async ({ api }) => {
    token = await apiLogin(api, "kimi");
  });

  test("halaman pertama: 10 baris, terbaru dulu, dari sekitar 40 transaksi seed", async ({ api }) => {
    const response = await api.get("/api/v1/transactions", { headers: bearer(token) });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.pagination).toEqual({ page: 1, pageSize: 10, totalItems: 40, totalPages: 4 });
    expect(body.data).toHaveLength(10);
    const dates = (body.data as Tx[]).map((t) => t.createdAt);
    expect(dates).toEqual([...dates].sort().reverse());
    // Transaksi terbaru punya saldo akhir = saldo sekarang.
    expect(body.data[0].balanceAfter).toBe(62_500_000);
    expect(body.data[0]).toMatchObject({ reference: expect.stringMatching(/^MB\d{10}$/), type: expect.stringMatching(/credit|debit/) });
  });

  test("seed sama setiap login dan semua dalam 90 hari terakhir", async ({ api }) => {
    const other = await apiLogin(api, "kimi");
    const a = await (await api.get("/api/v1/transactions?pageSize=50", { headers: bearer(token) })).json();
    const b = await (await api.get("/api/v1/transactions?pageSize=50", { headers: bearer(other) })).json();
    const strip = (list: Tx[]) => list.map(({ reference, type, amount, description, balanceAfter }) => ({ reference, type, amount, description, balanceAfter }));
    expect(strip(a.data)).toEqual(strip(b.data));
    for (const tx of a.data as Tx[]) {
      expect(wibDate(tx.createdAt) >= daysAgo(89)).toBe(true);
      expect(Date.parse(tx.createdAt)).toBeLessThan(Date.now());
    }
  });

  test("saldo akhir konsisten dengan urutan transaksi", async ({ api }) => {
    const { data } = await (await api.get("/api/v1/transactions?pageSize=50", { headers: bearer(token) })).json();
    for (let i = 0; i < data.length - 1; i++) {
      const newer = data[i] as Tx;
      const older = data[i + 1] as Tx;
      const delta = newer.type === "credit" ? newer.amount : -newer.amount;
      expect(older.balanceAfter + delta).toBe(newer.balanceAfter);
    }
  });

  test("pagination halaman terakhir dan di luar jangkauan", async ({ api }) => {
    const last = await (await api.get("/api/v1/transactions?page=4", { headers: bearer(token) })).json();
    expect(last.data).toHaveLength(10);
    const beyond = await (await api.get("/api/v1/transactions?page=5", { headers: bearer(token) })).json();
    expect(beyond.data).toEqual([]);
    expect(beyond.pagination.totalPages).toBe(4);
  });

  test("filter jenis masuk dan keluar", async ({ api }) => {
    const credit = await (await api.get("/api/v1/transactions?type=credit&pageSize=50", { headers: bearer(token) })).json();
    const debit = await (await api.get("/api/v1/transactions?type=debit&pageSize=50", { headers: bearer(token) })).json();
    expect(credit.data.every((t: Tx) => t.type === "credit")).toBe(true);
    expect(debit.data.every((t: Tx) => t.type === "debit")).toBe(true);
    expect(credit.pagination.totalItems + debit.pagination.totalItems).toBe(40);
    expect(credit.filters.type).toBe("credit");
  });

  test("pencarian keterangan tidak peka huruf besar", async ({ api }) => {
    const body = await (await api.get("/api/v1/transactions?q=GAJI", { headers: bearer(token) })).json();
    expect(body.pagination.totalItems).toBe(3);
    expect(body.data.every((t: Tx) => t.description.includes("Gaji"))).toBe(true);
  });

  test("filter rentang tanggal menyertakan hari pertama dan terakhir", async ({ api }) => {
    const all = (await (await api.get("/api/v1/transactions?pageSize=50", { headers: bearer(token) })).json()).data as Tx[];
    const from = daysAgo(30);
    const to = daysAgo(10);
    const expected = all.filter((t) => wibDate(t.createdAt) >= from && wibDate(t.createdAt) <= to);
    const body = await (await api.get(`/api/v1/transactions?from=${from}&to=${to}&pageSize=50`, { headers: bearer(token) })).json();
    expect(body.data.map((t: Tx) => t.id)).toEqual(expected.map((t) => t.id));
    // Hari ke-10 (transaksi "Transfer dari Oyen") dan hari ke-25 (gaji) termasuk.
    expect(expected.some((t) => wibDate(t.createdAt) === to)).toBe(true);
  });

  test("hanya tanggal awal: tanggal akhir otomatis hari ini", async ({ api }) => {
    const from = daysAgo(5);
    const body = await (await api.get(`/api/v1/transactions?from=${from}`, { headers: bearer(token) })).json();
    expect(body.filters).toMatchObject({ from, to: daysAgo(0) });
  });

  const invalid: [string, string][] = [
    ["from=2026-13-01", "from"],
    ["to=kemarin", "to"],
    [`from=${daysAgo(1)}&to=${daysAgo(5)}`, "from"],
    [`from=${daysAgo(90)}&to=${daysAgo(0)}`, "to"],
    ["type=masuk", "type"],
    ["page=0", "page"],
    ["page=abc", "page"],
    ["pageSize=51", "pageSize"],
    [`q=${"x".repeat(51)}`, "q"],
  ];
  for (const [query, field] of invalid) {
    test(`validasi ${query.slice(0, 40)}`, async ({ api }) => {
      const body = await expectApiError(await api.get(`/api/v1/transactions?${query}`, { headers: bearer(token) }), 400, "VALIDATION_ERROR");
      expect(Object.keys(body.error.fields ?? {})).toContain(field);
    });
  }

  test("rentang tepat 90 hari diterima", async ({ api }) => {
    const response = await api.get(`/api/v1/transactions?from=${daysAgo(89)}&to=${daysAgo(0)}`, { headers: bearer(token) });
    expect(response.status()).toBe(200);
    expect((await response.json()).pagination.totalItems).toBe(40);
  });
});

// Di luar blok di atas: context `api` di sana sudah membawa cookie sesi dari login.
test("GET /api/v1/transactions butuh login", async ({ api }) => {
  await expectApiError(await api.get("/api/v1/transactions"), 401, "UNAUTHORIZED");
});
