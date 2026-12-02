// x402/server.ts — sisi server pola x402 (HTTP 402 Payment Required).
// Endpoint berbayar: tanpa bukti bayar -> 402 + detail pembayaran.
// Dengan header X-Payment (txId Hedera) -> verifikasi di Mirror Node SEBELUM eksekusi.
// Implementasi ini mengikuti pola protokol x402; paket referensi `x402` juga dipasang
// di apps/server (lihat docs/DEVIATIONS.md) tapi alur inti tidak bergantung padanya.
import type { Request, Response, NextFunction } from "express";
import { HederaClient } from "../blockchain/hedera-client";

export interface PaymentDetails {
  recipient: string;
  amountUsd: number;
  amountToken: number;
  token: "HBAR" | "USDC";
  network: string;
  memo: string;
  service: string;
  sellerAgent: string;
}

export function paymentRequiredResponse(details: PaymentDetails) {
  return {
    error: "Payment Required",
    code: 402,
    message: `Layanan ini berbayar: ${details.amountToken} ${details.token} ($${details.amountUsd.toFixed(4)}) ke ${details.recipient} di Hedera ${details.network}. Bayar lalu ulangi request dengan header X-Payment berisi tx ID Hedera.`,
    payment: details,
    accepts: [{ scheme: "x402", network: `hedera:${details.network}`, token: details.token, amount: String(details.amountToken), recipient: details.recipient, memo: details.memo }],
  };
}

/** Middleware: tolak tanpa bukti bayar; verifikasi bukti di Mirror Node sebelum next(). */
export function requireX402Payment(hedera: HederaClient, buildDetails: (req: Request) => PaymentDetails) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const details = buildDetails(req);
    const proof = req.header("X-Payment");
    if (!proof) return res.status(402).json(paymentRequiredResponse(details));
    const check = await hedera.verifyPayment(proof, details.recipient, details.amountToken, details.token);
    if (!check.valid) {
      return res.status(402).json({ ...paymentRequiredResponse(details), verification: { valid: false, reason: check.reason, txId: proof } });
    }
    (req as any).paymentProof = { txId: proof, ...check };
    return next();
  };
}
