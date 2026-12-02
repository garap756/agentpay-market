export interface JobEvent {
  step: string;
  message: string;
  data?: Record<string, unknown>;
  at: string;
}

export interface Job {
  id: string;
  task: string;
  budgetUsd: number;
  status: "running" | "completed" | "failed";
  events: JobEvent[];
  result?: {
    task: string;
    totalPaidUsd: number;
    receipts: { txId: string; hashscanUrl: string; mock: boolean; amountUsd: number; token: string }[];
    analysis: { totalReviews: number; sentimentPct: { positive: number; negative: number; neutral: number }; avgRating: number; topTopics: { topic: string; count: number }[] };
    summaryId: string;
    auditEvents: { service: string; sequence: string; mock: boolean; topicId: string; paymentTxId: string }[];
  };
  error?: string;
  createdAt: string;
}

export interface Seller {
  id: string;
  name: string;
  service: string;
  description: string;
  priceUsd: number;
  floorUsd: number;
  accountId: string;
  rating: number;
  completedJobs: number;
}

export async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? `HTTP ${res.status}`);
  return data;
}
