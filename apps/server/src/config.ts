// Config: read from process.env + the .env file at the repo root (manual parser, no dotenv dep).
// Without credentials -> automatic MOCK mode. Private keys are NEVER written to logs/HCS.
import * as fs from "fs";
import * as path from "path";

function loadDotEnv(): void {
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(__dirname, "../../../../.env"),
    path.resolve(__dirname, "../../../.env"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      for (const line of fs.readFileSync(p, "utf8").split("\n")) {
        const t = line.trim();
        if (!t || t.startsWith("#")) continue;
        const eq = t.indexOf("=");
        if (eq === -1) continue;
        const k = t.slice(0, eq).trim();
        const v = t.slice(eq + 1).trim();
        if (!(k in process.env)) process.env[k] = v;
      }
      return;
    }
  }
}
loadDotEnv();

const isPlaceholder = (v?: string) =>
  !v || v.includes("XXX") || v.includes("...") || v === "0x0000000000000000000000000000000000000000";

export interface AppConfig {
  network: "testnet" | "mainnet";
  mockMode: boolean;
  port: number;
  buyer: { accountId: string; privateKey: string; evmAddress: string };
  sellerA: { accountId: string; privateKey: string; evmAddress: string };
  sellerB: { accountId: string; privateKey: string; evmAddress: string };
  usdcTokenId: string;
  paymentToken: "HBAR" | "USDC";
  hbarUsdPrice: number;
  hcsTopicId: string;
  maxPerTxUsd: number;
  maxSessionUsd: number;
  requireHumanApprovalAboveUsd: number;
}

function env(name: string, fallback = ""): string {
  return (process.env[name] ?? fallback).trim();
}

const hasBuyerCreds = !isPlaceholder(env("BUYER_PRIVATE_KEY")) && !isPlaceholder(env("BUYER_ACCOUNT_ID"));
const hasHcsTopic = !isPlaceholder(env("HCS_TOPIC_ID"));

export const config: AppConfig = {
  network: (env("HEDERA_NETWORK", "testnet") as AppConfig["network"]) || "testnet",
  mockMode: env("MOCK_MODE", "").toLowerCase() === "true" || !hasBuyerCreds,
  port: Number(env("PORT", "4000")) || 4000,
  buyer: { accountId: env("BUYER_ACCOUNT_ID", "0.0.1001"), privateKey: env("BUYER_PRIVATE_KEY"), evmAddress: env("BUYER_EVM_ADDRESS", "") },
  sellerA: { accountId: env("SELLER_A_ACCOUNT_ID", "0.0.2001"), privateKey: env("SELLER_A_PRIVATE_KEY"), evmAddress: env("SELLER_A_EVM_ADDRESS", "") },
  sellerB: { accountId: env("SELLER_B_ACCOUNT_ID", "0.0.2002"), privateKey: env("SELLER_B_PRIVATE_KEY"), evmAddress: env("SELLER_B_EVM_ADDRESS", "") },
  usdcTokenId: env("USDC_TOKEN_ID", "0.0.429274"),
  paymentToken: (env("PAYMENT_TOKEN", "HBAR") as AppConfig["paymentToken"]) || "HBAR",
  hbarUsdPrice: Number(env("HBAR_USD_PRICE", "0.10")) || 0.1,
  hcsTopicId: env("HCS_TOPIC_ID", ""),
  maxPerTxUsd: Number(env("MAX_PER_TX_USD", "0.03")) || 0.03,
  maxSessionUsd: Number(env("MAX_SESSION_USD", "0.10")) || 0.1,
  requireHumanApprovalAboveUsd: Number(env("REQUIRE_HUMAN_APPROVAL_ABOVE_USD", "0.03")) || 0.03,
};

export const mockModeReason = config.mockMode
  ? hasBuyerCreds
    ? "MOCK_MODE=true in .env"
    : "buyer credentials not set (automatic MOCK mode)"
  : "";
export const hasLiveHcs = !config.mockMode && hasHcsTopic;
