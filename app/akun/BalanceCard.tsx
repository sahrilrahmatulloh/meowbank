"use client";

import { Eye, EyeOff, Wallet } from "lucide-react";
import { useState } from "react";

import { formatRupiah } from "@/lib/format";

/** Saldo dengan tombol tampilkan/sembunyikan (FR-04). */
export default function BalanceCard({ balance }: { balance: number }) {
  const [hidden, setHidden] = useState(false);
  const label = hidden ? "Tampilkan saldo" : "Sembunyikan saldo";
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-hero-from to-hero-to p-6 text-white shadow-lg">
      {/* Gelombang dekoratif */}
      <svg aria-hidden="true" viewBox="0 0 200 60" className="pointer-events-none absolute -bottom-2 right-0 h-20 w-64 opacity-40">
        <path d="M0 60 Q60 10 120 35 T200 5 V60 Z" fill="#fdba74" />
      </svg>
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Wallet aria-hidden="true" className="h-9 w-9 text-orange-200" />
          <p className="text-lg">Saldo Anda</p>
        </div>
        <button
          type="button"
          id="account-balance-toggle" data-testid="account-balance-toggle"
          aria-pressed={hidden}
          aria-label={label}
          title={label}
          onClick={() => setHidden((v) => !v)}
          className="rounded-full bg-white/15 p-2 hover:bg-white/25"
        >
          {hidden ? <EyeOff aria-hidden="true" className="h-5 w-5" /> : <Eye aria-hidden="true" className="h-5 w-5" />}
        </button>
      </div>
      <p id="account-balance" data-testid="account-balance" className="relative mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
        {hidden ? (
          <>
            <span aria-hidden="true">Rp••••••</span>
            <span className="sr-only">Saldo disembunyikan</span>
          </>
        ) : (
          formatRupiah(balance)
        )}
      </p>
    </div>
  );
}
