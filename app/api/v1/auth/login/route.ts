import { login } from "@/lib/server/auth";
import { getClientId, json, methodNotAllowed, readJson, route, sessionResponse } from "@/lib/server/http";
import { OTP_MESSAGE } from "@/lib/server/otp";

export const POST = route(async (request) => {
  const result = await login(await readJson(request), getClientId(request));

  // Akun OTP (mochi): lanjutkan ke POST /api/v1/auth/otp dengan otpToken ini (FR-03).
  if (result.kind === "otp-required") {
    const { otpToken, expiresIn, expiresAt } = result;
    return json({ otpRequired: true, otpToken, expiresIn, expiresAt, message: OTP_MESSAGE });
  }
  return sessionResponse(request, result);
});

const notAllowed = methodNotAllowed("POST");
export { notAllowed as GET, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
