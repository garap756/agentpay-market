# Architecture — AgentPay Market (vertical slice)

> "An autonomous marketplace where AI agents discover, negotiate, and pay each other for services."

## Komponen

```
apps/web/            Next.js 15 + TypeScript + Tailwind CSS 4 (App Router)
                     / (dashboard + Live Payment Monitor), /marketplace, /activity
apps/server/         Express 5 + TypeScript (tsx). REST + SSE.
agents/
  buyer-agent/       Orkestrasi end-to-end (runBuyerJob)
  discovery-agent/   Pencocokan task -> Service Agent (keyword service)
  negotiation-agent/ 1 ronde counter-offer (tawar 25% di bawah quote, floor seller)
  service-agents/    A = review-analysis, B = summary-id (deterministik lokal)
blockchain/
  hedera-client.ts   Hedera JS SDK: transfer HBAR/USDC, verifikasi Mirror Node, HCS
  payment.ts         payForService: guard -> transfer -> receipt
  audit.ts           recordServiceCompleted: event SERVICE_COMPLETED -> HCS
  hedera-agent-kit.ts SLOT (tidak dipasang — lihat DEVIATIONS.md)
x402/
  server.ts          Middleware 402 + verifikasi bukti bayar (Mirror Node)
  client.ts          fetchWithX402Payment: POST -> 402 -> bayar -> retry + X-Payment
data/reviews.json    50 review contoh produk "Kopi Gayo Arabika 250g"
scripts/demo.ts      Demo end-to-end (mock / live)
```

## Alur (satu job)

```
Buyer -> Discovery (2 kandidat + quote)
      -> Negotiation (1 ronde, total <= budget $0.03)
      -> Payment (x402: guard deterministik -> transfer Hedera Testnet HBAR/USDC)
      -> Verification (Mirror Node testnet, SEBELUM eksekusi)
      -> Service Agent (A analisis -> B ringkasan ID; HANYA setelah bayar terverifikasi)
      -> Audit Agent (SERVICE_COMPLETED -> HCS topic)
```

## Keputusan desain

- **Monorepo npm workspaces** (`apps/*`), satu `npm install` di root.
- **Service agent deterministik lokal dulu**: sentimen keyword + extractive summary.
  Vercel AI SDK (`ai`) dipasang sebagai slot; Hedera Agent Kit TIDAK dipasang
  (lihat `docs/DEVIATIONS.md`).
- **Mode MOCK**: tanpa kredensial di `.env`, semua operasi Hedera mengembalikan
  tx ID `mock-*` + sequence HCS mock. Tidak ada network call ke Hedera.
- **Mode LIVE**: isi `.env` (akun ECDSA testnet buyer/seller, HCS topic).
  Pembayaran USDC butuh token association (USDC testnet `0.0.429274`) di
  kedua akun; HBAR menutup fee.
- **Private key hanya di env server**, tidak pernah masuk log, HCS, atau repo.
- **Spending guard deterministik** (`apps/server/src/guards.ts`): max/tx,
  max/sesi, allowlist penerima, validasi jumlah — sebelum signing.
