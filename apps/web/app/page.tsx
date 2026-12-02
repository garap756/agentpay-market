"use client";

import { useCallback, useEffect, useState } from "react";
import LivePaymentMonitor from "../components/LivePaymentMonitor";
import { api, type Job, type JobEvent } from "../lib/api";

export default function Dashboard() {
  const [task, setTask] = useState("Analisis 50 review produk, ringkas dalam Bahasa Indonesia");
  const [budget, setBudget] = useState("0.03");
  const [job, setJob] = useState<Job | null>(null);
  const [health, setHealth] = useState<any>(null);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);

  useEffect(() => {
    api("/api/health").then(setHealth).catch(() => setHealth(null));
  }, []);

  const refreshJob = useCallback(async (id: string) => {
    try {
      const j = await api(`/api/jobs/${id}`);
      setJob(j);
      if (j.status === "running") setTimeout(() => refreshJob(id), 1500);
      else setRunning(false);
    } catch {
      // job mungkin belum siap; coba lagi sebentar
      setTimeout(() => refreshJob(id), 1500);
    }
  }, []);

  async function runJob() {
    setError("");
    setRunning(true);
    setJob(null);
    try {
      const res = await api("/api/jobs", { method: "POST", body: JSON.stringify({ task, budgetUsd: Number(budget) }) });
      refreshJob(res.jobId);
    } catch (e: any) {
      setError(e.message ?? String(e));
      setRunning(false);
    }
  }

  const result = job?.status === "completed" ? job.result : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Marketplace Dashboard</h1>
        <p className="text-slate-500">An autonomous marketplace where AI agents discover, negotiate, and pay each other for services.</p>
        {health && (
          <p className="mt-2 inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            Server: {health.mode === "mock" ? "MOCK (tanpa kredensial)" : `LIVE ${health.network}`} · Token: {health.paymentToken} · Max/tx ${health.limits?.maxPerTxUsd} · Max/sesi ${health.limits?.maxSessionUsd}
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">Minta Layanan (Buyer Agent)</h2>
          <label className="mt-3 block text-sm font-medium text-slate-700">Tugas</label>
          <textarea className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" rows={3} value={task} onChange={(e) => setTask(e.target.value)} />
          <label className="mt-3 block text-sm font-medium text-slate-700">Budget maks (USD)</label>
          <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={budget} onChange={(e) => setBudget(e.target.value)} inputMode="decimal" />
          <button
            onClick={runJob}
            disabled={running}
            className="mt-4 w-full rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            {running ? "Buyer Agent sedang bekerja…" : "Jalankan Buyer Agent"}
          </button>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <p className="mt-3 text-xs text-slate-400">Alur: discovery → quote → negotiation → payment (Hedera Testnet via x402) → verification → execution → audit HCS.</p>
        </div>

        <LivePaymentMonitor jobId={job?.id ?? null} initialEvents={(job?.events ?? []) as JobEvent[]} />
      </div>

      {result && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">Hasil</h2>
          <p className="mt-2 text-sm text-slate-600">
            Total dibayar <strong>${result.totalPaidUsd.toFixed(4)}</strong> · {result.analysis.totalReviews} review ·{" "}
            {result.analysis.sentimentPct.positive}% positif / {result.analysis.sentimentPct.negative}% negatif · rating {result.analysis.avgRating}/5
          </p>
          <ul className="mt-3 space-y-1 text-sm">
            {result.receipts.map((r) => (
              <li key={r.txId}>
                Pembayaran {r.amountUsd.toFixed(4)} {r.token}: <code className="rounded bg-slate-100 px-1">{r.txId}</code>{" "}
                <a className="text-sky-600 underline" href={r.hashscanUrl} target="_blank" rel="noreferrer">HashScan ↗</a>
                {r.mock && <span className="text-slate-400"> (mock)</span>}
              </li>
            ))}
            {result.auditEvents.map((a) => (
              <li key={a.paymentTxId}>HCS audit ({a.service}): sequence <code className="rounded bg-slate-100 px-1">{a.sequence}</code> — topic {a.topicId}{a.mock && " (mock)"}</li>
            ))}
          </ul>
          <h3 className="mt-4 font-semibold">Ringkasan Bahasa Indonesia</h3>
          <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{result.summaryId}</pre>
        </div>
      )}

      {job?.status === "failed" && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">Job gagal: {job.error}</div>
      )}
    </div>
  );
}
