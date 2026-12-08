import type { Metadata } from "next";

import PublicHeader from "@/components/PublicHeader";
import SiteFooter from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Dokumentasi API" };

// Placeholder sampai OpenAPI dan Swagger UI dibangun di Tahap 4 (FR-10).
const ENDPOINTS = [
  { method: "POST", path: "/api/v1/auth/login", body: "Masuk. Body: { username, password }. Mengembalikan token Bearer (30 menit tanpa aktivitas)." },
  { method: "POST", path: "/api/v1/auth/logout", body: "Keluar dan menghapus sandbox sesi ini. 204 tanpa body." },
  { method: "GET", path: "/api/v1/me", body: "Profil (termasuk avatarUrl), saldo, sisa batas transfer harian, dan info sandbox." },
  { method: "POST", path: "/api/v1/sandbox/reset", body: "Mengembalikan data sandbox ke kondisi awal dan membuka kunci login." },
  { method: "GET", path: "/api/v1/accounts/{number}", body: "Cek rekening: nama pemilik. Query bankCode = MEOW (bawaan) atau FISH. 404 ACCOUNT_NOT_FOUND bila tidak terdaftar." },
  { method: "POST", path: "/api/v1/transfers", body: "Transfer sesama MeowBank. Header Idempotency-Key wajib. Body: { accountNumber, amount, note? }." },
  { method: "GET", path: "/api/v1/transfers/{id}", body: "Detail dan bukti transfer." },
  { method: "GET, POST", path: "/api/v1/payees", body: "Daftar dan tambah penerima favorit. Body POST: { accountNumber, bankCode?, nickname }." },
  { method: "GET, PATCH, DELETE", path: "/api/v1/payees/{id}", body: "Detail, ubah nama panggilan ({ nickname }), dan hapus penerima." },
  { method: "GET", path: "/api/v1/notifications", body: "Notifikasi terbaru dulu, beserta unreadCount." },
  { method: "PATCH", path: "/api/v1/notifications/{id}", body: "Tandai dibaca: { read: true }." },
  { method: "POST", path: "/api/v1/notifications/read-all", body: "Tandai semua notifikasi dibaca." },
  { method: "GET, PUT", path: "/api/v1/sandbox/settings", body: "Mode Latihan: { bugMode, slowNetwork, randomErrors } (semua boolean)." },
  { method: "GET", path: "/api/v1/transactions", body: "Mutasi, terbaru dulu. Query: from, to (YYYY-MM-DD, maks. 90 hari), type (credit/debit), q, page, pageSize (maks. 50)." },
];

export default function ApiDocsPage() {
  return (
    <>
      <PublicHeader />
      <main id="konten" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-10">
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
            <li>
              Rate limit: 60 permintaan per menit per IP dan per token. Lewat batas: <code>429 RATE_LIMITED</code> dengan header{" "}
              <code>Retry-After</code>.
            </li>
            <li>
              Permintaan yang mengubah data pada satu sandbox diproses bergiliran, jadi aman dikirim paralel. Bila terlalu lama antre:{" "}
              <code>503 SANDBOX_BUSY</code>.
            </li>
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
