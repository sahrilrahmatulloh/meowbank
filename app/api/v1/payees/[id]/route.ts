import { authedRoute, json, methodNotAllowed, noContent, readJson } from "@/lib/server/http";
import { deletePayee, renamePayee } from "@/lib/server/payees";

type Context = RouteContext<"/api/v1/payees/[id]">;

/** Ubah nama panggilan. Body: { nickname }. */
export const PATCH = authedRoute<Context>(async (request, session, context) => {
  const { id } = await context.params;
  return json(await renamePayee(session, id, await readJson(request)));
});

export const DELETE = authedRoute<Context>(async (_request, session, context) => {
  const { id } = await context.params;
  await deletePayee(session, id);
  return noContent();
});

const notAllowed = methodNotAllowed("PATCH, DELETE");
export { notAllowed as GET, notAllowed as POST, notAllowed as PUT };
