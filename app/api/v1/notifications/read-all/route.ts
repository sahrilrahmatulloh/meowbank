import { authedRoute, json, methodNotAllowed } from "@/lib/server/http";
import { markAllNotificationsRead } from "@/lib/server/notifications";

export const POST = authedRoute(async (_request, session) => json(await markAllNotificationsRead(session)));

const notAllowed = methodNotAllowed("POST");
export { notAllowed as GET, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
