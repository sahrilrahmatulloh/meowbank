import Link from "next/link";

import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

export default function PublicHeader() {
  return (
    <header className="border-b border-border bg-sidebar">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Logo />
        <nav aria-label="Navigasi utama" className="flex items-center gap-2 text-sm">
          <Link href="/api/docs" data-testid="nav-api-docs" className="rounded-full px-3 py-2 font-semibold hover:bg-muted">
            Dokumentasi API
          </Link>
          <Link
            href="/masuk"
            data-testid="nav-login"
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
