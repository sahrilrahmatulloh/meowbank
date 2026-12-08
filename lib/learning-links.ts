// Tautan ke materi belajarautomation (PRD FR-11, Tahap 6).
// Hanya halaman yang sudah bisa dibuka di situs publik. Periksa ulang dengan `npm run check:links`
// setelah belajarautomation merilis lesson baru, lalu tambahkan tautan yang lebih spesifik di sini.

import { BELAJARAUTOMATION_URL } from "@/lib/config";

const base = BELAJARAUTOMATION_URL.replace(/\/$/, "");

export interface LearningLink {
  id: string;
  title: string;
  description: string;
  url: string;
}

const course = (slug: string, title: string, description: string): LearningLink => ({
  id: slug,
  title,
  description,
  url: `${base}/learn/${slug}`,
});

export const LEARNING = {
  qaFundamentals: course("qa-fundamentals", "QA Fundamentals", "Peran QA, test case, dan bug report"),
  testDesign: course("test-design", "Test Design", "Boundary value, partisi ekuivalen, dan skenario negatif"),
  bugReporting: course("bug-reporting", "Bug Reporting", "Menulis bug report yang jelas dan bisa direproduksi"),
  dasarWebApi: course("dasar-web-api", "Dasar Web & API", "HTTP method, status code, JSON, dan DevTools"),
  playwright: course("playwright", "Playwright", "Automation UI: locator, assertion, wait, dan emulasi mobile"),
  postman: course("postman", "Postman", "Uji API secara manual dan koleksi request"),
  apiAutomation: course("api-automation", "API Automation", "Automation API: token, validasi skema, dan idempotensi"),
  playground: {
    id: "playground",
    title: "Playground belajarautomation",
    description: "Kumpulan challenge latihan",
    url: `${base}/playground`,
  },
} satisfies Record<string, LearningLink>;

/** Materi terkait per halaman MeowBank. */
export const RELATED_LEARNING = {
  home: [LEARNING.qaFundamentals, LEARNING.playwright, LEARNING.apiAutomation],
  login: [LEARNING.testDesign, LEARNING.playwright],
  api: [LEARNING.dasarWebApi, LEARNING.postman, LEARNING.apiAutomation],
  transfer: [LEARNING.testDesign, LEARNING.playwright],
  mutasi: [LEARNING.testDesign, LEARNING.playwright],
  payees: [LEARNING.testDesign, LEARNING.apiAutomation],
  practice: [LEARNING.bugReporting, LEARNING.qaFundamentals],
  scenarios: [LEARNING.qaFundamentals, LEARNING.playwright, LEARNING.apiAutomation, LEARNING.playground],
} satisfies Record<string, LearningLink[]>;

export type LearningContext = keyof typeof RELATED_LEARNING;

/** Semua URL unik, untuk skrip pemeriksa tautan. */
export function allLearningUrls(): string[] {
  return [...new Set(Object.values(LEARNING).map((link) => link.url))];
}
