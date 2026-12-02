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
        <p className="text-slate-500">Buyer Agent job history + payment proof (HashScan) and HCS audit.</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {jobs.length === 0 && <p className="text-sm text-slate-400">No jobs yet. Run one from the dashboard.</p>}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr><th className="px-4 py-3">Job</th><th className="px-4 py-3">Task</th><th className="px-4 py-3">Budget</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Created</th></tr>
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
                <td className="px-4 py-3 text-slate-500">{new Date(j.createdAt).toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-slate-500">Details for each job (tx ID + HashScan link + HCS sequence) are on the dashboard after the job completes. <Link className="text-sky-600 underline" href="/">Back to dashboard →</Link></p>
    </div>
  );
}
