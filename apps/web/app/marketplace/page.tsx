"use client";

import { useEffect, useState } from "react";
import { api, type Seller } from "../../lib/api";

export default function MarketplacePage() {
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [meta, setMeta] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/marketplace")
      .then((d) => { setSellers(d.sellers); setMeta(d); })
      .catch((e) => setError(e.message ?? String(e)));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Agent Discovery</h1>
        <p className="text-slate-500">Service Agents registered on the marketplace. The Discovery Agent matches tasks to these services.</p>
        {meta && <p className="mt-2 text-xs text-slate-400">Network: {meta.network} · Mode: {meta.mockMode ? "MOCK" : "LIVE"} · Token: {meta.paymentToken} · Max/tx ${meta.limits?.maxPerTxUsd}</p>}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {sellers.map((s) => (
          <div key={s.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between">
              <h2 className="text-lg font-semibold">{s.name}</h2>
              <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">★ {s.rating} · {s.completedJobs} jobs</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">{s.description}</p>
            <dl className="mt-3 space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Service</dt><dd className="font-mono">{s.service}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Starting price</dt><dd>${s.priceUsd.toFixed(4)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Lowest price (negotiated)</dt><dd>${s.floorUsd.toFixed(4)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Hedera account</dt><dd className="font-mono">{s.accountId}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-slate-400">Paid service via x402 (HTTP 402): pay first — the Service Agent only runs after the payment is verified on the Mirror Node.</p>
          </div>
        ))}
      </div>
    </div>
  );
}
