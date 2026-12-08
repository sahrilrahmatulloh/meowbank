import type { Metadata } from "next";
import Link from "next/link";

import { formatRupiah } from "@/lib/format";
import { requirePageSession } from "@/lib/server/page-session";

export const metadata: Metadata = { title: "Beranda Akun" };

export default async function AccountHomePage() {
  const session = await requirePageSession();
  const { profile, balance } = session.data;

  return (
    <section aria-labelledby="page-title" className="space-y-6">
      <h1 id="page-title" data-testid="page-title" className="text-2xl font-bold">
        Halo, <span data-testid="account-name">{profile.name}</span>
      </h1>
      <dl className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5">
          <dt className="text-sm text-muted-foreground">Nomor rekening demo</dt>
          <dd data-testid="account-number" className="mt-1 font-mono text-lg font-semibold">
            {profile.accountNumber}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <dt className="text-sm text-muted-foreground">Saldo</dt>
          <dd data-testid="account-balance" className="mt-1 text-2xl font-bold">
            {formatRupiah(balance)}
          </dd>
        </div>
      </dl>
      <div data-testid="coming-soon" className="rounded-xl border border-dashed border-border bg-card p-6">
        <p className="font-semibold">Segera hadir</p>
        <p className="mt-1 text-muted-foreground">
          Aktivitas terakhir, tampilkan/sembunyikan saldo, dan pintasan transfer sedang disiapkan. Sementara itu, kamu bisa mengatur
          data sandbox di{" "}
          <Link href="/akun/pengaturan" className="font-semibold text-primary underline">
            Profil dan Pengaturan
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
