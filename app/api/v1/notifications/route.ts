import { authedRoute, json, methodNotAllowed } from "@/lib/server/http";
import { listNotifications } from "@/lib/server/notifications";

/** Notifikasi, terbaru dulu, beserta jumlah yang belum dibaca. */
export const GET = authedRoute(async (_request, session) => json(listNotifications(session)));

const notAllowed = methodNotAllowed("GET");
export { notAllowed as POST, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
