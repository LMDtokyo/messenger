# 07 — Internal Security Architecture

## 1. ZKP Anti-Spam (Rate Limiting Nullifier)

### Circuit Design
The RLN circuit (`pkg/zkp/circuit.go`) proves two statements:
1. **Rate limit compliance**: `Counter ≤ RateLimit` — user hasn't exceeded message quota
2. **Nullifier correctness**: `Nullifier = MiMC(IdentitySecret, EpochID)` — deterministic per identity per epoch

Public inputs: `Nullifier`, `EpochID`. Private inputs: `IdentitySecret`, `Counter`, `RateLimit`.

### Epoch Model
- Epoch duration: **1 hour** (`EpochID = unix_timestamp / 3600`)
- Accepted epochs: current ± 1 (clock skew tolerance)
- Nullifier TTL in DragonflyDB: **65 minutes** (epoch + grace period)

### Anti-Replay
Each ZK proof produces a deterministic `Nullifier` per identity per epoch. The server stores used nullifiers in DragonflyDB (`nullifier:{hex}` → SET with TTL). Duplicate nullifiers are rejected with `ErrNullifierReused`.

### Verification Flow
```
Client → ValidateProof(proof, nullifier, epoch_id)
  1. Check epoch ±1 validity
  2. groth16.Verify(proof, vk, public_witness)
  3. Check nullifier not in DragonflyDB
  4. Store nullifier with TTL
  5. Return verdict (allowed/denied)
```

### Key Management
- **Trusted Setup**: `make generate-zkp-keys` → `keys/zkp_pk.bin`, `keys/zkp_vk.bin`
- Proving key (pk): distributed to clients for proof generation
- Verifying key (vk): loaded by Anti-Spam service at startup
- Curve: **BN254** (128-bit security, ~200ms proof generation)

## 2. Proof-of-Work (Registration)

SHA-256 based PoW for registration throttling (`pkg/crypto/challenge.go`):
- Server generates 32-byte nonce
- Client finds `counter` where `SHA256(nonce || counter)` has `N` leading zero bits
- Difficulty adjustable per load (default: 20 bits ≈ 1s on modern hardware)

## 3. Linkerd mTLS (Service Mesh)

### Topology
All services in `nova-backend` namespace with `linkerd.io/inject: enabled`.
Default inbound policy: `all-authenticated` (deny unauthenticated traffic).

### Access Matrix

| Target      | Allowed Callers        |
|-------------|------------------------|
| auth        | gateway, wsgateway     |
| chat        | wsgateway, gateway     |
| antispam    | chat, gateway          |
| presence    | wsgateway, gateway     |
| media       | chat, gateway          |
| keyservice  | auth, chat             |

### Implementation
- `deploy/linkerd/namespace.yaml` — namespace with injection annotation
- `deploy/linkerd/servers.yaml` — Server CRDs per service (port 9090, gRPC)
- `deploy/linkerd/authz.yaml` — AuthorizationPolicy + MeshTLSAuthentication per service

### Certificate Rotation
Linkerd automatically rotates mTLS certificates (24h default). No manual certificate management required.

## 4. Media Privacy

### Presigned URL Architecture
File content never passes through application servers:
1. `RequestUpload` → server returns presigned PUT URL (5 min TTL)
2. Client uploads directly to MinIO via presigned URL
3. `ConfirmUpload` → server verifies object exists, records metadata
4. `RequestDownload` → server returns presigned GET URL (1 hour TTL)

### Encrypted Hashes
Media files are end-to-end encrypted by clients. The server stores only:
- `encrypted_hash` (client-provided, opaque to server)
- `size_bytes` (verified via MinIO StatObject)
- `content_type` (client-declared, not validated)

No filenames, no thumbnails, no content inspection.

### Quota System
- Default: 5 GiB per user fingerprint
- Tracked in PostgreSQL (`media_quotas` table)
- Incremented on `ConfirmUpload`, decremented on `DeleteMedia`
- `GREATEST(0, used - N)` prevents negative values

## 5. Logging Policy

All services follow zero-trace logging:
- **NEVER** log: message content, identity secrets, proof data, file content
- **ALLOWED** to log: operation names, error codes, durations, media_id, epoch_id
- Log level configurable via `LOG_LEVEL` environment variable

## 6. Key Files

| File | Purpose |
|------|---------|
| `keys/jwt_ed25519.pem` | JWT signing key (Ed25519) |
| `keys/jwt_ed25519.pub` | JWT verification key |
| `keys/zkp_pk.bin` | ZKP Proving Key (client-side) |
| `keys/zkp_vk.bin` | ZKP Verifying Key (server-side) |
