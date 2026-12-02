// agents/discovery-agent/index.ts — Discovery Agent: cari Service Agent yang cocok
// dengan task (keyword service) dan kembalikan kandidat + quote awal mereka.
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
      picked.push({ seller, quoteUsd: seller.priceUsd, matchReason: "Cocok: layanan analisis review." });
    }
    if (seller.service === "summary-id" && (wantsSummary || wantsAnalysis)) {
      picked.push({ seller, quoteUsd: seller.priceUsd, matchReason: "Cocok: layanan ringkasan Bahasa Indonesia." });
    }
  }
  // Fallback: bila tidak ada keyword cocok, kembalikan semua seller.
  if (picked.length === 0) {
    return SELLERS.map((seller) => ({ seller, quoteUsd: seller.priceUsd, matchReason: "Kandidat umum marketplace." }));
  }
  return picked;
}
