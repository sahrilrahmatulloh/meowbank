import { authedRoute, json, methodNotAllowed, readJson } from "@/lib/server/http";
import { addPayee, listPayees } from "@/lib/server/payees";

export const GET = authedRoute(async (_request, session) => json(listPayees(session)));

/** Tambah penerima: rekening dicek dulu (FR-07). Body: { accountNumber, bankCode?, nickname }. */
export const POST = authedRoute(async (request, session) => {
  const payee = await addPayee(session, await readJson(request));
  return json(payee, 201, { Location: `/api/v1/payees/${payee.id}` });
});

const notAllowed = methodNotAllowed("GET, POST");
export { notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
