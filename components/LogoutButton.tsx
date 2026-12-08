"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { apiFetch } from "@/lib/api-client";

export default function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    // Sesi yang sudah tidak valid tetap dianggap keluar.
    await apiFetch("/auth/logout", { method: "POST" });
    router.replace("/masuk?keluar=1");
    router.refresh();
  }

  return (
    <button type="button" id="header-logout" data-testid="header-logout" onClick={onClick} disabled={pending} className={className}>
      <LogOut aria-hidden="true" className="h-4 w-4" />
      {pending ? "Keluar…" : "Keluar"}
    </button>
  );
}
