import { authedRoute, json, methodNotAllowed } from "@/lib/server/http";
import { toMe } from "@/lib/server/views";

export const GET = authedRoute(async (_request, session) => json(toMe(session)));

const notAllowed = methodNotAllowed("GET");
export { notAllowed as POST, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
