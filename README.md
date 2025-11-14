# OTTO Orders Analytics

Фронтенд приложение для работы с API OTTO маркетплейса. Приложение предоставляет аналитику заказов за определенный период.

## Технологический стек

- **Next.js 14** (App Router) - React фреймворк
- **Shadcn UI** - Компоненты UI
- **Chart.js** - Визуализация данных
- **TypeScript** - Типизация
- **Tailwind CSS** - Стилизация

## Функционал

- 📊 Получение заказов за определенный период
- 📈 Детальная аналитика заказов:
  - Общая статистика (количество заказов, выручка, средний чек)
  - Динамика заказов по дням
  - Выручка по дням
  - Распределение заказов по статусам
  - Топ товаров по выручке
- 📋 Таблица с детальной информацией о заказах
- 📅 Выбор периода с быстрыми фильтрами (7 дней, 30 дней, 90 дней, год)

## Установка

1. Установите зависимости:

```bash
npm install
```

2. Создайте файл `.env.local` в корне проекта:

```env
NEXT_PUBLIC_OTTO_API_URL=https://api.otto.market
NEXT_PUBLIC_OTTO_API_KEY=your_api_key_here
```

3. Запустите dev сервер:

```bash
npm run dev
```

4. Откройте [http://localhost:3000](http://localhost:3000) в браузере

## Структура проекта

```
otto_orders_analitic/
├── app/
│   ├── api/
│   │   ├── analytics/      # API endpoint для аналитики
│   │   └── orders/         # API endpoint для заказов
│   ├── globals.css         # Глобальные стили
│   ├── layout.tsx          # Корневой layout
│   └── page.tsx            # Главная страница
├── components/
│   ├── analytics/
│   │   ├── orders-chart.tsx    # Графики аналитики
│   │   └── stats-cards.tsx     # Карточки со статистикой
│   ├── orders/
│   │   └── orders-table.tsx    # Таблица заказов
│   ├── ui/                     # Shadcn UI компоненты
│   └── date-range-picker.tsx   # Выбор периода
├── lib/
│   ├── otto-api.ts         # Клиент для работы с OTTO API
│   └── utils.ts            # Утилиты
└── package.json
```

## API Endpoints

### GET /api/orders

Получение списка заказов за период.

**Параметры:**
- `startDate` (optional) - Начальная дата (YYYY-MM-DD)
- `endDate` (optional) - Конечная дата (YYYY-MM-DD)
- `orderDateFrom` (optional) - Альтернативное название для начальной даты
- `orderDateTo` (optional) - Альтернативное название для конечной даты
- `page` (optional) - Номер страницы (по умолчанию: 1)
- `pageSize` (optional) - Размер страницы (по умолчанию: 50)
- `status` (optional) - Фильтр по статусу

**Примечание:** Если даты не указаны, API вернет все доступные заказы (может быть пустой список).

### GET /api/analytics

Получение аналитики заказов за период.

**Параметры:**
- `startDate` (required) - Начальная дата (YYYY-MM-DD)
- `endDate` (required) - Конечная дата (YYYY-MM-DD)

## Настройка API

Приложение настроено для работы с реальным OTTO API v2.

### Получение токена доступа

Для работы с API OTTO необходимо получить Bearer токен через OAuth2. Токен должен быть указан в переменной окружения.

### Переменные окружения

Создайте файл `.env.local`:

```env
NEXT_PUBLIC_OTTO_API_URL=https://api.otto.market
NEXT_PUBLIC_OTTO_API_KEY=your_bearer_token_here
```

### OTTO API v4 Endpoint

Приложение использует endpoint `/v4/orders` для получения заказов:

```bash
GET https://api.otto.market/v4/orders
Authorization: Bearer {your_token}
```

### Параметры API

Приложение поддерживает все параметры OTTO API v4:

- `fromDate` - Начальная дата изменения (ISO 8601)
- `fromOrderDate` - Начальная дата заказа (ISO 8601)
- `toOrderDate` - Конечная дата заказа (ISO 8601)
- `fulfillmentStatus` - Статус выполнения (может быть массивом):
  - `ANNOUNCED` - Объявленные заказы
  - `PROCESSABLE` - Обрабатываемые заказы
  - `SENT` - Отправленные заказы
  - `RETURNED` - Возвращенные заказы
  - `CANCELLED_BY_PARTNER` - Отмененные партнером
  - `CANCELLED_BY_MARKETPLACE` - Отмененные маркетплейсом
- `limit` - Максимум заказов (до 256, по умолчанию 128)
- `orderDirection` - Направление сортировки (`ASC`/`DESC`)
- `orderColumnType` - Тип сортировки (`ORDER_DATE`, `ORDER_LIFECYCLE_DATE`, `LAST_MODIFIED_DATE`, `EXPECTED_DELIVERY_DATE`)
- `mode` - Режим поиска (`BUCKET`/`AT_LEAST_ONE`)
- `nextcursor` - Cursor для пагинации

### Cursor-based Pagination

OTTO API v4 использует cursor-based pagination вместо page-based:
- Максимум 128 заказов за запрос (до 256 с параметром `limit`)
- Следующая страница доступна через `nextcursor` в поле `links`
- Приложение автоматически обрабатывает пагинацию при получении всех заказов

### Rate Limiting

OTTO API имеет следующие ограничения:
- **20 запросов в секунду** для большинства endpoints (включая `/v4/orders`)
- При превышении лимита возвращается HTTP 429

Приложение автоматически обрабатывает rate limiting:
- Задержка между запросами для соблюдения лимита (50ms = 20 req/sec)
- Обработка ошибок 429 с понятными сообщениями
- Защита от бесконечных циклов при пагинации (максимум 100 запросов)

### Структура ответа

OTTO API v4 возвращает данные в следующем формате:

```json
{
  "resources": [...],  // Массив заказов
  "links": [           // Ссылки для пагинации
    {
      "rel": "next",
      "href": "...?nextcursor=..."
    }
  ]
}
```

Приложение автоматически парсит эту структуру и извлекает cursor для следующей страницы.

## Сборка для production

```bash
npm run build
npm start
```

## Лицензия

MIT

