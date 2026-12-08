// Navigasi setelah login (PRD Bagian 2). `ready: false` berarti halaman masih "Segera hadir".
export const ACCOUNT_NAV = [
  { href: "/akun", label: "Beranda", testId: "nav-beranda", icon: "home", ready: true },
  { href: "/akun/transfer", label: "Transfer", testId: "nav-transfer", icon: "transfer", ready: true },
  { href: "/akun/mutasi", label: "Mutasi", testId: "nav-mutasi", icon: "mutasi", ready: true },
  { href: "/akun/penerima", label: "Penerima Favorit", testId: "nav-penerima", icon: "payees", ready: true },
  { href: "/akun/mode-latihan", label: "Mode Latihan", testId: "nav-mode-latihan", icon: "practice", ready: true },
  { href: "/akun/pengaturan", label: "Profil dan Pengaturan", testId: "nav-pengaturan", icon: "settings", ready: true },
] as const;

export type NavIcon = (typeof ACCOUNT_NAV)[number]["icon"];
