import { DEMO_LABEL } from "@/lib/config";

/**
 * Penanda bank demo di setiap halaman (PRD 1.3, 5.3).
 * Layar lebar: tinggi tetap 2.25rem dan menempel di atas; sidebar akun menyesuaikan (app/akun/layout.tsx).
 */
export default function DemoBanner() {
  return (
    <div
      role="note"
      aria-label="Penanda bank demo"
      id="demo-banner" data-testid="demo-banner"
      className="bg-demo px-4 py-2 text-center text-sm font-semibold text-demo-foreground lg:sticky lg:top-0 lg:z-30 lg:flex lg:h-9 lg:items-center lg:justify-center lg:py-0"
    >
      {DEMO_LABEL} — bukan bank sungguhan. Jangan memasukkan data atau password asli.
    </div>
  );
}
