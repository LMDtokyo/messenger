# 13. System-Wide Security & Performance Audit Report v1.0

**Дата:** 2026-02-11
**Scope:** Go Backend (12 микросервисов) + Next.js Frontend + Rust Gateway (WASM)
**Контекст:** Финальный аудит после глобальной миграции бизнес-логики на бэкенд

---

## 1. JWT Integrity

### 1.1 Algorithm Validation (HIGH → FIXED)
- **Файл:** `pkg/jwtutil/validator.go`
- **Проблема:** В `jwt.Parse()` отсутствовал явный `jwt.WithValidMethods()`. Хотя проверка `*jwt.SigningMethodEd25519` в keyfunc существовала, defense-in-depth требует двойной проверки.
- **Исправление:** Добавлен `jwt.WithValidMethods([]string{"EdDSA"})` в вызов `jwt.Parse()`.

### 1.2 Device ID Validation (HIGH → FIXED)
- **Файл:** `pkg/jwtutil/grpc.go`
- **Проблема:** Claim `dev` (device_id) извлекался но не валидировался. Пустой `dev` позволяет работать с украденным токеном без привязки к устройству.
- **Исправление:** Добавлена проверка `dev == ""` → `codes.Unauthenticated`.

---

## 2. ScyllaDB Consistency

### 2.1 Cascade Delete (HIGH → FIXED)
- **Файл:** `internal/chat/repository/scylladb.go`
- **Проблема:** `Delete()` удалял записи только из таблицы `messages`. Записи в `delivery_status` оставались (orphaned data = потенциальная утечка метаданных).
- **Исправление:** Добавлен каскадный DELETE из `delivery_status` по `chat_id + message_id` (Quorum consistency).

### 2.2 Insert Consistency — OK
- Все INSERT операции используют `gocql.Quorum` — корректно для RF=3.

### 2.3 Read Consistency — OK
- History/Search используют `gocql.One` — допустимо для чтения сообщений (eventual consistency приемлема).

---

## 3. Frontend Delta-Sync

### 3.1 Contacts Store (HIGH → FIXED)
- **Файл:** `nova-web/shared/stores/contacts-store.ts`
- **Проблема:** Контакты хранились ТОЛЬКО в IndexedDB. При входе с нового устройства — пустой список контактов.
- **Исправление:**
  - Offline-first: загрузка из IndexedDB, затем `syncWithServer()` в фоне
  - `addContact/removeContact/updateContact` → синхронизация с сервером через API
  - `syncWithServer()` — дельта-синхронизация по `lastSyncAt`, обработка `deletedFingerprints`

### 3.2 Settings Store (HIGH → FIXED)
- **Файл:** `nova-web/shared/stores/settings-store.ts`
- **Проблема:** Настройки хранились ТОЛЬКО в localStorage (zustand persist). Потеря при очистке кэша.
- **Исправление:**
  - Каждый setter теперь вызывает debounced `saveSettings()` (300ms batching)
  - `syncFromServer()` — загрузка настроек с сервера (server = source of truth)
  - Удалён `verifiedContacts` (дублировал `contact.verified`)

### 3.3 API Client (HIGH → FIXED)
- **Файл:** `nova-web/shared/lib/api.ts`
- **Проблема:** Отсутствовали API-методы для contacts/settings endpoints.
- **Исправление:** Добавлена секция `user:` с 7 методами + типы `ContactDTO`, `SettingsDTO`.

### 3.4 User Profile Migration (MEDIUM → FIXED)
- **Файл:** `nova-web/app/(app)/chat/[id]/user-profile.tsx`
- **Проблема:** Использовал `verifiedContacts` из settings-store (удалён).
- **Исправление:** Мигрирован на `contact.verified` из contacts-store + `updateContact()`.

---

## 4. SQL Transaction Safety

### 4.1 PostgreSQL Contacts — ON CONFLICT
- **Файл:** `internal/user/repository/postgres_contacts.go`
- **Статус:** OK — `INSERT ON CONFLICT DO UPDATE` обеспечивает атомарный upsert. Soft-delete через `SET deleted=true, updated_at=now()`.

### 4.2 PostgreSQL Settings — ON CONFLICT
- **Файл:** `internal/user/repository/postgres_settings.go`
- **Статус:** OK — Upsert 20 полей через `ON CONFLICT (user_id) DO UPDATE`. Fallback на `DefaultSettings()` при `pgx.ErrNoRows`.

### 4.3 PostgreSQL Media — Transactions
- **Файл:** `internal/media/repository/postgres_media.go`
- **Статус:** OK — Quota operations используют `SELECT FOR UPDATE` + `BEGIN/COMMIT`.

---

## 5. Production Readiness

### 5.1 gRPC Reflection (CRITICAL → FIXED)
- **Файлы:** `cmd/presence/main.go`, `cmd/media/main.go`, `cmd/antispam/main.go`
- **Проблема:** `reflection.Register(srv)` вызывался безусловно. В production раскрывает все proto-определения сервиса.
- **Исправление:** Обёрнуто в `if os.Getenv("ENV") != "prod"`.

### 5.2 KeyService Error Leaks (CRITICAL → FIXED)
- **Файл:** `internal/keyservice/handler/grpc.go`
- **Проблема:** `UploadBundle`, `GetBundle`, `DeleteKeys` возвращали `err.Error()` клиенту — утечка внутренних ошибок БД.
- **Исправление:** Добавлена `mapKeyError()` — маппинг domain errors → gRPC codes. Default → `codes.Internal, "internal error"`.

### 5.3 CORS Origin Reflection (CRITICAL → FIXED)
- **Файл:** `internal/apigateway/gateway.go`
- **Проблема:** CORS отражал любой Origin из запроса. Позволяет cross-origin атаки с произвольного домена.
- **Исправление:** Whitelist origins из `CORS_ORIGINS` env (default: `http://localhost:3000`). Только разрешённые origins получают CORS-заголовки.

### 5.4 Rate Limiting Coverage (HIGH → FIXED)
- **Файл:** `internal/apigateway/ratelimit.go`
- **Проблема:** 15+ endpoints без rate limiting (auth/refresh, sessions, keys, presence, media, user/contacts GET/DELETE/PUT, user/settings GET).
- **Исправление:** Добавлены правила для ВСЕХ 25 endpoints. Критические: `auth/delete` (3/час), `auth/register` (3/час), `chat/send` (100/мин).

### 5.5 Debug IP Logging (HIGH → FIXED)
- **Файл:** `internal/gateway/handler/http_server.go:72`
- **Проблема:** `zap.String("remote", r.RemoteAddr)` — логирование IP-адреса клиента в debug-логах. Нарушает Zero-Trace принцип.
- **Исправление:** Удалён `r.RemoteAddr` из лога. Оставлен только `s.log.Debug("ws connected")`.

### 5.6 WS Key Logging (MEDIUM → FIXED)
- **Файл:** `internal/gateway/handler/upgrade.go:47`
- **Проблема:** Логирование `ws_key` и `accept_key` — лишняя информация в логах.
- **Исправление:** Заменено на `s.log.Debug("ws upgrade")` без дополнительных полей.

### 5.7 Logger Sanitizer Gaps (MEDIUM → FIXED)
- **Файл:** `pkg/logger/sanitizer.go`
- **Проблема:** `redactKeys` не включал token-related ключи (`token`, `refresh_token`, `access_token`, `authorization`, `bearer`, `remote`).
- **Исправление:** Добавлены 6 ключей в `redactKeys` map.

### 5.8 Presence Keepalive (MEDIUM → FIXED)
- **Файл:** `cmd/presence/main.go`
- **Проблема:** `grpc.NewServer()` без keepalive параметров. Zombie-соединения не закрываются.
- **Исправление:** Добавлены `KeepaliveParams` и `EnforcementPolicy` идентичные auth/chat/user сервисам.

---

## 6. Summary Table

| # | Finding | Severity | Status | File(s) |
|---|---------|----------|--------|---------|
| 1 | JWT missing `WithValidMethods` | HIGH | FIXED | `pkg/jwtutil/validator.go` |
| 2 | JWT empty device_id allowed | HIGH | FIXED | `pkg/jwtutil/grpc.go` |
| 3 | ScyllaDB orphaned delivery_status | HIGH | FIXED | `internal/chat/repository/scylladb.go` |
| 4 | Contacts no server sync | HIGH | FIXED | `nova-web/shared/stores/contacts-store.ts` |
| 5 | Settings no server sync | HIGH | FIXED | `nova-web/shared/stores/settings-store.ts` |
| 6 | API client missing user methods | HIGH | FIXED | `nova-web/shared/lib/api.ts` |
| 7 | gRPC reflection in production (x3) | CRITICAL | FIXED | `cmd/presence,media,antispam/main.go` |
| 8 | KeyService raw error leaks | CRITICAL | FIXED | `internal/keyservice/handler/grpc.go` |
| 9 | CORS reflects any origin | CRITICAL | FIXED | `internal/apigateway/gateway.go` |
| 10 | 15+ endpoints no rate limit | HIGH | FIXED | `internal/apigateway/ratelimit.go` |
| 11 | WS gateway logs client IP | HIGH | FIXED | `internal/gateway/handler/http_server.go` |
| 12 | WS upgrade logs key material | MEDIUM | FIXED | `internal/gateway/handler/upgrade.go` |
| 13 | Sanitizer missing token keys | MEDIUM | FIXED | `pkg/logger/sanitizer.go` |
| 14 | Presence no keepalive | MEDIUM | FIXED | `cmd/presence/main.go` |
| 15 | verifiedContacts duplication | MEDIUM | FIXED | `nova-web/stores/settings-store.ts` |
| 16 | In-memory rate limiter | LOW | DEFERRED | `internal/apigateway/ratelimit.go` |

**Total:** 5 CRITICAL, 4 HIGH, 6 MEDIUM, 1 LOW → **15 FIXED, 1 DEFERRED**

---

## 7. Recommendations for Future

1. **Rate Limiter → DragonflyDB:** Текущий in-memory limiter не переживает restart и не работает в multi-instance. Мигрировать на DragonflyDB sliding window (DEFERRED #16).
2. **gRPC Interceptor для Error Mapping:** Создать единый `UnaryServerInterceptor` который маппит все domain-ошибки → gRPC status codes. Предотвратит повторение паттерна `mapError()` в каждом handler.
3. **CORS Dynamic Reload:** Рассмотреть hot-reload CORS origins без рестарта сервиса (через config file watcher или env polling).
4. **Audit Logging:** Добавить structured audit trail для критических операций (delete account, delete keys, revoke sessions) с retention policy.
5. **ScyllaDB Batch Delete:** Текущие каскадные DELETE — последовательные. При масштабе рассмотреть Batch Statements для атомарности.
6. **Frontend Sync Retry:** Добавить exponential backoff для retry синхронизации контактов/настроек при network errors.
