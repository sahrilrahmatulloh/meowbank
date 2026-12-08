import { testExpireLoginLock, testExpireSession } from "@/lib/server/auth";
import { errors } from "@/lib/server/errors";
import { testExpireOtp } from "@/lib/server/otp";
import { getClientId, getToken, json, readJson, route } from "@/lib/server/http";
import { testHooksEnabled } from "@/lib/server/store";

/**
 * Hook khusus test otomatis repo ini, untuk mensimulasikan waktu berlalu tanpa menunggu.
 * Hanya aktif bila ENABLE_TEST_HOOKS=1 dan SANDBOX_STORE=memory; selain itu 404.
 */
export const POST = route(async (request) => {
  if (!testHooksEnabled()) throw errors.notFound();
  const body = (await readJson(request)) as { action?: string; username?: string; otpToken?: string };

  let ok = false;
  if (body.action === "expire-session") {
    const token = getToken(request);
    ok = token ? await testExpireSession(token) : false;
  } else if (body.action === "expire-otp" && body.otpToken) {
    ok = await testExpireOtp(body.otpToken);
  } else if (body.action === "expire-login-lock" && body.username) {
    ok = await testExpireLoginLock(getClientId(request), body.username);
  }
  if (!ok) throw errors.notFound();
  return json({ ok: true });
}, { rateLimit: false });
