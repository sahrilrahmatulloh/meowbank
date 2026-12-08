import type { Metadata } from "next";

import PublicHeader from "@/components/PublicHeader";
import SiteFooter from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Dokumentasi API" };

// Placeholder sampai OpenAPI dan Swagger UI dibangun di Tahap 4 (FR-10).
const ENDPOINTS = [
  { method: "POST", path: "/api/v1/auth/login", body: "Masuk. Body: { username, password }. Mengembalikan token Bearer (30 menit tanpa aktivitas)." },
  { method: "POST", path: "/api/v1/auth/logout", body: "Keluar dan menghapus sandbox sesi ini. 204 tanpa body." },
  { method: "GET", path: "/api/v1/me", body: "Profil, saldo, dan info sandbox." },
  { method: "POST", path: "/api/v1/sandbox/reset", body: "Mengembalikan data sandbox ke kondisi awal dan membuka kunci login." },
];

export default function ApiDocsPage() {
  return (
    <>
      <PublicHeader />
      <main id="konten" className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-10">
        <h1 data-testid="api-docs-title" className="text-3xl font-bold">Dokumentasi API</h1>
        <p data-testid="api-docs-placeholder" className="rounded-xl border border-border bg-muted p-4">
          Dokumentasi OpenAPI lengkap (Swagger UI) segera hadir. Sementara ini, berikut endpoint yang sudah tersedia.
        </p>
        <ul className="space-y-3" data-testid="api-docs-endpoints">
          {ENDPOINTS.map((e) => (
            <li key={e.path} className="rounded-xl border border-border bg-card p-4">
              <p className="font-mono font-semibold">
                {e.method} {e.path}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{e.body}</p>
            </li>
          ))}
        </ul>
        <section aria-labelledby="api-conventions" className="space-y-2">
          <h2 id="api-conventions" className="text-xl font-bold">Ketentuan umum</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Autentikasi: header <code>Authorization: Bearer &lt;token&gt;</code>.</li>
            <li>
              Format error: <code>{'{ "error": { "code": "...", "message": "...", "fields": { ... } } }'}</code>. Kode dalam bahasa Inggris,
              pesan dalam Bahasa Indonesia.
            </li>
            <li>
              Kunci login 5 menit dihitung per klien: kirim header <code>X-Client-Id</code> agar percobaan login kamu tidak tercampur dengan
              klien lain di alamat IP yang sama.
            </li>
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
