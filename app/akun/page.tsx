import { ArrowRight, ChevronRight, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import BrandIcon from "@/components/BrandIcon";
import NavIcon from "@/components/NavIcon";
import TransactionTable from "@/components/TransactionTable";
import { BELAJARAUTOMATION_URL } from "@/lib/config";
import { listTransactions } from "@/lib/server/banking";
import { requirePageSession } from "@/lib/server/page-session";
import AccountInfoCard from "./AccountInfoCard";
import BalanceCard from "./BalanceCard";

export const metadata: Metadata = { title: "Beranda Akun" };

const SHORTCUTS = [
  { href: "/akun/transfer", label: "Transfer", icon: "transfer", testId: "account-shortcut-transfer", primary: true },
  { href: "/akun/mutasi", label: "Mutasi", icon: "mutasi", testId: "account-shortcut-mutasi", primary: false },
  { href: "/akun/penerima", label: "Penerima Favorit", icon: "payees", testId: "account-shortcut-payees", primary: false },
  { href: "/akun/mode-latihan", label: "Mode Latihan", icon: "practice", testId: "account-shortcut-practice", primary: false },
] as const;

export default async function AccountHomePage() {
  const session = await requirePageSession();
  const { profile, balance, payees } = session.data;
  const recent = listTransactions(session, { pageSize: "5" }).data;
  const payeeSummary =
    payees.length === 0 ? "Belum ada penerima" : payees.length === 1 ? payees[0].nickname : `${payees[0].nickname} dan ${payees.length - 1} lainnya`;

  return (
    <div className="space-y-8">
      <section aria-labelledby="page-title" className="relative">
        <BrandIcon className="pointer-events-none absolute -top-8 right-0 hidden h-48 w-48 xl:block" />
        <h1 id="page-title" data-testid="page-title" className="text-3xl font-extrabold sm:text-4xl">
          Halo, <span id="account-name" data-testid="account-name">{profile.name}</span>! <span aria-hidden="true">👋</span>
        </h1>
        <p className="mt-2 text-lg text-muted-foreground">Selamat datang kembali di MeowBank.</p>
      </section>

      <div className="grid gap-5 md:grid-cols-2 xl:mr-52">
        <BalanceCard balance={balance} />
        <AccountInfoCard accountNumber={profile.accountNumber} payeeSummary={payeeSummary} />
      </div>

      <nav aria-label="Pintasan" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {SHORTCUTS.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            id={s.testId} data-testid={s.testId}
            className={`flex flex-col items-center justify-center gap-2 rounded-2xl border p-5 text-center font-semibold ${
              s.primary ? "border-primary bg-primary text-primary-foreground hover:bg-primary-hover" : "border-border bg-card hover:bg-muted"
            }`}
          >
            <NavIcon name={s.icon} className="h-7 w-7" />
            {s.label}
          </Link>
        ))}
      </nav>

      <section
        aria-labelledby="promo-title"
        className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-r from-card via-card to-hero-to/40 p-6 sm:p-8"
      >
        <div className="relative z-10 max-w-xl space-y-3">
          <h2 id="promo-title" className="text-2xl font-extrabold sm:text-3xl">
            Latih skill testing-mu bersama <span className="text-accent">MeowBank!</span>
          </h2>
          <p className="text-muted-foreground">Transfer, mutasi, dan API siap diuji kapan saja. Datanya fiktif dan bisa direset.</p>
          <a
            href={BELAJARAUTOMATION_URL}
            id="account-promo-link" data-testid="account-promo-link"
            className="inline-flex items-center gap-2 rounded-full border border-foreground px-4 py-2 text-sm font-semibold hover:bg-muted"
          >
            Pelajari Selengkapnya <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </a>
        </div>
        <BrandIcon className="pointer-events-none absolute -bottom-2 right-6 hidden h-40 w-40 sm:block" />
      </section>

      <section aria-labelledby="recent-title" className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="recent-title" className="flex items-center gap-2 text-xl font-bold">
            <Clock aria-hidden="true" className="h-6 w-6" /> Aktivitas Terbaru
          </h2>
          <Link href="/akun/mutasi" id="recent-see-all" data-testid="recent-see-all" className="inline-flex items-center gap-1 font-semibold text-accent underline">
            Lihat Semua <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
        {recent.length > 0 ? (
          <TransactionTable transactions={recent} caption="Lima transaksi terakhir" testIdPrefix="recent" />
        ) : (
          <p id="recent-empty" data-testid="recent-empty" className="text-muted-foreground">
            Belum ada transaksi.
          </p>
        )}
      </section>
    </div>
  );
}
