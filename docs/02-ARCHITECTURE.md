# Architecture — Микросервисная архитектура Nova

> Ревизия: **v2.0 (2026)** — 3M PCU, Zero-Trace Identity, Lazy Presence

---

## Высокоуровневая схема

```
                         ┌──────────────┐
                         │  Cloudflare  │
                         │  CDN / WAF   │
                         └──────┬───────┘
                                │
                    ┌───────────┤───────────┐
                    │                       │
             ┌──────▼──────┐        ┌───────▼───────┐
             │ OHTTP Relay │        │  API Gateway  │
             │ (отд. DC)   │        │   (Go/Envoy)  │
             └──────┬──────┘        └───────┬───────┘
                    │                       │
                    └───────────┬───────────┘
                                │
               ┌────────────────┼────────────────┐
               │                │                │
         ┌─────▼─────┐  ┌──────▼──────┐  ┌──────▼──────┐
         │  QUIC/WS   │  │   REST API  │  │    gRPC     │
         │  Gateway   │  │  (public)   │  │  (internal) │
         │(gnet/Rust) │  └──────┬──────┘  └──────┬──────┘
         └─────┬─────┘         │                │
               │               │                │
  ┌────────────┴───────────────┴────────────────┴──────────┐
  │                    NATS JetStream                       │
  │               (Event Bus / Message Broker)              │
  └──┬────┬────┬────┬────┬────┬────┬────┬────┬────┬───────┘
     │    │    │    │    │    │    │    │    │    │
     ▼    ▼    ▼    ▼    ▼    ▼    ▼    ▼    ▼    ▼
   Auth Chat User Group Media Push Pres. Search Anti  Key
   Svc  Svc  Svc  Svc   Svc  Svc  Svc   Svc   Spam  Svc
                                                (ZKP)
```

---

## Микросервисы — Перечень (12 сервисов)

### 1. API Gateway
**Ответственность:**
- Маршрутизация запросов
- Rate limiting (anonymous, proof-of-work based)
- Верификация JWT-токенов (подписанных Ed25519)
- TLS termination
- Request/Response трансформация
- OHTTP gateway endpoint

**Не делает:**
- Бизнес-логику
- Прямой доступ к БД

---

### 2. Auth Service
**Ответственность:**
- Регистрация через **BIP-39 Seed-фразу** (без phone/email)
- Challenge-response аутентификация (подпись nonce приватным ключом)
- Выдача/обновление JWT + Refresh tokens
- Управление сессиями (per-device)
- Верификация Proof-of-Work при регистрации (anti-spam)

**Поток регистрации (новый):**
```
1. Клиент генерирует 24-word Seed Phrase (BIP-39) локально
2. Из Seed → Master Key → Identity Key Pair (Ed25519)
3. Из Identity Key → User ID (SHA-256 fingerprint)
4. Клиент отправляет:
   - Public Identity Key
   - Signed Pre-Key bundle
   - Proof-of-Work (hashcash-style, ~5 сек работы CPU)
5. Auth Service:
   - Проверяет PoW
   - Сохраняет Public Key + Pre-Key bundle
   - Генерирует JWT (signed Ed25519 server key)
6. Клиент сохраняет Seed Phrase в Secure Enclave / KeyStore
```

**Хранилище:** PostgreSQL (public keys, sessions, pre-key bundles)
**Кэш:** DragonflyDB (nonce challenges, rate limits)

---

### 3. Key Service (НОВЫЙ)
**Ответственность:**
- Хранение и выдача public pre-key bundles
- Ротация Signed Pre-Keys (каждые 7 дней)
- Управление One-Time Pre-Keys (пул)
- Key Transparency log (Merkle Tree)
- Верификация Identity Key при смене устройства

**Хранилище:** PostgreSQL (key bundles), DragonflyDB (key cache)

---

### 4. User Service
**Ответственность:**
- Профиль пользователя (display_name, avatar, bio) — **без PII**
- Контакты и блок-лист (по public key fingerprint)
- Настройки приватности
- Поиск пользователей по display_name / fingerprint

**Хранилище:** PostgreSQL (без PII — нет phone, email)
**Кэш:** DragonflyDB (профили)

---

### 5. Chat Service (Core)
**Ответственность:**
- Создание/удаление чатов
- Приём/маршрутизация зашифрованных сообщений (blob-ы)
- История сообщений (зашифрованных)
- Прочитано/доставлено статусы
- Typing indicators

**Хранилище:** ScyllaDB (сообщения), PostgreSQL (метаданные чатов)
**Кэш:** DragonflyDB (последние сообщения, unread counts)

---

### 6. Group Service
**Ответственность:**
- Создание/управление группами
- Роли и права (admin, member, etc.)
- Инвайт-ссылки (анонимные, одноразовые)
- Модерация
- MLS group state management (для больших групп)

**Хранилище:** PostgreSQL
**Связь с Chat Service:** через NATS events

---

### 7. Media Service
**Ответственность:**
- Upload/download E2E-зашифрованных файлов
- Генерация тамбнейлов (на клиенте, не на сервере!)
- Управление квотами
- **Сервер не имеет ключей расшифровки медиа**

**Хранилище:** MinIO (encrypted blobs), PostgreSQL (метаданные)

---

### 8. Push Notification Service
**Ответственность:**
- Анонимные push-уведомления
- FCM/APNs через **промежуточный прокси** (чтобы не раскрывать device token серверу)
- Web Push (с encryption)
- Очередь уведомлений

**Примечание:** Push content — только "new message" сигнал, без preview (E2E encrypted).

**Хранилище:** PostgreSQL (encrypted device tokens)
**Очередь:** NATS

---

### 9. Presence Service — Lazy/Pull модель
**Ответственность:**
- Online/offline статусы
- Last seen
- Typing indicators

**ВАЖНО: переход с Push на Lazy/Pull модель**

**Проблема Push-модели при 3M PCU:**
```
Push: При каждом изменении статуса → уведомить всех подписчиков
  - Пользователь с 200 контактами → 200 push events при каждом online/offline
  - 3M users × 10 status changes/day × avg 50 subscribers = 1.5B events/day
  - Это лавинообразный трафик, который убьёт систему
```

**Решение: Lazy/Pull модель:**
```
1. Статус хранится в DragonflyDB (key: user_id, value: status, TTL: 5 min)
2. При открытии чата клиент ЗАПРАШИВАЕТ статус собеседника
3. Подписка на real-time статус только для ОТКРЫТЫХ чатов
4. При закрытии чата — отписка

Результат:
  - Одновременно открытых чатов на юзера: ~1-3
  - 3M users × 3 subscriptions = 9M active subscriptions (vs 150M+ при push)
  - Снижение трафика в ~15-20 раз
```

**Хранилище:** DragonflyDB (in-memory, TTL-based)

**API:**
```
GET  /presence/{user_id}          → текущий статус (poll)
WS   /presence/subscribe          → подписка на статусы открытых чатов
POST /presence/heartbeat          → обновление своего статуса (каждые 30 сек)
```

---

### 10. QUIC/WebSocket Gateway
**Ответственность:**
- Управление QUIC и WebSocket соединениями
- Аутентификация соединений (JWT verification)
- Роутинг сообщений к нужным клиентам
- Heartbeat / keepalive
- Reconnection handling
- **Sealed Sender routing** — маршрутизация без знания отправителя

**Архитектура для 3M PCU:**
```
Вариант A: 30 нод × 100K соединений = 3 000 000
  - Используя gorilla/websocket
  - Больше нод, проще каждая

Вариант B (выбран): 10 нод × 300K соединений = 3 000 000
  - Используя gnet (epoll-based, zero-copy)
  - Каждая нода:
    - RAM: ~12 GB (300K × ~40 KB/conn с zero-copy)
    - CPU: 8 cores
    - Network: 25 Gbps
  - Меньше нод = проще routing, меньше NATS fan-out overhead
```

**Ключевая метрика:** 1 нода = **300K соединений** (gnet/epoll).

---

### 11. Anti-Spam Service (ZKP-based) (НОВЫЙ)
**Ответственность:**
- Борьба со спамом **без деанонимизации**
- Верификация Zero-Knowledge Proofs от клиентов
- Proof-of-Work validation при регистрации
- Reputation scoring (анонимное, ZKP-based)

**Механизм:**
```
1. При регистрации клиент выполняет Proof-of-Work (~5 сек CPU)
2. Каждые 24 часа клиент получает "credential" (anonymous token)
3. При отправке сообщения клиент предоставляет ZK-proof:
   "Я имею валидный credential + мой rate < limit"
   Без раскрытия: кто я, когда зарегистрировался
4. При abuse: credential revocation (без раскрытия identity)
```

**Хранилище:** DragonflyDB (credential hashes, nullifiers)
**Библиотека:** gnark (Go ZKP framework)

---

### 12. Search Service
**Ответственность:**
- Поиск пользователей по display_name / key fingerprint
- Поиск групп/каналов (по публичным метаданным)
- **НЕ ищет по содержимому сообщений** (E2E encrypted)

**Хранилище:** Meilisearch

---

## Структура Go-сервиса (шаблон)

```
service-name/
├── cmd/
│   └── main.go              # Точка входа (< 50 строк)
├── internal/
│   ├── domain/              # Бизнес-сущности
│   │   ├── entity.go        # Структуры данных
│   │   └── repository.go    # Интерфейсы репозиториев
│   ├── usecase/             # Бизнес-логика
│   │   ├── send_message.go
│   │   └── get_history.go
│   ├── handler/             # HTTP/gRPC/WS обработчики
│   │   ├── http.go
│   │   └── grpc.go
│   ├── repository/          # Реализации репозиториев
│   │   ├── postgres.go
│   │   └── dragonfly.go
│   └── middleware/          # Middleware
│       ├── auth.go
│       └── ratelimit.go
├── pkg/                     # Shared utilities
│   └── crypto/
├── api/
│   └── proto/               # gRPC proto файлы
├── migrations/              # SQL миграции
├── config/
│   └── config.go            # Конфигурация
├── Dockerfile
└── Makefile
```

**Правила:**
- Каждый файл < 200-300 строк
- Один usecase = один файл
- Domain не зависит от infrastructure
- Handler знает только о usecase (через интерфейс)

---

## Потоки данных

### Регистрация (Zero-Trace)
```
1. Клиент генерирует Seed Phrase (24 слова, BIP-39) — ОФЛАЙН
2. Seed → PBKDF2 → Master Key → Identity Key Pair (Ed25519)
3. Клиент → OHTTP Relay → API Gateway → Auth Service:
   {
     public_key: "ed25519:...",
     signed_pre_key: { key, signature },
     one_time_pre_keys: [...100 keys],
     proof_of_work: "hashcash:..."
   }
4. Auth Service:
   a. Проверка PoW (достаточно ли работы)
   b. Проверка уникальности public_key
   c. Сохранение key bundle → PostgreSQL
   d. Генерация JWT → return to client
   e. Publish event → NATS "user.registered"
5. User Service:
   a. Создаёт профиль (display_name = "Anonymous", no PII)
```

### Отправка сообщения (Sealed Sender)
```
1. Client A шифрует сообщение для Client B (Signal Protocol)
2. Client A оборачивает в Sealed Sender envelope:
   {
     encrypted_for: "recipient_key_fingerprint",
     sealed_payload: <encrypted(sender_info + message)>
   }
   → Сервер видит ТОЛЬКО получателя, НЕ отправителя
3. Client A → OHTTP Relay → API Gateway → WS Gateway
4. WS Gateway → Chat Service (gRPC):
   a. Валидация envelope format (не содержимого!)
   b. Сохранение encrypted blob → ScyllaDB
   c. Publish event → NATS "chat.message.new"
5. WS Gateway(s) получают NATS event:
   a. Находят WS-соединение Client B по recipient fingerprint
   b. Доставляют sealed envelope Client B
6. Если Client B офлайн:
   a. Push Service → анонимный push "New message"
   b. При следующем подключении Client B получает из ScyllaDB
```

### Восстановление аккаунта (Multi-device)
```
1. Новое устройство: пользователь вводит 24-word Seed Phrase
2. Seed → тот же Master Key → тот же Identity Key Pair
3. Устройство → Auth Service: challenge-response
   a. Server sends nonce
   b. Client signs nonce with Identity Private Key
   c. Server verifies signature against stored Public Key
4. Новый Device Key Pair генерируется для устройства
5. Синхронизация чатов:
   a. Старое устройство шифрует chat keys для нового устройства
   b. Передача через E2E encrypted device-to-device channel
   c. Сервер НЕ имеет доступа к chat keys
```

---

## Service Mesh: Linkerd

### Почему Linkerd, а не Istio:

| Критерий | Istio | Linkerd |
|----------|-------|---------|
| Resource overhead | Высокий (Envoy sidecar) | **Минимальный** (micro-proxy) |
| Complexity | Сложная конфигурация | **Простая** |
| mTLS | Да | **Да** |
| Observability | Да (тяжёлый) | **Да (лёгкий)** |
| Latency overhead | ~2-5ms | **< 1ms** |
| CPU per sidecar | ~100m | **~10-20m** |

При 12 сервисах × N реплик — overhead Istio становится значительным.
Linkerd даёт mTLS + observability с минимальным footprint.

---

## Коммуникация между сервисами

| Тип | Протокол | Когда использовать |
|-----|----------|-------------------|
| Синхронный | gRPC (mTLS через Linkerd) | Когда нужен немедленный ответ |
| Асинхронный | NATS JetStream | Events, уведомления, фоновые задачи |
| Real-time | QUIC/WebSocket | Клиент ↔ Gateway |
| Privacy | OHTTP | Клиент → Relay → Gateway (разделение IP) |

**Правило:** Предпочитаем асинхронную коммуникацию. gRPC только когда без ответа нельзя продолжить.

---

## Решённые вопросы (v2.0)

| Вопрос | Решение |
|--------|---------|
| API Gateway | Go-based (свой) + Envoy как L7 proxy |
| Service Discovery | Kubernetes DNS |
| Service Mesh | Linkerd (не Istio) |
| Circuit Breaker | Встроенный в Linkerd |
| CQRS для Chat | Да — отдельный read path через DragonflyDB cache |
| Presence модель | Lazy/Pull (не Push) |
| Auth модель | BIP-39 Seed → Identity Key (без phone) |

## Открытые вопросы

1. **WS Gateway на Rust?** — Рассмотреть tokio + tungstenite для ещё большей производительности
2. **NATS Super Cluster** — нужен ли для multi-region?
3. **Rate limiting** — PoW параметры: сколько секунд работы CPU для регистрации?
