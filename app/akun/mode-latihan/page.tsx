import type { Metadata } from "next";

import ComingSoon from "@/components/ComingSoon";
import { requirePageSession } from "@/lib/server/page-session";

export const metadata: Metadata = { title: "Mode Latihan" };

export default async function Page() {
  await requirePageSession();
  return <ComingSoon title="Mode Latihan" description="Mode bug, jaringan lambat, dan error acak sedang disiapkan." />;
}
