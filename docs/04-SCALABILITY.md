# Scalability — План масштабирования на 3 000 000 пользователей

> Ревизия: **v2.0 (2026)** — пересчитано под 3M PCU, DragonflyDB, Multi-Cluster ScyllaDB

---

## Целевые метрики

| Метрика | Цель |
|---------|------|
| Одновременные подключения (PCU) | **3 000 000** |
| Зарегистрированные пользователи | 15 000 000 |
| DAU | 5 000 000 |
| Сообщений в секунду (средний) | **~14 000** |
| Сообщений в секунду (пик, x3) | **~42 000** |
| Latency доставки сообщения | < 100ms (P99) |
| Latency API запросов | < 50ms (P95) |
| Uptime | 99.95% (< 4.38 часов downtime / год) |
| Storage growth (text) | ~42 TB / год |
| Storage growth (media) | **~2.2 PB / год** |

---

## Расчёт нагрузки

### Пользователи:
```
Total registered:       15 000 000
Daily active (DAU):      5 000 000
Peak concurrent (PCU):   3 000 000
Average concurrent:      1 500 000
```

### Сообщения:
```
Сообщений/день/юзер (DAU):            40
Total сообщений/день:          200 000 000
Средний rate:                  ~2 300 msg/sec
Peak (x3):                     ~6 900 msg/sec

С учётом fan-out (группы, multi-device):
  Средний fan-out множитель:   ×2 (1-to-1) — ×10 (группы)
  Weighted average:            ×6
  Effective msg/sec (peak):    ~42 000 msg/sec
```

### Хранение:
```
Среднее сообщение (encrypted blob):     ~1.5 KB
Text storage/день:              200M × 1.5 KB = ~300 GB/день
Text storage/год:               ~110 TB

Медиа:
  Юзеров с медиа/день:         30% от DAU = 1 500 000
  Среднее медиа/юзер/день:     4 MB (сжатые, зашифрованные)
  Media storage/день:           1.5M × 4 MB = ~6 TB/день
  Media storage/год:            ~2.2 PB

Total storage/год:              ~2.3 PB
```

---

## Стратегия масштабирования по компонентам

### 1. QUIC/WebSocket Gateway — самый критичный компонент

**Проблема:** 3M одновременных соединений

**Решение (gnet/epoll-based, zero-copy):**
```
10 нод × 300K соединений = 3 000 000

Каждая нода (gnet architecture):
- RAM: ~12 GB (300K connections × ~40 KB/conn zero-copy)
- CPU: 8 cores (1 event loop per core)
- Network: 25 Gbps
- OS tuning: net.core.somaxconn=65535, ulimit=500000

Сравнение с gorilla/websocket:
- gorilla: 30 нод × 100K = 3M (1 goroutine/conn, ~80 KB/conn)
- gnet:    10 нод × 300K = 3M (event loop, ~40 KB/conn)
- Экономия: 20 серверов (!!!)
```

**Horizontal scaling:**
```
                    Load Balancer (L4, QUIC-aware)
                   ┌───────┬───────┬───────┐
                   │       │       │       │
                WS-GW-1 WS-GW-2 ... WS-GW-10
                (300K)  (300K)      (300K)
                   │       │         │
                   └───────┤─────────┘
                        NATS
              (targeted delivery, не fan-out)
```

**Оптимизация NATS fan-out:**
```
Проблема: при fan-out все 10 GW получают event → 9 из 10 отбрасывают.
При 42K msg/sec → 420K NATS messages (×10 amplification).

Решение: Connection Registry в DragonflyDB
  - Key: user_fingerprint → Value: gateway_node_id
  - Chat Service определяет целевой GW и публикует в subject:
    "gateway.{node_id}.deliver" вместо "gateway.*.deliver"
  - Amplification: ×1 вместо ×10
  - Trade-off: дополнительный lookup в DragonflyDB (~0.1ms)
```

---

### 2. Chat Service

**Проблема:** 42K msg/sec на пике (с fan-out)

**Решение:**
```
Write path:
  Client → WS GW → Chat Service (10 instances) → ScyllaDB

Read path:
  Client → WS GW → Chat Service → DragonflyDB (cache) / ScyllaDB (miss)
```

**ScyllaDB — Multi-Cluster Sharding:**
```
Region 1 (EU):
  3 nodes (replication factor = 3)
  Handles: EU users' messages

Region 2 (US):
  3 nodes (replication factor = 3)
  Handles: US users' messages

Cross-region replication:
  Async replication between clusters
  Latency: ~50-100ms between regions

Partition strategy:
  Primary: chat_id (consistent hashing)
  Clustering: message_timestamp (DESC)

Per-node capacity: ~1M ops/sec
Total cluster (6 nodes): ~6M ops/sec
Our need: ~42K ops/sec → запас ×140
```

**Почему Multi-Cluster, а не один большой:**
- Geo-locality: сообщения ближе к юзерам → меньше latency
- Isolation: проблема в одном регионе не убивает другой
- Compliance: данные в нужной юрисдикции
- Scalability: независимое масштабирование регионов

---

### 3. PostgreSQL

**Проблема:** Основная БД для 15M users, groups, public keys

**Решение:**
```
Primary + 3 Read Replicas (+ 1 per region)

Primary:
- Writes (registration, profile updates, key rotation)
- ~2 000-3 000 writes/sec peak
- Это в пределах возможностей одного PostgreSQL instance

Read Replicas:
- Reads (profile lookups, key bundles, contact lists)
- ~50K-100K reads/sec (distributed across replicas)

Connection Pooling:
- PgBouncer перед каждым инстансом PostgreSQL
- Max 300 connections per pool

Шардирование (если нужно):
- Citus extension для горизонтального шардирования
- Shard key: user_id
- Пока не нужно — 15M users = ~10 GB данных (без медиа)
```

**Партиционирование:**
```sql
-- Users table — БЕЗ PII, партиционирование по hash
CREATE TABLE users (
    id UUID DEFAULT gen_random_uuid(),
    public_key BYTEA NOT NULL UNIQUE,
    display_name VARCHAR(64),
    created_at TIMESTAMP DEFAULT now()
) PARTITION BY HASH (id);

-- 8 партиций
CREATE TABLE users_p0 PARTITION OF users FOR VALUES WITH (modulus 8, remainder 0);
CREATE TABLE users_p1 PARTITION OF users FOR VALUES WITH (modulus 8, remainder 1);
-- ... и т.д.
```

---

### 4. DragonflyDB (заменяет Redis Cluster)

**Проблема:** Presence для 3M пользователей + кэш + session store

**Решение:**
```
2 nodes (primary + replica) — DragonflyDB

Почему достаточно 2 нод (vs 6+ для Redis Cluster):
- DragonflyDB: ~4M ops/sec на ноду (multi-threaded)
- Redis: ~100K ops/sec на ноду (single-threaded per shard)

Данные:
- Presence:         3M keys × ~100 bytes = ~300 MB
- Sessions:         3M keys × ~500 bytes = ~1.5 GB
- Connection map:   3M keys × ~50 bytes  = ~150 MB
- Message cache:    ~10-20 GB
- ZKP nullifiers:   ~5 GB
- Total RAM:        ~32 GB per node

Throughput:
- 2 nodes × 4M ops/sec = 8M ops/sec
- Our need: ~500K ops/sec → запас ×16

Comparison:
  Redis Cluster (6 nodes): ~600K ops/sec, ~96 GB RAM total
  DragonflyDB (2 nodes):  ~8M ops/sec, ~64 GB RAM total
  → Меньше серверов, больше throughput
```

---

### 5. NATS Cluster

**Решение:**
```
5-node NATS cluster (JetStream) — для 3M PCU

Throughput:
- Single node: ~10M msg/sec
- 5 nodes: redundancy + geo-distribution
- Our need: ~42K msg/sec → запас ×200+

Streams:
- chat.messages (retention: 7 days, replicas: 3)
- chat.delivery.{gateway_id} (retention: 1 hour)
- user.events (retention: 24 hours)
- push.notifications (retention: 1 hour)
- presence.updates (retention: 5 minutes)

Multi-region:
- NATS Super Cluster (leaf nodes per region)
- Messages route to the closest cluster
- Cross-region: only when recipient is in another region
```

---

### 6. Media Storage (MinIO) — 2.2 PB/year challenge

**Проблема:** ~6 TB/day новых медиа = ~2.2 PB/year

**Решение: Multi-Tier + Multi-Site:**
```
Tier 1 — Hot Storage (SSD, last 30 days):
  MinIO cluster: 8 nodes × 20 disks × 4 TB NVMe = 640 TB raw
  Erasure coding (EC:4): ~320 TB usable
  30 days × 6 TB/day = 180 TB needed → fits

Tier 2 — Warm Storage (HDD, 30-365 days):
  MinIO cluster: 12 nodes × 20 disks × 16 TB HDD = 3.84 PB raw
  Erasure coding (EC:4): ~1.92 PB usable
  335 days × 6 TB/day = ~2 PB needed → fits (tight)

Tier 3 — Cold Storage / Archive (365+ days):
  Options:
  a) Backblaze B2 ($5/TB/month) — cheapest
  b) Wasabi ($6/TB/month) — no egress fees
  c) Own tape archive

Lifecycle policy:
  - Day 0-30:    Hot (SSD MinIO)     — fast access
  - Day 30-365:  Warm (HDD MinIO)    — slower but available
  - Day 365+:    Cold (Backblaze B2) — archive

CDN:
  - Cloudflare для кэширования hot медиа
  - Reduces origin load by ~70-80%
  - Custom cache rules: avatars (long TTL), media (short TTL)
```

**Cost estimation for storage:**
```
Hot (SSD):   320 TB NVMe        = ~$50K hardware (one-time)
Warm (HDD):  1.92 PB HDD       = ~$120K hardware (one-time)
Cold:        ~2 PB/year × $5/TB = ~$10K/month
CDN:         Cloudflare Pro     = ~$200/month + bandwidth

Year 1 total storage cost:      ~$300K (hardware) + ~$130K (cold + CDN)
```

---

## Стратегия деплоя

### Kubernetes кластер (Phase 3 — 3M PCU):

```yaml
# Production cluster sizing для 3M PCU
Node Groups:
  QUIC/WS Gateway:   10 nodes (c6g.4xlarge  — 16 vCPU, 32 GB RAM, ARM)
  Application:       10 nodes (c6g.2xlarge  — 8 vCPU, 16 GB RAM, ARM)
  ScyllaDB:           6 nodes (i3en.2xlarge — 8 vCPU, 64 GB RAM, NVMe)
  PostgreSQL:         4 nodes (r6g.2xlarge  — 8 vCPU, 64 GB RAM)
  DragonflyDB:        2 nodes (r6g.4xlarge  — 16 vCPU, 128 GB RAM)
  NATS:               5 nodes (c6g.xlarge   — 4 vCPU, 8 GB RAM)
  MinIO Hot:          8 nodes (i3en.xlarge  — 4 vCPU, 32 GB RAM, NVMe)
  MinIO Warm:        12 nodes (d3.xlarge    — 4 vCPU, 32 GB RAM, HDD)
  OHTTP Relay:        3 nodes (c6g.large    — 2 vCPU, 4 GB RAM) [другой DC!]
  Service Mesh:       Linkerd control plane (3 nodes)
```

### Auto-scaling:
```yaml
# HPA для QUIC/WS Gateway
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
spec:
  minReplicas: 10
  maxReplicas: 40
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 55
  - type: Pods
    pods:
      metric:
        name: ws_active_connections
      target:
        type: AverageValue
        averageValue: "250000"  # Scale at 250K connections per pod (below 300K limit)
```

```yaml
# HPA для Chat Service
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
spec:
  minReplicas: 10
  maxReplicas: 30
  metrics:
  - type: Pods
    pods:
      metric:
        name: messages_processed_per_second
      target:
        type: AverageValue
        averageValue: "3000"  # Scale at 3K msg/sec per pod
```

---

## Этапы масштабирования

### Phase 1: MVP (0 → 10K users)
```
Минимальная инфра:
- 1 сервер для всех Go сервисов (monolith-ready structure)
- 1 PostgreSQL (для всего, включая сообщения)
- 1 DragonflyDB (вместо Redis — проще, быстрее)
- 1 NATS
- 1 MinIO
- WebSocket (без QUIC пока)
- Без OHTTP (опционально через Tor)

Hardware: 1× dedicated server (32 GB RAM, 8 cores, 1 TB NVMe)
Стоимость: ~$200-500/мес (Hetzner/OVH)
```

### Phase 2: Growth (10K → 100K users)
```
- Разделение сервисов на отдельные контейнеры
- PostgreSQL Primary + 1 Read Replica
- Миграция сообщений в ScyllaDB (3 nodes)
- DragonflyDB: 1 node (достаточно для 100K)
- 3 инстанса QUIC/WS Gateway (gnet)
- Kubernetes кластер
- OHTTP Relay (1 node, другой DC)
- Sealed Sender включён

Стоимость: ~$3,000-7,000/мес
```

### Phase 3: Scale (100K → 1M users)
```
- Full microservices architecture
- 5 QUIC/WS Gateway инстансов
- ScyllaDB Multi-Cluster (2 regions × 3 nodes)
- DragonflyDB: 2 nodes
- NATS: 3-5 nodes
- MinIO: Hot + Warm tiers
- Linkerd service mesh
- Full OHTTP deployment
- ZKP Anti-Spam service

Стоимость: ~$15,000-25,000/мес
```

### Phase 4: Hyperscale (1M → 3M users)
```
- 10+ QUIC/WS Gateway инстансов (gnet, 300K/node)
- ScyllaDB: 3 regions × 3 nodes
- DragonflyDB: 2 nodes (всё ещё достаточно!)
- NATS Super Cluster
- MinIO: Hot + Warm + Cold tiers (~2.2 PB/year)
- Multi-region deployment (EU + US + Asia)
- CDN для медиа (Cloudflare)
- Advanced monitoring + alerting

Стоимость: ~$40,000-70,000/мес
```

### Budget Summary:
| Phase | Users | PCU | Стоимость/мес |
|-------|-------|-----|---------------|
| 1. MVP | 0-10K | 1K | $200-500 |
| 2. Growth | 10K-100K | 30K | $3,000-7,000 |
| 3. Scale | 100K-1M | 300K | $15,000-25,000 |
| 4. Hyperscale | 1M-3M | 3M | $40,000-70,000 |

---

## Мониторинг и алертинг

### Ключевые метрики:

```
Business:
- Active connections count (target: 3M)
- Messages sent/received per second
- Registration rate
- Media upload/download rate
- ZKP proof verification rate
- Sealed Sender success rate

Infrastructure:
- CPU / Memory / Disk per service
- QUIC/WS connection count per Gateway node
- DragonflyDB ops/sec + memory usage
- ScyllaDB: read/write latency (P50, P95, P99)
- NATS message backlog + delivery latency
- MinIO: disk usage per tier + replication lag
- Linkerd: request latency, success rate, mTLS coverage

Privacy:
- PII leak detection (automated scans)
- Log sanitization checks
- OHTTP relay health

Alerts:
- WS connections > 250K per node    → scale up GW
- DragonflyDB memory > 80%         → investigate / scale
- ScyllaDB latency P99 > 50ms      → investigate
- NATS backlog growing              → consumer issue
- Error rate > 0.5%                 → page on-call
- Disk usage > 75%                  → expand storage
- OHTTP relay down                  → fallback to direct
- ZKP verification failures > 5%   → investigate
```

### Инструменты:
```
Prometheus   → сбор метрик (pull model)
Grafana      → дашборды и визуализация
Loki         → агрегация логов (с PII-фильтрацией)
Jaeger       → distributed tracing (анонимизированный)
AlertManager → алертинг (PagerDuty / internal Telegram bot)
```

---

## Решённые вопросы (v2.0)

| Вопрос | Решение |
|--------|---------|
| WS library | gnet (epoll, 300K conn/node) |
| Presence model | Lazy/Pull (не Push) |
| Cache | DragonflyDB (2 nodes vs 6+ Redis) |
| ScyllaDB topology | Multi-Cluster (per region) |
| Media storage | 3-tier: SSD → HDD → Backblaze B2 |
| Phase 4 cost | $40K-70K/мес для 3M PCU |

## Открытые вопросы

1. **Cloud provider:** Hetzner (EU, дешевле) vs AWS (глобальный)?
2. **Multi-region:** 2 региона (EU+US) или 3 (EU+US+Asia)?
3. **ARM instances:** Переход на ARM (Graviton) — экономия ~20-30%?
4. **Reserved instances:** Покупка reserved capacity для экономии?
5. **Media retention:** Сколько хранить Cold tier? Вечно или 3 года?
