# Tech Stack — Обсуждение и выбор

> Ревизия: **v2.2 (2026)** — адаптировано под 3M PCU, Zero-Trace Identity, SSR/SEO (Next.js 15)

---

## Backend

### Язык: Go (Golang)
**Почему Go:**
- Нативная поддержка конкурентности (goroutines) — критично для **3M** соединений
- Один goroutine ≈ 2-8 KB памяти (vs ~1 MB на поток в Java/C#)
- 3M goroutines ≈ 6-24 GB RAM — реалистично на кластере из нескольких серверов
- Компилируется в один бинарник — простой деплой
- Строгая типизация — меньше runtime ошибок
- Отличная stdlib для HTTP, crypto, networking
- Используется в production: Telegram (частично), Docker, Kubernetes, CockroachDB

**Альтернативы которые рассмотрели:**
| Язык | Плюсы | Минусы | Вердикт |
|------|-------|--------|---------|
| Rust | Максимальная производительность, безопасность памяти | Крутая кривая обучения, медленная разработка | Используем для crypto-ядра и WS Gateway |
| Node.js | Быстрый прототип, огромная экосистема | Single-threaded, CPU-bound задачи проблема | Не подходит для 3M conn |
| Java/Kotlin | Зрелая экосистема, Netty | Высокое потребление памяти, JVM overhead | Тяжело для нашего масштаба |
| Elixir | BEAM VM, отличная конкурентность | Маленькое комьюнити, сложно нанять | Риск для команды |

**Решение:** Go для бизнес-сервисов + Rust для performance-critical компонентов (WebSocket Gateway, crypto).

---

## Транспорт: QUIC/HTTP3 + WebSocket + gRPC

### QUIC/HTTP3 — основной протокол для мобильных клиентов
**Почему QUIC обязателен для 3M PCU:**
- **0-RTT handshake** — мгновенное переподключение при смене сети (Wi-Fi → LTE)
- **Мультиплексирование** без head-of-line blocking (в отличие от HTTP/2)
- **Connection migration** — соединение не рвётся при смене IP (критично для мобильных)
- **Встроенное шифрование** (TLS 1.3 интегрирован в протокол)
- **Лучшая работа в плохих сетях** — congestion control оптимизирован
- Библиотека: **quic-go** (Go) / **quinn** (Rust)

### WebSocket — fallback для клиентов без QUIC-поддержки
- Двунаправленная связь через TCP
- Библиотека: **gnet** (zero-copy, epoll-based) — не gorilla/websocket
- Используется только как fallback, когда QUIC недоступен

### gRPC — для межсервисной коммуникации
- Protocol Buffers — компактная бинарная сериализация
- Строгие контракты через `.proto` файлы
- Streaming поддержка
- Автогенерация клиентов

---

## WebSocket Gateway: Zero-Copy архитектура

### Библиотека: gnet (epoll/kqueue-based)
**Почему не gorilla/websocket или nhooyr/websocket:**

| Критерий | gorilla/websocket | gnet (epoll-based) |
|----------|------------------|--------------------|
| Модель | 1 goroutine/conn | Event loop (epoll) |
| RAM на 1M conn | ~8 GB | ~2-3 GB |
| RAM на 3M conn | ~24 GB (нереально на 1 ноду) | ~6-9 GB |
| Throughput | ~100K msg/sec | ~500K+ msg/sec |
| Zero-copy | Нет | Да |
| Syscalls | Много (per-goroutine) | Минимум (batch) |

**gnet** использует epoll/kqueue напрямую, что критично при 3M соединений:
- **Zero-copy reads** — данные не копируются из kernel space
- **Event-driven** — один event loop на ядро CPU, не goroutine per connection
- **300K+ соединений на ноду** — реалистично (vs 100K у gorilla)

**Альтернативы:** `eio` (Rust), `tokio` (Rust) — для Rust-based WS Gateway.

---

## База данных

### Основная: PostgreSQL
**Почему:**
- ACID транзакции — для профилей, групп, public keys
- Мощные индексы (B-tree, GIN, BRIN)
- Partitioning из коробки
- Расширения: pg_crypto
- **Без PII** — в таблице users нет phone/email, только public_key + display_name

### Сообщения: ScyllaDB (совместима с Cassandra)
**Почему отдельная БД для сообщений:**
- Сообщения — 80%+ всех записей
- ScyllaDB написана на C++ (vs Java у Cassandra) — x10 лучший latency
- Линейное горизонтальное масштабирование
- Оптимизирована под write-heavy нагрузку
- **Multi-Datacenter Replication** — для 3M PCU нужен multi-region
- Модель данных: partition by chat_id, clustering by timestamp

**Альтернативы:**
| БД | Плюсы | Минусы | Вердикт |
|----|-------|--------|---------|
| MongoDB | Гибкая схема | Нет ACID для транзакций | Не для критичных данных |
| CockroachDB | Distributed SQL | Высокий latency на запись | Не для real-time чата |
| Cassandra | Масштабируемость | Java, высокий latency | ScyllaDB лучше |
| FoundationDB | Apple production | Сложная модель данных | Рассмотреть позже |

---

## Кэширование: DragonflyDB

### Почему DragonflyDB вместо Redis Cluster:

| Критерий | Redis Cluster | DragonflyDB |
|----------|--------------|-------------|
| Архитектура | Single-threaded (per shard) | **Multi-threaded** |
| Throughput (1 node) | ~100K ops/sec | **~4M ops/sec** |
| RAM efficiency | Baseline | **~30% меньше RAM** |
| 3M presence keys | 6+ nodes needed | **1-2 nodes достаточно** |
| API совместимость | Родной | **100% Redis-compatible** |
| Clustering | Сложная настройка | Встроенный sharding |
| Snapshot performance | Может блокировать | Non-blocking |

**DragonflyDB** — drop-in замена Redis с x25-x40 лучшим throughput на один сервер.
Для 3M статусов присутствия + кэш сессий — это критическое преимущество.

**Зачем:**
- Сессии пользователей (3M concurrent)
- Online/offline статусы (presence) — 3M keys
- Rate limiting (анонимный, на базе proof-of-work)
- Кэш последних сообщений
- Pub/Sub для real-time уведомлений между инстансами
- Bloom filters для Anti-Spam (ZKP-based)

---

## Message Broker: NATS JetStream

**Почему NATS, а не Kafka:**
| Критерий | NATS JetStream | Apache Kafka |
|----------|---------------|--------------|
| Latency | < 1ms | 2-10ms |
| Сложность настройки | Низкая | Высокая |
| Потребление ресурсов | Минимальное | Тяжёлый (JVM) |
| At-least-once delivery | Да | Да |
| Ordering | Per-subject | Per-partition |
| Операционная сложность | Один бинарник | ZooKeeper/KRaft + brokers |

NATS с запасом выдерживает ~10M msg/sec на ноду — при 3M PCU и ~42K msg/sec пику — запас x200+.

---

## Object Storage: MinIO (S3-compatible)

**Для хранения:**
- E2E зашифрованные медиа (фото, видео, аудио)
- Файлы
- Аватары (зашифрованные)
- Превью / тамбнейлы

**Почему MinIO:**
- S3-совместимый API
- Self-hosted — полный контроль (критично для анонимности)
- Erasure coding для надёжности
- Горизонтальное масштабирование
- **Multi-site replication** для geo-distributed storage

---

## Search: Meilisearch

**Для:**
- Поиск по сообщениям (клиент-сайд, по расшифрованным данным)
- Поиск пользователей по display_name / public key fingerprint
- Поиск в группах/каналах

**Примечание:** Серверный поиск работает только по незашифрованным метаданным. Полнотекстовый поиск по сообщениям — на клиенте (т.к. E2E).

---

## Криптографические библиотеки

### ZKP (Zero-Knowledge Proofs) — для анонимного Anti-Spam

| Библиотека | Язык | Применение |
|-----------|------|-----------|
| **gnark** | Go | ZK-SNARK circuits для proof-of-membership |
| **bellman** | Rust | ZK-SNARK для crypto-intensive ops |
| **semaphore** | Solidity/Go | Анонимное голосование и membership proofs |

**Зачем ZKP:**
- **Anti-Spam без деанонимизации** — пользователь доказывает, что он "реальный" (прошёл rate limit период), не раскрывая identity
- **Anonymous credentials** — ZK-proof что аккаунту > 24 часа, без раскрытия identity key
- **Group membership** — доказательство членства в группе без раскрытия кто именно

### BIP-39 / Key Derivation

| Библиотека | Язык | Применение |
|-----------|------|-----------|
| **btcsuite/btcutil** | Go | BIP-39 seed phrase generation |
| **bip39** | Rust | Мнемоника на клиенте |
| **libsignal** | Rust/C | Signal Protocol (X3DH + Double Ratchet) |
| **age** | Go | Шифрование backup данных |

### OHTTP (Oblivious HTTP)

| Библиотека | Язык | Применение |
|-----------|------|-----------|
| **ohttp-go** | Go | OHTTP relay/gateway implementation |
| **hpke** | Go/Rust | Hybrid Public Key Encryption для OHTTP |

---

## Web Framework: Next.js 15 (App Router)

### Почему Next.js 15 вместо React SPA (Vite)

| Критерий | React SPA (Vite) | Next.js 15 (App Router) |
|----------|-----------------|-------------------------|
| SEO | Нет (CSR only) | **Полноценный SSR/SSG** |
| First Contentful Paint | ~1.5-3s (JS bundle → render) | **< 500ms** (Streaming SSR) |
| Публичные страницы | Невозможно индексировать | **Server Components** (zero JS) |
| Гибридный рендеринг | Нет | **Server + Client Components** |
| Streaming | Нет | **React Suspense + Streaming SSR** |
| Image optimization | Ручная | **next/image** (automatic) |
| Code splitting | Ручная (lazy) | **Automatic per-route** |

**Решение:** Next.js 15 App Router — гибридный рендеринг для SEO публичных страниц + полностью клиентское крипто-ядро.

### Гибридный рендеринг: Server vs Client Components

```
КРИТИЧЕСКОЕ ПРАВИЛО:
  Криптографические операции — ИСКЛЮЧИТЕЛЬНО в Client Components.
  Приватные ключи НИКОГДА не покидают браузер.
  Серверные компоненты НЕ имеют доступа к Web Crypto API, WASM, IndexedDB.

Разделение:

┌─────────────────────────────────────────────────────────────────┐
│  SERVER COMPONENTS (RSC) — рендерятся на сервере                │
│  ✅ Допустимо:                                                  │
│    - Layout оболочка (sidebar, navigation, panels)              │
│    - Публичные страницы: /about, /download, /privacy-policy    │
│    - Список чатов (метаданные: display_name, avatar, timestamp)│
│    - Профили пользователей (публичные данные)                   │
│    - SEO metadata (generateMetadata)                            │
│    - Static landing page                                        │
│                                                                 │
│  ❌ ЗАПРЕЩЕНО:                                                  │
│    - Доступ к Seed Phrase / Identity Key                        │
│    - Signal Protocol операции                                   │
│    - Расшифровка сообщений                                      │
│    - Доступ к IndexedDB                                         │
│    - Web Crypto API / WASM                                      │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  CLIENT COMPONENTS ("use client") — рендерятся в браузере       │
│  ✅ Обязательно на клиенте:                                     │
│    - BIP-39 Seed Phrase генерация / ввод                        │
│    - Signal Protocol: X3DH, Double Ratchet, Sealed Sender       │
│    - libsignal-client WASM                                      │
│    - Расшифровка / отображение сообщений (OffscreenCanvas)     │
│    - ZKP proof generation (gnark WASM)                          │
│    - Virtual Keyboard                                           │
│    - Panic Button logic                                         │
│    - WebSocket / QUIC connection management                     │
│    - IndexedDB (Dexie.js) — encrypted local store              │
│    - Zustand state management                                   │
└─────────────────────────────────────────────────────────────────┘
```

### SSR + OHTTP: Анонимный серверный рендеринг

```
ВАЖНО: SSR-запросы НЕ должны раскрывать IP пользователя.

Стандартный SSR:
  Client → Next.js Server → DB → HTML → Client
  Проблема: Next.js Server видит IP клиента

Анонимный SSR через OHTTP:
  Client → OHTTP Relay → Next.js Server → DB → HTML → OHTTP Relay → Client
  Next.js Server видит IP OHTTP Relay, НЕ клиента

Реализация:
  1. Публичные страницы (/about, /download) — обычный SSR (нет PII)
  2. Аутентифицированные страницы (/chat, /settings):
     - Клиент отправляет запрос через OHTTP Relay
     - Next.js middleware проверяет JWT (не IP)
     - Server Components получают только public metadata
     - Все E2E-зашифрованные данные → Client Components

  3. Конфигурация Next.js:
     // next.config.ts
     headers: [{ 'X-Forwarded-For': 'REDACTED' }]  // strip IP from logs
     // middleware.ts: JWT verification, OHTTP-compatible routing

  4. Логирование:
     - Access logs: БЕЗ IP-адресов
     - Request ID: анонимизированный (не привязан к сессии)
```

### Streaming SSR + Suspense — мгновенный UI при 3M PCU

```
Проблема: При 3M PCU серверу нужно рендерить тысячи страниц/sec.
Streaming SSR снижает TTFB до минимума.

Архитектура:

  1. Shell-first rendering:
     Server → [HTML shell: layout + sidebar] → flush to client (< 100ms)
            → [Chat list placeholder]        → Suspense boundary
            → [Chat messages placeholder]    → Suspense boundary

  2. Streaming заполнение:
     Server → [Chat metadata loaded]  → stream into Suspense slot
     Client → [Messages decrypted]    → Client Component hydration

  3. Пример маршрута /chat/[id]:
     // app/chat/[id]/page.tsx (Server Component)
     export default function ChatPage({ params }) {
       return (
         <ChatLayout>
           <Suspense fallback={<ChatListSkeleton />}>
             <ChatList />          {/* Server: metadata only */}
           </Suspense>
           <Suspense fallback={<MessagesSkeleton />}>
             <MessagesView />      {/* Client: decrypt + OffscreenCanvas */}
           </Suspense>
           <Suspense fallback={<DetailSkeleton />}>
             <ContactDetail />     {/* Server: public profile */}
           </Suspense>
         </ChatLayout>
       );
     }

  4. Метрики:
     - TTFB (shell): < 100ms
     - FCP (sidebar + skeletons): < 300ms
     - TTI (chat hydrated + WS connected): < 1.5s
     - Полная загрузка + расшифровка: < 3s
```

### SEO: Metadata API

```
Индексируемые страницы (Server Components):
  /                   — Landing page
  /about              — О проекте
  /download           — Скачать клиенты
  /privacy-policy     — Политика приватности
  /security           — Модель безопасности
  /groups/public/[id] — Публичные группы/каналы (только метаданные)

НЕ индексируемые (Client Components, require auth):
  /chat/*             — Чаты (E2E encrypted)
  /settings/*         — Настройки
  /seed/*             — Seed Phrase management

// app/layout.tsx
export const metadata: Metadata = {
  title: 'Nova — Anonymous Messenger',
  description: 'Zero-trace encrypted messaging. No phone. No email. No trace.',
  openGraph: { ... },
  robots: { index: true, follow: true },
};

// app/chat/layout.tsx
export const metadata: Metadata = {
  robots: { index: false, follow: false },  // Запрет индексации чатов
};
```

---

## Frontend Performance: OffscreenCanvas + Web Workers

### OffscreenCanvas — рендеринг чат-интерфейса

**Почему OffscreenCanvas для MessageList:**
- **Anti-extension protection** — текст в canvas недоступен для DOM-парсинга расширениями
- **Off-main-thread rendering** — вся отрисовка в Web Worker, main thread свободен
- **60 FPS** — стабильная производительность даже при 10K+ сообщений
- **Anti-scraping** — программное извлечение текста невозможно без OCR

| Критерий | DOM Rendering | OffscreenCanvas (Worker) |
|----------|--------------|--------------------------|
| Extension access | Полный доступ к тексту | Недоступен |
| Thread | Main thread (блокирует UI) | Отдельный Worker thread |
| FPS при 10K msg | Падение до ~15-30 FPS | Стабильные 60 FPS |
| Memory (10K msg) | ~200 MB DOM nodes | ~50 MB canvas buffer |
| Text selection | Нативная | Кастомная (hit-testing) |

**API:**
- `canvas.transferControlToOffscreen()` — передача canvas в Worker
- `OffscreenCanvas` — рендеринг без доступа к DOM
- `FontFace API` — загрузка шрифтов в Worker context

### Web Workers — изоляция вычислений

**Применение Web Workers в Nova:**

| Worker | Задача | Обоснование |
|--------|--------|-------------|
| **Render Worker** | OffscreenCanvas рендеринг MessageList | Изоляция от main thread |
| **Crypto Worker** | Signal Protocol операции (WASM) | Тяжёлые crypto-операции не блокируют UI |
| **ZKP Worker** | Генерация Zero-Knowledge Proofs | gnark/bellman WASM — CPU-intensive |
| **Storage Worker** | IndexedDB операции (Dexie.js) | Async I/O без блокировки |

**Архитектура Worker Pool (Client Components only):**
```
Next.js Client Hydration (Browser)
  │
  ├── Render Worker     → OffscreenCanvas (chat messages)
  ├── Crypto Worker     → libsignal WASM (encrypt/decrypt)
  ├── ZKP Worker        → gnark WASM (proof generation)
  └── Storage Worker    → IndexedDB (message persistence)

Коммуникация: postMessage() + Transferable Objects (ArrayBuffer)
SharedArrayBuffer НЕ используется (security: Spectre mitigation)
Workers инициализируются ТОЛЬКО после client-side hydration (не при SSR)
```

---

## Мобильные клиенты

### Android: Kotlin + Jetpack Compose
### iOS: Swift + SwiftUI
### Web: Next.js 15 (App Router) + TypeScript
### Desktop: Tauri (Rust + Web)

**Почему нативные:**
- Прямой доступ к **Secure Enclave / KeyStore** для хранения приватных ключей
- Нативные crypto-библиотеки (libsignal-client)
- Лучшая интеграция с OS (push, background key rotation)
- Signal и Telegram используют нативные клиенты
- **QUIC** — нативная поддержка (Cronet на Android, Network.framework на iOS)

---

## Infrastructure

| Компонент | Технология |
|-----------|-----------|
| Контейнеризация | Docker |
| Оркестрация | Kubernetes (K8s) |
| Service Mesh | **Linkerd** (легче Istio, достаточен для mTLS) |
| CI/CD | GitHub Actions |
| Мониторинг | Prometheus + Grafana |
| Логирование | Loki + Promtail (**без PII в логах**) |
| Трейсинг | Jaeger (**с анонимизацией trace ID**) |
| DNS/CDN | Cloudflare |
| SSL | Let's Encrypt / Cloudflare |
| OHTTP Relay | Отдельный relay-сервер (другой провайдер) |

---

## Сводная таблица стека

| Слой | Технология | Обоснование |
|------|-----------|-------------|
| Backend | **Go + Rust** | Go для бизнес-логики, Rust для WS Gateway + crypto |
| Transport (mobile) | **QUIC/HTTP3** | 0-RTT, connection migration, лучше в плохих сетях |
| Transport (fallback) | **WebSocket (gnet)** | Zero-copy, epoll-based, 300K conn/node |
| Transport (internal) | **gRPC** | Межсервисная связь |
| Primary DB | **PostgreSQL** | ACID, надёжность, без PII |
| Messages DB | **ScyllaDB** | Write-heavy, multi-DC replication |
| Cache | **DragonflyDB** | x25 throughput vs Redis, 3M presence keys |
| Broker | **NATS JetStream** | Low-latency messaging |
| Storage | **MinIO** | S3-compatible, self-hosted, multi-site |
| Search | **Meilisearch** | Лёгкий full-text (только метаданные) |
| ZKP | **gnark / bellman** | Анонимный anti-spam, proof-of-membership |
| Crypto | **libsignal + BIP-39** | E2E + seed-based identity |
| Privacy | **OHTTP** | Разделение IP и запроса |
| Mobile | **Kotlin / Swift** | Нативный доступ к Secure Enclave |
| Web | **Next.js 15 (App Router) + TypeScript** | SSR/SEO + Client-side crypto isolation |
| Web Rendering | **OffscreenCanvas + Web Workers** | Anti-extension, off-main-thread, 60 FPS |
| Desktop | **Tauri** | Лёгкий, Rust-based, безопасный |
| Service Mesh | **Linkerd** | Легковесный mTLS |
| Infra | **K8s + Docker** | Стандарт индустрии |

---

## Решённые вопросы (v2.0)

| Вопрос | Решение | Обоснование |
|--------|---------|-------------|
| Go vs Rust | Go + Rust (гибрид) | Rust для WS Gateway и crypto, Go для остального |
| Redis vs DragonflyDB | **DragonflyDB** | x25 throughput, критично для 3M presence |
| QUIC/HTTP3 | **Да, основной** | Обязателен для мобильных при 3M PCU |
| WebSocket library | **gnet (epoll-based)** | Zero-copy, 300K conn/node |
| Регистрация | **BIP-39 Seed-фраза** | Полная анонимность, без телефона |
| Anti-spam без телефона | **ZKP (gnark)** | Proof-of-membership без деанонимизации |
| Service Mesh | **Linkerd** (не Istio) | Легче, меньше overhead |
| Chat rendering | **OffscreenCanvas** | Anti-extension + off-main-thread FPS |
| Frontend Workers | **Web Workers (4 pool)** | Render, Crypto, ZKP, Storage — изоляция от main thread |
| Web Framework | **Next.js 15 (App Router)** | SSR/SEO для публичных страниц, Streaming SSR, Suspense |
| SSR Privacy | **OHTTP-compatible SSR** | Аутентифицированные SSR-запросы через OHTTP Relay |
| Rendering split | **Server + Client Components** | Crypto — ТОЛЬКО Client Components, layout — Server |

## Открытые вопросы

1. **NATS** vs **Kafka** — остаётся ли NATS при 3M PCU? (Предварительно: да, запас x200)
2. **Meilisearch** — достаточен ли при 15M пользователей или переход на Elasticsearch?
3. **Multi-region** — NATS Super Cluster или отдельные кластеры с bridge?
4. **Edge Runtime** — использовать ли Next.js Edge Runtime для SSR ближе к пользователю?
