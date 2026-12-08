"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import OtpForm, { type OtpOutcome } from "@/components/OtpForm";
import { apiFetch } from "@/lib/api-client";

type Fields = { username?: string; password?: string };

const inputClass =
  "w-full rounded-lg border border-border bg-card px-3 py-2.5 text-base aria-[invalid=true]:border-danger";

export default function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Fields>({});
  const [formError, setFormError] = useState<string | null>(null);
  // Akun OTP (mochi): langkah kedua setelah password benar (FR-03).
  const [otp, setOtp] = useState<{ otpToken: string; expiresIn: number } | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setFieldErrors({});
    setFormError(null);

    // Validasi dilakukan server, jadi pesan di UI selalu sama dengan API.
    const result = await apiFetch<{ token?: string; otpRequired?: boolean; otpToken?: string; expiresIn?: number }>("/auth/login", {
      method: "POST",
      body: { username: form.get("username"), password: form.get("password") },
    });

    if (result.ok && result.data.otpRequired && result.data.otpToken) {
      setOtp({ otpToken: result.data.otpToken, expiresIn: result.data.expiresIn ?? 60 });
      setPending(false);
      return;
    }
    if (result.ok) {
      router.replace(next);
      router.refresh();
      return;
    }
    if (result.error.code === "VALIDATION_ERROR" && result.error.fields) {
      setFieldErrors(result.error.fields);
    } else {
      setFormError(result.error.message);
    }
    setPending(false);
  }

  async function verifyOtp(code: string): Promise<OtpOutcome> {
    if (!otp) return { kind: "cancelled", message: "" };
    const result = await apiFetch("/auth/otp", { method: "POST", body: { otpToken: otp.otpToken, code } });
    if (result.ok) {
      router.replace(next);
      router.refresh();
      return { kind: "ok" };
    }
    if (result.error.code === "OTP_INVALID" || result.error.code === "OTP_EXPIRED") return { kind: "retry", message: result.error.message };
    // 3 kali salah atau sesi OTP habis: kembali ke form masuk dengan pesan.
    setOtp(null);
    setFormError(result.error.message);
    return { kind: "cancelled", message: result.error.message };
  }

  async function resendOtp() {
    if (!otp) return { error: "Sesi OTP tidak ditemukan." };
    const result = await apiFetch<{ expiresIn: number }>("/auth/otp/resend", { method: "POST", body: { otpToken: otp.otpToken } });
    return result.ok ? { expiresIn: result.data.expiresIn } : { error: result.error.message };
  }

  if (otp) {
    return (
      <OtpForm
        title="Verifikasi OTP"
        description="Akun ini butuh kode OTP setiap masuk."
        expiresIn={otp.expiresIn}
        onVerify={verifyOtp}
        onResend={resendOtp}
        onCancel={() => setOtp(null)}
      />
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} id="login-form" data-testid="login-form" className="space-y-4 rounded-2xl border border-border bg-card p-6">
      {formError && (
        <p role="alert" id="login-error" data-testid="login-error" className="rounded-lg bg-danger-soft p-3 font-medium text-danger">
          {formError}
        </p>
      )}

      <div className="space-y-1.5">
        <label htmlFor="login-username" className="block font-semibold">
          Username
        </label>
        <input
          id="login-username"
          name="username"
          data-testid="login-username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={Boolean(fieldErrors.username)}
          aria-describedby={fieldErrors.username ? "login-username-error" : undefined}
          className={inputClass}
        />
        {fieldErrors.username && (
          <p id="login-username-error" data-testid="login-username-error" className="text-sm font-medium text-danger">
            {fieldErrors.username}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="login-password" className="block font-semibold">
          Password
        </label>
        <div className="flex gap-2">
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            data-testid="login-password"
            autoComplete="current-password"
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
            className={inputClass}
          />
          <button
            type="button"
            id="login-password-toggle" data-testid="login-password-toggle"
            aria-controls="login-password"
            aria-pressed={showPassword}
            onClick={() => setShowPassword((v) => !v)}
            className="shrink-0 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted"
          >
            {showPassword ? "Sembunyikan" : "Tampilkan"}
            <span className="sr-only"> password</span>
          </button>
        </div>
        {fieldErrors.password && (
          <p id="login-password-error" data-testid="login-password-error" className="text-sm font-medium text-danger">
            {fieldErrors.password}
          </p>
        )}
      </div>

      <button
        type="submit"
        id="login-submit" data-testid="login-submit"
        disabled={pending}
        aria-busy={pending}
        className="w-full rounded-full bg-primary px-4 py-3 font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70"
      >
        {pending ? "Memproses…" : "Masuk"}
      </button>
    </form>
  );
}
