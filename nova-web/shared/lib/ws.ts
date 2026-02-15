"use client";

export type WsState = "disconnected" | "connecting" | "authenticating" | "connected";

type WsEventMap = {
  state: WsState;
  message: Uint8Array;
  reconnect: void;
  error: Error;
};

type WsListener<K extends keyof WsEventMap> = (data: WsEventMap[K]) => void;

function isLocalhost(host: string): boolean {
  return !host || host === "localhost" || host.startsWith("127.") || host.startsWith("0.0.0.0");
}

function resolveWsUrl(): string {
  const env = process.env.NEXT_PUBLIC_WS_URL;
  if (env) return env;
  if (typeof window !== "undefined") {
    const host = window.location.host.replace(/:\d+$/, "");
    if (!isLocalhost(host)) {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      return `${proto}//${window.location.host}/ws`;
    }
  }
  return "wss://koto.run/ws";
}

const WS_URL = resolveWsUrl();
const INITIAL_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30_000;
const BACKOFF_MULTIPLIER = 2;

class NovaWebSocket {
  private ws: WebSocket | null = null;
  private state: WsState = "disconnected";
  private listeners: { [K in keyof WsEventMap]?: Set<WsListener<K>> } = {};
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private token: string | null = null;
  private tokenGetter: (() => string | null) | null = null;
  private intentionalClose = false;
  private wasConnected = false;

  setTokenGetter(getter: () => string | null): void {
    this.tokenGetter = getter;
  }

  connect(jwt: string): void {
    this.cleanup();
    this.token = jwt;
    this.intentionalClose = false;
    this.reconnectAttempt = 0;
    this.wasConnected = false;
    this.doConnect();
  }

  disconnect(): void {
    this.intentionalClose = true;
    this.cleanup();
    this.setState("disconnected");
  }

  send(data: Uint8Array): void {
    if (this.state !== "connected" || !this.ws) {
      throw new Error("WebSocket not connected");
    }
    this.ws.send(data);
  }

  sendText(data: string): void {
    if (this.state !== "connected" || !this.ws) return;
    this.ws.send(data);
  }

  getState(): WsState {
    return this.state;
  }

  on<K extends keyof WsEventMap>(event: K, listener: WsListener<K>): () => void {
    if (!this.listeners[event]) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (this.listeners as any)[event] = new Set();
    }
    (this.listeners[event] as Set<WsListener<K>>).add(listener);
    return () => {
      (this.listeners[event] as Set<WsListener<K>>).delete(listener);
    };
  }

  private currentToken(): string | null {
    return this.tokenGetter?.() ?? this.token;
  }

  private doConnect(): void {
    const jwt = this.currentToken();
    if (!jwt) return;

    this.setState("connecting");
    const ws = new WebSocket(WS_URL);
    ws.binaryType = "arraybuffer";
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      console.log("[WS] connected, authenticating...");
      this.setState("authenticating");
      ws.send(this.currentToken() ?? jwt);
    };

    ws.onmessage = (event: MessageEvent) => {
      if (this.ws !== ws) return;
      if (this.state === "authenticating") {
        const text =
          typeof event.data === "string"
            ? event.data
            : new TextDecoder().decode(event.data);
        try {
          const resp = JSON.parse(text);
          if (resp.status === "ok") {
            const isReconnect = this.wasConnected;
            this.reconnectAttempt = 0;
            this.wasConnected = true;
            this.setState("connected");
            console.log("[WS] authenticated OK, isReconnect:", isReconnect);
            if (isReconnect) {
              this.emit("reconnect", undefined as never);
            }
          } else {
            console.error("[WS] auth rejected:", text);
            this.emit("error", new Error("auth rejected by server"));
            this.cleanup();
          }
        } catch {
          this.emit("error", new Error("invalid auth response"));
          this.cleanup();
        }
        return;
      }

      if (event.data instanceof ArrayBuffer) {
        const bytes = new Uint8Array(event.data);
        console.log("[WS] incoming message, bytes:", bytes.length);
        this.emit("message", bytes);
      }
    };

    ws.onerror = () => {
      if (this.ws !== ws) return;
      this.emit("error", new Error("WebSocket error"));
    };

    ws.onclose = (ev) => {
      if (this.ws !== ws) return;
      console.log("[WS] closed, code:", ev.code, "reason:", ev.reason, "intentional:", this.intentionalClose);
      this.cleanup();
      if (!this.intentionalClose) {
        this.scheduleReconnect();
      } else {
        this.setState("disconnected");
      }
    };
  }

  private scheduleReconnect(): void {
    this.setState("disconnected");
    const backoff = Math.min(
      INITIAL_BACKOFF_MS * Math.pow(BACKOFF_MULTIPLIER, this.reconnectAttempt),
      MAX_BACKOFF_MS
    );
    const jitter = backoff * (0.8 + Math.random() * 0.4);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempt++;
      this.doConnect();
    }, jitter);
  }

  private cleanup(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onerror = null;
      this.ws.onclose = null;
      if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
        this.ws.close();
      }
      this.ws = null;
    }
  }

  private setState(next: WsState): void {
    if (this.state === next) return;
    this.state = next;
    this.emit("state", next);
  }

  private emit<K extends keyof WsEventMap>(event: K, data: WsEventMap[K]): void {
    const set = this.listeners[event] as Set<WsListener<K>> | undefined;
    if (set) set.forEach((fn) => fn(data));
  }
}

export const novaWs = new NovaWebSocket();
