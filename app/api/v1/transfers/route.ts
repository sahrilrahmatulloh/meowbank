import { createTransfer } from "@/lib/server/banking";
import { authedRoute, json, methodNotAllowed, readJson } from "@/lib/server/http";

/**
 * Buat transfer. Header `Idempotency-Key` wajib: kunci yang sama dengan data yang sama
 * mengembalikan transfer yang sudah ada (200, `Idempotent-Replayed: true`) tanpa memotong saldo lagi.
 */
export const POST = authedRoute(async (request, session) => {
  const body = await readJson(request);
  const { transfer, replayed } = await createTransfer(session, body, request.headers.get("idempotency-key"));
  return json(transfer, replayed ? 200 : 201, {
    Location: `/api/v1/transfers/${transfer.id}`,
    "Idempotent-Replayed": String(replayed),
  });
});

const notAllowed = methodNotAllowed("POST");
export { notAllowed as GET, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
