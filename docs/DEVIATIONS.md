# DEVIATIONS — deviations from the plan, recorded explicitly

All deviations below are intentional, recorded here + in the README,
not swapped silently. The vertical slice still runs fully in MOCK mode
and is ready for LIVE when testnet credentials are filled in.

## 1. Hedera Agent Kit NOT installed as a dependency
- Plan: Hedera Agent Kit as part of the stack.
- Reality: the `hedera-agent-kit` package pulls in a heavy LangChain dependency
  chain; not needed for the vertical slice because payments + HCS are already
  implemented directly on top of the Hedera JS SDK (`blockchain/hedera-client.ts`).
- Slot: `blockchain/hedera-agent-kit.ts` — optional dynamic import; if the package
  is installed later (`npm i hedera-agent-kit` in `apps/server`), the functions there
  automatically use it. The direct SDK path remains the default.
- Alternative: Hedera JS SDK (`@hashgraph/sdk`) — already installed and in use.

## 2. x402 reference package REMOVED from dependencies (not just unused)
- Plan: x402 (protocol).
- Reality: the `x402@0.6.5` package was installed at first, but it pulls in `wagmi` →
  React 18.3.1 which gets hoisted at the monorepo root and breaks Next 15
  (which needs React 19). The 402 flow + Mirror Node verification are already
  implemented in-house in `x402/server.ts` and `x402/client.ts`
  (recipient/amount/token/memo + verification before execution), so the
  reference package was removed from `apps/server/package.json` (reinstall trimmed
  579 packages). No runtime import of the `x402` package exists on any path.
- Alternative: own implementation of the x402 pattern on top of the Hedera JS SDK —
  working and tested (raw HTTP 402 verified during server testing).

## 2b. React 18 hoist + Next CVE
- The first `npm install` placed React 18.3.1 at the root (allowed by the
  `next` range, but Next 15 needs React 19). Fix: React/React-DOM `overrides`
  19.1.1 in the root `package.json`.
- Note: `npm ls react` still reports `react@18.3.1` at the root as
  invalid (cosmetic — no runtime path loads it; the web app resolves
  React 19.1.1 from `apps/web/node_modules`, verified via
  `require.resolve('react')`).
- CORRECTION to the note above: it turned out NOT to be cosmetic — `next build` FAILED
  with "Incompatible React versions: react 18.3.1 vs react-dom 19.1.1"
  (Next resolves the root React at build time). Root cause: `overrides` in the root
  `package.json` is IGNORED by npm 10.9.4 (not written to `package-lock.json`
  even after `npm install --package-lock-only`). Final fix:
  React + React-DOM 19.1.1 made direct `dependencies` in the root
  `package.json` (forcing the hoisted version to 19.1.1) — after that
  `next build` SUCCEEDED (Next 15.5.29, 3 routes). `overrides` is kept
  in `package.json` as intent, but the enforcer is the root dependencies.
- Next 15.5.6/15.5.7 triggered CVE warnings (2025-66478 / 2025-12-11);
  Next 15.5.29 is used (latest patch of the 15.5.x line at build time).

## 3. Vercel AI SDK installed as a slot, NOT used for service execution
- Plan: Vercel AI SDK (slot/integration).
- Reality: the `ai` package is installed in `apps/server`, but Service Agents A & B
  are local deterministic (no paid LLM key) per the FREE constraint.
  The `summarizeIndonesian(analysis) -> string` interface in `agent-b.ts`
  is designed so it can be swapped for a model call later without changing the flow.

## 4. Tailwind CSS v4 (not v3)
- Plan: Tailwind CSS (no version).
- Reality: Tailwind v4 is used via `@tailwindcss/postcss` + `@import "tailwindcss"`.
  No `tailwind.config.js` needed; the classes used are the same.

## 5. Default payment token HBAR, USDC as an option
- Plan: start with USDC Testnet via x402.
- Reality: `PAYMENT_TOKEN` defaults to `HBAR` in `.env.example` because USDC
  payments need extra manual steps (token association on buyer + seller +
  testnet USDC balance). The USDC path is fully implemented
  (`transferUsdc`, 6 decimals) — switch to `PAYMENT_TOKEN=USDC` once the accounts
  are associated + hold testnet USDC. HBAR also covers transaction fees.

## 6. Structure: `agents/` and `blockchain/`/`x402/` at repo root
- Exactly per plan. The server imports those modules via relative paths
  (`../../agents/...`) and runs with `tsx` (no TS build step
  for the server). The web app (Next.js) only calls the server via HTTP `/api`.
