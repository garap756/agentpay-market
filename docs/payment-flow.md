# Payment Flow — x402 + Hedera Testnet

## 1. x402 (HTTP 402 Payment Required)

Layanan berbayar: `POST /api/services/:sellerId/execute`.

**Tanpa bukti bayar** — server menjawab HTTP 402:

```json
{
  "error": "Payment Required",
  "code": 402,
  "payment": {
    "recipient": "0.0.2001",
    "amountUsd": 0.02,
    "amountToken": 0.2,
    "token": "HBAR",
    "network": "testnet",
    "memo": "AgentPay review-analysis",
    "service": "review-analysis",
    "sellerAgent": "ResearchAgent-A"
  },
  "accepts": [{ "scheme": "x402", "network": "hedera:testnet", "token": "HBAR", "amount": "0.2", "recipient": "0.0.2001" }]
}
```

**Dengan bukti bayar** — client mengirim ulang dengan header `X-Payment: <txId Hedera>`.
Middleware `x402/server.ts` memverifikasi tx di Mirror Node testnet
(`GET /api/v1/transactions/{txId}`: result `success` + ada transfer ke penerima)
SEBELUM `next()` menjalankan service agent. Bukti tidak valid -> 402 lagi.

Client otomatis: `x402/client.ts` (`fetchWithX402Payment`) melakukan
POST -> 402 -> bayar via Hedera SDK -> retry dengan `X-Payment`.

## 2. Pembayaran (blockchain/payment.ts)

Urutan di dalam `payForService`:

1. **Spending guard** (`apps/server/src/guards.ts`) — deterministik, sebelum signing:
   jumlah > 0, <= max/tx ($0.03), total sesi <= max/sesi ($0.10),
   penerima ada di allowlist seller, dan di atas ambang persetujuan manusia
   ($0.03) butuh persetujuan manusia. Pelanggaran -> throw, tidak ada signing.
2. **Transfer** via Hedera JS SDK — HBAR (`TransferTransaction`, Hbar)
   atau USDC testnet (`0.0.429274`, 6 desimal, butuh token association).
3. **Receipt** berisi `txId` + link HashScan (`https://hashscan.io/testnet/transaction/{txId}`).

## 3. Verifikasi sebelum eksekusi

Buyer Agent memverifikasi tiap receipt di Mirror Node (atau mock bila mode MOCK).
Gagal verifikasi -> job dibatalkan, service agent TIDAK jalan.

## 4. Audit HCS (blockchain/audit.ts)

Setelah layanan selesai, Audit Agent mengirim SATU pesan JSON per pembayaran
ke HCS topic — format persis sesuai rencana:

```json
{
  "event": "SERVICE_COMPLETED",
  "buyerAgent": "BuyerAgent",
  "sellerAgent": "ResearchAgent-A",
  "service": "review-analysis",
  "amount": 0.015,
  "token": "HBAR",
  "paymentTxId": "0.0.1001@1700000000.000000000",
  "resultHash": "<sha256 hex dari hasil layanan>",
  "timestamp": "2026-12-02T01:00:00.000Z"
}
```

Tidak ada prompt pribadi / private key di pesan HCS — hanya hash hasil.
