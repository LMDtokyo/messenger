# Nova Messenger — Backend

Backend infrastructure for Nova Messenger. 12 Go microservices, Clean Architecture, Zero-Trace Identity.

## Prerequisites

- Go 1.22+
- Docker & Docker Compose
- protoc + protoc-gen-go + protoc-gen-go-grpc
- golang-migrate CLI

## Quick Start

```bash
# Start infrastructure
make docker-up

# Generate JWT keys
make generate-keys

# Run PostgreSQL migrations
export POSTGRES_URL="postgres://nova:nova@localhost:5432/nova?sslmode=disable"
make migrate-up

# Apply ScyllaDB schema (wait ~30s for cluster to form)
make scylla-schema

# Generate gRPC code from proto
make proto

# Build all services
make build

# Run Auth Service
make run-auth
```

## Project Structure

```
nova-backend/
├── api/proto/         gRPC service definitions
├── cmd/               Service entry points (12 services)
│   ├── auth/          Authentication (challenge-response, JWT)
│   ├── gateway/       API Gateway (routing, rate limiting)
│   ├── keyservice/    Pre-key bundle management
│   ├── user/          Profiles, contacts
│   ├── chat/          Message routing, history
│   ├── group/         Group management, MLS
│   ├── media/         Encrypted file storage
│   ├── push/          Anonymous push notifications
│   ├── presence/      Online status (Lazy/Pull model)
│   ├── wsgateway/     WebSocket/QUIC connections
│   ├── antispam/      ZKP-based anti-spam
│   └── search/        Metadata search
├── internal/          Private service code
│   └── auth/          Auth service implementation
│       ├── domain/    Entities & repository interfaces
│       ├── usecase/   Business logic
│       ├── handler/   gRPC handlers
│       └── repository/ PostgreSQL & DragonflyDB
├── pkg/               Shared packages
│   ├── logger/        Structured JSON logging + PII sanitizer
│   └── crypto/        Ed25519 verification, PoW validation
├── migrations/        PostgreSQL migrations
└── schema/            ScyllaDB CQL schemas
```

## Infrastructure (docker-compose)

| Service       | Port  | Purpose                    |
|---------------|-------|----------------------------|
| PostgreSQL 16 | 5432  | Users, sessions, keys      |
| ScyllaDB ×3   | 9042-44 | Messages (write-heavy)   |
| DragonflyDB   | 6379  | Presence, challenges, cache|
| NATS JetStream| 4222  | Event bus                  |

## Architecture

See `../docs/` for full documentation (v2.2):
- 00-PROJECT-OVERVIEW
- 01-TECH-STACK
- 02-ARCHITECTURE
- 03-SECURITY
- 04-SCALABILITY
