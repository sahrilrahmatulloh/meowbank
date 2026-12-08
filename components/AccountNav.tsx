"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ACCOUNT_NAV } from "@/lib/nav";

export default function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu akun" className="border-b border-border bg-card">
      <ul className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 py-2 text-sm">
        {ACCOUNT_NAV.map((item) => {
          const active = pathname === item.href;
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                data-testid={item.testId}
                aria-current={active ? "page" : undefined}
                className="block rounded-lg px-3 py-2 font-medium hover:bg-muted aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
