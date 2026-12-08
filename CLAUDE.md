# Instruksi Proyek MeowBank

## Acuan
- Selalu baca `docs/PRD.md` sebelum mengerjakan fitur. Jika prompt bertentangan dengan PRD, tanyakan dulu.
- Keputusan final ada di PRD Bagian 10 (bahasa API, Upstash Redis, FishBank). Jangan diubah tanpa persetujuan pemilik.
- Next.js 16: cek `node_modules/next/dist/docs/` bila ragu (mis. `middleware` sudah menjadi `proxy.ts`).
- Proyek ini terpisah dari belajarautomation. Boleh membacanya sebagai contoh pola, tapi jangan mengubah apa pun di sana.

## Alur branch
- Buat branch fitur dari `develop`. Pull request hanya ke `develop`.
- Jangan pernah push ke `main`.
- Commit, push, dan PR hanya bila pemilik meminta.

## Bahasa
- Label antarmuka dan pesan error: Bahasa Indonesia.
- API: endpoint, nama field, dan kode error dalam bahasa Inggris (`INSUFFICIENT_BALANCE`), pesan tetap Bahasa Indonesia.
- Rupiah dan tanggal memakai `lib/format.ts` (`Rp12.500.000`, `8 Desember 2026 pukul 14.05 WIB`).

## Arsitektur singkat
- API di `app/api/v1/**` (Route Handler). Logika bisnis di `lib/server/**` (modul `server-only`); halaman web memanggil logika yang sama, dan aksi dari browser memanggil `/api/v1` lewat `lib/api-client.ts`.
- Format error seragam: `{ "error": { "code", "message", "fields?" } }` lewat `ApiError` di `lib/server/errors.ts`. Bungkus handler dengan `route()` atau `authedRoute()` dari `lib/server/http.ts`.
- Sandbox: satu login = satu sesi = satu kunci di penyimpanan (`lib/server/auth.ts`), TTL 24 jam sejak aktivitas terakhir.
- Seed ada di `lib/server/seed.ts`. Setiap perubahan isi seed WAJIB menaikkan `SEED_VERSION` dan dicatat di `CHANGELOG.md`.
- Perubahan yang merusak `data-testid` atau API dicatat di `CHANGELOG.md`; perubahan API yang merusak memakai versi baru (`/api/v2`).
- Setiap perubahan API wajib memperbarui `lib/openapi.ts` (Swagger UI di `/api/docs`). `tests/api/openapi.spec.ts` gagal bila ada route atau method yang tidak terdokumentasi, atau respons tidak cocok dengan schema.
- Id skenario di `lib/scenarios.ts` (`SKN-xx`) dirujuk dari belajarautomation: jangan diubah atau dipakai ulang. Tautan ke belajarautomation hanya lewat `lib/learning-links.ts`; periksa dengan `npm run check:links`.

## Env dan rahasia
- `.env.local` berisi token Upstash: jangan pernah membaca isinya ke output, menyalinnya, atau meng-commit-nya.
- `.env.example` hanya berisi nama variabel. Token hanya dibaca di server (`lib/server/store.ts`), tidak pernah dengan awalan `NEXT_PUBLIC_`.
- Sebelum commit, pastikan `git status` tidak memuat `.env.local` atau file rahasia lain.

## Ramah test (PRD 5.1, 5.2)
- Elemen interaktif punya label aksesibel; elemen penting punya `data-testid` stabil berpola `bagian-elemen` (mis. `login-submit`) **dan `id` dengan nilai sama**. Elemen berulang dalam daftar: `id` diberi akhiran id datanya (mis. `payee-item-pye_kimi_01`). `tests/e2e/element-ids.spec.ts` menjaga aturan ini.
- Responsif mulai 360px, mode terang dan gelap, lulus axe tanpa pelanggaran critical dan serious.
- Tanpa animasi yang mengganggu automation; ikuti `prefers-reduced-motion`.

## Test
- Setiap fitur wajib punya test: Playwright e2e di `tests/e2e/` (berjalan di desktop dan mobile) dan test API di `tests/api/`.
- Test memakai penyimpanan in-memory (`SANDBOX_STORE=memory`), tanpa jaringan dan tanpa token. Hook `/api/test-hooks` hanya aktif di mode ini.
- Test API memakai fixture `api` dari `tests/support/fixtures.ts` (punya `X-Client-Id` unik per test).
- Sebelum menyerahkan pekerjaan: jalankan `npm run lint`, `npm run build`, dan test yang berhubungan. CI menjalankan semuanya di setiap PR ke `develop`.
