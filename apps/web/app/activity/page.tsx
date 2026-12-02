"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "../../lib/api";

interface JobRow { id: string; task: string; budgetUsd: number; status: string; createdAt: string; events: number; }

export default function ActivityPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/jobs").then((d) => setJobs(d.jobs)).catch((e) => setError(e.message ?? String(e)));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">On-chain Activity</h1>
        <p className="text-slate-500">Riwayat job Buyer Agent + bukti pembayaran (HashScan) dan audit HCS.</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {jobs.length === 0 && <p className="text-sm text-slate-400">Belum ada job. Jalankan satu dari dashboard.</p>}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr><th className="px-4 py-3">Job</th><th className="px-4 py-3">Tugas</th><th className="px-4 py-3">Budget</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Dibuat</th></tr>
          </thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={j.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-mono text-xs">{j.id}</td>
                <td className="px-4 py-3">{j.task}</td>
                <td className="px-4 py-3">${j.budgetUsd.toFixed(2)}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-1 text-xs font-medium ${j.status === "completed" ? "bg-emerald-100 text-emerald-800" : j.status === "failed" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>{j.status}</span>
                </td>
                <td className="px-4 py-3 text-slate-500">{new Date(j.createdAt).toLocaleString("id-ID")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-slate-500">Detail tiap job (tx ID + link HashScan + sequence HCS) ada di dashboard setelah job selesai. <Link className="text-sky-600 underline" href="/">Kembali ke dashboard →</Link></p>
    </div>
  );
}
