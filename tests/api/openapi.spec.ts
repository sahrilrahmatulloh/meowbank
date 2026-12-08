import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import SwaggerParser from "@apidevtools/swagger-parser";
import type { APIResponse } from "@playwright/test";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";

import { apiLogin, bearer, expect, PASSWORD, test } from "../support/fixtures";

// Tahap 4: OpenAPI di /api/openapi.json harus valid, mencakup semua route, dan cocok dengan respons asli.

type Spec = { openapi: string; paths: Record<string, Record<string, unknown>>; components: { schemas: Record<string, unknown> } };

async function loadSpec(api: { get(url: string): Promise<APIResponse> }): Promise<Spec> {
  const response = await api.get("/api/openapi.json");
  expect(response.status()).toBe(200);
  return response.json();
}

test("spesifikasi OpenAPI 3.1 valid", async ({ api }) => {
  const spec = await loadSpec(api);
  expect(spec.openapi).toBe("3.1.0");
  // validate() mengubah objek (dereference), jadi pakai salinan.
  await expect(SwaggerParser.validate(structuredClone(spec) as never)).resolves.toBeTruthy();
});

/** Semua route di app/api/v1 beserta method yang benar-benar didukung (export const GET/POST/...). */
async function routesInCode(): Promise<Map<string, Set<string>>> {
  const root = path.join(process.cwd(), "app", "api", "v1");
  const routes = new Map<string, Set<string>>();
  async function walk(dir: string) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name === "route.ts") {
        const relative = path.relative(root, dir).split(path.sep).join("/");
        if (relative.includes("[...")) continue; // catch-all 404
        const apiPath = "/" + relative.replace(/\[([^\]]+)\]/g, "{$1}");
        const source = await readFile(full, "utf8");
        const methods = [...source.matchAll(/export const (GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1].toLowerCase());
        routes.set(apiPath, new Set(methods));
      }
    }
  }
  await walk(root);
  return routes;
}

test("setiap route dan method di kode terdokumentasi, dan sebaliknya", async ({ api }) => {
  const spec = await loadSpec(api);
  const code = await routesInCode();
  const documented = new Map(Object.entries(spec.paths).map(([p, ops]) => [p, new Set(Object.keys(ops))]));

  const describe = (map: Map<string, Set<string>>) =>
    [...map.entries()].flatMap(([p, methods]) => [...methods].map((m) => `${m.toUpperCase()} ${p}`)).sort();
  expect(describe(documented)).toEqual(describe(code));
});

test.describe("Respons cocok dengan schema OpenAPI (contract test)", () => {
  let validate: (schemaName: string, body: unknown) => void;

  test.beforeEach(async ({ api }) => {
    const spec = await loadSpec(api);
    const ajv = new Ajv2020({ strict: false, allErrors: true });
    addFormats(ajv);
    ajv.addSchema({ $id: "meowbank", components: spec.components });
    validate = (schemaName, body) => {
      const check = ajv.compile({ $ref: `meowbank#/components/schemas/${schemaName}` });
      const valid = check(body);
      expect(valid, `${schemaName}: ${JSON.stringify(check.errors)}`).toBe(true);
    };
  });

  test("auth, profil, dan error", async ({ api }) => {
    const login = await api.post("/api/v1/auth/login", { data: { username: "kimi", password: PASSWORD } });
    const loginBody = await login.json();
    validate("LoginResponse", loginBody);
    validate("Me", await (await api.get("/api/v1/me", { headers: bearer(loginBody.token) })).json());

    const otp = await api.post("/api/v1/auth/login", { data: { username: "mochi", password: PASSWORD } });
    validate("OtpChallenge", await otp.json());

    validate("Error", await (await api.post("/api/v1/auth/login", { data: {} })).json());
    validate("Error", await (await api.get("/api/v1/me", { headers: bearer("token-salah") })).json());
  });

  test("mutasi, transfer, dan OTP transfer", async ({ api }) => {
    const token = await apiLogin(api);
    const page = await (await api.get("/api/v1/transactions?pageSize=50", { headers: bearer(token) })).json();
    validate("TransactionPage", page);
    validate("Transaction", await (await api.get(`/api/v1/transactions/${page.data[0].id}`, { headers: bearer(token) })).json());

    const transfer = await api.post("/api/v1/transfers", {
      headers: { ...bearer(token), "Idempotency-Key": randomUUID() },
      data: { bankCode: "FISH", accountNumber: "8802000001", amount: 50_000, note: null },
    });
    expect(transfer.status()).toBe(201);
    const transferBody = await transfer.json();
    validate("Transfer", transferBody);
    validate("Transfer", await (await api.get(`/api/v1/transfers/${transferBody.id}`, { headers: bearer(token) })).json());

    const challenge = await api.post("/api/v1/transfers", {
      headers: { ...bearer(token), "Idempotency-Key": randomUUID() },
      data: { accountNumber: "7701000002", amount: 2_000_000 },
    });
    expect(challenge.status()).toBe(202);
    validate("OtpChallenge", await challenge.json());

    const rule = await api.post("/api/v1/transfers", {
      headers: { ...bearer(token), "Idempotency-Key": randomUUID() },
      data: { accountNumber: "7701000002", amount: 5 },
    });
    expect(rule.status()).toBe(422);
    validate("Error", await rule.json());
  });

  test("penerima, notifikasi, dan sandbox", async ({ api }) => {
    const token = await apiLogin(api);
    validate("PayeeList", await (await api.get("/api/v1/payees", { headers: bearer(token) })).json());
    const created = await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "7701000006", nickname: "Belang" } });
    validate("Payee", await created.json());
    validate("Account", await (await api.get("/api/v1/accounts/7701000002", { headers: bearer(token) })).json());
    validate("NotificationList", await (await api.get("/api/v1/notifications", { headers: bearer(token) })).json());
    validate("PracticeSettingsView", await (await api.get("/api/v1/sandbox/settings", { headers: bearer(token) })).json());
    validate("ResetResponse", await (await api.post("/api/v1/sandbox/reset", { headers: bearer(token) })).json());
  });
});
