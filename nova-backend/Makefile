.PHONY: proto build test lint docker-up docker-down migrate-up migrate-down generate-keys generate-zkp-keys

SERVICES := gateway auth keyservice user chat group media push presence wsgateway antispam search backup

# --- Proto ---
proto:
	protoc -I . \
		--go_out=. --go_opt=paths=source_relative \
		--go-grpc_out=. --go-grpc_opt=paths=source_relative \
		api/proto/auth/*.proto \
		api/proto/chat/*.proto \
		api/proto/presence/*.proto \
		api/proto/antispam/*.proto \
		api/proto/keys/*.proto \
		api/proto/media/*.proto \
		api/proto/user/*.proto \
		api/proto/bot/*.proto \
		api/proto/backup/*.proto

# --- Build ---
build:
	@for svc in $(SERVICES); do \
		echo "building $$svc..."; \
		go build -o bin/$$svc ./cmd/$$svc; \
	done

build-%:
	go build -o bin/$* ./cmd/$*

# --- Test ---
test:
	go test ./... -race -cover -count=1

test-pkg:
	go test ./pkg/... -race -cover -v

# --- Lint ---
lint:
	golangci-lint run ./...

# --- Docker ---
docker-up:
	docker-compose up -d

docker-down:
	docker-compose down -v

docker-logs:
	docker-compose logs -f

# --- Migrations ---
migrate-up:
	migrate -path migrations/postgres -database "$(POSTGRES_URL)" up

migrate-down:
	migrate -path migrations/postgres -database "$(POSTGRES_URL)" down 1

# --- ScyllaDB Schema ---
scylla-schema:
	docker exec -i scylla-node1 cqlsh < schema/scylladb/messages.cql

# --- JWT Keys ---
generate-keys:
	mkdir -p keys
	openssl genpkey -algorithm Ed25519 -out keys/jwt_ed25519.pem
	openssl pkey -in keys/jwt_ed25519.pem -pubout -out keys/jwt_ed25519.pub

# --- ZKP Keys ---
generate-zkp-keys:
	mkdir -p keys
	go run ./cmd/zkpsetup

# --- Run ---
run-%:
	go run ./cmd/$*
