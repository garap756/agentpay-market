# DEVIATIONS — penyimpangan dari rencana, dicatat eksplisit

Semua penyimpangan di bawah ini disengaja, dicatat di sini + di README,
bukan diganti diam-diam. Vertical slice tetap jalan penuh dalam mode MOCK
dan siap LIVE bila kredensial testnet terisi.

## 1. Hedera Agent Kit TIDAK dipasang sebagai dependensi
- Rencana: Hedera Agent Kit sebagai bagian stack.
- Realita: paket `hedera-agent-kit` menarik rantai dependensi LangChain yang
  berat; tidak dibutuhkan untuk vertical slice karena pembayaran + HCS sudah
  diimplementasikan langsung di atas Hedera JS SDK (`blockchain/hedera-client.ts`).
- Slot: `blockchain/hedera-agent-kit.ts` — dynamic import opsional; bila paket
  dipasang nanti (`npm i hedera-agent-kit` di `apps/server`), fungsi di sana
  otomatis memakainya. Jalur SDK langsung tetap jadi default.
- Alternatif: Hedera JS SDK (`@hashgraph/sdk`) — sudah terpasang dan dipakai.

## 2. Paket referensi x402 DIHAPUS dari dependensi (bukan hanya tidak dipakai)
- Rencana: x402 (protokol).
- Realita: paket `x402@0.6.5` sempat dipasang, tetapi menarik `wagmi` →
  React 18.3.1 yang ter-hoist di root monorepo dan merusak Next 15
  (yang butuh React 19). Alur 402 + verifikasi Mirror Node sudah
  diimplementasikan sendiri di `x402/server.ts` dan `x402/client.ts`
  (recipient/amount/token/memo + verifikasi sebelum eksekusi), jadi paket
  referensi dihapus dari `apps/server/package.json` (reinstall memangkas
  579 paket). Tidak ada import runtime ke paket `x402` di jalur mana pun.
- Alternatif: implementasi pola x402 sendiri di atas Hedera JS SDK —
  sudah jalan dan teruji (HTTP 402 mentah terverifikasi saat uji server).

## 2b. React 18 hoist + Next CVE
- `npm install` pertama menaruh React 18.3.1 di root (diizinkan oleh range
  `next`, tapi Next 15 butuh React 19). Perbaikan: `overrides` React/React-DOM
  19.1.1 di root `package.json`.
- Catatan: `npm ls react` masih melaporkan `react@18.3.1` di root sebagai
  invalid (kosmetik — tidak ada jalur runtime yang memuatnya; web me-resolve
  React 19.1.1 dari `apps/web/node_modules`, terverifikasi via
  `require.resolve('react')`).
- KOREKSI dari catatan di atas: ternyata BUKAN kosmetik — `next build` GAGAL
  dengan "Incompatible React versions: react 18.3.1 vs react-dom 19.1.1"
  (Next me-resolve React root saat build). Akar masalah: `overrides` di root
  `package.json` DIABAIKAN npm 10.9.4 (tidak tertulis ke `package-lock.json`
  meski setelah `npm install --package-lock-only`). Perbaikan final:
  React + React-DOM 19.1.1 dijadikan `dependencies` langsung di root
  `package.json` (memaksa versi hoisted ke 19.1.1) — setelah itu
  `next build` SUKSES (Next 15.5.29, 3 route). `overrides` tetap dipertahankan
  di `package.json` sebagai niat, tapi penegaknya adalah root dependencies.
- Next 15.5.6/15.5.7 memicu peringatan CVE (2025-66478 / 2025-12-11);
  dipakai Next 15.5.29 (patch terbaru lini 15.5.x saat build).

## 3. Vercel AI SDK dipasang sebagai slot, BUKAN dipakai untuk eksekusi layanan
- Rencana: Vercel AI SDK (slot/integrasi).
- Realita: paket `ai` dipasang di `apps/server`, tetapi Service Agent A & B
  deterministik lokal (tanpa kunci LLM berbayar) sesuai batasan GRATIS.
  Antarmuka `summarizeIndonesian(analysis) -> string` di `agent-b.ts`
  dirancang agar bisa diganti pemanggilan model nanti tanpa mengubah alur.

## 4. Tailwind CSS v4 (bukan v3)
- Rencana: Tailwind CSS (tanpa versi).
- Realita: dipakai Tailwind v4 via `@tailwindcss/postcss` + `@import "tailwindcss"`.
  Tidak butuh `tailwind.config.js`; kelas yang dipakai sama.

## 5. Token pembayaran default HBAR, USDC sebagai opsi
- Rencana: mulai USDC Testnet via x402.
- Realita: `PAYMENT_TOKEN` default `HBAR` di `.env.example` karena pembayaran
  USDC butuh langkah manual ekstra (token association di buyer + seller +
  saldo USDC testnet). Jalur USDC sudah diimplementasikan penuh
  (`transferUsdc`, 6 desimal) — ganti `PAYMENT_TOKEN=USDC` bila akun sudah
  associate + punya saldo USDC testnet. HBAR juga menutup fee transaksi.

## 6. Struktur: `agents/` dan `blockchain/`/`x402/` di root repo
- Sesuai rencana persis. Server mengimpor modul-modul itu via relative path
  (`../../agents/...`) dan dijalankan dengan `tsx` (tanpa build step TS
  untuk server). Web (Next.js) hanya memanggil server via HTTP `/api`.
