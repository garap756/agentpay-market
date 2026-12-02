"use client";

import { useEffect, useRef, useState } from "react";
import type { JobEvent } from "../lib/api";

const STEP_LABELS: Record<string, string> = {
  discovery: "Discovery",
  quote: "Quote",
  negotiation: "Negotiation",
  payment: "Payment",
  verification: "Verification",
  execution: "Execution",
  proof: "Audit (HCS)",
  completed: "Completed",
  failed: "Failed",
};

const STEP_ORDER = ["discovery", "quote", "negotiation", "payment", "verification", "execution", "proof", "completed"];

export default function LivePaymentMonitor({ jobId, initialEvents }: { jobId: string | null; initialEvents: JobEvent[] }) {
  const [events, setEvents] = useState<JobEvent[]>(initialEvents);
  const [done, setDone] = useState(false);
  const seenRef = useRef(0);

  useEffect(() => {
    setEvents(initialEvents);
    setDone(false);
    seenRef.current = initialEvents.length;
  }, [jobId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Polling (refreshJob in page.tsx) keeps delivering newer event snapshots
  // while the job runs; merge them in so the monitor is not frozen at the
  // first snapshot when SSE stalls. SSE stays the live path; this is the
  // fallback. Dedup matches the SSE handler (same at + message).
  useEffect(() => {
    if (!jobId) return;
    setEvents((prev) => {
      const fresh = initialEvents.filter((e) => !prev.some((p) => p.at === e.at && p.message === e.message));
      return fresh.length ? [...prev, ...fresh] : prev;
    });
  }, [initialEvents, jobId]);

  useEffect(() => {
    if (!jobId) return;
    // Once the job is done the stream already closed itself on `done`;
    // don't open a second EventSource just because `done` flipped.
    if (done) return;
    const es = new EventSource(`/api/jobs/${jobId}/stream`);
    es.onmessage = (msg) => {
      try {
        const e = JSON.parse(msg.data) as JobEvent;
        if (e.step === "done") {
          setDone(true);
          es.close();
          return;
        }
        setEvents((prev) => {
          // Avoid duplicates from the initial SSE replay.
          if (prev.some((p) => p.at === e.at && p.message === e.message)) return prev;
          return [...prev, e];
        });
      } catch {
        // ignore non-JSON lines
      }
    };
    es.onerror = () => {
      // SSE closes itself when the job finishes; don't spam reconnects.
      if (done) es.close();
    };
    return () => es.close();
  }, [jobId, done]);

  const reached = new Set(events.map((e) => e.step));
  const activeStep = events.length ? events[events.length - 1].step : "discovery";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Live Payment Monitor</h2>
      <p className="text-sm text-slate-500">Status of each step, live via SSE — from discovery to HCS proof.</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {STEP_ORDER.map((s) => (
          <span
            key={s}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              reached.has(s)
                ? s === activeStep && !done
                  ? "bg-amber-100 text-amber-800"
                  : "bg-emerald-100 text-emerald-800"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {reached.has(s) ? "● " : "○ "}{STEP_LABELS[s]}
          </span>
        ))}
      </div>

      <ol className="mt-4 max-h-80 space-y-2 overflow-y-auto">
        {events.length === 0 && <li className="text-sm text-slate-400">No job yet. Run a job from the dashboard.</li>}
        {events.map((e, i) => (
          <li key={i} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <span className="font-semibold text-slate-700">{STEP_LABELS[e.step] ?? e.step}</span>
            <span className="text-slate-500"> — {e.message}</span>
            {e.data && typeof e.data === "object" && "hashscanUrl" in e.data && (
              <a className="ml-2 text-sky-600 underline" href={String(e.data.hashscanUrl)} target="_blank" rel="noreferrer">
                HashScan
              </a>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
