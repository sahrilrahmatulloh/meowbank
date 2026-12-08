import type { Metadata } from "next";

import RelatedLearning from "@/components/RelatedLearning";

import { BELAJARAUTOMATION_URL } from "@/lib/config";
import { requirePageSession } from "@/lib/server/page-session";
import { BUG_IDS } from "@/lib/server/practice";
import PracticeSettingsForm from "./PracticeSettingsForm";

export const metadata: Metadata = { title: "Mode Latihan" };

export default async function PracticeModePage() {
  const session = await requirePageSession();
  return (
    <div className="space-y-6">
      <h1 id="page-title" data-testid="page-title" className="text-2xl font-bold">
        Mode Latihan
      </h1>
      <p className="max-w-3xl text-muted-foreground">
        Pengaturan khusus latihan testing, hanya untuk sandbox sesi login ini. Saat ada mode yang aktif, labelnya tampil di bagian atas
        halaman agar perilaku aneh tidak dikira bug sungguhan. Reset data sandbox mematikan semua mode.
      </p>
      <PracticeSettingsForm initial={session.data.settings} bugCount={BUG_IDS.length} answerKeyUrl={BELAJARAUTOMATION_URL} />
      <RelatedLearning context="practice" />
    </div>
  );
}
