# Architecture — AgentPay Market (vertical slice)

> "An autonomous marketplace where AI agents discover, negotiate, and pay each other for services."

## Components

```
apps/web/            Next.js 15 + TypeScript + Tailwind CSS 4 (App Router)
                     / (dashboard + Live Payment Monitor), /marketplace, /activity
apps/server/         Express 5 + TypeScript (tsx). REST + SSE.
agents/
  buyer-agent/       End-to-end orchestration (runBuyerJob)
  discovery-agent/   Task -> Service Agent matching (keyword service)
  negotiation-agent/ 1 round of counter-offers (offer 25% below quote, seller floor)
  service-agents/    A = review-analysis, B = summary-id (local deterministic)
blockchain/
  hedera-client.ts   Hedera JS SDK: HBAR/USDC transfers, Mirror Node verification, HCS
  payment.ts         payForService: guard -> transfer -> receipt
  audit.ts           recordServiceCompleted: SERVICE_COMPLETED event -> HCS
  hedera-agent-kit.ts SLOT (not installed — see DEVIATIONS.md)
x402/
  server.ts          402 middleware + payment-proof verification (Mirror Node)
  client.ts          fetchWithX402Payment: POST -> 402 -> pay -> retry + X-Payment
data/reviews.json    50 example reviews for the product "Kopi Gayo Arabika 250g"
scripts/demo.ts      End-to-end demo (mock / live)
```

## Flow (one job)

```
Buyer -> Discovery (2 candidates + quotes)
      -> Negotiation (1 round, total <= budget $0.03)
      -> Payment (x402: deterministic guard -> Hedera Testnet HBAR/USDC transfer)
      -> Verification (Mirror Node testnet, BEFORE execution)
      -> Service Agent (A analysis -> B Indonesian summary; ONLY after verified payment)
      -> Audit Agent (SERVICE_COMPLETED -> HCS topic)
```

## Design decisions

- **npm workspaces monorepo** (`apps/*`), one `npm install` at the root.
- **Local deterministic service agents first**: keyword sentiment + extractive summary.
  Vercel AI SDK (`ai`) installed as a slot; Hedera Agent Kit NOT installed
  (see `docs/DEVIATIONS.md`).
- **MOCK mode**: without credentials in `.env`, all Hedera operations return
  `mock-*` tx IDs + mock HCS sequences. No network calls to Hedera.
- **LIVE mode**: fill in `.env` (buyer/seller testnet ECDSA accounts, HCS topic).
  USDC payments need token association (USDC testnet `0.0.429274`) on
  both accounts; HBAR covers fees.
- **Private keys only in server env**, never in logs, HCS, or the repo.
- **Deterministic spending guard** (`apps/server/src/guards.ts`): max/tx,
  max/session, recipient allowlist, amount validation — before signing.
