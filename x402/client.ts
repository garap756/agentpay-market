// x402/client.ts — the client side of the x402 pattern.
// POST -> on 402, pay via the Hedera SDK (the guard is already checked in blockchain/payment.ts),
// then retry ONCE with an X-Payment header containing the tx ID.
import { HederaClient } from "../blockchain/hedera-client";
import { payForService, PaymentReceipt } from "../blockchain/payment";
import { GuardLimits } from "../apps/server/src/guards";
import { PaymentDetails } from "./server";

export interface X402ClientOptions {
  hedera: HederaClient;
  limits: GuardLimits;
  hbarUsdPrice: number;
  sessionSpentUsd: number;
  fetchFn?: typeof fetch;
}

export async function fetchWithX402Payment(
  url: string,
  body: Record<string, unknown>,
  opts: X402ClientOptions,
): Promise<{ status: number; data: any; payment?: PaymentReceipt }> {
  const fetchFn = opts.fetchFn ?? fetch;
  const first = await fetchFn(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (first.status !== 402) return { status: first.status, data: await first.json().catch(() => null) };
  const details = (await first.json()) as { payment: PaymentDetails };
  const p = details.payment;
  const payment = await payForService(
    opts.hedera,
    { recipientAccountId: p.recipient, amountUsd: p.amountUsd, token: p.token, memo: p.memo, sessionSpentUsd: opts.sessionSpentUsd },
    opts.limits,
    opts.hbarUsdPrice,
  );
  const second = await fetchFn(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Payment": payment.txId },
    body: JSON.stringify(body),
  });
  return { status: second.status, data: await second.json().catch(() => null), payment };
}
