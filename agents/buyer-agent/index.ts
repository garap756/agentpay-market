// agents/buyer-agent/index.ts — Buyer Agent: end-to-end orchestration.
// Buyer -> Discovery -> Negotiation -> Payment (x402/Hedera) -> Verification
// -> Service Execution (ONLY after verified payment) -> Audit (HCS).
import { HederaClient, hashscanTxUrl } from "../../blockchain/hedera-client";
import { payForService, PaymentReceipt } from "../../blockchain/payment";
import { recordServiceCompleted } from "../../blockchain/audit";
import { checkSpendingGuard, GuardLimits } from "../../apps/server/src/guards";
import { discover } from "../discovery-agent/index";
import { negotiate } from "../negotiation-agent/index";
import { runAgentA } from "../service-agents/agent-a";
import { runAgentB } from "../service-agents/agent-b";
import type { AppConfig } from "../../apps/server/src/config";

export type JobStep =
  | "discovery" | "quote" | "negotiation" | "payment" | "verification"
  | "execution" | "proof" | "completed" | "failed";

export interface JobEvent {
  step: JobStep;
  message: string;
  data?: Record<string, unknown>;
  at: string;
}

export interface BuyerContext {
  config: AppConfig;
  hedera: HederaClient;
  emit: (e: JobEvent) => void;
}

export interface BuyerResult {
  task: string;
  budgetUsd: number;
  totalPaidUsd: number;
  receipts: PaymentReceipt[];
  analysis: ReturnType<typeof runAgentA>;
  summaryId: string;
  auditEvents: { service: string; sequence: string; mock: boolean; topicId: string; paymentTxId: string }[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runBuyerJob(task: string, budgetUsd: number, ctx: BuyerContext): Promise<BuyerResult> {
  const { config, hedera, emit } = ctx;
  const log = (step: JobStep, message: string, data?: Record<string, unknown>) =>
    emit({ step, message, data, at: new Date().toISOString() });
  const limits: GuardLimits = {
    maxPerTxUsd: config.maxPerTxUsd,
    maxSessionUsd: config.maxSessionUsd,
    requireHumanApprovalAboveUsd: config.requireHumanApprovalAboveUsd,
    allowlistedRecipients: [config.sellerA.accountId, config.sellerB.accountId],
  };

  // 1-2. Discovery + quote
  const candidates = discover(task);
  log("discovery", `Discovery found ${candidates.length} Service Agents.`, { candidates: candidates.map((c) => ({ seller: c.seller.name, service: c.seller.service })) });
  await sleep(150);
  log("quote", `Quotes received: ${candidates.map((c) => `${c.seller.name} $${c.quoteUsd.toFixed(4)}`).join(", ")}.`, { quotes: candidates.map((c) => ({ seller: c.seller.id, quoteUsd: c.quoteUsd })) });
  await sleep(150);

  // 3. Negotiation
  const deal = negotiate(candidates, budgetUsd);
  log("negotiation", `Negotiation, 1 round: total $${deal.totalUsd.toFixed(4)} (budget $${budgetUsd.toFixed(2)}).`, { terms: deal.terms, totalUsd: deal.totalUsd });
  if (!deal.withinBudget) {
    log("failed", `Negotiated total $${deal.totalUsd.toFixed(4)} exceeds budget $${budgetUsd.toFixed(2)}. Job cancelled before payment.`);
    throw new Error("NEGOTIATION_OVER_BUDGET");
  }
  await sleep(150);

  // 4. Payment — one payment per seller; the guard is checked before each signing.
  const receipts: PaymentReceipt[] = [];
  let sessionSpent = 0;
  for (const term of deal.terms) {
    const receipt = await payForService(
      hedera,
      { recipientAccountId: term.accountId, amountUsd: term.agreedUsd, token: config.paymentToken, memo: `AgentPay ${term.service} job`, sessionSpentUsd: sessionSpent },
      limits,
      config.hbarUsdPrice,
    );
    sessionSpent = Math.round((sessionSpent + term.agreedUsd) * 10000) / 10000;
    receipts.push(receipt);
    log("payment", `Paid ${term.sellerName}: $${term.agreedUsd.toFixed(4)} (${receipt.amountToken} ${receipt.token}) — tx ${receipt.txId}.`, {
      seller: term.sellerId, txId: receipt.txId, hashscanUrl: receipt.hashscanUrl, amountUsd: term.agreedUsd, mock: receipt.mock,
    });
    await sleep(150);
  }

  // 5. Verification — Mirror Node (or mock) BEFORE service execution.
  for (const r of receipts) {
    const v = await hedera.verifyPayment(r.txId, r.recipientAccountId, r.amountToken, r.token);
    log("verification", `Verification ${r.txId}: ${v.valid ? "VALID" : "INVALID"} — ${v.reason}`, { txId: r.txId, valid: v.valid });
    if (!v.valid) {
      log("failed", `Payment ${r.txId} not verified. Service NOT executed.`);
      throw new Error("PAYMENT_VERIFICATION_FAILED");
    }
  }
  await sleep(150);

  // 6. Execution — Service Agents only run AFTER payment is verified.
  log("execution", "Payment verified. Service Agent A (analysis) starting work.");
  const analysis = runAgentA();
  log("execution", `Agent A finished: ${analysis.totalReviews} reviews, ${analysis.sentimentPct.positive}% positive, rating ${analysis.avgRating}/5.`, { analysis });
  const { summaryId } = runAgentB(analysis);
  log("execution", "Service Agent B (Bahasa Indonesia summary) finished.");
  await sleep(150);

  // 7. Proof — Audit Agent records to HCS.
  const auditEvents = [];
  for (const r of receipts) {
    const service = deal.terms.find((t) => t.accountId === r.recipientAccountId)?.service ?? "service";
    const sellerName = deal.terms.find((t) => t.accountId === r.recipientAccountId)?.sellerName ?? "seller";
    const { event, hcs } = await recordServiceCompleted(hedera, {
      buyerAgent: "BuyerAgent",
      sellerAgent: sellerName,
      service,
      amount: r.amountUsd,
      token: r.token,
      paymentTxId: r.txId,
      result: { analysis, summaryId },
    });
    auditEvents.push({ service, sequence: hcs.sequence, mock: hcs.mock, topicId: hcs.topicId, paymentTxId: r.txId });
    log("proof", `HCS audit recorded (${service}): sequence ${hcs.sequence}${hcs.mock ? " (mock)" : ""}.`, { event });
  }

  log("completed", `Done. Total paid $${sessionSpent.toFixed(4)} of budget $${budgetUsd.toFixed(2)}.`, {
    totalPaidUsd: sessionSpent,
    hashscanUrls: receipts.map((r) => r.hashscanUrl),
  });
  return { task, budgetUsd, totalPaidUsd: sessionSpent, receipts, analysis, summaryId, auditEvents };
}

export { hashscanTxUrl, checkSpendingGuard };
