import { Download } from "lucide-react";
import type { Metadata } from "next";

import RelatedLearning from "@/components/RelatedLearning";
import Link from "next/link";

import TransactionTable from "@/components/TransactionTable";
import { todayWib } from "@/lib/dates";
import { listTransactions, MAX_RANGE_DAYS, type TransactionPage } from "@/lib/server/banking";
import { ApiError } from "@/lib/server/errors";
import { requirePageSession } from "@/lib/server/page-session";

export const metadata: Metadata = { title: "Mutasi" };

const FILTER_KEYS = ["from", "to", "type", "q"] as const;

const inputClass = "w-full rounded-lg border border-border bg-card px-3 py-2 aria-[invalid=true]:border-danger";

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default async function MutasiPage({ searchParams }: PageProps<"/akun/mutasi">) {
  const session = await requirePageSession();
  const params = await searchParams;
  const raw = {
    from: first(params.from),
    to: first(params.to),
    type: first(params.type),
    q: first(params.q),
    page: first(params.page),
  };

  // Logika dan validasi yang sama dengan GET /api/v1/transactions.
  let result: TransactionPage | null = null;
  let fieldErrors: Record<string, string> = {};
  try {
    result = listTransactions(session, raw);
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== "VALIDATION_ERROR") throw error;
    fieldErrors = error.fields ?? {};
  }

  const pageHref = (page: number) => {
    const query = new URLSearchParams();
    for (const key of FILTER_KEYS) if (raw[key]) query.set(key, raw[key]);
    if (page > 1) query.set("page", String(page));
    const qs = query.toString();
    return qs ? `/akun/mutasi?${qs}` : "/akun/mutasi";
  };
  const csvQuery = new URLSearchParams();
  for (const key of FILTER_KEYS) if (raw[key]) csvQuery.set(key, raw[key]);
  const csvHref = `/api/v1/transactions/export${csvQuery.size ? `?${csvQuery}` : ""}`;
  const describedBy = (field: string) => (fieldErrors[field] ? `mutasi-${field}-error` : undefined);
  const fieldError = (field: string) =>
    fieldErrors[field] ? (
      <p id={`mutasi-${field}-error`} data-testid={`mutasi-${field}-error`} className="text-sm font-medium text-danger">
        {fieldErrors[field]}
      </p>
    ) : null;
  const today = todayWib();
  const hasFilter = FILTER_KEYS.some((key) => raw[key]);
  // Rentang yang benar-benar dipakai, termasuk tanggal yang dilengkapi otomatis (AUD-08).
  const appliedFrom = result?.filters.from ?? raw.from;
  const appliedTo = result?.filters.to ?? raw.to;
  const autoCompleted = Boolean(result && ((raw.from && !raw.to) || (!raw.from && raw.to)));
  const outOfRange = Boolean(result && result.pagination.page > result.pagination.totalPages);

  return (
    <div className="space-y-6">
      <h1 id="page-title" data-testid="page-title" className="text-2xl font-bold">
        Mutasi
      </h1>

      <form key={JSON.stringify(raw)} method="get" action="/akun/mutasi" id="mutasi-filter" data-testid="mutasi-filter" aria-label="Filter mutasi" className="space-y-4 rounded-xl border border-border bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <label htmlFor="mutasi-filter-from" className="block text-sm font-semibold">Dari tanggal</label>
            <input
              id="mutasi-filter-from"
              name="from"
              type="date"
              max={today}
              defaultValue={appliedFrom}
              data-testid="mutasi-filter-from"
              aria-invalid={Boolean(fieldErrors.from)}
              aria-describedby={describedBy("from") ?? "mutasi-range-hint"}
              className={inputClass}
            />
            {fieldError("from")}
          </div>
          <div className="space-y-1">
            <label htmlFor="mutasi-filter-to" className="block text-sm font-semibold">Sampai tanggal</label>
            <input
              id="mutasi-filter-to"
              name="to"
              type="date"
              max={today}
              defaultValue={appliedTo}
              data-testid="mutasi-filter-to"
              aria-invalid={Boolean(fieldErrors.to)}
              aria-describedby={describedBy("to") ?? "mutasi-range-hint"}
              className={inputClass}
            />
            {fieldError("to")}
          </div>
          <div className="space-y-1">
            <label htmlFor="mutasi-filter-type" className="block text-sm font-semibold">Jenis</label>
            <select
              id="mutasi-filter-type"
              name="type"
              defaultValue={raw.type}
              data-testid="mutasi-filter-type"
              aria-invalid={Boolean(fieldErrors.type)}
              aria-describedby={describedBy("type")}
              className={inputClass}
            >
              <option value="">Semua</option>
              <option value="credit">Masuk</option>
              <option value="debit">Keluar</option>
            </select>
            {fieldError("type")}
          </div>
          <div className="space-y-1">
            <label htmlFor="mutasi-filter-q" className="block text-sm font-semibold">Cari keterangan</label>
            <input
              id="mutasi-filter-q"
              name="q"
              type="search"
              defaultValue={raw.q}
              data-testid="mutasi-filter-q"
              aria-invalid={Boolean(fieldErrors.q)}
              aria-describedby={describedBy("q")}
              className={inputClass}
            />
            {fieldError("q")}
          </div>
        </div>
        <p id="mutasi-range-hint" className="text-sm text-muted-foreground">
          Rentang tanggal maksimal {MAX_RANGE_DAYS} hari. Jika hanya satu tanggal diisi, rentangnya dilengkapi otomatis.
        </p>
        {autoCompleted && (
          <p id="mutasi-applied-range" data-testid="mutasi-applied-range" className="text-sm font-medium">
            Rentang dilengkapi otomatis: {appliedFrom} sampai {appliedTo}.
          </p>
        )}
        {fieldError("page")}
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            id="mutasi-filter-submit" data-testid="mutasi-filter-submit"
            className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            Terapkan filter
          </button>
          {hasFilter && (
            <Link href="/akun/mutasi" id="mutasi-filter-reset" data-testid="mutasi-filter-reset" className="rounded-lg border border-border px-4 py-2 font-semibold hover:bg-muted">
              Hapus filter
            </Link>
          )}
        </div>
      </form>

      {result && (
        <section aria-labelledby="mutasi-result-title" className="space-y-3">
          <h2 id="mutasi-result-title" className="sr-only">Hasil mutasi</h2>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p id="mutasi-total" data-testid="mutasi-total" role="status" className="text-sm text-muted-foreground">
              {result.pagination.totalItems} transaksi
            </p>
            {/* CSV sesuai filter aktif, semua halaman (FR-06). */}
            <a
              href={csvHref}
              download
              id="mutasi-download-csv" data-testid="mutasi-download-csv"
              className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-muted"
            >
              <Download aria-hidden="true" className="h-4 w-4" /> Unduh CSV
            </a>
          </div>
          {outOfRange ? (
            <p id="mutasi-page-out-of-range" data-testid="mutasi-page-out-of-range" className="rounded-xl border border-border bg-card p-4">
              Halaman {result.pagination.page} tidak ada.{" "}
              <Link href={pageHref(result.pagination.totalPages)} className="font-semibold text-accent underline">
                Ke halaman terakhir ({result.pagination.totalPages})
              </Link>
            </p>
          ) : result.data.length > 0 ? (
            <TransactionTable transactions={result.data} caption="Daftar mutasi, terbaru dulu" testIdPrefix="mutasi" />
          ) : (
            <p id="mutasi-empty" data-testid="mutasi-empty" className="rounded-xl border border-border bg-card p-4 text-muted-foreground">
              Tidak ada transaksi yang cocok dengan filter.
            </p>
          )}
          {!outOfRange && (
            <nav aria-label="Halaman mutasi" className="flex flex-wrap items-center justify-between gap-3">
              {result.pagination.page > 1 ? (
                <Link href={pageHref(result.pagination.page - 1)} id="mutasi-prev" data-testid="mutasi-prev" className="rounded-lg border border-border px-3 py-2 font-semibold hover:bg-muted">
                  ← Sebelumnya
                </Link>
              ) : (
                <span />
              )}
              <p id="mutasi-page-info" data-testid="mutasi-page-info" className="text-sm">
                Halaman {result.pagination.page} dari {result.pagination.totalPages}
              </p>
              {result.pagination.page < result.pagination.totalPages ? (
                <Link href={pageHref(result.pagination.page + 1)} id="mutasi-next" data-testid="mutasi-next" className="rounded-lg border border-border px-3 py-2 font-semibold hover:bg-muted">
                  Berikutnya →
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </section>
      )}
      <RelatedLearning context="mutasi" />
    </div>
  );
}
