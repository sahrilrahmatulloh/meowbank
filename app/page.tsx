import Link from "next/link";

import BrandIcon from "@/components/BrandIcon";
import DemoAccountsTable from "@/components/DemoAccountsTable";
import PublicHeader from "@/components/PublicHeader";
import RelatedLearning from "@/components/RelatedLearning";
import SiteFooter from "@/components/SiteFooter";
import { BELAJARAUTOMATION_URL, DEMO_LABEL } from "@/lib/config";

const PRACTICE = [
  { title: "Test manual", body: "Tulis test case, eksplorasi, validasi form, dan bug report." },
  { title: "Automation UI", body: "Locator, assertion, alur login, wait, dan emulasi mobile dengan Playwright." },
  { title: "API testing", body: "Token Bearer, kode status, format error, dan validasi respons di /api/v1." },
];

export default function HomePage() {
  return (
    <>
      <PublicHeader />
      <main id="konten" className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-10">
        <section aria-labelledby="home-title" className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div className="space-y-4">
            <p className="text-sm font-semibold uppercase tracking-wide text-accent">{DEMO_LABEL}</p>
            <h1 id="home-title" data-testid="home-title" className="text-4xl font-extrabold sm:text-5xl">
              Meow<span className="text-accent">Bank</span>, bank digital tiruan untuk latihan testing
            </h1>
            <p id="home-intro" data-testid="home-intro" className="max-w-2xl text-lg text-muted-foreground">
              Coba alur yang lazim di aplikasi bank: masuk, cek saldo, transfer, dan mutasi. Semua uang, rekening, dan
              data di sini fiktif, jadi aman diuji sesuka hati. Setiap login mendapat data sandbox sendiri.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/masuk"
                id="home-login" data-testid="home-login"
                className="rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                Masuk dengan akun demo
              </Link>
              <Link href="/latihan" id="home-scenarios" data-testid="home-scenarios" className="rounded-full border border-border bg-card px-5 py-2.5 font-semibold hover:bg-muted">
              Skenario latihan
            </Link>
            <Link href="/api/docs" id="home-api-docs" data-testid="home-api-docs" className="rounded-full border border-border bg-card px-5 py-2.5 font-semibold hover:bg-muted">
                Dokumentasi API
              </Link>
              <a href={BELAJARAUTOMATION_URL} id="home-belajarautomation" data-testid="home-belajarautomation" className="rounded-full border border-border bg-card px-5 py-2.5 font-semibold hover:bg-muted">
                Materi di belajarautomation
              </a>
            </div>
          </div>
          <BrandIcon className="mx-auto hidden h-64 w-64 md:block" />
        </section>

        <section aria-labelledby="practice-title" className="space-y-4">
          <h2 id="practice-title" className="text-xl font-bold">Apa yang bisa dilatih</h2>
          <ul className="grid gap-4 sm:grid-cols-3">
            {PRACTICE.map((item) => (
              <li key={item.title} className="rounded-2xl border border-border bg-card p-5">
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="accounts-title" className="space-y-4">
          <h2 id="accounts-title" className="text-xl font-bold">Akun demo</h2>
          <p className="text-muted-foreground">
            Tidak perlu mendaftar. Pakai salah satu akun berikut; masing-masing punya perilaku berbeda untuk melatih skenario tertentu.
          </p>
          <DemoAccountsTable />
        </section>

        <RelatedLearning context="home" />
      </main>
      <SiteFooter />
    </>
  );
}
