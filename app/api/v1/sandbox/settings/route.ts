import { authedRoute, json, methodNotAllowed, readJson } from "@/lib/server/http";
import { toSettingsView, updateSettings } from "@/lib/server/practice";

// Tanpa efek Mode Latihan, agar mode selalu bisa dilihat dan dimatikan dengan cepat.
export const GET = authedRoute(async (_request, session) => json(toSettingsView(session.data.settings)), { practice: false });

/** Body lengkap: { bugMode, slowNetwork, randomErrors } (boolean). */
export const PUT = authedRoute(
  async (request, session) => json(toSettingsView(await updateSettings(session, await readJson(request)))),
  { practice: false },
);

const notAllowed = methodNotAllowed("GET, PUT");
export { notAllowed as POST, notAllowed as PATCH, notAllowed as DELETE };
