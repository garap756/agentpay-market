// apps/server/src/services/jobs.ts — job store + event bus for the Live Payment Monitor (SSE).
import type { JobEvent } from "../../../../agents/buyer-agent/index";

export interface Job {
  id: string;
  task: string;
  budgetUsd: number;
  status: "running" | "completed" | "failed";
  events: JobEvent[];
  result?: unknown;
  error?: string;
  createdAt: string;
}

const jobs = new Map<string, Job>();
const listeners = new Map<string, Set<(e: JobEvent) => void>>();

export function createJob(task: string, budgetUsd: number): Job {
  const id = `job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const job: Job = { id, task, budgetUsd, status: "running", events: [], createdAt: new Date().toISOString() };
  jobs.set(id, job);
  listeners.set(id, new Set());
  return job;
}

export function getJob(id: string): Job | undefined {
  return jobs.get(id);
}

export function listJobs(): Job[] {
  return [...jobs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function emitJobEvent(job: Job, e: JobEvent): void {
  job.events.push(e);
  listeners.get(job.id)?.forEach((fn) => fn(e));
}

export function subscribeJob(id: string, fn: (e: JobEvent) => void): () => void {
  const set = listeners.get(id);
  if (!set) return () => {};
  set.add(fn);
  return () => { set.delete(fn); };
}

export function finishJob(job: Job, status: "completed" | "failed", result?: unknown, error?: string): void {
  job.status = status;
  job.result = result;
  job.error = error;
}
