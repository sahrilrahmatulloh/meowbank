import { BELAJARAUTOMATION_URL, DEMO_LABEL } from "@/lib/config";

export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border px-4 py-6 text-center text-sm text-muted-foreground">
      <p>
        MeowBank — {DEMO_LABEL}. Semua nama, rekening, dan saldo fiktif. Bagian dari{" "}
        <a href={BELAJARAUTOMATION_URL} className="font-semibold text-foreground underline" id="footer-belajarautomation" data-testid="footer-belajarautomation">
          belajarautomation
        </a>
        .
      </p>
      <p className="mt-2">
        <a href="/latihan" id="footer-scenarios" data-testid="footer-scenarios" className="font-semibold text-foreground underline">
          Skenario latihan
        </a>{" "}
        ·{" "}
        <a href="/api/docs" id="footer-api-docs" data-testid="footer-api-docs" className="font-semibold text-foreground underline">
          Dokumentasi API
        </a>
      </p>
    </footer>
  );
}
