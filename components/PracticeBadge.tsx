import { FlaskConical } from "lucide-react";
import Link from "next/link";

interface Settings {
  bugMode: boolean;
  slowNetwork: boolean;
  randomErrors: boolean;
}

/** Label di header saat Mode Latihan aktif, agar perilaku aneh tidak dikira bug sungguhan (FR-09). */
export default function PracticeBadge({ settings }: { settings: Settings }) {
  const active = [settings.bugMode && "Bug", settings.slowNetwork && "Lambat", settings.randomErrors && "Error acak"].filter(Boolean);
  if (active.length === 0) return null;
  return (
    <Link
      href="/akun/mode-latihan"
      id="header-practice-mode" data-testid="header-practice-mode"
      className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-primary px-3 py-1.5 text-xs font-bold text-accent hover:bg-muted"
    >
      <FlaskConical aria-hidden="true" className="h-4 w-4 shrink-0" />
      <span className="truncate">
        <span className="hidden sm:inline">Mode Latihan: </span>
        {active.join(", ")}
      </span>
    </Link>
  );
}
