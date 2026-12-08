import { DEMO_LABEL } from "@/lib/config";

/** Penanda bank demo di setiap halaman (PRD 1.3, 5.3). */
export default function DemoBanner() {
  return (
    <div
      role="note"
      aria-label="Penanda bank demo"
      data-testid="demo-banner"
      className="bg-demo px-4 py-2 text-center text-sm font-semibold text-demo-foreground"
    >
      {DEMO_LABEL} — bukan bank sungguhan. Jangan memasukkan data atau password asli.
    </div>
  );
}
