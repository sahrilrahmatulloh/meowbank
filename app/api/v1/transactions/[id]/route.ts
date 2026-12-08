import { getTransaction } from "@/lib/server/banking";
import { authedRoute, json, methodNotAllowed } from "@/lib/server/http";

/** Detail satu transaksi mutasi (AUD-14). */
export const GET = authedRoute<RouteContext<"/api/v1/transactions/[id]">>(async (_request, session, context) => {
  const { id } = await context.params;
  return json(getTransaction(session, id));
});

const notAllowed = methodNotAllowed("GET");
export { notAllowed as POST, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
