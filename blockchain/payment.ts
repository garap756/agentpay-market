// blockchain/payment.ts — service payment: guard first, transfer, return payment proof.
// Payment strategy (planned): start with USDC Testnet via x402; HBAR is used when PAYMENT_TOKEN=HBAR
// (HBAR also covers fees). Separate ECDSA buyer/seller accounts; USDC needs token association.
import { HederaClient, TransferResult } from "./hedera-client";
import { checkSpendingGuard, usdToHbar, GuardLimits } from "../apps/server/src/guards";

export interface PaymentRequest {
  recipientAccountId: string;
  amountUsd: number;
  token: "HBAR" | "USDC";
  memo: string;
  sessionSpentUsd: number;
}

export interface PaymentReceipt extends TransferResult {
  amountUsd: number;
  amountToken: number;
  token: "HBAR" | "USDC";
  recipientAccountId: string;
  memo: string;
}

export async function payForService(
  hedera: HederaClient,
  req: PaymentRequest,
  limits: GuardLimits,
  hbarUsdPrice: number,
): Promise<PaymentReceipt> {
  // 1. DETERMINISTIC spending guard — before any signing.
  checkSpendingGuard(
    { amountUsd: req.amountUsd, recipientAccountId: req.recipientAccountId, sessionSpentUsd: req.sessionSpentUsd, token: req.token },
    limits,
  );
  // 2. Transfer via the Hedera SDK (or mock).
  const result: TransferResult =
    req.token === "USDC"
      ? await hedera.transferUsdc(req.recipientAccountId, req.amountUsd)
      : await hedera.transferHbar(req.recipientAccountId, usdToHbar(req.amountUsd, hbarUsdPrice));
  const amountToken = req.token === "USDC" ? req.amountUsd : usdToHbar(req.amountUsd, hbarUsdPrice);
  return { ...result, amountUsd: req.amountUsd, amountToken, token: req.token, recipientAccountId: req.recipientAccountId, memo: req.memo };
}
