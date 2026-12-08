import type { NextConfig } from "next";

// Header keamanan standar (PRD 5.3).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Logo dibaca dari disk saat membuat PDF bukti transfer; sertakan di bundle serverless (Vercel).
  outputFileTracingIncludes: {
    "/api/v1/transfers/[id]/receipt": ["./public/brand/meowbank-icon.png"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
