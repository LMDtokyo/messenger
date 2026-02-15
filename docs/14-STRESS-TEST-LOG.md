# 14. Stress Test Log — System Stability Verification v1.0

**Дата:** 2026-02-11
**Автор:** Senior Security Auditor & QA Lead
**Scope:** Go Backend + Next.js Frontend
**Контекст:** Проверка стабильности после аудита v1.0 (13-SYSTEM-WIDE-AUDIT.md)

---

## 1. Тесты

### Test 1: Race Condition — Optimistic Locking (Contacts)

| Параметр | Значение |
|----------|----------|
| **Category** | Data Integrity |
| **Severity** | HIGH |
| **Vulnerability** | Concurrent UPDATE без version check → lost update |
| **Fix** | Optimistic Locking: `version` column + `WHERE version=$N` |
| **Test File** | `internal/user/repository/postgres_contacts_test.go` |
| **Status** | IMPLEMENTED |

**Что проверяется:**
- `TestUpsert_NewContact_GetsVersion1` — INSERT получает version=1
- `TestUpsert_SequentialUpdate_IncrementsVersion` — UPDATE v1→v2
- `TestUpsert_RaceCondition_OptimisticLock` — 2 горутины, sync.WaitGroup, один контакт: ровно 1 success + 1 `ErrVersionConflict`
- `TestUpsert_WrongVersion_Returns_ErrVersionConflict` — неверная version → error

**Изменения в production коде:**
- `migrations/postgres/000004_add_contacts_version.up.sql` — ALTER TABLE
- `internal/user/domain/entity.go` — добавлено поле `Version int`
- `internal/user/domain/repository.go` — добавлен `ErrVersionConflict`
- `internal/user/repository/postgres_contacts.go` — разделение Insert/Update, WHERE version=$N

---

### Test 2: ScyllaDB Deep Clean Verifier

| Параметр | Значение |
|----------|----------|
| **Category** | Data Integrity |
| **Severity** | HIGH |
| **Vulnerability** | Orphaned `delivery_status` после DELETE message → metadata leak |
| **Fix** | Cascade DELETE проверен аудитом (13-AUDIT #3) |
| **Test File** | `internal/chat/repository/scylladb_deepclean_test.go` |
| **Status** | IMPLEMENTED |

**Что проверяется:**
- `TestDelete_DeepClean_MessagesAndDeliveryStatus` — COUNT=0 в обеих таблицах после Delete()
- `TestDelete_MultipleRecipients_AllCleaned` — 3 delivery_status записи для разных recipient → все удалены
- `TestDelete_NoOrphanedSenderData` — 2 сообщения от одного sender, удаление первого не затрагивает второе

**Изменения в production коде:** Нет (проверка существующего fix из аудита)

---

### Test 3: JWT Replay Attack — Session Binding

| Параметр | Значение |
|----------|----------|
| **Category** | Authentication |
| **Severity** | CRITICAL |
| **Vulnerability** | Valid JWT с подменённым device_id → доступ к чужим сессиям |
| **Fix** | `SessionChecker` callback в `Authenticate()` — привязка JWT к active session |
| **Test File** | `pkg/jwtutil/grpc_test.go` |
| **Status** | IMPLEMENTED |

**Что проверяется:**
- `TestAuthenticate_ValidSession` — JWT dev="dev-1", checker=true → success
- `TestAuthenticate_ReplayAttack_DeviceMismatch` — JWT dev="dev-1", checker expects "dev-2" → Unauthenticated
- `TestAuthenticate_NilChecker_SkipsValidation` — nil checker → backward compat
- `TestAuthenticate_RevokedSession` — checker always false → Unauthenticated
- `TestAuthenticate_TamperedDeviceID` — JWT dev="dev-stolen", known devices=["dev-1"] → Unauthenticated
- `TestAuthenticate_EmptyDeviceID` — пустой dev → Unauthenticated
- `TestAuthenticate_MissingMetadata` — нет metadata → Unauthenticated

**Изменения в production коде:**
- `pkg/jwtutil/grpc.go` — `SessionChecker` type + 3-й параметр в `Authenticate()`
- `internal/chat/handler/grpc.go` — передача `nil` checker
- `internal/user/handler/grpc.go` — передача `nil` checker
- `internal/auth/domain/repository.go` — `ExistsByDevice()` в SessionRepository
- `internal/auth/repository/postgres.go` — реализация ExistsByDevice

---

### Test 4: Memory Corruption Check (Sanitize + Crypto)

| Параметр | Значение |
|----------|----------|
| **Category** | Memory Safety |
| **Severity** | MEDIUM |
| **Vulnerability** | >1MB strings → OOM / regex catastrophic backtracking |
| **Fix** | Проверка: `sanitizeText` regex и `Uint8Array` аллокация корректны |
| **Test File** | `shared/lib/sanitize.test.ts`, `shared/workers/crypto-memory.test.ts` |
| **Status** | IMPLEMENTED |

**sanitize.test.ts — Что проверяется:**
- 1MB clean string → длина сохраняется
- 1MB с control chars (каждый 1024-й) → все удалены
- 1MB only bidi chars → result.length = 0
- 10 итераций 1MB → heap growth < 50MB
- Mixed control/bidi/zwsp → только clean символы остаются
- sanitizeDisplayName → truncation at 32
- truncateText → ellipsis at boundary

**crypto-memory.test.ts — Что проверяется:**
- 1MB Uint8Array allocation → no throw
- 10MB boundary allocation → fill + verify
- 5x 2MB allocations → all succeed
- 1MB round-trip fill + byte-by-byte verify
- 20x 5MB allocations → no OOM

**Изменения в production коде:** Нет (чистые тесты)

---

### Test 5: Delta Sync Integrity — pendingSync

| Параметр | Значение |
|----------|----------|
| **Category** | Data Integrity |
| **Severity** | HIGH |
| **Vulnerability** | Server sync перезаписывает unACKed local changes → data loss |
| **Fix** | `pendingSync` flag в StoredContact, skip перезаписи если true |
| **Test File** | `shared/stores/contacts-store.test.ts` |
| **Status** | IMPLEMENTED |

**Что проверяется:**
- `pendingSync contact NOT overwritten by server sync` — local name "Local", server returns "Server OLD" → "Local" сохраняется
- `non-pending contact IS overwritten by server sync` — pendingSync=false → server data wins
- `pendingSync cleared after API ACK` → pendingSync true→false
- `server delete does NOT remove pendingSync contact` — deletedFingerprints не удаляет pending контакт

**Изменения в production коде:**
- `shared/lib/db.ts` — `pendingSync?: boolean` в StoredContact
- `shared/stores/contacts-store.ts` — pendingSync в addContact/updateContact/syncWithServer

---

## 2. Summary Table

| # | Test | Category | Severity | Type | Files |
|---|------|----------|----------|------|-------|
| 1 | Race Condition (Contacts) | Data Integrity | HIGH | Integration | postgres_contacts_test.go |
| 2 | ScyllaDB Deep Clean | Data Integrity | HIGH | Integration | scylladb_deepclean_test.go |
| 3 | JWT Replay Attack | Authentication | CRITICAL | Unit | grpc_test.go |
| 4 | Memory Corruption (Sanitize) | Memory Safety | MEDIUM | Unit | sanitize.test.ts |
| 5 | Memory Corruption (Crypto) | Memory Safety | MEDIUM | Unit | crypto-memory.test.ts |
| 6 | Delta Sync Integrity | Data Integrity | HIGH | Unit | contacts-store.test.ts |

---

## 3. Команды запуска

```bash
# Backend unit tests (JWT Replay Attack)
cd nova-backend && go test ./pkg/jwtutil/... -v -race -count=1

# Backend integration tests (Race Condition + ScyllaDB Deep Clean)
# Требуется Docker для testcontainers
cd nova-backend && go test -tags=integration ./internal/user/repository/... ./internal/chat/repository/... -v -race -count=1 -timeout=300s

# Frontend unit tests (Memory + Delta Sync)
cd nova-web && npm install && npx vitest run
```

---

## 4. CI/CD Integration

```yaml
# GitHub Actions example
stress-tests:
  runs-on: ubuntu-latest
  services:
    docker:
      image: docker:dind
  steps:
    - uses: actions/checkout@v4
    - uses: actions/setup-go@v5
      with:
        go-version: "1.23"
    - uses: actions/setup-node@v4
      with:
        node-version: "22"

    - name: Backend unit tests
      run: cd nova-backend && go test ./pkg/jwtutil/... -v -race -count=1

    - name: Backend integration tests
      run: cd nova-backend && go test -tags=integration ./internal/user/repository/... ./internal/chat/repository/... -v -race -count=1 -timeout=300s

    - name: Frontend install
      run: cd nova-web && npm install

    - name: Frontend unit tests
      run: cd nova-web && npx vitest run
```

---

## 5. Production Changes Summary

| # | File | Change |
|---|------|--------|
| 1 | `migrations/postgres/000004_add_contacts_version.up.sql` | NEW: version column |
| 2 | `internal/user/domain/entity.go` | +1 line: Version field |
| 3 | `internal/user/domain/repository.go` | +3 lines: ErrVersionConflict |
| 4 | `internal/user/repository/postgres_contacts.go` | Rewrite: optimistic lock |
| 5 | `pkg/jwtutil/grpc.go` | SessionChecker + session validation |
| 6 | `internal/chat/handler/grpc.go` | nil checker (backward compat) |
| 7 | `internal/user/handler/grpc.go` | nil checker (backward compat) |
| 8 | `internal/auth/domain/repository.go` | ExistsByDevice interface method |
| 9 | `internal/auth/repository/postgres.go` | ExistsByDevice implementation |
| 10 | `nova-web/shared/lib/db.ts` | pendingSync field |
| 11 | `nova-web/shared/stores/contacts-store.ts` | pendingSync logic |
