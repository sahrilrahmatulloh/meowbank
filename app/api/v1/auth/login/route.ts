import { SESSION_COOKIE, SESSION_IDLE_SECONDS } from "@/lib/config";
import { login } from "@/lib/server/auth";
import { getClientId, isSecureRequest, json, methodNotAllowed, readJson, route } from "@/lib/server/http";

export const POST = route(async (request) => {
  const result = await login(await readJson(request), getClientId(request));

  if (result.kind === "otp-required") {
    return json({
      otpRequired: true,
      message: "Akun ini butuh verifikasi OTP. Fitur OTP segera hadir.",
    });
  }

  const response = json({
    token: result.token,
    tokenType: "Bearer",
    expiresIn: SESSION_IDLE_SECONDS,
    user: { username: result.session.username, name: result.session.data.profile.name },
  });
  // Cookie untuk antarmuka web; klien API memakai header Authorization.
  response.cookies.set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
  });
  return response;
});

const notAllowed = methodNotAllowed("POST");
export { notAllowed as GET, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
