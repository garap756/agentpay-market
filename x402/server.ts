// x402/server.ts — the server side of the x402 pattern (HTTP 402 Payment Required).
// Paid endpoint: no payment proof -> 402 + payment details.
// With an X-Payment header (Hedera txId) -> verify on Mirror Node BEFORE execution.
// This implementation follows the x402 protocol pattern; the reference `x402` package is also installed
// in apps/server (see docs/DEVIATIONS.md), but the core flow does not depend on it.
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
    message: `This service is paid: ${details.amountToken} ${details.token} ($${details.amountUsd.toFixed(4)}) to ${details.recipient} on Hedera ${details.network}. Pay, then retry the request with an X-Payment header containing the Hedera tx ID.`,
    payment: details,
    accepts: [{ scheme: "x402", network: `hedera:${details.network}`, token: details.token, amount: String(details.amountToken), recipient: details.recipient, memo: details.memo }],
  };
}

/** Middleware: reject without payment proof; verify the proof on Mirror Node before next(). */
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
