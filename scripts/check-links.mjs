// Memeriksa tautan ke belajarautomation (PRD FR-11) masih bisa dibuka (HTTP 200).
// Tidak dijalankan di CI karena bergantung pada situs luar. Pakai: npm run check:links
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../lib/learning-links.ts", import.meta.url), "utf8");
const config = await readFile(new URL("../lib/config.ts", import.meta.url), "utf8");
const base = /BELAJARAUTOMATION_URL = "([^"]+)"/.exec(config)[1].replace(/\/$/, "");
const slugs = [...source.matchAll(/course\("([a-z0-9-]+)"/g)].map((m) => m[1]);
const urls = [base, `${base}/playground`, ...slugs.map((slug) => `${base}/learn/${slug}`)];

let failed = 0;
for (const url of urls) {
  const response = await fetch(url, { redirect: "follow" }).catch((error) => ({ status: `ERROR ${error.message}` }));
  const ok = response.status === 200;
  if (!ok) failed++;
  console.log(`${ok ? "OK  " : "GAGAL"} ${response.status} ${url}`);
}
if (failed > 0) {
  console.error(`\n${failed} tautan gagal. Perbarui lib/learning-links.ts.`);
  process.exit(1);
}
