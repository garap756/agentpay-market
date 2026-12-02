// apps/server/src/index.ts — Express backend AgentPay Market.
import express, { Request, Response } from "express";
import cors from "cors";
import { config, mockModeReason, hasLiveHcs } from "./config";
import jobsRouter from "./routes/jobs";
import servicesRouter from "./routes/services";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: "agentpay-server",
    network: config.network,
    mode: config.mockMode ? "mock" : "live",
    mockReason: config.mockMode ? mockModeReason : undefined,
    paymentToken: config.paymentToken,
    usdcTokenId: config.usdcTokenId,
    hcsTopicConfigured: hasLiveHcs,
    limits: { maxPerTxUsd: config.maxPerTxUsd, maxSessionUsd: config.maxSessionUsd },
  });
});

app.use("/api", jobsRouter);
app.use("/api", servicesRouter);

app.use((_req: Request, res: Response) => res.status(404).json({ error: "Not found" }));

app.listen(config.port, () => {
  console.log(`[agentpay-server] http://localhost:${config.port} — mode: ${config.mockMode ? "MOCK (" + mockModeReason + ")" : "LIVE " + config.network}`);
  console.log(`[agentpay-server] health: http://localhost:${config.port}/api/health`);
});
