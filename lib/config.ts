// Konstanta yang boleh dipakai di server maupun browser. Tidak ada rahasia di sini.

export const DEMO_LABEL = "Bank demo untuk latihan testing";
export const DEMO_PASSWORD = "meow123";

/** Sesi berakhir setelah 30 menit tanpa aktivitas (FR-02, FR-10). */
export const SESSION_IDLE_SECONDS = 30 * 60;
/** Sandbox berlaku 24 jam sejak aktivitas terakhir (PRD Bagian 4). */
export const SANDBOX_TTL_SECONDS = 24 * 60 * 60;
/** Password salah 3 kali berturut-turut mengunci login 5 menit (FR-02). */
export const MAX_FAILED_LOGINS = 3;
export const LOGIN_LOCK_SECONDS = 5 * 60;
/** Akun `mendung` menunda setiap aksi sekitar 3 detik (FR-02). */
export const SLOW_ACCOUNT_DELAY_MS = 3000;

export const SESSION_COOKIE = "mb_session";
/** Penanda klien (browser) untuk kunci login "dalam sesinya". */
export const CLIENT_COOKIE = "mb_client";
export const CLIENT_ID_HEADER = "x-client-id";

/** Event browser yang dikirim setiap kali UI memanggil API, untuk timer sesi. */
export const ACTIVITY_EVENT = "meowbank:activity";

// Domain belajarautomation belum dibeli (PRD Bagian 10 no. 5); ganti bila sudah ada.
export const BELAJARAUTOMATION_URL = "https://github.com/sahrilrahmatulloh/belajarautomation";
