import { lookupAccount } from "@/lib/server/banking";
import { authedRoute, json, methodNotAllowed } from "@/lib/server/http";

/** Cek rekening: nama pemilik (FR-05 langkah 2). Query `bankCode`: MEOW (bawaan) atau FISH. */
export const GET = authedRoute<RouteContext<"/api/v1/accounts/[number]">>(async (request, _session, context) => {
  const { number } = await context.params;
  return json(lookupAccount(decodeURIComponent(number), request.nextUrl.searchParams.get("bankCode")));
});

const notAllowed = methodNotAllowed("GET");
export { notAllowed as POST, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
