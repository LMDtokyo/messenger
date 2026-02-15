"use client";

import { sanitizeText, sanitizeDisplayName, truncateText } from "@shared/lib/sanitize";

interface SafeTextProps {
  children: string;
  sanitized: true;
  as?: "span" | "p";
  maxLength?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function SafeText({
  children,
  as: Tag = "span",
  maxLength,
  className,
  style,
}: SafeTextProps) {
  let text = sanitizeText(children);
  if (maxLength) text = truncateText(text, maxLength);

  return (
    <Tag className={className} style={style}>
      {text}
    </Tag>
  );
}

interface SafeNameProps {
  children: string;
  sanitized: true;
  fallback?: string;
  className?: string;
}

export function SafeName({
  children,
  fallback = "Koto",
  className,
}: SafeNameProps) {
  const name = sanitizeDisplayName(children) || fallback;
  return <span className={className}>{name}</span>;
}
