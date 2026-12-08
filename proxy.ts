import { NextResponse, type NextRequest } from "next/server";

import { CLIENT_COOKIE } from "@/lib/config";

// Next.js 16: "middleware" berganti nama menjadi "proxy".
// Memasang penanda klien untuk browser agar kunci login 5 menit berlaku "dalam sesinya" (FR-02).
// Pemeriksaan login tetap dilakukan di server (lib/server), bukan di sini.
export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  if (!request.cookies.has(CLIENT_COOKIE)) {
    response.cookies.set(CLIENT_COOKIE, crypto.randomUUID(), {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: "/",
    });
  }
  return response;
}

export const config = {
  matcher: [
    // Halaman saja: bukan API, aset statis, atau gambar.
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)",
  ],
};
