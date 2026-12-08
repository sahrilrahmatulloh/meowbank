// Daftar akun demo yang dipublikasikan di Beranda dan halaman Masuk (FR-01, FR-02).
// Semua data fiktif.

export type DemoAccountBehavior = "normal" | "low-balance" | "otp" | "locked" | "slow";

export interface DemoAccount {
  username: string;
  name: string;
  behavior: DemoAccountBehavior;
  /** Penjelasan singkat untuk pengguna. */
  description: string;
}

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { username: "kimi", name: "Kimi Cat", behavior: "normal", description: "Akun normal, saldo cukup, beberapa penerima favorit." },
  { username: "oyen", name: "Oyen Jingga", behavior: "low-balance", description: "Saldo kecil, untuk menguji saldo tidak cukup." },
  { username: "mochi", name: "Mochi Putih", behavior: "otp", description: "Butuh OTP setiap login." },
  { username: "domino", name: "Domino Belang", behavior: "locked", description: "Akun terkunci; login selalu ditolak." },
  { username: "mendung", name: "Mendung Kelabu", behavior: "slow", description: "Respons lambat (sekitar 3 detik) di setiap aksi, untuk latihan wait." },
];

/** Foto profil karakter akun demo (public/avatars). */
export function avatarUrl(username: string): string {
  return `/avatars/${username}.webp`;
}

export function findDemoAccount(username: string): DemoAccount | undefined {
  return DEMO_ACCOUNTS.find((a) => a.username === username);
}
