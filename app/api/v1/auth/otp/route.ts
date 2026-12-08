import { completeOtpLogin } from "@/lib/server/auth";
import { methodNotAllowed, readJson, route, sessionResponse } from "@/lib/server/http";

/** Langkah kedua login akun OTP. Body: { otpToken, code }. Berhasil: sama dengan login biasa. */
export const POST = route(async (request) => {
  const result = await completeOtpLogin(await readJson(request));
  if (result.kind !== "session") throw new Error("OTP login harus menghasilkan sesi");
  return sessionResponse(request, result);
});

const notAllowed = methodNotAllowed("POST");
export { notAllowed as GET, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
