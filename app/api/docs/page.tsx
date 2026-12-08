import { FileJson } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import PublicHeader from "@/components/PublicHeader";
import RelatedLearning from "@/components/RelatedLearning";
import SiteFooter from "@/components/SiteFooter";
import { DEMO_PASSWORD } from "@/lib/config";
import SwaggerDocs from "./SwaggerDocs";

export const metadata: Metadata = { title: "Dokumentasi API" };

export default function ApiDocsPage() {
  return (
    <>
      <PublicHeader />
      <main id="konten" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-10">
        <h1 id="api-docs-title" data-testid="api-docs-title" className="text-3xl font-bold">
          Dokumentasi API
        </h1>
        <div id="api-docs-intro" data-testid="api-docs-intro" className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <p>
            Semua fitur MeowBank tersedia lewat REST API di <code>/api/v1</code>, dan antarmuka web memakai API yang sama. Spesifikasi lengkap
            (OpenAPI 3.1) bisa dicoba langsung di bawah: panggil <code>POST /auth/login</code> dengan akun demo dan password{" "}
            <code>{DEMO_PASSWORD}</code>, lalu klik <strong>Authorize</strong> dan tempel tokennya.
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>
              Format error seragam: <code>{'{ "error": { "code": "...", "message": "...", "fields": { ... } } }'}</code>. Kode dalam bahasa Inggris,
              pesan dalam Bahasa Indonesia.
            </li>
            <li>
              Kunci login 5 menit dihitung per klien: kirim header <code>X-Client-Id</code> agar percobaan login kamu tidak tercampur dengan klien
              lain di alamat IP yang sama.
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
          <div className="flex flex-wrap gap-3">
            <a
              href="/api/openapi.json"
              id="api-docs-openapi-link" data-testid="api-docs-openapi-link"
              className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
            >
              <FileJson aria-hidden="true" className="h-4 w-4" /> Unduh openapi.json
            </a>
            <Link href="/latihan" id="api-docs-scenarios-link" data-testid="api-docs-scenarios-link" className="inline-flex items-center rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-muted">
              Lihat skenario latihan
            </Link>
          </div>
        </div>
        <section aria-label="Swagger UI">
          <SwaggerDocs />
        </section>
        <RelatedLearning context="api" />
      </main>
      <SiteFooter />
    </>
  );
}
