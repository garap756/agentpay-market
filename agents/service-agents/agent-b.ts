// agents/service-agents/agent-b.ts — Service Agent B: Translation / Summary (Bahasa Indonesia).
// Local DETERMINISTIC, no LLM key: builds a Bahasa Indonesia summary from
// Agent A's analysis (statistics + extractive sentences). SLOT: if the Vercel AI SDK + a model
// are installed later, replace summarizeIndonesian with a model call —
// the interface (AnalysisResult input -> string) stays the same. See docs/DEVIATIONS.md.
import type { AnalysisResult } from "./agent-a";

export function summarizeIndonesian(a: AnalysisResult): string {
  const lines: string[] = [];
  lines.push(`Ringkasan ${a.totalReviews} ulasan produk "${a.product}":`);
  lines.push(`Sentimen: ${a.sentimentPct.positive}% positif (${a.sentimentCounts.positive} ulasan), ${a.sentimentPct.negative}% negatif (${a.sentimentCounts.negative} ulasan), ${a.sentimentPct.neutral}% netral (${a.sentimentCounts.neutral} ulasan). Rating rata-rata ${a.avgRating} dari 5.`);
  lines.push(`Topik yang paling sering dibahas: ${a.topTopics.map((t) => `${t.topic} (${t.count} ulasan)`).join(", ")}.`);
  if (a.topPositive.length) lines.push(`Hal yang paling disukai pembeli: ${a.topPositive.join(" ")}`);
  if (a.topNegative.length) lines.push(`Keluhan utama pembeli: ${a.topNegative.join(" ")}`);
  lines.push(
    a.sentimentPct.positive >= 50
      ? "Kesimpulan: mayoritas pembeli puas; produk ini layak direkomendasikan dengan catatan pada keluhan di atas."
      : "Kesimpulan: sentimen pembeli terbagi; perbaiki keluhan utama sebelum merekomendasikan produk ini secara luas.",
  );
  return lines.join("\n");
}

export function runAgentB(analysis: AnalysisResult): { summaryId: string; analysis: AnalysisResult } {
  return { summaryId: summarizeIndonesian(analysis), analysis };
}
