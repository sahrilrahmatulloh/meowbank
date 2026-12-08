import { ArrowLeftRight, FileText, GraduationCap, House, Settings, Star } from "lucide-react";

import type { NavIcon as NavIconName } from "@/lib/nav";

const ICONS = {
  home: House,
  transfer: ArrowLeftRight,
  mutasi: FileText,
  payees: Star,
  practice: GraduationCap,
  settings: Settings,
} as const;

export default function NavIcon({ name, className = "h-5 w-5" }: { name: NavIconName; className?: string }) {
  const Icon = ICONS[name];
  return <Icon aria-hidden="true" className={className} />;
}
