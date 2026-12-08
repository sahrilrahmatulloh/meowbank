import AccountNav from "@/components/AccountNav";
import Logo from "@/components/Logo";
import LogoutButton from "@/components/LogoutButton";
import SessionWatcher from "@/components/SessionWatcher";
import SiteFooter from "@/components/SiteFooter";
import ThemeToggle from "@/components/ThemeToggle";
import { requirePageSession } from "@/lib/server/page-session";

export default async function AccountLayout({ children }: LayoutProps<"/akun">) {
  const session = await requirePageSession();

  return (
    <>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Logo href="/akun" />
          <div className="flex items-center gap-2">
            <p className="text-sm">
              <span className="sr-only">Masuk sebagai </span>
              <span data-testid="header-user-name" className="font-semibold">
                {session.data.profile.name}
              </span>
            </p>
            {/* Label status Mode Latihan (FR-09) ditambahkan di Tahap 5. */}
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </header>
      <AccountNav />
      <main id="konten" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        {children}
      </main>
      <SiteFooter />
      <SessionWatcher />
    </>
  );
}
