# 12. Global Logic Hardening

**Версия:** 1.0
**Дата:** 2026-02-11
**Статус:** Реализовано

---

## 1. Zero-Knowledge Media Metadata

### Проблема
При загрузке файлов сервер получает имя файла и MIME-тип в открытом виде. Это нарушает принцип Zero-Knowledge: оператор сервера может определить, что пользователь отправляет (`resume.pdf`, `photo_2024.jpg`).

### Решение
Файл: `nova-web/shared/stores/media-store.ts`

Клиент шифрует метаданные (имя, тип) **до** загрузки:

```
prepareUpload(file):
  1. mediaKey = SHA-256(publicKey)  — детерминистичный ключ из identity
  2. encryptedName = AES-256-GCM(mediaKey, file.name)
  3. encryptedType = AES-256-GCM(mediaKey, file.type)
  4. encryptedBlob = AES-256-GCM(mediaKey, fileBytes)
  5. return { meta: {encryptedName, encryptedType, size}, encryptedBlob }
```

Сервер получает только `application/octet-stream` и зашифрованные blob'ы. Расшифровать метаданные может только владелец ключа.

### Proto
`api/proto/media/media.proto` — `RequestUploadReq.encrypted_metadata` (bytes, AES-GCM encrypted name+type).

---

## 2. Timing Attack Protection

### Проблема
Если Key Service / Presence Service отвечает быстрее на запросы о несуществующих пользователях (cache miss vs DB hit), атакующий может перебирать fingerprints и определять зарегистрированных пользователей по времени ответа.

### Решение
Файл: `nova-backend/pkg/timing/jitter.go`

```go
func ConstantTime(ctx context.Context, minMs, maxMs int64, fn func() error) error
```

Обёртка гарантирует, что каждый запрос занимает от `minMs` до `maxMs` (50–100 мс), независимо от результата. Jitter генерируется через `crypto/rand` (не `math/rand`).

### Применение
- `internal/keyservice/usecase/get_bundle.go` — `GetBundle.Execute()` обёрнут в `timing.ConstantTime(ctx, 50, 100, ...)`
- `internal/presence/usecase/get_status.go` — `GetStatus.Execute()` обёрнут в `timing.ConstantTime(ctx, 50, 100, ...)`

---

## 3. Hard Reset Logic (Secure Logout)

### Проблема
Стандартный `logout()` очищает стор Zustand и cookies, но:
- IndexedDB (сообщения, контакты, ключи) остаётся
- `localStorage` (настройки) остаётся
- Ключи в Web Worker могут оставаться в памяти JS heap

При компрометации устройства атакующий может восстановить данные.

### Решение
Файл: `nova-web/shared/stores/auth-store.ts` — метод `performSecureLogout()`

```
performSecureLogout():
  1. novaWs.disconnect()           — закрыть WebSocket
  2. cryptoBridge.clearKeys()      — обнулить ключи в Worker
  3. clearSessionCookie()          — удалить cookie
  4. localStorage.removeItem(...)  — удалить auth + settings
  5. sessionStorage.clear()        — очистить сессионное хранилище
  6. clearAllData()                — IndexedDB.deleteDatabase()
  7. window.location.replace("/")  — полная перезагрузка (flush JS heap)
```

`replace()` вместо `reload()` — предотвращает возврат через history.back().

---

## 4. Protobuf Validation

### Проблема
Proto-файлы не содержали ограничений на размеры полей. Сервер мог принять:
- fingerprint длиной 1000 символов
- envelope размером 100 МБ
- TTL отрицательного значения

### Решение

**Серверная валидация:** `nova-backend/pkg/validate/fields.go`

| Функция | Проверка |
|---------|----------|
| `Fingerprint(field, value)` | Ровно 64 hex-символа |
| `IdentityKey(field, key)` | Ровно 32 байта (Ed25519) |
| `Signature(field, sig)` | Ровно 64 байта (Ed25519) |
| `BytesLen(field, data, exact)` | Точная длина |
| `BytesRange(field, data, min, max)` | Диапазон длины |
| `StringLen(field, value, min, max)` | Длина строки |
| `IntRange(field, value, min, max)` | Диапазон числа |
| `ChatID(field, value)` | UUID или 32-64 hex chars |
| `Required(field, value)` | Не пустая строка |

**Proto-аннотации** (`@validate` комментарии):

- `auth/types.proto` — identity_key len=32, signature len=64, nonce len=32
- `chat/types.proto` — fingerprint hex/64, envelope max_len=65536, ttl range=[0,604800]
- `keys/types.proto` — key_data len=32, signature len=64
- `keys/keys.proto` — user_fingerprint hex/64, max one_time_keys=100
- `presence/types.proto` — user_id hex/64
- `presence/presence.proto` — user_ids max_count=100

---

## 5. QR Security — Verified Contact Indicator

### Проблема
Пользователь не может визуально отличить верифицированный контакт (Safety Number подтверждён при личной встрече) от неверифицированного. Это критично для обнаружения MITM-атак.

### Решение
Файл: `nova-web/shared/ui/user-avatar.tsx` — компонент `ContactAvatar`

Добавлен prop `verified?: boolean`. При `verified=true` отображается зелёный бейдж (Emerald #10B981) с белой галочкой в правом нижнем углу аватара. Размер бейджа — 35% от размера аватара (минимум 12px).

Поле `verified: boolean` уже существует в `Contact` интерфейсе (`contacts-store.ts`). Значение устанавливается после ручной верификации Safety Number (сравнение QR-кодов или числовых кодов).

---

## Итог

| # | Уязвимость | Mitigation | Файлы |
|---|-----------|------------|-------|
| 1 | Metadata Leak | AES-256-GCM client-side encryption | media-store.ts, media.proto |
| 2 | Timing Oracle | crypto/rand jitter 50-100ms | pkg/timing/jitter.go |
| 3 | Residual Data | Full state destruction + page replace | auth-store.ts |
| 4 | Unbounded Fields | Server-side validation + proto annotations | pkg/validate/fields.go, 6 .proto |
| 5 | MITM Blindness | Verified badge after Safety Number check | user-avatar.tsx |
