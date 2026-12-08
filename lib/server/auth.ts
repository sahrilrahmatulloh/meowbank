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
import { createOtpChallenge, validateOtpCode, verifyOtp, type OtpIssued } from "./otp";
import { getStore } from "./store";

/**
 * Satu login = satu sesi = satu sandbox baru dari seed (PRD Bagian 4).
 *
 * Disimpan dalam dua kunci agar permintaan bersamaan tidak saling menimpa (AUD-01):
 * - `mb:session:{hash token}` — metadata kecil; diperbarui setiap permintaan (waktu aktivitas).
 * - `mb:sandbox:{sandboxId}` — data sandbox; hanya ditulis lewat `mutateSandbox()` di bawah kunci.
 */
export interface SessionMeta {
  sandboxId: string;
  username: string;
  clientId: string;
  createdAt: number;
  lastActivityAt: number;
  /** Ditandai saat sesi terdeteksi melewati batas tanpa aktivitas. */
  expired?: boolean;
}

interface SandboxRecord {
  seedVersion: string;
  data: SandboxData;
}

export interface Session extends SessionMeta, SandboxRecord {}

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
const sandboxKey = (sandboxId: string) => `mb:sandbox:${sandboxId}`;
const lockKey = (sandboxId: string) => `mb:lock:${sandboxId}`;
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

export type LoginResult = { kind: "session"; token: string; session: Session } | ({ kind: "otp-required" } & OtpIssued);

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

  // Akun mochi: password benar baru langkah pertama; sesi dibuat setelah OTP benar (FR-03).
  if (account.behavior === "otp") return { kind: "otp-required", ...(await createOtpChallenge({ purpose: "login", username, clientId })) };

  return createSession(username, clientId);
}

/** Langkah kedua login akun OTP: `POST /auth/otp` dengan `{ otpToken, code }`. */
export async function completeOtpLogin(body: unknown): Promise<LoginResult> {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const otpToken = typeof input.otpToken === "string" ? input.otpToken.trim() : "";
  if (!otpToken) throw errors.validation({ otpToken: "otpToken wajib diisi." });
  const code = validateOtpCode(input.code, "code");
  const challenge = await verifyOtp(otpToken, code, "login");
  await applyAccountDelay(challenge.username);
  return createSession(challenge.username, challenge.clientId ?? "unknown");
}

async function createSession(username: string, clientId: string): Promise<LoginResult> {
  const store = getStore();
  const now = Date.now();
  const token = randomBytes(32).toString("base64url");
  const meta: SessionMeta = { sandboxId: `sbx_${randomUUID()}`, username, clientId, createdAt: now, lastActivityAt: now };
  const sandbox: SandboxRecord = { seedVersion: SEED_VERSION, data: createSeed(username) };
  await store.set(sandboxKey(meta.sandboxId), sandbox, SANDBOX_TTL_SECONDS);
  await store.set(sessionKey(token), meta, SANDBOX_TTL_SECONDS);
  return { kind: "session", token, session: { ...meta, ...sandbox } };
}

/**
 * Memeriksa token dan mencatat aktivitas. Sesi tanpa aktivitas lebih dari 30 menit
 * ditandai berakhir dan ditolak dengan SESSION_EXPIRED.
 */
export async function authenticate(token: string | null): Promise<Session> {
  if (!token) throw errors.unauthorized();
  const store = getStore();
  const key = sessionKey(token);
  const meta = await store.get<SessionMeta>(key);
  if (!meta) throw errors.unauthorized();

  const now = Date.now();
  if (meta.expired || now - meta.lastActivityAt > SESSION_IDLE_SECONDS * 1000) {
    if (!meta.expired) await store.set(key, { ...meta, expired: true }, SANDBOX_TTL_SECONDS);
    throw errors.sessionExpired();
  }

  // Hanya metadata yang ditulis; data sandbox cukup dibaca dan diperpanjang umurnya.
  const updated: SessionMeta = { ...meta, lastActivityAt: now };
  const [sandbox] = await Promise.all([
    store.get<SandboxRecord>(sandboxKey(meta.sandboxId)),
    store.set(key, updated, SANDBOX_TTL_SECONDS),
    store.expire(sandboxKey(meta.sandboxId), SANDBOX_TTL_SECONDS),
  ]);
  // Sesi format lama (sebelum AUD-01) tidak punya kunci sandbox terpisah: minta masuk ulang.
  if (!sandbox) throw errors.unauthorized();
  return { ...updated, seedVersion: sandbox.seedVersion, data: normalizeData(sandbox.data) };
}

const LOCK_TTL_MS = 10_000;
const LOCK_WAIT_MS = 8_000;

/**
 * Menjalankan perubahan data sandbox di bawah kunci per sandbox, dengan data terbaru (AUD-01, AUD-02).
 * Permintaan bersamaan pada sandbox yang sama diproses bergiliran. `change` boleh melempar ApiError;
 * dalam hal itu tidak ada yang ditulis. Setelah selesai, `session.data` berisi data terbaru.
 */
export async function mutateSandbox<T>(session: Session, change: () => T | Promise<T>): Promise<T> {
  const store = getStore();
  const lock = lockKey(session.sandboxId);
  const owner = randomUUID();
  const deadline = Date.now() + LOCK_WAIT_MS;
  while (!(await store.setIfAbsent(lock, owner, LOCK_TTL_MS))) {
    if (Date.now() > deadline) throw errors.sandboxBusy();
    await sleep(20 + Math.random() * 40);
  }
  try {
    const fresh = await store.get<SandboxRecord>(sandboxKey(session.sandboxId));
    if (!fresh) throw errors.unauthorized();
    session.seedVersion = fresh.seedVersion;
    session.data = normalizeData(fresh.data);
    const result = await change();
    await store.set(sandboxKey(session.sandboxId), { seedVersion: session.seedVersion, data: session.data }, SANDBOX_TTL_SECONDS);
    return result;
  } finally {
    await store.delIfEquals(lock, owner);
  }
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

/** Menghapus sesi beserta sandboxnya. Mengembalikan false bila token tidak dikenal. */
export async function logout(token: string | null): Promise<SessionMeta | null> {
  if (!token) return null;
  const store = getStore();
  const key = sessionKey(token);
  const meta = await store.get<SessionMeta>(key);
  if (!meta) return null;
  await Promise.all([store.del(key), store.del(sandboxKey(meta.sandboxId))]);
  return meta;
}

/** Reset data (FR-08): sandbox kembali ke seed dan kunci login klien ini dibuka. */
export async function resetSandbox(session: Session): Promise<Session> {
  await mutateSandbox(session, () => {
    session.seedVersion = SEED_VERSION;
    session.data = createSeed(session.username);
  });
  await getStore().del(clientKey(session.clientId));
  return session;
}

// --- Hook test (hanya aktif dengan ENABLE_TEST_HOOKS=1 dan penyimpanan in-memory) ---

export async function testExpireSession(token: string): Promise<boolean> {
  const store = getStore();
  const key = sessionKey(token);
  const meta = await store.get<SessionMeta>(key);
  if (!meta) return false;
  meta.lastActivityAt = Date.now() - (SESSION_IDLE_SECONDS + 60) * 1000;
  await store.set(key, meta, SANDBOX_TTL_SECONDS);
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
