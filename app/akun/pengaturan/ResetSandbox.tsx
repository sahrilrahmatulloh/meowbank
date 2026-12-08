"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { apiFetch, isSessionError } from "@/lib/api-client";

/** Reset data (FR-08) lewat endpoint yang sama dengan API: POST /api/v1/sandbox/reset. */
export default function ResetSandbox() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ kind: "success" | "error"; message: string } | null>(null);

  async function onReset() {
    setPending(true);
    setStatus(null);
    const result = await apiFetch<{ message: string }>("/sandbox/reset", { method: "POST" });
    if (!result.ok && isSessionError(result.error)) {
      router.replace("/masuk?sesi=berakhir");
      return;
    }
    setStatus(result.ok ? { kind: "success", message: result.data.message } : { kind: "error", message: result.error.message });
    setPending(false);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        id="settings-reset" data-testid="settings-reset"
        onClick={onReset}
        disabled={pending}
        aria-busy={pending}
        className="rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70"
      >
        {pending ? "Mereset…" : "Reset data sandbox"}
      </button>
      <p className="text-sm text-muted-foreground">
        Mengembalikan saldo, mutasi, penerima, profil, notifikasi, Mode Latihan, dan kunci login ke kondisi awal.
      </p>
      <div aria-live="polite">
        {status && (
          <p
            role={status.kind === "error" ? "alert" : "status"}
            id="settings-reset-status" data-testid="settings-reset-status"
            className={
              status.kind === "success"
                ? "rounded-lg bg-success-soft p-3 font-medium text-success"
                : "rounded-lg bg-danger-soft p-3 font-medium text-danger"
            }
          >
            {status.message}
          </p>
        )}
      </div>
    </div>
  );
}
