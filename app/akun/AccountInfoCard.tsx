"use client";

import { Check, ChevronRight, Copy, CreditCard, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

/** Nomor rekening (dengan tombol salin) dan ringkasan penerima favorit. */
export default function AccountInfoCard({ accountNumber, payeeSummary }: { accountNumber: string; payeeSummary: string }) {
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <div className="divide-y divide-border rounded-2xl border border-border bg-card">
      <div className="flex items-center gap-4 p-5">
        <CreditCard aria-hidden="true" className="h-8 w-8 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">Nomor Rekening</p>
          <p id="account-number" data-testid="account-number" className="font-mono text-xl font-bold">
            {accountNumber}
          </p>
        </div>
        <button
          type="button"
          id="account-number-copy" data-testid="account-number-copy"
          aria-label="Salin nomor rekening"
          title="Salin nomor rekening"
          onClick={copy}
          className="rounded-xl border border-border p-2.5 hover:bg-muted"
        >
          {copied === "ok" ? <Check aria-hidden="true" className="h-5 w-5" /> : <Copy aria-hidden="true" className="h-5 w-5" />}
        </button>
      </div>
      <p role="status" id="account-number-copy-status" data-testid="account-number-copy-status" className="sr-only">
        {copied === "ok" ? "Nomor rekening disalin." : copied === "fail" ? "Gagal menyalin nomor rekening." : ""}
      </p>
      <Link href="/akun/penerima" id="account-payees-link" data-testid="account-payees-link" className="flex items-center gap-4 rounded-b-2xl p-5 hover:bg-muted">
        <Star aria-hidden="true" className="h-7 w-7 shrink-0 fill-current text-accent" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-muted-foreground">Penerima Favorit</span>
          <span id="account-payees-summary" data-testid="account-payees-summary" className="block truncate font-semibold">
            {payeeSummary}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0" />
      </Link>
    </div>
  );
}
