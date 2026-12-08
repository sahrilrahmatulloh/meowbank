# Audit MeowBank — 8 Desember 2026

Backlog perbaikan setelah Tahap 2 (PR #2). Fokus: CRUD Penerima Favorit, transfer, dan mutasi.
Setiap temuan punya id `AUD-xx` agar bisa dirujuk di commit dan PR. Centang bila sudah diperbaiki.

**Status (8 Des 2026):** semua temuan selesai. AUD-01 sampai AUD-11 dan AUD-13 di `fix/audit-p0-p1` (PR #3); AUD-12, AUD-14 sampai AUD-17 di `feat/tahap-3` bersama Tahap 3.

**Prioritas**
- **P0** — data bisa hilang atau salah. Perbaiki sebelum dipakai untuk latihan publik.
- **P1** — perilaku salah atau tidak konsisten yang akan membingungkan peserta latihan.
- **P2** — kekurangan UX, aksesibilitas, atau kelengkapan.

| Id | Prioritas | Area | Ringkasan |
|---|---|---|---|
| AUD-01 | P0 | Semua | Permintaan bersamaan saling menimpa data sandbox (lost update) |
| AUD-02 | P0 | Transfer | `Idempotency-Key` sama yang dikirim bersamaan membuat beberapa transfer |
| AUD-03 | P0 | Test | Test tidak bisa menangkap AUD-01/02 karena penyimpanan in-memory tanpa jeda |
| AUD-04 | P1 | Semua | Belum ada rate limit; kuota Upstash gratis bisa habis |
| AUD-05 | P1 | CRUD | `POST /payees` mengembalikan `Location` ke `GET /payees/{id}` yang menjawab 405 |
| AUD-06 | P1 | Mutasi | Baris transfer menggabungkan nominal + biaya, sedangkan seed memisahkan biaya |
| AUD-07 | P1 | Mutasi | Tanggal masa depan diterima server, tapi diblokir input di UI |
| AUD-08 | P1 | Mutasi | Rentang tanggal yang dilengkapi otomatis tidak terlihat di UI |
| AUD-09 | P1 | Mutasi | `page` di luar jangkauan menampilkan "Halaman 5 dari 4" |
| AUD-10 | P1 | Transfer | Error 422 dari server di langkah konfirmasi tidak membawa pengguna ke field yang salah |
| AUD-11 | P1 | CRUD | Form tambah penerima tetap aktif saat sudah 20 penerima |
| AUD-12 | P2 | CRUD | Fokus keyboard hilang setelah hapus penerima; tidak ada fokus otomatis saat ubah |
| AUD-13 | P2 | Transfer | Keputusan aturan yang belum tertulis (nominal negatif, rekening terkunci sebagai tujuan, status replay) |
| AUD-14 | P2 | Mutasi | Belum ada detail transaksi dan pencarian nomor referensi |
| AUD-15 | P2 | Mutasi | Tabel mutasi di layar kecil harus digeser horizontal |
| AUD-16 | P2 | Semua | Risiko prefetch halaman ikut memicu AUD-01 (perlu diverifikasi) |
| AUD-17 | P2 | Test | Celah test: jalur error server di UI transfer, keyboard di dialog dan menu |

Fitur yang memang dijadwalkan di tahap berikutnya (OTP, transfer ke FishBank, bukti PDF, unduh CSV, OpenAPI) tidak dicatat sebagai temuan; lihat PRD Bagian 7.

---

## P0 — Data hilang atau salah

### AUD-01 — Permintaan bersamaan saling menimpa data sandbox
- [x] Diperbaiki di branch `fix/audit-p0-p1`

**Masalah.** Seluruh data sandbox (profil, saldo, mutasi, penerima, notifikasi, pengaturan) disimpan dalam satu kunci Redis per sesi. Setiap permintaan yang sudah login, termasuk yang hanya membaca seperti `GET /me`, menulis ulang seluruh kunci itu untuk memperbarui waktu aktivitas terakhir (`authenticate()` di `lib/server/auth.ts`). Perubahan juga ditulis dengan pola baca-ubah-tulis (`saveSession()`). Bila dua permintaan berjalan bersamaan, yang terakhir menulis menimpa perubahan yang lain.

**Bukti** (dijalankan ke `npm run dev` dengan Upstash sungguhan, 8 Des 2026):

| Uji | Hasil | Seharusnya |
|---|---|---|
| 10 transfer Rp10.000 bersamaan | 10x `201`, saldo hanya berkurang Rp10.000, mutasi +1 | saldo −Rp100.000, mutasi +10 |
| `POST /payees` bersamaan dengan 5x `GET /me` | penerima baru hilang | penerima tersimpan |

Artinya API menjawab sukses untuk perubahan yang tidak pernah tersimpan. Ini juga membuka celah melewati batas harian dan saldo: semua permintaan paralel membaca saldo yang sama.

**Kenapa penting.** Peserta latihan API sering mengirim permintaan paralel (mis. `Promise.all`, test paralel, uji idempotensi). Hasilnya akan tampak seperti bug acak yang tidak bisa dijelaskan, padahal bukan bagian dari Mode bug.

**Usulan perbaikan.**
1. Pisahkan metadata sesi (username, waktu aktivitas terakhir, status berakhir) dari data sandbox, mis. `mb:session:{hash}` dan `mb:sandbox:{id}`. Permintaan baca hanya memperbarui metadata dan TTL (`EXPIRE`), tidak menulis ulang data.
2. Serialisasi perubahan per sandbox dengan kunci sederhana: `SET mb:lock:{id} <token> NX PX 5000` sebelum baca-ubah-tulis, lepas setelahnya. Bila gagal mendapat kunci setelah beberapa kali coba, jawab `409 CONFLICT` atau `503` dengan pesan jelas. Alternatif: skrip Lua (`EVAL`) di Upstash untuk operasi atomik.
3. Tambahkan dukungan kunci tersebut ke `MemoryStore` agar perilaku test sama.

### AUD-02 — `Idempotency-Key` sama yang dikirim bersamaan membuat beberapa transfer
- [x] Diperbaiki di branch `fix/audit-p0-p1`

**Masalah.** Pemeriksaan kunci idempotensi dan pembuatan transfer tidak atomik. Tiga permintaan bersamaan dengan kunci yang sama semuanya lolos pemeriksaan "kunci belum pernah dipakai".

**Bukti:** 3x `POST /transfers` paralel dengan `Idempotency-Key` sama → `201, 201, 201` dengan 3 id transfer berbeda (seharusnya satu `201` dan dua `200` dengan id yang sama, atau `409` untuk yang masih diproses).

**Usulan perbaikan.** Selesai bersama AUD-01 (kunci per sandbox). Opsional: simpan kunci idempotensi di kunci Redis terpisah dengan `SET NX` dan status `processing`, lalu jawab `409 IDEMPOTENCY_KEY_IN_PROGRESS` untuk permintaan kedua yang datang saat yang pertama belum selesai. Catat perilakunya di README karena ini skenario latihan API yang populer.

### AUD-03 — Test tidak bisa menangkap AUD-01 dan AUD-02
- [x] Diperbaiki di branch `fix/audit-p0-p1`

**Masalah.** `MemoryStore` menjawab seketika, sehingga permintaan praktis diproses bergantian dan race condition tidak pernah muncul. Uji yang sama lulus di test tetapi gagal di Upstash.

**Usulan perbaikan.** Tambahkan opsi jeda buatan di `MemoryStore` (mis. env `SANDBOX_STORE_LATENCY_MS=20`, hanya untuk test), lalu tambahkan test API:
- 10 transfer paralel → saldo dan jumlah mutasi tepat.
- 3 transfer paralel dengan kunci idempotensi sama → satu transfer.
- Tambah penerima paralel dengan banyak `GET /me` → penerima tersimpan.

---

## P1 — Perilaku salah atau tidak konsisten

### AUD-04 — Belum ada rate limit
- [x] Diperbaiki di branch `fix/audit-p0-p1`

Rate limit dijadwalkan di Tahap 4, tetapi aplikasi sudah bisa diakses publik di Vercel. Satu skrip yang memanggil API terus-menerus bisa menghabiskan kuota gratis Upstash (PRD 1.3 prinsip 5, 5.4). Setiap permintaan saat ini memakai minimal 2 perintah Redis dan menulis seluruh sandbox (sekitar 10–15 KB untuk kimi).

**Usulan.** Majukan rate limit per IP dan per token (PRD 5.3: 60 permintaan per menit, `429` + `Retry-After`) sebelum tautan MeowBank dibagikan. `@upstash/ratelimit` cocok dengan penyimpanan yang sudah ada. AUD-01 langkah 1 juga mengurangi ukuran tulisan per permintaan.

### AUD-05 — `Location` dari `POST /payees` menunjuk ke endpoint yang menjawab 405
- [x] Diperbaiki di branch `fix/audit-p0-p1`

`POST /api/v1/payees` mengembalikan `Location: /api/v1/payees/{id}`, tetapi `GET /api/v1/payees/{id}` menjawab `405 METHOD_NOT_ALLOWED`. Untuk latihan CRUD lewat API, alur "buat lalu baca" adalah skenario dasar.

**Usulan.** Tambahkan `GET /payees/{id}` (200 atau `404 PAYEE_NOT_FOUND`) dan perbarui tabel endpoint di PRD FR-10. Perubahan ini aditif, tidak merusak klien.

### AUD-06 — Baris mutasi transfer tidak konsisten dengan seed
- [x] Diputuskan dan diperbaiki di branch `fix/audit-p0-p1`: dua baris (nominal dan biaya) dengan nomor referensi sama.

Seed mencatat transfer ke FishBank sebagai dua baris (nominal, lalu "Biaya transfer ke FishBank" Rp2.500). Transfer baru dari `createTransfer()` mencatat satu baris dengan `amount` = nominal + biaya. Saat ini biayanya Rp0 sehingga belum terlihat, tetapi akan langsung berbeda di Tahap 3 (FishBank).

**Usulan.** Putuskan satu format sebelum Tahap 3. Rekomendasi: dua baris (nominal dan biaya) dengan nomor referensi yang sama, karena lebih mudah diuji dan sama dengan seed.

### AUD-07 — Tanggal masa depan: UI memblokir, server menerima
- [x] Diputuskan dan diperbaiki di branch `fix/audit-p0-p1`

Input tanggal di halaman Mutasi memakai `max={today}`, tetapi `GET /transactions?to=2030-01-01` diterima server. Aturan UI dan API harus sama (FR-10: "hasil dari UI dan API selalu konsisten").

**Usulan.** Pilih salah satu: tolak tanggal setelah hari ini (WIB) di server dengan pesan per field, atau hapus `max` dari input. Rekomendasi: tolak di server, karena lebih jelas untuk latihan validasi.

### AUD-08 — Rentang tanggal yang dilengkapi otomatis tidak terlihat
- [x] Diperbaiki di branch `fix/audit-p0-p1`

Bila pengguna hanya mengisi "Dari tanggal", server melengkapi "Sampai tanggal" menjadi hari ini (atau sebaliknya, 90 hari ke belakang). Hasilnya benar, tetapi field yang kosong tetap kosong di UI sehingga pengguna tidak tahu rentang yang dipakai.

**Usulan.** Isi input dengan nilai `filters.from` dan `filters.to` dari hasil, atau tampilkan ringkasan "Menampilkan 1 Nov – 8 Des 2026" dengan `data-testid="mutasi-applied-range"`.

### AUD-09 — Halaman di luar jangkauan
- [x] Diperbaiki di branch `fix/audit-p0-p1`

`/akun/mutasi?page=5` saat hanya ada 4 halaman menampilkan "Tidak ada transaksi" dan "Halaman 5 dari 4". API mengembalikan `data: []` (wajar), tetapi UI sebaiknya tidak menampilkan nomor halaman yang mustahil.

**Usulan.** Di UI, tampilkan pesan "Halaman tidak ada" dengan tautan ke halaman terakhir. Perilaku API dibiarkan, tetapi didokumentasikan di README.

### AUD-10 — Error server di langkah konfirmasi transfer
- [x] Diperbaiki di branch `fix/audit-p0-p1`

Validasi di browser mencegah sebagian besar kesalahan, tetapi beberapa aturan hanya diketahui server: batas harian yang terpakai dari tab lain, rekening yang ternyata tidak terdaftar, dan bug Mode Latihan. Saat itu pesan muncul di langkah konfirmasi (`transfer-error`), sedangkan field yang bermasalah ada di langkah sebelumnya. Pengguna harus menebak lalu menekan "Ubah".

**Usulan.** Bila respons 400 atau 422 membawa `fields.amount` atau `fields.note`, kembali ke langkah nominal dan tampilkan pesan di field tersebut. Untuk `fields.accountNumber`, kembali ke langkah penerima.

### AUD-11 — Form tambah penerima tetap aktif saat sudah 20 penerima
- [x] Diperbaiki di branch `fix/audit-p0-p1`

Server menolak dengan benar (`422 PAYEE_LIMIT_REACHED`), tetapi pengguna baru tahu setelah cek rekening dan mengisi nama panggilan.

**Usulan.** Bila jumlah penerima sudah 20, tampilkan pesan "Maksimal 20 penerima favorit. Hapus salah satu untuk menambah." dan nonaktifkan form tambah. Tetap pertahankan validasi server.

---

## P2 — UX, aksesibilitas, kelengkapan

### AUD-12 — Fokus keyboard di Penerima Favorit
- [x] Diperbaiki di branch `feat/tahap-3`

- Setelah penerima dihapus lewat dialog, fokus kembali ke tombol "Hapus" yang sudah tidak ada, sehingga fokus jatuh ke awal halaman. Pindahkan fokus ke pesan status atau judul daftar.
- Saat menekan "Ubah", input nama panggilan tidak langsung mendapat fokus, dan Escape tidak membatalkan.
- Setelah "Cek rekening" berhasil, fokus tidak berpindah ke input nama panggilan.

### AUD-13 — Aturan transfer yang belum diputuskan
- [x] Diputuskan di branch `fix/audit-p0-p1` dan ditulis di PRD FR-05:
  - Nominal 0 atau negatif: `400 VALIDATION_ERROR` ("Nominal harus lebih dari 0.").
  - `domino` boleh menerima transfer: yang terkunci hanya login-nya, bukan rekeningnya.
  - Replay idempotensi tetap `200` + `Idempotent-Replayed: true`.
  - Batas harian dari nominal saja (tanpa biaya), per hari kalender WIB.

- **Nominal negatif atau nol** saat ini dijawab `422 AMOUNT_TOO_SMALL`. Alternatif: `400 VALIDATION_ERROR` ("Nominal harus lebih dari 0"). Pilih salah satu dan tulis.
- **Rekening tujuan akun terkunci** (`domino`, 7701000004) saat ini boleh menerima transfer. Apakah memang begitu?
- **Replay idempotensi** menjawab `200` dengan header `Idempotent-Replayed: true`. Sebagian API lain mengembalikan status asli (`201`). Sudah didokumentasikan di README; pastikan sesuai keinginan.
- **Batas harian** dihitung dari nominal saja (tanpa biaya), per hari kalender WIB. Tulis di PRD FR-05.

### AUD-14 — Kelengkapan mutasi
- [x] Diputuskan di branch `feat/tahap-3`: `GET /transactions/{id}` ditambahkan, kata kunci juga mencocokkan nomor referensi, urutan baris dengan waktu dan referensi sama didokumentasikan di README.

- Belum ada `GET /transactions/{id}` untuk detail satu transaksi (berguna untuk latihan API "list lalu detail").
- Pencarian hanya di keterangan; nomor referensi tidak bisa dicari. PRD hanya meminta keterangan, jadi ini opsional.
- Urutan dua transaksi dengan waktu sama (mis. transfer FishBank dan biayanya di seed) bergantung pada nomor referensi. Sebaiknya didokumentasikan.

### AUD-15 — Mutasi di layar kecil
- [x] Diperbaiki di branch `feat/tahap-3`: di bawah 640px setiap baris tampil sebagai kartu (CSS saja, DOM dan `data-testid` sama).

Tabel mutasi (lebar minimum 40rem) harus digeser horizontal di layar 360px. Sudah lulus axe dan tidak membuat halaman melebar, tetapi kurang nyaman. Usulan: tampilan kartu per transaksi di bawah breakpoint `sm`, dengan `data-testid` yang sama agar test tetap berlaku.

### AUD-16 — Prefetch halaman dan AUD-01 (perlu diverifikasi)
- [x] Diverifikasi di branch `feat/tahap-3`: sejak AUD-01, membuka atau mem-prefetch halaman hanya membaca data sandbox dan menulis metadata sesi, sehingga tidak bisa menimpa perubahan.

Halaman akun dirender di server dengan `requirePageSession()`, yang ikut menulis ulang sandbox (AUD-01). Bila Next.js mem-prefetch halaman akun (mis. tautan di sidebar) bersamaan dengan aksi seperti transfer, prefetch itu bisa menimpa perubahan. Periksa perilaku prefetch Next 16 untuk halaman dinamis. Bila terjadi, masalah ini ikut selesai dengan AUD-01.

### AUD-17 — Celah test
- [x] Ditambah di branch `feat/tahap-3`: `tests/e2e/tahap3.spec.ts` (keyboard dialog, menu, panel notifikasi, jaringan lambat) dan `tests/e2e/audit-fixes.spec.ts` (error server di UI transfer).

- Jalur error server di UI transfer: batas harian dan rekening tidak terdaftar yang baru ketahuan saat kirim (selain BUG-03).
- Navigasi keyboard: dialog hapus penerima (Tab tertahan di dalam dialog, Escape menutup), menu avatar, dan panel notifikasi.
- Test konkurensi (lihat AUD-03).
- Mode jaringan lambat di UI: pastikan tombol menampilkan status memproses dan tidak bisa diklik ganda selama 2–5 detik.

---

## Urutan pengerjaan yang disarankan
1. AUD-01, AUD-02, AUD-03 dalam satu PR (pemisahan metadata, kunci per sandbox, test konkurensi).
2. AUD-04 (rate limit), sebelum tautan MeowBank dibagikan ke peserta.
3. AUD-05 sampai AUD-11 (konsistensi CRUD, transfer, mutasi).
4. Putuskan AUD-06 dan AUD-13 sebelum mulai Tahap 3.
5. AUD-12, AUD-14 sampai AUD-17 bersama Tahap 3.
