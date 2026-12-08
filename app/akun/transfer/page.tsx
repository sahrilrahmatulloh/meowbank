import type { Metadata } from "next";

import ComingSoon from "@/components/ComingSoon";
import { requirePageSession } from "@/lib/server/page-session";

export const metadata: Metadata = { title: "Transfer" };

export default async function Page() {
  await requirePageSession();
  return <ComingSoon title="Transfer" description="Transfer ke sesama MeowBank dan ke FishBank sedang disiapkan." />;
}
