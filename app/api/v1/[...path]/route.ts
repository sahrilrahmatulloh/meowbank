import { errors } from "@/lib/server/errors";
import { route } from "@/lib/server/http";

// Endpoint yang tidak dikenal tetap menjawab dengan format error seragam (dan tetap terkena rate limit).
const notFound = route(async () => {
  throw errors.notFound();
});

export { notFound as GET, notFound as POST, notFound as PUT, notFound as PATCH, notFound as DELETE };
