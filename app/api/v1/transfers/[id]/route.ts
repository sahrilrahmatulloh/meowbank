import { getTransfer } from "@/lib/server/banking";
import { authedRoute, json, methodNotAllowed } from "@/lib/server/http";

export const GET = authedRoute<RouteContext<"/api/v1/transfers/[id]">>(async (_request, session, context) => {
  const { id } = await context.params;
  return json(getTransfer(session, id));
});

const notAllowed = methodNotAllowed("GET");
export { notAllowed as POST, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
