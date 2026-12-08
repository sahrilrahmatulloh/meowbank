import "server-only";

import { NextResponse, type NextRequest } from "next/server";

import { CLIENT_COOKIE, CLIENT_ID_HEADER, SESSION_COOKIE, SESSION_IDLE_SECONDS } from "@/lib/config";
import { applyAccountDelay, authenticate, type LoginResult, type Session } from "./auth";
import { ApiError, errors } from "./errors";
import { applyRandomError, applySlowNetwork } from "./practice";
import { clientIp, enforceRateLimit } from "./rate-limit";
import { StoreNotConfiguredError } from "./store";

const NO_STORE = { "Cache-Control": "no-store" };

export function json(body: unknown, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

export function noContent() {
  return new NextResponse(null, { status: 204, headers: NO_STORE });
}

export function errorResponse(error: unknown) {
  if (error instanceof ApiError) return json(error.toBody(), error.status, error.headers);
  if (error instanceof StoreNotConfiguredError) return errorResponse(errors.serviceUnavailable());
  console.error("[meowbank] Error tak terduga:", error);
  return json({ error: { code: "INTERNAL_ERROR", message: "Terjadi kesalahan di server. Coba lagi nanti." } }, 500);
}

/**
 * Membungkus Route Handler agar setiap error keluar dengan format seragam (FR-10),
 * dan menerapkan rate limit (AUD-04) kecuali `rateLimit: false`.
 */
export function route<C>(handler: (request: NextRequest, context: C) => Promise<Response>, options: { rateLimit?: boolean } = {}) {
  return async (request: NextRequest, context: C) => {
    try {
      if (options.rateLimit !== false) await enforceRateLimit(request);
      return await handler(request, context);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export async function readJson(request: NextRequest): Promise<unknown> {
  const text = await request.text();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw errors.invalidJson();
  }
}

/**
 * Token dari header `Authorization: Bearer <token>`; bila tidak ada, dari cookie sesi
 * yang dipasang saat login lewat web. Header yang ada tetapi salah format ditolak.
 */
export function getToken(request: NextRequest): string | null {
  const header = request.headers.get("authorization");
  if (header !== null) {
    const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
    if (!match) throw errors.unauthorized();
    return match[1];
  }
  return request.cookies.get(SESSION_COOKIE)?.value ?? null;
}

const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;

/**
 * Identitas klien untuk kunci login: header `X-Client-Id`, lalu cookie `mb_client`
 * (dipasang proxy untuk browser), lalu alamat IP.
 */
export function getClientId(request: NextRequest): string {
  const header = request.headers.get(CLIENT_ID_HEADER);
  if (header && CLIENT_ID_PATTERN.test(header)) return `h:${header}`;
  const cookie = request.cookies.get(CLIENT_COOKIE)?.value;
  if (cookie && CLIENT_ID_PATTERN.test(cookie)) return `c:${cookie}`;
  return `ip:${clientIp(request)}`;
}

export function isSecureRequest(request: NextRequest) {
  return request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
}

/**
 * Route Handler yang butuh login. Akun lambat dan Mode Latihan (jaringan lambat, error acak)
 * diterapkan di sini, setelah token valid. `practice: false` untuk endpoint pengaturan Mode Latihan
 * sendiri, agar mode itu selalu bisa dimatikan dengan cepat.
 */
export function authedRoute<C>(
  handler: (request: NextRequest, session: Session, context: C) => Promise<Response>,
  options: { practice?: boolean } = {},
) {
  return route<C>(async (request, context) => {
    const session = await authenticate(getToken(request));
    await applyAccountDelay(session.username);
    if (options.practice !== false) {
      await applySlowNetwork(session);
      applyRandomError(session);
    }
    return handler(request, session, context);
  });
}

/**
 * Jawaban 405 berformat seragam untuk method yang tidak didukung.
 * Pakai: `const notAllowed = methodNotAllowed("GET"); export { notAllowed as POST, ... };`
 */
export function methodNotAllowed(allow: string) {
  return async () => errorResponse(errors.methodNotAllowed(allow));
}

/** Respons login berhasil: token Bearer untuk klien API, cookie httpOnly untuk web. Dipakai login dan OTP. */
export function sessionResponse(request: NextRequest, result: Extract<LoginResult, { kind: "session" }>) {
  const response = json({
    token: result.token,
    tokenType: "Bearer",
    expiresIn: SESSION_IDLE_SECONDS,
    user: { username: result.session.username, name: result.session.data.profile.name },
  });
  response.cookies.set(SESSION_COOKIE, result.token, { httpOnly: true, sameSite: "lax", secure: isSecureRequest(request), path: "/" });
  return response;
}
