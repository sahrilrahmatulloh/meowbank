"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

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
  const [otpNotice, setOtpNotice] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setFieldErrors({});
    setFormError(null);
    setOtpNotice(null);

    // Validasi dilakukan server, jadi pesan di UI selalu sama dengan API.
    const result = await apiFetch<{ token?: string; otpRequired?: boolean; message?: string }>("/auth/login", {
      method: "POST",
      body: { username: form.get("username"), password: form.get("password") },
    });

    if (result.ok && result.data.otpRequired) {
      setOtpNotice(result.data.message ?? "Akun ini butuh verifikasi OTP.");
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

  return (
    <form noValidate onSubmit={onSubmit} data-testid="login-form" className="space-y-4 rounded-2xl border border-border bg-card p-6">
      {formError && (
        <p role="alert" data-testid="login-error" className="rounded-lg bg-danger-soft p-3 font-medium text-danger">
          {formError}
        </p>
      )}
      {otpNotice && (
        <p role="status" data-testid="login-otp-notice" className="rounded-lg bg-muted p-3 font-medium">
          {otpNotice}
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
            data-testid="login-password-toggle"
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
        data-testid="login-submit"
        disabled={pending}
        aria-busy={pending}
        className="w-full rounded-full bg-primary px-4 py-3 font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70"
      >
        {pending ? "Memproses…" : "Masuk"}
      </button>
    </form>
  );
}
