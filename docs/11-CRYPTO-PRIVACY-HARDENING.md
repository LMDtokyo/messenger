# 11. Crypto & Privacy Hardening

**Версия:** 1.0
**Дата:** 2026-02-11
**Статус:** Реализовано

---

## 1. Cryptographic Padding (ISO/IEC 7816-4)

### Проблема
Signal Protocol шифрует plaintext без паддинга. Размер ciphertext раскрывает длину исходного сообщения. Атакующий с доступом к трафику может:
- Различать "да" (2 байта) от "Встречаемся в 19:00" (36 байт)
- Коррелировать сообщения по паттерну размеров (traffic fingerprinting)

### Решение
Файл: `nova-crypto-wasm/src/cipher.rs`

Реализован ISO/IEC 7816-4 padding с блоком 128 байт:

```
pad_message(plaintext):
  1. Добавить 0x80 (обязательный маркер)
  2. Добавить 0x00 до ближайшего кратного 128
  Пример: "hello" (5 байт) → 128 байт

unpad_message(padded):
  1. Найти последний 0x80 (rposition)
  2. Проверить, что все байты после 0x80 == 0x00
  3. Вернуть plaintext до маркера
```

**Интеграция:** `ratchet.rs` вызывает `pad_message()` перед AEAD-шифрованием и `unpad_message()` после расшифровки в `encrypt()`, `decrypt()` и `try_skipped_keys()`.

**Почему 128 байт:** Оптимальный баланс между privacy и overhead. 64 даёт слабую маскировку для коротких сообщений. 256 — избыточный overhead для типичных текстов (50-200 байт).

---

## 2. Double Ratchet Skip Limit + Encrypted Storage

### Проблема
Out-of-order сообщения требуют хранения skipped message keys. Без лимита:
- Атакующий может заставить ratchet пропустить миллионы ключей (DoS на CPU/memory)
- Skipped keys хранились только в памяти — теряются при перезагрузке страницы

### Решение

**ratchet.rs:**
- `MAX_SKIP = 1000` — жёсткий лимит. Превышение → ошибка `TooManySkipped`
- `take_skipped()` — drain Vec<SkippedKey> для сериализации
- `put_skipped()` — загрузка ключей обратно в ratchet state

**session.rs:**
- `drain_skipped_keys(session_id)` — сериализует skipped keys + AEAD encrypt (XChaCha20-Poly1305)
- `load_skipped_keys(session_id, data)` — AEAD decrypt + десериализация
- Ключ шифрования: `SHA-256(session_id)` — уникален для каждой сессии

**db.ts (IndexedDB v4):**
```
skippedKeys: { sessionId: string, data: Uint8Array, updatedAt: number }
```
- `saveSkippedKeys(sessionId, data)` — persist зашифрованных ключей
- `getSkippedKeys(sessionId)` — retrieve при загрузке сессии

**WASM exports (lib.rs):** `init_self_session`, `drain_skipped_keys`, `load_skipped_keys`

**Worker pipeline:** crypto-bridge → crypto.worker → WASM → IndexedDB

---

## 3. Restore Flow: Uint8Array + Sanitization

### Проблема
Seed phrase передавалась как `string` из main thread в Worker. JavaScript строки:
- Immutable и неуправляемы GC — остаются в heap до сборки мусора
- Могут быть доступны через heap dump (Electron DevTools, browser extensions)

Кроме того, слова из виртуальной клавиатуры не санитизировались — control chars и bidi overrides могли попасть в seed phrase.

### Решение

**auth-store.ts:**
- `register(seedBytes: Uint8Array)` и `login(seedBytes: Uint8Array)` — принимают Uint8Array
- Используют `cryptoBridge.deriveKeysSecure(seedBytes)` — bytes передаются в Worker напрямую
- Worker декодирует через `TextDecoder` — строка существует только в изолированном heap Worker'а

**restore/page.tsx + create/page.tsx:**
```typescript
const seedBytes = new TextEncoder().encode(words.join(" "));
try {
  await login(seedBytes);     // или register(seedBytes)
} finally {
  seedBytes.fill(0);          // зануление после использования
}
```

**seed-restore.tsx:**
- Import `sanitizeText` из `@shared/lib/sanitize`
- Каждое слово проходит через `sanitizeText(word).toLowerCase().trim()`
- Удаляются control chars (0x00-0x1F), bidi overrides, zero-width spaces

**Модель угрозы:** Seed phrase как Uint8Array зануляется в main thread через `fill(0)`. В Worker строка живёт только до завершения обработки. XSS-injected control chars отфильтровываются до попадания в state.

---

## 4. Saved Messages: Self-Session Signal Protocol

### Проблема
«Избранное» (Saved Messages) использовало legacy `encrypt(pubKey)` — статическое шифрование без forward secrecy. Компрометация ключа раскрывала ВСЕ сохранённые сообщения.

### Решение

**session.rs — `init_self_session()`:**
- Session ID: `"self_" + hex(public_key[..8])`
- Seed: `SHA-256(identity_secret || "nova-self-session")` — детерминистичный
- Ratchet: симметричный — `chain_key_send == chain_key_recv` при инициализации
- Каждое сообщение продвигает chain key → forward secrecy для каждого сообщения

**chat-store.ts:**
```typescript
// Было (legacy):
const { publicKey } = await cryptoBridge.getPublicKey();
await cryptoBridge.encrypt(plaintext, publicKey);

// Стало (Signal Protocol self-session):
const sessionId = await cryptoBridge.initSelfSession();
await cryptoBridge.signalEncrypt(sessionId, plaintext);
```

**Оба метода обновлены:** `sendMessage` (saved branch) и `forwardToSaved`.

**Почему не X3DH с собой:** X3DH предполагает двух участников и обмен ephemeral key. Self-session создаётся из детерминистичного seed без X3DH handshake — проще, безопаснее, без side effects на prekey bundle.

---

## 5. Logging Audit

### Результат: PASS

**Frontend (nova-web):**
- 0 `console.log` с метаданными или зашифрованными пакетами
- `console.error` только в error boundary (корректно для debugging)

**Backend (nova-backend):**
- 2 `fmt.Printf` в `scylladb_test.go` — test infrastructure (TestMain setup)
- Выводят только ошибки подключения к контейнеру, не метаданные пользователей
- `TestMain` не имеет доступа к `t.Logf` — `fmt.Printf` стандартная практика
- **Безопасно:** выполняется только в test environment

**Ноль** случаев логирования: fingerprints, public keys, sealed envelopes, session IDs в production коде.

---

## Файлы

| Файл | Действие | Строк |
|------|----------|-------|
| `nova-crypto-wasm/src/cipher.rs` | EDIT | +20 |
| `nova-crypto-wasm/src/signal/ratchet.rs` | EDIT | +35 |
| `nova-crypto-wasm/src/signal/session.rs` | EDIT | +45 |
| `nova-crypto-wasm/src/lib.rs` | EDIT | +20 |
| `nova-web/shared/workers/crypto-types.ts` | EDIT | +7 |
| `nova-web/shared/workers/crypto.worker.ts` | EDIT | +16 |
| `nova-web/shared/workers/crypto-bridge.ts` | EDIT | +22 |
| `nova-web/shared/lib/db.ts` | EDIT | +20 |
| `nova-web/shared/stores/auth-store.ts` | EDIT | +6 |
| `nova-web/shared/stores/chat-store.ts` | EDIT | +4 |
| `nova-web/app/(auth)/restore/page.tsx` | EDIT | +4 |
| `nova-web/app/(auth)/create/page.tsx` | EDIT | +4 |
| `nova-web/features/seed-input/seed-restore.tsx` | EDIT | +3 |

---

## 6. Post-Quantum Awareness (PQXDH Migration Plan)

### Текущее состояние (v2.2)
Nova использует X3DH (Extended Triple Diffie-Hellman) на Curve25519 для key agreement. X3DH уязвим к атакам квантовых компьютеров: алгоритм Шора решает ECDLP за полиномиальное время.

### Угрозы
- **Harvest Now, Decrypt Later (HNDL):** Государственный актор записывает зашифрованный трафик сейчас и расшифровывает после появления квантового компьютера
- **Обратная совместимость:** Миграция на PQC ломает совместимость с существующими сессиями
- **Размер ключей:** ML-KEM (Kyber) public keys — 1184 байта (vs 32 байта Curve25519)

### План миграции v3.0: PQXDH

**Архитектура:** Hybrid key agreement (классический + post-quantum):
```
PQXDH = X3DH(Curve25519) ⊕ ML-KEM-768(Kyber)
```

Оба key agreement выполняются независимо, результаты комбинируются через HKDF. Компрометация одного алгоритма не ломает весь обмен — защита от ошибки в любом из двух примитивов.

**Этапы:**
1. **v2.3 — Dual Bundle Format:** Key bundle включает опциональное поле `kyberPreKey`. Старые клиенты игнорируют поле. Новые клиенты генерируют ML-KEM-768 keypair при регистрации.
2. **v2.4 — Opportunistic PQXDH:** Если оба клиента имеют `kyberPreKey`, X3DH дополняется ML-KEM encapsulation. Fallback на чистый X3DH для старых клиентов.
3. **v3.0 — Mandatory PQXDH:** Все клиенты обязаны иметь `kyberPreKey`. Чистый X3DH отключён. Минимальная версия клиента — v2.4.

**Изменения в Key Service:**
- `UploadBundleRequest` → +поле `kyber_pre_key` (bytes, 1184 байт)
- `GetBundleResponse` → +поле `kyber_pre_key`
- PostgreSQL: `key_bundles` → +колонка `kyber_pre_key BYTEA`

**Изменения в WASM (nova-crypto-wasm):**
- Зависимость: `pqcrypto-kyber` или `ml-kem` crate (NIST FIPS 203)
- `session.rs` → `x3dh_handshake()` становится `pqxdh_handshake()`
- HKDF input: `HKDF(salt, X3DH_secret || ML-KEM_shared_secret, "nova-pqxdh-v1")`

**Размер увеличения сообщений:** Первое сообщение сессии (X3DH handshake) вырастет с ~128 байт до ~1,400 байт. Последующие сообщения (Double Ratchet) — размер не меняется.

**Временная линия:**
- Q3 2026: v2.3 — Dual Bundle Format
- Q4 2026: v2.4 — Opportunistic PQXDH
- Q2 2027: v3.0 — Mandatory PQXDH

**Ссылки:**
- Signal PQXDH: https://signal.org/docs/specifications/pqxdh/
- NIST FIPS 203 (ML-KEM): https://csrc.nist.gov/pubs/fips/203/final
