import { SESSION_COOKIE } from "@/lib/config";
import { applyAccountDelay, logout } from "@/lib/server/auth";
import { errors } from "@/lib/server/errors";
import { getToken, methodNotAllowed, noContent, route } from "@/lib/server/http";

// Keluar juga berlaku untuk sesi yang sudah berakhir, agar sandboxnya ikut terhapus.
export const POST = route(async (request) => {
  const removed = await logout(getToken(request));
  if (!removed) throw errors.unauthorized();
  await applyAccountDelay(removed.username);
  const response = noContent();
  response.cookies.delete(SESSION_COOKIE);
  return response;
});

const notAllowed = methodNotAllowed("POST");
export { notAllowed as GET, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
