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

export class MemoryStore implements KeyValueStore {
  readonly kind = "memory" as const;
  private readonly entries = new Map<string, MemoryEntry>();

  async get<T>(key: string): Promise<T | null> {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return null;
    }
    // Disimpan sebagai JSON agar perilakunya sama dengan Redis (tidak berbagi objek).
    return JSON.parse(entry.json) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    this.entries.set(key, { json: JSON.stringify(value), expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async del(key: string): Promise<void> {
    this.entries.delete(key);
  }
}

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
}

// Disimpan di globalThis agar Route Handler dan Server Component memakai instance yang sama.
const globalForStore = globalThis as typeof globalThis & { __meowbankStore?: KeyValueStore };

/**
 * Urutan pemilihan:
 * 1. `SANDBOX_STORE=memory` memaksa in-memory (dipakai test).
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
    store = new MemoryStore();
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
