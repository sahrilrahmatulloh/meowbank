import Link from "next/link";

import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

export default function PublicHeader() {
  return (
    <header className="border-b border-border bg-sidebar">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Logo />
        <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-1 text-sm sm:gap-2">
          <Link href="/latihan" id="nav-scenarios" data-testid="nav-scenarios" className="rounded-full px-3 py-2 font-semibold hover:bg-muted">
            Skenario Latihan
          </Link>
          <Link href="/api/docs" id="nav-api-docs" data-testid="nav-api-docs" className="rounded-full px-3 py-2 font-semibold hover:bg-muted">
            Dokumentasi API
          </Link>
          <Link
            href="/masuk"
            id="nav-login" data-testid="nav-login"
            className="rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            Masuk
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
