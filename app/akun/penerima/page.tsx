import type { Metadata } from "next";

import ComingSoon from "@/components/ComingSoon";
import { requirePageSession } from "@/lib/server/page-session";

export const metadata: Metadata = { title: "Penerima Favorit" };

export default async function Page() {
  await requirePageSession();
  return <ComingSoon title="Penerima Favorit" description="Kelola penerima favorit sedang disiapkan." />;
}
