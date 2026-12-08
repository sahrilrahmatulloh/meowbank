import { authedRoute, json } from "@/lib/server/http";
import { toMe } from "@/lib/server/views";

export const GET = authedRoute(async (_request, session) => json(toMe(session)));
