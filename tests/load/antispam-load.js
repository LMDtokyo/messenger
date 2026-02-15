import grpc from "k6/net/grpc";
import { check, sleep } from "k6";
import { Counter, Rate, Trend } from "k6/metrics";
import crypto from "k6/crypto";
import encoding from "k6/encoding";

const ANTISPAM_ADDR = __ENV.ANTISPAM_ADDR || "localhost:9093";
const PROTO_PATH = __ENV.PROTO_PATH || "../nova-backend/api/proto/antispam/antispam.proto";

const zkpVerifyDuration = new Trend("nova_zkp_verify_duration", true);
const powVerifyDuration = new Trend("nova_pow_verify_duration", true);
const zkpVerifyRate = new Rate("nova_zkp_verify_rate");
const powVerifyRate = new Rate("nova_pow_verify_rate");
const zkpErrors = new Counter("nova_zkp_errors");
const powErrors = new Counter("nova_pow_errors");

export const options = {
  scenarios: {
    pow_sustained: {
      executor: "constant-arrival-rate",
      rate: 200,
      duration: "60s",
      preAllocatedVUs: 50,
      exec: "testPoW",
    },
    pow_burst: {
      executor: "ramping-arrival-rate",
      startRate: 100,
      stages: [
        { duration: "20s", target: 2000 },
        { duration: "20s", target: 2000 },
        { duration: "20s", target: 100 },
      ],
      preAllocatedVUs: 200,
      exec: "testPoW",
      startTime: "70s",
    },
    zkp_sustained: {
      executor: "constant-arrival-rate",
      rate: 500,
      duration: "60s",
      preAllocatedVUs: 100,
      exec: "testZkpProof",
      startTime: "140s",
    },
  },
  thresholds: {
    nova_pow_verify_duration: ["p(95)<50"],
    nova_zkp_verify_duration: ["p(95)<200"],
    nova_pow_verify_rate: ["rate>0.95"],
    nova_zkp_verify_rate: ["rate>0.90"],
  },
};

const client = new grpc.Client();
client.load(["../nova-backend"], "api/proto/antispam/antispam.proto");

export function setup() {
  client.connect(ANTISPAM_ADDR, { plaintext: true, timeout: "5s" });
}

export function testPoW() {
  const nonce = encoding.b64encode(crypto.randomBytes(32));
  const isValid = Math.random() > 0.1;

  const req = {
    algorithm: "sha256",
    nonce,
    counter: isValid ? 42 : -1,
    difficulty: isValid ? 1 : 30,
  };

  const start = Date.now();
  const res = client.invoke("antispam.AntiSpamService/ValidatePoW", req);
  powVerifyDuration.add(Date.now() - start);

  const ok = check(res, {
    "PoW gRPC status OK": (r) => r && r.status === grpc.StatusOK,
  });

  if (!ok) {
    powErrors.add(1);
    powVerifyRate.add(false);
  } else {
    powVerifyRate.add(true);
  }
}

export function testZkpProof() {
  const proofData = encoding.b64encode(crypto.randomBytes(192));
  const nullifier = encoding.b64encode(crypto.randomBytes(32));
  const epochId = Math.floor(Date.now() / 60000).toString();
  const isValid = Math.random() > 0.2;

  const req = {
    proofData: isValid ? proofData : encoding.b64encode(crypto.randomBytes(10)),
    nullifier,
    epochId,
    rateLimit: 10,
  };

  const start = Date.now();
  const res = client.invoke("antispam.AntiSpamService/ValidateProof", req);
  zkpVerifyDuration.add(Date.now() - start);

  if (res.status === grpc.StatusOK) {
    zkpVerifyRate.add(true);
  } else if (res.status === grpc.StatusInvalidArgument) {
    zkpVerifyRate.add(!isValid);
    if (isValid) zkpErrors.add(1);
  } else {
    zkpErrors.add(1);
    zkpVerifyRate.add(false);
  }
}

export function teardown() {
  client.close();
}
