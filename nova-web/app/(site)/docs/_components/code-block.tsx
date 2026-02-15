"use client";

import { useState } from "react";

interface CodeBlockProps {
  code: string;
  language?: string;
  title?: string;
}

export function CodeBlock({ code, language, title }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-lg border border-nova-smoke/30 overflow-hidden my-4">
      {title && (
        <div className="flex items-center justify-between px-4 py-2 bg-nova-obsidian border-b border-nova-smoke/30">
          <span className="text-xs text-text-disabled font-mono">{title}</span>
          {language && (
            <span className="text-xs text-text-disabled">{language}</span>
          )}
        </div>
      )}
      <div className="relative">
        <pre className="p-4 overflow-x-auto bg-nova-obsidian/50">
          <code className="text-xs font-mono text-text-secondary leading-relaxed">
            {code}
          </code>
        </pre>
        <button
          onClick={handleCopy}
          className="absolute top-2 right-2 px-2 py-1 text-xs text-text-disabled hover:text-text-primary bg-nova-graphite/50 rounded transition-colors"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
