# AgentPay Market

> **An autonomous marketplace where AI agents discover, negotiate, and pay each other for services.**

Vertical slice (2 Des 2026 — foundation): satu alur end-to-end yang jalan.
Buyer Agent minta *"analisis 50 review produk, ringkas dalam Bahasa Indonesia, budget maks $0.03"*
→ Discovery cari 2 Service Agent → minta quote → negosiasi → pilih di bawah budget
→ bayar di Hedera Testnet (x402) → Service Agent baru jalan SETELAH pembayaran
terverifikasi → hasil dikembalikan → bukti dicatat ke Hedera Consensus Service (HCS)
→ tampilkan tx ID + link HashScan.

## Stack

- **apps/web**: Next.js 15 + TypeScript + Tailwind CSS 4 (App Router)
- **apps/server**: Node.js / Express 5 + TypeScript (`tsx`, tanpa build step)
- **Hedera**: Hedera JavaScript SDK (`@hashgraph/sdk`), testnet HBAR/USDC, HCS, HashScan
- **x402**: pola HTTP 402 (implementasi sendiri di `x402/`, paket referensi `x402` terpasang)
- **AI**: Vercel AI SDK (`ai`) sebagai slot — Service Agent deterministik lokal dulu,
  tanpa kunci LLM berbayar wajib. Hedera Agent Kit: slot siap, belum dipasang
  (alasan di `docs/DEVIATIONS.md`).

## Setup

```bash
# 1. Install (sekali, dari root repo — npm workspaces)
npm install

# 2. Konfigurasi (opsional — tanpa .env, server jalan mode MOCK)
cp .env.example .env
# Isi BUYER_ACCOUNT_ID / BUYER_PRIVATE_KEY / SELLER_* / HCS_TOPIC_ID dari faucet.
# JANGAN commit .env (sudah di .gitignore).
```

### Setup Wallet Testnet (untuk mode LIVE)

1. Buka https://portal.hedera.com/ → buat akun testnet (ECDSA) → dapat
   Account ID + private key (DER hex) + saldo HBAR faucet.
2. Buat 3 akun terpisah: buyer, seller A, seller B. Isi ke `.env`.
3. (Opsional, untuk USDC) Associate token USDC testnet `0.0.429274` di akun
   buyer + seller (via HashScan / Hedera Portal), lalu set `PAYMENT_TOKEN=USDC`.
   Default `HBAR` — USDC butuh langkah ini; jalur kodenya sudah ada.
4. Buat HCS topic (via Hedera Portal / SDK) → isi `HCS_TOPIC_ID`.
5. Jalankan `npm run demo` — mode LIVE bila kredensial terisi, MOCK bila tidak.

## Perintah

```bash
npm install          # install semua workspace
npm run demo         # demo end-to-end (mock tanpa kredensial / live bila .env terisi)
npm run dev          # server (port 4000) + web (port 3000) bersamaan
npm run dev:server   # hanya server:  http://localhost:4000/api/health
npm run dev:web      # hanya web:     http://localhost:3000
npm run build        # build Next.js (apps/web)
```

## Demo 3 menit

1. `npm run demo` — lihat 8 langkah di terminal: discovery → quote →
   negotiation → payment → verification → execution → proof (HCS) → completed,
   lengkap dengan tx ID + link HashScan.
2. `npm run dev`, buka http://localhost:3000 — klik **Jalankan Buyer Agent**,
   saksikan **Live Payment Monitor** berubah tiap langkah (SSE).
3. Buka **Marketplace** (2 Service Agent + harga) dan **Activity**
   (riwayat job + bukti on-chain).
4. Coba x402 mentah: `curl -X POST http://localhost:4000/api/services/seller-a/execute`
   → HTTP 402 + detail pembayaran.

## Checklist 14 item (rencana)

| # | Item | Status di vertical slice ini |
|---|------|------------------------------|
| 1 | Repo + struktur sesuai rencana | ✅ Selesai |
| 2 | Next.js + TypeScript + Tailwind (apps/web) | ✅ Selesai |
| 3 | Express backend (apps/server) | ✅ Selesai |
| 4 | Marketplace Dashboard | ✅ Selesai (dashboard + /marketplace) |
| 5 | Agent Discovery (1 Buyer, ≥2 Service) | ✅ Selesai (Discovery Agent, 2 seller) |
| 6 | Price Negotiation | ✅ Selesai (1 ronde counter-offer, floor seller) |
| 7 | Autonomous Payment Hedera Testnet via x402 | ✅ Selesai — LIVE 2 Des 2026: 2 pembayaran HBAR nyata, tx 0.0.11625969@1796188717.378329425 + @1796188729.681428912, terverifikasi Mirror Node |
| 8 | Service Execution hanya setelah bayar terverifikasi | ✅ Selesai (verifikasi Mirror Node / mock sebelum eksekusi) |
| 9 | Transaction History / On-chain Activity + HashScan | ✅ Selesai (/activity + link HashScan) |
| 10 | Spending Limit (max/tx, max/sesi, allowlist, validasi pre-signing) | ✅ Selesai (guard deterministik) |
| 11 | HCS audit SERVICE_COMPLETED (format persis rencana) | ✅ Selesai — LIVE: seq 1 + 2 di topic 0.0.11696757 |
| 12 | Live Payment Monitor (WOW factor) | ✅ Selesai (SSE, 8 langkah live) |
| 13 | Wallet testnet + transaksi pertama + HCS topic | ✅ Selesai — 3 akun testnet @1000 HBAR (0.0.11623882, 0.0.11625969, 0.0.11626712), HCS topic 0.0.11696757, demo LIVE penuh 2 Des 2026 |
| 14 | Vercel AI SDK + Hedera Agent Kit terintegrasi | 🟡 Sebagian — Vercel AI SDK terpasang sebagai slot; Hedera Agent Kit slot siap tapi belum dipasang (lihat docs/DEVIATIONS.md) |

## Penyimpangan dari rencana

Dicatat eksplisit di `docs/DEVIATIONS.md` (bukan diganti diam-diam):
Hedera Agent Kit belum dipasang (rantai LangChain berat, tidak dibutuhkan slice ini);
paket referensi x402 DIHAPUS karena menarik wagmi → React 18 yang merusak Next 15
(alur x402 diimplementasikan sendiri dan teruji); React dipaksa 19.1.1 via overrides
dan Next dipakai 15.5.29 (patch CVE lini 15.5.x); token default HBAR (USDC butuh
token association manual); Tailwind v4 (bukan v3).

## Keamanan

- Spending guard deterministik sebelum signing: max/tx, max/sesi, allowlist
  penerima, validasi jumlah; di atas ambang butuh persetujuan manusia.
- Private key hanya di env server; tidak pernah masuk log / HCS / repo.
- HCS hanya berisi hash hasil, bukan prompt pribadi.

## Dokumen

- `docs/architecture.md` — arsitektur & keputusan desain
- `docs/payment-flow.md` — detail alur x402 + pembayaran + HCS
- `docs/DEVIATIONS.md` — penyimpangan dari rencana + alasan + alternatif
