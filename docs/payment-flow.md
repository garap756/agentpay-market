# Payment Flow — x402 + Hedera Testnet

## 1. x402 (HTTP 402 Payment Required)

Paid service: `POST /api/services/:sellerId/execute`.

**Without payment proof** — the server answers HTTP 402:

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

**With payment proof** — the client resends with header `X-Payment: <Hedera txId>`.
The `x402/server.ts` middleware verifies the tx on the testnet Mirror Node
(`GET /api/v1/transactions/{txId}`: result `success` + a transfer to the recipient)
BEFORE `next()` runs the service agent. Invalid proof -> 402 again.

Automatic client: `x402/client.ts` (`fetchWithX402Payment`) does
POST -> 402 -> pay via Hedera SDK -> retry with `X-Payment`.

## 2. Payment (blockchain/payment.ts)

Order inside `payForService`:

1. **Spending guard** (`apps/server/src/guards.ts`) — deterministic, before signing:
   amount > 0, <= max/tx ($0.03), session total <= max/session ($0.10),
   recipient on the seller allowlist, and above the human-approval threshold
   ($0.03) human approval is required. Violation -> throw, no signing.
2. **Transfer** via Hedera JS SDK — HBAR (`TransferTransaction`, Hbar)
   or USDC testnet (`0.0.429274`, 6 decimals, needs token association).
3. **Receipt** contains `txId` + HashScan link (`https://hashscan.io/testnet/transaction/{txId}`).

## 3. Verification before execution

The Buyer Agent verifies each receipt on the Mirror Node (or mock in MOCK mode).
Failed verification -> job cancelled, service agent does NOT run.

## 4. HCS audit (blockchain/audit.ts)

After the service completes, the Audit Agent sends ONE JSON message per payment
to the HCS topic — format exactly per plan:

```json
{
  "event": "SERVICE_COMPLETED",
  "buyerAgent": "BuyerAgent",
  "sellerAgent": "ResearchAgent-A",
  "service": "review-analysis",
  "amount": 0.015,
  "token": "HBAR",
  "paymentTxId": "0.0.1001@1700000000.000000000",
  "resultHash": "<sha256 hex of the service result>",
  "timestamp": "2026-12-02T01:00:00.000Z"
}
```

No private prompts / private keys in HCS messages — only the result hash.
