import "server-only";

import { SANDBOX_TTL_SECONDS } from "@/lib/config";
import { avatarUrl } from "@/lib/demo-accounts";
import { DAILY_TRANSFER_LIMIT } from "@/lib/transfer-rules";
import type { Session } from "./auth";
import { dailyTransferUsed } from "./banking";

/** Bentuk respons `GET /api/v1/me`, dipakai API dan halaman web. */
export function toMe(session: Session) {
  const { profile, balance } = session.data;
  const used = dailyTransferUsed(session);
  return {
    username: session.username,
    name: profile.name,
    accountNumber: profile.accountNumber,
    email: profile.email,
    phone: profile.phone,
    avatarUrl: avatarUrl(session.username),
    balance,
    dailyTransfer: { limit: DAILY_TRANSFER_LIMIT, used, remaining: Math.max(0, DAILY_TRANSFER_LIMIT - used) },
    sandbox: {
      id: session.sandboxId,
      seedVersion: session.seedVersion,
      createdAt: new Date(session.createdAt).toISOString(),
      expiresAt: new Date(session.lastActivityAt + SANDBOX_TTL_SECONDS * 1000).toISOString(),
    },
  };
}

export type Me = ReturnType<typeof toMe>;
