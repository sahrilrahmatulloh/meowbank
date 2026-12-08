import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { SESSION_COOKIE } from "@/lib/config";
import { applyAccountDelay, authenticate, type Session } from "./auth";
import { ApiError } from "./errors";
import { applySlowNetwork } from "./practice";

/**
 * Sesi untuk halaman setelah login. Memakai logika yang sama dengan API (token di cookie),
 * jadi membuka halaman juga dihitung sebagai aktivitas. Di-cache per permintaan.
 */
export const requirePageSession = cache(async (): Promise<Session> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? null;
  let session: Session;
  try {
    session = await authenticate(token);
  } catch (error) {
    if (error instanceof ApiError && error.code === "SESSION_EXPIRED") redirect("/masuk?sesi=berakhir");
    if (error instanceof ApiError && error.code === "UNAUTHORIZED") redirect("/masuk");
    throw error;
  }
  await applyAccountDelay(session.username);
  // Jaringan lambat berlaku juga untuk halaman; error acak hanya untuk API (FR-09).
  await applySlowNetwork(session);
  return session;
});
