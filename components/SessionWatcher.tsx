"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { ACTIVITY_EVENT, SESSION_IDLE_SECONDS } from "@/lib/config";

/**
 * Mengarahkan ke halaman Masuk setelah 30 menit tanpa aktivitas (FR-02).
 * Aktivitas = setiap pemanggilan API dari UI dan setiap perpindahan halaman,
 * sama dengan yang dihitung server.
 */
export default function SessionWatcher() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let timer: number;
    const expire = () => {
      // Server juga sudah atau akan menolak sesi ini; keluar agar keduanya konsisten.
      void fetch("/api/v1/auth/logout", { method: "POST", credentials: "same-origin", keepalive: true }).finally(() => {
        router.replace("/masuk?sesi=berakhir");
      });
    };
    const restart = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(expire, SESSION_IDLE_SECONDS * 1000);
    };
    restart();
    window.addEventListener(ACTIVITY_EVENT, restart);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(ACTIVITY_EVENT, restart);
    };
  }, [pathname, router]);

  return null;
}
