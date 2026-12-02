// agents/buyer-agent/index.ts — Buyer Agent: orkestrasi end-to-end.
// Buyer -> Discovery -> Negotiation -> Payment (x402/Hedera) -> Verification
// -> Service Execution (HANYA setelah bayar terverifikasi) -> Audit (HCS).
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
  log("discovery", `Discovery menemukan ${candidates.length} Service Agent.`, { candidates: candidates.map((c) => ({ seller: c.seller.name, service: c.seller.service })) });
  await sleep(150);
  log("quote", `Quote diterima: ${candidates.map((c) => `${c.seller.name} $${c.quoteUsd.toFixed(4)}`).join(", ")}.`, { quotes: candidates.map((c) => ({ seller: c.seller.id, quoteUsd: c.quoteUsd })) });
  await sleep(150);

  // 3. Negotiation
  const deal = negotiate(candidates, budgetUsd);
  log("negotiation", `Negosiasi 1 ronde: total $${deal.totalUsd.toFixed(4)} (budget $${budgetUsd.toFixed(2)}).`, { terms: deal.terms, totalUsd: deal.totalUsd });
  if (!deal.withinBudget) {
    log("failed", `Total negosiasi $${deal.totalUsd.toFixed(4)} melebihi budget $${budgetUsd.toFixed(2)}. Job dibatalkan sebelum pembayaran.`);
    throw new Error("NEGOTIATION_OVER_BUDGET");
  }
  await sleep(150);

  // 4. Payment — satu pembayaran per seller, guard dicek sebelum tiap signing.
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
    log("payment", `Dibayar ${term.sellerName}: $${term.agreedUsd.toFixed(4)} (${receipt.amountToken} ${receipt.token}) — tx ${receipt.txId}.`, {
      seller: term.sellerId, txId: receipt.txId, hashscanUrl: receipt.hashscanUrl, amountUsd: term.agreedUsd, mock: receipt.mock,
    });
    await sleep(150);
  }

  // 5. Verification — Mirror Node (atau mock) SEBELUM eksekusi layanan.
  for (const r of receipts) {
    const v = await hedera.verifyPayment(r.txId, r.recipientAccountId, r.amountToken, r.token);
    log("verification", `Verifikasi ${r.txId}: ${v.valid ? "VALID" : "TIDAK VALID"} — ${v.reason}`, { txId: r.txId, valid: v.valid });
    if (!v.valid) {
      log("failed", `Pembayaran ${r.txId} tidak terverifikasi. Layanan TIDAK dijalankan.`);
      throw new Error("PAYMENT_VERIFICATION_FAILED");
    }
  }
  await sleep(150);

  // 6. Execution — Service Agent baru jalan SETELAH pembayaran terverifikasi.
  log("execution", "Pembayaran terverifikasi. Service Agent A (analisis) mulai bekerja.");
  const analysis = runAgentA();
  log("execution", `Agent A selesai: ${analysis.totalReviews} review, ${analysis.sentimentPct.positive}% positif, rating ${analysis.avgRating}/5.`, { analysis });
  const { summaryId } = runAgentB(analysis);
  log("execution", "Service Agent B (ringkasan Bahasa Indonesia) selesai.");
  await sleep(150);

  // 7. Proof — Audit Agent catat ke HCS.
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
    log("proof", `HCS audit tercatat (${service}): sequence ${hcs.sequence}${hcs.mock ? " (mock)" : ""}.`, { event });
  }

  log("completed", `Selesai. Total dibayar $${sessionSpent.toFixed(4)} dari budget $${budgetUsd.toFixed(2)}.`, {
    totalPaidUsd: sessionSpent,
    hashscanUrls: receipts.map((r) => r.hashscanUrl),
  });
  return { task, budgetUsd, totalPaidUsd: sessionSpent, receipts, analysis, summaryId, auditEvents };
}

export { hashscanTxUrl, checkSpendingGuard };
