import Link from "next/link";

import BrandIcon from "./BrandIcon";

/** `compact`: di layar kecil hanya ikon (nama tetap terbaca pembaca layar). */
export default function Logo({ href = "/", testId = "header-logo", compact = false }: { href?: string; testId?: string; compact?: boolean }) {
  return (
    <Link href={href} id={testId} data-testid={testId} className="inline-flex items-center gap-2 text-xl font-extrabold tracking-tight">
      <BrandIcon className="h-10 w-10 shrink-0" priority />
      <span className={compact ? "sr-only sm:not-sr-only" : undefined}>
        Meow<span className="text-accent">Bank</span>
      </span>
    </Link>
  );
}
