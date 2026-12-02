// agents/negotiation-agent/index.ts — Negotiation Agent: a single round of counter-offers.
// The buyer offers 25% below the quote; the seller accepts if the offer >= floor, otherwise
// the seller drops to the midpoint between offer and quote (if still >= floor).
// Result: final price per seller + total; the total must be <= budget, otherwise -> failure.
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
    const offer = Math.round(c.quoteUsd * 0.75 * 10000) / 10000; // offer 25% below
    let agreed: number;
    if (offer >= c.seller.floorUsd) {
      agreed = offer; // seller accepts the offer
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
