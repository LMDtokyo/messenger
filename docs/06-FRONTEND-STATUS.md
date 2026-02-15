# 06 — Frontend Status Report

**Проект:** Nova Messenger — Web Client
**Версия:** v2.8 (Muted Cyber)
**Дата:** 2026-02-10
**Стек:** Next.js 15 (App Router) + TypeScript + Tailwind CSS + Zustand + Turbopack

---

## 1. Карта страниц (Routes Inventory)

### 1.1 Public Routes (Server Components)

| Роут | Файл | Строк | Статус |
|------|-------|-------|--------|
| `/` | `app/page.tsx` | 62 | Hero-лендинг: навигация, philosophy grid, comparison table, footer |
| `/help` | `app/help/page.tsx` | 124 | FAQ-центр: 11 вопросов в 3 секциях (collapsible `<details>`) |
| `/whitepaper` | `app/whitepaper/page.tsx` | 150 | Техническая документация v2.2: 8 разделов, anchor-навигация |
| `/robots.txt` | `app/robots.ts` | 11 | Генерация robots.txt |
| `/sitemap.xml` | `app/sitemap.ts` | 11 | Генерация sitemap |

**Системные:**

| Роут | Файл | Строк | Тип |
|------|-------|-------|-----|
| 404 | `app/not-found.tsx` | 42 | Server Component. Логотип, код ошибки, навигация |
| 500 | `app/error.tsx` | 46 | Client Component. Error boundary, digest, кнопка retry |

### 1.2 Auth Routes — группа `(auth)`

| Роут | Файл | Строк | Статус |
|------|-------|-------|--------|
| `/create` | `app/(auth)/create/page.tsx` | 16 | Генерация Seed Phrase → dev-cookie → `/chat` |
| `/restore` | `app/(auth)/restore/page.tsx` | 16 | Восстановление из Seed → dev-cookie → `/chat` |

**Layout:** `app/(auth)/layout.tsx` (22 строки) — минималистичный, логотип + центрирование.
**TODO:** Реальная деривация Ed25519 keypair и challenge-response auth (заглушка: dev-cookie).

### 1.3 App Routes — группа `(app)`

| Роут | Файл | Строк | Статус |
|------|-------|-------|--------|
| `/chat` | `app/(app)/chat/page.tsx` | 20 | Пустое состояние: "Выберите чат" |
| `/chat/[id]` | `app/(app)/chat/[id]/page.tsx` | 110 | Полноценный чат: header, messages, input, detail panel, calls |
| `/profile` | `app/(app)/profile/page.tsx` | 34 | Профиль: identity, status, avatar settings, reputation |
| `/settings` | `app/(app)/settings/page.tsx` | 4 | `redirect("/settings/appearance")` |
| `/settings/appearance` | `app/(app)/settings/appearance/page.tsx` | 9 | Тема, акцент, фон, пузыри, аватар, геометрия |
| `/settings/privacy` | `app/(app)/settings/privacy/page.tsx` | 18 | Seed Phrase, Panic Button, Privacy Overlay, сессии |
| `/settings/storage` | `app/(app)/settings/storage/page.tsx` | 16 | OHTTP Relay, кэш, экспорт данных |
| `/settings/notifications` | `app/(app)/settings/notifications/page.tsx` | 12 | Уведомления: звук, DM, группы, anonymous push |

**Layout:** `app/(app)/layout.tsx` (24 строки) — `ConnectionStatusBanner` + `AppShell` (sidebar + responsive).
**Settings Layout:** `app/(app)/settings/layout.tsx` (98 строк) — Desktop: vertical nav (200px). Mobile: horizontal pills. AnimatePresence переходы.

### 1.4 Лендинг-компоненты (`app/_landing/`)

| Файл | Строк | Описание |
|------|-------|----------|
| `philosophy-grid.tsx` | 115 | 6 карточек принципов (Zero-Trace, Sealed Sender, ZKP и др.) |
| `comparison-table.tsx` | 135 | Таблица сравнения Nova vs Signal vs Telegram vs WhatsApp |
| `footer.tsx` | 39 | Нижний колонтитул с копирайтом |

---

## 2. Библиотека компонентов (UI-Kit Status)

### 2.1 Shared UI (`shared/ui/`)

| Компонент | Файл | Строк | Палитра Muted Cyber | Описание |
|-----------|-------|-------|---------------------|----------|
| Button | `button.tsx` | 33 | OK | `variant: primary/secondary/danger/ghost`, CSS-переменные |
| Modal | `modal.tsx` | 60 | OK | Backdrop + AnimatePresence, ESC-закрытие, portal |
| Skeleton | `skeleton.tsx` | 100 | OK | `ChatListSkeleton`, `MessageSkeleton`, `SettingsSkeleton`, shimmer |
| ToggleSwitch | `toggle-switch.tsx` | 42 | OK | Track `w-11 h-6`, thumb `w-5 h-5`, `min-h-[44px]`, accent через CSS var |
| Icon | `icon.tsx` | 16 | OK | Обёртка над Lucide с `size` и `className` |
| SectionHeading | `section-heading.tsx` | 14 | OK | Заголовок секции настроек |
| FractalAvatar | `fractal-avatar.tsx` | 100 | OK | Canvas-аватар из fingerprint, `React.memo`, детерминированная генерация |
| ConnectionStatus | `connection-status.tsx` | 72 | OK | Баннер состояния WS: connecting/reconnecting/offline |
| BottomNav | `bottom-nav.tsx` | 44 | OK | Мобильная навигация: 4 пункта, `md:hidden`, safe-area-inset |

### 2.2 Features — Auth (`features/auth/`)

| Компонент | Файл | Строк | Описание |
|-----------|-------|-------|----------|
| SeedGenerator | `seed-generator.tsx` | 38 | Генерация 12-word BIP-39 → SeedDisplay → SeedVerify |
| SeedDisplay | `seed-display.tsx` | 92 | Отображение seed-фразы с таймером (60с), copy, blur-защита |
| SeedVerify | `seed-verify.tsx` | 129 | Верификация: перетаскивание слов в правильном порядке |
| SeedWarning | `seed-warning.tsx` | 40 | Предупреждение о безопасности seed-фразы |

### 2.3 Features — Seed Input (`features/seed-input/`)

| Компонент | Файл | Строк | Описание |
|-----------|-------|-------|----------|
| SeedRestore | `seed-restore.tsx` | 132 | Восстановление: 12 полей ввода + автоподсказки BIP-39 |
| VirtualKeyboard | `virtual-keyboard.tsx` | 131 | Anti-keylogger клавиатура: рандомизация раскладки, touch-friendly |

### 2.4 Features — Chat (`app/(app)/chat/[id]/`)

| Компонент | Файл | Строк | Описание |
|-----------|-------|-------|----------|
| ChatHeader | `chat-header.tsx` | 149 | Аватар, имя, статус, бейджи (Sealed Sender, E2E), dropdown-меню |
| ChatMessages | `chat-messages.tsx` | 226 | Список сообщений + MessageBubble, стили пузырей (flat/gradient/outlined) |
| ChatInput | `chat-input.tsx` | 138 | Auto-expanding textarea, disappearing timer, файлы, Enter-to-send |
| DetailPanel | `detail-panel.tsx` | 120 | Панель контакта: Safety Number, устройства, зашифрованные медиа |
| UserProfile | `user-profile.tsx` | 178 | Расширенный профиль: верификация, ZKP, trust level, устройства |

### 2.5 Features — Profile (`features/profile/`)

| Компонент | Файл | Строк | Описание |
|-----------|-------|-------|----------|
| ProfileIdentity | `profile-identity.tsx` | 104 | Fingerprint, displayName, copy, QR. Touch targets `p-2.5` |
| ProfileStatus | `profile-status.tsx` | 77 | Emoji-статус: 6 быстрых эмодзи, текстовое поле, clear |
| ProfileReputation | `profile-reputation.tsx` | 59 | ZKP: anti-spam credits, trust level, membership duration |
| QrShareModal | `qr-share-modal.tsx` | 93 | QR-код fingerprint для sharing |
| AvatarSettings | `avatar-settings.tsx` | 127 | Настройки аватара: fractal variant, custom upload |

### 2.6 Features — Settings (`features/settings/`)

| Компонент | Файл | Строк | Описание |
|-----------|-------|-------|----------|
| AppearanceSection | `appearance-section.tsx` | 58 | Агрегатор: theme selector, accent picker, background, bubble, avatar, geometry |
| ThemeSelector | `theme-selector.tsx` | 53 | 3 темы: Stealth/Slate/Light с ThemePreview |
| ThemePreview | `theme-preview.tsx` | 179 | `React.memo`. Живой preview темы с имитацией чата |
| AccentPicker | `accent-picker.tsx` | 101 | 7 пресетов акцентов + custom HEX input |
| BackgroundPicker | `background-picker.tsx` | 128 | Фон чата: solid/gradient/image, preview |
| BubbleStylePicker | `bubble-style-picker.tsx` | 84 | Стиль пузырей: flat/gradient/outlined |
| GeometrySlider | `geometry-slider.tsx` | 68 | Border-radius: 0–16px |
| PanicSection | `panic-section.tsx` | 53 | Конфигурация Panic Button (Ctrl+Shift+X) |
| OverlaySection | `overlay-section.tsx` | 29 | Privacy Overlay toggle |
| SeedPhraseSection | `seed-phrase-section.tsx` | 56 | Показ seed-фразы с blur-защитой |
| SessionsSection | `sessions-section.tsx` | 44 | Список активных устройств |
| RelaySection | `relay-section.tsx` | 49 | Выбор OHTTP Relay |
| CacheSection | `cache-section.tsx` | 82 | Управление кэшем: retention days, clear |
| ExportSection | `export-section.tsx` | 53 | Экспорт данных |
| NotificationSettings | `notification-settings.tsx` | 88 | Все toggles уведомлений |

### 2.7 Features — Calls (`features/calls/`) — ЗАГЛУШКИ

| Компонент | Файл | Строк | Описание |
|-----------|-------|-------|----------|
| ActiveCall | `active-call.tsx` | 215 | UI активного звонка: таймер, mute, video, speaker. **Мок-данные** |
| IncomingCall | `incoming-call.tsx` | 162 | UI входящего звонка: accept/decline. **Мок-данные** |
| CallOverlay | `call-overlay.tsx` | 89 | Оверлей звонка для overlay-режима. **Мок-данные** |

### 2.8 Features — Groups (`features/groups/`) — ЗАГЛУШКИ

| Компонент | Файл | Строк | Описание |
|-----------|-------|-------|----------|
| CreateGroupModal | `create-group-modal.tsx` | 113 | Модальное окно создания группы. **Мок-данные** |
| GroupSettings | `group-settings.tsx` | 181 | Настройки группы: участники, MLS, admin. **Мок-данные** |

### 2.9 Features — Media (`features/media/`) — ЗАГЛУШКИ

| Компонент | Файл | Строк | Описание |
|-----------|-------|-------|----------|
| FileBrowser | `file-browser.tsx` | 164 | Обзор файлов: фильтр по типу, grid. **Мок-данные** |
| Lightbox | `lightbox.tsx` | 143 | Полноэкранный просмотр медиа. **Мок-данные** |

### 2.10 Features — Search (`features/search/`)

| Компонент | Файл | Строк | Описание |
|-----------|-------|-------|----------|
| GlobalSearch | `global-search.tsx` | 162 | Глобальный поиск: контакты, чаты, сообщения. **Мок-данные** |
| AddContactModal | `add-contact-modal.tsx` | 152 | Добавление контакта по fingerprint. **Мок-данные** |

### 2.11 Features — System (`features/system/`) — ЗАГЛУШКИ

| Компонент | Файл | Строк | Описание |
|-----------|-------|-------|----------|
| DeviceSyncScreen | `device-sync-screen.tsx` | 191 | Синхронизация устройств: QR-сканер, прогресс. **Мок-данные** |
| ZkpProofScreen | `zkp-proof-screen.tsx` | 166 | ZKP-верификация: proof generation UI. **Мок-данные** |

---

## 3. Система состояний (State & Storage)

### 3.1 Zustand Stores

| Store | Файл | Строк | Persistence | Описание |
|-------|-------|-------|-------------|----------|
| `useSettingsStore` | `shared/stores/settings-store.ts` | 99 | `localStorage: nova-settings` | displayName, privacy overlay, panic config, OHTTP relay, cache, notifications, status, auto-cleanup |
| `useThemeStore` | `shared/stores/theme-store.ts` | 41 | `localStorage: nova-theme` | themeId, accentColor, borderRadius, bubbleStyle, chatBackground, customAvatarUrl, fractalVariant |
| `useMobileNavStore` | `shared/stores/mobile-nav-store.ts` | 12 | нет | sidebarOpen: boolean. Управление мобильным sidebar |

### 3.2 Persistence & Hydration

Zustand `persist` middleware используется для `settings-store` и `theme-store`.

**Механизм:**
- Дефолтное поведение `persist` — автоматическая гидрация из `localStorage` при создании store
- `localStorage.getItem()` синхронный, но Zustand оборачивает в Promise для совместимости с async-хранилищами
- Гидрация завершается в microtask после первого рендера

**Защита от двойной загрузки:**
- Ссылки на `/settings` ведут напрямую на `/settings/appearance` (не через redirect)
- `AnimatePresence initial={false}` — пропуск анимации при первом рендере
- Redirect в `settings/page.tsx` сохранён для прямого доступа по URL

### 3.3 Hooks

| Hook | Файл | Строк | Описание |
|------|-------|-------|----------|
| `usePanic` | `shared/hooks/use-panic.ts` | 40 | Ctrl+Shift+X → уничтожение IndexedDB, caches, SW, localStorage → redirect `about:blank` |
| `usePrivacyOverlay` | `shared/hooks/use-privacy-overlay.ts` | 26 | Отслеживание `visibilitychange`, `blur`, `focus` → возвращает `hidden: boolean` |
| `useSwipe` | `shared/hooks/use-swipe.ts` | 42 | Edge-swipe жесты для мобильного sidebar (touch events) |

### 3.4 Providers

| Provider | Файл | Строк | Описание |
|----------|-------|-------|----------|
| `ThemeProvider` | `shared/providers/theme-provider.tsx` | 27 | Синхронизация CSS custom properties с theme store |
| `PrivacyProvider` | `shared/providers/privacy-provider.tsx` | 27 | Blur overlay при потере фокуса + активация Panic hook |

---

## 4. Технические метрики

### 4.1 Размеры файлов

| Метрика | Значение |
|---------|----------|
| Всего файлов (.ts/.tsx) | 91 |
| Максимальный размер | 248 строк (`sidebar.tsx`) |
| Средний размер | ~73 строки |
| Файлов > 200 строк | 2 (`sidebar.tsx`: 248, `chat-messages.tsx`: 226) |
| Файлов > 300 строк | **0** |
| Лимит 300 строк | **СОБЛЮДЁН** |

**Топ-10 по размеру:**

| # | Файл | Строк |
|---|------|-------|
| 1 | `app/(app)/sidebar.tsx` | 248 |
| 2 | `app/(app)/chat/[id]/chat-messages.tsx` | 226 |
| 3 | `features/calls/active-call.tsx` | 215 |
| 4 | `features/system/device-sync-screen.tsx` | 191 |
| 5 | `features/groups/group-settings.tsx` | 181 |
| 6 | `features/settings/theme-preview.tsx` | 179 |
| 7 | `app/(app)/chat/[id]/user-profile.tsx` | 178 |
| 8 | `app/whitepaper/page.tsx` | 150 |
| 9 | `features/system/zkp-proof-screen.tsx` | 166 |
| 10 | `features/media/file-browser.tsx` | 164 |

### 4.2 Чистота кода (AI-трассировка)

| Проверка | Результат |
|----------|-----------|
| Упоминания "AI", "Claude", "GPT", "copilot" | **0 найдено** |
| JSDoc/docstring блоки | **0 найдено** |
| Избыточные комментарии | **0 найдено** |
| TODO-комментарии | 3 штуки (все легитимные — crypto-заглушки) |
| `console.log` (debug) | 3 штуки (placeholder-обработчики в sidebar и chat) |

**TODO-маркеры (требуют реализации на этапе Backend):**
1. `app/(auth)/create/page.tsx:12` — `// TODO: derive identity key pair, register with auth service`
2. `app/(auth)/restore/page.tsx:12` — `// TODO: derive identity key pair from seed, challenge-response auth`
3. `app/(app)/chat/[id]/chat-input.tsx:30` — `// TODO: encrypt with Signal Protocol, send via WS`

**console.log (удалить перед production):**
1. `sidebar.tsx:67` — `console.log("Create group:", name, members)`
2. `sidebar.tsx:82` — `console.log("Add contact:", fingerprint)`
3. `chat/[id]/page.tsx:64` — `console.log("Chat action:", key)`

### 4.3 Privacy-функции

| Функция | Статус | Описание |
|---------|--------|----------|
| Panic Button (Ctrl+Shift+X) | **Работает** | Уничтожает IndexedDB, caches, SW, localStorage, sessionStorage → redirect `about:blank` |
| Privacy Overlay (blur) | **Работает** | Blur-фильтр при потере фокуса вкладки. Toggle в Settings > Privacy |
| Virtual Keyboard | **Работает** | Рандомизированная раскладка, anti-keylogger защита для ввода seed |
| Sealed Sender бейджи | **UI готов** | Отображаются в ChatHeader и MessageBubble. Backend-интеграция — pending |
| OHTTP Relay selector | **UI готов** | Выбор relay в Settings > Storage. Backend-интеграция — pending |

### 4.4 Палитра Muted Cyber v2.8

| Переменная | Значение | Статус |
|-----------|----------|--------|
| `--accent-color` | `#5C7CFA` (Indigo) | Заменён с `#00F0FF` (Cyan) |
| `--text-primary` | `#D1D5DB` | Снижен контраст с `#E2E8F0` |
| `--selection-bg` | `rgba(92, 124, 250, 0.15)` | Обновлён под новый акцент |
| Тени | Opacity снижен ~30% | Все 3 темы |
| Кнопки | `transition-colors` only | Убраны `scale` трансформации |
| `pulse-glow` анимация | **Удалена** | Убрана из Tailwind config |

---

## 5. Архитектура (FSD-Lite)

### 5.1 Слои

```
nova-web/
├── app/                    # Next.js App Router — страницы и layouts
│   ├── (app)/              # Защищённые роуты (требуют session cookie)
│   │   ├── chat/           # Чат: пустое состояние + [id] с 5 компонентами
│   │   ├── profile/        # Профиль пользователя
│   │   ├── settings/       # Настройки: 4 подстраницы + layout с навигацией
│   │   ├── app-shell.tsx   # Responsive shell: sidebar + main + bottom nav
│   │   └── sidebar.tsx     # Список чатов, поиск, навигация
│   ├── (auth)/             # Auth: create + restore seed
│   ├── _landing/           # Компоненты лендинга (не роуты)
│   ├── help/               # FAQ
│   └── whitepaper/         # Техническая документация
│
├── entities/               # Domain types
│   ├── message/types.ts    # EncryptedEnvelope, DecryptedMessage, ChatPreview
│   └── user/types.ts       # UserIdentity, UserProfile, PresenceStatus, ZkpReputation
│
├── features/               # Feature-модули (UI + логика)
│   ├── auth/               # Seed generation, display, verify, warning
│   ├── calls/              # Voice/video calls (заглушки)
│   ├── groups/             # Create group, group settings (заглушки)
│   ├── media/              # File browser, lightbox (заглушки)
│   ├── profile/            # Identity, status, reputation, QR, avatar
│   ├── search/             # Global search, add contact
│   ├── seed-input/         # Seed restore, virtual keyboard
│   ├── settings/           # 15 секций настроек
│   └── system/             # Device sync, ZKP proof (заглушки)
│
├── shared/                 # Переиспользуемая инфраструктура
│   ├── config/             # themes.ts, metadata.ts
│   ├── hooks/              # use-panic, use-privacy-overlay, use-swipe
│   ├── lib/                # crypto.ts (BIP-39), constants.ts
│   ├── providers/          # ThemeProvider, PrivacyProvider
│   ├── stores/             # settings-store, theme-store, mobile-nav-store
│   └── ui/                 # 9 shared-компонентов
│
└── middleware.ts            # IP-redaction, session guard
```

### 5.2 Рендеринг

| Тип | Использование |
|-----|--------------|
| Server Components | Лендинг, help, whitepaper, root layout, auth layout, app layout |
| Client Components | Все интерактивные: чат, настройки, профиль, sidebar, seed input |
| Middleware | IP-заголовки redaction, session cookie guard |

### 5.3 Responsive (Mobile First)

| Элемент | Desktop (md+) | Mobile (<md) |
|---------|--------------|--------------|
| Sidebar | Всегда видимый, `md:flex md:relative` | Hidden, overlay при открытии, backdrop |
| Bottom Nav | Скрыт | Фиксированный, 4 пункта, safe-area |
| Settings Nav | Vertical sidebar 200px | Horizontal scrollable pills |
| Touch targets | Стандартные | `min-h-[44px]`, увеличенные padding |
| Swipe | Нет | Edge-swipe для открытия sidebar |

---

## 6. Нереализованные модули (Backend-зависимые)

| Модуль | Статус | Блокер |
|--------|--------|--------|
| Реальная Ed25519 авторизация | **Заглушка** (dev-cookie) | Auth Service |
| Signal Protocol шифрование | **TODO в коде** | Key Service + libsignal-client WASM |
| WebSocket соединение | **UI готов** (ConnectionStatusBanner) | WS Gateway |
| Sealed Sender | **UI бейджи готовы** | Chat Service + Crypto |
| OHTTP Relay | **UI selector готов** | API Gateway + Relay инфра |
| Presence (online/offline) | **Мок-данные** | Presence Service (Lazy model) |
| ZKP Anti-Spam | **UI экран готов** | Anti-Spam Service + gnark |
| Push-уведомления | **UI toggles готовы** | Push Service |
| Групповые чаты (MLS) | **UI заглушки** | Group Service + MLS |
| Voice/Video calls | **UI заглушки** | Media Service + WebRTC |
| Медиа-загрузка | **UI заглушки** | Media Service + MinIO |
| Device sync | **UI заглушка** | Key Service + Multi-device protocol |
| Поиск | **UI заглушка** | Search Service |

---

## 7. Сводка

| Метрика | Значение |
|---------|----------|
| Файлов (.ts/.tsx/.css) | 95 |
| Роутов (всего) | 14 |
| Shared UI компонентов | 9 |
| Feature-компонентов | 38 |
| Zustand stores | 3 |
| Hooks | 3 |
| Providers | 2 |
| Entities (domain types) | 2 |
| Макс. размер файла | 248 строк |
| Файлов > 300 строк | 0 |
| AI-следы в коде | 0 |
| TODO-маркеры | 3 (crypto-интеграция) |
| Console.log (debug) | 3 (mock-handlers) |

**Фронтенд готов к интеграции с Backend. Все UI-компоненты реализованы, палитра Muted Cyber v2.8 применена, mobile-адаптация завершена. Блокер — 12 микросервисов Backend.**
