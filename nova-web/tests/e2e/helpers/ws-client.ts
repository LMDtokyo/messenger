import WebSocket from "ws";

const WS_URL = process.env.TEST_WS_URL ?? "ws://localhost:9080";
const AUTH_TIMEOUT_MS = 10_000;
const MSG_TIMEOUT_MS = 15_000;

export class TestWsClient {
  private ws: WebSocket | null = null;
  private authenticated = false;
  private messageQueue: Uint8Array[] = [];
  private waiters: Array<{
    resolve: (msg: Uint8Array) => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }> = [];

  async connect(jwt: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(WS_URL);
      this.ws.binaryType = "nodebuffer";

      const timer = setTimeout(() => {
        this.cleanup();
        reject(new Error("WS auth timeout"));
      }, AUTH_TIMEOUT_MS);

      this.ws.on("open", () => {
        this.ws!.send(jwt);
      });

      this.ws.on("message", (data: Buffer | string) => {
        if (!this.authenticated) {
          const text = typeof data === "string" ? data : data.toString("utf-8");
          try {
            const resp = JSON.parse(text);
            if (resp.status === "ok") {
              this.authenticated = true;
              clearTimeout(timer);
              this.setupMessageHandler();
              resolve();
            } else {
              clearTimeout(timer);
              reject(new Error(`WS auth rejected: ${text}`));
            }
          } catch {
            clearTimeout(timer);
            reject(new Error(`WS invalid auth response: ${text}`));
          }
          return;
        }
      });

      this.ws.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });

      this.ws.on("close", () => {
        clearTimeout(timer);
        if (!this.authenticated) {
          reject(new Error("WS closed before auth"));
        }
        this.drainWaiters(new Error("WS connection closed"));
      });
    });
  }

  private setupMessageHandler(): void {
    if (!this.ws) return;
    this.ws.on("message", (data: Buffer) => {
      const bytes = new Uint8Array(data);
      const waiter = this.waiters.shift();
      if (waiter) {
        clearTimeout(waiter.timer);
        waiter.resolve(bytes);
      } else {
        this.messageQueue.push(bytes);
      }
    });
  }

  sendBinary(data: Uint8Array): void {
    if (!this.ws || !this.authenticated) {
      throw new Error("WS not connected/authenticated");
    }
    this.ws.send(data);
  }

  waitForMessage(timeoutMs = MSG_TIMEOUT_MS): Promise<Uint8Array> {
    const queued = this.messageQueue.shift();
    if (queued) return Promise.resolve(queued);

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.findIndex((w) => w.resolve === resolve);
        if (idx >= 0) this.waiters.splice(idx, 1);
        reject(new Error(`WS message timeout (${timeoutMs}ms)`));
      }, timeoutMs);
      this.waiters.push({ resolve, reject, timer });
    });
  }

  disconnect(): void {
    this.cleanup();
  }

  get isConnected(): boolean {
    return this.authenticated && this.ws?.readyState === WebSocket.OPEN;
  }

  private cleanup(): void {
    this.drainWaiters(new Error("WS cleanup"));
    if (this.ws) {
      this.ws.removeAllListeners();
      if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
        this.ws.close();
      }
      this.ws = null;
    }
    this.authenticated = false;
    this.messageQueue = [];
  }

  private drainWaiters(err: Error): void {
    for (const w of this.waiters) {
      clearTimeout(w.timer);
      w.reject(err);
    }
    this.waiters = [];
  }
}
