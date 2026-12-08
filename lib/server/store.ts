import "server-only";

import { Redis } from "@upstash/redis";

/**
 * Penyimpanan kunci-nilai untuk sandbox. Production memakai Upstash Redis (PRD Bagian 10 no. 2);
 * test memakai versi in-memory agar berjalan tanpa jaringan dan tanpa token.
 */
export interface KeyValueStore {
  readonly kind: "upstash" | "memory";
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  /** Memperpanjang umur kunci tanpa menulis ulang isinya. */
  expire(key: string, ttlSeconds: number): Promise<void>;
  /** SET NX: true bila kunci berhasil dibuat (belum ada sebelumnya). Untuk kunci sandbox. */
  setIfAbsent(key: string, value: string, ttlMs: number): Promise<boolean>;
  /** Menghapus kunci hanya bila isinya masih `value` (melepas kunci milik sendiri). */
  delIfEquals(key: string, value: string): Promise<void>;
  /** Menambah penghitung; umur diatur saat penghitung baru dibuat. Untuk rate limit. */
  incr(key: string, ttlSeconds: number): Promise<number>;
}

export class StoreNotConfiguredError extends Error {
  constructor() {
    super("UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN belum diisi.");
    this.name = "StoreNotConfiguredError";
  }
}

interface MemoryEntry {
  json: string;
  expiresAt: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * `latencyMs` meniru jeda jaringan Upstash agar test bisa menangkap race condition
 * (AUD-03). Tanpa jeda, permintaan bersamaan praktis diproses bergantian.
 */
export class MemoryStore implements KeyValueStore {
  readonly kind = "memory" as const;
  private readonly entries = new Map<string, MemoryEntry>();

  constructor(private readonly latencyMs = 0) {}

  private async tick() {
    if (this.latencyMs > 0) await sleep(this.latencyMs);
  }

  private read(key: string): MemoryEntry | undefined {
    const entry = this.entries.get(key);
    if (entry && entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry;
  }

  async get<T>(key: string): Promise<T | null> {
    await this.tick();
    const entry = this.read(key);
    // Disimpan sebagai JSON agar perilakunya sama dengan Redis (tidak berbagi objek).
    return entry ? (JSON.parse(entry.json) as T) : null;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    await this.tick();
    this.entries.set(key, { json: JSON.stringify(value), expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async del(key: string): Promise<void> {
    await this.tick();
    this.entries.delete(key);
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    await this.tick();
    const entry = this.read(key);
    if (entry) entry.expiresAt = Date.now() + ttlSeconds * 1000;
  }

  async setIfAbsent(key: string, value: string, ttlMs: number): Promise<boolean> {
    await this.tick();
    // Periksa dan tulis tanpa await di antaranya: atomik seperti SET NX.
    if (this.read(key)) return false;
    this.entries.set(key, { json: JSON.stringify(value), expiresAt: Date.now() + ttlMs });
    return true;
  }

  async delIfEquals(key: string, value: string): Promise<void> {
    await this.tick();
    const entry = this.read(key);
    if (entry && JSON.parse(entry.json) === value) this.entries.delete(key);
  }

  async incr(key: string, ttlSeconds: number): Promise<number> {
    await this.tick();
    const entry = this.read(key);
    const next = (entry ? (JSON.parse(entry.json) as number) : 0) + 1;
    this.entries.set(key, { json: JSON.stringify(next), expiresAt: entry?.expiresAt ?? Date.now() + ttlSeconds * 1000 });
    return next;
  }
}

// Melepas kunci hanya bila isinya masih token kita, dalam satu langkah atomik di Redis.
const DEL_IF_EQUALS = `if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end`;

class UpstashStore implements KeyValueStore {
  readonly kind = "upstash" as const;
  constructor(private readonly redis: Redis) {}

  async get<T>(key: string): Promise<T | null> {
    return this.redis.get<T>(key);
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    await this.redis.set(key, value, { ex: ttlSeconds });
  }

  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    await this.redis.expire(key, ttlSeconds);
  }

  async setIfAbsent(key: string, value: string, ttlMs: number): Promise<boolean> {
    return (await this.redis.set(key, value, { nx: true, px: ttlMs })) === "OK";
  }

  async delIfEquals(key: string, value: string): Promise<void> {
    await this.redis.eval(DEL_IF_EQUALS, [key], [value]);
  }

  async incr(key: string, ttlSeconds: number): Promise<number> {
    const count = await this.redis.incr(key);
    if (count === 1) await this.redis.expire(key, ttlSeconds);
    return count;
  }
}

// Disimpan di globalThis agar Route Handler dan Server Component memakai instance yang sama.
const globalForStore = globalThis as typeof globalThis & { __meowbankStore?: KeyValueStore };

/**
 * Urutan pemilihan:
 * 1. `SANDBOX_STORE=memory` memaksa in-memory (dipakai test). `SANDBOX_STORE_LATENCY_MS` menambah jeda buatan.
 * 2. Variabel Upstash terisi -> Upstash.
 * 3. Selain production (mis. `next dev` dengan .env.local kosong) -> in-memory dengan peringatan.
 * 4. Production tanpa konfigurasi -> error, agar tidak diam-diam kehilangan data antar-instance.
 */
export function getStore(): KeyValueStore {
  if (globalForStore.__meowbankStore) return globalForStore.__meowbankStore;

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  let store: KeyValueStore;

  if (process.env.SANDBOX_STORE === "memory") {
    store = new MemoryStore(Number(process.env.SANDBOX_STORE_LATENCY_MS) || 0);
  } else if (url && token) {
    store = new UpstashStore(new Redis({ url, token }));
  } else if (process.env.NODE_ENV !== "production") {
    console.warn("[meowbank] Upstash belum dikonfigurasi; memakai penyimpanan in-memory (data hilang saat server berhenti).");
    store = new MemoryStore();
  } else {
    throw new StoreNotConfiguredError();
  }

  globalForStore.__meowbankStore = store;
  return store;
}

/** Hook test hanya aktif bila diminta eksplisit DAN memakai penyimpanan in-memory. */
export function testHooksEnabled(): boolean {
  return process.env.ENABLE_TEST_HOOKS === "1" && process.env.SANDBOX_STORE === "memory";
}
