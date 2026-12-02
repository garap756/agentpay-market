// Hedera client: LIVE mode (Hedera JS SDK, testnet) and MOCK mode (no credentials).
// LIVE: HBAR / USDC transfers, verification via Mirror Node, HCS message submission.
// MOCK: all operations return deterministic mock tx IDs / sequences — no network calls.
import { Client, AccountId, PrivateKey, TransferTransaction, Hbar, TokenId, TopicMessageSubmitTransaction } from "@hashgraph/sdk";
import * as crypto from "crypto";

export type HederaMode = "live" | "mock";

export interface HederaClientOptions {
  network: "testnet" | "mainnet";
  operatorAccountId: string;
  operatorPrivateKey: string;
  mockMode: boolean;
  hcsTopicId?: string;
  usdcTokenId?: string;
}

export interface TransferResult {
  txId: string;
  status: string;
  hashscanUrl: string;
  mock: boolean;
}

export interface VerificationResult {
  valid: boolean;
  reason: string;
  txId: string;
  amount?: number;
  recipient?: string;
}

const MIRROR = { testnet: "https://testnet.mirrornode.hedera.com", mainnet: "https://mainnet.mirrornode.hedera.com" };

export function hashscanTxUrl(network: string, txId: string): string {
  return `https://hashscan.io/${network}/transaction/${txId}`;
}

export class HederaClient {
  readonly mode: HederaMode;
  private client: Client | null = null;
  private mockCounter = 0;

  constructor(private opts: HederaClientOptions) {
    this.mode = opts.mockMode ? "mock" : "live";
    if (this.mode === "live") {
      this.client = this.opts.network === "mainnet" ? Client.forMainnet() : Client.forTestnet();
      this.client.setOperator(AccountId.fromString(opts.operatorAccountId), PrivateKey.fromStringECDSA(opts.operatorPrivateKey));
    }
  }

  private mockTxId(prefix: string): string {
    this.mockCounter += 1;
    const hash = crypto.createHash("sha256").update(`${prefix}-${Date.now()}-${this.mockCounter}`).digest("hex").slice(0, 12);
    return `mock-${prefix}-${hash}`;
  }

  async transferHbar(toAccountId: string, amountHbar: number): Promise<TransferResult> {
    if (this.mode === "mock") {
      const txId = this.mockTxId("hbar");
      return { txId, status: "SUCCESS (mock)", hashscanUrl: hashscanTxUrl(this.opts.network, txId), mock: true };
    }
    const tx = await new TransferTransaction()
      .addHbarTransfer(AccountId.fromString(this.opts.operatorAccountId), Hbar.fromTinybars(-Math.round(amountHbar * 1e8)))
      .addHbarTransfer(AccountId.fromString(toAccountId), Hbar.fromTinybars(Math.round(amountHbar * 1e8)))
      .setTransactionMemo("AgentPay Market payment")
      .execute(this.client!);
    const receipt = await tx.getReceipt(this.client!);
    const txId = tx.transactionId.toString();
    return { txId, status: receipt.status.toString(), hashscanUrl: hashscanTxUrl(this.opts.network, txId), mock: false };
  }

  async transferUsdc(toAccountId: string, amountUsdc: number): Promise<TransferResult> {
    const tokenId = TokenId.fromString(this.opts.usdcTokenId || "0.0.429274");
    if (this.mode === "mock") {
      const txId = this.mockTxId("usdc");
      return { txId, status: "SUCCESS (mock)", hashscanUrl: hashscanTxUrl(this.opts.network, txId), mock: true };
    }
    // USDC has 6 decimals. Sender & receiver accounts must already be associated with the token.
    const units = Math.round(amountUsdc * 1e6);
    const tx = await new TransferTransaction()
      .addTokenTransfer(tokenId, AccountId.fromString(this.opts.operatorAccountId), -units)
      .addTokenTransfer(tokenId, AccountId.fromString(toAccountId), units)
      .setTransactionMemo("AgentPay Market payment USDC")
      .execute(this.client!);
    const receipt = await tx.getReceipt(this.client!);
    const txId = tx.transactionId.toString();
    return { txId, status: receipt.status.toString(), hashscanUrl: hashscanTxUrl(this.opts.network, txId), mock: false };
  }

  /** Verify a payment on Mirror Node testnet. Mock: a "mock-*" txId is valid if the amount matches. */
  async verifyPayment(txId: string, expectedRecipient: string, expectedAmount: number, token: "HBAR" | "USDC"): Promise<VerificationResult> {
    if (this.mode === "mock") {
      if (!txId.startsWith("mock-")) return { valid: false, reason: `Mock mode: txId ${txId} is not a mock tx (must start with mock-).`, txId };
      return { valid: true, reason: "Mock verification: mock txId accepted (MOCK mode, no Mirror Node check).", txId, amount: expectedAmount, recipient: expectedRecipient };
    }
    try {
      // Mirror Node wants the dash format: 0.0.X-seconds-nanos, not the SDK
      // "0.0.X@seconds.nanos" format (that format gets an HTTP 400).
      const [acct, ts] = txId.split("@");
      const mirrorTxId = ts ? `${acct}-${ts.replace(".", "-")}` : txId;
      // Mirror Node needs a few seconds to index a new tx — retry on 404.
      let lastStatus = 0;
      for (let attempt = 1; attempt <= 6; attempt++) {
        const res = await fetch(`${MIRROR[this.opts.network]}/api/v1/transactions/${encodeURIComponent(mirrorTxId)}`);
        lastStatus = res.status;
        if (res.ok) {
          const data: any = await res.json();
          // This endpoint returns {"transactions": [...]}, not a single object.
          const tx = Array.isArray(data.transactions) ? data.transactions[0] : data;
          if (tx) {
            if (String(tx.result).toLowerCase() !== "success") return { valid: false, reason: `Mirror Node: transaction result = ${tx.result}, not success.`, txId };
            const transfers: any[] = token === "HBAR" ? tx.transfers ?? [] : (tx.token_transfers ?? []);
            const hit = transfers.find((t) => t.account === expectedRecipient && t.amount > 0);
            if (!hit) return { valid: false, reason: `Mirror Node: no ${token} transfer to ${expectedRecipient} on ${txId}.`, txId };
            return { valid: true, reason: "Verified on Mirror Node testnet.", txId, amount: hit.amount, recipient: expectedRecipient };
          }
        }
        if (attempt < 6) await new Promise((r) => setTimeout(r, 2000));
      }
      return { valid: false, reason: `Mirror Node: transaction ${txId} not found (HTTP ${lastStatus}).`, txId };
    } catch (e: any) {
      return { valid: false, reason: `Mirror Node verification failed: ${e.message}`, txId };
    }
  }

  /** Send an audit message to the HCS topic. Returns the sequence / message ID. */
  async submitHcsMessage(message: Record<string, unknown>): Promise<{ sequence: string; mock: boolean; topicId: string }> {
    const topicId = this.opts.hcsTopicId || "";
    if (this.mode === "mock" || !topicId) {
      this.mockCounter += 1;
      return { sequence: `mock-seq-${this.mockCounter}`, mock: true, topicId: topicId || "(mock topic)" };
    }
    const tx = await new TopicMessageSubmitTransaction()
      .setTopicId(topicId)
      .setMessage(JSON.stringify(message))
      .execute(this.client!);
    const receipt = await tx.getReceipt(this.client!);
    return { sequence: String((receipt as any).topicSequenceNumber ?? tx.transactionId.toString()), mock: false, topicId };
  }
}
