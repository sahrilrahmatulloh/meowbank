# Changelog

Mencatat perubahan yang bisa mematahkan test pengguna: data awal (seed), `data-testid`, dan API (PRD Bagian 4 dan 5.1).

## Seed 1.0.0 — Tahap 1 (Fondasi)
- Akun demo `kimi`, `oyen`, `mochi`, `domino`, `mendung` dengan password `meow123`.
- Saldo awal: kimi Rp12.500.000, oyen Rp25.000, mochi Rp5.000.000, domino Rp1.000.000, mendung Rp3.000.000.
- Nomor rekening `7701000001` sampai `7701000005` (urutan sama dengan daftar akun).
- Penerima favorit: kimi punya 3 (Oyen, Mochi, Nemo Ikan di FishBank), mochi punya 1 (Kimi).
- Belum ada transaksi; mutasi awal ditambahkan di Tahap 2.

## API v1 — Tahap 1
- `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/me`, `POST /api/v1/sandbox/reset`.
