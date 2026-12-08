"use client";

import "swagger-ui-dist/swagger-ui.css";
import "./swagger-overrides.css";

import { useEffect, useRef, useState } from "react";

import { watchSwaggerA11y } from "./swagger-a11y";

/**
 * Swagger UI untuk /api/openapi.json (FR-10, Tahap 4). Dimuat di browser saja.
 * Swagger UI hanya punya tema terang, jadi selalu ditampilkan di panel terang agar kontrasnya benar.
 */
export default function SwaggerDocs() {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const stopWatching = container.current ? watchSwaggerA11y(container.current) : () => {};
    import("swagger-ui-dist")
      .then(({ SwaggerUIBundle }) => {
        if (cancelled || !container.current) return;
        SwaggerUIBundle({
          domNode: container.current,
          url: "/api/openapi.json",
          // Tanpa deep linking: tautan di dalam tombol operasi melanggar aturan nested-interactive (axe).
          deepLinking: false,
          persistAuthorization: true,
          displayRequestDuration: true,
          docExpansion: "list",
          defaultModelsExpandDepth: 0,
          tryItOutEnabled: false,
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      stopWatching();
    };
  }, []);

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-white text-[#1c1917] [color-scheme:light]">
      {failed && (
        <p role="alert" className="p-4">
          Swagger UI gagal dimuat. Spesifikasi tetap tersedia di <a href="/api/openapi.json">/api/openapi.json</a>.
        </p>
      )}
      <div ref={container} id="swagger-ui" data-testid="swagger-ui" />
    </div>
  );
}
