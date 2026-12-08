"use client";

import { ArrowLeftRight, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { apiFetch, isSessionError, type ApiErrorBody } from "@/lib/api-client";
import { ACCOUNT_NUMBER_PATTERN, TRANSFER_MESSAGES } from "@/lib/transfer-rules";

type BankCode = "MEOW" | "FISH";

interface Payee {
  id: string;
  nickname: string;
  bankCode: BankCode;
  accountNumber: string;
  ownerName: string;
}

const BANK_NAMES: Record<BankCode, string> = { MEOW: "MeowBank", FISH: "FishBank" };
const input = "w-full rounded-lg border border-border bg-card px-3 py-2.5 text-base aria-[invalid=true]:border-danger";
const primaryBtn = "rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70";
const secondaryBtn = "inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-70";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} data-testid={id} className="text-sm font-medium text-danger">
      {message}
    </p>
  );
}

/** Daftar, tambah (lewat cek rekening), ubah nama panggilan, dan hapus penerima (FR-07). */
export default function PayeeManager({
  initialPayees,
  ownAccountNumber,
  maxPayees,
  nicknameMax,
}: {
  initialPayees: Payee[];
  ownAccountNumber: string;
  maxPayees: number;
  nicknameMax: number;
}) {
  const router = useRouter();
  const [payees, setPayees] = useState(initialPayees);
  const [status, setStatus] = useState<string | null>(null);

  // Tambah penerima
  const [bankCode, setBankCode] = useState<BankCode>("MEOW");
  const [accountNumber, setAccountNumber] = useState("");
  const [checked, setChecked] = useState<{ accountNumber: string; name: string; bankCode: BankCode } | null>(null);
  const [nickname, setNickname] = useState("");
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  // Ubah nama panggilan
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editError, setEditError] = useState<string>();

  // Hapus
  const dialog = useRef<HTMLDialogElement>(null);
  const [deleting, setDeleting] = useState<Payee | null>(null);
  // Dibaca saat konfirmasi: state baru terlihat setelah render ulang, padahal tombol Hapus di dialog
  // bisa ditekan sebelum itu (mis. oleh automation yang cepat).
  const deletingRef = useRef<Payee | null>(null);

  const atLimit = payees.length >= maxPayees;

  // Fokus keyboard (AUD-12): ke input yang baru muncul, dan ke pesan status setelah hapus.
  const statusRef = useRef<HTMLParagraphElement>(null);
  const editInput = useRef<HTMLInputElement>(null);
  const nicknameInput = useRef<HTMLInputElement>(null);
  const focusStatusNext = useRef(false);
  useEffect(() => {
    if (focusStatusNext.current && status) {
      focusStatusNext.current = false;
      statusRef.current?.focus();
    }
  }, [status]);
  useEffect(() => {
    if (editingId) editInput.current?.focus();
  }, [editingId]);
  useEffect(() => {
    if (checked) nicknameInput.current?.focus();
  }, [checked]);

  function handleError(error: ApiErrorBody): boolean {
    if (isSessionError(error)) {
      router.replace("/masuk?sesi=berakhir");
      return true;
    }
    return false;
  }

  async function checkAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(null);
    setStatus(null);
    const value = accountNumber.trim();
    if (!value) return setAddErrors({ accountNumber: TRANSFER_MESSAGES.accountRequired });
    if (!ACCOUNT_NUMBER_PATTERN.test(value)) return setAddErrors({ accountNumber: TRANSFER_MESSAGES.accountFormat });
    if (bankCode === "MEOW" && value === ownAccountNumber) return setAddErrors({ accountNumber: TRANSFER_MESSAGES.sameAccount });
    setAddErrors({});
    setBusy(true);
    const result = await apiFetch<{ accountNumber: string; name: string; bankCode: BankCode }>(`/accounts/${value}?bankCode=${bankCode}`);
    setBusy(false);
    if (result.ok) return setChecked(result.data);
    if (handleError(result.error)) return;
    setAddErrors({ accountNumber: result.error.fields?.accountNumber ?? result.error.message });
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checked) return;
    setBusy(true);
    const result = await apiFetch<Payee>("/payees", {
      method: "POST",
      body: { accountNumber: checked.accountNumber, bankCode: checked.bankCode, nickname },
    });
    setBusy(false);
    if (result.ok) {
      setPayees((list) => [...list, result.data]);
      setStatus(`${result.data.nickname} ditambahkan ke penerima favorit.`);
      setChecked(null);
      setAccountNumber("");
      setNickname("");
      setAddErrors({});
      router.refresh();
      return;
    }
    if (handleError(result.error)) return;
    setAddErrors(result.error.fields ?? { form: result.error.message });
  }

  async function rename(payee: Payee) {
    const result = await apiFetch<Payee>(`/payees/${payee.id}`, { method: "PATCH", body: { nickname: editValue } });
    if (result.ok) {
      setPayees((list) => list.map((p) => (p.id === payee.id ? result.data : p)));
      setEditingId(null);
      setStatus(`Nama panggilan diubah menjadi ${result.data.nickname}.`);
      router.refresh();
      return;
    }
    if (handleError(result.error)) return;
    setEditError(result.error.fields?.nickname ?? result.error.message);
  }

  function askDelete(payee: Payee) {
    deletingRef.current = payee;
    setDeleting(payee);
    dialog.current?.showModal();
  }

  async function confirmDelete() {
    const target = deletingRef.current;
    if (!target) return;
    deletingRef.current = null;
    const result = await apiFetch(`/payees/${target.id}`, { method: "DELETE" });
    dialog.current?.close();
    setDeleting(null);
    if (result.ok) {
      setPayees((list) => list.filter((p) => p.id !== target.id));
      setStatus(`${target.nickname} dihapus dari penerima favorit.`);
      // Tombol "Hapus" yang tadi difokus sudah hilang: pindahkan fokus ke pesan status.
      focusStatusNext.current = true;
      router.refresh();
      return;
    }
    if (!handleError(result.error)) setStatus(result.error.message);
  }

  return (
    <div className="space-y-6">
      <div aria-live="polite">
        {status && (
          <p ref={statusRef} tabIndex={-1} role="status" id="payees-status" data-testid="payees-status" className="rounded-lg bg-success-soft p-3 font-medium text-success">
            {status}
          </p>
        )}
      </div>

      <section aria-labelledby="payees-list-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="payees-list-title" className="text-lg font-bold">Daftar penerima</h2>
          <p id="payees-count" data-testid="payees-count" className="text-sm text-muted-foreground">
            {payees.length}/{maxPayees} penerima
          </p>
        </div>
        {payees.length === 0 ? (
          <p id="payees-empty" data-testid="payees-empty" className="rounded-2xl border border-border bg-card p-4 text-muted-foreground">
            Belum ada penerima favorit.
          </p>
        ) : (
          <ul className="space-y-3">
            {payees.map((p) => (
              <li key={p.id} id={`payee-item-${p.id}`} data-testid="payee-item" data-payee-id={p.id} className="rounded-2xl border border-border bg-card p-4">
                {editingId === p.id ? (
                  <form
                    noValidate
                    onSubmit={(e) => {
                      e.preventDefault();
                      void rename(p);
                    }}
                    className="space-y-2"
                  >
                    <label htmlFor="payee-edit-nickname" className="block text-sm font-semibold">
                      Nama panggilan baru untuk {p.ownerName}
                    </label>
                    <input
                      id="payee-edit-nickname"
                      ref={editInput}
                      data-testid="payee-edit-nickname"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      aria-invalid={Boolean(editError)}
                      aria-describedby={editError ? "payee-edit-error" : undefined}
                      className={input}
                    />
                    <FieldError id="payee-edit-error" message={editError} />
                    <div className="flex gap-2">
                      <button type="submit" id="payee-edit-save" data-testid="payee-edit-save" className={primaryBtn}>
                        Simpan
                      </button>
                      <button type="button" id="payee-edit-cancel" data-testid="payee-edit-cancel" onClick={() => setEditingId(null)} className={secondaryBtn}>
                        Batal
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p id={`payee-nickname-${p.id}`} data-testid="payee-nickname" className="font-semibold">
                        {p.nickname}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        <span id={`payee-owner-${p.id}`} data-testid="payee-owner">{p.ownerName}</span> · <span id={`payee-bank-${p.id}`} data-testid="payee-bank">{BANK_NAMES[p.bankCode]}</span> ·{" "}
                        <span id={`payee-account-${p.id}`} data-testid="payee-account" className="font-mono">
                          {p.accountNumber}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/akun/transfer?payee=${p.id}`} id={`payee-transfer-${p.id}`} data-testid="payee-transfer" className={secondaryBtn}>
                        <ArrowLeftRight aria-hidden="true" className="h-4 w-4" /> Transfer
                        <span className="sr-only"> ke {p.nickname}</span>
                      </Link>
                      <button
                        type="button"
                        id={`payee-edit-${p.id}`} data-testid="payee-edit"
                        onClick={() => {
                          setEditingId(p.id);
                          setEditValue(p.nickname);
                          setEditError(undefined);
                        }}
                        className={secondaryBtn}
                      >
                        <Pencil aria-hidden="true" className="h-4 w-4" /> Ubah<span className="sr-only"> {p.nickname}</span>
                      </button>
                      <button type="button" id={`payee-delete-${p.id}`} data-testid="payee-delete" onClick={() => askDelete(p)} className={secondaryBtn}>
                        <Trash2 aria-hidden="true" className="h-4 w-4" /> Hapus<span className="sr-only"> {p.nickname}</span>
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="payees-add-title" className="space-y-4 rounded-2xl border border-border bg-card p-4">
        <h2 id="payees-add-title" className="text-lg font-bold">Tambah penerima</h2>
        {atLimit && (
          <p id="payees-limit-reached" data-testid="payees-limit-reached" className="rounded-lg bg-muted p-3 font-medium">
            Maksimal {maxPayees} penerima favorit. Hapus salah satu untuk menambah penerima baru.
          </p>
        )}
        {/* Dinonaktifkan saat batas tercapai (AUD-11); server tetap menolak dengan PAYEE_LIMIT_REACHED. */}
        <form noValidate onSubmit={checkAccount} className="grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-start">
          <fieldset disabled={atLimit} className="contents">
            <div className="space-y-1">
              <label htmlFor="payees-add-bank" className="block font-semibold">Bank</label>
              <select
                id="payees-add-bank"
                data-testid="payees-add-bank"
                value={bankCode}
                onChange={(e) => {
                  setBankCode(e.target.value as BankCode);
                  setChecked(null);
                }}
                className={input}
              >
                <option value="MEOW">MeowBank</option>
                <option value="FISH">FishBank</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="payees-add-account" className="block font-semibold">Nomor rekening</label>
              <input
                id="payees-add-account"
                data-testid="payees-add-account"
                inputMode="numeric"
                autoComplete="off"
                value={accountNumber}
                onChange={(e) => {
                  setAccountNumber(e.target.value);
                  setChecked(null);
                }}
                aria-invalid={Boolean(addErrors.accountNumber)}
                aria-describedby={addErrors.accountNumber ? "payees-add-account-error" : undefined}
                className={input}
              />
              <FieldError id="payees-add-account-error" message={addErrors.accountNumber} />
            </div>
            <button type="submit" id="payees-add-check" data-testid="payees-add-check" disabled={busy} className={`${secondaryBtn} sm:mt-7`}>
              Cek rekening
            </button>
          </fieldset>
        </form>

        {checked && !atLimit && (
          <form noValidate onSubmit={save} id="payees-add-result" data-testid="payees-add-result" className="space-y-3 rounded-xl bg-muted p-4">
            <p>
              Nama pemilik: <span id="payees-add-owner" data-testid="payees-add-owner" className="font-semibold">{checked.name}</span> ({BANK_NAMES[checked.bankCode]})
            </p>
            <div className="space-y-1">
              <label htmlFor="payees-add-nickname" className="block font-semibold">Nama panggilan</label>
              <input
                id="payees-add-nickname"
                ref={nicknameInput}
                data-testid="payees-add-nickname"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                aria-invalid={Boolean(addErrors.nickname)}
                aria-describedby={addErrors.nickname ? "payees-add-nickname-error" : "payees-nickname-hint"}
                className={input}
              />
              <p id="payees-nickname-hint" className="text-sm text-muted-foreground">
                Wajib, maksimal {nicknameMax} karakter, dan belum dipakai penerima lain.
              </p>
              <FieldError id="payees-add-nickname-error" message={addErrors.nickname} />
            </div>
            <FieldError id="payees-add-error" message={addErrors.form} />
            <button type="submit" id="payees-add-save" data-testid="payees-add-save" disabled={busy} className={primaryBtn}>
              Simpan penerima
            </button>
          </form>
        )}
      </section>

      <dialog
        ref={dialog}
        id="payees-delete-dialog" data-testid="payees-delete-dialog"
        aria-labelledby="payees-delete-title"
        onClose={() => {
          deletingRef.current = null;
          setDeleting(null);
        }}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-border bg-card p-6 text-foreground backdrop:bg-black/60"
      >
        <h2 id="payees-delete-title" className="text-lg font-bold">Hapus penerima?</h2>
        <p className="mt-2 text-muted-foreground">
          <span id="payees-delete-name" data-testid="payees-delete-name" className="font-semibold text-foreground">{deleting?.nickname}</span> ({deleting?.ownerName}) akan
          dihapus dari penerima favorit.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" id="payees-delete-cancel" data-testid="payees-delete-cancel" onClick={() => dialog.current?.close()} className={secondaryBtn}>
            Batal
          </button>
          <button
            type="button"
            id="payees-delete-confirm" data-testid="payees-delete-confirm"
            onClick={confirmDelete}
            className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
          >
            Hapus
          </button>
        </div>
      </dialog>
    </div>
  );
}
