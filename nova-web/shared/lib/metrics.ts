"use client";

const FLUSH_INTERVAL_MS = 10_000;
const METRICS_ENDPOINT = "/api/metrics";

interface HistogramBucket {
  values: number[];
  sum: number;
  count: number;
}

class ClientMetrics {
  private histograms = new Map<string, HistogramBucket>();
  private counters = new Map<string, number>();
  private flushTimer: ReturnType<typeof setInterval> | null = null;

  start(): void {
    if (this.flushTimer) return;
    this.flushTimer = setInterval(() => this.flush(), FLUSH_INTERVAL_MS);
  }

  stop(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }

  histogram(name: string, value: number): void {
    let bucket = this.histograms.get(name);
    if (!bucket) {
      bucket = { values: [], sum: 0, count: 0 };
      this.histograms.set(name, bucket);
    }
    bucket.values.push(value);
    bucket.sum += value;
    bucket.count++;
  }

  counter(name: string, delta = 1): void {
    this.counters.set(name, (this.counters.get(name) ?? 0) + delta);
  }

  async flush(): Promise<void> {
    if (this.histograms.size === 0 && this.counters.size === 0) return;

    const payload: {
      histograms: Record<string, { values: number[]; sum: number; count: number }>;
      counters: Record<string, number>;
      timestamp: number;
    } = {
      histograms: {},
      counters: {},
      timestamp: Date.now(),
    };

    for (const [name, bucket] of this.histograms) {
      payload.histograms[name] = { values: [...bucket.values], sum: bucket.sum, count: bucket.count };
      bucket.values = [];
      bucket.sum = 0;
      bucket.count = 0;
    }

    for (const [name, value] of this.counters) {
      payload.counters[name] = value;
    }
    this.counters.clear();

    try {
      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        navigator.sendBeacon(METRICS_ENDPOINT, JSON.stringify(payload));
      } else {
        await fetch(METRICS_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          keepalive: true,
        });
      }
    } catch {
      // metrics are best-effort
    }
  }
}

export const clientMetrics = new ClientMetrics();

export function timeOperation<T>(metricName: string, fn: () => T): T {
  const start = performance.now();
  const result = fn();
  clientMetrics.histogram(metricName, (performance.now() - start) / 1000);
  return result;
}

export async function timeAsyncOperation<T>(metricName: string, fn: () => Promise<T>): Promise<T> {
  const start = performance.now();
  const result = await fn();
  clientMetrics.histogram(metricName, (performance.now() - start) / 1000);
  return result;
}

export const METRIC_NAMES = {
  WASM_ENCRYPT: "nova_wasm_encrypt_duration_seconds",
  WASM_DECRYPT: "nova_wasm_decrypt_duration_seconds",
  WASM_X3DH: "nova_wasm_x3dh_duration_seconds",
  WASM_ZKP_PROVE: "nova_wasm_zkp_prove_duration_seconds",
  WASM_KEYGEN: "nova_wasm_keygen_duration_seconds",
  MESSAGES_ENCRYPTED: "nova_client_messages_encrypted_total",
  ZKP_PROOFS: "nova_client_zkp_proofs_generated_total",
} as const;
