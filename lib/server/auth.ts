import "server-only";

import { createHash, randomBytes, randomUUID } from "node:crypto";

import {
  LOGIN_LOCK_SECONDS,
  MAX_FAILED_LOGINS,
  SANDBOX_TTL_SECONDS,
  SESSION_IDLE_SECONDS,
  SLOW_ACCOUNT_DELAY_MS,
  DEMO_PASSWORD,
} from "@/lib/config";
import { findDemoAccount } from "@/lib/demo-accounts";
import { errors, type FieldErrors } from "./errors";
import { createSeed, DEFAULT_PRACTICE_SETTINGS, SEED_VERSION, type SandboxData } from "./seed";
import { getStore } from "./store";

/**
 * Satu login = satu sesi = satu sandbox baru dari seed (PRD Bagian 4).
 * Disimpan sebagai satu kunci agar setiap permintaan cukup satu baca dan satu tulis.
 */
export interface SessionRecord {
  sandboxId: string;
  username: string;
  clientId: string;
  seedVersion: string;
  createdAt: number;
  lastActivityAt: number;
  /** Ditandai saat sesi terdeteksi melewati batas tanpa aktivitas. */
  expired?: boolean;
  data: SandboxData;
}

export interface Session extends SessionRecord {
  key: string;
}

interface LoginLock {
  failures: number;
  lockedUntil?: number;
}

/** Status percobaan login per klien, per username ("dalam sesinya", FR-02). */
interface ClientRecord {
  logins: Record<string, LoginLock>;
}

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
// Token tidak pernah disimpan mentah: kunci Redis memakai hash-nya.
const sessionKey = (token: string) => `mb:session:${hash(token)}`;
const clientKey = (clientId: string) => `mb:client:${hash(clientId)}`;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Akun `mendung` lambat di setiap aksi. */
export async function applyAccountDelay(username: string) {
  if (findDemoAccount(username)?.behavior === "slow") await sleep(SLOW_ACCOUNT_DELAY_MS);
}

export function validateLogin(body: unknown): { username: string; password: string } {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const username = typeof input.username === "string" ? input.username.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const fields: FieldErrors = {};
  if (!username) fields.username = "Username wajib diisi.";
  if (!password) fields.password = "Password wajib diisi.";
  if (Object.keys(fields).length > 0) throw errors.validation(fields);
  return { username: username.toLowerCase(), password };
}

export type LoginResult =
  | { kind: "session"; token: string; session: SessionRecord }
  | { kind: "otp-required"; username: string };

export async function login(body: unknown, clientId: string): Promise<LoginResult> {
  const { username, password } = validateLogin(body);
  const account = findDemoAccount(username);
  if (!account) throw errors.invalidCredentials();

  await applyAccountDelay(username);
  if (account.behavior === "locked") throw errors.accountLocked();

  const store = getStore();
  const cKey = clientKey(clientId);
  const client = (await store.get<ClientRecord>(cKey)) ?? { logins: {} };
  const now = Date.now();
  const lock = client.logins[username] ?? { failures: 0 };

  if (lock.lockedUntil && lock.lockedUntil > now) {
    throw errors.loginTemporarilyLocked((lock.lockedUntil - now) / 1000);
  }

  if (password !== DEMO_PASSWORD) {
    const failures = (lock.lockedUntil ? 0 : lock.failures) + 1;
    if (failures >= MAX_FAILED_LOGINS) {
      client.logins[username] = { failures: 0, lockedUntil: now + LOGIN_LOCK_SECONDS * 1000 };
      await store.set(cKey, client, SANDBOX_TTL_SECONDS);
      throw errors.loginTemporarilyLocked(LOGIN_LOCK_SECONDS);
    }
    client.logins[username] = { failures };
    await store.set(cKey, client, SANDBOX_TTL_SECONDS);
    throw errors.invalidCredentials();
  }

  if (client.logins[username]) {
    delete client.logins[username];
    await store.set(cKey, client, SANDBOX_TTL_SECONDS);
  }

  // OTP dikerjakan di Tahap 3 (FR-03); untuk sekarang login mochi berhenti di sini.
  if (account.behavior === "otp") return { kind: "otp-required", username };

  const token = randomBytes(32).toString("base64url");
  const session: SessionRecord = {
    sandboxId: `sbx_${randomUUID()}`,
    username,
    clientId,
    seedVersion: SEED_VERSION,
    createdAt: now,
    lastActivityAt: now,
    data: createSeed(username),
  };
  await store.set(sessionKey(token), session, SANDBOX_TTL_SECONDS);
  return { kind: "session", token, session };
}

/**
 * Memeriksa token dan mencatat aktivitas. Sesi tanpa aktivitas lebih dari 30 menit
 * ditandai berakhir dan ditolak dengan SESSION_EXPIRED.
 */
export async function authenticate(token: string | null): Promise<Session> {
  if (!token) throw errors.unauthorized();
  const store = getStore();
  const key = sessionKey(token);
  const record = await store.get<SessionRecord>(key);
  if (!record) throw errors.unauthorized();

  const now = Date.now();
  if (record.expired || now - record.lastActivityAt > SESSION_IDLE_SECONDS * 1000) {
    if (!record.expired) await store.set(key, { ...record, expired: true }, SANDBOX_TTL_SECONDS);
    throw errors.sessionExpired();
  }

  const updated: SessionRecord = { ...record, lastActivityAt: now, data: normalizeData(record.data) };
  await store.set(key, updated, SANDBOX_TTL_SECONDS);
  return { ...updated, key };
}

/** Sesi yang dibuat sebelum field baru ditambahkan tetap bisa dipakai. */
function normalizeData(data: SandboxData): SandboxData {
  return {
    ...data,
    transfers: data.transfers ?? [],
    idempotency: data.idempotency ?? {},
    nextSequence: data.nextSequence ?? 1001,
    notifications: data.notifications ?? [],
    settings: data.settings ?? { ...DEFAULT_PRACTICE_SETTINGS },
  };
}

export async function saveSession(session: Session) {
  const { key, ...record } = session;
  await getStore().set(key, record, SANDBOX_TTL_SECONDS);
}

/** Menghapus sesi beserta sandboxnya. Mengembalikan false bila token tidak dikenal. */
export async function logout(token: string | null): Promise<SessionRecord | null> {
  if (!token) return null;
  const store = getStore();
  const key = sessionKey(token);
  const record = await store.get<SessionRecord>(key);
  if (!record) return null;
  await store.del(key);
  return record;
}

/** Reset data (FR-08): sandbox kembali ke seed dan kunci login klien ini dibuka. */
export async function resetSandbox(session: Session): Promise<Session> {
  const reset: Session = { ...session, seedVersion: SEED_VERSION, data: createSeed(session.username) };
  await saveSession(reset);
  await getStore().del(clientKey(session.clientId));
  return reset;
}

// --- Hook test (hanya aktif dengan ENABLE_TEST_HOOKS=1 dan penyimpanan in-memory) ---

export async function testExpireSession(token: string): Promise<boolean> {
  const store = getStore();
  const key = sessionKey(token);
  const record = await store.get<SessionRecord>(key);
  if (!record) return false;
  record.lastActivityAt = Date.now() - (SESSION_IDLE_SECONDS + 60) * 1000;
  await store.set(key, record, SANDBOX_TTL_SECONDS);
  return true;
}

export async function testExpireLoginLock(clientId: string, username: string): Promise<boolean> {
  const store = getStore();
  const key = clientKey(clientId);
  const client = await store.get<ClientRecord>(key);
  const lock = client?.logins[username];
  if (!client || !lock?.lockedUntil) return false;
  lock.lockedUntil = Date.now() - 1000;
  await store.set(key, client, SANDBOX_TTL_SECONDS);
  return true;
}
