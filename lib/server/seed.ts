import "server-only";

import { findDemoAccount } from "@/lib/demo-accounts";

/**
 * Data awal (seed) sandbox. Setiap perubahan isi seed WAJIB menaikkan SEED_VERSION
 * dan dicatat di CHANGELOG.md (PRD Bagian 4), agar test pengguna yang patah bisa dijelaskan.
 */
export const SEED_VERSION = "1.0.0";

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

export interface Transaction {
  id: string;
  // Diisi di Tahap 2 (FR-06).
}

export interface SandboxData {
  profile: Profile;
  /** Saldo dalam Rupiah, bilangan bulat. */
  balance: number;
  payees: Payee[];
  transactions: Transaction[];
}

interface AccountSeed {
  profile: Omit<Profile, "name">;
  balance: number;
  payees: Payee[];
}

const SEEDS: Record<string, AccountSeed> = {
  kimi: {
    profile: { accountNumber: "7701000001", email: "kimi@meowbank.test", phone: "081200000001" },
    balance: 12_500_000,
    payees: [
      { id: "pye_kimi_01", nickname: "Oyen", bankCode: "MEOW", accountNumber: "7701000002", ownerName: "Oyen Jingga" },
      { id: "pye_kimi_02", nickname: "Mochi", bankCode: "MEOW", accountNumber: "7701000003", ownerName: "Mochi Putih" },
      { id: "pye_kimi_03", nickname: "Nemo Ikan", bankCode: "FISH", accountNumber: "8802000001", ownerName: "Nemo Badut" },
    ],
  },
  oyen: {
    profile: { accountNumber: "7701000002", email: "oyen@meowbank.test", phone: "081200000002" },
    balance: 25_000,
    payees: [],
  },
  mochi: {
    profile: { accountNumber: "7701000003", email: "mochi@meowbank.test", phone: "081200000003" },
    balance: 5_000_000,
    payees: [{ id: "pye_mochi_01", nickname: "Kimi", bankCode: "MEOW", accountNumber: "7701000001", ownerName: "Kimi Cat" }],
  },
  domino: {
    profile: { accountNumber: "7701000004", email: "domino@meowbank.test", phone: "081200000004" },
    balance: 1_000_000,
    payees: [],
  },
  mendung: {
    profile: { accountNumber: "7701000005", email: "mendung@meowbank.test", phone: "081200000005" },
    balance: 3_000_000,
    payees: [],
  },
};

/** Salinan baru data awal untuk satu akun demo. Selalu sama untuk setiap pemanggilan. */
export function createSeed(username: string): SandboxData {
  const account = findDemoAccount(username);
  const seed = SEEDS[username];
  if (!account || !seed) throw new Error(`Seed tidak ditemukan untuk akun ${username}`);
  return structuredClone({
    profile: { name: account.name, ...seed.profile },
    balance: seed.balance,
    payees: seed.payees,
    transactions: [],
  });
}
