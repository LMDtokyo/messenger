import { describe, it, expect } from "vitest";

describe("Uint8Array memory allocation — stress tests", () => {
  it("allocates >1MB without throwing", () => {
    const size = 1_048_576;
    const buf = new Uint8Array(size);
    expect(buf.length).toBe(size);

    buf[0] = 0xff;
    buf[size - 1] = 0xfe;
    expect(buf[0]).toBe(0xff);
    expect(buf[size - 1]).toBe(0xfe);
  });

  it("allocates 10MB boundary", () => {
    const size = 10 * 1024 * 1024;
    const buf = new Uint8Array(size);
    expect(buf.length).toBe(size);

    buf.fill(0xab);
    expect(buf[0]).toBe(0xab);
    expect(buf[size - 1]).toBe(0xab);
  });

  it("handles multiple 2MB allocations without crash", () => {
    const size = 2 * 1024 * 1024;
    const buffers: Uint8Array[] = [];

    for (let i = 0; i < 5; i++) {
      const buf = new Uint8Array(size);
      buf.fill(i & 0xff);
      buffers.push(buf);
    }

    for (let i = 0; i < 5; i++) {
      expect(buffers[i].length).toBe(size);
      expect(buffers[i][0]).toBe(i & 0xff);
    }
  });

  it("round-trip fill and verify 1MB", () => {
    const size = 1_048_576;
    const buf = new Uint8Array(size);

    for (let i = 0; i < size; i++) {
      buf[i] = i & 0xff;
    }

    for (let i = 0; i < size; i++) {
      if (buf[i] !== (i & 0xff)) {
        throw new Error(`Mismatch at byte ${i}: got ${buf[i]}, want ${i & 0xff}`);
      }
    }

    expect(true).toBe(true);
  });

  it("memory freed after scope (no OOM on repeated alloc)", () => {
    for (let i = 0; i < 20; i++) {
      const buf = new Uint8Array(5 * 1024 * 1024);
      buf.fill(i & 0xff);
      expect(buf[0]).toBe(i & 0xff);
    }
  });
});
