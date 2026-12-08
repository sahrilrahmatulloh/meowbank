// Navigasi setelah login (PRD Bagian 2). `ready: false` berarti halaman masih "Segera hadir".
export const ACCOUNT_NAV = [
  { href: "/akun", label: "Beranda", testId: "nav-beranda", ready: true },
  { href: "/akun/transfer", label: "Transfer", testId: "nav-transfer", ready: false },
  { href: "/akun/mutasi", label: "Mutasi", testId: "nav-mutasi", ready: false },
  { href: "/akun/penerima", label: "Penerima Favorit", testId: "nav-penerima", ready: false },
  { href: "/akun/pengaturan", label: "Profil dan Pengaturan", testId: "nav-pengaturan", ready: true },
  { href: "/akun/mode-latihan", label: "Mode Latihan", testId: "nav-mode-latihan", ready: false },
] as const;
