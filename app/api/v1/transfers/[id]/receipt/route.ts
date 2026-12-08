import { NextResponse } from "next/server";

import { getTransfer } from "@/lib/server/banking";
import { authedRoute, methodNotAllowed } from "@/lib/server/http";
import { renderReceiptPdf } from "@/lib/server/receipt-pdf";

/** Unduh bukti transfer (PDF). Berlabel demo dan berwatermark (PRD 1.3). */
export const GET = authedRoute<RouteContext<"/api/v1/transfers/[id]/receipt">>(async (_request, session, context) => {
  const { id } = await context.params;
  const transfer = getTransfer(session, id);
  const pdf = await renderReceiptPdf(transfer);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="bukti-transfer-${transfer.reference}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
});

const notAllowed = methodNotAllowed("GET");
export { notAllowed as POST, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
