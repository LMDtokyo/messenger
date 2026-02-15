import type { MDXComponents } from "mdx/types";

export function getMdxComponents(): MDXComponents {
  return {
    h1: (props) => (
      <h1 className="text-2xl font-bold text-text-primary mt-10 mb-4" {...props} />
    ),
    h2: (props) => (
      <h2 className="text-lg font-semibold text-text-primary mt-8 mb-3 pb-2 border-b border-nova-smoke/30" {...props} />
    ),
    h3: (props) => (
      <h3 className="text-base font-semibold text-text-primary mt-6 mb-2" {...props} />
    ),
    p: (props) => (
      <p className="text-sm text-text-secondary leading-relaxed mb-4" {...props} />
    ),
    a: (props) => (
      <a className="text-nova-cyan hover:underline" {...props} />
    ),
    code: (props) => (
      <code className="text-xs font-mono text-nova-cyan bg-nova-obsidian/50 px-1.5 py-0.5 rounded" {...props} />
    ),
    pre: (props) => (
      <pre className="p-4 rounded-lg bg-nova-obsidian/50 border border-nova-smoke/30 overflow-x-auto mb-4 text-xs font-mono text-text-secondary leading-relaxed" {...props} />
    ),
    blockquote: (props) => (
      <blockquote className="border-l-2 border-nova-cyan/50 pl-4 italic text-sm text-text-secondary mb-4" {...props} />
    ),
    ul: (props) => (
      <ul className="list-disc list-inside text-sm text-text-secondary space-y-1 mb-4" {...props} />
    ),
    ol: (props) => (
      <ol className="list-decimal list-inside text-sm text-text-secondary space-y-1 mb-4" {...props} />
    ),
    li: (props) => (
      <li className="text-sm text-text-secondary" {...props} />
    ),
    hr: () => <hr className="border-nova-smoke/30 my-8" />,
  };
}
