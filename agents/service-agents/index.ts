// agents/service-agents/index.ts — registry 2 Service Agent (marketplace).
import { config } from "../../apps/server/src/config";

export interface SellerAgent {
  id: string;
  name: string;
  service: string;
  description: string;
  priceUsd: number; // harga awal (asking)
  floorUsd: number; // harga terendah yang diterima saat negosiasi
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
    description: "Analisis 50 review produk: sentimen, topik terbanyak, ringkasan extractive.",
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
    description: "Ringkasan hasil analisis dalam Bahasa Indonesia yang rapi dan siap dibaca.",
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
