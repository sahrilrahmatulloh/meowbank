import type { Metadata } from "next";

import RelatedLearning from "@/components/RelatedLearning";

import { requirePageSession } from "@/lib/server/page-session";
import { MAX_PAYEES, NICKNAME_MAX_LENGTH } from "@/lib/server/payees";
import PayeeManager from "./PayeeManager";

export const metadata: Metadata = { title: "Penerima Favorit" };

export default async function PayeesPage() {
  const session = await requirePageSession();
  return (
    <div className="space-y-6">
      <h1 id="page-title" data-testid="page-title" className="text-2xl font-bold">
        Penerima Favorit
      </h1>
      <PayeeManager
        initialPayees={session.data.payees}
        ownAccountNumber={session.data.profile.accountNumber}
        maxPayees={MAX_PAYEES}
        nicknameMax={NICKNAME_MAX_LENGTH}
      />
      <RelatedLearning context="payees" />
    </div>
  );
}
