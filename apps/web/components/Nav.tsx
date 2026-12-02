import Link from "next/link";

export default function Nav() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/" className="text-xl font-bold text-slate-900">
          AgentPay <span className="text-sky-600">Market</span>
        </Link>
        <nav className="flex gap-4 text-sm font-medium text-slate-600">
          <Link href="/" className="hover:text-sky-600">Dashboard</Link>
          <Link href="/marketplace" className="hover:text-sky-600">Marketplace</Link>
          <Link href="/activity" className="hover:text-sky-600">Activity</Link>
        </nav>
      </div>
    </header>
  );
}
