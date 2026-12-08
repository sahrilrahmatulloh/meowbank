import { createTransfer } from "@/lib/server/banking";
import { authedRoute, json, methodNotAllowed, readJson } from "@/lib/server/http";
import { OTP_MESSAGE } from "@/lib/server/otp";

/**
 * Buat transfer. Header `Idempotency-Key` wajib: kunci yang sama dengan data yang sama
 * mengembalikan transfer yang sudah ada (200, `Idempotent-Replayed: true`) tanpa memotong saldo lagi.
 * Nominal di atas Rp1.000.000: jawaban pertama 202 dengan otpToken; kirim ulang data yang sama
 * (Idempotency-Key boleh sama) beserta `otpToken` dan `otpCode` (FR-03).
 */
export const POST = authedRoute(async (request, session) => {
  const body = await readJson(request);
  const result = await createTransfer(session, body, request.headers.get("idempotency-key"));
  if (result.kind === "otp-required") {
    const { otpToken, expiresIn, expiresAt } = result;
    return json({ otpRequired: true, otpToken, expiresIn, expiresAt, message: OTP_MESSAGE }, 202);
  }
  const replayed = result.kind === "replayed";
  return json(result.transfer, replayed ? 200 : 201, {
    Location: `/api/v1/transfers/${result.transfer.id}`,
    "Idempotent-Replayed": String(replayed),
  });
});

const notAllowed = methodNotAllowed("POST");
export { notAllowed as GET, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
