import type { Metadata } from "next";

import ComingSoon from "@/components/ComingSoon";
import { requirePageSession } from "@/lib/server/page-session";

export const metadata: Metadata = { title: "Mutasi" };

export default async function Page() {
  await requirePageSession();
  return <ComingSoon title="Mutasi" description="Daftar transaksi dengan filter, pagination, dan unduh CSV sedang disiapkan." />;
}
