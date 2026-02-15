export const NAV_LINKS = [
  { label: "Manifesto", href: "/manifesto" },
  { label: "Whitepaper", href: "/whitepaper" },
  { label: "Docs", href: "/docs/bot-api" },
  { label: "Blog", href: "/blog" },
  { label: "Help", href: "/help" },
] as const;

export type NavLink = (typeof NAV_LINKS)[number];
