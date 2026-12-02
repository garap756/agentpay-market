// blockchain/payment.ts — pembayaran layanan: guard dulu, transfer, kembalikan bukti bayar.
// Strategi bayar (rencana): mulai USDC Testnet via x402; HBAR dipakai bila PAYMENT_TOKEN=HBAR
// (HBAR juga menutup fee). Akun ECDSA buyer/seller terpisah; USDC butuh token association.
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
  // 1. Spending guard DETERMINISTIK — sebelum signing apa pun.
  checkSpendingGuard(
    { amountUsd: req.amountUsd, recipientAccountId: req.recipientAccountId, sessionSpentUsd: req.sessionSpentUsd, token: req.token },
    limits,
  );
  // 2. Transfer via Hedera SDK (atau mock).
  const result: TransferResult =
    req.token === "USDC"
      ? await hedera.transferUsdc(req.recipientAccountId, req.amountUsd)
      : await hedera.transferHbar(req.recipientAccountId, usdToHbar(req.amountUsd, hbarUsdPrice));
  const amountToken = req.token === "USDC" ? req.amountUsd : usdToHbar(req.amountUsd, hbarUsdPrice);
  return { ...result, amountUsd: req.amountUsd, amountToken, token: req.token, recipientAccountId: req.recipientAccountId, memo: req.memo };
}
