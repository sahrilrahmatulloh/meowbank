// Pemanggil API dari browser. Antarmuka web memakai endpoint /api/v1 yang sama dengan klien API (FR-10).

import { ACTIVITY_EVENT } from "@/lib/config";

export interface ApiErrorBody {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export type ApiResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; error: ApiErrorBody };

const NETWORK_ERROR: ApiErrorBody = { code: "NETWORK_ERROR", message: "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi." };

export async function apiFetch<T = unknown>(path: string, options: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method: options.method ?? "GET",
      credentials: "same-origin",
      headers: { ...(options.body === undefined ? {} : { "Content-Type": "application/json" }), ...options.headers },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    return { ok: false, status: 0, error: NETWORK_ERROR };
  }
  window.dispatchEvent(new Event(ACTIVITY_EVENT));

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (response.ok) return { ok: true, status: response.status, data: data as T };
  const error = (data as { error?: ApiErrorBody } | null)?.error ?? { code: "UNKNOWN", message: "Terjadi kesalahan. Coba lagi." };
  return { ok: false, status: response.status, error };
}

export function isSessionError(error: ApiErrorBody) {
  return error.code === "SESSION_EXPIRED" || error.code === "UNAUTHORIZED";
}
