// agents/negotiation-agent/index.ts — Negotiation Agent: satu ronde counter-offer.
// Buyer menawar 25% di bawah quote; seller menerima bila tawaran >= floor, bila tidak
// seller turun ke titik tengah antara tawaran dan quote (bila masih >= floor).
// Hasil: harga akhir per seller + total; total harus <= budget, bila tidak -> gagal.
import type { DiscoveryCandidate } from "../discovery-agent/index";

export interface AgreedTerm {
  sellerId: string;
  sellerName: string;
  service: string;
  accountId: string;
  quoteUsd: number;
  agreedUsd: number;
  rounds: number;
}

export interface NegotiationResult {
  terms: AgreedTerm[];
  totalUsd: number;
  withinBudget: boolean;
}

export function negotiate(candidates: DiscoveryCandidate[], budgetUsd: number): NegotiationResult {
  const terms: AgreedTerm[] = candidates.map((c) => {
    const offer = Math.round(c.quoteUsd * 0.75 * 10000) / 10000; // tawar 25% di bawah
    let agreed: number;
    if (offer >= c.seller.floorUsd) {
      agreed = offer; // seller terima tawaran
    } else {
      const midpoint = Math.round(((offer + c.quoteUsd) / 2) * 10000) / 10000;
      agreed = midpoint >= c.seller.floorUsd ? midpoint : c.seller.floorUsd;
    }
    return {
      sellerId: c.seller.id,
      sellerName: c.seller.name,
      service: c.seller.service,
      accountId: c.seller.accountId,
      quoteUsd: c.quoteUsd,
      agreedUsd: agreed,
      rounds: 1,
    };
  });
  const totalUsd = Math.round(terms.reduce((s, t) => s + t.agreedUsd, 0) * 10000) / 10000;
  return { terms, totalUsd, withinBudget: totalUsd <= budgetUsd };
}
