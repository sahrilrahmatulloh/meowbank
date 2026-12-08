import "server-only";

import { SANDBOX_TTL_SECONDS } from "@/lib/config";
import type { Session } from "./auth";

/** Bentuk respons `GET /api/v1/me`, dipakai API dan halaman web. */
export function toMe(session: Session) {
  const { profile, balance } = session.data;
  return {
    username: session.username,
    name: profile.name,
    accountNumber: profile.accountNumber,
    email: profile.email,
    phone: profile.phone,
    balance,
    sandbox: {
      id: session.sandboxId,
      seedVersion: session.seedVersion,
      createdAt: new Date(session.createdAt).toISOString(),
      expiresAt: new Date(session.lastActivityAt + SANDBOX_TTL_SECONDS * 1000).toISOString(),
    },
  };
}

export type Me = ReturnType<typeof toMe>;
