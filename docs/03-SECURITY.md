# Security — Стратегия безопасности Nova

> Ревизия: **v2.0 (2026)** — Zero-Trace Identity, Sealed Sender в MVP, OHTTP

---

## Принципы

### 1. Zero Trust + E2E Encryption
Сервер **никогда не видит** содержимое сообщений в открытом виде.
Даже при полной компрометации сервера — переписка остаётся защищённой.

### 2. Zero-Trace Identity
Сервер **не знает и не может узнать**, кто стоит за аккаунтом.
Нет телефонов, email, IP-логов, device fingerprints.

### 3. Metadata Minimization
Даже зашифрованный трафик раскрывает паттерны. Мы минимизируем **всё**.

---

## 1. Identity: BIP-39 Seed Phrase

### Почему Seed Phrase вместо телефона:

| Критерий | Phone + OTP | BIP-39 Seed Phrase |
|----------|------------|-------------------|
| Анонимность | Нет (привязка к SIM) | **Полная** |
| Зависимость от третьих лиц | SMS провайдер | **Нет** |
| Восстановление | SMS на тот же номер | **24 слова (офлайн)** |
| Стоимость | $0.02-0.10 / SMS | **$0** |
| Цензуроустойчивость | Номер можно заблокировать | **Невозможно заблокировать** |
| UX | Привычный | Требует обучения |

### Процесс генерации Identity:

```
1. ГЕНЕРАЦИЯ (на устройстве, офлайн):
   ┌──────────────────────────────────────────────┐
   │ Random Entropy (256 bit)                     │
   │         ↓                                    │
   │ BIP-39 Mnemonic (24 слова)                   │
   │  "abandon ability able about above absent    │
   │   absorb abstract absurd abuse access ..."   │
   │         ↓                                    │
   │ PBKDF2(mnemonic, salt="nova-identity",       │
   │        iterations=600_000, hash=SHA-512)      │
   │         ↓                                    │
   │ Master Seed (512 bit)                        │
   │         ↓                                    │
   │ HKDF-Expand(master, info="identity-key")     │
   │         ↓                                    │
   │ Identity Key Pair (Ed25519)                  │
   │   - Private Key → Secure Enclave / KeyStore  │
   │   - Public Key → User ID (SHA-256 fingerprint│
   └──────────────────────────────────────────────┘

2. ДЕРИВАЦИЯ ДОПОЛНИТЕЛЬНЫХ КЛЮЧЕЙ:
   Master Seed
     ├── "identity-key"     → Identity Key Pair (Ed25519)
     ├── "signed-pre-key"   → Signed Pre-Key (X25519) [ротация 7 дней]
     ├── "device-key-1"     → Device 1 Key Pair
     ├── "device-key-2"     → Device 2 Key Pair
     └── "backup-key"       → Backup Encryption Key (AES-256)
```

### Seed Phrase Security:

| Угроза | Защита |
|--------|--------|
| Потеря seed | Пользователь записывает 24 слова (офлайн) |
| Кража seed | Шифрование seed на устройстве (biometric + PIN) |
| Brute force seed | 2^256 энтропия — нереально |
| Сервер узнает seed | Seed НИКОГДА не покидает устройство |
| Повторное использование | Каждый seed = уникальный identity |
| Принуждение (coercion) | **Fake PIN** — имитация работы + уничтожение ключей |

### Coercion Resistance: Fake PIN

**Проблема:** Пользователя физически принуждают разблокировать приложение (досмотр, шантаж).

**Решение: Duress PIN (код под принуждением)**

```
Настройка:
  Основной PIN: 4-8 цифр → нормальная разблокировка
  Fake PIN:     4-8 цифр → режим имитации + уничтожение

При вводе Fake PIN:
  1. Интерфейс выглядит нормально (загружается "чистый" фейковый аккаунт)
  2. В фоне запускается необратимый процесс:
     a. Перезапись Master Seed в Secure Enclave нулями (3 прохода)
     b. Удаление всех chat session keys из SQLCipher
     c. DROP всех таблиц в IndexedDB
     d. Очистка Service Worker cache
     e. Перезапись медиа-файлов случайными данными
  3. Фейковый аккаунт содержит:
     - 2-3 пустых чата с generic именами
     - Пустую историю
     - "Нормальные" настройки
  4. Уничтожение завершается за < 3 секунды
  5. После перезапуска приложения: Seed утерян навсегда

Критерии реализации:
  - Fake PIN НЕ хранится на сервере (только локально)
  - Процесс уничтожения НЕ может быть отменён
  - Визуально НЕ отличим от нормальной работы (нет индикаторов уничтожения)
  - Время открытия фейкового аккаунта = время открытия реального (±100ms)
```

### Virtual Keyboard: Cryptographic Randomization

**Требование:** Виртуальная клавиатура для ввода Seed Phrase использует `window.crypto.getRandomValues()` для рандомизации.

```
Реализация:
  1. При каждом показе клавиатуры:
     const positions = new Uint32Array(26);
     window.crypto.getRandomValues(positions);
     // Fisher-Yates shuffle с криптографическим PRNG

  2. Рандомизация применяется:
     - К позициям клавиш (layout shuffle)
     - К задержке рендера каждой клавиши (anti-timing)
     - К координатам tap-zone (±2px jitter, anti-heatmap)

  3. Eye-tracking Protection:
     - После нажатия клавиши — символ отображается 100ms, затем заменяется на "●"
     - Это предотвращает считывание ввода через eye-tracking камеру
     - Таймер: requestAnimationFrame + crypto-random jitter (80-120ms)

  4. Anti-keylogger:
     - Virtual keyboard не использует стандартные DOM-события (keydown/keyup)
     - Ввод через pointer events на <canvas> элемент
     - Буфер ввода хранится только в WASM memory (не в JS heap)

  5. Anti-screenshot:
     - Клавиатура рендерится в OffscreenCanvas (не в DOM)
     - CSS: user-select: none, pointer-events на canvas only
```

---

## 2. End-to-End Encryption (E2E)

### Протокол: Signal Protocol (Double Ratchet)
**Почему Signal Protocol:**
- Проверен криптографами и security-аудиторами
- Используется в Signal, WhatsApp, Google Messages
- Forward Secrecy — компрометация ключа не раскрывает прошлые сообщения
- Future Secrecy — автоматическое восстановление после компрометации
- Open source реализации доступны

### Компоненты протокола:
```
1. X3DH (Extended Triple Diffie-Hellman) — начальный обмен ключами
   - Identity Key (из Seed Phrase, долгосрочный)
   - Signed Pre-Key (среднесрочный, ротация каждые 7 дней)
   - One-Time Pre-Keys (одноразовые, пул на сервере — 100 штук)

2. Double Ratchet — шифрование каждого сообщения
   - Diffie-Hellman Ratchet (при каждом обмене)
   - Symmetric-Key Ratchet (для каждого сообщения)
   - KDF Chain для генерации ключей

3. Sesame — мультидевайс протокол
   - Каждое устройство имеет свой Device Key (деривация из Master Seed)
   - Сообщение шифруется отдельно для каждого устройства получателя
```

### Алгоритмы:
| Операция | Алгоритм |
|----------|----------|
| Key Agreement | X25519 (Curve25519) |
| Encryption | AES-256-GCM |
| Hashing | SHA-512 |
| MAC | HMAC-SHA-256 |
| Key Derivation | HKDF |
| Signing | Ed25519 |
| Seed → Key | PBKDF2 (600K iterations) + HKDF |

---

## 3. Sealed Sender — в MVP

### Что это:
Сервер не знает, **кто отправил** сообщение. Знает только получателя.

### Как работает:
```
Без Sealed Sender:
  Client A → Server: { from: A, to: B, encrypted_message }
  Сервер знает: A отправил B сообщение

С Sealed Sender:
  Client A → Server: { to: B, sealed_envelope: encrypt(from: A, message, recipient_key) }
  Сервер знает: кто-то отправил B сообщение
  Сервер НЕ знает: что это был A
```

### Реализация:
```
1. Client A получает "Sender Certificate" (анонимный, короткоживущий)
   - Выдаётся Auth Service, TTL: 24 часа
   - Содержит: публичный ключ + подпись сервера
   - НЕ содержит: identity отправителя (только ephemeral key)

2. Client A создаёт Sealed Sender envelope:
   a. Генерирует ephemeral X25519 key pair
   b. ECDH(ephemeral_private, recipient_identity_public) → shared_secret
   c. Encrypt(shared_secret, sender_certificate + message) → sealed_payload
   d. Отправляет: { recipient_fingerprint, ephemeral_public, sealed_payload }

3. Сервер видит только:
   - recipient_fingerprint (кому доставить)
   - encrypted blob (не может расшифровать)

4. Client B расшифровывает:
   a. ECDH(identity_private, ephemeral_public) → shared_secret
   b. Decrypt(shared_secret, sealed_payload) → sender_certificate + message
   c. Verify sender_certificate → подтверждение что отправитель валидный
```

### Защита от abuse:
- Sender Certificate имеет rate limit (встроенный в ZKP credential)
- При спаме — получатель может report sealed envelope → Anti-Spam Service
- Anti-Spam revokes credential (без раскрытия identity)

---

## 4. OHTTP (Oblivious HTTP) — в MVP

### Проблема:
Даже с Sealed Sender сервер знает **IP-адрес** клиента. IP → ISP → пользователь.

### Решение: OHTTP (RFC 9458)
```
Архитектура:
  Client → OHTTP Relay → OHTTP Gateway (наш сервер)

OHTTP Relay:
  - Знает IP клиента
  - НЕ знает содержимое запроса (зашифровано для Gateway)

OHTTP Gateway (наш сервер):
  - Знает содержимое запроса
  - НЕ знает IP клиента (видит IP Relay)

Результат:
  - НИКТО не знает одновременно IP И содержимое запроса
```

### Реализация:
```
1. OHTTP Relay — отдельный сервер, ДРУГОЙ провайдер/DC
   - Минимальная логика: принял → переслал → ответ назад
   - НЕ логирует IP ↔ request mapping
   - Может быть несколько relay-серверов (разные провайдеры)

2. Encapsulation (HPKE — Hybrid Public Key Encryption):
   a. Client получает Gateway public key
   b. Client шифрует HTTP request с HPKE для Gateway
   c. Relay получает зашифрованный blob + forwarding info
   d. Relay пересылает Gateway
   e. Gateway расшифровывает, обрабатывает, шифрует ответ
   f. Ответ идёт обратно через Relay
```

### Какие запросы идут через OHTTP:
| Запрос | Через OHTTP? | Почему |
|--------|-------------|--------|
| Регистрация | Да | Скрываем IP при создании аккаунта |
| Отправка сообщений | Да | Скрываем IP отправителя |
| Получение сообщений | Опционально | WebSocket connection — сложнее через OHTTP |
| Media upload | Да | Скрываем IP при загрузке медиа |
| Presence heartbeat | Нет (low priority) | Менее чувствительно |

> **Примечание:** Для WebSocket/QUIC соединений — OHTTP не применим напрямую. Используем **VPN-like tunnel** или **Tor-friendly** режим как альтернативу для постоянных соединений.

---

## 5. Multi-Device: Децентрализованная синхронизация ключей

### Проблема:
Как синхронизировать chat keys между устройствами **без** центрального хранилища секретов?

### Решение: Device-to-Device Key Transfer

```
ДОБАВЛЕНИЕ НОВОГО УСТРОЙСТВА:

1. Пользователь вводит Seed Phrase на новом устройстве
2. Seed → Identity Key (тот же на всех устройствах)
3. Новое устройство генерирует Device Key Pair
4. Новое устройство регистрирует Device Public Key на сервере

5. Синхронизация session keys:
   ┌──────────────┐              ┌──────────────┐
   │  Device 1    │              │  Device 2    │
   │  (старое)    │              │  (новое)     │
   │              │              │              │
   │ Identity Key ◄──────────────► Identity Key │
   │ (одинаковый) │  Same Seed   │ (одинаковый) │
   │              │              │              │
   │ Device Key 1 │              │ Device Key 2 │
   │              │              │              │
   │ Chat Keys:   │   E2E sync   │ Chat Keys:   │
   │  Session A   ├─────────────►│  Session A   │
   │  Session B   ├─────────────►│  Session B   │
   │  Session C   ├─────────────►│  Session C   │
   └──────────────┘              └──────────────┘

6. Процесс синхронизации:
   a. Device 1 получает уведомление: "Новое устройство зарегистрировано"
   b. Device 1 проверяет: Identity Key совпадает? (must match)
   c. Device 1 шифрует все chat session keys для Device 2 Public Key
   d. Передаёт через E2E encrypted channel (через сервер, но зашифровано)
   e. Device 2 расшифровывает и импортирует session keys
```

### Удаление устройства:
```
1. С любого устройства → Auth Service: "Revoke Device Key X"
2. Auth Service удаляет Device Key из bundle
3. Все контакты получают уведомление: "Device removed"
4. Новые сообщения больше НЕ шифруются для удалённого устройства
```

### Key Verification между устройствами:
- Identity Key одинаковый → автоматическая верификация через Seed
- Safety Number не меняется при добавлении устройства (т.к. Identity Key тот же)

---

## 6. Групповое шифрование

### 1-100 участников: Sender Keys
```
Каждый участник группы:
1. Генерирует Sender Key
2. Распространяет через 1-to-1 E2E каналы каждому участнику
3. Шифрует сообщения для группы одним ключом (O(1))

При удалении участника:
- Все участники генерируют новые Sender Keys
```

### 100+ участников: MLS (Message Layer Security, RFC 9420)
**Почему MLS для больших групп:**
```
Sender Keys:
  - Добавление участника: O(N) — отправить key каждому
  - Удаление участника: O(N) — все перегенерируют keys
  - При 1000 участников: 1000 × 1000 = 1M key exchanges 💀

MLS:
  - Добавление участника: O(log N) — через TreeKEM
  - Удаление участника: O(log N) — path update
  - При 1000 участников: ~10 operations ✓
```

**MLS компоненты:**
- **TreeKEM** — дерево ключей для эффективной ротации
- **Group State** — хранится на сервере (зашифрован)
- **Proposals + Commits** — атомарные изменения группы

---

## 7. Anti-Spam без деанонимизации (ZKP)

### Проблема:
Без телефона → нет барьера для спам-аккаунтов. Как бороться?

### Решение: Multi-layered anonymous anti-spam

```
Layer 1: Proof-of-Work при регистрации
  - Hashcash-style: ~5 секунд CPU работы
  - Делает массовую регистрацию ботов дорогой
  - Не деанонимизирует

Layer 2: Anonymous Credentials (ZKP)
  - Каждые 24 часа клиент получает "credential"
  - Credential = ZK-proof что "аккаунт существует > 24 часов"
  - При отправке сообщений — предъявляет credential
  - Сервер проверяет proof, НЕ зная identity

Layer 3: Rate Limiting (ZKP-based)
  - Credential содержит embedded rate limit
  - Клиент доказывает: "я отправил < N сообщений за час"
  - Если превышает — credential отклоняется
  - Сервер НЕ знает кто конкретно превысил

Layer 4: Reputation (anonymous)
  - Nullifier-based система (см. ниже)
  - Identity при этом НЕ раскрывается
```

### Механика Nullifiers — анонимная блокировка спама

**Nullifier** — это детерминированный хэш, привязанный к действию, но **не к identity**.

```
Принцип работы:

  1. Каждый credential содержит скрытый "secret" (known only to client)
  2. При действии (отправка сообщения, создание группы) клиент вычисляет:
     nullifier = Hash(secret, action_scope, epoch)

     Где:
       secret      — приватное значение из credential
       action_scope — тип действия ("send_message", "create_group")
       epoch        — временной период (hour/day)

  3. Клиент отправляет nullifier + ZK-proof:
     "Этот nullifier создан из валидного credential,
      и я ещё не превысил лимит в этом epoch"

  4. Сервер проверяет:
     a. ZK-proof валиден? → Да
     b. Nullifier уже встречался в этом epoch? → Нет → OK
     c. Если nullifier повторяется → действие отклонено (double-spend)

  5. Сервер хранит только nullifiers (хэши), НЕ identity:
     DragonflyDB: SET "nullifier:{hash}" EX {epoch_ttl}

Свойства:
  ┌─────────────────────────────────────────────────────────┐
  │ Один secret → один nullifier per epoch per action       │
  │ Разные secrets → разные nullifiers (нет корреляции)      │
  │ Один nullifier НЕЛЬЗЯ связать с identity key             │
  │ Два nullifier от одного юзера НЕЛЬЗЯ связать друг с другом│
  │ Повторное использование → тот же nullifier → блокировка  │
  └─────────────────────────────────────────────────────────┘

Пример: Rate Limiting на 100 msg/hour
  - Credential содержит 100 "слотов" (sub-secrets)
  - Каждое сообщение расходует один слот → один nullifier
  - 101-е сообщение → клиент не может создать валидный proof
  - Сервер не знает, кто исчерпал лимит — только видит невалидный proof

Пример: Блокировка спам-аккаунта
  1. Получатель report-ит sealed envelope → Anti-Spam Service
  2. Anti-Spam извлекает nullifier из envelope
  3. Nullifier добавляется в revocation list
  4. Все future proofs с этим credential отклоняются
  5. Спамер должен пройти Proof-of-Work заново (~5 сек CPU)
  6. Identity спамера при этом НЕ раскрыта

Хранение:
  - Active nullifiers: DragonflyDB (TTL = epoch duration)
  - Revoked credentials: DragonflyDB SET с Bloom filter
  - Пиковая нагрузка: ~42K nullifier checks/sec (при 42K msg/sec)
  - Latency: < 0.5ms per check (DragonflyDB SET membership)
```

---

## 8. Защита транспорта

| Слой | Защита |
|------|--------|
| Client ↔ OHTTP Relay | TLS 1.3 |
| OHTTP Relay ↔ Gateway | TLS 1.3 (HPKE encapsulation) |
| Client ↔ WS/QUIC Gateway | TLS 1.3 / QUIC (встроенный TLS) |
| Service ↔ Service | mTLS через Linkerd |
| gRPC | TLS + auth interceptor |

### Certificate Pinning:
- Мобильные клиенты пинят сертификат сервера
- Защита от MITM даже при компрометации CA
- Pinning и для OHTTP Relay, и для Gateway

---

## 9. Хранение данных

### На сервере (мы НЕ храним):
- Открытые тексты сообщений
- Приватные ключи пользователей
- Seed phrases
- Номера телефонов, email (НЕТ в системе)
- IP адреса (не логируем)
- Device fingerprints

### На сервере (мы храним):
- Зашифрованные сообщения (E2E encrypted blobs)
- Метаданные: timestamps, **recipient_fingerprint** (не sender при Sealed Sender)
- Public Identity Keys
- Signed Pre-Keys и One-Time Pre-Keys
- Encrypted device tokens (для push)

### На устройстве:
| Данные | Хранилище |
|--------|-----------|
| Seed Phrase | Encrypted by biometric + PIN, Secure Enclave |
| Identity Private Key | Android: KeyStore / iOS: Secure Enclave |
| Device Private Key | Android: KeyStore / iOS: Secure Enclave |
| Chat Session Keys | SQLCipher (шифрованный SQLite) |
| Messages DB | SQLCipher |
| Media | Encrypted at rest (AES-256) |
| JWT Tokens | Android: EncryptedSharedPreferences / iOS: Keychain |

---

## 10. Защита от атак

| Атака | Защита |
|-------|--------|
| Brute force login | Challenge-response (подпись nonce) — нет пароля для brute force |
| Brute force seed | 2^256 энтропия — нереально |
| DDoS | Cloudflare + PoW на registration + rate limiting |
| SQL Injection | Prepared statements + ORM |
| XSS | CSP headers + input sanitization |
| Replay Attack | Nonce в каждом сообщении + timestamp validation |
| Man-in-the-Middle | Certificate pinning + E2E + OHTTP |
| Key Compromise | Forward secrecy (Double Ratchet) |
| Server Breach | Zero-knowledge — сервер не имеет ключей |
| Identity Correlation | Sealed Sender + OHTTP + no PII |
| Traffic Analysis | Padding + timing obfuscation |
| Spam/Abuse | ZKP-based anti-spam (без деанонимизации) |
| Sybil Attack | Proof-of-Work + ZKP credentials |
| Device Theft | Biometric + PIN + Secure Enclave |
| Physical Coercion | Fake PIN → уничтожение ключей + фейковый аккаунт |
| Eye-tracking (seed entry) | Virtual keyboard: символ виден 100ms → "●" |
| Keylogger (seed entry) | Canvas-based input + WASM memory buffer |

---

## 11. Верификация ключей

### Safety Numbers (как в Signal):
```
1. Из Identity Keys двух пользователей генерируется Safety Number
2. Пользователи могут сравнить числа (или QR-код) лично
3. При смене Identity Key — уведомление "Security code changed"
4. Seed-based identity → Identity Key НЕ меняется при добавлении устройства
   (в отличие от Signal, где смена устройства = новый Identity Key)
```

### Key Transparency:
- Публичный лог всех Identity Keys (Merkle Tree)
- Любой может проверить, что сервер не подменил ключ
- **В MVP** — серверный Merkle Tree с аудитом
- **Post-MVP** — децентрализованный на блокчейне (опционально)

---

## 12. Аудит и compliance

- [ ] Регулярный security audit (внешняя компания)
- [ ] Bug Bounty программа
- [ ] Penetration testing перед каждым major release
- [ ] **Open source** всего кода (не только crypto)
- [ ] Zero PII compliance — автоматические проверки что PII не попадает в логи/БД
- [ ] Transparency reports
- [ ] Warrant canary

---

## Решённые вопросы (v2.0)

| Вопрос | Решение |
|--------|---------|
| Регистрация | BIP-39 Seed Phrase (без телефона) |
| Sealed Sender | **В MVP** |
| OHTTP | **В MVP** (для REST запросов) |
| MLS | Для групп > 100 участников |
| Anti-spam без телефона | ZKP (gnark) + Proof-of-Work |
| Key Transparency | Merkle Tree в MVP, blockchain post-MVP |
| Multi-device sync | Device-to-Device через E2E (без центрального хранилища) |
| Coercion Resistance | **Fake PIN** → уничтожение + фейковый аккаунт |
| Virtual Keyboard RNG | **window.crypto.getRandomValues()** для layout shuffle |
| Nullifier mechanism | Hash(secret, scope, epoch) — анонимная блокировка |

## Открытые вопросы

1. **libsignal** или своя реализация Signal Protocol? (Рекомендация: libsignal для MVP)
2. **OHTTP для WebSocket/QUIC** — как обеспечить анонимность постоянных соединений?
3. **Tor integration** — встроенная поддержка Tor как опция?
4. **ZKP circuit complexity** — сколько constraints допустимо без деградации UX?
5. **Post-Quantum** — добавлять ли Kyber/ML-KEM уже сейчас как hybrid?
