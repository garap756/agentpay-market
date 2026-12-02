// blockchain/hedera-agent-kit.ts — Integration SLOT for Hedera Agent Kit (planned).
// STATUS (Dec 2, 2026): NOT installed as a required dependency.
// Reason: the `hedera-agent-kit` package pulls in a heavy LangChain chain and slows down
// the vertical slice install/build; not needed because the payment + HCS flow is already
// implemented directly on top of the Hedera JS SDK (blockchain/hedera-client.ts).
// This slot is ready: if the package is installed later (`npm i hedera-agent-kit` in apps/server),
// the functions below automatically use its LangChain agent; if absent, return
// null and the caller uses the direct SDK path. See docs/DEVIATIONS.md.
export async function loadHederaAgentKit(): Promise<any | null> {
  try {
    // Dynamic import: optional module, must not block server startup.
    const mod = await import("hedera-agent-kit").catch(() => null);
    return mod ?? null;
  } catch {
    return null;
  }
}

export async function isAgentKitAvailable(): Promise<boolean> {
  return (await loadHederaAgentKit()) !== null;
}
