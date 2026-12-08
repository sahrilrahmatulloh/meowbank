# MEOWBANK
## Product Requirements Document (PRD)
**Versi:** 0.2  
**Status:** Draft untuk didiskusikan  
**Platform:** Web Application (responsif) dan REST API  
**Target Pengguna:** Pemula sampai menengah yang belajar QA manual, automation UI, dan API testing  
**Produk induk:** belajarautomation.com

### Perubahan di Versi 0.2
- Tambah FR-12 Notifikasi (permintaan pemilik, 8 Desember 2026).
- FR-05: aturan transfer yang sebelumnya belum tertulis (hasil audit AUD-06 dan AUD-13). FR-10: `GET /payees/{id}`.
- FR-10: spesifikasi OpenAPI dan Swagger UI (Tahap 4). FR-11: halaman Skenario Latihan dan tautan materi (Tahap 6).
- FR-03: alur OTP lewat API untuk login dan transfer. FR-10: endpoint bukti PDF, detail transaksi, unduh CSV, dan kirim ulang OTP.
- FR-02: setiap akun demo punya foto profil karakter sendiri.
- FR-07 dan FR-09 dikerjakan lebih awal bersama Tahap 2.

### Perubahan di Versi 0.1
- Draf pertama: lingkup MVP, fitur, API, mode latihan, dan keputusan yang masih terbuka.

---

# 1. Ringkasan Produk

## 1.1 Deskripsi Produk
MeowBank adalah **bank digital tiruan** untuk latihan software testing. Pengguna mencoba alur yang lazim di aplikasi bank: login, OTP, cek saldo, transfer, mutasi, dan penerima favorit. Semua itu bisa diuji secara manual, dengan automation UI (mis. Playwright), maupun lewat API.

MeowBank **bukan bank sungguhan**. Tidak ada uang, rekening, atau data pribadi asli. Maskotnya Kimi Cat, sama dengan belajarautomation.

## 1.2 Masalah yang Diselesaikan
- Pemula butuh aplikasi target yang realistis dan stabil untuk latihan. Situs produksi sungguhan tidak boleh diuji sembarangan.
- Aplikasi latihan yang ada kebanyakan berbahasa Inggris dan tidak memakai konteks lokal (Rupiah, format tanggal Indonesia, transfer antar bank).
- Materi di belajarautomation butuh satu aplikasi tetap yang bisa dirujuk lesson dan challenge.

## 1.3 Prinsip Utama
1. **Jelas demo.** Setiap halaman menampilkan penanda "Bank demo untuk latihan testing". Tidak meniru nama, logo, atau tampilan bank asli. Pengguna tidak pernah diminta password atau data asli.
2. **Bisa diulang (deterministik).** Data awal selalu sama setelah reset, sehingga test yang sama memberi hasil yang sama.
3. **Ramah test.** Selector stabil, pesan error jelas, dan dokumentasi API lengkap.
4. **Terisolasi.** Data satu pengguna tidak terlihat atau terubah oleh pengguna lain.
5. **Murah.** Berjalan di layanan gratis; beban test otomatis tidak boleh menimbulkan biaya tak terduga.
6. **Terpisah dari belajarautomation.** Repo, deploy, dan data sendiri. Gangguan di MeowBank tidak memengaruhi situs utama.

## 1.4 Target Pengguna dan Level

| Level | Yang dilatih di MeowBank |
|---|---|
| Pemula | Test case manual, eksplorasi, menulis bug report, validasi form |
| Automation UI dasar | Locator, assertion, alur login, isi form, navigasi, tabel |
| Automation UI menengah | Page Object Model, data-driven test, wait, OTP, unduh file, tampilan mobile (emulasi perangkat) |
| API testing | Autentikasi token, CRUD, kode status, validasi skema, pagination, error, idempotensi |

Di luar lingkup v1: performance/load testing dan aplikasi mobile native (lihat Bagian 9).

---

# 2. Struktur Navigasi

**Tanpa login:**
- Beranda MeowBank: penjelasan singkat, daftar akun demo, tautan dokumentasi API, tautan ke belajarautomation.
- Masuk.
- Dokumentasi API.

**Setelah login:**
- Beranda akun: saldo dan aktivitas terakhir.
- Transfer.
- Mutasi.
- Penerima Favorit.
- Profil dan Pengaturan.
- Mode Latihan (lihat FR-09).
- Keluar.

Antarmuka berbahasa Indonesia. Endpoint, nama field, dan kode error API berbahasa Inggris, mengikuti kebiasaan API pada umumnya; pesan error tetap Bahasa Indonesia.

---

# 3. Functional Requirements

## FR-01 — Beranda Publik
- Menjelaskan MeowBank dalam satu layar: untuk apa, apa yang bisa dilatih, dan penanda bahwa ini bank demo.
- Menampilkan **daftar akun demo** beserta passwordnya (lihat FR-02) agar pengguna tidak membuat akun atau memakai password asli.
- Tautan ke Dokumentasi API dan ke materi terkait di belajarautomation.

## FR-02 — Masuk dan Akun Demo
- Login dengan username dan password akun demo. Tidak ada pendaftaran akun di v1.
- Setiap akun demo punya perilaku berbeda untuk melatih skenario:

| Username | Perilaku |
|---|---|
| `kimi` | Akun normal, saldo cukup, beberapa penerima favorit |
| `oyen` | Saldo kecil, untuk menguji saldo tidak cukup |
| `mochi` | Butuh OTP setiap login |
| `domino` | Akun terkunci; login selalu ditolak dengan pesan "Akun terkunci" |
| `mendung` | Respons lambat (sekitar 3 detik) di setiap aksi, untuk latihan wait |

  Semua akun memakai password demo yang sama dan tertulis di halaman Masuk, mis. `meow123`.
- Setiap akun demo punya foto profil karakter kucing sendiri, tampil di header, menu akun, profil, dan daftar akun demo.
- Password salah 3 kali berturut-turut mengunci login akun tersebut selama 5 menit dalam sesinya. Reset data (FR-08) membuka kunci.
- Validasi: username dan password wajib diisi, dengan pesan error per field.
- Sesi berakhir setelah 30 menit tanpa aktivitas, lalu pengguna diarahkan ke halaman Masuk dengan pesan sesi berakhir.

## FR-03 — OTP Demo
- OTP dipakai saat login akun `mochi` dan saat transfer di atas Rp1.000.000.
- Kode OTP demo selalu **`123456`** dan tertulis di layar ("Kode OTP demo: 123456"). Tidak ada SMS atau email.
- OTP kedaluwarsa setelah 60 detik, dengan hitung mundur dan tombol "Kirim ulang".
- 3 kali kode salah membatalkan proses dan meminta pengguna mengulang.
- API login: `POST /auth/login` menjawab `{ otpRequired, otpToken, expiresIn }`, lalu `POST /auth/otp` dengan `{ otpToken, code }`. Kirim ulang: `POST /auth/otp/resend`.
- API transfer: permintaan pertama `POST /transfers` di atas Rp1.000.000 menjawab `202` dengan `otpToken` tanpa mengubah data; kirim ulang data yang sama beserta `otpToken` dan `otpCode`. OTP terikat ke data transfer tersebut.

## FR-04 — Beranda Akun
- Nama pemilik, nomor rekening demo, dan **saldo** dalam format Rupiah (mis. Rp12.500.000).
- Tombol tampilkan dan sembunyikan saldo.
- Lima transaksi terakhir dengan tautan ke Mutasi.
- Pintasan ke Transfer dan Penerima Favorit.

## FR-05 — Transfer
- Transfer **ke sesama MeowBank** dan **ke bank lain**. Bank lain di v1 hanya satu bank fiktif, **FishBank**, dipilih lewat dropdown bank agar alur pilih bank tetap bisa dilatih. Rekening FishBank yang terdaftar ada di data awal.
- Langkah:
  1. Pilih penerima: dari Penerima Favorit, atau isi nomor rekening dan bank baru.
  2. Cek rekening: nama pemilik tampil. Nomor rekening yang tidak terdaftar ditolak.
  3. Isi nominal dan berita (opsional, maksimal 50 karakter).
  4. Halaman konfirmasi: rincian dan biaya (sesama MeowBank gratis, ke FishBank Rp2.500).
  5. OTP bila nominal di atas Rp1.000.000.
  6. Bukti transfer: nomor referensi, waktu, dan tombol unduh bukti (PDF).
- Aturan:
  - Nominal minimal Rp10.000 dan maksimal Rp25.000.000 per transaksi.
  - Batas harian Rp50.000.000 per akun.
  - Saldo tidak cukup (termasuk biaya) ditolak.
  - Tidak bisa transfer ke rekening sendiri.
  - Nominal hanya angka bulat dan lebih dari 0; input otomatis diberi pemisah ribuan.
  - Batas harian dihitung dari nominal saja (tanpa biaya), per hari kalender WIB.
  - Rekening tujuan boleh milik akun yang login-nya terkunci (`domino`); yang terkunci hanya login-nya.
  - Di mutasi, nominal dan biaya transfer dicatat sebagai dua baris dengan nomor referensi yang sama.
- Tombol kirim terkunci setelah diklik sekali agar transfer tidak terkirim ganda.

## FR-06 — Mutasi
- Daftar transaksi masuk dan keluar: tanggal, keterangan, nominal (+/-), saldo akhir, dan nomor referensi.
- Filter rentang tanggal (maksimal 90 hari), jenis (masuk atau keluar), dan pencarian keterangan.
- Urutan terbaru dulu, dengan pagination 10 baris per halaman.
- Unduh mutasi sebagai CSV sesuai filter yang aktif.
- Data awal berisi sekitar 40 transaksi tersebar dalam 3 bulan terakhir, sama untuk setiap reset.

## FR-07 — Penerima Favorit
- Daftar, tambah, ubah nama panggilan, dan hapus penerima (CRUD).
- Tambah penerima selalu lewat cek rekening (FR-05 langkah 2). Nama panggilan wajib, maksimal 30 karakter, dan unik per akun.
- Hapus memakai dialog konfirmasi.
- Maksimal 20 penerima per akun.

## FR-08 — Profil, Pengaturan, dan Reset Data
- Profil: nama, nomor rekening, email demo, dan nomor HP demo (fiktif). Nama tampilan dan email dapat diubah dengan validasi format.
- Ganti PIN transaksi demo (6 digit, konfirmasi harus sama).
- **Reset data:** mengembalikan saldo, mutasi, penerima, profil, dan kunci login ke kondisi awal untuk sandbox pengguna saat ini. Tersedia sebagai tombol di Pengaturan dan endpoint API.

## FR-09 — Mode Latihan
Pengaturan khusus latihan testing, aktif per sandbox:
- **Mode bug:** menyalakan bug yang sengaja ditanam untuk latihan eksploratif dan bug report. Contoh: saldo tidak berkurang setelah biaya transfer, filter tanggal tidak menyertakan hari terakhir, validasi nama panggilan menerima spasi saja. Daftar bug memiliki id (mis. `BUG-03`), dan kunci jawabannya ada di belajarautomation, bukan di MeowBank.
- **Jaringan lambat:** semua respons ditunda 2 sampai 5 detik secara acak.
- **Error acak:** sekitar 10% permintaan menghasilkan error 500 dengan pesan ramah, untuk latihan retry dan penanganan error.
- Status mode tampil sebagai label di header agar tidak dikira bug sungguhan.

## FR-10 — REST API
- Semua fitur FR-02 sampai FR-09 tersedia lewat API di `/api/v1`, dan antarmuka web memakai API yang sama. Hasil dari UI dan API selalu konsisten.
- Autentikasi: `POST /api/v1/auth/login` mengembalikan token Bearer (berlaku 30 menit). OTP lewat `POST /api/v1/auth/otp`.
- Endpoint utama:

| Method | Endpoint | Fungsi |
|---|---|---|
| POST | `/auth/login`, `/auth/otp`, `/auth/logout` | Masuk, OTP, keluar |
| GET | `/me` | Profil dan saldo |
| PATCH | `/me` | Ubah profil |
| GET | `/accounts/{number}` | Cek rekening (nama pemilik) |
| GET | `/transactions` | Mutasi dengan filter dan pagination |
| POST | `/transfers` | Buat transfer (wajib header `Idempotency-Key`) |
| GET | `/transfers/{id}`, `/transfers/{id}/receipt` | Detail dan bukti transfer (PDF) |
| GET | `/transactions/{id}`, `/transactions/export` | Detail transaksi, unduh mutasi CSV |
| POST | `/auth/otp/resend` | Kirim ulang OTP |
| GET, POST | `/payees` | Daftar dan tambah penerima |
| GET, PATCH, DELETE | `/payees/{id}` | Detail, ubah, dan hapus penerima |
| POST | `/sandbox/reset` | Reset data |
| GET, PUT | `/sandbox/settings` | Mode latihan |
| GET, PATCH, POST | `/notifications`, `/notifications/{id}`, `/notifications/read-all` | Notifikasi (FR-12) |

- Kode status konsisten: 200, 201, 204, 400 (validasi, dengan daftar error per field), 401, 403, 404, 409 (konflik, mis. nama panggilan sudah dipakai), 422 (aturan bisnis, mis. saldo tidak cukup), 429 (rate limit), dan 500 (hanya di mode error acak).
- Format error seragam: `{ "error": { "code": "INSUFFICIENT_BALANCE", "message": "Saldo tidak cukup.", "fields": {...} } }`.
- Dokumentasi **OpenAPI** di `/api/docs` (Swagger UI), lengkap dengan contoh request dan response. Spesifikasi mentah di `/api/openapi.json`; test memastikan semua route terdokumentasi dan respons cocok dengan schema.

## FR-12 — Notifikasi
- Ikon lonceng di header dengan badge jumlah notifikasi yang belum dibaca.
- Transfer yang berhasil membuat notifikasi berisi nominal, penerima, dan nomor referensi, yang menautkan ke bukti transfer.
- Data awal berisi dua notifikasi sambutan yang belum dibaca.
- Tandai satu atau semua notifikasi sebagai dibaca. Notifikasi tersimpan di sandbox dan kembali ke data awal saat reset.
- API: `GET /notifications`, `PATCH /notifications/{id}`, `POST /notifications/read-all`.

## FR-11 — Integrasi dengan belajarautomation
- Lesson dan challenge di belajarautomation dapat merujuk skenario MeowBank, mis. "Automasi alur transfer dengan Playwright" atau "Uji API mutasi dengan pagination".
- MeowBank menautkan kembali ke materi terkait. Tidak ada login atau data bersama antara kedua situs di v1.
- Halaman **Skenario Latihan** (`/latihan`) berisi skenario dengan id tetap (`SKN-01` dan seterusnya) dan anchor (`/latihan#skn-03`) yang bisa dirujuk lesson dan challenge. Id tidak pernah diubah atau dipakai ulang.
- Setiap halaman utama menampilkan "Materi terkait di belajarautomation". Daftar tautan ada di `lib/learning-links.ts` dan diperiksa dengan `npm run check:links`.
- Perubahan PRD belajarautomation untuk integrasi ini dibahas terpisah.

---

# 4. Data dan Isolasi

- **Sandbox per sesi login:** setiap login membuat sandbox baru dari data awal akun demo. Dua orang yang login sebagai `kimi` bersamaan tidak saling melihat perubahan.
- Sandbox berlaku 24 jam sejak aktivitas terakhir, lalu dihapus otomatis.
- Data awal (seed) tersimpan di kode dan diberi versi. Perubahan seed dicatat di changelog agar test pengguna yang patah bisa dijelaskan.
- Tidak ada data pribadi asli. Nama, nomor rekening, email, dan nomor HP semuanya fiktif.

---

# 5. Kebutuhan Non-Fungsional

## 5.1 Ramah Test
- Elemen interaktif memiliki label aksesibel yang jelas, dan elemen penting juga punya `data-testid` stabil dengan pola `bagian-elemen` (mis. `transfer-amount`, `transfer-submit`). Daftar `data-testid` dicantumkan di dokumentasi.
- Perubahan yang merusak selector atau API dicatat di changelog dan, untuk API, memakai versi baru (`/api/v2`).
- Tanpa animasi yang mengganggu automation; animasi mengikuti `prefers-reduced-motion`.

## 5.2 Tampilan dan Perangkat
- Responsif mulai lebar 360px. Tampilan mobile web dapat diuji dengan emulasi perangkat Playwright.
- Mode terang dan gelap.
- Aksesibilitas: lulus pemeriksaan axe tanpa pelanggaran critical dan serious, bisa dipakai dengan keyboard.

## 5.3 Keamanan dan Penyalahgunaan
- Penanda "bank demo" di setiap halaman dan di judul tab, untuk mencegah salah sangka dan penandaan phishing.
- Kredensial hanya akun demo yang dipublikasikan; tidak ada form yang meminta data asli.
- Rate limit per IP dan per token (mis. 60 permintaan per menit), dengan respons 429 dan header `Retry-After`.
- Header keamanan standar, dan input selalu divalidasi di server.

## 5.4 Biaya
- Seluruh layanan memakai paket gratis. Batas pemakaian dipantau, dan rate limit menjaga agar test otomatis massal tidak menghabiskan kuota.

---

# 6. Arsitektur

| Bagian | Pilihan | Alasan |
|---|---|---|
| Aplikasi | Next.js (sama dengan belajarautomation), App Router, TypeScript | Satu keahlian untuk kedua proyek |
| API | Route Handler Next.js di `/api/v1` | Satu deploy untuk UI dan API |
| Penyimpanan sandbox | Upstash Redis paket gratis | Data sandbox sementara dengan TTL 24 jam; tidak memakai kuota Supabase belajarautomation |
| Hosting | Vercel, project terpisah | Gratis dan sama dengan situs utama |
| Alamat | Sementara `*.vercel.app`, nanti `meowbank.belajarautomation.com` | Domain belum dibeli |
| Repo | Repo GitHub terpisah `meowbank` | Rilis dan CI terpisah |
| Test | Playwright e2e dan test API | MeowBank juga contoh proyek test yang baik |

---

# 7. Rilis Bertahap

| Tahap | Isi |
|---|---|
| 1. Fondasi | Repo, deploy, beranda publik, penanda demo, akun demo, login, sandbox dan reset |
| 2. Inti bank | Beranda akun, transfer sesama MeowBank, mutasi dan filter |
| 3. Lengkap | OTP, transfer ke FishBank dan biaya, penerima favorit, bukti PDF, unduh CSV |
| 4. API publik | OpenAPI dan Swagger UI, idempotensi, rate limit |
| 5. Mode latihan | Mode bug, jaringan lambat, error acak |
| 6. Integrasi | Tautan dua arah dengan lesson dan challenge belajarautomation |

---

# 8. Ukuran Keberhasilan
- Lesson atau challenge belajarautomation pertama yang memakai MeowBank terbit.
- Test contoh (UI dan API) di repo MeowBank selalu lulus di CI.
- Tidak ada laporan data antarpengguna yang bocor.
- Pemakaian tetap di dalam kuota gratis.

---

# 9. Di Luar Lingkup v1
- **Performance dan load testing.** Rate limit justru akan menolak uji beban. Bisa dipertimbangkan nanti dengan endpoint khusus yang terpisah.
- **Aplikasi mobile native** (latihan Appium). Bisa dipertimbangkan nanti, mis. aplikasi Expo yang memakai API MeowBank yang sama.
- Pendaftaran akun sendiri, kartu, QRIS, top up, tagihan, dan investasi.
- Login atau data bersama dengan belajarautomation.

---

# 10. Keputusan Terbuka

**Sudah diputuskan pemilik:**

| # | Keputusan |
|---|---|
| 1 | Bahasa API: **Inggris** untuk endpoint, nama field, dan kode error. Pesan error untuk pengguna tetap Bahasa Indonesia |
| 2 | Penyimpanan sandbox: **Upstash Redis paket gratis** dengan TTL 24 jam |
| 3 | Kunci jawaban mode bug: **di belajarautomation**, boleh sebagai materi Pro atau Premium |
| 4 | Transfer ke bank lain ada di v1, dengan satu bank fiktif: **FishBank** (biaya Rp2.500) |

**Masih terbuka:**

| # | Pertanyaan | Rekomendasi |
|---|---|---|
| 5 | Domain | Beli `belajarautomation.com` dulu, lalu subdomain `meowbank` |
| 6 | Bukti transfer PDF di v1 | Ya, karena melatih automation unduh file; boleh mundur ke tahap 3 |
