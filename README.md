# MeowBank

Bank digital **demo** untuk latihan software testing: test manual, automation UI, dan API testing. Bukan bank sungguhan. Tidak ada uang, rekening, atau data pribadi asli.

Bagian dari [belajarautomation](https://github.com/sahrilrahmatulloh/belajarautomation).

## Dokumen
- [PRD](docs/PRD.md): lingkup, fitur, API, dan tahapan rilis.
- [CHANGELOG](CHANGELOG.md): perubahan seed, `data-testid`, dan API.

## Status
Tahap 1 (Fondasi): beranda publik, penanda demo, akun demo, login, sandbox per sesi, dan reset.

## Akun demo
Semua akun memakai password `meow123`.

| Username | Perilaku |
|---|---|
| `kimi` | Akun normal, saldo cukup, beberapa penerima favorit |
| `oyen` | Saldo kecil |
| `mochi` | Butuh OTP (OTP dibangun di Tahap 3; untuk sekarang login berhenti di penanda OTP) |
| `domino` | Selalu ditolak: "Akun terkunci" |
| `mendung` | Setiap aksi lambat sekitar 3 detik |

## Cara menjalankan
Butuh Node 24.

```bash
npm install
npm run dev
```

Buka http://localhost:3000.

### Penyimpanan sandbox
Sandbox disimpan di Upstash Redis. Salin `.env.example` ke `.env.local` lalu isi:

```
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

Jika keduanya kosong, `npm run dev` otomatis memakai penyimpanan **in-memory** (data hilang saat server berhenti). Di production (`next start`, Vercel) variabel ini wajib; tanpa itu API menjawab `503 SERVICE_UNAVAILABLE`.

| Variabel | Fungsi |
|---|---|
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Koneksi Upstash. Hanya dibaca di server. |
| `SANDBOX_STORE=memory` | Memaksa penyimpanan in-memory (dipakai test). |
| `ENABLE_TEST_HOOKS=1` | Mengaktifkan `/api/test-hooks` untuk test. Hanya berlaku bersama `SANDBOX_STORE=memory`. Jangan dipasang di Vercel. |

## API
Semua endpoint di `/api/v1`. Ringkasannya juga ada di halaman `/api/docs` (Swagger UI menyusul di Tahap 4).

| Method | Endpoint | Hasil |
|---|---|---|
| POST | `/auth/login` | 200 `{ token, tokenType, expiresIn, user }`; untuk `mochi` 200 `{ otpRequired: true }` |
| POST | `/auth/logout` | 204 |
| GET | `/me` | 200 profil, saldo, dan info sandbox |
| POST | `/sandbox/reset` | 200 data kembali ke seed, kunci login klien ini dibuka |

- Token dikirim lewat `Authorization: Bearer <token>`. Login dari web juga memasang cookie `mb_session` (httpOnly).
- Error: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "fields": { "username": "..." } } }`.
- Kode error Tahap 1: `VALIDATION_ERROR`, `INVALID_JSON` (400), `INVALID_CREDENTIALS`, `UNAUTHORIZED`, `SESSION_EXPIRED` (401), `ACCOUNT_LOCKED`, `LOGIN_TEMPORARILY_LOCKED` (403, dengan `Retry-After`), `NOT_FOUND` (404), `SERVICE_UNAVAILABLE` (503).
- Sesi berakhir setelah 30 menit tanpa aktivitas. Sandbox dihapus 24 jam setelah aktivitas terakhir.
- Kunci login (3 kali password salah, 5 menit) dihitung **per klien**: header `X-Client-Id`, lalu cookie browser `mb_client`, lalu alamat IP. Klien API sebaiknya mengirim `X-Client-Id` sendiri.

```bash
curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" -d '{"username":"kimi","password":"meow123"}'
curl -s http://localhost:3000/api/v1/me -H "Authorization: Bearer <token>"
```

## Testing
```bash
npx playwright install chromium   # sekali saja
npm run lint
npm run build
npm run test:e2e                  # semua: api, desktop-chromium, mobile-chromium
npm run test:api                  # hanya test API
npx playwright test tests/e2e/login.spec.ts --project=desktop-chromium
npm run test:e2e:report           # buka laporan HTML
```

- Playwright membangun dan menjalankan server sendiri di port `3210` (ubah dengan `TEST_PORT`), dengan `SANDBOX_STORE=memory` dan `ENABLE_TEST_HOOKS=1`. Test tidak butuh jaringan atau token Upstash. Di lokal, server yang sudah berjalan di port itu dipakai ulang.
- Project: `api` (tanpa browser, `tests/api/`), `desktop-chromium` dan `mobile-chromium` (Pixel 7) untuk `tests/e2e/`.
- Test API memakai fixture `api` dari `tests/support/fixtures.ts`, yang mengirim `X-Client-Id` unik per test agar kunci login tidak tercampur antar-test paralel.
- Waktu berlalu disimulasikan tanpa menunggu: `page.clock` untuk timer sesi di browser, dan `POST /api/test-hooks` (`expire-session`, `expire-login-lock`) untuk server.
- Aksesibilitas diperiksa dengan axe di mode terang dan gelap; responsif diperiksa di lebar 360px.
- CI GitHub Actions (`.github/workflows/ci.yml`) menjalankan lint, build, dan seluruh test di setiap PR ke `develop`.

### `data-testid` Tahap 1
| Bagian | `data-testid` |
|---|---|
| Semua halaman | `demo-banner`, `header-logo`, `theme-toggle`, `footer-belajarautomation` |
| Beranda publik | `home-title`, `home-intro`, `home-login`, `home-api-docs`, `home-belajarautomation`, `demo-accounts`, `demo-account-<username>`, `demo-password`, `nav-api-docs`, `nav-login` |
| Masuk | `login-title`, `login-notice`, `login-form`, `login-username`, `login-username-error`, `login-password`, `login-password-error`, `login-password-toggle`, `login-submit`, `login-error`, `login-otp-notice` |
| Setelah login | `header-user-name`, `header-logout`, `nav-beranda`, `nav-transfer`, `nav-mutasi`, `nav-penerima`, `nav-pengaturan`, `nav-mode-latihan`, `page-title`, `coming-soon` |
| Beranda akun | `account-name`, `account-number`, `account-balance` |
| Pengaturan | `profile-name`, `profile-account-number`, `profile-email`, `profile-phone`, `sandbox-expires-at`, `sandbox-seed-version`, `settings-reset`, `settings-reset-status` |
| Dokumentasi API | `api-docs-title`, `api-docs-placeholder`, `api-docs-endpoints` |

## Alur branch
- `main`: rilis.
- `develop`: pengembangan. Buat branch fitur dari `develop` dan pull request ke `develop`.
