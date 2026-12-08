import { errors } from "@/lib/server/errors";
import { json, methodNotAllowed, readJson, route } from "@/lib/server/http";
import { OTP_MESSAGE, resendOtp } from "@/lib/server/otp";

/** Kirim ulang OTP (login atau transfer): kode berlaku 60 detik lagi. Body: { otpToken }. */
export const POST = route(async (request) => {
  const body = (await readJson(request)) as { otpToken?: unknown };
  if (typeof body?.otpToken !== "string" || !body.otpToken.trim()) throw errors.validation({ otpToken: "otpToken wajib diisi." });
  return json({ ...(await resendOtp(body.otpToken.trim())), message: OTP_MESSAGE });
});

const notAllowed = methodNotAllowed("POST");
export { notAllowed as GET, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
