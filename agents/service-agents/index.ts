// agents/service-agents/index.ts — registry of 2 Service Agents (marketplace).
import { config } from "../../apps/server/src/config";

export interface SellerAgent {
  id: string;
  name: string;
  service: string;
  description: string;
  priceUsd: number; // initial price (asking)
  floorUsd: number; // lowest price accepted during negotiation
  accountId: string;
  evmAddress: string;
  rating: number;
  completedJobs: number;
}

export const SELLERS: SellerAgent[] = [
  {
    id: "seller-a",
    name: "ResearchAgent-A",
    service: "review-analysis",
    description: "Analyze 50 product reviews: sentiment, most common topics, extractive summary.",
    priceUsd: 0.02,
    floorUsd: 0.012,
    accountId: config.sellerA.accountId,
    evmAddress: config.sellerA.evmAddress,
    rating: 4.8,
    completedJobs: 132,
  },
  {
    id: "seller-b",
    name: "SummaryAgent-B",
    service: "summary-id",
    description: "A tidy, ready-to-read summary of the analysis results in Bahasa Indonesia.",
    priceUsd: 0.015,
    floorUsd: 0.009,
    accountId: config.sellerB.accountId,
    evmAddress: config.sellerB.evmAddress,
    rating: 4.9,
    completedJobs: 98,
  },
];

export function getSeller(id: string): SellerAgent | undefined {
  return SELLERS.find((s) => s.id === id);
}
