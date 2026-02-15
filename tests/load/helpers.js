import crypto from "k6/crypto";
import encoding from "k6/encoding";

const API_URL = __ENV.TEST_API_URL || "http://localhost:8080";

export function generateTestIdentity() {
  const seed = crypto.randomBytes(32);
  const hash = crypto.sha256(seed, "binary");
  const fingerprint = encoding.b64encode(hash).slice(0, 16);

  return {
    seed,
    publicKey: seed,
    fingerprint,
    deviceId: `k6-${fingerprint.slice(0, 8)}`,
  };
}

export function solvePoW(nonce, difficulty) {
  const buf = new Uint8Array(nonce.length + 8);
  buf.set(new Uint8Array(nonce), 0);

  for (let counter = 0; counter < 0x7fffffff; counter++) {
    const view = new DataView(buf.buffer);
    view.setUint32(nonce.length, 0, false);
    view.setUint32(nonce.length + 4, counter, false);

    const hash = crypto.sha256(buf.buffer, "binary");
    const bytes = new Uint8Array(hash);

    let zeros = 0;
    for (const b of bytes) {
      if (b === 0) { zeros += 8; continue; }
      zeros += Math.clz32(b) - 24;
      break;
    }
    if (zeros >= difficulty) return counter;
  }
  throw new Error("PoW: max iterations");
}

export function buildRegisterPayload(identity) {
  const signedPreKey = crypto.randomBytes(32);
  const fakeSig = crypto.randomBytes(64);

  return {
    keyBundle: {
      identityKey: encoding.b64encode(identity.publicKey),
      signedPreKey: {
        key: encoding.b64encode(signedPreKey),
        signature: encoding.b64encode(fakeSig),
        keyId: 1,
      },
      oneTimePreKeys: [],
    },
    proofOfWork: {
      algorithm: "sha256",
      nonce: encoding.b64encode(crypto.randomBytes(32)),
      counter: 0,
      difficulty: 1,
    },
    device: {
      deviceId: identity.deviceId,
      deviceName: "k6 Load Test",
    },
  };
}

export function registerAndGetToken(identity) {
  const payload = buildRegisterPayload(identity);
  const res = http.post(`${API_URL}/v1/auth/register`, JSON.stringify(payload), {
    headers: { "Content-Type": "application/json" },
  });

  if (res.status !== 200) {
    throw new Error(`Register failed: ${res.status} ${res.body}`);
  }

  const body = JSON.parse(res.body);
  return body.tokens.accessToken;
}

export function buildAuthHeaders(token) {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export function randomPayload(size) {
  return crypto.randomBytes(size);
}

import http from "k6/http";

export function setupUser() {
  const identity = generateTestIdentity();
  const token = registerAndGetToken(identity);
  return { identity, token };
}
