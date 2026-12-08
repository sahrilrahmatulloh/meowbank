import AccountNav from "@/components/AccountNav";
import BrandIcon from "@/components/BrandIcon";
import Logo from "@/components/Logo";
import NotificationBell from "@/components/NotificationBell";
import PracticeBadge from "@/components/PracticeBadge";
import SessionWatcher from "@/components/SessionWatcher";
import SiteFooter from "@/components/SiteFooter";
import ThemeToggle from "@/components/ThemeToggle";
import UserMenu from "@/components/UserMenu";
import { listNotifications } from "@/lib/server/notifications";
import { requirePageSession } from "@/lib/server/page-session";

/**
 * Layar lebar: sidebar (logo, menu, tagline) di kiri, bilah atas dan konten di kanan.
 * Layar kecil: bilah atas, lalu menu yang bisa digeser, lalu konten.
 */
export default async function AccountLayout({ children }: LayoutProps<"/akun">) {
  const session = await requirePageSession();
  const { name, accountNumber } = session.data.profile;
  const notifications = listNotifications(session);

  return (
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[17rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 lg:col-start-2 lg:row-start-1 lg:justify-end lg:px-8">
        <div className="lg:hidden">
          <Logo href="/akun" compact />
        </div>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <PracticeBadge settings={session.data.settings} />
          <NotificationBell initial={notifications} />
          <ThemeToggle />
          <UserMenu username={session.username} name={name} accountNumber={accountNumber} />
        </div>
      </header>

      <aside className="border-b border-border bg-sidebar lg:sticky lg:top-9 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:flex lg:h-[calc(100dvh-2.25rem)] lg:flex-col lg:border-b-0 lg:border-r">
        <div className="hidden px-8 py-6 lg:block">
          <Logo href="/akun" testId="sidebar-logo" />
        </div>
        <AccountNav />
        <div className="relative mt-auto hidden overflow-hidden border-t border-border px-8 py-6 lg:block">
          <BrandIcon className="absolute -right-4 -top-2 h-24 w-24 opacity-15" />
          <p className="font-semibold">MeowBank</p>
          <p className="text-sm text-muted-foreground">Selalu ada untuk latihanmu</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col lg:col-start-2 lg:row-start-2">
        <main id="konten" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 lg:px-8">
          {children}
        </main>
        <SiteFooter />
      </div>
      <SessionWatcher />
    </div>
  );
}
