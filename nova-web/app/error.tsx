"use client";

import { useEffect } from "react";
import { NovaLogo } from "./nova-logo";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error("[Nova Error]", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center px-4">
      <div className="flex flex-col items-center gap-6 max-w-sm text-center">
        <NovaLogo size={48} />

        <div className="relative">
          <span className="text-8xl font-bold text-[var(--bg-tertiary)] select-none">500</span>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-sm font-medium text-nova-red tracking-widest">
              SYSTEM ERROR
            </span>
          </div>
        </div>

        <p className="text-sm text-text-secondary leading-relaxed">
          Произошла внутренняя ошибка. Ваши данные в безопасности —
          все ключи хранятся локально.
        </p>

        <div className="flex items-center gap-3 mt-2">
          <button
            onClick={reset}
            className="btn-primary text-sm px-5 py-2.5"
          >
            Попробовать снова
          </button>
        </div>

        {error.digest && (
          <div className="mt-8 px-4 py-2 rounded bg-[var(--bg-secondary)] border border-nova-smoke/30">
            <code className="text-xs font-mono text-text-disabled">
              DIGEST: {error.digest}
            </code>
          </div>
        )}
      </div>
    </div>
  );
}
