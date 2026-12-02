# RUN EVIDENCE — AgentPay Market (E2E live attempt)

Date: 2 Dec 2026, ~09:08–09:20 WIB
Repo: `~/workspace/agentpay-market`, base commit `7bd151b` (working tree clean at start)
Resulting mode: **MOCK fully verified. LIVE FAILED at the funding step — not a single live transaction.**

## 1. Independent scaffold verification (MOCK) — SUCCESS

### `npm run demo` (mock, no credentials) — exit 0
- Mode: MOCK (reason: buyer credentials not filled in)
- Task: analyze 50 reviews, summarize in Bahasa Indonesia, budget $0.03
- All 8 steps ran: Discovery (2 Service Agents) → Quote (A $0.0200, B $0.0150)
  → Negotiation 1 round (total $0.0263) → Payment (mock-hbar-252b1fd48c6a $0.0150,
  mock-hbar-2063668f55f4 $0.0113) → Verification VALID (mock) → Execution
  (50 reviews, 50% positive, rating 3.7/5) → HCS audit (mock-seq-3, mock-seq-4)
  → Completed, total paid $0.0263 out of a $0.03 budget.
- Mock HashScan links do NOT resolve (as expected for mock).

### Server + raw x402 — SUCCESS
- `GET /api/health` → `{"ok":true,"service":"agentpay-server","network":"testnet","mode":"mock","paymentToken":"HBAR","usdcTokenId":"0.0.456858","hcsTopicConfigured":false,"limits":{"maxPerTxUsd":0.03,"maxSessionUsd":0.1}}`
- `POST /api/services/seller-a/execute` (without payment header) → **HTTP 402**
  with payment details: 0.2 HBAR ($0.0200) to 0.0.2001, memo `AgentPay review-analysis`.

### Verification finding: USDC_TOKEN_ID in `.env.example` WRONG
- `.env.example` + `README.md` wrote USDC testnet `0.0.456858`.
- Testnet Mirror Node: `GET /api/v1/tokens/0.0.456858` → `{"_status":{"messages":[{"message":"Not found"}]}}`.
- The correct USDC testnet token: **`0.0.429274`** — `GET /api/v1/tokens/0.0.429274` →
  symbol `USDC`, name `USD Coin`, decimals 6, total_supply 10000000005000000.
- Fixed in this commit: `.env.example` + `README.md` + `docs/architecture.md` +
  `docs/payment-flow.md` + default in `apps/server/src/config.ts` +
  `blockchain/hedera-client.ts` (0.0.456858 → 0.0.429274).
  The live USDC path remains untested (needs accounts + token association).

### Other scaffold notes (confirmed)
- SDK installed `@hashgraph/sdk` 2.69.0 (old name; now `@hiero-ledger/sdk` — still works,
  not a blocker).
- Testnet Mirror Node reachable: `https://testnet.mirrornode.hedera.com` responds.

## 2. Testnet funding (programmatic) — FAILED, stopped here

Three local ECDSA keypairs were successfully generated via `@hashgraph/sdk`
(`PrivateKey.generateECDSA()`) for buyer, seller A, seller B. Buyer EVM address
`0xcca3ac9c18e64a44a2d97407d31610b828a9ce9f` (and two sellers).
Private keys were NOT stored anywhere (no credentials in the repo or in
any credentials file — no funds were obtained, so there was nothing to store;
keypairs must be regenerated when funding succeeds).

### Paths tried
1. **Portal Faucet API** — `POST https://portal.hedera.com/api/disbursement/cli`
   (official docs: docs.hedera.com/learn/getting-started/faucet-api, updated 11 Nov 2026).
   - Docs requirement: a Hedera Portal account + Personal Access Token (PAT) as
     `Authorization: Bearer`. A PAT can only be created from the Portal UI (needs browser signup/login).
   - Curl result without auth: Cloudflare **"Just a moment..."** page (bot challenge),
     not JSON 401/403. The endpoint is blocked by Cloudflare for curl from the VM.
   - No PAT available; signing up on Garap's behalf was FORBIDDEN by this task.
2. **Anonymous web faucet** — `https://portal.hedera.com/faucet` (100 HBAR, no login).
   - Curl result: **HTTP 403**, body a Cloudflare challenge page (2255 bytes).
     The form needs a browser + possibly captcha/Turnstile. No live browser in this agent.
3. **Old faucet** — `https://faucet.hedera.com/` → curl **HTTP 000** (unreachable).
4. No other anonymous faucet endpoint found via web search
   (official docs only list Portal + web faucet + HashPack).

### Funding conclusion
No programmatic path from this VM can provide testnet HBAR without
(1) a Portal account + PAT, or (2) browser interaction on the web faucet.
**No testnet accounts, no balance, no HCS topic, no live tx.
No tx ID was created or fabricated.**

## 3. Live end-to-end — NOT RUN
Blocked by §2. The live demo (`npm run demo` LIVE mode), HCS topic creation,
USDC association, and real HBAR/USDC payments all await funding.

## 4. README 14-item checklist — NO STATUS CHANGES
Items 7, 11, 13 remain at their original status (code + mock done; live not yet).
No item changed because no live run happened. The only
repo changes in this commit: the USDC_TOKEN_ID correction (see §1) + this evidence file.

## 5. Next steps (need live browser / Garap)
1. Garap (or parent via live browser) signs up/logs in at https://portal.hedera.com,
   creates 3 testnet accounts (buyer, seller A, seller B) OR uses the anonymous web faucet
   with 3 EVM addresses → gets Account ID 0.0.x + DER private key + HBAR balance.
   - Alternative without signup: anonymous web faucet 100 HBAR/account (enough for the demo:
     total payment ~0.26 HBAR + fees).
   - Programmatic alternative afterwards: create a PAT in the Portal → Faucet API
     `POST /api/disbursement/cli` can be used from the VM for top-ups (100 HBAR/day).
2. Fill in credentials ONLY in `~/workspace/agentpay-market-credentials.env` (chmod 600,
   outside the repo) then copy to `~/workspace/agentpay-market/.env` (gitignored) —
   verify `git status` is clean of secrets before any commit.
3. Create an HCS topic via SDK/Portal → fill in `HCS_TOPIC_ID`; run `npm run demo`
   in LIVE mode; save tx IDs + HashScan links in this file (replacing §3).
4. (Optional, USDC) Associate token `0.0.429274` on buyer + seller, fund via
   https://faucet.circle.com (needs a web form), set `PAYMENT_TOKEN=USDC`.
5. Don't forget: the ECDSA keypairs generated in this run were NOT saved —
   use fresh keypairs from the Portal/faucet, not the ones here.

## 6. LIVE Demo — SUCCESS (2 Dec 2026 ~12:21 WIB)

### Accounts (all ECDSA Testnet, @1000 HBAR, verified via Mirror Node)
- Garap (original buyer): 0.0.11623882, EVM 0xf2e5c02d1e6cacb756cad425d893b800ab5c0a3a
- Seller A: 0.0.11625969, EVM 0xa1206fba51d16a158cc345b7e6d66e09e87c5801
- Seller B: 0.0.11626712, EVM 0xf1068deb6af660afd6a3d725e3edb41777cc9ae7
- HCS topic: 0.0.11696757 ("AgentPay Market audit trail", created via SDK, tx 0.0.11625969@1796188480.794738188)

### Role adjustment (recorded explicitly, not silently)
Garap's buyer account private key (0.0.11623882) was never shared with the assistant,
and only the operator key was used for signing (transfers + HCS). So the roles in
`.env` were shifted: operator/payer = 0.0.11625969, payee seller A = 0.0.11626712,
payee seller B = 0.0.11623882. The demo narrative is unchanged (buyer pays 2 service
agents); if Garap wants his account to be the payer, just fill in BUYER_PRIVATE_KEY.
Credentials are stored ONLY in `~/workspace/agentpay-market-credentials.env`
(mode 600, outside the repo) + the repo `.env` (gitignored, mode 600).

### Road to live: 3 failed runs first, all fixed in code
1. Run 1: payment sent, verification HTTP 400 — Mirror Node rejected the SDK tx format
   `0.0.X@seconds.nanos`. Fix: convert to dash format
   `0.0.X-seconds-nanos` before fetching.
2. Run 2: `data.result` undefined — the endpoint returns
   `{"transactions": [...]}`. Fix: take `transactions[0]`.
3. Run 3: `result = SUCCESS, not success` — case-sensitive comparison.
   Fix: compare lowercase.
4. Run 4: 2nd payment HTTP 404 — Mirror Node had not yet indexed the new tx.
   Fix: retry verification up to 6x @2 seconds.
Each failed run still paid real HBAR (~0.263 HBAR/run + fees); total spent
from the payer until the demo succeeded: ~1.54 HBAR (balance 1000 → 998.46).

### Final run — `npm run demo`, LIVE mode (testnet), exit 0
- Discovery 2 Service Agents → quotes A $0.0200 / B $0.0150 → negotiated total $0.0263
  (budget $0.03) → guard passed → executed 50 reviews → Completed.
- Payment 1: 0.15 HBAR to 0.0.11626712 —
  tx `0.0.11625969@1796188717.378329425` — SUCCESS, verified via Mirror Node.
  HashScan: https://hashscan.io/testnet/transaction/0.0.11625969@1796188717.378329425
- Payment 2: 0.113 HBAR to 0.0.11623882 —
  tx `0.0.11625969@1796188729.681428912` — SUCCESS, verified via Mirror Node.
  HashScan: https://hashscan.io/testnet/transaction/0.0.11625969@1796188729.681428912
- HCS audit topic 0.0.11696757: seq 1 (review-analysis, $0.015) + seq 2
  (summary-id, $0.0113), SERVICE_COMPLETED format exactly per plan.
- Final balances (Mirror Node): payer 998.46 HBAR; 0.0.11626712 1000.75 HBAR;
  0.0.11623882 1000.565 HBAR.
- All evidence above was independently re-checked via Mirror Node (not from demo logs
  alone): both tx SUCCESS with matching transfers, both HCS messages
  readable from the topic, balances matching the transfers.

### Remaining steps toward ETHGlobal submission
README 14-item checklist: 7, 11, 13 now live-done; remaining item 14
(Hedera Agent Kit — slot, not yet installed) + submission steps: public repo +
push, final README, 2–4 minute demo video, submit before 7 Dec 00.00 WIB.
