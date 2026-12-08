// Melengkapi atribut aksesibel Swagger UI yang tidak tersedia lewat konfigurasi (axe: label, select-name,
// button-name, label-content-name-mismatch, scrollable-region-focusable). Swagger UI merender ulang
// bagian-bagiannya, jadi perbaikan dipasang lagi setiap ada elemen baru.

function label(element: Element, text: string) {
  if (!element.hasAttribute("aria-label") && !element.hasAttribute("aria-labelledby")) element.setAttribute("aria-label", text);
}

function patch(root: HTMLElement) {
  root.querySelectorAll("#servers").forEach((el) => label(el, "Server API"));
  root.querySelectorAll("button.close-modal").forEach((el) => label(el, "Tutup"));
  root.querySelectorAll("textarea.body-param__text").forEach((el) => label(el, "Body request (JSON)"));
  root.querySelectorAll("select.examples-select-element").forEach((el) => label(el, "Pilih contoh"));
  root.querySelectorAll("tr[data-param-name]").forEach((row) => {
    const name = row.getAttribute("data-param-name") ?? "parameter";
    row.querySelectorAll("input, select, textarea").forEach((el) => label(el, `Parameter ${name}`));
  });
  // Teks tombol "Authorize" harus termasuk dalam nama aksesibelnya.
  root.querySelectorAll('button.authorize[aria-label="Apply credentials"]').forEach((el) => el.removeAttribute("aria-label"));
  // Blok contoh yang bisa digeser harus bisa difokus dengan keyboard.
  root.querySelectorAll("pre.microlight").forEach((el) => {
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
  });
}

/** Mengamati kontainer Swagger UI dan menambal atributnya. Kembalikan fungsi untuk berhenti. */
export function watchSwaggerA11y(root: HTMLElement): () => void {
  patch(root);
  const observer = new MutationObserver(() => patch(root));
  observer.observe(root, { childList: true, subtree: true });
  return () => observer.disconnect();
}
