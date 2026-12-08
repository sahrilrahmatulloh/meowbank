import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import PublicHeader from "@/components/PublicHeader";
import RelatedLearning from "@/components/RelatedLearning";
import SiteFooter from "@/components/SiteFooter";
import { DEMO_PASSWORD } from "@/lib/config";
import { scenarioAnchor, SCENARIOS } from "@/lib/scenarios";

export const metadata: Metadata = { title: "Skenario Latihan" };

/** Skenario latihan dengan id tetap, untuk dirujuk lesson dan challenge belajarautomation (FR-11). */
export default function ScenariosPage() {
  return (
    <>
      <PublicHeader />
      <main id="konten" className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-10">
        <section aria-labelledby="scenarios-title" className="space-y-3">
          <h1 id="scenarios-title" data-testid="scenarios-title" className="text-3xl font-extrabold">
            Skenario Latihan
          </h1>
          <p className="max-w-3xl text-muted-foreground">
            Ide latihan yang bisa langsung dikerjakan di MeowBank, dari test case manual sampai automation UI dan API. Semua akun memakai password{" "}
            <code className="rounded bg-muted px-1.5 py-0.5">{DEMO_PASSWORD}</code>. Setiap skenario punya id tetap (mis. <code>SKN-03</code>) yang
            dirujuk materi di belajarautomation.
          </p>
          <nav aria-label="Daftar skenario">
            <ul className="flex flex-wrap gap-2 text-sm">
              {SCENARIOS.map((s) => (
                <li key={s.id}>
                  <a href={`#${scenarioAnchor(s.id)}`} id={`scenarios-toc-link-${scenarioAnchor(s.id)}`} data-testid="scenarios-toc-link" className="inline-block rounded-full border border-border px-3 py-1 font-mono hover:bg-muted">
                    {s.id}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </section>

        <ol className="space-y-4">
          {SCENARIOS.map((s) => (
            <li key={s.id}>
              <article
                id={scenarioAnchor(s.id)}
                data-testid="scenario-card"
                data-scenario-id={s.id}
                aria-labelledby={`${scenarioAnchor(s.id)}-title`}
                className="scroll-mt-16 space-y-3 rounded-2xl border border-border bg-card p-5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-primary px-2.5 py-0.5 font-mono text-xs font-bold text-primary-foreground">{s.id}</span>
                  <span id={`scenario-level-${scenarioAnchor(s.id)}`} data-testid="scenario-level" className="rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold">
                    {s.level}
                  </span>
                </div>
                <h2 id={`${scenarioAnchor(s.id)}-title`} className="text-xl font-bold">
                  {s.title}
                </h2>
                <p>{s.goal}</p>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {s.practice.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <dl className="grid gap-2 text-sm sm:grid-cols-[8rem_1fr]">
                  <dt className="text-muted-foreground">Akun</dt>
                  <dd className="font-mono">{s.accounts.join(", ")}</dd>
                  <dt className="text-muted-foreground">Mulai dari</dt>
                  <dd className="flex flex-wrap gap-x-3 gap-y-1">
                    {s.start.map((start) =>
                      start.href ? (
                        <Link key={start.label} href={start.href} className="font-mono font-semibold text-accent underline">
                          {start.label}
                        </Link>
                      ) : (
                        <code key={start.label}>{start.label}</code>
                      ),
                    )}
                  </dd>
                  <dt className="text-muted-foreground">Materi</dt>
                  <dd className="flex flex-wrap gap-x-3 gap-y-1">
                    {s.learning.map((link) => (
                      <a key={link.id} href={link.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold underline">
                        {link.title}
                        <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                        <span className="sr-only">(belajarautomation, membuka tab baru)</span>
                      </a>
                    ))}
                  </dd>
                </dl>
              </article>
            </li>
          ))}
        </ol>

        <RelatedLearning context="scenarios" />
      </main>
      <SiteFooter />
    </>
  );
}
