# Changelog

Mencatat perubahan yang bisa mematahkan test pengguna: data awal (seed), `data-testid`, dan API (PRD Bagian 4 dan 5.1).

## UI — Atribut id untuk QA automation
- Setiap elemen ber-`data-testid` kini juga punya `id` dengan nilai sama (selector `#id`). Elemen berulang memakai akhiran id datanya, mis. `mutasi-row-trx_kimi_040`, `payee-delete-pye_kimi_01`. Daftar lengkap di README.
- **`id` yang berubah** (selector `data-testid` dan label tidak berubah): filter Mutasi `#mutasi-from`, `#mutasi-to`, `#mutasi-type`, `#mutasi-q` menjadi `#mutasi-filter-from`, `#mutasi-filter-to`, `#mutasi-filter-type`, `#mutasi-filter-q`; tambah penerima `#payees-bank`, `#payees-account`, `#payees-nickname` menjadi `#payees-add-bank`, `#payees-add-account`, `#payees-add-nickname`; ubah penerima `#payee-edit-<id>` (input) menjadi `#payee-edit-nickname`. Panel notifikasi dan menu avatar kini `#notifications-panel` dan `#user-menu` (sebelumnya id acak).

## Tahap 4 (API publik) dan Tahap 6 (Integrasi)
- **OpenAPI 3.1** di `/api/openapi.json` dan **Swagger UI** di `/api/docs` (bisa "Try it out" langsung).
- Halaman **Skenario Latihan** `/latihan` dengan id tetap `SKN-01` sampai `SKN-12` dan anchor `#skn-01` dst. Id ini dirujuk dari belajarautomation: tidak akan diubah atau dipakai ulang.
- Kartu "Materi terkait di belajarautomation" di beranda, Masuk, Dokumentasi API, Transfer, Mutasi, Penerima Favorit, dan Mode Latihan.
- `data-testid` di `/api/docs` berubah: `api-docs-placeholder` dan `api-docs-endpoints` dihapus, diganti `api-docs-intro`, `api-docs-openapi-link`, `api-docs-scenarios-link`, dan `swagger-ui`.
- Baru: `nav-scenarios`, `home-scenarios`, `footer-scenarios`, `footer-api-docs`, `related-learning`, `related-learning-link` (atribut `data-learning-id`), `scenarios-title`, `scenarios-toc-link`, `scenario-card` (atribut `data-scenario-id`), `scenario-level`.

## API v1 — Tahap 3 (Lengkap)
- **OTP (FR-03):** `POST /auth/login` untuk `mochi` menjawab `{ otpRequired, otpToken, expiresIn, expiresAt, message }`; lanjutkan dengan `POST /auth/otp` `{ otpToken, code }`. Kirim ulang: `POST /auth/otp/resend` `{ otpToken }`.
- **Transfer di atas Rp1.000.000:** jawaban pertama `202` dengan `otpToken` (belum ada yang berubah); kirim ulang data yang sama + `otpToken` + `otpCode`. Tepat Rp1.000.000 tidak butuh OTP.
- Kode error OTP: `OTP_INVALID` (sisa percobaan di pesan), `OTP_EXPIRED`, `OTP_ATTEMPTS_EXCEEDED`, `OTP_MISMATCH`, `OTP_NOT_FOUND` (404). Untuk login: 401 (3 kali salah: 403). Untuk transfer: 422.
- **FishBank:** `POST /transfers` menerima `bankCode` (`MEOW` bawaan, atau `FISH`), biaya Rp2.500, dua baris mutasi.
- Baru: `GET /transfers/{id}/receipt` (PDF), `GET /transactions/export` (CSV sesuai filter), `GET /transactions/{id}`.
- `GET /transactions`: `q` juga mencocokkan nomor referensi.
- **Perubahan yang bisa mematahkan test:** transfer di atas Rp1.000.000 yang dulu langsung `201` kini `202` dan butuh OTP.

## UI — Tahap 3
- Login `mochi`: form OTP (`otp-form`, `otp-demo-code`, `otp-code`, `otp-countdown`, `otp-resend`, `otp-submit`, `otp-error`, `otp-notice`, `otp-cancel`). `login-otp-notice` dihapus.
- Transfer: pilih bank FishBank (`transfer-bank`), `transfer-recipient-bank`, `transfer-otp-note`, lalu form OTP yang sama. Penerima FishBank kini bisa dipilih.
- Bukti transfer: `receipt-download` kini mengunduh PDF.
- Mutasi: `mutasi-download-csv`; di layar kecil baris tampil sebagai kartu.
- Penerima Favorit: fokus keyboard diperbaiki (AUD-12).

## API v1 — Perbaikan audit (docs/AUDIT.md)
- **Permintaan bersamaan (AUD-01, AUD-02):** perubahan pada satu sandbox kini diproses bergiliran. Transfer paralel tercatat semua, saldo tidak bisa dilewati, dan `Idempotency-Key` sama yang dikirim paralel hanya membuat satu transfer (satu `201`, sisanya `200`).
- Bila sandbox terlalu lama sibuk: `503 SANDBOX_BUSY` dengan `Retry-After: 1`.
- **Rate limit (AUD-04, PRD 5.3):** 60 permintaan per menit per IP dan per token. Lewat batas: `429 RATE_LIMITED` dengan `Retry-After` dan `X-RateLimit-Limit`.
- Baru: `GET /payees/{id}` (AUD-05).
- `GET /transactions`: tanggal setelah hari ini (WIB) ditolak `400` (AUD-07).
- `POST /transfers`: nominal 0 atau negatif kini `400 VALIDATION_ERROR` ("Nominal harus lebih dari 0."), sebelumnya `422 AMOUNT_TOO_SMALL` (AUD-13).
- Mutasi transfer berbiaya: nominal dan biaya dua baris dengan referensi sama (AUD-06). Baru terlihat saat ada biaya (FishBank, Tahap 3).
- Sesi yang dibuat sebelum perubahan ini perlu masuk ulang (format penyimpanan berubah).

## UI — Perbaikan audit
- Mutasi: rentang yang dilengkapi otomatis tampil di form dan `mutasi-applied-range`; halaman di luar jangkauan menampilkan `mutasi-page-out-of-range` (AUD-08, AUD-09).
- Transfer: error per field dari server membawa kembali ke langkah dan field yang salah, bukan ke `transfer-error` (AUD-10).
- Penerima Favorit: form tambah nonaktif dengan `payees-limit-reached` saat sudah 20 (AUD-11).

## Seed 1.2.0 — Penerima Favorit, Notifikasi, Mode Latihan
- Dua notifikasi awal yang belum dibaca: `ntf_welcome` dan `ntf_tip_practice`.
- Pengaturan Mode Latihan di sandbox; semua mati di data awal dan setelah reset.
- Direktori rekening MeowBank bertambah `7701000008` sampai `7701000022` agar batas 20 penerima favorit bisa dilatih.

## API v1 — Penerima Favorit, Notifikasi, Mode Latihan
- Baru: `GET/POST /payees`, `PATCH/DELETE /payees/{id}`, `GET /notifications`, `PATCH /notifications/{id}`, `POST /notifications/read-all`, `GET/PUT /sandbox/settings`.
- `GET /accounts/{number}` menerima query `bankCode` (`MEOW` bawaan, atau `FISH`).
- `GET /me` menambah `avatarUrl`.
- Kode error baru: `PAYEE_NOT_FOUND`, `NOTIFICATION_NOT_FOUND` (404), `PAYEE_ALREADY_EXISTS`, `NICKNAME_TAKEN` (409), `PAYEE_LIMIT_REACHED` (422). Mode error acak memakai `INTERNAL_ERROR` (500).

## UI — Penerima Favorit, Notifikasi, Mode Latihan
- Foto profil per akun demo (`header-avatar`, `profile-avatar`).
- Lonceng notifikasi di header; halaman Penerima Favorit dan Mode Latihan tidak lagi "Segera hadir" (`coming-soon` dihapus).

## Seed 1.1.0 — Tahap 2 (Inti bank)
- Saldo awal kimi naik dari Rp12.500.000 menjadi **Rp62.500.000**, agar batas transfer harian Rp50.000.000 bisa dilatih.
- Mutasi awal: kimi 40 transaksi, oyen 6, mochi 10, domino 2, mendung 6. Tanggal dihitung mundur dari hari login/reset (WIB), selalu dalam 89 hari terakhir; nominal, urutan, dan saldo akhir selalu sama.
- Nomor referensi seed: `MB` + tanggal (YYMMDD) + nomor urut 4 digit (0001 dst.). Transfer baru mulai dari nomor urut 1001.
- Direktori rekening: `7701000001` sampai `7701000007` (MeowBank) dan `8802000001`, `8802000002` (FishBank, dipakai di Tahap 3).
- mendung sekarang punya 1 penerima favorit (Kimi).

## API v1 — Tahap 2
- Baru: `GET /accounts/{number}`, `POST /transfers` (header `Idempotency-Key` wajib), `GET /transfers/{id}`, `GET /transactions`.
- `GET /me` menambah `dailyTransfer: { limit, used, remaining }`.
- Method yang tidak didukung menjawab `405 METHOD_NOT_ALLOWED` dengan format error seragam dan header `Allow`.
- Catatan: transfer di atas Rp1.000.000 belum meminta OTP. OTP ditambahkan di Tahap 3 dan akan mengubah alur ini.

## UI — Tahap 2 (tampilan baru)
- Tampilan baru dengan sidebar; tombol **Keluar** (`header-logout`) sekarang ada di menu avatar: klik `header-user-menu` dulu.
- `account-balance-toggle` sekarang tombol ikon; teks "Tampilkan saldo"/"Sembunyikan saldo" ada di nama aksesibelnya (`aria-label`).
- Beranda akun menampilkan aktivitas terakhir dari mutasi; label "Segera hadir" di Beranda dihapus.

## Seed 1.0.0 — Tahap 1 (Fondasi)
- Akun demo `kimi`, `oyen`, `mochi`, `domino`, `mendung` dengan password `meow123`.
- Saldo awal: kimi Rp12.500.000, oyen Rp25.000, mochi Rp5.000.000, domino Rp1.000.000, mendung Rp3.000.000.
- Nomor rekening `7701000001` sampai `7701000005` (urutan sama dengan daftar akun).
- Penerima favorit: kimi punya 3 (Oyen, Mochi, Nemo Ikan di FishBank), mochi punya 1 (Kimi).
- Belum ada transaksi; mutasi awal ditambahkan di Tahap 2.

## API v1 — Tahap 1
- `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/me`, `POST /api/v1/sandbox/reset`.
