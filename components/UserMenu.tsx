"use client";

import { ChevronDown, Settings } from "lucide-react";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";

import { useDismiss } from "@/lib/use-dismiss";
import LogoutButton from "./LogoutButton";
import UserAvatar from "./UserAvatar";

const itemClass = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-muted disabled:opacity-70";

/** Avatar dengan menu Profil dan Keluar. Tutup dengan Escape atau klik di luar. */
export default function UserMenu({ username, name, accountNumber }: { username: string; name: string; accountNumber: string }) {
  const [open, setOpen] = useState(false);
  const menuId = "user-menu";
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, wrapper, button);

  return (
    <div ref={wrapper} className="relative">
      <button
        ref={button}
        type="button"
        id="header-user-menu" data-testid="header-user-menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className="flex max-w-[11rem] items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-3 hover:bg-muted sm:max-w-[14rem]"
      >
        <UserAvatar username={username} size={32} testId="header-avatar" />
        <span className="sr-only">Menu akun, masuk sebagai </span>
        <span id="header-user-name" data-testid="header-user-name" className="truncate text-sm font-semibold">
          {name}
        </span>
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
      </button>
      {open && (
        <div
          id={menuId}
          data-testid="user-menu"
          className="absolute right-0 z-20 mt-2 w-64 space-y-1 rounded-2xl border border-border bg-card p-2 shadow-xl"
        >
          <div className="flex items-center gap-3 px-3 py-2">
            <UserAvatar username={username} size={44} />
            <div className="min-w-0">
              <p className="truncate font-semibold">{name}</p>
              <p className="font-mono text-sm text-muted-foreground">{accountNumber}</p>
            </div>
          </div>
          <Link href="/akun/pengaturan" id="user-menu-settings" data-testid="user-menu-settings" onClick={close} className={itemClass}>
            <Settings aria-hidden="true" className="h-4 w-4" />
            Profil dan Pengaturan
          </Link>
          <LogoutButton className={itemClass} />
        </div>
      )}
    </div>
  );
}
