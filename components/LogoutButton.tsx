"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { apiFetch } from "@/lib/api-client";

export default function LogoutButton() {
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
    <button
      type="button"
      data-testid="header-logout"
      onClick={onClick}
      disabled={pending}
      className="rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-70"
    >
      {pending ? "Keluar…" : "Keluar"}
    </button>
  );
}
