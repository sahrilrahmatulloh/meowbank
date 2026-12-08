# MeowBank

Bank digital **demo** untuk latihan software testing: test manual, automation UI, dan API testing. Bukan bank sungguhan. Tidak ada uang, rekening, atau data pribadi asli.

Bagian dari [belajarautomation](https://github.com/sahrilrahmatulloh/belajarautomation).

## Dokumen
- [PRD](docs/PRD.md): lingkup, fitur, API, dan tahapan rilis.
- [CHANGELOG](CHANGELOG.md): perubahan seed, `data-testid`, dan API.

## Status
- Tahap 1 (Fondasi): beranda publik, penanda demo, akun demo, login, sandbox per sesi, dan reset.
- Tahap 2 (Inti bank): beranda akun, transfer sesama MeowBank, mutasi dengan filter dan pagination, dan tampilan baru.
- Dikerjakan lebih awal: Penerima Favorit (FR-07), Mode Latihan (FR-09), Notifikasi (FR-12), dan foto profil per akun.
- Tahap 3 (Lengkap): OTP login dan transfer, transfer ke FishBank dan biaya, bukti PDF, unduh CSV.
- Tahap 4 (API publik): OpenAPI 3.1 dan Swagger UI di `/api/docs`, idempotensi, rate limit.
- Tahap 6 (Integrasi): halaman Skenario Latihan `/latihan` dan tautan materi ke belajarautomation.
- Semua tahap PRD Bagian 7 selesai.

## Akun demo
Semua akun memakai password `meow123`.

| Username | Perilaku |
|---|---|
| `kimi` | Akun normal, saldo Rp62.500.000 (cukup untuk melatih batas harian), 3 penerima favorit, 40 transaksi |
| `oyen` | Saldo kecil (Rp25.000) |
| `mochi` | Butuh OTP setiap login; kode demo `123456` |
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
| `SANDBOX_STORE_LATENCY_MS` | Jeda buatan per operasi penyimpanan in-memory, meniru jaringan Upstash agar race condition terlihat di test. |
| `RATE_LIMIT_PER_MINUTE` | Batas rate limit (bawaan 60). Test memakai 300. Jangan dipasang di Vercel. |
| `ENABLE_TEST_HOOKS=1` | Mengaktifkan `/api/test-hooks` untuk test. Hanya berlaku bersama `SANDBOX_STORE=memory`. Jangan dipasang di Vercel. |

## API
Semua endpoint di `/api/v1`. Dokumentasi interaktif (Swagger UI) di `/api/docs`, spesifikasi OpenAPI 3.1 di `/api/openapi.json` (sumbernya `lib/openapi.ts`).

Setiap perubahan API **wajib** memperbarui `lib/openapi.ts`: `tests/api/openapi.spec.ts` gagal bila ada route atau method yang tidak terdokumentasi, dan memvalidasi respons asli terhadap schema-nya.

| Method | Endpoint | Hasil |
|---|---|---|
| POST | `/auth/login` | 200 `{ token, tokenType, expiresIn, user }`; untuk `mochi` 200 `{ otpRequired: true, otpToken, expiresIn }` |
| POST | `/auth/otp` | Langkah kedua login OTP: `{ otpToken, code }` → sama dengan login berhasil |
| POST | `/auth/otp/resend` | `{ otpToken }` → kode berlaku 60 detik lagi |
| POST | `/auth/logout` | 204 |
| GET | `/me` | 200 profil, saldo, dan info sandbox |
| POST | `/sandbox/reset` | 200 data kembali ke seed, kunci login klien ini dibuka |
| GET | `/accounts/{number}` | 200 `{ accountNumber, name, bankCode }`; 404 `ACCOUNT_NOT_FOUND` |
| POST | `/transfers` | 201 transfer baru; 200 bila `Idempotency-Key` sama dipakai ulang dengan data sama |
| GET | `/transfers/{id}` | 200 detail transfer; 404 `TRANSFER_NOT_FOUND` |
| GET | `/transfers/{id}/receipt` | Bukti transfer PDF (berlabel demo) |
| GET | `/transactions/{id}` | 200 detail transaksi; 404 `TRANSACTION_NOT_FOUND` |
| GET | `/transactions/export` | CSV sesuai filter (`from`, `to`, `type`, `q`), tanpa pagination |
| GET | `/transactions` | 200 `{ data, pagination, filters }` |
| GET, POST | `/payees` | Daftar (200) dan tambah penerima (201). Body POST: `{ accountNumber, bankCode?, nickname }` |
| GET, PATCH, DELETE | `/payees/{id}` | Detail (200), ubah nama panggilan (200), hapus (204) |
| GET | `/notifications` | 200 `{ data, unreadCount }` |
| PATCH | `/notifications/{id}` | Body `{ read: true }` |
| POST | `/notifications/read-all` | Tandai semua dibaca |
| GET, PUT | `/sandbox/settings` | Mode Latihan: `{ bugMode, slowNetwork, randomErrors }` |

### Transfer (`POST /transfers`)
- Header `Idempotency-Key` wajib (1 sampai 100 karakter). Kunci sama + data sama: transfer yang sama dikembalikan, saldo tidak dipotong lagi (`Idempotent-Replayed: true`). Kunci sama + data beda: `409 IDEMPOTENCY_KEY_REUSED`.
- Body: `{ "accountNumber": "7701000002", "amount": 150000, "note": "opsional, maks. 50 karakter" }`. `amount` harus angka bulat lebih dari 0 (bukan string); selain itu `400 VALIDATION_ERROR`.
- `Idempotency-Key` sama yang dikirim paralel hanya membuat satu transfer: satu `201`, sisanya `200` dengan transfer yang sama.
- Di mutasi, nominal dan biaya dicatat dua baris dengan nomor referensi yang sama.
- Aturan (422): `AMOUNT_TOO_SMALL` (< Rp10.000), `AMOUNT_TOO_LARGE` (> Rp25.000.000), `DAILY_LIMIT_EXCEEDED` (total hari ini > Rp50.000.000, WIB), `INSUFFICIENT_BALANCE`, `SAME_ACCOUNT`, `ACCOUNT_NOT_FOUND`.
- `bankCode`: `MEOW` (bawaan, gratis) atau `FISH` (biaya Rp2.500). Saldo harus cukup untuk nominal + biaya.
- **OTP di atas Rp1.000.000** (tepat Rp1.000.000 tidak): permintaan pertama menjawab `202 { otpRequired, otpToken, expiresIn }` tanpa mengubah data. Kirim ulang body yang sama ditambah `"otpToken"` dan `"otpCode": "123456"` (boleh dengan `Idempotency-Key` yang sama). OTP terikat ke data transfer: data berbeda → `422 OTP_MISMATCH`.
- Error OTP transfer: `422 OTP_INVALID` (pesan memuat sisa percobaan), `OTP_EXPIRED` (kirim ulang lewat `/auth/otp/resend`), `OTP_ATTEMPTS_EXCEEDED` (3 kali salah, mulai dari awal), `404 OTP_NOT_FOUND`. Untuk login, statusnya 401 (3 kali salah: 403).

### Penerima Favorit (`/payees`)
- Rekening dicek dulu: harus terdaftar di bank yang dipilih (`bankCode` `MEOW` atau `FISH`).
- Nama panggilan wajib, maksimal 30 karakter, unik per akun tanpa membedakan huruf besar (`409 NICKNAME_TAKEN`).
- Rekening yang sama tidak boleh dua kali (`409 PAYEE_ALREADY_EXISTS`); maksimal 20 penerima (`422 PAYEE_LIMIT_REACHED`).

### Mode Latihan (`/sandbox/settings`)
- `PUT` wajib mengirim ketiga field boolean. Reset sandbox mematikan semuanya.
- **Mode bug** menyalakan 5 bug tertanam (`BUG-01` sampai `BUG-05`). Penjelasan dan kunci jawabannya ada di belajarautomation, bukan di repo ini; di kode, setiap bug hanya ditandai `isBugActive(session, "BUG-xx")` di `lib/server/`.
- **Jaringan lambat**: setiap halaman dan respons API ditunda 2 sampai 5 detik.
- **Error acak**: sekitar 10% permintaan API menjawab `500 INTERNAL_ERROR` sebelum ada data yang berubah.
- Endpoint `/sandbox/settings` sendiri tidak terkena jaringan lambat dan error acak, agar mode selalu bisa dimatikan.

### Mutasi (`GET /transactions`)
- Query: `from`, `to` (YYYY-MM-DD, WIB, keduanya inklusif, maks. 90 hari; bila hanya satu diisi, yang lain dilengkapi), `type` (`credit` masuk, `debit` keluar), `q` (cari keterangan), `page` (mulai 1), `pageSize` (1 sampai 50, bawaan 10).
- Urutan terbaru dulu. Baris dengan waktu dan referensi sama (nominal dan biaya satu transfer) tetap pada urutan tersimpan: biaya di atas nominal. Halaman di luar jangkauan mengembalikan `data: []`.
- `q` mencocokkan keterangan dan nomor referensi, tidak peka huruf besar.
- CSV (`/transactions/export`): BOM UTF-8, pemisah koma, kolom `Tanggal (WIB),Keterangan,Jenis,Nominal,Saldo Akhir,Referensi`, nominal bertanda (+ masuk, - keluar).
- Tanggal setelah hari ini (WIB) ditolak `400`.
- Halaman Mutasi di web memakai parameter URL yang sama, mis. `/akun/mutasi?type=credit&page=2`.

- Token dikirim lewat `Authorization: Bearer <token>`. Login dari web juga memasang cookie `mb_session` (httpOnly).
- Error: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "fields": { "username": "..." } } }`.
- Kode error: `VALIDATION_ERROR`, `INVALID_JSON`, `IDEMPOTENCY_KEY_REQUIRED` (400), `INVALID_CREDENTIALS`, `UNAUTHORIZED`, `SESSION_EXPIRED` (401), `ACCOUNT_LOCKED`, `LOGIN_TEMPORARILY_LOCKED` (403, dengan `Retry-After`), `NOT_FOUND`, `ACCOUNT_NOT_FOUND`, `TRANSFER_NOT_FOUND` (404), `METHOD_NOT_ALLOWED` (405, dengan `Allow`), `IDEMPOTENCY_KEY_REUSED` (409), aturan transfer (422, lihat di bawah), `RATE_LIMITED` (429), `SERVICE_UNAVAILABLE`, `SANDBOX_BUSY` (503).
- Sesi berakhir setelah 30 menit tanpa aktivitas. Sandbox dihapus 24 jam setelah aktivitas terakhir.
- Rate limit: 60 permintaan per menit per IP dan per token; lewat batas `429 RATE_LIMITED` dengan `Retry-After`.
- Permintaan yang mengubah data pada satu sandbox diproses bergiliran, jadi aman dikirim paralel (mis. uji idempotensi dengan `Promise.all`). Bila terlalu lama antre: `503 SANDBOX_BUSY` dengan `Retry-After: 1`.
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
- Fixture di `tests/support/fixtures.ts` memberi setiap test `X-Client-Id` dan IP (`X-Forwarded-For`) unik, agar kunci login dan rate limit tidak tercampur antar-test paralel. Ini berlaku untuk fixture `api` dan untuk browser.
- Penyimpanan in-memory di test diberi jeda 5 ms per operasi (`SANDBOX_STORE_LATENCY_MS`), sehingga test konkurensi di `tests/api/concurrency.spec.ts` benar-benar menguji race condition.
- Waktu berlalu disimulasikan tanpa menunggu: `page.clock` untuk timer sesi dan hitung mundur OTP di browser, dan `POST /api/test-hooks` (`expire-session`, `expire-login-lock`, `expire-otp`) untuk server.
- Helper `transferWithOtp()` di `tests/support/fixtures.ts` menyelesaikan langkah OTP untuk transfer di atas Rp1.000.000.
- Aksesibilitas diperiksa dengan axe di mode terang dan gelap; responsif diperiksa di lebar 360px.
- CI GitHub Actions (`.github/workflows/ci.yml`) menjalankan lint, build, dan seluruh test di setiap PR ke `develop`.

## Integrasi belajarautomation
- `/latihan`: skenario latihan dengan id tetap (`SKN-01` sampai `SKN-12`). Lesson dan challenge di belajarautomation menautkan ke `<alamat MeowBank>/latihan#skn-03`. Data di `lib/scenarios.ts`; id **tidak boleh** diubah atau dipakai ulang.
- Kartu "Materi terkait" di setiap halaman utama memakai `lib/learning-links.ts`. Hanya halaman yang sudah bisa dibuka yang ditautkan (saat ini halaman kursus, karena lesson satuan belum dirilis).
- `npm run check:links` memeriksa semua tautan ke belajarautomation masih 200. Tidak dijalankan di CI karena bergantung pada situs luar.

### `id` dan `data-testid`
Setiap elemen penting punya **`id` dan `data-testid` dengan nilai sama**, jadi bisa dipilih dengan `#login-username` (Selenium, Katalon, Robot Framework, Appium WebView) maupun `[data-testid="login-username"]` / `getByTestId("login-username")` (Playwright, Cypress).

Elemen yang berulang dalam daftar memakai `data-testid` yang sama, sedangkan `id`-nya diberi akhiran id datanya agar tetap unik di halaman:

| `data-testid` | `id` | Contoh |
|---|---|---|
| `mutasi-row`, `mutasi-date`, `mutasi-description`, `mutasi-amount`, `mutasi-balance`, `mutasi-reference` | `<testid>-<id transaksi>` | `mutasi-row-trx_kimi_040` |
| `recent-row` dan sel-selnya (Beranda akun) | `<testid>-<id transaksi>` | `recent-amount-trx_kimi_040` |
| `payee-item`, `payee-nickname`, `payee-owner`, `payee-bank`, `payee-account`, `payee-transfer`, `payee-edit`, `payee-delete` | `<testid>-<id penerima>` | `payee-delete-pye_kimi_01` |
| `notification-item` | `notification-item-<id notifikasi>` | `notification-item-ntf_welcome` |
| `related-learning-link` | `related-learning-link-<id materi>` | `related-learning-link-playwright` |
| `scenarios-toc-link`, `scenario-level` | `<testid>-skn-xx` | `scenario-level-skn-03` |
| `scenario-card` | `skn-xx` (anchor yang dirujuk belajarautomation) | `skn-03` |

`tests/e2e/element-ids.spec.ts` memastikan setiap elemen ber-`data-testid` punya `id` dan tidak ada `id` ganda di halaman mana pun.

### `data-testid`
| Bagian | `data-testid` |
|---|---|
| Semua halaman | `demo-banner`, `header-logo`, `theme-toggle`, `footer-belajarautomation`, `footer-scenarios`, `footer-api-docs` (area akun juga `sidebar-logo`) |
| Beranda publik | `home-title`, `home-intro`, `home-login`, `home-scenarios`, `home-api-docs`, `nav-scenarios`, `home-belajarautomation`, `demo-accounts`, `demo-account-<username>`, `demo-password`, `nav-api-docs`, `nav-login` |
| Masuk | `login-title`, `login-notice`, `login-form`, `login-username`, `login-username-error`, `login-password`, `login-password-error`, `login-password-toggle`, `login-submit`, `login-error` |
| Form OTP (login dan transfer) | `otp-form`, `otp-demo-code`, `otp-code`, `otp-countdown`, `otp-error`, `otp-notice`, `otp-submit`, `otp-resend` (aktif setelah kedaluwarsa), `otp-cancel` |
| Setelah login | `header-practice-mode` (label Mode Latihan, hanya saat aktif), `header-notifications` (nama aksesibel memuat jumlah belum dibaca), `header-notifications-badge`, `notifications-panel`, `notifications-read-all`, `notifications-empty`, `notification-item` (atribut `data-read`), `header-avatar`, `header-user-menu` (buka menu), `header-user-name`, `user-menu`, `user-menu-settings`, `header-logout` (di dalam menu), `nav-beranda`, `nav-transfer`, `nav-mutasi`, `nav-penerima`, `nav-mode-latihan`, `nav-pengaturan`, `page-title` |
| Beranda akun | `account-name`, `account-number`, `account-number-copy`, `account-number-copy-status`, `account-balance`, `account-balance-toggle`, `account-payees-link`, `account-payees-summary`, `account-shortcut-transfer`, `account-shortcut-mutasi`, `account-shortcut-payees`, `account-shortcut-practice`, `account-promo-link`, `recent-table`, `recent-row` (+ `recent-date`, `recent-description`, `recent-amount`, `recent-balance`, `recent-reference`), `recent-see-all`, `recent-empty` |
| Transfer | `transfer-recipient-bank`, `transfer-otp-note`, `transfer-step-recipient`, `transfer-step-amount`, `transfer-step-confirm` (`aria-current="step"` untuk langkah aktif), `transfer-balance`, `transfer-payee-<id>`, `transfer-payees-empty`, `transfer-bank`, `transfer-account`, `transfer-account-error`, `transfer-check`, `transfer-account-result`, `transfer-account-name`, `transfer-account-continue`, `transfer-recipient-name`, `transfer-recipient-account`, `transfer-change-recipient`, `transfer-amount`, `transfer-amount-error`, `transfer-note`, `transfer-note-count`, `transfer-note-error`, `transfer-next`, `transfer-confirm` (+ `transfer-confirm-bank`, `-account`, `-name`, `-amount`, `-fee`, `-total`, `-note`), `transfer-edit`, `transfer-submit`, `transfer-error` |
| Bukti transfer | `receipt-status`, `receipt`, `receipt-reference`, `receipt-time`, `receipt-from`, `receipt-to`, `receipt-bank`, `receipt-amount`, `receipt-fee`, `receipt-total`, `receipt-note`, `receipt-balance`, `receipt-new-transfer`, `receipt-see-mutasi`, `receipt-download` |
| Mutasi | `mutasi-download-csv`, `mutasi-applied-range`, `mutasi-page-out-of-range`, `mutasi-filter`, `mutasi-filter-from`, `mutasi-filter-to`, `mutasi-filter-type`, `mutasi-filter-q`, `mutasi-filter-submit`, `mutasi-filter-reset`, `mutasi-from-error`, `mutasi-to-error`, `mutasi-type-error`, `mutasi-q-error`, `mutasi-page-error`, `mutasi-total`, `mutasi-table`, `mutasi-row` (atribut `data-type` = `credit`/`debit`; + `mutasi-date`, `mutasi-description`, `mutasi-amount`, `mutasi-balance`, `mutasi-reference`), `mutasi-empty`, `mutasi-prev`, `mutasi-next`, `mutasi-page-info` |
| Penerima Favorit | `payees-limit-reached`, `payees-status`, `payees-count`, `payees-empty`, `payee-item` (atribut `data-payee-id`; + `payee-nickname`, `payee-owner`, `payee-bank`, `payee-account`, `payee-transfer`, `payee-edit`, `payee-delete`), `payee-edit-nickname`, `payee-edit-error`, `payee-edit-save`, `payee-edit-cancel`, `payees-add-bank`, `payees-add-account`, `payees-add-account-error`, `payees-add-check`, `payees-add-result`, `payees-add-owner`, `payees-add-nickname`, `payees-add-nickname-error`, `payees-add-error`, `payees-add-save`, `payees-delete-dialog`, `payees-delete-name`, `payees-delete-cancel`, `payees-delete-confirm` |
| Mode Latihan | `practice-form`, `practice-bugMode`, `practice-slowNetwork`, `practice-randomErrors`, `practice-save`, `practice-status` |
| Pengaturan | `profile-avatar`, `profile-name`, `profile-account-number`, `profile-email`, `profile-phone`, `sandbox-expires-at`, `sandbox-seed-version`, `settings-reset`, `settings-reset-status` |
| Dokumentasi API | `api-docs-title`, `api-docs-intro`, `api-docs-openapi-link`, `api-docs-scenarios-link`, `swagger-ui` (isi Swagger UI memakai kelas bawaannya, mis. `#operations-Auth-post_auth_login`) |
| Skenario Latihan | `scenarios-title`, `scenarios-toc-link`, `scenario-card` (atribut `data-scenario-id`, anchor `#skn-01`), `scenario-level` |
| Materi terkait | `related-learning`, `related-learning-link` (atribut `data-learning-id`) |

## Alur branch
- `main`: rilis.
- `develop`: pengembangan. Buat branch fitur dari `develop` dan pull request ke `develop`.
