"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { apiFetch, isSessionError } from "@/lib/api-client";

interface Settings {
  bugMode: boolean;
  slowNetwork: boolean;
  randomErrors: boolean;
}

/** Pengaturan Mode Latihan (FR-09) lewat PUT /api/v1/sandbox/settings. */
export default function PracticeSettingsForm({
  initial,
  bugCount,
  answerKeyUrl,
}: {
  initial: Settings;
  bugCount: number;
  answerKeyUrl: string;
}) {
  const router = useRouter();
  const [settings, setSettings] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "success" | "error"; message: string } | null>(null);

  const options: { key: keyof Settings; title: string; description: React.ReactNode }[] = [
    {
      key: "bugMode",
      title: "Mode bug",
      description: (
        <>
          Menyalakan {bugCount} bug yang sengaja ditanam (BUG-01 sampai BUG-{String(bugCount).padStart(2, "0")}) untuk latihan eksploratif dan
          menulis bug report. Kunci jawabannya ada di{" "}
          <a href={answerKeyUrl} className="font-semibold text-accent underline">
            belajarautomation
          </a>
          .
        </>
      ),
    },
    { key: "slowNetwork", title: "Jaringan lambat", description: "Setiap halaman dan respons API ditunda 2 sampai 5 detik secara acak, untuk latihan wait." },
    {
      key: "randomErrors",
      title: "Error acak",
      description: "Sekitar 10% permintaan API gagal dengan error 500 dan pesan ramah, untuk latihan retry dan penanganan error.",
    },
  ];

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setStatus(null);
    const result = await apiFetch<Settings>("/sandbox/settings", { method: "PUT", body: settings });
    setSaving(false);
    if (result.ok) {
      setStatus({ kind: "success", message: "Pengaturan Mode Latihan disimpan." });
      router.refresh();
      return;
    }
    if (isSessionError(result.error)) return router.replace("/masuk?sesi=berakhir");
    setStatus({ kind: "error", message: result.error.message });
  }

  return (
    <form onSubmit={save} id="practice-form" data-testid="practice-form" className="space-y-4">
      <fieldset className="space-y-3">
        <legend className="sr-only">Mode yang aktif</legend>
        {options.map((o) => (
          <div key={o.key} className="flex items-start gap-4 rounded-2xl border border-border bg-card p-4">
            <input
              id={`practice-${o.key}`}
              type="checkbox"
              data-testid={`practice-${o.key}`}
              checked={settings[o.key]}
              onChange={(e) => setSettings((s) => ({ ...s, [o.key]: e.target.checked }))}
              aria-describedby={`practice-${o.key}-desc`}
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--primary)]"
            />
            <div>
              <label htmlFor={`practice-${o.key}`} className="font-semibold">
                {o.title}
              </label>
              <p id={`practice-${o.key}-desc`} className="text-sm text-muted-foreground">
                {o.description}
              </p>
            </div>
          </div>
        ))}
      </fieldset>
      <button
        type="submit"
        id="practice-save" data-testid="practice-save"
        disabled={saving}
        aria-busy={saving}
        className="rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70"
      >
        {saving ? "Menyimpan…" : "Simpan pengaturan"}
      </button>
      <div aria-live="polite">
        {status && (
          <p
            role={status.kind === "error" ? "alert" : "status"}
            id="practice-status" data-testid="practice-status"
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
    </form>
  );
}
