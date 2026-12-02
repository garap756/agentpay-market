// blockchain/hedera-agent-kit.ts — SLOT integrasi Hedera Agent Kit (rencana).
// STATUS (2 Des 2026): TIDAK dipasang sebagai dependensi wajib.
// Alasan: paket `hedera-agent-kit` menarik rantai LangChain yang berat dan memperlambat
// install/build vertical slice; tidak dibutuhkan karena alur pembayaran + HCS sudah
// diimplementasikan langsung di atas Hedera JS SDK (blockchain/hedera-client.ts).
// Slot ini siap: bila paket dipasang nanti (`npm i hedera-agent-kit` di apps/server),
// fungsi di bawah otomatis memakai LangChain agent-nya; bila tidak ada, kembalikan
// null dan pemanggil memakai jalur SDK langsung. Lihat docs/DEVIATIONS.md.
export async function loadHederaAgentKit(): Promise<any | null> {
  try {
    // Dynamic import: modul opsional, tidak boleh memblokir start server.
    const mod = await import("hedera-agent-kit").catch(() => null);
    return mod ?? null;
  } catch {
    return null;
  }
}

export async function isAgentKitAvailable(): Promise<boolean> {
  return (await loadHederaAgentKit()) !== null;
}
