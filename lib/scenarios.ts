// Skenario latihan MeowBank (PRD FR-11, Tahap 6).
// Id dan anchor (#skn-01) dirujuk dari lesson dan challenge belajarautomation: JANGAN diubah atau dipakai ulang.
// Skenario baru diberi id berikutnya; yang tidak berlaku lagi ditandai, bukan dihapus. Catat perubahan di CHANGELOG.md.

import { LEARNING, type LearningLink } from "@/lib/learning-links";

/** Level sesuai PRD 1.4. */
export type ScenarioLevel = "Pemula" | "Automation UI dasar" | "Automation UI menengah" | "API testing";

export interface Scenario {
  id: string;
  title: string;
  level: ScenarioLevel;
  goal: string;
  practice: string[];
  accounts: string[];
  /** Halaman awal di MeowBank (UI) dan/atau endpoint API. */
  start: { label: string; href?: string }[];
  learning: LearningLink[];
}

export const SCENARIOS: readonly Scenario[] = [
  {
    id: "SKN-01",
    title: "Test case login dan validasi form",
    level: "Pemula",
    goal: "Menyusun test case positif dan negatif untuk halaman Masuk.",
    practice: [
      "Username dan password kosong: pesan error per field.",
      "Password salah, username tidak dikenal, dan akun terkunci (domino).",
      "Password salah 3 kali mengunci login 5 menit; reset data membuka kunci.",
    ],
    accounts: ["kimi", "domino"],
    start: [{ label: "/masuk", href: "/masuk" }],
    learning: [LEARNING.qaFundamentals, LEARNING.testDesign],
  },
  {
    id: "SKN-02",
    title: "Automasi login dengan OTP",
    level: "Automation UI menengah",
    goal: "Mengotomasi login yang butuh OTP, termasuk hitung mundur dan kirim ulang.",
    practice: [
      "Kode OTP demo selalu 123456 dan tertulis di layar.",
      "Kode salah: sisa percobaan; 3 kali salah membatalkan proses.",
      "Hitung mundur 60 detik: majukan waktu dengan page.clock, lalu Kirim ulang.",
    ],
    accounts: ["mochi"],
    start: [{ label: "/masuk", href: "/masuk" }, { label: "POST /api/v1/auth/otp" }],
    learning: [LEARNING.playwright],
  },
  {
    id: "SKN-03",
    title: "Alur transfer end-to-end dengan Page Object Model",
    level: "Automation UI dasar",
    goal: "Mengotomasi transfer dari pilih penerima sampai bukti transfer, lalu memeriksa mutasi.",
    practice: [
      "Pilih penerima favorit atau cek rekening baru.",
      "Isi nominal (pemisah ribuan otomatis) dan berita, periksa halaman konfirmasi.",
      "Bukti transfer: nomor referensi muncul juga di Mutasi dan notifikasi.",
    ],
    accounts: ["kimi"],
    start: [{ label: "/akun/transfer", href: "/akun/transfer" }],
    learning: [LEARNING.playwright],
  },
  {
    id: "SKN-04",
    title: "Boundary value nominal transfer (data-driven)",
    level: "Automation UI menengah",
    goal: "Menguji batas nominal dengan data-driven test.",
    practice: [
      "Rp9.999 ditolak, Rp10.000 diterima, Rp25.000.000 diterima, Rp25.000.001 ditolak.",
      "Batas harian Rp50.000.000 (kimi: dua kali Rp25.000.000).",
      "Saldo tidak cukup (oyen), termasuk biaya ke FishBank.",
    ],
    accounts: ["kimi", "oyen"],
    start: [{ label: "/akun/transfer", href: "/akun/transfer" }, { label: "POST /api/v1/transfers" }],
    learning: [LEARNING.testDesign, LEARNING.playwright],
  },
  {
    id: "SKN-05",
    title: "Transfer ke bank lain dan OTP nominal besar",
    level: "Automation UI menengah",
    goal: "Menguji pilih bank, biaya, dan OTP untuk transfer di atas Rp1.000.000.",
    practice: [
      "Ke FishBank biaya Rp2.500: periksa total di konfirmasi dan dua baris di Mutasi.",
      "Tepat Rp1.000.000 tanpa OTP; di atas itu wajib OTP.",
    ],
    accounts: ["kimi"],
    start: [{ label: "/akun/transfer", href: "/akun/transfer" }],
    learning: [LEARNING.testDesign, LEARNING.playwright],
  },
  {
    id: "SKN-06",
    title: "Filter, pencarian, dan pagination mutasi",
    level: "Automation UI dasar",
    goal: "Menguji tabel mutasi dan filternya lewat UI maupun API.",
    practice: [
      "Filter tanggal (maks. 90 hari, inklusif), jenis masuk/keluar, dan pencarian.",
      "Pagination 10 baris; filter tetap ada saat pindah halaman.",
      "Bandingkan hasil UI dengan GET /api/v1/transactions.",
    ],
    accounts: ["kimi"],
    start: [{ label: "/akun/mutasi", href: "/akun/mutasi" }, { label: "GET /api/v1/transactions" }],
    learning: [LEARNING.testDesign, LEARNING.playwright],
  },
  {
    id: "SKN-07",
    title: "Unduh file: bukti PDF dan mutasi CSV",
    level: "Automation UI menengah",
    goal: "Mengotomasi unduhan dan memeriksa isinya.",
    practice: ["Bukti transfer PDF: nama file dan isinya.", "CSV mutasi sesuai filter aktif: jumlah baris dan kolom."],
    accounts: ["kimi"],
    start: [{ label: "/akun/mutasi", href: "/akun/mutasi" }],
    learning: [LEARNING.playwright],
  },
  {
    id: "SKN-08",
    title: "CRUD penerima favorit lewat API",
    level: "API testing",
    goal: "Menguji create, read, update, delete beserta kode statusnya.",
    practice: [
      "POST 201 + Location, GET detail, PATCH, DELETE 204, lalu GET 404.",
      "409 nama panggilan dipakai, 422 rekening tidak terdaftar, maks. 20 penerima.",
    ],
    accounts: ["kimi"],
    start: [{ label: "/akun/penerima", href: "/akun/penerima" }, { label: "/api/v1/payees" }],
    learning: [LEARNING.postman, LEARNING.apiAutomation],
  },
  {
    id: "SKN-09",
    title: "Autentikasi token, kode status, dan validasi skema",
    level: "API testing",
    goal: "Menguji token Bearer, sesi berakhir, dan respons terhadap OpenAPI.",
    practice: [
      "Tanpa token 401, token salah 401, setelah logout 401.",
      "Validasi body respons terhadap schema di /api/openapi.json.",
      "Format error seragam dengan pesan per field.",
    ],
    accounts: ["kimi"],
    start: [{ label: "/api/docs", href: "/api/docs" }],
    learning: [LEARNING.dasarWebApi, LEARNING.apiAutomation],
  },
  {
    id: "SKN-10",
    title: "Idempotensi dan permintaan paralel",
    level: "API testing",
    goal: "Membuktikan transfer tidak terkirim ganda.",
    practice: [
      "Idempotency-Key sama + body sama: 200 dan transfer yang sama.",
      "Kunci sama + body berbeda: 409.",
      "Kirim beberapa transfer paralel: saldo dan mutasi tetap tepat.",
    ],
    accounts: ["kimi"],
    start: [{ label: "POST /api/v1/transfers" }],
    learning: [LEARNING.apiAutomation],
  },
  {
    id: "SKN-11",
    title: "Wait, retry, dan rate limit",
    level: "Automation UI menengah",
    goal: "Menangani respons lambat, error sementara, dan 429.",
    practice: [
      "Akun mendung: setiap aksi sekitar 3 detik.",
      "Mode Latihan: jaringan lambat 2–5 detik dan error acak 500.",
      "Rate limit 60 per menit: hormati header Retry-After.",
    ],
    accounts: ["mendung", "kimi"],
    start: [{ label: "/akun/mode-latihan", href: "/akun/mode-latihan" }],
    learning: [LEARNING.playwright, LEARNING.apiAutomation],
  },
  {
    id: "SKN-12",
    title: "Bug hunt dan bug report",
    level: "Pemula",
    goal: "Menemukan bug yang sengaja ditanam dan menulis bug report.",
    practice: [
      "Nyalakan Mode bug di Mode Latihan (5 bug, BUG-01 sampai BUG-05).",
      "Tulis bug report: langkah, hasil yang diharapkan, hasil aktual, severity.",
      "Kunci jawaban ada di belajarautomation.",
    ],
    accounts: ["kimi"],
    start: [{ label: "/akun/mode-latihan", href: "/akun/mode-latihan" }],
    learning: [LEARNING.bugReporting, LEARNING.qaFundamentals],
  },
];

export const scenarioAnchor = (id: string) => id.toLowerCase();
