// agents/discovery-agent/index.ts — Discovery Agent: find Service Agents matching
// the task (service keywords) and return candidates + their initial quotes.
import { SELLERS, SellerAgent } from "../service-agents/index";

export interface DiscoveryCandidate {
  seller: SellerAgent;
  quoteUsd: number;
  matchReason: string;
}

export function discover(task: string): DiscoveryCandidate[] {
  const t = task.toLowerCase();
  const wantsAnalysis = /analisis|analysis|review|ulasan/.test(t);
  const wantsSummary = /ringkas|summary|indonesia/.test(t);
  const picked: DiscoveryCandidate[] = [];
  for (const seller of SELLERS) {
    if (seller.service === "review-analysis" && wantsAnalysis) {
      picked.push({ seller, quoteUsd: seller.priceUsd, matchReason: "Match: review analysis service." });
    }
    if (seller.service === "summary-id" && (wantsSummary || wantsAnalysis)) {
      picked.push({ seller, quoteUsd: seller.priceUsd, matchReason: "Match: Bahasa Indonesia summary service." });
    }
  }
  // Fallback: if no keyword matches, return all sellers.
  if (picked.length === 0) {
    return SELLERS.map((seller) => ({ seller, quoteUsd: seller.priceUsd, matchReason: "General marketplace candidate." }));
  }
  return picked;
}
