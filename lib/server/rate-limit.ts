import "server-only";

import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/lib/config";
import { errors } from "./errors";
import { getStore } from "./store";

/**
 * Rate limit per IP dan per token (PRD 5.3, AUD-04): jendela tetap 1 menit.
 * Bawaan 60 permintaan per menit; `RATE_LIMIT_PER_MINUTE` mengubahnya (test memakai angka lebih besar).
 */
export function rateLimitPerMinute(): number {
  return Number(process.env.RATE_LIMIT_PER_MINUTE) || 60;
}

const hash = (value: string) => createHash("sha256").update(value).digest("hex").slice(0, 32);

/** IP klien. Di Vercel, `x-forwarded-for` diisi ulang oleh Vercel sehingga tidak bisa dipalsukan klien. */
export function clientIp(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

function tokenOf(request: NextRequest): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization")?.trim() ?? "");
  return match?.[1] ?? request.cookies.get(SESSION_COOKIE)?.value ?? null;
}

export async function enforceRateLimit(request: NextRequest) {
  const limit = rateLimitPerMinute();
  const now = Date.now();
  const window = Math.floor(now / 60_000);
  const keys = [`mb:rl:ip:${hash(clientIp(request))}:${window}`];
  const token = tokenOf(request);
  if (token) keys.push(`mb:rl:tk:${hash(token)}:${window}`);

  const store = getStore();
  const counts = await Promise.all(keys.map((key) => store.incr(key, 70)));
  if (counts.some((count) => count > limit)) {
    const retryAfter = Math.max(1, Math.ceil((60_000 - (now % 60_000)) / 1000));
    throw errors.rateLimited(retryAfter, limit);
  }
}
