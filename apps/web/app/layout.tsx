import type { Metadata } from "next";
import Nav from "../components/Nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgentPay Market",
  description: "An autonomous marketplace where AI agents discover, negotiate, and pay each other for services.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <Nav />
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-slate-400">
          AgentPay Market — vertical slice. Hedera Testnet (HBAR/USDC) + HCS audit. Without credentials, the server runs in MOCK mode.
        </footer>
      </body>
    </html>
  );
}
