import { resetSandbox } from "@/lib/server/auth";
import { authedRoute, json, methodNotAllowed } from "@/lib/server/http";

export const POST = authedRoute(async (_request, session) => {
  const reset = await resetSandbox(session);
  return json({
    message: "Data sandbox sudah dikembalikan ke kondisi awal.",
    seedVersion: reset.seedVersion,
    resetAt: new Date().toISOString(),
  });
});

const notAllowed = methodNotAllowed("POST");
export { notAllowed as GET, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
