import Link from "next/link";
import { NovaLogo } from "./nova-logo";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center px-4">
      <div className="flex flex-col items-center gap-6 max-w-sm text-center">
        <NovaLogo size={48} />

        <div className="relative">
          <span className="text-8xl font-bold text-[var(--bg-tertiary)] select-none">404</span>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-sm font-medium text-[var(--accent-color)] tracking-widest">
              NOT FOUND
            </span>
          </div>
        </div>

        <p className="text-sm text-text-secondary leading-relaxed">
          Запрашиваемая страница не существует или была удалена.
          Возможно, маршрут зашифрован.
        </p>

        <div className="flex items-center gap-3 mt-2">
          <Link
            href="/"
            className="btn-primary text-sm px-5 py-2.5"
          >
            На главную
          </Link>
          <Link
            href="/chat"
            className="btn-secondary text-sm px-5 py-2.5"
          >
            Открыть чат
          </Link>
        </div>

        <div className="mt-8 px-4 py-2 rounded bg-[var(--bg-secondary)] border border-nova-smoke/30">
          <code className="text-xs font-mono text-text-disabled">
            ERR::ROUTE_NOT_FOUND — sealed path
          </code>
        </div>
      </div>
    </div>
  );
}
