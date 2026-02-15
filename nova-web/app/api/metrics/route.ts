import { NextRequest, NextResponse } from "next/server";

const PUSHGATEWAY_URL = process.env.PUSHGATEWAY_URL;
const JOB_NAME = "nova_web_client";

interface MetricsPayload {
  histograms: Record<string, { values: number[]; sum: number; count: number }>;
  counters: Record<string, number>;
  timestamp: number;
}

function toPrometheusText(payload: MetricsPayload): string {
  const lines: string[] = [];

  for (const [name, bucket] of Object.entries(payload.histograms)) {
    if (bucket.count === 0) continue;
    lines.push(`# TYPE ${name} summary`);
    const sorted = [...bucket.values].sort((a, b) => a - b);
    const p50 = sorted[Math.floor(sorted.length * 0.5)] ?? 0;
    const p99 = sorted[Math.floor(sorted.length * 0.99)] ?? 0;
    lines.push(`${name}{quantile="0.5"} ${p50}`);
    lines.push(`${name}{quantile="0.99"} ${p99}`);
    lines.push(`${name}_sum ${bucket.sum}`);
    lines.push(`${name}_count ${bucket.count}`);
  }

  for (const [name, value] of Object.entries(payload.counters)) {
    lines.push(`# TYPE ${name} counter`);
    lines.push(`${name} ${value}`);
  }

  return lines.join("\n") + "\n";
}

export async function POST(req: NextRequest) {
  let payload: MetricsPayload;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  if (!payload.histograms && !payload.counters) {
    return NextResponse.json({ error: "empty payload" }, { status: 400 });
  }

  if (!PUSHGATEWAY_URL) {
    return NextResponse.json({ status: "ok", note: "no pushgateway configured" });
  }

  const body = toPrometheusText(payload);

  try {
    const res = await fetch(`${PUSHGATEWAY_URL}/metrics/job/${JOB_NAME}`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body,
    });

    if (!res.ok) {
      return NextResponse.json({ error: "pushgateway error", status: res.status }, { status: 502 });
    }
  } catch {
    return NextResponse.json({ error: "pushgateway unreachable" }, { status: 502 });
  }

  return NextResponse.json({ status: "ok" });
}
