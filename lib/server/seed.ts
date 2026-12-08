import "server-only";

import { DAY_MS, wibDateKey, wibDayStart } from "@/lib/dates";
import { findDemoAccount } from "@/lib/demo-accounts";

/**
 * Data awal (seed) sandbox. Setiap perubahan isi seed WAJIB menaikkan SEED_VERSION
 * dan dicatat di CHANGELOG.md (PRD Bagian 4), agar test pengguna yang patah bisa dijelaskan.
 */
export const SEED_VERSION = "1.2.0";

export type BankCode = "MEOW" | "FISH";

export interface Profile {
  name: string;
  accountNumber: string;
  email: string;
  phone: string;
}

export interface Payee {
  id: string;
  nickname: string;
  bankCode: BankCode;
  accountNumber: string;
  ownerName: string;
}

export interface Counterparty {
  name: string;
  accountNumber: string;
  bankCode: BankCode;
}

export interface Transaction {
  id: string;
  reference: string;
  type: "credit" | "debit";
  /** Selalu positif; arah dari `type`. */
  amount: number;
  description: string;
  counterparty: Counterparty | null;
  balanceAfter: number;
  createdAt: string;
  transferId: string | null;
}

export interface Transfer {
  id: string;
  reference: string;
  status: "SUCCESS";
  createdAt: string;
  from: Counterparty;
  to: Counterparty;
  amount: number;
  fee: number;
  total: number;
  note: string | null;
  balanceAfter: number;
}

export interface AppNotification {
  id: string;
  type: "WELCOME" | "TIP" | "TRANSFER_OUT";
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  transferId: string | null;
}

/** Mode Latihan (FR-09), per sandbox. Semua mati di data awal. */
export interface PracticeSettings {
  bugMode: boolean;
  slowNetwork: boolean;
  randomErrors: boolean;
}

export const DEFAULT_PRACTICE_SETTINGS: PracticeSettings = { bugMode: false, slowNetwork: false, randomErrors: false };

export interface SandboxData {
  profile: Profile;
  /** Saldo dalam Rupiah, bilangan bulat. */
  balance: number;
  payees: Payee[];
  /** Terbaru dulu. */
  transactions: Transaction[];
  transfers: Transfer[];
  /** Idempotency-Key -> transfer yang sudah dibuat (FR-10). */
  idempotency: Record<string, { fingerprint: string; transferId: string }>;
  /** Nomor urut untuk nomor referensi transaksi baru. */
  nextSequence: number;
  /** Terbaru dulu. */
  notifications: AppNotification[];
  settings: PracticeSettings;
}

/** Rekening yang terdaftar dan bisa dicek (FR-05 langkah 2). Semua fiktif. */
export const ACCOUNT_DIRECTORY: readonly Counterparty[] = [
  { accountNumber: "7701000001", name: "Kimi Cat", bankCode: "MEOW" },
  { accountNumber: "7701000002", name: "Oyen Jingga", bankCode: "MEOW" },
  { accountNumber: "7701000003", name: "Mochi Putih", bankCode: "MEOW" },
  { accountNumber: "7701000004", name: "Domino Belang", bankCode: "MEOW" },
  { accountNumber: "7701000005", name: "Mendung Kelabu", bankCode: "MEOW" },
  { accountNumber: "7701000006", name: "Belang Tiga", bankCode: "MEOW" },
  { accountNumber: "7701000007", name: "Salju Putih", bankCode: "MEOW" },
  // Rekening tambahan agar batas 20 penerima favorit (FR-07) bisa dilatih.
  { accountNumber: "7701000008", name: "Belang Empat", bankCode: "MEOW" },
  { accountNumber: "7701000009", name: "Kucing Garong", bankCode: "MEOW" },
  { accountNumber: "7701000010", name: "Si Manis", bankCode: "MEOW" },
  { accountNumber: "7701000011", name: "Bulu Halus", bankCode: "MEOW" },
  { accountNumber: "7701000012", name: "Kumis Panjang", bankCode: "MEOW" },
  { accountNumber: "7701000013", name: "Ekor Pendek", bankCode: "MEOW" },
  { accountNumber: "7701000014", name: "Cakar Kecil", bankCode: "MEOW" },
  { accountNumber: "7701000015", name: "Mata Biru", bankCode: "MEOW" },
  { accountNumber: "7701000016", name: "Si Gembul", bankCode: "MEOW" },
  { accountNumber: "7701000017", name: "Loreng Emas", bankCode: "MEOW" },
  { accountNumber: "7701000018", name: "Kopi Susu", bankCode: "MEOW" },
  { accountNumber: "7701000019", name: "Si Belo", bankCode: "MEOW" },
  { accountNumber: "7701000020", name: "Awan Putih", bankCode: "MEOW" },
  { accountNumber: "7701000021", name: "Kerupuk", bankCode: "MEOW" },
  { accountNumber: "7701000022", name: "Tempe", bankCode: "MEOW" },
  { accountNumber: "8802000001", name: "Nemo Badut", bankCode: "FISH" },
  { accountNumber: "8802000002", name: "Dori Biru", bankCode: "FISH" },
];

export function findAccount(accountNumber: string, bankCode: BankCode = "MEOW"): Counterparty | undefined {
  return ACCOUNT_DIRECTORY.find((a) => a.accountNumber === accountNumber && a.bankCode === bankCode);
}

const party = (accountNumber: string, bankCode: BankCode = "MEOW") => {
  const found = findAccount(accountNumber, bankCode);
  if (!found) throw new Error(`Rekening seed tidak ada di direktori: ${accountNumber}`);
  return found;
};

const OYEN = party("7701000002");
const MOCHI = party("7701000003");
const KIMI = party("7701000001");
const MENDUNG = party("7701000005");
const BELANG = party("7701000006");
const NEMO = party("8802000001", "FISH");

/** [hari lalu, jam WIB, jenis, nominal, keterangan, lawan transaksi] */
type SeedTx = [number, string, "credit" | "debit", number, string, Counterparty | null];

const to = (p: Counterparty): string => `Transfer ke ${p.name}${p.bankCode === "FISH" ? " (FishBank)" : ""}`;
const from = (p: Counterparty): string => `Transfer dari ${p.name}`;
const ADMIN = "Biaya administrasi bulanan";
const FISH_FEE = "Biaya transfer ke FishBank";

interface AccountSeed {
  profile: Omit<Profile, "name">;
  balance: number;
  payees: Payee[];
  transactions: SeedTx[];
}

const SEEDS: Record<string, AccountSeed> = {
  kimi: {
    profile: { accountNumber: "7701000001", email: "kimi@meowbank.test", phone: "081200000001" },
    // Cukup besar agar batas harian Rp50.000.000 bisa dilatih (2 x Rp25.000.000).
    balance: 62_500_000,
    payees: [
      { id: "pye_kimi_01", nickname: "Oyen", bankCode: "MEOW", accountNumber: "7701000002", ownerName: "Oyen Jingga" },
      { id: "pye_kimi_02", nickname: "Mochi", bankCode: "MEOW", accountNumber: "7701000003", ownerName: "Mochi Putih" },
      { id: "pye_kimi_03", nickname: "Nemo Ikan", bankCode: "FISH", accountNumber: "8802000001", ownerName: "Nemo Badut" },
    ],
    transactions: [
      [88, "09:15", "debit", 150_000, to(OYEN), OYEN],
      [86, "13:40", "debit", 500_000, to(MOCHI), MOCHI],
      [85, "08:00", "credit", 15_000_000, "Gaji bulanan PT Kucing Sejahtera", null],
      [84, "00:05", "debit", 10_000, ADMIN, null],
      [83, "19:22", "credit", 250_000, from(MOCHI), MOCHI],
      [81, "10:10", "debit", 1_200_000, to(NEMO), NEMO],
      [81, "10:10", "debit", 2_500, FISH_FEE, null],
      [78, "16:45", "debit", 75_000, to(OYEN), OYEN],
      [76, "20:30", "credit", 50_000, from(OYEN), OYEN],
      [73, "11:05", "debit", 300_000, to(MENDUNG), MENDUNG],
      [70, "14:50", "debit", 1_500_000, to(MOCHI), MOCHI],
      [67, "09:35", "credit", 125_000, from(MENDUNG), MENDUNG],
      [64, "18:15", "debit", 200_000, to(OYEN), OYEN],
      [61, "12:00", "debit", 2_000_000, to(BELANG), BELANG],
      [58, "07:45", "credit", 400_000, from(MOCHI), MOCHI],
      [55, "08:00", "credit", 15_000_000, "Gaji bulanan PT Kucing Sejahtera", null],
      [54, "00:05", "debit", 10_000, ADMIN, null],
      [52, "21:10", "debit", 100_000, to(OYEN), OYEN],
      [49, "15:25", "debit", 750_000, to(NEMO), NEMO],
      [49, "15:25", "debit", 2_500, FISH_FEE, null],
      [46, "10:55", "debit", 350_000, to(MOCHI), MOCHI],
      [43, "17:30", "credit", 30_000, from(OYEN), OYEN],
      [40, "13:15", "debit", 600_000, to(MENDUNG), MENDUNG],
      [37, "09:00", "debit", 1_000_000, to(BELANG), BELANG],
      [34, "19:40", "credit", 200_000, from(MOCHI), MOCHI],
      [31, "11:20", "debit", 125_000, to(OYEN), OYEN],
      [28, "16:05", "debit", 800_000, to(MOCHI), MOCHI],
      [25, "08:00", "credit", 15_000_000, "Gaji bulanan PT Kucing Sejahtera", null],
      [24, "00:05", "debit", 10_000, ADMIN, null],
      [22, "14:35", "credit", 300_000, from(MENDUNG), MENDUNG],
      [19, "20:50", "debit", 60_000, to(OYEN), OYEN],
      [16, "10:30", "debit", 500_000, to(NEMO), NEMO],
      [16, "10:30", "debit", 2_500, FISH_FEE, null],
      [13, "12:45", "debit", 450_000, to(MOCHI), MOCHI],
      [10, "18:25", "credit", 45_000, from(OYEN), OYEN],
      [7, "09:50", "debit", 1_250_000, to(BELANG), BELANG],
      [5, "15:15", "debit", 90_000, to(OYEN), OYEN],
      [3, "19:05", "credit", 175_000, from(MOCHI), MOCHI],
      [2, "11:40", "credit", 100_000, from(BELANG), BELANG],
      [1, "16:20", "debit", 220_000, to(MENDUNG), MENDUNG],
    ],
  },
  oyen: {
    profile: { accountNumber: "7701000002", email: "oyen@meowbank.test", phone: "081200000002" },
    balance: 25_000,
    payees: [],
    transactions: [
      [60, "10:00", "credit", 50_000, from(KIMI), KIMI],
      [45, "13:30", "debit", 50_000, to(MOCHI), MOCHI],
      [30, "09:15", "credit", 75_000, from(KIMI), KIMI],
      [20, "17:45", "debit", 30_000, to(KIMI), KIMI],
      [12, "00:05", "debit", 10_000, ADMIN, null],
      [4, "12:10", "debit", 40_000, to(MENDUNG), MENDUNG],
    ],
  },
  mochi: {
    profile: { accountNumber: "7701000003", email: "mochi@meowbank.test", phone: "081200000003" },
    balance: 5_000_000,
    payees: [{ id: "pye_mochi_01", nickname: "Kimi", bankCode: "MEOW", accountNumber: "7701000001", ownerName: "Kimi Cat" }],
    transactions: [
      [70, "08:00", "credit", 1_500_000, "Gaji bulanan PT Bulu Lembut", null],
      [69, "00:05", "debit", 10_000, ADMIN, null],
      [65, "14:20", "debit", 250_000, to(KIMI), KIMI],
      [40, "08:00", "credit", 1_500_000, "Gaji bulanan PT Bulu Lembut", null],
      [39, "00:05", "debit", 10_000, ADMIN, null],
      [35, "19:10", "debit", 400_000, to(KIMI), KIMI],
      [20, "11:30", "debit", 50_000, to(OYEN), OYEN],
      [10, "08:00", "credit", 1_500_000, "Gaji bulanan PT Bulu Lembut", null],
      [9, "00:05", "debit", 10_000, ADMIN, null],
      [5, "16:40", "debit", 175_000, to(KIMI), KIMI],
    ],
  },
  domino: {
    profile: { accountNumber: "7701000004", email: "domino@meowbank.test", phone: "081200000004" },
    balance: 1_000_000,
    payees: [],
    transactions: [
      [80, "10:00", "credit", 1_010_000, "Setoran awal", null],
      [60, "00:05", "debit", 10_000, ADMIN, null],
    ],
  },
  mendung: {
    profile: { accountNumber: "7701000005", email: "mendung@meowbank.test", phone: "081200000005" },
    balance: 3_000_000,
    payees: [{ id: "pye_mendung_01", nickname: "Kimi", bankCode: "MEOW", accountNumber: "7701000001", ownerName: "Kimi Cat" }],
    transactions: [
      [75, "08:00", "credit", 1_000_000, "Gaji bulanan PT Awan Teduh", null],
      [67, "09:35", "debit", 125_000, to(KIMI), KIMI],
      [45, "08:00", "credit", 1_000_000, "Gaji bulanan PT Awan Teduh", null],
      [22, "14:35", "debit", 300_000, to(KIMI), KIMI],
      [15, "08:00", "credit", 1_000_000, "Gaji bulanan PT Awan Teduh", null],
      [1, "16:20", "credit", 220_000, from(KIMI), KIMI],
    ],
  },
};

/** Nomor referensi: MB + tanggal WIB (YYMMDD) + nomor urut 4 digit. */
export function makeReference(createdAt: number, sequence: number): string {
  return `MB${wibDateKey(createdAt).slice(2).replace(/-/g, "")}${String(sequence).padStart(4, "0")}`;
}

/**
 * Salinan baru data awal untuk satu akun demo. Isinya selalu sama; tanggal transaksi
 * dihitung mundur dari hari ini (WIB) agar selalu berada dalam 3 bulan terakhir.
 */
export function createSeed(username: string, now = Date.now()): SandboxData {
  const account = findDemoAccount(username);
  const seed = SEEDS[username];
  if (!account || !seed) throw new Error(`Seed tidak ditemukan untuk akun ${username}`);

  const todayStart = wibDayStart(wibDateKey(now));
  const timed = seed.transactions
    .map((tx, index) => {
      const [daysAgo, time, , , ,] = tx;
      const [hours, minutes] = time.split(":").map(Number);
      // Jam WIB -> UTC: awal hari WIB sudah dalam UTC, cukup ditambah jam dan menit.
      return { tx, index, at: todayStart - daysAgo * DAY_MS + (hours * 60 + minutes) * 60_000 };
    })
    // Terlama dulu untuk menomori referensi; urutan asli untuk waktu yang sama.
    .sort((a, b) => a.at - b.at || a.index - b.index);

  // Saldo akhir tiap transaksi dihitung mundur dari saldo sekarang.
  let running = seed.balance;
  const newestFirst = [...timed].reverse().map(({ tx, at }) => {
    const [, , type, amount, description, counterparty] = tx;
    const balanceAfter = running;
    running -= type === "credit" ? amount : -amount;
    return { type, amount, description, counterparty, balanceAfter, at };
  });
  if (running < 0) throw new Error(`Seed ${username} menghasilkan saldo negatif`);

  const total = newestFirst.length;
  const transactions: Transaction[] = newestFirst.map((tx, i) => {
    const sequence = total - i;
    return {
      id: `trx_${username}_${String(sequence).padStart(3, "0")}`,
      reference: makeReference(tx.at, sequence),
      type: tx.type,
      amount: tx.amount,
      description: tx.description,
      counterparty: tx.counterparty ? { ...tx.counterparty } : null,
      balanceAfter: tx.balanceAfter,
      createdAt: new Date(tx.at).toISOString(),
      transferId: null,
    };
  });

  return structuredClone({
    profile: { name: account.name, ...seed.profile },
    balance: seed.balance,
    payees: seed.payees,
    transactions,
    transfers: [],
    idempotency: {},
    nextSequence: 1001,
    notifications: [
      {
        id: "ntf_welcome",
        type: "WELCOME",
        title: "Selamat datang di MeowBank",
        message: "Ini bank demo. Semua data fiktif dan bisa direset di Profil dan Pengaturan.",
        createdAt: new Date(now - 60_000).toISOString(),
        read: false,
        transferId: null,
      },
      {
        id: "ntf_tip_practice",
        type: "TIP",
        title: "Coba Mode Latihan",
        message: "Nyalakan mode bug, jaringan lambat, atau error acak untuk berlatih testing.",
        createdAt: new Date(now - 120_000).toISOString(),
        read: false,
        transferId: null,
      },
    ],
    settings: { ...DEFAULT_PRACTICE_SETTINGS },
  });
}
