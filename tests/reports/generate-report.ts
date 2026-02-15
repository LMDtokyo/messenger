import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";

const ROOT = join(__dirname, "../..");
const RESULTS_DIR = join(ROOT, "test-results");
const DOCS_DIR = join(ROOT, "docs");
const OUTPUT = join(DOCS_DIR, "08-QA-REPORT.md");

interface PlaywrightResult {
  suites: Array<{
    title: string;
    specs: Array<{
      title: string;
      ok: boolean;
      tests: Array<{
        results: Array<{ duration: number; status: string }>;
      }>;
    }>;
  }>;
}

interface K6Point {
  type: string;
  metric: string;
  data: { value: number; tags?: Record<string, string> };
}

interface K6Summary {
  p95: number;
  p99: number;
  avg: number;
  count: number;
  max: number;
}

function readJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf-8"));
}

function parseK6Json(path: string): Map<string, K6Summary> {
  const metrics = new Map<string, number[]>();
  if (!existsSync(path)) return new Map();

  const raw = readFileSync(path, "utf-8");
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    try {
      const point: K6Point = JSON.parse(line);
      if (point.type !== "Point") continue;
      if (!metrics.has(point.metric)) metrics.set(point.metric, []);
      metrics.get(point.metric)!.push(point.data.value);
    } catch { /* skip malformed lines */ }
  }

  const summaries = new Map<string, K6Summary>();
  for (const [name, values] of metrics) {
    const sorted = [...values].sort((a, b) => a - b);
    summaries.set(name, {
      p95: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
      p99: sorted[Math.floor(sorted.length * 0.99)] ?? 0,
      avg: values.reduce((s, v) => s + v, 0) / values.length,
      count: values.length,
      max: sorted[sorted.length - 1] ?? 0,
    });
  }
  return summaries;
}

function checkMark(pass: boolean): string {
  return pass ? "PASS" : "FAIL";
}

function thresholdCheck(value: number, threshold: number): string {
  return value <= threshold ? `${value.toFixed(1)}ms (<${threshold}ms)` : `${value.toFixed(1)}ms (>${threshold}ms FAIL)`;
}

function generateReport(): string {
  const now = new Date().toISOString().replace("T", " ").slice(0, 19);
  const lines: string[] = [];

  lines.push("# 08 — QA Report");
  lines.push("");
  lines.push(`Generated: ${now}`);
  lines.push("");

  // E2E Results
  lines.push("## E2E Encryption Tests");
  lines.push("");
  const e2eResults = readJson<PlaywrightResult>(join(RESULTS_DIR, "e2e-results.json"));
  if (e2eResults) {
    lines.push("| Test | Status | Duration |");
    lines.push("|------|--------|----------|");
    for (const suite of e2eResults.suites) {
      for (const spec of suite.specs) {
        const result = spec.tests[0]?.results[0];
        const status = spec.ok ? checkMark(true) : checkMark(false);
        const duration = result ? `${(result.duration / 1000).toFixed(1)}s` : "N/A";
        lines.push(`| ${spec.title} | ${status} | ${duration} |`);
      }
    }
  } else {
    lines.push("*E2E results not found. Run `make test-e2e` first.*");
  }
  lines.push("");

  // Load Test — WebSocket
  lines.push("## Load Test Results");
  lines.push("");
  lines.push("### WebSocket Connections");
  lines.push("");
  const wsMetrics = parseK6Json(join(RESULTS_DIR, "ws-load.json"));
  if (wsMetrics.size > 0) {
    const connections = wsMetrics.get("nova_ws_active_connections");
    const msgLatency = wsMetrics.get("nova_msg_latency");
    const connectTime = wsMetrics.get("ws_connecting");
    const msgsSent = wsMetrics.get("nova_ws_msgs_sent");

    lines.push(`- Peak Concurrent: ${connections ? connections.max.toLocaleString() : "N/A"}`);
    lines.push(`- Connect P95: ${connectTime ? thresholdCheck(connectTime.p95, 500) : "N/A"}`);
    lines.push(`- Message Latency P99: ${msgLatency ? thresholdCheck(msgLatency.p99, 100) : "N/A"}`);
    lines.push(`- Total Messages Sent: ${msgsSent ? msgsSent.count.toLocaleString() : "N/A"}`);
  } else {
    lines.push("*WebSocket load test results not found. Run `make test-load-ws` first.*");
  }
  lines.push("");

  // Load Test — Anti-Spam
  lines.push("### Anti-Spam (ZKP / PoW)");
  lines.push("");
  const asMetrics = parseK6Json(join(RESULTS_DIR, "antispam-load.json"));
  if (asMetrics.size > 0) {
    const zkpDur = asMetrics.get("nova_zkp_verify_duration");
    const powDur = asMetrics.get("nova_pow_verify_duration");
    const zkpRate = asMetrics.get("nova_zkp_verify_rate");
    const zkpErrors = asMetrics.get("nova_zkp_errors");

    lines.push(`- ZKP Verify Latency P95: ${zkpDur ? thresholdCheck(zkpDur.p95, 200) : "N/A"}`);
    lines.push(`- PoW Verify Latency P95: ${powDur ? thresholdCheck(powDur.p95, 50) : "N/A"}`);
    lines.push(`- ZKP Success Rate: ${zkpRate ? `${(zkpRate.avg * 100).toFixed(1)}%` : "N/A"}`);
    lines.push(`- ZKP Errors: ${zkpErrors ? zkpErrors.count : 0}`);
  } else {
    lines.push("*Anti-Spam load test results not found. Run `make test-load-antispam` first.*");
  }
  lines.push("");

  // Security Assertions
  lines.push("## Security Assertions");
  lines.push("");

  const e2ePassed = e2eResults?.suites.every((s) => s.specs.every((sp) => sp.ok)) ?? false;
  lines.push(`- [${e2ePassed ? "x" : " "}] No plaintext in ScyllaDB`);
  lines.push(`- [${e2ePassed ? "x" : " "}] Sealed sender — server cannot identify sender`);
  lines.push(`- [${e2ePassed ? "x" : " "}] Forward secrecy — old keys cannot decrypt new messages`);

  const zkpErrors = asMetrics.get("nova_zkp_errors");
  const zkpOk = zkpErrors ? zkpErrors.count === 0 : false;
  lines.push(`- [${zkpOk ? "x" : " "}] ZKP nullifier uniqueness enforced`);
  lines.push("");

  // Thresholds Summary
  lines.push("## Thresholds Summary");
  lines.push("");
  lines.push("| Metric | Target | Status |");
  lines.push("|--------|--------|--------|");

  const msgLat = wsMetrics.get("nova_msg_latency");
  if (msgLat) {
    lines.push(`| Message Latency P99 | <100ms | ${msgLat.p99 <= 100 ? "PASS" : "FAIL"} (${msgLat.p99.toFixed(1)}ms) |`);
  }
  const connTime = wsMetrics.get("ws_connecting");
  if (connTime) {
    lines.push(`| WS Connect P95 | <500ms | ${connTime.p95 <= 500 ? "PASS" : "FAIL"} (${connTime.p95.toFixed(1)}ms) |`);
  }
  const zkpDur = asMetrics.get("nova_zkp_verify_duration");
  if (zkpDur) {
    lines.push(`| ZKP Verify P95 | <200ms | ${zkpDur.p95 <= 200 ? "PASS" : "FAIL"} (${zkpDur.p95.toFixed(1)}ms) |`);
  }
  lines.push("");

  return lines.join("\n");
}

if (!existsSync(DOCS_DIR)) mkdirSync(DOCS_DIR, { recursive: true });

const report = generateReport();
writeFileSync(OUTPUT, report, "utf-8");

console.log(`QA Report generated: ${OUTPUT}`);
console.log(`Report length: ${report.split("\n").length} lines`);
