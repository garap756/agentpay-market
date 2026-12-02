// apps/server/src/routes/services.ts — marketplace + eksekusi layanan berbayar via x402.
// POST /api/services/:sellerId/execute tanpa X-Payment -> 402.
// Dengan X-Payment (txId) -> verifikasi Mirror Node -> baru jalankan service agent.
import { Router, Request, Response } from "express";
import { config } from "../config";
import { HederaClient } from "../../../../blockchain/hedera-client";
import { requireX402Payment, PaymentDetails } from "../../../../x402/server";
import { SELLERS, getSeller } from "../../../../agents/service-agents/index";
import { runAgentA } from "../../../../agents/service-agents/agent-a";
import { runAgentB } from "../../../../agents/service-agents/agent-b";
import { usdToHbar as usdToHbarGuard } from "../guards";

const router = Router();

function makeHedera(): HederaClient {
  return new HederaClient({
    network: config.network,
    operatorAccountId: config.buyer.accountId,
    operatorPrivateKey: config.buyer.privateKey,
    mockMode: config.mockMode,
    hcsTopicId: config.hcsTopicId,
    usdcTokenId: config.usdcTokenId,
  });
}

router.get("/marketplace", (_req: Request, res: Response) => {
  res.json({
    sellers: SELLERS.map((s) => ({ ...s, accountId: s.accountId })),
    paymentToken: config.paymentToken,
    usdcTokenId: config.usdcTokenId,
    network: config.network,
    mockMode: config.mockMode,
    limits: { maxPerTxUsd: config.maxPerTxUsd, maxSessionUsd: config.maxSessionUsd },
  });
});

router.post(
  "/services/:sellerId/execute",
  (req: Request, res: Response, next: any) => {
    const seller = getSeller(req.params.sellerId);
    if (!seller) return res.status(404).json({ error: `Seller ${req.params.sellerId} tidak ditemukan` });
    const hedera = makeHedera();
    const details: PaymentDetails = {
      recipient: seller.accountId,
      amountUsd: seller.priceUsd,
      amountToken: config.paymentToken === "USDC" ? seller.priceUsd : usdToHbarGuard(seller.priceUsd, config.hbarUsdPrice),
      token: config.paymentToken,
      network: config.network,
      memo: `AgentPay ${seller.service}`,
      service: seller.service,
      sellerAgent: seller.name,
    };
    return requireX402Payment(hedera, () => details)(req, res, next);
  },
  (req: Request, res: Response) => {
    const seller = getSeller(req.params.sellerId)!;
    const proof = (req as any).paymentProof;
    // Service agent HANYA jalan setelah pembayaran terverifikasi (dijamin middleware di atas).
    if (seller.service === "review-analysis") {
      const analysis = runAgentA();
      return res.json({ ok: true, seller: seller.name, service: seller.service, paymentTxId: proof.txId, result: analysis });
    }
    const analysis = runAgentA();
    const { summaryId } = runAgentB(analysis);
    return res.json({ ok: true, seller: seller.name, service: seller.service, paymentTxId: proof.txId, result: { summaryId, analysis } });
  },
);

export default router;
