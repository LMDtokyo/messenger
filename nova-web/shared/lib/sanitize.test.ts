import { describe, it, expect } from "vitest";
import { sanitizeText, sanitizeDisplayName, truncateText } from "./sanitize";

describe("sanitizeText — stress tests", () => {
  it("handles >1MB clean string without corruption", () => {
    const size = 1_048_576;
    const input = "A".repeat(size);
    const result = sanitizeText(input);
    expect(result.length).toBe(size);
  });

  it("handles >1MB string with control chars", () => {
    const size = 1_048_576;
    const chars: string[] = [];
    for (let i = 0; i < size; i++) {
      chars.push(i % 1024 === 0 ? "\x00" : "B");
    }
    const input = chars.join("");
    const result = sanitizeText(input);

    const controlCount = Math.floor(size / 1024);
    expect(result.length).toBe(size - controlCount);
    expect(result).not.toContain("\x00");
  });

  it("handles >1MB of only bidi chars", () => {
    const size = 1_048_576;
    const input = "\u200E".repeat(size);
    const result = sanitizeText(input);
    expect(result.length).toBe(0);
  });

  it("memory stable after 10 iterations of 1MB", () => {
    const before = process.memoryUsage().heapUsed;

    for (let i = 0; i < 10; i++) {
      const input = "X".repeat(1_048_576);
      sanitizeText(input);
    }

    if (global.gc) global.gc();
    const after = process.memoryUsage().heapUsed;
    const growth = after - before;

    expect(growth).toBeLessThan(50 * 1024 * 1024);
  });

  it("handles mixed control/bidi/zwsp in large string", () => {
    const size = 500_000;
    const parts: string[] = [];
    for (let i = 0; i < size; i++) {
      if (i % 3 === 0) parts.push("\x01");
      else if (i % 3 === 1) parts.push("\u200E");
      else parts.push("C");
    }
    const input = parts.join("");
    const result = sanitizeText(input);

    const cleanCount = Math.floor(size / 3) + (size % 3 > 2 ? 1 : 0);
    expect(result.length).toBe(cleanCount);
    expect(result).toMatch(/^C+$/);
  });
});

describe("sanitizeDisplayName — boundary", () => {
  it("truncates at maxLen boundary", () => {
    const input = "A".repeat(100);
    const result = sanitizeDisplayName(input);
    expect(result.length).toBe(32);
  });

  it("preserves name shorter than maxLen", () => {
    const input = "Alice";
    expect(sanitizeDisplayName(input)).toBe("Alice");
  });
});

describe("truncateText — large strings", () => {
  it("truncates >1MB at boundary with ellipsis", () => {
    const max = 1000;
    const input = "Z".repeat(1_048_576);
    const result = truncateText(input, max);
    expect(result.length).toBe(max + 1);
    expect(result.endsWith("\u2026")).toBe(true);
  });

  it("does not truncate string at limit", () => {
    const input = "Z".repeat(100);
    const result = truncateText(input, 100);
    expect(result).toBe(input);
  });
});
