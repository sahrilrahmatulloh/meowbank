import { methodNotAllowed, json, route } from "@/lib/server/http";
import { openApiDocument } from "@/lib/openapi";

/** Spesifikasi OpenAPI 3.1 untuk /api/v1 (FR-10). Publik, tanpa login. */
export const GET = route(async () => json(openApiDocument, 200, { "Cache-Control": "public, max-age=300" }));

const notAllowed = methodNotAllowed("GET");
export { notAllowed as POST, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
