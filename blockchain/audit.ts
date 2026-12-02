// blockchain/audit.ts — Audit Agent: catat SERVICE_COMPLETED ke HCS.
// Format PERSIS sesuai rencana. JANGAN simpan prompt pribadi / private key ke HCS.
import * as crypto from "crypto";
import { HederaClient } from "./hedera-client";

export interface ServiceCompletedEvent {
  event: "SERVICE_COMPLETED";
  buyerAgent: string;
  sellerAgent: string;
  service: string;
  amount: number;
  token: string;
  paymentTxId: string;
  resultHash: string;
  timestamp: string;
}

export function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export function buildServiceCompletedEvent(input: Omit<ServiceCompletedEvent, "event" | "resultHash" | "timestamp"> & { result: unknown }): ServiceCompletedEvent {
  return {
    event: "SERVICE_COMPLETED",
    buyerAgent: input.buyerAgent,
    sellerAgent: input.sellerAgent,
    service: input.service,
    amount: input.amount,
    token: input.token,
    paymentTxId: input.paymentTxId,
    resultHash: sha256Hex(JSON.stringify(input.result)),
    timestamp: new Date().toISOString(),
  };
}

export async function recordServiceCompleted(
  hedera: HederaClient,
  input: Omit<ServiceCompletedEvent, "event" | "resultHash" | "timestamp"> & { result: unknown },
): Promise<{ event: ServiceCompletedEvent; hcs: { sequence: string; mock: boolean; topicId: string } }> {
  const event = buildServiceCompletedEvent(input);
  const hcs = await hedera.submitHcsMessage(event);
  return { event, hcs };
}
