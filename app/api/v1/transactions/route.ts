import { listTransactions } from "@/lib/server/banking";
import { authedRoute, json, methodNotAllowed } from "@/lib/server/http";

/** Mutasi dengan filter `from`, `to` (YYYY-MM-DD, WIB), `type` (credit/debit), `q`, `page`, `pageSize`. */
export const GET = authedRoute(async (request, session) => {
  const params = request.nextUrl.searchParams;
  return json(
    listTransactions(session, {
      from: params.get("from"),
      to: params.get("to"),
      type: params.get("type"),
      q: params.get("q"),
      page: params.get("page"),
      pageSize: params.get("pageSize"),
    }),
  );
});

const notAllowed = methodNotAllowed("GET");
export { notAllowed as POST, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
