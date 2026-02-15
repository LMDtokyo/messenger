# 10. Infrastructure Hardening

**Версия:** 1.0
**Дата:** 2026-02-11
**Статус:** Реализовано

---

## 1. Rate Limiting (API Gateway)

### Проблема
API Gateway (15 маршрутов) не имел ограничений на частоту запросов. Злоумышленник мог:
- Brute-force регистрацию для заполнения базы фейковыми аккаунтами
- DDoS challenge-эндпоинт для истощения entropy pool
- Спам сообщениями через POST /v1/chat/send

### Решение
Файл: `internal/apigateway/ratelimit.go`

Sliding Window Rate Limiter на уровне Gateway middleware:

| Endpoint | Лимит | Окно |
|----------|-------|------|
| POST /v1/auth/register | 3 | 1 час |
| POST /v1/auth/challenge | 6 | 1 мин |
| POST /v1/auth/verify | 6 | 1 мин |
| POST /v1/chat/send | 100 | 1 мин |

**Механизм:**
- Ключ: `clientIP + "|" + route pattern`
- Sliding window: хранит timestamps каждого хита, удаляет expired
- Lock-free read path (sync.RWMutex), lock на запись
- Background cleanup goroutine каждые 5 минут удаляет stale buckets (>1 час без активности)
- Ответ 429 Too Many Requests с заголовком `Retry-After: 10`

**Почему не Token Bucket:**
Sliding window точнее для burst-контроля на коротких окнах. Token Bucket допускает burst до полного bucket size, что неприемлемо для auth-эндпоинтов.

**Почему не Redis/DragonflyDB:**
Gateway — единственная точка входа. In-memory rate limiter достаточен при 1 инстансе Gateway. При горизонтальном масштабировании Gateway переходим на DragonflyDB backend.

---

## 2. Metadata Isolation (Zero-Knowledge Networking)

### Проблема
HTTP-запросы через reverse proxy (OHTTP Relay, Cloudflare) содержат заголовки с реальным IP клиента:
- `X-Real-IP`, `X-Forwarded-For`, `True-Client-IP`, `CF-Connecting-IP`

Эти заголовки могли утечь в gRPC metadata, логи микросервисов или error traces.

### Решение
Файл: `internal/apigateway/metadata.go`

Middleware `stripMetadata` удаляет 8 заголовков до обработки любого хендлера:

```
X-Real-IP, X-Forwarded-For, X-Forwarded-Host, X-Forwarded-Proto,
True-Client-IP, CF-Connecting-IP, X-Client-IP, Forwarded
```

**Цепочка middleware:**
```
stripMetadata → rateLimiter → cors → mux (handlers)
```

**grpcCtx() уже безопасен:** передаёт только `Authorization` header в gRPC metadata. Никакие другие заголовки не форвардятся в микросервисы.

---

## 3. Clock Drift Sync

### Проблема
Клиент и сервер могут иметь разницу во времени (clock drift). Это приводит к:
- Отклонению подписей с timestamps (replay protection)
- Некорректному вычислению `expiresAt` для токенов
- Ошибкам challenge verification (nonce expiry)

### Решение

**Backend (api.ts):**
- Каждый HTTP-ответ содержит `Date` header (стандарт HTTP)
- Функция `syncClock()` вычисляет `serverTimeDelta = serverTime - Date.now()`
- Экспорт `getServerTimeDelta()` и `serverNow()` для использования в crypto

**Frontend (auth-store.ts):**
- Поле `serverTimeDelta: number` в AuthState
- Фиксируется после register/login: `getServerTimeDelta()`
- Обнуляется при logout
- Персистится в localStorage для восстановления при reload

**Использование:**
```typescript
import { serverNow } from "@shared/lib/api";
const timestamp = serverNow(); // Date.now() + delta
```

---

## 4. Worker Message Shield

### Проблема
Web Worker (`crypto.worker.ts`) принимал любые сообщения через `self.onmessage`. Атакующий код (XSS, browser extension) мог:
- Отправить `DERIVE_KEYS` с произвольной seed phrase
- Вызвать `SIGN` для подписи произвольных данных
- Экспортировать криптографические сессии через `EXPORT_SESSION`

### Решение

**crypto-bridge.ts (main thread):**
1. При создании Worker генерируется `workerToken = crypto.randomUUID()`
2. Первое сообщение — `{ type: "WORKER_INIT", _token: workerToken }`
3. Все последующие запросы содержат `{ ...request, _token: workerToken }`
4. При `clearKeys()` (terminate worker) токен обнуляется

**crypto.worker.ts:**
1. Первое сообщение с `type: "WORKER_INIT"` фиксирует токен (`_validToken`)
2. Повторный INIT игнорируется (токен неизменяем)
3. Все последующие сообщения проверяют `_token === _validToken`
4. Невалидный токен → ответ `{ type: "ERROR", error: "Unauthorized" }`

**Модель угрозы:** Токен живёт в замыкании crypto-bridge.ts. Атакующий код не может получить его без доступа к модулю. Прямая отправка сообщений в Worker без токена отклоняется.

---

## 5. SQL Injection Audit

### Результат: PASS

Все 9 репозиториев проверены:

| Файл | Хранилище | Статус |
|------|-----------|--------|
| auth/repository/postgres.go | PostgreSQL | $1-$5 параметры |
| auth/repository/dragonfly.go | DragonflyDB | Redis API, нет SQL |
| keyservice/repository/postgres.go | PostgreSQL | $1-$4, транзакции |
| chat/repository/scylladb.go | ScyllaDB | CQL bound values (?) |
| media/repository/postgres.go | PostgreSQL | $1-$8 параметры |
| media/repository/minio.go | MinIO | Object Storage SDK |
| presence/repository/dragonfly.go | DragonflyDB | Redis API |
| antispam/repository/dragonfly.go | DragonflyDB | Redis API |
| gateway/repository/dragonfly.go | DragonflyDB | Redis API |

**Ноль** случаев строковой конкатенации в SQL/CQL запросах.

---

## Файлы

| Файл | Действие | Строк |
|------|----------|-------|
| `internal/apigateway/ratelimit.go` | NEW | 108 |
| `internal/apigateway/metadata.go` | NEW | 21 |
| `internal/apigateway/gateway.go` | EDIT | +8 |
| `nova-web/shared/lib/api.ts` | EDIT | +15 |
| `nova-web/shared/stores/auth-store.ts` | EDIT | +5 |
| `nova-web/shared/workers/crypto.worker.ts` | EDIT | +12 |
| `nova-web/shared/workers/crypto-bridge.ts` | EDIT | +5 |
