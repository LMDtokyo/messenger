import ws from "k6/ws";
import { check, sleep } from "k6";
import { Counter, Trend } from "k6/metrics";
import http from "k6/http";
import crypto from "k6/crypto";
import encoding from "k6/encoding";

const API_URL = __ENV.TEST_API_URL || "http://localhost:8080";
const WS_URL = __ENV.TEST_WS_URL || "ws://localhost:9080";

const msgLatency = new Trend("nova_msg_latency", true);
const authDuration = new Trend("nova_ws_auth_duration", true);
const msgSent = new Counter("nova_ws_msgs_sent");
const msgReceived = new Counter("nova_ws_msgs_received");
const connectErrors = new Counter("nova_ws_connect_errors");

export const options = {
  scenarios: {
    ws_connections: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "30s", target: 1000 },
        { duration: "60s", target: 10000 },
        { duration: "120s", target: 10000 },
        { duration: "30s", target: 0 },
      ],
    },
  },
  thresholds: {
    ws_connecting: ["p(95)<500"],
    nova_msg_latency: ["p(99)<100"],
    nova_ws_msgs_sent: ["count>100000"],
    nova_ws_connect_errors: ["count<500"],
  },
};

function registerTestUser() {
  const seed = crypto.randomBytes(32);
  const signedPreKey = crypto.randomBytes(32);
  const fakeSig = crypto.randomBytes(64);
  const powNonce = crypto.randomBytes(32);

  const payload = {
    keyBundle: {
      identityKey: encoding.b64encode(seed),
      signedPreKey: {
        key: encoding.b64encode(signedPreKey),
        signature: encoding.b64encode(fakeSig),
        keyId: 1,
      },
      oneTimePreKeys: [],
    },
    proofOfWork: {
      algorithm: "sha256",
      nonce: encoding.b64encode(powNonce),
      counter: 0,
      difficulty: 1,
    },
    device: {
      deviceId: `k6-${__VU}-${__ITER}`,
      deviceName: "k6 Load Test",
    },
  };

  const res = http.post(`${API_URL}/v1/auth/register`, JSON.stringify(payload), {
    headers: { "Content-Type": "application/json" },
    timeout: "10s",
  });

  if (res.status !== 200) return null;
  const body = JSON.parse(res.body);
  return body.tokens.accessToken;
}

export default function () {
  const token = registerTestUser();
  if (!token) {
    connectErrors.add(1);
    sleep(1);
    return;
  }

  const authStart = Date.now();

  const res = ws.connect(WS_URL, {}, function (socket) {
    let authenticated = false;

    socket.on("open", () => {
      socket.send(token);
    });

    socket.on("message", (data) => {
      if (!authenticated) {
        try {
          const resp = JSON.parse(data);
          if (resp.status === "ok") {
            authenticated = true;
            authDuration.add(Date.now() - authStart);
          } else {
            connectErrors.add(1);
            socket.close();
            return;
          }
        } catch {
          connectErrors.add(1);
          socket.close();
          return;
        }
      } else {
        msgReceived.add(1);
        if (data instanceof ArrayBuffer && data.byteLength >= 8) {
          const view = new DataView(data);
          const sendTime = Number(view.getBigUint64(0, false));
          if (sendTime > 0) {
            msgLatency.add(Date.now() - sendTime);
          }
        }
      }
    });

    socket.on("error", () => {
      connectErrors.add(1);
    });

    socket.setTimeout(() => {
      socket.close();
    }, 120_000);

    const sendInterval = socket.setInterval(() => {
      if (!authenticated) return;
      const payload = new ArrayBuffer(256);
      const view = new DataView(payload);
      view.setBigUint64(0, BigInt(Date.now()), false);
      socket.sendBinary(payload);
      msgSent.add(1);
    }, 2000);
  });

  check(res, {
    "WS status 101": (r) => r && r.status === 101,
  });
}
