import Link from "next/link";

import PublicHeader from "@/components/PublicHeader";
import SiteFooter from "@/components/SiteFooter";

export default function NotFound() {
  return (
    <>
      <PublicHeader />
      <main id="konten" className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-10">
        <h1 id="not-found-title" data-testid="not-found-title" className="text-3xl font-bold">Halaman tidak ditemukan</h1>
        <p className="text-muted-foreground">Alamat yang kamu buka tidak ada di MeowBank.</p>
        <Link href="/" className="font-semibold text-primary underline">
          Kembali ke beranda
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
