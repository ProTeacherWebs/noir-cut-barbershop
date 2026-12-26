# SPEC — Техническая спецификация NOIR CUT

## 1. Архитектура и стек технологий

| Слой | Технология | Назначение |
| --- | --- | --- |
| Фронтенд и API | Next.js (App Router), React, TypeScript (`strict: true`) | Единое приложение: сайт, `/tg`, `/admin`, `/barber`, REST API, webhook, cron |
| Стилизация | Tailwind CSS v4 + CSS-токены | Dark editorial дизайн-система |
| Анимации | `framer-motion` + `lenis` | Smooth scroll, параллакс, reveal, hover-состояния, Lightbox |
| Иконки и графики | `lucide-react`, `recharts` | UI-иконки, графики аналитики и выручки |
| База данных | Neon (PostgreSQL) + Prisma ORM (`@prisma/adapter-pg`) | Хранение данных, `btree_gist` exclusion constraint |
| Валидация | `zod` | Валидация входных DTO во всех API и формах |
| Авторизация | `jose` (JWT HS256 в `httpOnly` cookie) + `bcryptjs` | RBAC `ADMIN` / `BARBER` |
| Telegram | `grammY` | Webhook-бот, Mini App `initData` HMAC-SHA256, inline-клавиатуры, Payments |
| ИИ-агент | `openai` SDK (совместимый `LLM_BASE_URL`) | Function calling для диалоговой записи в Telegram |
| Тестирование | `vitest` (unit + integration), `playwright` (E2E) | Слоты, овербукинг, ИИ-инструменты, Paycom, критические пути UI |
| Деплой и Cron | Vercel + Neon + Upstash QStash / cron-job.org | Продакшен-хостинг и запуск `/api/cron/notifications` |

**Примечание по локальной среде Windows/PowerShell**: политика выполнения `.ps1` скриптов ограничена, поэтому команды пакетного менеджера выполняются через `npm.cmd` и `npx.cmd`.

---

## 2. Структура проекта (`d:\Миша\17-00\barbershop`)

```text
barbershop/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   │   └── <ts>_init_with_btree_gist/migration.sql
│   └── seed.ts
├── docs/
│   └── SETUP_GUIDE.md
├── public/
│   └── images/                      # Оптимизированные фото атмосферы, мастеров, работ
├── src/
│   ├── config/
│   │   └── site.ts                  # Бренд, адрес, график, соцсети, валюта, timezone
│   ├── app/
│   │   ├── layout.tsx               # Шрифты (Cormorant Garamond, Manrope, JetBrains Mono), Lenis
│   │   ├── globals.css              # Tailwind v4 + CSS-переменные дизайн-системы
│   │   ├── (public)/
│   │   │   ├── layout.tsx           # Floating Header + Architectural Footer
│   │   │   ├── page.tsx             # Awwwards-лендинг (/)
│   │   │   ├── services/page.tsx
│   │   │   ├── barbers/page.tsx
│   │   │   ├── barbers/[slug]/page.tsx
│   │   │   ├── booking/page.tsx
│   │   │   ├── about/page.tsx
│   │   │   └── contacts/page.tsx
│   │   ├── login/page.tsx
│   │   ├── admin/                   # Панель администратора (ADMIN)
│   │   ├── barber/                  # Личный кабинет мастера (BARBER)
│   │   ├── tg/                      # Telegram Mini App
│   │   └── api/
│   │       ├── auth/                # login, logout, me
│   │       ├── services/
│   │       ├── barbers/             # GET list, GET [slug]
│   │       ├── slots/               # GET расчёт свободных слотов
│   │       ├── bookings/            # POST единая запись
│   │       ├── reviews/             # GET опубликованные отзывы
│   │       ├── admin/               # barbers, services, schedule, exceptions, bookings, reviews, analytics
│   │       ├── barber/              # bookings, clients, schedule, exceptions, profile, portfolio, stats
│   │       ├── tg/                  # me, bookings, reschedule, cancel, invoice
│   │       ├── telegram/webhook/    # grammY webhook endpoint
│   │       └── cron/notifications/  # Cron-задача напоминаний и автоотмены hold
│   ├── bot/
│   │   ├── bot.ts                   # Инициализация grammY-бота и роутинг обработчиков
│   │   ├── ai-agent.ts              # LLM-агент с function calling и inline-альтернативами
│   │   ├── payments.ts              # sendInvoice (Paycom.Uz), pre_checkout_query, successful_payment
│   │   ├── notifications.ts         # Отправка уведомлений клиенту и мастеру
│   │   ├── keyboards.ts             # Фабрики InlineKeyboard / ReplyKeyboard (callback_data <= 64 B)
│   │   └── session-store.ts         # Хранилище BotSession в PostgreSQL
│   ├── components/
│   │   ├── ui/                      # Кнопки, модалки, бейджи, инпуты, Lightbox
│   │   ├── motion/                  # SmoothScroll, Reveal, MagneticButton, ParallaxFrame, Marquee
│   │   ├── site/                    # Header, Footer, Hero, ServicePreviewList, BarberCard, ReviewsSlider
│   │   ├── booking/                 # BookingWizard, SlotPicker
│   │   ├── admin/                   # Таблицы, календарь, формы CRUD, графики, Heatmap
│   │   ├── barber/                  # Календарь мастера, карточка клиента, портфолио-редактор
│   │   └── tg/                      # Компоненты Mini App
│   └── lib/
│       ├── prisma.ts                # Singleton Prisma Client с @prisma/adapter-pg
│       ├── auth.ts                  # JWT sign/verify, cookies, requireAdmin, requireBarber
│       ├── telegram-auth.ts         # Валидация Telegram initData (HMAC-SHA256)
│       ├── slots.ts                 # Генератор доступных слотов (timezone-aware)
│       ├── booking-service.ts       # Единые createBooking, rescheduleBooking, cancelBooking
│       ├── analytics.ts             # Расчёт 8 метрик и heatmap
│       ├── time.ts                  # Хелперы Asia/Tashkent, форматирование дат и сумм UZS
│       └── validation.ts            # Общие zod-схемы
└── tests/
    ├── slots.test.ts                # Unit-тесты расчёта слотов
    ├── booking-concurrency.test.ts  # Интеграционный тест параллельного бронирования (23P01 → 409)
    ├── ai-paycom.test.ts            # Unit-тесты инструментов ИИ-агента и Paycom-обработчиков
    └── e2e/                         # Playwright E2E-тесты
```

---

## 3. Схема базы данных (Prisma + PostgreSQL)

### 3.1. Перечисления (Enums)
- `UserRole`: `ADMIN`, `BARBER`
- `ExceptionType`: `DAY_OFF`, `VACATION`, `SICK_LEAVE`, `CUSTOM_HOURS`, `EXTRA_BREAK`
- `ExceptionStatus`: `APPROVED`, `PENDING`, `REJECTED`
- `BookingStatus`: `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`
- `PaymentStatus`: `NOT_REQUIRED`, `PENDING`, `PAID`, `FAILED`, `EXPIRED`, `REFUNDED`
- `PaymentMethod`: `ON_SITE`, `PAYCOM_TG`
- `BookingSource`: `WEB`, `MINI_APP`, `BOT_AI`, `ADMIN`
- `NotificationType`: `BOOKING_CREATED`, `BOOKING_RESCHEDULED`, `BOOKING_CANCELLED`, `PAYMENT_CONFIRMED`, `REMINDER_24H`, `REMINDER_1H`, `REVIEW_REQUEST`, `BARBER_NEW_BOOKING`, `BARBER_RESCHEDULED`, `BARBER_CANCELLED`

### 3.2. Основные модели
- **`User`**: `id`, `email` (unique), `passwordHash`, `name`, `role` (`UserRole`), `isActive`, `createdAt`, `updatedAt`. Связь 1:1 опциональная с `Barber`.
- **`Barber`**: `id`, `userId` (unique, nullable), `slug` (unique), `name`, `grade`, `experienceYears`, `bio`, `approach`, `specializations` (`String[]`), `avatarUrl`, `telegramChatId` (unique, nullable), `sortOrder`, `isActive`, `ratingAvg` (Decimal/Float кэш), `reviewsCount`, `createdAt`, `updatedAt`.
- **`BarberPortfolioImage`**: `id`, `barberId`, `imageUrl`, `caption`, `sortOrder`, `createdAt`.
- **`ServiceCategory`**: `id`, `name`, `slug` (unique), `description`, `sortOrder`.
- **`Service`**: `id`, `categoryId`, `name`, `slug` (unique), `description`, `durationMinutes`, `priceUzs` (Int — сумма в сумах), `isFeatured`, `isActive`, `sortOrder`.
- **`BarberService`**: составной ключ `(barberId, serviceId)`, опциональные `customPriceUzs`, `customDurationMinutes`.
- **`BarberWorkingHours`**: `id`, `barberId`, `dayOfWeek` (`0..6`, где `1` = Пн … `0` = Вс), `isWorking`, `startTime` (`"10:00"`), `endTime` (`"21:00"`), `breakStart` (nullable `"14:00"`), `breakEnd` (nullable `"15:00"`). Unique `(barberId, dayOfWeek)`.
- **`ScheduleException`**: `id`, `barberId`, `type` (`ExceptionType`), `status` (`ExceptionStatus`), `startDate` (`DATE`), `endDate` (`DATE`), `startTime` (nullable, для `CUSTOM_HOURS` / `EXTRA_BREAK`), `endTime` (nullable), `reason`, `createdByRole`, `createdAt`.
- **`Client`**: `id`, `name`, `phone` (unique normalized `+998...`), `telegramUserId` (unique, nullable), `telegramChatId` (unique, nullable), `telegramUsername`, `createdAt`, `updatedAt`.
- **`BarberClientNote`**: `id`, `barberId`, `clientId`, `note`, `updatedAt`. Unique `(barberId, clientId)`.
- **`Booking`**:
  - `id`, `publicCode` (короткий читаемый номер, напр. `NC-4821`), `linkToken` (unique для deep link `booking_<token>`).
  - `barberId`, `serviceId`, `clientId`.
  - `startsAt` (`TIMESTAMPTZ`), `endsAt` (`TIMESTAMPTZ`), `durationMinutes`, `priceUzs`.
  - `status` (`BookingStatus`), `source` (`BookingSource`), `paymentMethod` (`PaymentMethod`), `paymentStatus` (`PaymentStatus`), `paymentExpiresAt` (`TIMESTAMPTZ`, nullable — hold 15 мин для `PAYCOM_TG`).
  - `comment` (от клиента), `confirmedByClientAt`, `completedAt`, `cancelledAt`, `cancelReason`, `createdAt`, `updatedAt`.
  - Индексы: `(barberId, startsAt)`, `(clientId, startsAt)`, `(status, startsAt)`, `(paymentStatus, paymentExpiresAt)`.
- **`Payment`**: `id`, `bookingId`, `provider` (`"PAYCOM"`), `amountTiyin` (Int — `priceUzs * 100`), `currency` (`"UZS"`), `status` (`PaymentStatus`), `telegramPaymentChargeId` (unique, nullable), `providerPaymentChargeId` (unique, nullable), `invoicePayload` (unique), `rawPayload` (`Json?`), `paidAt`, `createdAt`, `updatedAt`.
- **`Review`**: `id`, `bookingId` (unique), `barberId`, `clientId`, `rating` (1–5), `comment`, `adminReply`, `isPublished` (default `true`), `createdAt`, `updatedAt`.
- **`NotificationLog`**: `id`, `bookingId`, `type` (`NotificationType`), `channel` (`"TELEGRAM"`), `status` (`"SENT"` / `"FAILED"`), `error`, `sentAt`. **Unique `(bookingId, type)`**.
- **`BotSession`**: `id`, `telegramChatId` (unique), `mode` (`"IDLE"` | `"AI_BOOKING"` | `"REVIEW_COMMENT"`), `pendingReviewBookingId`, `messages` (`Json` — история для LLM, ограниченная последними 16 сообщениями), `context` (`Json` — выбранные `serviceId`, `barberId`, `date`, `time`), `updatedAt`.

### 3.3. SQL-ограничение защиты от овербукинга (`migration.sql`)

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Booking"
ADD CONSTRAINT "booking_no_overlap_active"
EXCLUDE USING gist (
  "barberId" WITH =,
  tstzrange("startsAt", "endsAt", '[)') WITH &&
)
WHERE ("status" IN ('PENDING', 'CONFIRMED'));
```

---

## 4. Движок расчёта слотов и единый Booking Service

### 4.1. Алгоритм `src/lib/slots.ts`
Все расчёты выполняются в часовом поясе салона (`Asia/Tashkent`, UTC+5):
1. Определить длительность услуги (`BarberService.customDurationMinutes ?? Service.durationMinutes`) и цену (`BarberService.customPriceUzs ?? Service.priceUzs`).
2. Получить `BarberWorkingHours` для дня недели запрашиваемой даты.
3. Получить все `ScheduleException` со статусом `APPROVED`, пересекающие дату:
   - Если есть `VACATION`, `SICK_LEAVE` или `DAY_OFF` — день полностью недоступен (вернуть `{ slots: [], reason: exception.type, label }`).
   - Если есть `CUSTOM_HOURS` — заменить рабочее окно на `[exception.startTime, exception.endTime]`.
   - Собрать интервалы перерывов: регулярный обед (если не перекрыт полностью и задан) + все `EXTRA_BREAK`.
4. Получить все активные брони (`status IN ('PENDING', 'CONFIRMED')`) барбера за сутки; для `PENDING` с истекшим `paymentExpiresAt` учитывать автоочистку.
5. Сгенерировать кандидатов с шагом `SLOT_STEP_MINUTES = 30` в пределах рабочего окна так, чтобы `start + duration <= workEnd`.
6. Отфильтровать слоты, пересекающиеся с любым перерывом, любой активной бронью или находящиеся ближе `MIN_LEAD_MINUTES = 30` к текущему моменту времени.

### 4.2. Единый `src/lib/booking-service.ts`
- `createBooking(input)`:
  - Валидация доступности барбера, услуги и слота через `getDaySchedule()`.
  - Если день закрыт исключением или слот уже занят — вернуть типизированную ошибку `BookingConflictError` (`409`) с `reason` и актуальными альтернативами.
  - Поиск или создание `Client` (по нормализованному телефону или `telegramUserId`).
  - Вставка `Booking` в БД (для `PAYCOM_TG` — `status: PENDING`, `paymentStatus: PENDING`, `paymentExpiresAt: +15 мин`; для остальных — `status: CONFIRMED`).
  - Перехват PostgreSQL кода `23P01` (`exclusion_violation`, в Prisma приходит в метаданных ошибки драйвера) → вернуть `409 Conflict` с обновлённым списком слотов на эту дату.
  - Пост-обработка (не ломает успешную запись при временной недоступности Telegram): отправка уведомления клиенту и мастеру с записью в `NotificationLog`.
- `rescheduleBooking(bookingId, newStartsAt, actor)` — транзакционное обновление с тем же перехватом `23P01` → `409 Conflict` и уведомлением.
- `cancelBooking(bookingId, reason, actor)` — перевод в `CANCELLED`, освобождение слота, уведомление.

---

## 5. Дизайн-система Awwwards-лендинга

```css
:root {
  --bg-canvas: #080808;
  --bg-surface: #0e0e10;
  --bg-elevated: #151517;
  --text-primary: #f4f1ea;
  --text-secondary: #c9c3b8;
  --text-muted: #9a958c;
  --accent-brass: #c9a46c;
  --accent-brass-hover: #d8b780;
  --border-hairline: rgba(255, 255, 255, 0.08);
  --border-strong: rgba(255, 255, 255, 0.16);
  --status-success: #4e8a6e;
  --status-warn: #c98e4b;
  --status-danger: #b4534e;
}
```

- **Шрифты** (`next/font/google` с `subsets: ["latin", "cyrillic"]`):
  - `--font-display`: `Cormorant Garamond` (400, 500, 600; italic 400).
  - `--font-sans`: `Manrope` (300, 400, 500, 600, 700).
  - `--font-mono`: `JetBrains Mono` (400, 500).
- **Ритм секций лендинга `/`** (по ориентирам Oversight Supply & Recent.design):
  1. Floating Header (прозрачный → `backdrop-blur-md` при скролле, статус работы live, CTA «Записаться»).
  2. Editorial Hero (асимметрия 7/5, крупный заголовок с `clip-path`/opacity reveal, параллакс-кадр, карточка «Ближайший свободный слот»).
  3. Subtle Marquee (тонкая разделительная полоса с типографическим ритмом).
  4. Popular Services (Oversight-style нумерованный список `01..06` с разделителями и floating hover-превью).
  5. Masters Grid (асимметричная галерея барберов с грейдом, рейтингом, ближайшим слотом).
  6. Atmosphere & Craft Bento (контрастная модульная сетка преимуществ и интерьера).
  7. Reviews Editorial Slider (крупные цитаты, рейтинг, привязка к мастеру).
  8. Closing CTA + Contacts & Map (полноширинный призыв к записи, интерактивная карта, адрес, ссылки на Telegram).

---

## 6. API-контракты

| Метод и путь | Доступ | Назначение |
| --- | --- | --- |
| `GET /api/services` | Публичный | Категории и активные услуги |
| `GET /api/barbers` | Публичный | Активные барберы с рейтингом и ближайшим свободным слотом |
| `GET /api/barbers/[slug]` | Публичный | Профиль барбера, портфолио, его услуги/цены, отзывы, ближайшие слоты |
| `GET /api/slots?barberId=&serviceId=&date=` | Публичный | Свободные слоты на дату (либо причина закрытия дня + альтернативы) |
| `POST /api/bookings` | Публичный | Создание записи (возвращает `201` с `linkToken` или `409` с обновлёнными слотами) |
| `GET /api/reviews?barberId=&limit=` | Публичный | Опубликованные отзывы |
| `POST /api/auth/login` / `logout` / `GET me` | Auth | JWT cookie авторизация (`ADMIN` / `BARBER`) |
| `/api/admin/barbers`, `/[id]`, `/[id]/portfolio` | `ADMIN` | CRUD барберов, загрузка/сортировка портфолио, привязка ЛК и Telegram ID |
| `/api/admin/services`, `/[id]` | `ADMIN` | CRUD услуг, категорий и `BarberService` |
| `/api/admin/schedule`, `/api/admin/exceptions` | `ADMIN` | Редактор графиков и модерация/создание исключений |
| `/api/admin/bookings`, `/[id]` | `ADMIN` | Фильтруемый список, календарь, ручная запись, перенос, отмена, статусы |
| `/api/admin/reviews`, `/[id]` | `ADMIN` | Модерация и ответ администратора |
| `GET /api/admin/analytics?from=&to=&barberId=` | `ADMIN` | Все 8 метрик аналитики + heatmap |
| `/api/barber/bookings`, `/[id]/status` | `BARBER` | Только свои записи, смена статуса `COMPLETED` / `NO_SHOW` |
| `/api/barber/clients/[id]`, `/notes` | `BARBER` | История визитов клиента и приватные заметки текущего мастера |
| `/api/barber/schedule`, `/exceptions` | `BARBER` | Просмотр своего графика и добавление/запрос исключений |
| `/api/barber/profile`, `/portfolio` | `BARBER` | Редактирование описания/тегов и портфолио своего профиля |
| `GET /api/barber/stats?from=&to=` | `BARBER` | Личная статистика и отзывы |
| `/api/tg/me`, `/bookings`, `/[id]/reschedule`, `/[id]/cancel`, `/[id]/invoice` | Telegram `initData` | Операции Mini App после HMAC-SHA256 валидации |
| `POST /api/telegram/webhook` | `X-Telegram-Bot-Api-Secret-Token` | Обработка всех обновлений `grammY` |
| `GET/POST /api/cron/notifications` | `Bearer CRON_SECRET` | Автоотмена просроченных hold, напоминания 24ч / 1ч, сбор отзывов |

---

## 7. Telegram-бот, ИИ-агент и Paycom

### 7.1. Безопасность `initData` (Mini App)
Реализуется по официальному алгоритму Telegram:
- `secret_key = HMAC_SHA256("WebAppData", TELEGRAM_BOT_TOKEN)`
- `data_check_string` = отсортированные пары `key=value` (кроме `hash`), объединённые `\n`
- `calculated_hash = HMAC_SHA256(secret_key, data_check_string)` (сравнение через `crypto.timingSafeEqual`)
- Проверка свежести `auth_date` (не старше 24 часов).

### 7.2. Инструменты ИИ-агента (`src/bot/ai-agent.ts`)
LLM получает системный промпт с текущей датой/временем в `Asia/Tashkent` и набор tools:
1. `list_services()` — возвращает актуальный каталог услуг и цен (UZS).
2. `list_barbers(serviceId?)` — возвращает активных барберов и их специализации.
3. `check_availability({ barberId, serviceId, date, preferredTime? })` — проверяет график/исключения/слоты.
4. `find_alternatives({ barberId, serviceId, date, preferredTime? })` — возвращает:
   - `sameDaySlots` (ближайшие свободные слоты у того же мастера в тот же день);
   - `nextAvailableDays` (ближайшие дни с окнами у этого мастера);
   - `otherBarbers` (другие мастера, свободные на запрошенное время/день).
5. `prepare_booking_payment({ serviceId, barberId, startsAt, clientName, clientPhone? })` — создаёт hold-бронь (`PENDING`, 15 мин) и возвращает данные для `sendInvoice` (Paycom) и подтверждающего сообщения.

### 7.3. Inline-кнопки (сжатый `callback_data` <= 64 байт)
- Альтернатива времени: `ai:s:<barberShort>:<serviceShort>:<epochMin>`
- Альтернатива дня: `ai:d:<barberShort>:<serviceShort>:<YYYYMMDD>`
- Альтернатива мастера: `ai:b:<barberShort>:<serviceShort>:<epochMin>`
- Оплата брони: `pay:<bookingId>`
- Напоминание за 24ч: `bk:ok:<bookingId>`, `bk:rs:<bookingId>`, `bk:cn:<bookingId>`
- Оценка после визита: `rv:<bookingId>:<1..5>`

### 7.4. Протокол оплаты Paycom (`src/bot/payments.ts`)
1. `sendPaycomInvoice(ctx, booking)` — вызывает `ctx.api.sendInvoice(...)` с `provider_token = process.env.PAYCOM_PROVIDER_TOKEN`, `currency = "UZS"`, `prices = [{ label: serviceName, amount: booking.priceUzs * 100 }]`, `payload = "booking:<bookingId>"`.
2. `bot.on("pre_checkout_query")` — быстрый SELECT брони (без тяжёлых операций, таймаут < 10 с): если статус `PENDING` и `paymentExpiresAt > now()`, ответить `answerPreCheckoutQuery(true)`, иначе `answerPreCheckoutQuery(false, { error_message })`.
3. `bot.on(":successful_payment")` — в транзакции: создать/обновить `Payment` (`PAID`, charge IDs), перевести `Booking` в `CONFIRMED` (`paymentStatus = PAID`, `paymentExpiresAt = null`), отправить подтверждение клиенту и уведомление мастеру.

---

## 8. Формулы аналитики (`/api/admin/analytics`)

За выбранный период `[from, to]` и опциональный `barberId`:
1. **Количество записей**: всего и разбивка по статусам.
2. **Выручка**:
   - фактическая = `SUM(priceUzs)` где `status = 'COMPLETED'`;
   - прогнозируемая = `SUM(priceUzs)` где `status = 'CONFIRMED'`.
3. **Популярные услуги**: `GROUP BY serviceId` с количеством записей и выручкой (топ-10).
4. **Загрузка барберов (%)**: `occupiedMinutes / availableMinutes * 100`, где `occupiedMinutes` = сумма длительностей записей (`CONFIRMED` + `COMPLETED`) за период, а `availableMinutes` = сумма рабочих минут смены минус обед и `EXTRA_BREAK`, с учётом `DAY_OFF`/`VACATION`/`SICK_LEAVE`/`CUSTOM_HOURS` по каждому дню периода.
5. **Отмены**: количество `CANCELLED` и `% = cancelled / total * 100`.
6. **Неявки**: количество `NO_SHOW` и `% = noShow / total * 100`.
7. **Возвращаемость клиентов (%)**: доля уникальных клиентов с записями в периоде, у которых за всю историю `>= 2` визитов (`COMPLETED` или `CONFIRMED`).
8. **Heatmap**: матрица `7 дней недели × рабочие часы (10:00–21:00)` с количеством записей и интенсивностью (0..1).

---

## 9. Переменные окружения (`.env.example`)

```env
DATABASE_URL="postgresql://...pooler.neon.tech/neondb?sslmode=require"
DIRECT_URL="postgresql://...neon.tech/neondb?sslmode=require"
JWT_SECRET="replace-with-32+-byte-random-secret"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
SALON_TIMEZONE="Asia/Tashkent"

TELEGRAM_BOT_TOKEN=""
TELEGRAM_BOT_USERNAME=""
TELEGRAM_WEBHOOK_SECRET=""
PAYCOM_PROVIDER_TOKEN=""

LLM_API_KEY=""
LLM_BASE_URL="https://api.openai.com/v1"
LLM_MODEL="gpt-4o-mini"

CRON_SECRET="replace-with-random-secret"
```
