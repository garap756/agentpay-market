# AgentPay Market

> **An autonomous marketplace where AI agents discover, negotiate, and pay each other for services.**

Vertical slice (2 Dec 2026 — foundation): one working end-to-end flow.
Buyer Agent requests *"analyze 50 product reviews, summarize in Bahasa Indonesia, max budget $0.03"*
→ Discovery finds 2 Service Agents → asks for quotes → negotiates → picks under budget
→ pays on Hedera Testnet (x402) → Service Agent only runs AFTER payment is
verified → result is returned → proof is recorded to Hedera Consensus Service (HCS)
→ tx ID + HashScan link displayed.

## Stack

- **apps/web**: Next.js 15 + TypeScript + Tailwind CSS 4 (App Router)
- **apps/server**: Node.js / Express 5 + TypeScript (`tsx`, no build step)
- **Hedera**: Hedera JavaScript SDK (`@hashgraph/sdk`), testnet HBAR/USDC, HCS, HashScan
- **x402**: HTTP 402 pattern (own implementation in `x402/`, reference `x402` package installed)
- **AI**: Vercel AI SDK (`ai`) as a slot — local deterministic Service Agents first,
  no paid LLM key required. Hedera Agent Kit: slot ready, not yet installed
  (reasons in `docs/DEVIATIONS.md`).

## Setup

```bash
# 1. Install (once, from repo root — npm workspaces)
npm install

# 2. Configure (optional — without .env, the server runs in MOCK mode)
cp .env.example .env
# Fill in BUYER_ACCOUNT_ID / BUYER_PRIVATE_KEY / SELLER_* / HCS_TOPIC_ID from the faucet.
# Do NOT commit .env (already in .gitignore).
```

### Testnet Wallet Setup (for LIVE mode)

1. Open https://portal.hedera.com/ → create a testnet account (ECDSA) → get
   Account ID + private key (DER hex) + faucet HBAR balance.
2. Create 3 separate accounts: buyer, seller A, seller B. Put them in `.env`.
3. (Optional, for USDC) Associate the USDC testnet token `0.0.429274` on the
   buyer + seller accounts (via HashScan / Hedera Portal), then set `PAYMENT_TOKEN=USDC`.
   Default is `HBAR` — USDC needs this step; the code path already exists.
4. Create an HCS topic (via Hedera Portal / SDK) → fill in `HCS_TOPIC_ID`.
5. Run `npm run demo` — LIVE mode when credentials are filled in, MOCK when not.

## Commands

```bash
npm install          # install all workspaces
npm run demo         # end-to-end demo (mock without credentials / live when .env is filled in)
npm run dev          # server (port 4000) + web (port 3000) together
npm run dev:server   # server only:  http://localhost:4000/api/health
npm run dev:web      # web only:     http://localhost:3000
npm run build        # build Next.js (apps/web)
```

## 3-minute demo

1. `npm run demo` — watch the 8 steps in the terminal: discovery → quote →
   negotiation → payment → verification → execution → proof (HCS) → completed,
   complete with tx ID + HashScan link.
2. `npm run dev`, open http://localhost:3000 — click **Run Buyer Agent**,
   watch the **Live Payment Monitor** change at each step (SSE).
3. Open **Marketplace** (2 Service Agents + prices) and **Activity**
   (job history + on-chain proof).
4. Try raw x402: `curl -X POST http://localhost:4000/api/services/seller-a/execute`
   → HTTP 402 + payment details.

## 14-item checklist (plan)

| # | Item | Status in this vertical slice |
|---|------|------------------------------|
| 1 | Repo + structure per plan | ✅ Done |
| 2 | Next.js + TypeScript + Tailwind (apps/web) | ✅ Done |
| 3 | Express backend (apps/server) | ✅ Done |
| 4 | Marketplace Dashboard | ✅ Done (dashboard + /marketplace) |
| 5 | Agent Discovery (1 Buyer, ≥2 Service) | ✅ Done (Discovery Agent, 2 sellers) |
| 6 | Price Negotiation | ✅ Done (1 round of counter-offers, seller floor) |
| 7 | Autonomous Payment Hedera Testnet via x402 | ✅ Done — LIVE 2 Dec 2026: 2 real HBAR payments, tx 0.0.11625969@1796188717.378329425 + @1796188729.681428912, verified via Mirror Node |
| 8 | Service Execution only after verified payment | ✅ Done (Mirror Node / mock verification before execution) |
| 9 | Transaction History / On-chain Activity + HashScan | ✅ Done (/activity + HashScan links) |
| 10 | Spending Limit (max/tx, max/session, allowlist, pre-signing validation) | ✅ Done (deterministic guard) |
| 11 | HCS audit SERVICE_COMPLETED (exact format per plan) | ✅ Done — LIVE: seq 1 + 2 on topic 0.0.11696757 |
| 12 | Live Payment Monitor (WOW factor) | ✅ Done (SSE, 8 live steps) |
| 13 | Testnet wallet + first transaction + HCS topic | ✅ Done — 3 testnet accounts @1000 HBAR (0.0.11623882, 0.0.11625969, 0.0.11626712), HCS topic 0.0.11696757, full LIVE demo 2 Dec 2026 |
| 14 | Vercel AI SDK + Hedera Agent Kit integrated | 🟡 Partial — Vercel AI SDK installed as a slot; Hedera Agent Kit slot ready but not yet installed (see docs/DEVIATIONS.md) |

## Deviations from the plan

Recorded explicitly in `docs/DEVIATIONS.md` (not swapped silently):
Hedera Agent Kit not yet installed (heavy LangChain dependency chain, not needed for this slice);
the x402 reference package REMOVED because it pulled in wagmi → React 18, which breaks Next 15
(the x402 flow is implemented in-house and tested); React forced to 19.1.1 via overrides
and Next used at 15.5.29 (patch for the 15.5.x line); default token HBAR (USDC needs
manual token association); Tailwind v4 (not v3).

## Security

- Deterministic spending guard before signing: max/tx, max/session, recipient
  allowlist, amount validation; above the threshold requires human approval.
- Private keys only in server env; never in logs / HCS / repo.
- HCS contains only result hashes, not private prompts.

## Documents

- `docs/architecture.md` — architecture & design decisions
- `docs/payment-flow.md` — x402 flow + payments + HCS details
- `docs/DEVIATIONS.md` — deviations from the plan + reasons + alternatives
