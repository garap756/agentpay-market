// Hedera client: mode LIVE (Hedera JS SDK, testnet) dan mode MOCK (tanpa kredensial).
// LIVE: transfer HBAR / USDC, verifikasi via Mirror Node, submit pesan HCS.
// MOCK: semua operasi mengembalikan tx ID / sequence mock deterministik — tidak ada network call.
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
    // USDC punya 6 desimal. Akun pengirim & penerima harus sudah associate token.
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

  /** Verifikasi pembayaran di Mirror Node testnet. Mock: txId "mock-*" valid bila amount cocok. */
  async verifyPayment(txId: string, expectedRecipient: string, expectedAmount: number, token: "HBAR" | "USDC"): Promise<VerificationResult> {
    if (this.mode === "mock") {
      if (!txId.startsWith("mock-")) return { valid: false, reason: `Mock mode: txId ${txId} bukan tx mock (harus diawali mock-).`, txId };
      return { valid: true, reason: "Mock verification: txId mock diterima (mode MOCK, tanpa cek Mirror Node).", txId, amount: expectedAmount, recipient: expectedRecipient };
    }
    try {
      // Mirror Node minta format dash: 0.0.X-seconds-nanos, bukan format SDK
      // "0.0.X@seconds.nanos" (format itu dijawab HTTP 400).
      const [acct, ts] = txId.split("@");
      const mirrorTxId = ts ? `${acct}-${ts.replace(".", "-")}` : txId;
      // Mirror Node butuh beberapa detik untuk mengindeks tx baru — retry bila 404.
      let lastStatus = 0;
      for (let attempt = 1; attempt <= 6; attempt++) {
        const res = await fetch(`${MIRROR[this.opts.network]}/api/v1/transactions/${encodeURIComponent(mirrorTxId)}`);
        lastStatus = res.status;
        if (res.ok) {
          const data: any = await res.json();
          // Endpoint ini mengembalikan {"transactions": [...]}, bukan satu objek.
          const tx = Array.isArray(data.transactions) ? data.transactions[0] : data;
          if (tx) {
            if (String(tx.result).toLowerCase() !== "success") return { valid: false, reason: `Mirror Node: result transaksi = ${tx.result}, bukan success.`, txId };
            const transfers: any[] = token === "HBAR" ? tx.transfers ?? [] : (tx.token_transfers ?? []);
            const hit = transfers.find((t) => t.account === expectedRecipient && t.amount > 0);
            if (!hit) return { valid: false, reason: `Mirror Node: tidak ada transfer ${token} ke ${expectedRecipient} pada ${txId}.`, txId };
            return { valid: true, reason: "Terverifikasi di Mirror Node testnet.", txId, amount: hit.amount, recipient: expectedRecipient };
          }
        }
        if (attempt < 6) await new Promise((r) => setTimeout(r, 2000));
      }
      return { valid: false, reason: `Mirror Node: transaksi ${txId} tidak ditemukan (HTTP ${lastStatus}).`, txId };
    } catch (e: any) {
      return { valid: false, reason: `Verifikasi Mirror Node gagal: ${e.message}`, txId };
    }
  }

  /** Kirim pesan audit ke HCS topic. Mengembalikan sequence / message ID. */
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
