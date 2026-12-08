"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ACCOUNT_NAV } from "@/lib/nav";
import NavIcon from "./NavIcon";

/** Menu akun: vertikal di sidebar (layar lebar), baris yang bisa digeser di layar kecil. */
export default function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu akun">
      <ul className="flex gap-2 overflow-x-auto px-4 py-3 lg:flex-col lg:overflow-visible lg:px-4 lg:py-2">
        {ACCOUNT_NAV.map((item) => {
          const active = item.href === "/akun" ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                id={item.testId} data-testid={item.testId}
                aria-current={active ? "page" : undefined}
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-muted aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground lg:px-4 lg:py-3 lg:text-base"
              >
                <NavIcon name={item.icon} />
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
