// apps/server/src/routes/jobs.ts — POST /api/jobs (jalankan Buyer Agent), GET status + SSE stream.
import { Router, Request, Response } from "express";
import { config } from "../config";
import { HederaClient } from "../../../../blockchain/hedera-client";
import { runBuyerJob, JobEvent } from "../../../../agents/buyer-agent/index";
import { createJob, getJob, listJobs, emitJobEvent, subscribeJob, finishJob } from "../services/jobs";

const router = Router();

function makeHedera(): HederaClient {
  return new HederaClient({
    network: config.network,
    operatorAccountId: config.buyer.accountId,
    operatorPrivateKey: config.buyer.privateKey,
    mockMode: config.mockMode,
    hcsTopicId: config.hcsTopicId,
    usdcTokenId: config.usdcTokenId,
  });
}

router.get("/jobs", (_req: Request, res: Response) => {
  res.json({ jobs: listJobs().map((j) => ({ id: j.id, task: j.task, budgetUsd: j.budgetUsd, status: j.status, createdAt: j.createdAt, events: j.events.length })) });
});

router.post("/jobs", (req: Request, res: Response) => {
  const task = String(req.body?.task ?? "Analisis 50 review produk, ringkas dalam Bahasa Indonesia");
  const budgetUsd = Number(req.body?.budgetUsd ?? 0.03);
  if (!Number.isFinite(budgetUsd) || budgetUsd <= 0) return res.status(400).json({ error: "budgetUsd harus > 0" });
  const job = createJob(task, budgetUsd);
  const hedera = makeHedera();
  // Jalankan async; frontend memantau via SSE / polling.
  runBuyerJob(task, budgetUsd, {
    config,
    hedera,
    emit: (e: JobEvent) => emitJobEvent(job, e),
  })
    .then((result) => {
      finishJob(job, "completed", result);
      emitJobEvent(job, { step: "completed", message: "Job selesai.", at: new Date().toISOString() });
    })
    .catch((err: any) => {
      finishJob(job, "failed", undefined, err?.message ?? String(err));
      emitJobEvent(job, { step: "failed", message: `Job gagal: ${err?.message ?? err}`, at: new Date().toISOString() });
    });
  res.status(202).json({ jobId: job.id, status: "running", stream: `/api/jobs/${job.id}/stream` });
});

router.get("/jobs/:id", (req: Request, res: Response) => {
  const job = getJob(req.params.id);
  if (!job) return res.status(404).json({ error: "Job tidak ditemukan" });
  res.json(job);
});

// SSE: Live Payment Monitor — kirim ulang event lama lalu stream event baru.
router.get("/jobs/:id/stream", (req: Request, res: Response) => {
  const job = getJob(req.params.id);
  if (!job) return res.status(404).json({ error: "Job tidak ditemukan" });
  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
  const send = (e: JobEvent) => res.write(`data: ${JSON.stringify(e)}\n\n`);
  job.events.forEach(send);
  if (job.status !== "running") {
    res.write(`data: ${JSON.stringify({ step: "done", message: `Job ${job.status}.`, at: new Date().toISOString() })}\n\n`);
    return res.end();
  }
  const unsub = subscribeJob(job.id, send);
  req.on("close", () => { unsub(); });
});

export default router;
