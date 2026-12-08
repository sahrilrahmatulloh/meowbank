import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { formatRupiah, formatTanggalWaktu } from "@/lib/format";
import { getTransfer } from "@/lib/server/banking";
import { ApiError } from "@/lib/server/errors";
import { requirePageSession } from "@/lib/server/page-session";

export const metadata: Metadata = { title: "Bukti Transfer" };

const BANK_NAMES = { MEOW: "MeowBank", FISH: "FishBank" } as const;

export default async function TransferReceiptPage({ params }: PageProps<"/akun/transfer/[id]">) {
  const session = await requirePageSession();
  const { id } = await params;
  let transfer;
  try {
    transfer = getTransfer(session, id);
  } catch (error) {
    if (error instanceof ApiError && error.code === "TRANSFER_NOT_FOUND") notFound();
    throw error;
  }

  const rows = [
    ["Nomor referensi", transfer.reference, "receipt-reference"],
    ["Waktu", formatTanggalWaktu(transfer.createdAt), "receipt-time"],
    ["Dari", `${transfer.from.name} · ${transfer.from.accountNumber}`, "receipt-from"],
    ["Ke", `${transfer.to.name} · ${transfer.to.accountNumber}`, "receipt-to"],
    ["Bank tujuan", BANK_NAMES[transfer.to.bankCode], "receipt-bank"],
    ["Nominal", formatRupiah(transfer.amount), "receipt-amount"],
    ["Biaya", transfer.fee === 0 ? "Gratis" : formatRupiah(transfer.fee), "receipt-fee"],
    ["Total", formatRupiah(transfer.total), "receipt-total"],
    ["Berita", transfer.note ?? "-", "receipt-note"],
    ["Saldo setelah transfer", formatRupiah(transfer.balanceAfter), "receipt-balance"],
  ];

  return (
    <div className="space-y-6">
      <h1 id="page-title" data-testid="page-title" className="text-2xl font-bold">
        Bukti Transfer
      </h1>
      <p role="status" id="receipt-status" data-testid="receipt-status" className="rounded-lg bg-success-soft p-3 font-semibold text-success">
        Transfer berhasil
      </p>
      <dl id="receipt" data-testid="receipt" className="divide-y divide-border rounded-xl border border-border bg-card px-4">
        {rows.map(([label, value, testId]) => (
          <div key={testId} className="flex flex-wrap justify-between gap-2 py-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd id={testId} data-testid={testId} className="font-semibold">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-3">
        <Link href="/akun/transfer" id="receipt-new-transfer" data-testid="receipt-new-transfer" className="rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground hover:bg-primary-hover">
          Transfer lagi
        </Link>
        <Link href="/akun/mutasi" id="receipt-see-mutasi" data-testid="receipt-see-mutasi" className="rounded-lg border border-border px-4 py-2.5 font-semibold hover:bg-muted">
          Lihat mutasi
        </Link>
        {/* Unduh lewat API yang sama (cookie sesi); PDF berlabel demo dan berwatermark. */}
        <a
          href={`/api/v1/transfers/${transfer.id}/receipt`}
          download={`bukti-transfer-${transfer.reference}.pdf`}
          id="receipt-download" data-testid="receipt-download"
          className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 font-semibold hover:bg-muted"
        >
          <Download aria-hidden="true" className="h-4 w-4" /> Unduh bukti (PDF)
        </a>
      </div>
    </div>
  );
}
