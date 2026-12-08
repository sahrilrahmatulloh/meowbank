# Changelog

Mencatat perubahan yang bisa mematahkan test pengguna: data awal (seed), `data-testid`, dan API (PRD Bagian 4 dan 5.1).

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
