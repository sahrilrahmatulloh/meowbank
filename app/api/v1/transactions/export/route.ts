import { NextResponse } from "next/server";

import { exportTransactions } from "@/lib/server/banking";
import { transactionsToCsv } from "@/lib/server/csv";
import { authedRoute, methodNotAllowed } from "@/lib/server/http";

/**
 * Unduh mutasi sebagai CSV sesuai filter (FR-06): query sama dengan GET /transactions
 * (from, to, type, q), tanpa pagination. Filter yang tidak valid dijawab 400 JSON seperti biasa.
 */
export const GET = authedRoute(async (request, session) => {
  const params = request.nextUrl.searchParams;
  const { filters, data } = exportTransactions(session, {
    from: params.get("from"),
    to: params.get("to"),
    type: params.get("type"),
    q: params.get("q"),
  });
  const range = filters.from && filters.to ? `${filters.from}_${filters.to}` : "semua";
  return new NextResponse(transactionsToCsv(data), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mutasi-${session.data.profile.accountNumber}-${range}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});

const notAllowed = methodNotAllowed("GET");
export { notAllowed as POST, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
