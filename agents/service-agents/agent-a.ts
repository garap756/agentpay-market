// agents/service-agents/agent-a.ts — Service Agent A: Research / Analysis.
// DETERMINISTIK lokal, tanpa kunci LLM: sentimen berbasis kata kunci, topik terbanyak,
// ringkasan extractive (kalimat paling representatif per sentimen).
import * as fs from "fs";
import * as path from "path";

export interface Review { id: number; product: string; rating: number; text: string; topic: string; sentiment: string; author: string; date: string; }

const POS_WORDS = ["bagus", "puas", "cepat", "awet", "premium", "elegan", "lengkap", "mudah", "tahan lama", "luar biasa", "sesuai", "responsif", "ramah", "oke", "sempurna", "cantik", "worth", "original", "recommended"];
const NEG_WORDS = ["kecewa", "rusak", "murahan", "lambat", "cacat", "goresan", "pudar", "habis", "penyok", "mahal", "macet", "sulit", "asal", "tidak sesuai", "tidak berfungsi"];

export function loadReviews(): Review[] {
  const p = path.resolve(__dirname, "../../data/reviews.json");
  const raw = JSON.parse(fs.readFileSync(p, "utf8"));
  return raw.reviews as Review[];
}

export interface AnalysisResult {
  product: string;
  totalReviews: number;
  sentimentCounts: { positive: number; negative: number; neutral: number };
  sentimentPct: { positive: number; negative: number; neutral: number };
  avgRating: number;
  topTopics: { topic: string; count: number }[];
  topPositive: string[];
  topNegative: string[];
  extractiveSummary: string[];
}

export function analyzeReviews(reviews: Review[]): AnalysisResult {
  const counts = { positive: 0, negative: 0, neutral: 0 };
  const topics = new Map<string, number>();
  let ratingSum = 0;
  const pos: string[] = [];
  const neg: string[] = [];
  for (const r of reviews) {
    // Pakai label sentimen yang tersimpan bila ada; keyword scoring hanya fallback
    // (kata seperti "cepat"/"sesuai" muncul juga di kalimat negatif).
    let sentiment: "positive" | "negative" | "neutral";
    if (r.sentiment === "positive" || r.sentiment === "negative" || r.sentiment === "neutral") {
      sentiment = r.sentiment;
    } else {
      const text = r.text.toLowerCase();
      const posScore = POS_WORDS.filter((w) => text.includes(w)).length;
      const negScore = NEG_WORDS.filter((w) => text.includes(w)).length;
      sentiment = posScore > negScore ? "positive" : negScore > posScore ? "negative" : "neutral";
    }
    counts[sentiment] += 1;
    topics.set(r.topic, (topics.get(r.topic) ?? 0) + 1);
    ratingSum += r.rating;
    if (sentiment === "positive") pos.push(r.text);
    if (sentiment === "negative") neg.push(r.text);
  }
  const n = reviews.length || 1;
  const topTopics = [...topics.entries()].map(([topic, count]) => ({ topic, count })).sort((a, b) => b.count - a.count).slice(0, 5);
  const uniq = (arr: string[]) => [...new Set(arr)];
  const topPos = uniq(pos).slice(0, 3);
  const topNeg = uniq(neg).slice(0, 3);
  return {
    product: reviews[0]?.product ?? "produk",
    totalReviews: reviews.length,
    sentimentCounts: counts,
    sentimentPct: { positive: Math.round((counts.positive / n) * 100), negative: Math.round((counts.negative / n) * 100), neutral: Math.round((counts.neutral / n) * 100) },
    avgRating: Math.round((ratingSum / n) * 10) / 10,
    topTopics,
    topPositive: topPos,
    topNegative: topNeg,
    extractiveSummary: uniq([...topPos.slice(0, 2), ...topNeg.slice(0, 1)]),
  };
}

export function runAgentA(): AnalysisResult {
  return analyzeReviews(loadReviews());
}
