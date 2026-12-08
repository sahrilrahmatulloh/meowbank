import { authedRoute, json, methodNotAllowed, readJson } from "@/lib/server/http";
import { setNotificationRead } from "@/lib/server/notifications";

/** Tandai dibaca atau belum. Body: { read: true | false }. */
export const PATCH = authedRoute<RouteContext<"/api/v1/notifications/[id]">>(async (request, session, context) => {
  const { id } = await context.params;
  return json(await setNotificationRead(session, id, await readJson(request)));
});

const notAllowed = methodNotAllowed("PATCH");
export { notAllowed as GET, notAllowed as POST, notAllowed as PUT, notAllowed as DELETE };
