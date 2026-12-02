# RUN EVIDENCE — AgentPay Market (E2E live attempt)

Tanggal: 2 Des 2026, ~09:08–09:20 WIB
Repo: `~/workspace/agentpay-market`, commit dasar `7bd151b` (working tree bersih saat mulai)
Mode hasil: **MOCK terverifikasi penuh. LIVE GAGAL di langkah pendanaan (funding) — tidak ada satu pun transaksi live.**

## 1. Verifikasi independen scaffold (MOCK) — BERHASIL

### `npm run demo` (mock, tanpa kredensial) — exit 0
- Mode: MOCK (alasan: kredensial buyer tidak terisi)
- Task: analisis 50 review, ringkas Bahasa Indonesia, budget $0.03
- 8 langkah jalan semua: Discovery (2 Service Agent) → Quote (A $0.0200, B $0.0150)
  → Negosiasi 1 ronde (total $0.0263) → Payment (mock-hbar-252b1fd48c6a $0.0150,
  mock-hbar-2063668f55f4 $0.0113) → Verification VALID (mock) → Execution
  (50 review, 50% positif, rating 3.7/5) → HCS audit (mock-seq-3, mock-seq-4)
  → Completed, total dibayar $0.0263 dari budget $0.03.
- Link HashScan mock TIDAK resolve (sesuai ekspektasi mock).

### Server + x402 mentah — BERHASIL
- `GET /api/health` → `{"ok":true,"service":"agentpay-server","network":"testnet","mode":"mock","paymentToken":"HBAR","usdcTokenId":"0.0.456858","hcsTopicConfigured":false,"limits":{"maxPerTxUsd":0.03,"maxSessionUsd":0.1}}`
- `POST /api/services/seller-a/execute` (tanpa header pembayaran) → **HTTP 402**
  dengan detail pembayaran: 0.2 HBAR ($0.0200) ke 0.0.2001, memo `AgentPay review-analysis`.

### Temuan verifikasi: USDC_TOKEN_ID di `.env.example` SALAH
- `.env.example` + `README.md` menulis USDC testnet `0.0.456858`.
- Mirror Node testnet: `GET /api/v1/tokens/0.0.456858` → `{"_status":{"messages":[{"message":"Not found"}]}}`.
- Token USDC testnet yang benar: **`0.0.429274`** — `GET /api/v1/tokens/0.0.429274` →
  symbol `USDC`, nama `USD Coin`, decimals 6, total_supply 10000000005000000.
- Diperbaiki di commit ini: `.env.example` + `README.md` + `docs/architecture.md` +
  `docs/payment-flow.md` + default di `apps/server/src/config.ts` +
  `blockchain/hedera-client.ts` (0.0.456858 → 0.0.429274).
  Jalur USDC live tetap belum teruji (butuh akun + asosiasi token).

### Catatan scaffold lain (terkonfirmasi)
- SDK terpasang `@hashgraph/sdk` 2.69.0 (nama lama; kini `@hiero-ledger/sdk` — masih jalan,
  bukan blocker).
- Mirror Node testnet reachable: `https://testnet.mirrornode.hedera.com` merespons.

## 2. Pendanaan testnet (programmatik) — GAGAL, berhenti di sini

Tiga keypair ECDSA lokal berhasil di-generate via `@hashgraph/sdk`
(`PrivateKey.generateECDSA()`) untuk buyer, seller A, seller B. EVM address
buyer `0xcca3ac9c18e64a44a2d97407d31610b828a9ce9f` (dan dua seller).
Private key TIDAK disimpan di mana pun (tidak ada kredensial di repo maupun di
file credentials — tidak ada dana yang didapat, jadi tidak ada yang perlu disimpan;
keypair harus di-generate ulang saat pendanaan berhasil).

### Jalur yang dicoba
1. **Faucet API Portal** — `POST https://portal.hedera.com/api/disbursement/cli`
   (dokumen resmi: docs.hedera.com/learn/getting-started/faucet-api, update 11 Nov 2026).
   - Syarat dokumen: akun Hedera Portal + Personal Access Token (PAT) sebagai
     `Authorization: Bearer`. PAT hanya bisa dibuat dari UI Portal (butuh signup/login browser).
   - Hasil curl tanpa auth: halaman Cloudflare **"Just a moment..."** (bot challenge),
     bukan JSON 401/403. Endpoint terhalang Cloudflare untuk curl dari VM.
   - Tidak ada PAT yang tersedia; signup atas nama Garap DILARANG oleh tugas ini.
2. **Web faucet anonim** — `https://portal.hedera.com/faucet` (100 HBAR, tanpa login).
   - Hasil curl: **HTTP 403**, body halaman Cloudflare challenge (2255 byte).
     Form butuh browser + kemungkinan captcha/Turnstile. Tidak ada live browser di agen ini.
3. **Faucet lama** — `https://faucet.hedera.com/` → curl **HTTP 000** (tidak terjangkau).
4. Tidak ada endpoint faucet anonim lain yang ditemukan via pencarian web
   (docs resmi hanya mencantumkan Portal + web faucet + HashPack).

### Kesimpulan pendanaan
Tidak ada jalur programmatik dari VM ini yang bisa memberi HBAR testnet tanpa
(1) akun Portal + PAT, atau (2) interaksi browser di web faucet.
**Tidak ada akun testnet, tidak ada saldo, tidak ada HCS topic, tidak ada tx live.
Tidak ada tx ID yang dibuat atau dikarang.**

## 3. Live end-to-end — TIDAK DIJALANKAN
Blokir oleh §2. Demo live (`npm run demo` mode LIVE), pembuatan HCS topic,
asosiasi USDC, dan pembayaran HBAR/USDC nyata semuanya menunggu pendanaan.

## 4. Checklist 14 item README — TIDAK ADA PERUBAHAN STATUS
Item 7, 11, 13 tetap pada status semula (kode + mock selesai; live belum).
Tidak ada item yang berubah karena run live tidak terjadi. Satu-satunya
perubahan repo di commit ini: koreksi USDC_TOKEN_ID (lihat §1) + file bukti ini.

## 5. Langkah berikutnya (butuh live browser / Garap)
1. Garap (atau parent via live browser) signup/login di https://portal.hedera.com,
   buat 3 akun testnet (buyer, seller A, seller B) ATAU pakai web faucet anonim
   dengan 3 alamat EVM → dapat Account ID 0.0.x + private key DER + saldo HBAR.
   - Alternatif tanpa signup: web faucet anonim 100 HBAR/akun (cukup untuk demo:
     total bayar ~0.26 HBAR + fee).
   - Alternatif programmatik setelahnya: buat PAT di Portal → Faucet API
     `POST /api/disbursement/cli` bisa dipakai dari VM untuk top-up (100 HBAR/hari).
2. Isi kredensial HANYA di `~/workspace/agentpay-market-credentials.env` (chmod 600,
   di luar repo) lalu salin ke `~/workspace/agentpay-market/.env` (gitignored) —
   verifikasi `git status` bersih dari secret sebelum commit apa pun.
3. Buat HCS topic via SDK/Portal → isi `HCS_TOPIC_ID`; jalankan `npm run demo`
   mode LIVE; simpan tx ID + link HashScan di file ini (ganti bagian §3).
4. (Opsional, USDC) Asosiasi token `0.0.429274` di buyer + seller, isi saldo via
   https://faucet.circle.com (butuh form web), set `PAYMENT_TOKEN=USDC`.
5. Jangan lupa: keypair ECDSA yang di-generate di run ini TIDAK tersimpan —
   pakai keypair baru dari Portal/faucet, bukan yang di sini.

## 6. Demo LIVE — BERHASIL (2 Des 2026 ~12:21 WIB)

### Akun (semua ECDSA Testnet, @1000 HBAR, terverifikasi via Mirror Node)
- Garap (buyer asli): 0.0.11623882, EVM 0xf2e5c02d1e6cacb756cad425d893b800ab5c0a3a
- Seller A: 0.0.11625969, EVM 0xa1206fba51d16a158cc345b7e6d66e09e87c5801
- Seller B: 0.0.11626712, EVM 0xf1068deb6af660afd6a3d725e3edb41777cc9ae7
- HCS topic: 0.0.11696757 ("AgentPay Market audit trail", dibuat via SDK, tx 0.0.11625969@1796188480.794738188)

### Penyesuaian peran (dicatat eksplisit, bukan diam-diam)
Private key akun buyer Garap (0.0.11623882) tidak pernah dibagikan ke asisten,
dan hanya kunci operator yang dipakai signing (transfer + HCS). Jadi peran di
`.env` digeser: operator/payer = 0.0.11625969, payee seller A = 0.0.11626712,
payee seller B = 0.0.11623882. Narasi demo tidak berubah (buyer bayar 2 service
agent); bila Garap mau akunnya jadi payer, tinggal isi BUYER_PRIVATE_KEY-nya.
Kredensial tersimpan HANYA di `~/workspace/agentpay-market-credentials.env`
(mode 600, di luar repo) + `.env` repo (gitignored, mode 600).

### Jalan menuju live: 3 run gagal dulu, semua diperbaiki di kode
1. Run 1: pembayaran terkirim, verifikasi HTTP 400 — Mirror Node menolak format
   tx SDK `0.0.X@seconds.nanos`. Perbaikan: konversi ke format dash
   `0.0.X-seconds-nanos` sebelum fetch.
2. Run 2: `data.result` undefined — endpoint mengembalikan
   `{"transactions": [...]}`. Perbaikan: ambil `transactions[0]`.
3. Run 3: `result = SUCCESS, bukan success` — perbandingan case-sensitive.
   Perbaikan: bandingkan lowercase.
4. Run 4: pembayaran ke-2 HTTP 404 — Mirror Node belum mengindeks tx baru.
   Perbaikan: retry verifikasi sampai 6x @2 detik.
Tiap run gagal tetap membayar HBAR nyata (~0,263 HBAR/run + fee); total yang
terpakai dari payer sampai demo berhasil: ~1,54 HBAR (saldo 1000 → 998,46).

### Run final — `npm run demo`, mode LIVE (testnet), exit 0
- Discovery 2 Service Agent → quote A $0.0200 / B $0.0150 → nego total $0.0263
  (budget $0.03) → guard lolos → eksekusi 50 review → Completed.
- Pembayaran 1: 0.15 HBAR ke 0.0.11626712 —
  tx `0.0.11625969@1796188717.378329425` — SUCCESS, terverifikasi Mirror Node.
  HashScan: https://hashscan.io/testnet/transaction/0.0.11625969@1796188717.378329425
- Pembayaran 2: 0.113 HBAR ke 0.0.11623882 —
  tx `0.0.11625969@1796188729.681428912` — SUCCESS, terverifikasi Mirror Node.
  HashScan: https://hashscan.io/testnet/transaction/0.0.11625969@1796188729.681428912
- HCS audit topic 0.0.11696757: seq 1 (review-analysis, $0.015) + seq 2
  (summary-id, $0.0113), format SERVICE_COMPLETED persis rencana.
- Saldo akhir (Mirror Node): payer 998,46 HBAR; 0.0.11626712 1000,75 HBAR;
  0.0.11623882 1000,565 HBAR.
- Semua bukti di atas dicek ulang independen via Mirror Node (bukan dari log
  demo saja): kedua tx SUCCESS dengan transfer yang cocok, kedua pesan HCS
  terbaca dari topic, saldo cocok dengan transfer.

### Sisa menuju submit ETHGlobal
Checklist 14 item README: 7, 11, 13 kini selesai-live; tersisa item 14
(Hedera Agent Kit — slot, belum dipasang) + langkah submit: repo public +
push, README final, video demo 2–4 menit, submit sebelum 7 Des 00.00 WIB.
