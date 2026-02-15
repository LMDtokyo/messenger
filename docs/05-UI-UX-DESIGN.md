# UI/UX Design — Nova Web Client

> Ревизия: **v2.2 (2026)** — Cyber-Minimalism, Dark Stealth, Zero-Trace UX, SSR/SEO (Next.js 15)

---

## Визуальная концепция

### Design Language: Cyber-Minimalism

**Философия:** Интерфейс Nova — это **цифровое убежище**. Ничего лишнего. Каждый пиксель несёт функцию. Безопасность не декларируется баннерами — она **ощущается** через дизайн.

**Метафора: "Black Box"**
- Снаружи — непроницаемая тёмная поверхность
- Внутри — идеальный порядок, точность, контроль
- Информация раскрывается только тому, кому предназначена

### Принципы

| # | Принцип | Реализация |
|---|---------|-----------|
| 1 | **Content First** | Нулевой визуальный шум. Только контент и действия |
| 2 | **Progressive Disclosure** | Сложные функции скрыты, пока не нужны |
| 3 | **Security as UX** | Безопасность не мешает, а встроена в каждый жест |
| 4 | **Dark by Default** | Тёмная тема — единственная. Светлая не предусмотрена |
| 5 | **Zero Decoration** | Никаких градиентов, теней, орнаментов. Только структура |

---

## Цветовая палитра: The Stealth Palette

### Основные цвета

| Роль | Имя | HEX | HSL | Применение |
|------|-----|-----|-----|-----------|
| Background | Deep Space Black | `#050505` | 0, 0%, 2% | Основной фон приложения |
| Surface | Obsidian | `#121212` | 0, 0%, 7% | Карточки, панели, блоки |
| Surface Elevated | Graphite | `#1A1A1A` | 0, 0%, 10% | Hover-состояния, выделение |
| Border | Smoke | `#2A2A2A` | 0, 0%, 16% | Разделители, границы блоков |

### Акцентные цвета

| Роль | Имя | HEX | Применение |
|------|-----|-----|-----------|
| Primary Accent | Nova Cyan | `#00F0FF` | CTA-кнопки, активные элементы, ваши сообщения |
| Secondary Accent | Electric Violet | `#8B5CF6` | Вторичные действия, групповые индикаторы |
| Success / Security | Emerald Pulse | `#10B981` | Подтверждённые ключи, верифицированные контакты |
| Warning | Amber Glow | `#F59E0B` | Key changed, pre-key пул истощается |
| Danger | Signal Red | `#EF4444` | Ошибки, Panic Button, невалидный ключ |

### Текст

| Роль | HEX | Opacity | Применение |
|------|-----|---------|-----------|
| Primary Text | `#E2E8F0` | 100% | Основной контент, сообщения |
| Secondary Text | `#94A3B8` | 100% | Метаданные, timestamps, подсказки |
| Disabled Text | `#475569` | 100% | Неактивные элементы |
| Accent Text | `#00F0FF` | 100% | Ссылки, интерактивные элементы |

### Правила использования цвета

```
Accent colors:
  - Максимум 5-10% площади экрана
  - Только для actionable элементов
  - Никогда для декора

Nova Cyan (#00F0FF):
  - Кнопка отправки сообщения
  - Индикатор "вы онлайн"
  - Активная вкладка
  - Ваши сообщения (левый border)

Emerald Pulse (#10B981):
  - Verified key badge
  - Sealed Sender подтверждён
  - Успешная синхронизация устройств
  - "Safety Number verified"

Signal Red (#EF4444):
  - Panic Button
  - "Identity Key changed" alert
  - Failed message delivery
  - ZKP credential expired
```

---

## Типографика

### Шрифтовая система

| Роль | Шрифт | Weight | Fallback |
|------|-------|--------|----------|
| UI / Body | **Inter** | 400, 500, 600 | system-ui, -apple-system |
| Headings | **Inter** | 600, 700 | system-ui |
| Monospace | **JetBrains Mono** | 400, 500 | ui-monospace, Consolas |

### Шкала размеров

| Token | Size | Line Height | Letter Spacing | Применение |
|-------|------|-------------|----------------|-----------|
| `text-xs` | 11px | 16px | +0.02em | Timestamps, метки |
| `text-sm` | 13px | 20px | +0.01em | Secondary info, captions |
| `text-base` | 15px | 24px | 0 | Сообщения, основной текст |
| `text-lg` | 17px | 28px | -0.01em | Имена контактов |
| `text-xl` | 20px | 28px | -0.02em | Заголовки секций |
| `text-2xl` | 24px | 32px | -0.03em | H2, названия экранов |
| `text-3xl` | 30px | 36px | -0.04em | H1, экран приветствия |

### Monospace — для криптографических данных

```
Применение JetBrains Mono:
  - Seed Phrase (24 слова): 16px, weight 500, letter-spacing: +0.05em
  - Key Fingerprint: 13px, weight 400, разделение по 4 символа
  - Safety Number: 20px, weight 500, разделение по 5 цифр
  - Device ID: 13px, weight 400

Пример отображения:
  Fingerprint: "a1b2 c3d4 e5f6 7890 abcd ef12 3456 7890"
  Safety Number: "12345 67890 12345 67890 12345 67890"
  Seed Phrase:
    1. abandon    7. absorb    13. abstract   19. abuse
    2. ability    8. abstract  14. absurd     20. access
    3. able       9. absurd    15. abuse      21. accident
    ...
```

---

## Layout: Adaptive Grid System

### Desktop (> 1280px): Three-Panel Layout

```
┌──────────────────────────────────────────────────────────────────┐
│  ┌─────────┐  ┌──────────────────────────┐  ┌────────────────┐  │
│  │         │  │                          │  │                │  │
│  │ Sidebar │  │       Chat Area          │  │  Detail Panel  │  │
│  │         │  │                          │  │                │  │
│  │ 280px   │  │       flex-1             │  │    320px       │  │
│  │         │  │                          │  │                │  │
│  │ Chats   │  │  Messages               │  │  Contact Info  │  │
│  │ Search  │  │  Input                   │  │  Key Status    │  │
│  │ Settings│  │  Sealed Sender ✓         │  │  Safety Number │  │
│  │         │  │                          │  │  Devices       │  │
│  │         │  │                          │  │  Shared Media  │  │
│  └─────────┘  └──────────────────────────┘  └────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

### Tablet (768px — 1279px): Two-Panel Layout

```
┌─────────────────────────────────────────────┐
│  ┌──────────┐  ┌──────────────────────────┐ │
│  │          │  │                          │ │
│  │ Sidebar  │  │      Chat Area           │ │
│  │  280px   │  │       flex-1             │ │
│  │          │  │                          │ │
│  └──────────┘  └──────────────────────────┘ │
└─────────────────────────────────────────────┘
Detail Panel → открывается как Slide-over справа
```

### Mobile Web (< 768px): Single-Panel with Navigation

```
┌─────────────────────┐
│  ┌─────────────────┐│
│  │   Top Bar       ││
│  │   Back | Title  ││
│  ├─────────────────┤│
│  │                 ││
│  │   Content Area  ││
│  │   (full width)  ││
│  │                 ││
│  │                 ││
│  ├─────────────────┤│
│  │   Bottom Nav    ││
│  │ Chats|Search|Me ││
│  └─────────────────┘│
└─────────────────────┘

Навигация: Chats ↔ Chat ↔ Detail (стек)
Quick Access: Seed-фраза и настройки анонимности — 1 тап из профиля
```

### Grid-система

```css
/* CSS Custom Properties */
--sidebar-width: 280px;
--detail-width: 320px;
--content-padding: 16px;
--message-max-width: 520px;
--gap: 1px;  /* Минимальный разделитель между панелями */
```

---

## Компоненты интерфейса

### Кнопки

| Тип | Стиль | Радиус | Применение |
|-----|-------|--------|-----------|
| Primary | Solid, Nova Cyan bg | 4px | Отправить, Подтвердить |
| Secondary | Ghost, Cyan border | 4px | Отмена, Назад |
| Danger | Solid, Signal Red bg | 4px | Удалить, Panic Button |
| Icon | Transparent, 32×32 | 4px | Действия в toolbar |
| Fab | Solid, Cyan, 48×48 | 8px | Новый чат (mobile) |

```
Состояния кнопок:
  Default  → bg: accent color, opacity: 1
  Hover    → Glassmorphism overlay (white 5%), scale: 1.02
  Active   → scale: 0.98, brightness: 0.9
  Disabled → opacity: 0.3, cursor: not-allowed
  Loading  → Skeleton pulse animation

Glassmorphism hover effect:
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(4px);
  transition: all 150ms cubic-bezier(0.4, 0, 0.2, 1);
```

### Поля ввода

```
Стиль: Borderless, bottom-line only

Состояния:
  Default  → bottom border: #2A2A2A (Smoke)
  Focus    → bottom border: #00F0FF (Nova Cyan), 2px
             + glow: 0 1px 8px rgba(0, 240, 255, 0.15)
  Error    → bottom border: #EF4444 (Signal Red)
  Disabled → opacity: 0.4

Анимация фокуса:
  border-bottom расширяется от центра к краям (scaleX: 0 → 1)
  Длительность: 200ms
  Easing: cubic-bezier(0.4, 0, 0.2, 1)

Message Input:
  - Многострочный textarea
  - Минимальная высота: 44px
  - Максимальная высота: 160px (затем scroll)
  - Placeholder: "Write a message..." (#475569)
  - Иконки: Attach | Send (появляется при наличии текста)
```

### Сообщения (Message Bubbles) — OffscreenCanvas Rendering

**ВАЖНО: MessageList рендерится через OffscreenCanvas**

```
Почему OffscreenCanvas:
  1. Защита от парсинга — браузерные расширения НЕ могут прочитать текст из canvas
     (в отличие от DOM-элементов, доступных через document.querySelector)
  2. Производительность — рендеринг в Web Worker (отдельный поток)
     - Main thread свободен для обработки input и анимаций
     - Стабильные 60 FPS даже при 10K+ сообщений в чате
  3. Anti-scraping — невозможно программно извлечь текст сообщений

Архитектура:
  Main Thread                  Web Worker
  ┌──────────┐                ┌───────────────────┐
  │ React UI │ ──transfer──→  │ OffscreenCanvas   │
  │ (input,  │                │ - Text rendering   │
  │  scroll, │  ←drawFrame──  │ - Bubble layout    │
  │  events) │                │ - Scroll viewport  │
  └──────────┘                └───────────────────┘

  - Canvas передаётся через transferControlToOffscreen()
  - Сообщения передаются как ArrayBuffer (не DOM nodes)
  - Шрифты: FontFace API загружает Inter + JetBrains Mono в Worker
  - Selection/Copy: кастомный механизм (canvas hit-testing → clipboard API)

Fallback:
  - Если OffscreenCanvas недоступен → стандартный DOM-рендеринг
  - Feature detection: typeof HTMLCanvasElement.prototype.transferControlToOffscreen
```

**Визуальная спецификация bubble:**

```
┌────────────────────────────────────────────┐
│                                            │
│  Incoming Message (собеседник):             │
│  ┌──────────────────────────┐              │
│  │ Display Name        12:34│  ← #94A3B8  │
│  │ Message text here...     │  ← #E2E8F0  │
│  │                 🔒 ✓✓    │  ← status   │
│  └──────────────────────────┘              │
│  bg: #121212 (Obsidian)                    │
│  border-left: none                         │
│  border-radius: 0 12px 12px 0              │
│                                            │
│              Outgoing Message (вы):         │
│              ┌──────────────────────────┐   │
│              │ Message text here...     │   │
│              │                 🔒 ✓✓ 12:34│  │
│              └──────────────────────────┘   │
│              bg: #0A1628 (deep blue tint)   │
│              border-left: 2px #00F0FF       │
│              border-radius: 12px 0 0 12px   │
│                                            │
└────────────────────────────────────────────┘

Индикаторы:
  🔒 Sealed Sender confirmed (иконка запечатанного конверта)
  ✓  Delivered
  ✓✓ Read
  ⏳ Sending
  ⚠  Failed (красный)

Группировка:
  Сообщения от одного автора < 2 мин → без повтора имени/аватара
  Разделитель по дате: "Today", "Yesterday", "Jan 15, 2026"
```

### Chat List Item

```
┌────────────────────────────────────────┐
│ ┌──┐  Display Name           12:34    │
│ │AV│  Last message preview...   (3)   │
│ └──┘  🔒 E2E │ ● Online              │
└────────────────────────────────────────┘

Элементы:
  Avatar: 40×40, border-radius: 8px (не круг — квадрат с радиусом)
  Name: text-lg, weight 500, #E2E8F0
  Preview: text-sm, #94A3B8, truncate 1 line
  Time: text-xs, #94A3B8
  Unread badge: 20×20, bg Nova Cyan, text #050505, weight 600
  Status dot: 8×8, Emerald Pulse (online) / transparent (offline)
  E2E badge: 🔒 text-xs, #10B981

Active chat:
  bg: #1A1A1A (Graphite)
  left border: 2px Nova Cyan

Hover:
  bg: #161616
  transition: 120ms
```

### Security Status Components

#### Sealed Sender Badge

```
┌──────────────────────────────────┐
│  ◉ Sealed Sender Active         │
│  Server cannot see sender       │
└──────────────────────────────────┘

Стиль:
  bg: rgba(16, 185, 129, 0.08)  (Emerald, 8% opacity)
  border: 1px solid rgba(16, 185, 129, 0.2)
  border-radius: 4px
  padding: 6px 10px
  text: #10B981, text-xs
  icon: ◉ (пульсирующий, 2s cycle)
```

#### Key Verification Card

```
┌──────────────────────────────────────┐
│  🔑 Safety Number                    │
│                                      │
│  12345 67890 12345                   │  ← JetBrains Mono
│  67890 12345 67890                   │     20px, #E2E8F0
│                                      │
│  ✅ Verified    [Compare QR Code]    │
│                                      │
│  Last verified: Jan 10, 2026         │
└──────────────────────────────────────┘

bg: #121212
border: 1px solid #2A2A2A
Verified badge: Emerald Pulse
```

#### ZKP Credential Status

```
┌──────────────────────────────────────┐
│  ◈ Anonymous Credential             │
│                                      │
│  Status: Valid                       │
│  Expires: 23h 14m                    │
│  Messages remaining: 847 / 1000      │
│                                      │
│  ████████████░░░  84.7%              │
└──────────────────────────────────────┘

Progress bar:
  bg: #2A2A2A
  fill: gradient(Nova Cyan → Electric Violet)
  height: 4px
  border-radius: 2px

◈ icon: пульсация Electric Violet (1.5s cycle)
```

---

## Экраны приложения

### 1. Welcome / Onboarding

```
┌──────────────────────────────────────────┐
│                                          │
│              ◇ NOVA                      │  ← Logo, Nova Cyan
│                                          │
│     Your Digital Sanctuary               │  ← text-3xl, #E2E8F0
│                                          │
│     No phone. No email. No trace.        │  ← text-base, #94A3B8
│                                          │
│     ┌──────────────────────────────┐     │
│     │   Create New Identity        │     │  ← Primary Button
│     └──────────────────────────────┘     │
│                                          │
│     ┌──────────────────────────────┐     │
│     │   Restore from Seed Phrase   │     │  ← Secondary Button
│     └──────────────────────────────┘     │
│                                          │
│     Privacy Policy                       │  ← text-xs link
│                                          │
└──────────────────────────────────────────┘

Фон: #050505 с subtle grid pattern (opacity: 0.03)
Лого: геометрическая фигура (ромб / октаэдр), анимация: медленное вращение
```

### 2. Seed Phrase Generation

```
┌──────────────────────────────────────────┐
│                                          │
│  Your Recovery Seed Phrase               │  ← text-2xl
│  Write these 24 words down. This is      │
│  the ONLY way to recover your account.   │  ← text-sm, #94A3B8
│                                          │
│  ┌────────────────────────────────────┐  │
│  │                                    │  │
│  │   1. abandon    13. abstract       │  │  ← JetBrains Mono
│  │   2. ability    14. absurd         │  │     16px, #E2E8F0
│  │   3. able       15. abuse          │  │
│  │   4. about      16. access         │  │
│  │   5. above      17. accident       │  │
│  │   6. absent     18. account        │  │
│  │   7. absorb     19. accuse         │  │
│  │   8. abstract   20. achieve        │  │
│  │   9. absurd     21. acid           │  │
│  │  10. abuse      22. acoustic       │  │
│  │  11. access     23. acquire        │  │
│  │  12. accident   24. across         │  │
│  │                                    │  │
│  └────────────────────────────────────┘  │
│                                          │
│  ⚠ Never share. Never screenshot.       │  ← Warning, Amber
│    Never store digitally.                │
│                                          │
│  ┌──────────────────────────────────┐    │
│  │     I've Written It Down →       │    │  ← Primary Button
│  └──────────────────────────────────┘    │
│                                          │
└──────────────────────────────────────────┘

Seed block:
  bg: #0A0A0A
  border: 1px solid #2A2A2A
  font: JetBrains Mono
  Номера слов: #475569
  Слова: #E2E8F0

Security:
  Запрет скриншота (Permissions Policy)
  Запрет выделения текста (user-select: none)
  Слова исчезают через 5 минут (таймер на экране)
  Blur при потере фокуса вкладки
```

### 3. Seed Phrase Entry (восстановление)

```
┌──────────────────────────────────────────┐
│                                          │
│  Enter Your Seed Phrase                  │
│                                          │
│  ┌────────────────────────────────────┐  │
│  │  Secure Input Mode Active 🔒      │  │  ← Emerald badge
│  │  Virtual keyboard enabled          │  │
│  │                                    │  │
│  │  ┌──────┐ ┌──────┐ ┌──────┐       │  │
│  │  │ 1.   │ │ 2.   │ │ 3.   │       │  │  ← Input fields
│  │  │      │ │      │ │      │       │  │     per word
│  │  └──────┘ └──────┘ └──────┘       │  │
│  │  ┌──────┐ ┌──────┐ ┌──────┐       │  │
│  │  │ 4.   │ │ 5.   │ │ 6.   │       │  │
│  │  │      │ │      │ │      │       │  │
│  │  └──────┘ └──────┘ └──────┘       │  │
│  │  ... (до 24)                       │  │
│  │                                    │  │
│  │  ┌─────────────────────────────┐   │  │
│  │  │  q w e r t y u i o p       │   │  │  ← Virtual keyboard
│  │  │   a s d f g h j k l        │   │  │
│  │  │    z x c v b n m ⌫         │   │  │
│  │  │  [space]        [next →]    │   │  │
│  │  └─────────────────────────────┘   │  │
│  └────────────────────────────────────┘  │
│                                          │
│  ┌──────────────────────────────────┐    │
│  │        Restore Identity →        │    │
│  └──────────────────────────────────┘    │
│                                          │
└──────────────────────────────────────────┘

Virtual Keyboard:
  - Защита от кейлогеров (перехват ввода невозможен)
  - Рандомизация позиций клавиш через crypto.getRandomValues()
  - Автодополнение из BIP-39 словаря (2048 слов)
  - На физической клавиатуре: поле НЕ является стандартным <input>
  - Clipboard disabled (paste запрещён)
  - Ввод через Canvas-based элемент (не DOM input)

Eye-tracking Protection Layer:
  - При нажатии клавиши символ отображается на 100ms, затем заменяется на "●"
  - Предотвращает считывание ввода через eye-tracking / shoulder surfing
  - Даже при записи экрана — 100ms недостаточно для надёжного распознавания
  - Реализация:
    1. onKeyPress → показать символ в поле
    2. setTimeout(100ms) → заменить на mask-символ "●"
    3. Финальная фраза хранится в WASM-буфере, не в JS-переменной
  - Настройка: пользователь может отключить (Settings → Security → Seed Input Masking)
```

### 4. Main Chat View (Desktop)

```
┌──────────────────────────────────────────────────────────────────┐
│ Sidebar (280px)      │ Chat (flex-1)              │ Detail (320px)│
│──────────────────────│────────────────────────────│───────────────│
│ ┌──────────────────┐ │ ┌──────────────────────┐  │ ┌───────────┐│
│ │ 🔍 Search...     │ │ │ Alice          ● Online│ │ │  ┌──┐    ││
│ └──────────────────┘ │ │ 🔒 Sealed │ E2E ✓     │ │ │  │AV│    ││
│                      │ └──────────────────────┘  │ │  └──┘    ││
│ ┌──────────────────┐ │                           │ │           ││
│ │ ● Alice    12:34 │ │   ┌─────────────────┐     │ │  Alice    ││
│ │   Hey, check...  │ │   │ Hey, check this │     │ │           ││
│ ├──────────────────┤ │   │ out!       12:30│     │ │  ────────── ││
│ │   Bob      12:20 │ │   └─────────────────┘     │ │           ││
│ │   Thanks fo...   │ │                           │ │  Key      ││
│ ├──────────────────┤ │          ┌──────────────┐  │ │  a1b2 c3d4││
│ │   Group    11:50 │ │          │ Sure, here   │  │ │  e5f6 7890││
│ │   Carol: I th... │ │          │ it is  12:31 │  │ │           ││
│ ├──────────────────┤ │          │         🔒 ✓✓│  │ │  ✅ Verified│
│ │   ...            │ │          └──────────────┘  │ │           ││
│ │                  │ │                           │ │  ────────── ││
│ │                  │ │   ┌─────────────────┐     │ │           ││
│ │                  │ │   │ Nice! 🔒   12:33│     │ │  Devices  ││
│ │                  │ │   └─────────────────┘     │ │  📱 iPhone ││
│ │                  │ │                           │ │  💻 MacBook││
│ │                  │ │                           │ │           ││
│ │──────────────────│ │ ┌──────────────────────┐  │ │  ────────── ││
│ │ ⚙ Settings      │ │ │ Write a message... 📎│  │ │  🔒 Sealed ││
│ │ 🚨 Panic        │ │ └──────────────────────┘  │ │  ◈ ZKP ✓  ││
│ └──────────────────┘ │                           │ └───────────┘│
└──────────────────────────────────────────────────────────────────┘
```

---

## UX-фишки анонимности

### 1. Panic Button

```
Расположение:
  Desktop: нижняя часть Sidebar, красная иконка 🚨
  Mobile: Settings → первый пункт, или gesture (3-tap на status bar)
  Keyboard: Ctrl+Shift+X (или Cmd+Shift+X на macOS)

Действия при активации (строго < 500ms):
  1. Мгновенное закрытие всех WebSocket/QUIC соединений (close())
  2. Очистка localStorage + sessionStorage (synchronous, ~1ms)
  3. Очистка IndexedDB — все object stores:
     - indexedDB.deleteDatabase('nova-messages')
     - indexedDB.deleteDatabase('nova-keys')
     - indexedDB.deleteDatabase('nova-contacts')
  4. Очистка Service Worker cache:
     - caches.keys() → caches.delete() для каждого cache name
     - navigator.serviceWorker.getRegistrations() → unregister()
  5. Очистка in-memory state (Zustand store reset, WASM memory zero-fill)
  6. Redirect на пустую страницу (или Google)

Гарантия < 500ms:
  - Все операции запускаются параллельно через Promise.all()
  - IndexedDB deletion — async, но не блокирует redirect
  - Service Worker unregister — fire-and-forget
  - Redirect выполняется через window.location.replace() (без записи в history)

Опциональные настройки:
  [ ] Удалить все сообщения с устройства
  [ ] Удалить Seed Phrase с устройства
  [ ] Перенаправить на указанный URL
  [ ] Автоактивация при 3 неудачных попытках PIN

UI:
  Кнопка: bg Signal Red, text white, "Emergency Exit"
  Подтверждение: НЕТ (мгновенное действие)
  Анимация: красная вспышка (50ms) → fade to white → redirect
```

### 2. Privacy Overlay

```
Trigger: вкладка теряет фокус (document.visibilityState === 'hidden')

Действие:
  1. Blur filter на весь контент: filter: blur(20px)
  2. Overlay с иконкой Nova и текстом "Nova is locked"
  3. Transition: 100ms (мгновенное, но плавное)

Снятие:
  - При возврате фокуса
  - Опционально: требовать PIN / biometric (Web Authn API)

Настройки пользователя:
  [x] Blur when tab is not focused (default: ON)
  [ ] Require PIN on return
  Blur delay: [Instant ▾] | 3 sec | 5 sec
```

### 3. Screenshot Protection

```
CSS:
  .sensitive-content {
    -webkit-user-select: none;
    user-select: none;
  }

Permissions Policy Header:
  Permissions-Policy: display-capture=()

DRM-подход (ограниченный):
  - Содержимое чатов рендерится в <canvas> (невозможно скопировать как текст)
  - Seed Phrase overlay поверх видео-элемента (EME API)

Ограничения:
  - Полная защита от скриншотов невозможна в браузере
  - Это защита от случайного, не от целенаправленного
  - Предупреждение пользователю: "Screenshots may compromise your privacy"
```

### 4. Message Disappearing Mode

```
UI:
  Toggle в header чата: 🕐 icon
  Выбор TTL: 30s | 5m | 1h | 24h | 7d

Визуализация:
  Сообщение с TTL:
    Тонкая progress-bar снизу сообщения (gradient: Cyan → transparent)
    Opacity уменьшается в последние 10% TTL
    Финальная анимация: dissolve (частицы, 300ms)

  Индикатор в чате:
    "🕐 Messages disappear after 24h" — banner top of chat
    text-xs, #94A3B8, bg: rgba(139, 92, 246, 0.06)
```

---

## Микро-взаимодействия и анимации

### Общие принципы

```
Timing:
  Быстрые действия:     120-150ms (hover, tap)
  Стандартные переходы:  200-250ms (panels, modals)
  Сложные анимации:      300-400ms (page transitions)
  Акцентные:             500-800ms (success, alerts)

Easing:
  Enter:    cubic-bezier(0.0, 0.0, 0.2, 1)   — decelerate
  Exit:     cubic-bezier(0.4, 0.0, 1.0, 1)    — accelerate
  Standard: cubic-bezier(0.4, 0.0, 0.2, 1)    — ease-in-out

Принцип: "Physics, not magic"
  Всё движется как реальный объект — с инерцией и замедлением
```

### Сообщения

| Действие | Анимация | Длительность |
|----------|----------|-------------|
| Новое входящее | Slide-in слева + fade-in | 250ms, decelerate |
| Новое исходящее | Slide-in снизу + scale(0.95→1) | 200ms, decelerate |
| Доставлено (✓) | Fade-in, scale pulse | 150ms |
| Прочитано (✓✓) | Вторая галочка: slide-in от первой | 150ms, delay 100ms |
| Удаление | Collapse height + fade-out | 200ms, accelerate |
| Disappearing | Dissolve (opacity + blur) | 400ms |

### ZKP Credential Indicator

```
Пульсация подтверждённого статуса:
  ◈ icon: Electric Violet
  Animation: glow pulse
    0%:   box-shadow: 0 0 4px rgba(139, 92, 246, 0.3)
    50%:  box-shadow: 0 0 12px rgba(139, 92, 246, 0.5)
    100%: box-shadow: 0 0 4px rgba(139, 92, 246, 0.3)
  Duration: 2s, infinite

При обновлении credential:
  Flash: Electric Violet → Nova Cyan → settle to Emerald
  Duration: 800ms
```

### Sealed Sender Confirmation

```
При первом сообщении в чат:
  1. Lock icon (🔒) appears: scale(0 → 1) + rotation(180deg)
  2. Text "Sealed Sender Active" slides in
  3. Brief Emerald glow on message border
  Duration: 500ms total
```

### Typing Indicator

```
Три точки, волновая анимация:
  ┌───────────────┐
  │ Alice typing  │
  │ ● ● ●        │
  └───────────────┘

  Каждая точка: translateY(0 → -4px → 0)
  Stagger: 150ms между точками
  Cycle: 1.2s
  Цвет: #94A3B8

  bg: #121212 (Obsidian)
  Появление: fade-in 150ms
  Исчезновение: fade-out 150ms
```

### Connection Status

```
Connecting:
  Top bar: 2px height, Nova Cyan
  Animation: indeterminate progress (shimmer left → right)

Connected:
  Bar: fade-out 300ms

Disconnected:
  Top bar: Signal Red, static
  Text: "Reconnecting..." + spinner

Reconnected:
  Bar: Red → Emerald → fade-out
  Duration: 1s total
```

---

## Accessibility

| Требование | Реализация |
|-----------|-----------|
| Contrast Ratio | AAA (> 7:1) для primary text на #050505 |
| Keyboard Navigation | Full tab navigation, focus ring: 2px Nova Cyan |
| Screen Reader | ARIA labels на все интерактивные элементы |
| Reduced Motion | `prefers-reduced-motion`: отключает все анимации |
| Font Scaling | rem-based sizing, поддержка до 200% scale |
| Focus Indicator | 2px outline, Nova Cyan, offset 2px |

---

## SSR/SEO: Серверный рендеринг + индексация

### Гибридная архитектура Next.js 15

Nova использует **гибридный рендеринг**: публичные страницы — SSR/SSG для SEO, приватные страницы — Client Components для E2E crypto.

```
Публичные страницы (Server Components / SSG):
┌─────────────────────────────────────────────────────────────────┐
│  Маршрут               │ Стратегия    │ Индексация │ Кэш       │
│─────────────────────────┼──────────────┼────────────┼───────────│
│  /                      │ SSG          │ ✅ index   │ ISR 1h    │
│  /about                 │ SSG          │ ✅ index   │ ISR 24h   │
│  /download              │ SSG          │ ✅ index   │ ISR 24h   │
│  /privacy-policy        │ SSG          │ ✅ index   │ ISR 7d    │
│  /security              │ SSG          │ ✅ index   │ ISR 24h   │
│  /groups/public/[id]    │ SSR          │ ✅ index   │ ISR 1h    │
│─────────────────────────┼──────────────┼────────────┼───────────│
│  /chat/*                │ Client only  │ ❌ noindex │ —         │
│  /settings/*            │ Client only  │ ❌ noindex │ —         │
│  /seed/*                │ Client only  │ ❌ noindex │ —         │
│  /verify/*              │ Client only  │ ❌ noindex │ —         │
└─────────────────────────────────────────────────────────────────┘
```

### Metadata API — SEO-оптимизация

```
Каждый публичный маршрут использует Next.js Metadata API:

// app/layout.tsx — глобальные метаданные
export const metadata: Metadata = {
  metadataBase: new URL('https://koto.run'),
  title: { default: 'Nova — Anonymous Messenger', template: '%s | Nova' },
  description: 'Zero-trace encrypted messaging. No phone. No email. No trace.',
  openGraph: {
    type: 'website',
    siteName: 'Nova Messenger',
    images: [{ url: '/og-image.png', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true },
};

// app/chat/layout.tsx — запрет индексации приватных страниц
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// app/groups/public/[id]/page.tsx — динамические метаданные
export async function generateMetadata({ params }): Promise<Metadata> {
  const group = await getPublicGroupMetadata(params.id);
  return {
    title: group.name,
    description: `Public group: ${group.description}`,
    openGraph: { images: [group.avatar_url] },
  };
}

Дополнительно:
  - robots.txt: Disallow /chat/, /settings/, /seed/, /verify/
  - sitemap.xml: автогенерация через next-sitemap (публичные маршруты)
  - JSON-LD structured data для Landing Page
```

### Streaming SSR + Suspense: мгновенный UI

```
Проблема: Пользователь открывает /chat/[id] — нужно отобразить UI мгновенно,
          пока клиентские компоненты загружают WASM и расшифровывают сообщения.

Решение: Streaming SSR с React Suspense boundaries

Поток рендеринга /chat/[id]:

  t=0ms     Server flush: HTML shell
            ┌──────────────────────────────────────────────────────┐
            │ Sidebar (SSR)  │ ░░ Loading chat ░░  │ ░░ Detail ░░ │
            └──────────────────────────────────────────────────────┘

  t=100ms   Server stream: Chat list metadata
            ┌──────────────────────────────────────────────────────┐
            │ ● Alice  12:34 │ ░░ Loading chat ░░  │ ░░ Detail ░░ │
            │   Bob    12:20 │                     │              │
            │   Group  11:50 │                     │              │
            └──────────────────────────────────────────────────────┘

  t=300ms   Client hydration: Skeleton → OffscreenCanvas init
            ┌──────────────────────────────────────────────────────┐
            │ ● Alice  12:34 │ ████████████████████ │ Alice       │
            │   Bob    12:20 │ ████████████████████ │ Key: a1b2...│
            │   Group  11:50 │ ████ skeleton █████ │ ✅ Verified  │
            └──────────────────────────────────────────────────────┘

  t=1000ms  WASM loaded + messages decrypted
            ┌──────────────────────────────────────────────────────┐
            │ ● Alice  12:34 │ Hey, check this out! │ Alice       │
            │   Bob    12:20 │ Sure, here it is     │ Key: a1b2...│
            │   Group  11:50 │ Write a message... 📎│ ✅ Verified  │
            └──────────────────────────────────────────────────────┘

Suspense Boundaries:

  <ChatLayout>                               ← Server Component (instant)
    <Suspense fallback={<SidebarSkeleton />}>
      <ChatList />                           ← Server Component (stream)
    </Suspense>
    <Suspense fallback={<MessagesSkeleton />}>
      <MessagesView />                       ← Client Component (hydrate → decrypt)
    </Suspense>
    <Suspense fallback={<DetailSkeleton />}>
      <ContactDetail />                      ← Server Component (stream)
    </Suspense>
  </ChatLayout>

Skeleton дизайн:
  - Pulse animation: bg Obsidian → Graphite → Obsidian (1.5s cycle)
  - Форма скелетонов повторяет реальный контент (bubble shapes)
  - Цвет: #1A1A1A → #222222 shimmer
  - Не показывать количество сообщений (privacy: наблюдатель не должен видеть объём)
```

### Анонимный SSR: OHTTP-совместимый рендеринг

```
КРИТИЧЕСКОЕ ТРЕБОВАНИЕ: Next.js SSR НЕ должен логировать IP пользователей.

Архитектура запросов:

  Публичные страницы (/, /about, /download):
    Client → Cloudflare CDN → Static HTML (кэш)
    IP видим Cloudflare, но NOT logged by Nova

  Аутентифицированные SSR (/chat, /settings):
    Client → OHTTP Relay (DC-A) → Next.js Server (DC-B) → response
    Next.js видит IP OHTTP Relay, НЕ клиента

Реализация в Next.js:

  1. Middleware (middleware.ts):
     - Проверка JWT из cookie (HttpOnly, Secure, SameSite=Strict)
     - IP-адрес из заголовка X-Forwarded-For → НЕ логируется
     - Все request headers с IP-информацией → strip before processing

  2. Access Logs:
     - Custom logger: IP = "REDACTED"
     - Request ID: random UUID (не привязан к сессии)
     - Logged: route, status code, response time (без PII)

  3. Server Components:
     - НЕ используют IP для логики
     - Fetch данные по JWT claims (user_id = public key fingerprint)
     - Кэш: per-user cache keyed by JWT hash (не IP)

  4. Headers:
     Strict-Transport-Security: max-age=31536000; includeSubDomains
     Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'
     Permissions-Policy: display-capture=(), camera=(), microphone=()
     X-Content-Type-Options: nosniff
     X-Frame-Options: DENY
```

---

## Технический стек (Frontend)

| Компонент | Технология | Обоснование |
|-----------|-----------|-------------|
| Framework | **Next.js 15** (App Router) | SSR/SEO + Streaming + Server Components |
| Language | **TypeScript** (strict) | Type safety для crypto APIs |
| Styling | **Tailwind CSS** | Utility-first, минимальный bundle |
| State | **Zustand** | Минимальный, без boilerplate (Client Components) |
| Routing | **Next.js App Router** | File-based routing, layouts, parallel routes |
| Crypto | **libsignal-client (WASM)** | Signal Protocol в браузере (Client Components only) |
| Storage | **IndexedDB (Dexie.js)** | Encrypted local message store (Client Components only) |
| WS/QUIC | **Native WebSocket + webtransport** | Real-time connection (Client Components only) |
| Build | **Next.js (Turbopack)** | Быстрый dev server + production build |
| Testing | **Vitest + Playwright** | Unit + E2E |
| Rendering | **OffscreenCanvas + Web Workers** | Anti-extension, off-main-thread, 60 FPS |

---

## Решённые вопросы

| Вопрос | Решение |
|--------|---------|
| Light theme | Нет. Только Dark. Это не предпочтение — это часть identity |
| Border radius | Минимальный (4px). Sharp edges = security feel |
| Avatars shape | Rounded square (8px radius), не круг |
| Emoji | Нативные OS emoji, без кастомных паков |
| Animations | Минимальные, функциональные. Никакого bouncing/spring |
| Virtual keyboard | Обязательна для Seed Phrase entry |
| Panic Button | Без подтверждения. < 500ms. Service Worker + IndexedDB + localStorage |
| Message rendering | OffscreenCanvas в Web Worker (anti-extension + 60 FPS) |
| Virtual Keyboard RNG | crypto.getRandomValues() для рандомизации layout |
| Eye-tracking protection | 100ms показ символа → mask "●" при вводе Seed Phrase |
| Web Framework | Next.js 15 App Router (замена React SPA / Vite) |
| SSR Strategy | Гибридный: SSG для публичных, Client Components для crypto |
| SSR Privacy | OHTTP Relay для аутентифицированных SSR-запросов, IP не логируется |
| Streaming UI | Suspense + Streaming SSR, skeleton-first, TTFB < 100ms |
| SEO | Metadata API + robots.txt + sitemap.xml (только публичные страницы) |

## Открытые вопросы

1. **Logo:** Геометрическая фигура (ромб? октаэдр?) или буквенный знак?
2. **Notification sound:** Свой звук или системный? Должен ли звук быть узнаваемым?
3. ~~**Canvas rendering:**~~ **Решено** — OffscreenCanvas для MessageList (защита от парсинга + FPS)
4. **WebAuthn:** Использовать для разблокировки Privacy Overlay (вместо PIN)?
5. **Offline mode:** Какой объём сообщений кэшировать для офлайн-доступа?
6. **Edge Runtime:** Использовать ли Next.js Edge Runtime для SSR ближе к пользователю?
7. **ISR Revalidation:** Оптимальные интервалы revalidation для публичных групп?
