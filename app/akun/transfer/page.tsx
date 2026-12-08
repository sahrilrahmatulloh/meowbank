import type { Metadata } from "next";

import RelatedLearning from "@/components/RelatedLearning";

import { dailyTransferUsed } from "@/lib/server/banking";
import { requirePageSession } from "@/lib/server/page-session";
import { DAILY_TRANSFER_LIMIT } from "@/lib/transfer-rules";
import TransferWizard from "./TransferWizard";

export const metadata: Metadata = { title: "Transfer" };

export default async function TransferPage({ searchParams }: PageProps<"/akun/transfer">) {
  const session = await requirePageSession();
  const { profile, balance, payees } = session.data;
  // ?payee=<id> dari halaman Penerima Favorit langsung memilih penerima itu.
  const { payee } = await searchParams;
  const preselected = payees.find((p) => p.id === payee);

  return (
    <div className="space-y-6">
      <h1 id="page-title" data-testid="page-title" className="text-2xl font-bold">
        Transfer
      </h1>
      <TransferWizard
        key={preselected?.id ?? "baru"}
        initialRecipient={preselected ? { accountNumber: preselected.accountNumber, name: preselected.ownerName, bankCode: preselected.bankCode } : null}
        balance={balance}
        ownAccountNumber={profile.accountNumber}
        dailyRemaining={Math.max(0, DAILY_TRANSFER_LIMIT - dailyTransferUsed(session))}
        payees={payees.map(({ id, nickname, bankCode, accountNumber, ownerName }) => ({ id, nickname, bankCode, accountNumber, ownerName }))}
      />
      <RelatedLearning context="transfer" />
    </div>
  );
}
