import type { Metadata } from "next";

import BrandIcon from "@/components/BrandIcon";
import DemoAccountsTable from "@/components/DemoAccountsTable";
import PublicHeader from "@/components/PublicHeader";
import RelatedLearning from "@/components/RelatedLearning";
import SiteFooter from "@/components/SiteFooter";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Masuk" };

const NOTICES: Record<string, string> = {
  berakhir: "Sesi kamu berakhir karena tidak ada aktivitas selama 30 menit. Silakan masuk kembali.",
  keluar: "Kamu sudah keluar. Sampai jumpa lagi!",
};

export default async function LoginPage({ searchParams }: PageProps<"/masuk">) {
  const params = await searchParams;
  const notice = params.sesi === "berakhir" ? NOTICES.berakhir : params.keluar === "1" ? NOTICES.keluar : null;
  const next = typeof params.next === "string" && params.next.startsWith("/akun") ? params.next : "/akun";

  return (
    <>
      <PublicHeader />
      <main id="konten" className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-4 py-10 md:grid-cols-2">
        <section aria-labelledby="login-title" className="space-y-4">
          <div className="flex items-center gap-3">
            <BrandIcon className="h-16 w-16" />
            <h1 id="login-title" data-testid="login-title" className="text-3xl font-extrabold">Masuk</h1>
          </div>
          {notice && (
            <p role="status" id="login-notice" data-testid="login-notice" className="rounded-lg border border-border bg-muted p-3">
              {notice}
            </p>
          )}
          <LoginForm next={next} />
        </section>
        <section aria-labelledby="login-accounts-title" className="space-y-3">
          <h2 id="login-accounts-title" className="text-xl font-bold">Pakai akun demo</h2>
          <p className="text-sm text-muted-foreground">Ini bank demo. Jangan memakai username atau password asli milikmu.</p>
          <DemoAccountsTable caption="Daftar akun demo" />
          <RelatedLearning context="login" />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
