import { randomUUID } from "node:crypto";

import { apiLogin, bearer, expect, expectApiError, test } from "../support/fixtures";

test.describe("Notifikasi /api/v1/notifications", () => {
  let token: string;
  test.beforeEach(async ({ api }) => {
    token = await apiLogin(api, "kimi");
  });

  test("dua notifikasi awal belum dibaca", async ({ api }) => {
    const body = await (await api.get("/api/v1/notifications", { headers: bearer(token) })).json();
    expect(body.unreadCount).toBe(2);
    expect(body.data.map((n: { type: string }) => n.type)).toEqual(["WELCOME", "TIP"]);
  });

  test("transfer berhasil menambah notifikasi", async ({ api }) => {
    const transfer = await (
      await api.post("/api/v1/transfers", {
        headers: { ...bearer(token), "Idempotency-Key": randomUUID() },
        data: { accountNumber: "7701000002", amount: 150_000 },
      })
    ).json();
    const body = await (await api.get("/api/v1/notifications", { headers: bearer(token) })).json();
    expect(body.unreadCount).toBe(3);
    expect(body.data[0]).toMatchObject({
      type: "TRANSFER_OUT",
      title: "Transfer berhasil",
      message: `Rp150.000 terkirim ke Oyen Jingga. Ref ${transfer.reference}.`,
      read: false,
      transferId: transfer.id,
    });
  });

  test("tandai satu dibaca, lalu semua", async ({ api }) => {
    const first = await (await api.get("/api/v1/notifications", { headers: bearer(token) })).json();
    const read = await api.patch(`/api/v1/notifications/${first.data[0].id}`, { headers: bearer(token), data: { read: true } });
    expect((await read.json()).read).toBe(true);
    expect((await (await api.get("/api/v1/notifications", { headers: bearer(token) })).json()).unreadCount).toBe(1);

    const all = await (await api.post("/api/v1/notifications/read-all", { headers: bearer(token) })).json();
    expect(all.unreadCount).toBe(0);
  });

  test("validasi dan notifikasi tidak ada", async ({ api }) => {
    await expectApiError(await api.patch("/api/v1/notifications/ntf_welcome", { headers: bearer(token), data: { read: "ya" } }), 400, "VALIDATION_ERROR");
    await expectApiError(await api.patch("/api/v1/notifications/ntf_x", { headers: bearer(token), data: { read: true } }), 404, "NOTIFICATION_NOT_FOUND");
  });

  test("reset mengembalikan notifikasi awal", async ({ api }) => {
    await api.post("/api/v1/notifications/read-all", { headers: bearer(token) });
    await api.post("/api/v1/sandbox/reset", { headers: bearer(token) });
    expect((await (await api.get("/api/v1/notifications", { headers: bearer(token) })).json()).unreadCount).toBe(2);
  });
});
