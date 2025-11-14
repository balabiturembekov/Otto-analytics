# Docker Deployment Guide

## Архитектура

Приложение использует двухуровневое проксирование:

1. **Внешний nginx** на сервере (порт 80/443) → проксирует в
2. **Внутренний nginx** в Docker (порт 80) → проксирует в
3. **Next.js приложение** (порт 3000, только внутри Docker сети)

Порты приложения не пробрасываются наружу - все идет через nginx.

## Быстрый старт

### 1. Создайте файл `.env` с переменными окружения:

```env
NEXT_PUBLIC_OTTO_API_URL=https://api.otto.market
NEXT_PUBLIC_OTTO_API_KEY=your_api_key_here
OPENAI_API_KEY=your_openai_key_here
```

### 2. Сборка и запуск с Docker Compose:

```bash
docker-compose up --build
```

### 3. Настройка внешнего nginx на сервере

Для production нужно пробросить порт внутреннего nginx наружу и настроить внешний nginx.

**Вариант 1: Проброс порта в docker-compose (для тестирования)**

В `docker-compose.yml` измените:

```yaml
nginx:
  expose:
    - "80"
  # На время тестирования можно добавить:
  ports:
    - "8080:80"
```

**Вариант 2: Использование Docker сети (рекомендуется для production)**

1. Создайте внешнюю Docker сеть:

```bash
docker network create otto-network
```

2. Обновите `docker-compose.yml`:

```yaml
networks:
  otto-network:
    external: true
```

3. Настройте внешний nginx (см. `nginx/external-nginx-example.conf`):
   - Проксируйте на `localhost:8080` (или IP Docker контейнера)
   - Или используйте Docker socket для прямого подключения

### 4. Настройка внешнего nginx на сервере

См. пример конфигурации в `nginx/external-nginx-example.conf`

Основные шаги:

1. Скопируйте конфигурацию в `/etc/nginx/sites-available/otto-analytics`
2. Создайте симлинк: `ln -s /etc/nginx/sites-available/otto-analytics /etc/nginx/sites-enabled/`
3. Проверьте конфигурацию: `nginx -t`
4. Перезагрузите nginx: `systemctl reload nginx`

**Важно:** Внешний nginx должен проксировать на порт, который проброшен из Docker контейнера nginx (например, 8080).

## Переменные окружения

- `NEXT_PUBLIC_OTTO_API_URL` - URL API OTTO маркетплейса
- `NEXT_PUBLIC_OTTO_API_KEY` - API ключ для OTTO
- `OPENAI_API_KEY` - API ключ для OpenAI (опционально, для AI рекомендаций)
- `NODE_ENV` - Режим работы (production/development)
- `PORT` - Порт приложения (по умолчанию 3000)
- `HOSTNAME` - Хост приложения (по умолчанию 0.0.0.0)

## CORS

CORS настроен на разрешение всех источников (`*`). Для production рекомендуется настроить конкретные домены в файле `lib/cors.ts`.

## Production Deployment

Для production рекомендуется:

1. Использовать reverse proxy (nginx, traefik)
2. Настроить SSL/TLS сертификаты
3. Ограничить CORS до конкретных доменов
4. Настроить мониторинг и логирование
5. Использовать secrets management для API ключей

## Troubleshooting

### Проблемы с сборкой

Если сборка падает, проверьте:

- Версию Node.js (требуется 20+)
- Наличие всех зависимостей в package.json
- Правильность next.config.js

### Проблемы с запуском

Если контейнер не запускается:

- Проверьте логи: `docker logs <container_id>`
- Убедитесь, что порт 3000 свободен
- Проверьте переменные окружения

### Проблемы с CORS

Если возникают проблемы с CORS:

- Проверьте заголовки в Network tab браузера
- Убедитесь, что OPTIONS запросы обрабатываются
- Проверьте файл `lib/cors.ts`
