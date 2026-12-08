import { authedRoute, json, methodNotAllowed, noContent, readJson } from "@/lib/server/http";
import { deletePayee, findPayee, renamePayee } from "@/lib/server/payees";

type Context = RouteContext<"/api/v1/payees/[id]">;

/** Detail satu penerima (AUD-05): tujuan header Location dari POST /payees. */
export const GET = authedRoute<Context>(async (_request, session, context) => {
  const { id } = await context.params;
  return json(findPayee(session, id));
});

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

const notAllowed = methodNotAllowed("GET, PATCH, DELETE");
export { notAllowed as POST, notAllowed as PUT };
