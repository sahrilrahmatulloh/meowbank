import type { Metadata } from "next";

import UserAvatar from "@/components/UserAvatar";
import { formatTanggalWaktu } from "@/lib/format";
import { requirePageSession } from "@/lib/server/page-session";
import { toMe } from "@/lib/server/views";
import ResetSandbox from "./ResetSandbox";

export const metadata: Metadata = { title: "Profil dan Pengaturan" };

export default async function SettingsPage() {
  const me = toMe(await requirePageSession());
  const rows = [
    { label: "Nama", value: me.name, testId: "profile-name" },
    { label: "Nomor rekening", value: me.accountNumber, testId: "profile-account-number" },
    { label: "Email demo", value: me.email, testId: "profile-email" },
    { label: "Nomor HP demo", value: me.phone, testId: "profile-phone" },
  ];

  return (
    <div className="space-y-8">
      <h1 id="page-title" data-testid="page-title" className="text-2xl font-bold">
        Profil dan Pengaturan
      </h1>

      <section aria-labelledby="profile-title" className="space-y-3">
        <h2 id="profile-title" className="text-xl font-bold">Profil</h2>
        <div className="flex items-center gap-4">
          <UserAvatar username={me.username} size={80} testId="profile-avatar" />
          <div>
            <p className="text-lg font-bold">{me.name}</p>
            <p className="text-sm text-muted-foreground">@{me.username}</p>
          </div>
        </div>
        <dl className="divide-y divide-border rounded-xl border border-border bg-card">
          {rows.map((row) => (
            <div key={row.testId} className="flex flex-wrap justify-between gap-2 px-4 py-3">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd id={row.testId} data-testid={row.testId} className="font-semibold">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">Ubah profil dan ganti PIN transaksi segera hadir.</p>
      </section>

      <section aria-labelledby="sandbox-title" className="space-y-3">
        <h2 id="sandbox-title" className="text-xl font-bold">Data sandbox</h2>
        <p>
          Semua perubahan kamu tersimpan di sandbox milik sesi login ini saja. Sandbox dihapus otomatis 24 jam setelah aktivitas
          terakhir (sekitar{" "}
          <span id="sandbox-expires-at" data-testid="sandbox-expires-at">{formatTanggalWaktu(me.sandbox.expiresAt)}</span>). Versi data awal:{" "}
          <span id="sandbox-seed-version" data-testid="sandbox-seed-version" className="font-mono">{me.sandbox.seedVersion}</span>.
        </p>
        <ResetSandbox />
      </section>
    </div>
  );
}
