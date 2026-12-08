"use client";

import { useEffect, useRef, useState } from "react";

import { OTP_DEMO_CODE } from "@/lib/transfer-rules";

export type OtpOutcome =
  /** Kode salah atau kedaluwarsa: tetap di form OTP. */
  | { kind: "retry"; message: string }
  /** Proses dibatalkan (mis. 3 kali salah): pemanggil kembali ke langkah sebelumnya. */
  | { kind: "cancelled"; message: string }
  | { kind: "ok" };

const input = "w-full rounded-lg border border-border bg-card px-3 py-2.5 text-center font-mono text-2xl tracking-[0.5em] aria-[invalid=true]:border-danger";

/**
 * Form OTP demo (FR-03): kode demo tertulis di layar, hitung mundur masa berlaku, dan "Kirim ulang"
 * setelah kedaluwarsa. Hitung mundur memakai jam browser, jadi bisa dimajukan dengan `page.clock` di test.
 */
export default function OtpForm({
  title,
  description,
  expiresIn,
  onVerify,
  onResend,
  onCancel,
}: {
  title: string;
  description: string;
  /** Detik sampai kode kedaluwarsa, dari server. */
  expiresIn: number;
  onVerify: (code: string) => Promise<OtpOutcome>;
  onResend: () => Promise<{ expiresIn: number } | { error: string }>;
  onCancel: () => void;
}) {
  const [deadline, setDeadline] = useState(() => Date.now() + expiresIn * 1000);
  const [now, setNow] = useState(() => Date.now());
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [pending, setPending] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    codeInput.current?.focus();
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const secondsLeft = Math.max(0, Math.ceil((deadline - now) / 1000));
  const expired = secondsLeft === 0;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!/^\d{6}$/.test(code)) {
      setError(code ? "Kode OTP harus 6 digit angka." : "Kode OTP wajib diisi.");
      return;
    }
    setPending(true);
    setError(undefined);
    setNotice(undefined);
    const outcome = await onVerify(code);
    setPending(false);
    if (outcome.kind === "retry") {
      setError(outcome.message);
      setCode("");
      codeInput.current?.focus();
    }
    // "ok" dan "cancelled" ditangani pemanggil (pindah halaman atau langkah).
  }

  async function resend() {
    setPending(true);
    setError(undefined);
    const result = await onResend();
    setPending(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setDeadline(Date.now() + result.expiresIn * 1000);
    setNow(Date.now());
    setNotice("Kode OTP baru sudah dikirim.");
    codeInput.current?.focus();
  }

  return (
    <form noValidate onSubmit={submit} id="otp-form" data-testid="otp-form" aria-labelledby="otp-title" className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <h2 id="otp-title" className="text-lg font-bold">
        {title}
      </h2>
      <p className="text-muted-foreground">{description}</p>
      <p className="rounded-lg bg-muted p-3">
        Kode OTP demo:{" "}
        <strong id="otp-demo-code" data-testid="otp-demo-code" className="font-mono text-lg">
          {OTP_DEMO_CODE}
        </strong>
        <span className="block text-sm text-muted-foreground">Bank demo: tidak ada SMS atau email yang dikirim.</span>
      </p>

      <div className="space-y-1.5">
        <label htmlFor="otp-code" className="block font-semibold">
          Kode OTP
        </label>
        <input
          ref={codeInput}
          id="otp-code"
          data-testid="otp-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "otp-error otp-countdown" : "otp-countdown"}
          className={input}
        />
        <p id="otp-countdown" data-testid="otp-countdown" aria-live="off" className={`text-sm ${expired ? "font-semibold text-danger" : "text-muted-foreground"}`}>
          {expired ? "Kode OTP kedaluwarsa. Tekan Kirim ulang." : `Kode berlaku ${secondsLeft} detik lagi.`}
        </p>
        {error && (
          <p id="otp-error" role="alert" data-testid="otp-error" className="text-sm font-medium text-danger">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" id="otp-notice" data-testid="otp-notice" className="text-sm font-medium text-success">
            {notice}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          id="otp-submit" data-testid="otp-submit"
          disabled={pending}
          aria-busy={pending}
          className="rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70"
        >
          {pending ? "Memeriksa…" : "Verifikasi"}
        </button>
        <button
          type="button"
          id="otp-resend" data-testid="otp-resend"
          onClick={resend}
          disabled={!expired || pending}
          className="rounded-lg border border-border px-4 py-2.5 font-semibold hover:bg-muted disabled:opacity-60"
        >
          Kirim ulang
        </button>
        <button type="button" id="otp-cancel" data-testid="otp-cancel" onClick={onCancel} disabled={pending} className="rounded-lg px-4 py-2.5 font-semibold underline">
          Batal
        </button>
      </div>
    </form>
  );
}
