import { BELAJARAUTOMATION_URL, DEMO_LABEL } from "@/lib/config";

export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border px-4 py-6 text-center text-sm text-muted-foreground">
      <p>
        MeowBank — {DEMO_LABEL}. Semua nama, rekening, dan saldo fiktif. Bagian dari{" "}
        <a href={BELAJARAUTOMATION_URL} className="font-semibold text-foreground underline" data-testid="footer-belajarautomation">
          belajarautomation
        </a>
        .
      </p>
    </footer>
  );
}
