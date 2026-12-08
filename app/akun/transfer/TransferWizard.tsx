"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import OtpForm, { type OtpOutcome } from "@/components/OtpForm";
import { apiFetch, isSessionError, type ApiErrorBody } from "@/lib/api-client";
import { formatRupiah } from "@/lib/format";
import {
  ACCOUNT_NUMBER_PATTERN,
  BANK_NAMES,
  checkAmountRules,
  formatRupiahInput,
  NOTE_MAX_LENGTH,
  OTP_THRESHOLD,
  parseRupiahInput,
  TRANSFER_MESSAGES,
  transferFee,
  type BankCode,
} from "@/lib/transfer-rules";

interface PayeeOption {
  id: string;
  nickname: string;
  bankCode: BankCode;
  accountNumber: string;
  ownerName: string;
}

interface Recipient {
  accountNumber: string;
  name: string;
  bankCode: BankCode;
}

type Step = "recipient" | "amount" | "confirm";

const STEP_LABELS: Record<Step, string> = { recipient: "Pilih penerima", amount: "Isi nominal", confirm: "Konfirmasi" };
const STEPS: Step[] = ["recipient", "amount", "confirm"];

const input = "w-full rounded-lg border border-border bg-card px-3 py-2.5 text-base aria-[invalid=true]:border-danger";
const primaryBtn =
  "rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70";
const secondaryBtn = "rounded-lg border border-border px-4 py-2.5 font-semibold hover:bg-muted disabled:opacity-70";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} data-testid={id} className="text-sm font-medium text-danger">
      {message}
    </p>
  );
}

export default function TransferWizard({
  initialRecipient = null,
  balance,
  ownAccountNumber,
  dailyRemaining,
  payees,
}: {
  initialRecipient?: Recipient | null;
  balance: number;
  ownAccountNumber: string;
  dailyRemaining: number;
  payees: PayeeOption[];
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initialRecipient ? "amount" : "recipient");
  const [recipient, setRecipient] = useState<Recipient | null>(initialRecipient);

  // Langkah 1-2: penerima baru lewat pilih bank dan cek rekening.
  const [bank, setBank] = useState<BankCode>("MEOW");
  const [accountNumber, setAccountNumber] = useState("");
  const [checked, setChecked] = useState<Recipient | null>(null);
  const [accountError, setAccountError] = useState<string>();
  const [checking, setChecking] = useState(false);

  // Langkah 3: nominal dan berita.
  const [amountText, setAmountText] = useState("");
  const [note, setNote] = useState("");
  const [amountError, setAmountError] = useState<string>();
  const [noteError, setNoteError] = useState<string>();

  // Langkah 4-5: konfirmasi, OTP bila di atas Rp1.000.000, lalu kirim.
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [otp, setOtp] = useState<{ otpToken: string; expiresIn: number } | null>(null);
  const idempotencyKey = useRef<string>("");

  const amount = parseRupiahInput(amountText);
  const fee = transferFee(recipient?.bankCode ?? "MEOW");
  const needsOtp = amount > OTP_THRESHOLD;

  function choose(next: Recipient) {
    setRecipient(next);
    setStep("amount");
  }

  async function checkAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(null);
    const value = accountNumber.trim();
    if (!value) return setAccountError(TRANSFER_MESSAGES.accountRequired);
    if (!ACCOUNT_NUMBER_PATTERN.test(value)) return setAccountError(TRANSFER_MESSAGES.accountFormat);
    if (bank === "MEOW" && value === ownAccountNumber) return setAccountError(TRANSFER_MESSAGES.sameAccount);
    setAccountError(undefined);
    setChecking(true);
    const result = await apiFetch<Recipient>(`/accounts/${value}?bankCode=${bank}`);
    setChecking(false);
    if (result.ok) return setChecked(result.data);
    if (isSessionError(result.error)) return router.replace("/masuk?sesi=berakhir");
    setAccountError(result.error.fields?.accountNumber ?? result.error.message);
  }

  function toConfirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let nextAmountError: string | undefined;
    if (!amountText.trim()) nextAmountError = TRANSFER_MESSAGES.amountRequired;
    else if (Number.isNaN(amount)) nextAmountError = TRANSFER_MESSAGES.amountInteger;
    else if (amount <= 0) nextAmountError = TRANSFER_MESSAGES.amountPositive;
    else {
      // Urutan sama dengan server: minimal/maksimal, batas harian, lalu saldo (nominal + biaya).
      const rule = checkAmountRules(amount, fee, balance);
      if (rule && rule.code !== "INSUFFICIENT_BALANCE") nextAmountError = rule.message;
      else if (amount > dailyRemaining) nextAmountError = TRANSFER_MESSAGES.dailyLimit;
      else nextAmountError = rule?.message;
    }
    const nextNoteError = note.trim().length > NOTE_MAX_LENGTH ? TRANSFER_MESSAGES.noteTooLong : undefined;
    setAmountError(nextAmountError);
    setNoteError(nextNoteError);
    if (nextAmountError || nextNoteError) return;
    // Kunci baru untuk setiap konfirmasi; klik ganda dan langkah OTP memakai kunci yang sama.
    idempotencyKey.current = crypto.randomUUID();
    setSubmitError(undefined);
    setOtp(null);
    setStep("confirm");
  }

  function sendTransfer(extra: Record<string, string> = {}) {
    return apiFetch<{ id?: string; otpRequired?: boolean; otpToken?: string; expiresIn?: number }>("/transfers", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey.current },
      body: { bankCode: recipient!.bankCode, accountNumber: recipient!.accountNumber, amount, note: note.trim() || null, ...extra },
    });
  }

  /** Error dari server: kembali ke langkah yang berisi field itu (AUD-10), atau tampilkan di konfirmasi. */
  function showError(error: ApiErrorBody) {
    if (isSessionError(error)) return router.replace("/masuk?sesi=berakhir");
    const fields = error.fields ?? {};
    if (fields.accountNumber) {
      setAccountError(fields.accountNumber);
      setStep("recipient");
    } else if (fields.amount || fields.note) {
      setAmountError(fields.amount);
      setNoteError(fields.note);
      setStep("amount");
    } else {
      setSubmitError(error.message);
    }
  }

  async function submit() {
    if (submitting || !recipient) return;
    setSubmitting(true);
    setSubmitError(undefined);
    const result = await sendTransfer();
    if (result.ok && result.data.otpRequired && result.data.otpToken) {
      // Di atas Rp1.000.000: belum ada yang berubah sampai OTP benar (FR-03).
      setOtp({ otpToken: result.data.otpToken, expiresIn: result.data.expiresIn ?? 60 });
      setSubmitting(false);
      return;
    }
    if (result.ok && result.data.id) {
      router.push(`/akun/transfer/${result.data.id}`);
      return;
    }
    setSubmitting(false);
    if (!result.ok) showError(result.error);
  }

  async function verifyOtp(code: string): Promise<OtpOutcome> {
    if (!otp) return { kind: "cancelled", message: "" };
    const result = await sendTransfer({ otpToken: otp.otpToken, otpCode: code });
    if (result.ok && result.data.id) {
      router.push(`/akun/transfer/${result.data.id}`);
      return { kind: "ok" };
    }
    if (!result.ok && (result.error.code === "OTP_INVALID" || result.error.code === "OTP_EXPIRED")) {
      return { kind: "retry", message: result.error.message };
    }
    // 3 kali salah, sesi OTP habis, atau aturan lain gagal: proses dibatalkan, kembali ke konfirmasi.
    setOtp(null);
    const message = result.ok ? "Transfer dibatalkan. Silakan ulangi." : result.error.message;
    if (result.ok) setSubmitError(message);
    else showError(result.error);
    return { kind: "cancelled", message };
  }

  async function resendOtp() {
    if (!otp) return { error: "Sesi OTP tidak ditemukan." };
    const result = await apiFetch<{ expiresIn: number }>("/auth/otp/resend", { method: "POST", body: { otpToken: otp.otpToken } });
    return result.ok ? { expiresIn: result.data.expiresIn } : { error: result.error.message };
  }

  return (
    <div className="space-y-6">
      <ol aria-label="Langkah transfer" className="flex flex-wrap gap-2 text-sm">
        {STEPS.map((s, i) => (
          <li
            key={s}
            id={`transfer-step-${s}`} data-testid={`transfer-step-${s}`}
            aria-current={step === s ? "step" : undefined}
            className="rounded-full border border-border px-3 py-1 aria-[current=step]:bg-primary aria-[current=step]:font-semibold aria-[current=step]:text-primary-foreground"
          >
            {i + 1}. {STEP_LABELS[s]}
          </li>
        ))}
      </ol>

      <p className="text-sm">
        Saldo tersedia: <span id="transfer-balance" data-testid="transfer-balance" className="font-semibold">{formatRupiah(balance)}</span>
      </p>

      {step === "recipient" && (
        <div className="grid gap-6 md:grid-cols-2">
          <section aria-labelledby="payees-title" className="space-y-3 rounded-xl border border-border bg-card p-4">
            <h2 id="payees-title" className="text-lg font-bold">Penerima favorit</h2>
            {payees.length === 0 ? (
              <p id="transfer-payees-empty" data-testid="transfer-payees-empty" className="text-muted-foreground">Belum ada penerima favorit.</p>
            ) : (
              <ul className="space-y-2">
                {payees.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      id={`transfer-payee-${p.id}`} data-testid={`transfer-payee-${p.id}`}
                      onClick={() => choose({ accountNumber: p.accountNumber, name: p.ownerName, bankCode: p.bankCode })}
                      className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-left hover:bg-muted"
                    >
                      <span>
                        <span className="block font-semibold">{p.nickname}</span>
                        <span className="block text-sm text-muted-foreground">
                          {p.ownerName} · {BANK_NAMES[p.bankCode]} · {p.accountNumber}
                        </span>
                      </span>
                      {p.bankCode === "FISH" && <span className="text-sm text-muted-foreground">Biaya {formatRupiah(transferFee("FISH"))}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="new-recipient-title" className="space-y-3 rounded-xl border border-border bg-card p-4">
            <h2 id="new-recipient-title" className="text-lg font-bold">Penerima baru</h2>
            <form noValidate onSubmit={checkAccount} className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="transfer-bank" className="block font-semibold">Bank tujuan</label>
                <select
                  id="transfer-bank"
                  data-testid="transfer-bank"
                  value={bank}
                  onChange={(e) => {
                    setBank(e.target.value as BankCode);
                    setChecked(null);
                  }}
                  aria-describedby="transfer-bank-hint"
                  className={input}
                >
                  <option value="MEOW">MeowBank</option>
                  <option value="FISH">FishBank</option>
                </select>
                <p id="transfer-bank-hint" className="text-sm text-muted-foreground">
                  Sesama MeowBank gratis, ke FishBank biaya {formatRupiah(transferFee("FISH"))}.
                </p>
              </div>
              <div className="space-y-1">
                <label htmlFor="transfer-account" className="block font-semibold">Nomor rekening</label>
                <input
                  id="transfer-account"
                  data-testid="transfer-account"
                  inputMode="numeric"
                  autoComplete="off"
                  value={accountNumber}
                  onChange={(e) => {
                    setAccountNumber(e.target.value);
                    setChecked(null);
                  }}
                  aria-invalid={Boolean(accountError)}
                  aria-describedby={accountError ? "transfer-account-error" : "transfer-account-hint"}
                  className={input}
                />
                <p id="transfer-account-hint" className="text-sm text-muted-foreground">10 digit, mis. 7701000002.</p>
                <FieldError id="transfer-account-error" message={accountError} />
              </div>
              <button type="submit" id="transfer-check" data-testid="transfer-check" disabled={checking} aria-busy={checking} className={secondaryBtn}>
                {checking ? "Mengecek…" : "Cek rekening"}
              </button>
            </form>
            {checked && (
              <div id="transfer-account-result" data-testid="transfer-account-result" role="status" className="space-y-3 rounded-lg bg-muted p-3">
                <p>
                  Nama pemilik: <span id="transfer-account-name" data-testid="transfer-account-name" className="font-semibold">{checked.name}</span>
                </p>
                <button type="button" id="transfer-account-continue" data-testid="transfer-account-continue" onClick={() => choose(checked)} className={primaryBtn}>
                  Lanjut
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {step !== "recipient" && recipient && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
          <p>
            Ke <span id="transfer-recipient-name" data-testid="transfer-recipient-name" className="font-semibold">{recipient.name}</span> ·{" "}
            <span id="transfer-recipient-account" data-testid="transfer-recipient-account" className="font-mono">{recipient.accountNumber}</span> ·{" "}
            <span id="transfer-recipient-bank" data-testid="transfer-recipient-bank">{BANK_NAMES[recipient.bankCode]}</span>
          </p>
          {step === "amount" && (
            <button type="button" id="transfer-change-recipient" data-testid="transfer-change-recipient" onClick={() => setStep("recipient")} className={secondaryBtn}>
              Ganti penerima
            </button>
          )}
        </div>
      )}

      {step === "amount" && (
        <form noValidate onSubmit={toConfirm} aria-labelledby="amount-title" className="space-y-4 rounded-xl border border-border bg-card p-4">
          <h2 id="amount-title" className="text-lg font-bold">Nominal dan berita</h2>
          <div className="space-y-1">
            <label htmlFor="transfer-amount" className="block font-semibold">Nominal (Rp)</label>
            <input
              id="transfer-amount"
              data-testid="transfer-amount"
              inputMode="numeric"
              autoComplete="off"
              value={amountText}
              onChange={(e) => setAmountText(formatRupiahInput(e.target.value))}
              aria-invalid={Boolean(amountError)}
              aria-describedby={amountError ? "transfer-amount-error" : "transfer-amount-hint"}
              className={input}
            />
            <p id="transfer-amount-hint" className="text-sm text-muted-foreground">
              Minimal Rp10.000, maksimal Rp25.000.000 per transaksi. Sisa batas harian: {formatRupiah(dailyRemaining)}.
            </p>
            <FieldError id="transfer-amount-error" message={amountError} />
          </div>
          <div className="space-y-1">
            <label htmlFor="transfer-note" className="block font-semibold">Berita (opsional)</label>
            <input
              id="transfer-note"
              data-testid="transfer-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              aria-invalid={Boolean(noteError)}
              aria-describedby={noteError ? "transfer-note-error transfer-note-count" : "transfer-note-count"}
              className={input}
            />
            <p id="transfer-note-count" data-testid="transfer-note-count" className="text-sm text-muted-foreground">
              {note.trim().length}/{NOTE_MAX_LENGTH} karakter
            </p>
            <FieldError id="transfer-note-error" message={noteError} />
          </div>
          <button type="submit" id="transfer-next" data-testid="transfer-next" className={primaryBtn}>
            Lanjut ke konfirmasi
          </button>
        </form>
      )}

      {step === "confirm" && recipient && (
        <section aria-labelledby="confirm-title" className="space-y-4 rounded-xl border border-border bg-card p-4">
          <h2 id="confirm-title" className="text-lg font-bold">Konfirmasi transfer</h2>
          <dl id="transfer-confirm" data-testid="transfer-confirm" className="divide-y divide-border">
            {[
              ["Bank tujuan", BANK_NAMES[recipient.bankCode], "transfer-confirm-bank"],
              ["Nomor rekening", recipient.accountNumber, "transfer-confirm-account"],
              ["Nama penerima", recipient.name, "transfer-confirm-name"],
              ["Nominal", formatRupiah(amount), "transfer-confirm-amount"],
              ["Biaya", fee === 0 ? "Gratis" : formatRupiah(fee), "transfer-confirm-fee"],
              ["Total", formatRupiah(amount + fee), "transfer-confirm-total"],
              ["Berita", note.trim() || "-", "transfer-confirm-note"],
            ].map(([label, value, testId]) => (
              <div key={testId} className="flex flex-wrap justify-between gap-2 py-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd id={testId} data-testid={testId} className="font-semibold">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {needsOtp && !otp && (
            <p id="transfer-otp-note" data-testid="transfer-otp-note" className="rounded-lg bg-muted p-3 text-sm">
              Transfer di atas {formatRupiah(OTP_THRESHOLD)} memerlukan kode OTP setelah tombol kirim ditekan.
            </p>
          )}
          {submitError && (
            <p role="alert" id="transfer-error" data-testid="transfer-error" className="rounded-lg bg-danger-soft p-3 font-medium text-danger">
              {submitError}
            </p>
          )}
          {otp ? (
            <OtpForm
              title="Verifikasi OTP transfer"
              description={`Masukkan kode OTP untuk mengirim ${formatRupiah(amount)} ke ${recipient.name}.`}
              expiresIn={otp.expiresIn}
              onVerify={verifyOtp}
              onResend={resendOtp}
              onCancel={() => setOtp(null)}
            />
          ) : (
            <div className="flex flex-wrap gap-3">
              <button type="button" id="transfer-edit" data-testid="transfer-edit" onClick={() => setStep("amount")} disabled={submitting} className={secondaryBtn}>
                Ubah
              </button>
              <button type="button" id="transfer-submit" data-testid="transfer-submit" onClick={submit} disabled={submitting} aria-busy={submitting} className={primaryBtn}>
                {submitting ? "Mengirim…" : "Kirim transfer"}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
