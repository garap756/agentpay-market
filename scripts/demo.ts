// scripts/demo.ts — End-to-end demo (mock without credentials, live when .env is filled in).
// Run: npm run demo        (from the repo root)
// Prints each step + tx IDs + HashScan links + HCS events.
import { config, mockModeReason } from "../apps/server/src/config";
import { HederaClient, hashscanTxUrl } from "../blockchain/hedera-client";
import { runBuyerJob } from "../agents/buyer-agent/index";

const TASK = "Analyze 50 product reviews, summarize in Bahasa Indonesia";
const BUDGET_USD = 0.03;

async function main() {
  console.log("=== AgentPay Market — Demo End-to-End ===");
  console.log(`Mode      : ${config.mockMode ? "MOCK (" + mockModeReason + ")" : "LIVE (" + config.network + ")"}`);
  console.log(`Task      : ${TASK}`);
  console.log(`Budget    : $${BUDGET_USD.toFixed(2)} (max/tx $${config.maxPerTxUsd}, max/session $${config.maxSessionUsd})`);
  console.log(`Token     : ${config.paymentToken} (USDC testnet ${config.usdcTokenId})`);
  console.log("");

  const hedera = new HederaClient({
    network: config.network,
    operatorAccountId: config.buyer.accountId,
    operatorPrivateKey: config.buyer.privateKey,
    mockMode: config.mockMode,
    hcsTopicId: config.hcsTopicId,
    usdcTokenId: config.usdcTokenId,
  });

  const stepLabel: Record<string, string> = {
    discovery: "1. Discovery", quote: "2. Quote", negotiation: "3. Negotiation",
    payment: "4. Payment", verification: "5. Verification", execution: "6. Execution",
    proof: "7. Audit (HCS)", completed: "8. Completed",
  };

  const result = await runBuyerJob(TASK, BUDGET_USD, {
    config,
    hedera,
    emit: (e) => console.log(`[${stepLabel[e.step] ?? e.step}] ${e.message}`),
  });

  console.log("");
  console.log("=== Results ===");
  console.log(`Total paid  : $${result.totalPaidUsd.toFixed(4)} (budget $${BUDGET_USD.toFixed(2)})`);
  for (const r of result.receipts) {
    console.log(`Payment     : ${r.txId} — ${r.hashscanUrl}${r.mock ? " (mock — HashScan link will not resolve)" : ""}`);
  }
  for (const a of result.auditEvents) {
    console.log(`HCS audit     : ${a.service} seq ${a.sequence} (topic ${a.topicId})${a.mock ? " (mock)" : ""}`);
  }
  console.log(`Sentiment     : ${result.analysis.sentimentPct.positive}% positive / ${result.analysis.sentimentPct.negative}% negative / ${result.analysis.sentimentPct.neutral}% neutral, rating ${result.analysis.avgRating}/5`);
  console.log("Summary (ID):");
  console.log(result.summaryId);
  console.log("");
  console.log(`HashScan sample: ${hashscanTxUrl(config.network, result.receipts[0]?.txId ?? "")}`);
  console.log("=== Demo finished ===");
}

main().catch((err) => {
  console.error("Demo failed:", err?.message ?? err);
  process.exit(1);
});
