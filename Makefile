.PHONY: test-full test-backend test-e2e test-load report infra-up infra-down wasm-build

# --- Full QA Pipeline ---
test-full: test-backend test-e2e test-load report

# --- Backend Tests ---
test-backend:
	cd nova-backend && $(MAKE) test

# --- E2E Encryption Tests ---
test-e2e:
	cd nova-web && npx playwright test --config=tests/e2e/playwright.config.ts

# --- Load Tests (requires k6) ---
test-load: test-load-ws test-load-antispam

test-load-ws:
	mkdir -p test-results
	k6 run tests/load/ws-load.js --out json=test-results/ws-load.json

test-load-antispam:
	mkdir -p test-results
	k6 run tests/load/antispam-load.js --out json=test-results/antispam-load.json

# --- QA Report ---
report:
	npx tsx tests/reports/generate-report.ts

# --- WASM Build ---
wasm-build:
	cd nova-crypto-wasm && wasm-pack build --target web --out-dir ../nova-web/shared/wasm/nova-crypto --release

wasm-dev:
	cd nova-crypto-wasm && wasm-pack build --target web --out-dir ../nova-web/shared/wasm/nova-crypto --dev

# --- Infrastructure ---
infra-up:
	cd nova-backend && $(MAKE) docker-up

infra-down:
	cd nova-backend && $(MAKE) docker-down

# --- Web Dev ---
web-dev:
	cd nova-web && npm run dev

web-build:
	cd nova-web && npm run build

# --- Monitoring ---
monitoring-apply:
	kubectl apply -f nova-backend/deploy/monitoring/service-monitors.yaml
	kubectl apply -f nova-backend/deploy/monitoring/grafana-dashboards.yaml
	kubectl apply -f nova-backend/deploy/monitoring/grafana-dashboards-qa.yaml

# --- Clean ---
clean:
	rm -rf test-results
	rm -rf nova-web/test-results
