import { errors } from "@/lib/server/errors";
import { errorResponse } from "@/lib/server/http";

// Endpoint yang tidak dikenal tetap menjawab dengan format error seragam.
const notFound = async () => errorResponse(errors.notFound());

export { notFound as GET, notFound as POST, notFound as PUT, notFound as PATCH, notFound as DELETE };
