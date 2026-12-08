"use client";

import { ArrowLeftRight, Bell, Info, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { apiFetch, isSessionError } from "@/lib/api-client";
import { formatTanggalPendek } from "@/lib/format";
import { useDismiss } from "@/lib/use-dismiss";

export interface NotificationView {
  id: string;
  type: "WELCOME" | "TIP" | "TRANSFER_OUT";
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  transferId: string | null;
}

interface NotificationList {
  data: NotificationView[];
  unreadCount: number;
}

const ICONS = { WELCOME: Sparkles, TIP: Info, TRANSFER_OUT: ArrowLeftRight } as const;

/** Lonceng notifikasi di bilah atas: badge jumlah belum dibaca dan panel daftar notifikasi. */
export default function NotificationBell({ initial }: { initial: NotificationList }) {
  const router = useRouter();
  const pathname = usePathname();
  const [list, setList] = useState(initial);
  const [open, setOpen] = useState(false);
  const panelId = "notifications-panel";
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, wrapper, button);

  const refresh = useCallback(async () => {
    const result = await apiFetch<NotificationList>("/notifications");
    if (result.ok) setList(result.data);
    else if (isSessionError(result.error)) router.replace("/masuk?sesi=berakhir");
  }, [router]);

  // Muat ulang setiap pindah halaman, mis. setelah transfer berhasil menuju bukti transfer.
  const firstPath = useRef(pathname);
  useEffect(() => {
    if (pathname === firstPath.current) return;
    firstPath.current = pathname;
    void refresh();
  }, [pathname, refresh]);

  async function markRead(id: string) {
    setList((current) => ({
      data: current.data.map((n) => (n.id === id ? { ...n, read: true } : n)),
      unreadCount: current.data.filter((n) => !n.read && n.id !== id).length,
    }));
    await apiFetch(`/notifications/${id}`, { method: "PATCH", body: { read: true } });
  }

  async function markAllRead() {
    const result = await apiFetch<NotificationList>("/notifications/read-all", { method: "POST" });
    if (result.ok) setList(result.data);
  }

  const label = list.unreadCount > 0 ? `Notifikasi, ${list.unreadCount} belum dibaca` : "Notifikasi";

  return (
    <div ref={wrapper} className="relative">
      <button
        ref={button}
        type="button"
        id="header-notifications" data-testid="header-notifications"
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void refresh();
        }}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card hover:bg-muted"
      >
        <Bell aria-hidden="true" className="h-5 w-5" />
        {list.unreadCount > 0 && (
          <span
            aria-hidden="true"
            id="header-notifications-badge" data-testid="header-notifications-badge"
            className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-700 px-1 text-xs font-bold text-white"
          >
            {list.unreadCount > 9 ? "9+" : list.unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          data-testid="notifications-panel"
          className="absolute right-0 z-20 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-border bg-card p-2 shadow-xl"
        >
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <p className="font-bold">Notifikasi</p>
            {list.unreadCount > 0 && (
              <button type="button" id="notifications-read-all" data-testid="notifications-read-all" onClick={markAllRead} className="text-sm font-semibold text-accent underline">
                Tandai semua dibaca
              </button>
            )}
          </div>
          {list.data.length === 0 ? (
            <p id="notifications-empty" data-testid="notifications-empty" className="px-3 py-4 text-sm text-muted-foreground">
              Belum ada notifikasi.
            </p>
          ) : (
            <ul className="max-h-96 space-y-1 overflow-y-auto">
              {list.data.map((n) => {
                const Icon = ICONS[n.type];
                const body = (
                  <>
                    <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-semibold">
                        {n.title}
                        {!n.read && (
                          <>
                            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-primary" />
                            <span className="sr-only">(belum dibaca)</span>
                          </>
                        )}
                      </span>
                      <span className="block text-sm text-muted-foreground">{n.message}</span>
                      <span className="block text-xs text-muted-foreground">{formatTanggalPendek(n.createdAt)}</span>
                    </span>
                  </>
                );
                const itemClass = `flex w-full gap-3 rounded-xl px-3 py-2 text-left hover:bg-muted ${n.read ? "" : "bg-muted/60"}`;
                return (
                  <li key={n.id} id={`notification-item-${n.id}`} data-testid="notification-item" data-read={n.read}>
                    {n.transferId ? (
                      <Link
                        href={`/akun/transfer/${n.transferId}`}
                        onClick={() => {
                          void markRead(n.id);
                          close();
                        }}
                        className={itemClass}
                      >
                        {body}
                      </Link>
                    ) : (
                      <button type="button" onClick={() => void markRead(n.id)} className={itemClass}>
                        {body}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
