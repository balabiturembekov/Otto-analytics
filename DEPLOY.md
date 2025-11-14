# Инструкция по деплою на сервере

## Предварительные требования

- Ubuntu/Debian сервер с установленными:
  - Docker и Docker Compose
  - Nginx
  - Git

## Шаг 1: Подготовка сервера

### 1.1 Установка Docker и Docker Compose (если не установлены)

```bash
# Обновляем пакеты
sudo apt update && sudo apt upgrade -y

# Устанавливаем Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Добавляем пользователя в группу docker
sudo usermod -aG docker $USER

# Устанавливаем Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Перезаходим в систему или выполняем:
newgrp docker
```

### 1.2 Установка Nginx (если не установлен)

```bash
sudo apt install nginx -y
sudo systemctl enable nginx
sudo systemctl start nginx
```

## Шаг 2: Клонирование проекта

```bash
# Переходим в рабочую директорию
cd /opt  # или /var/www, или любая другая директория

# Клонируем репозиторий
sudo git clone <your-repo-url> otto-orders-analytics
cd otto-orders-analytics

# Или если код уже есть, просто переходим в директорию
cd /path/to/otto-orders-analytics
```

## Шаг 3: Настройка переменных окружения

```bash
# Создаем файл .env
sudo nano .env
```

Добавьте следующие переменные:

```env
NEXT_PUBLIC_OTTO_API_URL=https://api.otto.market
NEXT_PUBLIC_OTTO_API_KEY=your_otto_api_key_here
OPENAI_API_KEY=your_openai_api_key_here
NODE_ENV=production
```

Сохраните файл (Ctrl+O, Enter, Ctrl+X).

**Важно:** Убедитесь, что файл `.env` не попал в Git (должен быть в `.gitignore`).

## Шаг 4: Настройка Docker Compose для production

### 4.1 Проброс порта внутреннего nginx

Отредактируйте `docker-compose.yml`:

```bash
sudo nano docker-compose.yml
```

Найдите секцию `nginx` и раскомментируйте `ports`:

```yaml
nginx:
  # ...
  expose:
    - "80"
  # Раскомментируйте для production:
  ports:
    - "127.0.0.1:8080:80"  # Только localhost, не наружу!
```

**Важно:** Используйте `127.0.0.1:8080:80` вместо `8080:80`, чтобы порт был доступен только на localhost, а не снаружи.

## Шаг 5: Сборка и запуск Docker контейнеров

```bash
# Собираем образы
sudo docker-compose build

# Запускаем контейнеры в фоновом режиме
sudo docker-compose up -d

# Проверяем статус
sudo docker-compose ps

# Смотрим логи (если нужно)
sudo docker-compose logs -f
```

## Шаг 6: Настройка внешнего Nginx

### 6.1 Создание конфигурации

```bash
sudo nano /etc/nginx/sites-available/otto-analytics
```

Скопируйте следующую конфигурацию:

```nginx
upstream docker_nginx {
    server 127.0.0.1:8080;
    keepalive 64;
}

server {
    listen 80;
    server_name your-domain.com;  # Замените на ваш домен или IP

    # Логирование
    access_log /var/log/nginx/otto-analytics-access.log;
    error_log /var/log/nginx/otto-analytics-error.log;

    # Увеличиваем размеры для больших запросов
    client_max_body_size 10M;

    # Проксирование в Docker nginx
    location / {
        proxy_pass http://docker_nginx;
        proxy_http_version 1.1;
        
        # Заголовки
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Port $server_port;
        
        # Таймауты
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
        
        # Отключаем буферизацию
        proxy_buffering off;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 6.2 Активация конфигурации

```bash
# Создаем симлинк
sudo ln -s /etc/nginx/sites-available/otto-analytics /etc/nginx/sites-enabled/

# Удаляем дефолтную конфигурацию (опционально)
sudo rm /etc/nginx/sites-enabled/default

# Проверяем конфигурацию
sudo nginx -t

# Перезагружаем nginx
sudo systemctl reload nginx
```

## Шаг 7: Настройка SSL (опционально, но рекомендуется)

### 7.1 Установка Certbot

```bash
sudo apt install certbot python3-certbot-nginx -y
```

### 7.2 Получение SSL сертификата

```bash
sudo certbot --nginx -d your-domain.com
```

Certbot автоматически обновит конфигурацию nginx для использования HTTPS.

## Шаг 8: Проверка работы

```bash
# Проверяем статус Docker контейнеров
sudo docker-compose ps

# Проверяем логи
sudo docker-compose logs nginx
sudo docker-compose logs otto-analytics

# Проверяем доступность приложения
curl http://localhost:8080/health  # Должен вернуть "healthy"
curl http://your-domain.com/health  # Должен вернуть "healthy"
```

## Шаг 9: Настройка автозапуска (опционально)

Docker Compose уже настроен с `restart: unless-stopped`, но можно добавить systemd сервис:

```bash
sudo nano /etc/systemd/system/otto-analytics.service
```

```ini
[Unit]
Description=OTTO Analytics Docker Compose
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/opt/otto-orders-analytics
ExecStart=/usr/local/bin/docker-compose up -d
ExecStop=/usr/local/bin/docker-compose down
TimeoutStartSec=0

[Install]
WantedBy=multi-user.target
```

Активируйте сервис:

```bash
sudo systemctl daemon-reload
sudo systemctl enable otto-analytics
```

## Шаг 10: Обновление приложения

Для обновления приложения:

```bash
cd /opt/otto-orders-analytics

# Получаем последние изменения
sudo git pull

# Пересобираем и перезапускаем
sudo docker-compose down
sudo docker-compose build --no-cache
sudo docker-compose up -d

# Проверяем логи
sudo docker-compose logs -f
```

## Полезные команды

```bash
# Просмотр логов
sudo docker-compose logs -f [service_name]

# Перезапуск сервиса
sudo docker-compose restart [service_name]

# Остановка всех сервисов
sudo docker-compose down

# Просмотр использования ресурсов
sudo docker stats

# Очистка неиспользуемых образов
sudo docker system prune -a
```

## Troubleshooting

### Проблема: Контейнеры не запускаются

```bash
# Проверьте логи
sudo docker-compose logs

# Проверьте переменные окружения
sudo docker-compose config

# Проверьте порты
sudo netstat -tulpn | grep 8080
```

### Проблема: Nginx не проксирует

```bash
# Проверьте конфигурацию nginx
sudo nginx -t

# Проверьте логи nginx
sudo tail -f /var/log/nginx/error.log

# Проверьте доступность Docker nginx
curl http://localhost:8080/health
```

### Проблема: Приложение не отвечает

```bash
# Проверьте статус контейнеров
sudo docker-compose ps

# Проверьте логи приложения
sudo docker-compose logs otto-analytics

# Проверьте health checks
sudo docker-compose ps  # Смотрите на STATUS колонку
```

## Безопасность

1. **Firewall**: Настройте firewall, чтобы открыть только порты 80 и 443:
```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

2. **Переменные окружения**: Храните `.env` файл в безопасном месте с правильными правами:
```bash
sudo chmod 600 .env
sudo chown root:root .env
```

3. **Обновления**: Регулярно обновляйте систему и Docker:
```bash
sudo apt update && sudo apt upgrade -y
```

## Мониторинг

Для мониторинга можно использовать:

- `docker stats` - использование ресурсов
- `docker-compose logs` - логи приложения
- Nginx access/error logs - логи веб-сервера
- System logs: `journalctl -u nginx`

