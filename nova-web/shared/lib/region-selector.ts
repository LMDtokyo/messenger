"use client";

export interface SFURegion {
  id: string;
  name: string;
  endpoint: string;
  pingUrl: string;
  lat: number;
  lng: number;
}

export interface PingResult {
  region: SFURegion;
  rtt: number;
}

const PING_TIMEOUT_MS = 3000;
const PING_RETRIES = 2;

export class RegionSelector {
  private regions: SFURegion[];

  constructor(regions: SFURegion[]) {
    this.regions = regions;
  }

  async selectBest(): Promise<PingResult | null> {
    if (this.regions.length === 0) return null;
    if (this.regions.length === 1) {
      const rtt = await this.pingRegion(this.regions[0]);
      return { region: this.regions[0], rtt };
    }

    const results = await Promise.allSettled(
      this.regions.map((r) => this.pingWithRetry(r)),
    );

    let best: PingResult | null = null;
    for (const result of results) {
      if (result.status === "fulfilled") {
        if (!best || result.value.rtt < best.rtt) {
          best = result.value;
        }
      }
    }
    return best;
  }

  async pingAll(): Promise<PingResult[]> {
    const results = await Promise.allSettled(
      this.regions.map((r) => this.pingWithRetry(r)),
    );

    return results
      .filter((r): r is PromiseFulfilledResult<PingResult> => r.status === "fulfilled")
      .map((r) => r.value)
      .sort((a, b) => a.rtt - b.rtt);
  }

  private async pingWithRetry(region: SFURegion): Promise<PingResult> {
    let bestRtt = Infinity;
    for (let i = 0; i < PING_RETRIES; i++) {
      const rtt = await this.pingRegion(region);
      if (rtt < bestRtt) bestRtt = rtt;
    }
    return { region, rtt: bestRtt };
  }

  private async pingRegion(region: SFURegion): Promise<number> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), PING_TIMEOUT_MS);

    try {
      const start = performance.now();
      await fetch(region.pingUrl, {
        method: "HEAD",
        signal: controller.signal,
        cache: "no-store",
      });
      return performance.now() - start;
    } catch {
      return Infinity;
    } finally {
      clearTimeout(timeout);
    }
  }
}

export async function fetchRegions(gatewayUrl: string): Promise<SFURegion[]> {
  try {
    const resp = await fetch(`${gatewayUrl}/sfu/regions`, { cache: "no-store" });
    if (!resp.ok) return [];
    return resp.json();
  } catch {
    return [];
  }
}
