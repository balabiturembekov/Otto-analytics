# Быстрая шпаргалка по деплою

## Минимальные шаги для деплоя

```bash
# 1. Клонируем проект
cd /opt
sudo git clone <repo-url> otto-orders-analytics
cd otto-orders-analytics

# 2. Создаем .env файл
sudo nano .env
# Добавьте:
# NEXT_PUBLIC_OTTO_API_URL=https://api.otto.market
# NEXT_PUBLIC_OTTO_API_KEY=your_key
# OPENAI_API_KEY=your_key

# 3. Настраиваем docker-compose.yml - раскомментируйте ports в nginx:
# ports:
#   - "127.0.0.1:8080:80"

# 4. Собираем и запускаем
sudo docker-compose build
sudo docker-compose up -d

# 5. Настраиваем внешний nginx
sudo nano /etc/nginx/sites-available/otto-analytics
# Скопируйте конфигурацию из nginx/external-nginx-example.conf
# Замените your-domain.com на ваш домен/IP

# 6. Активируем конфигурацию
sudo ln -s /etc/nginx/sites-available/otto-analytics /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx

# 7. Проверяем
curl http://localhost:8080/health
```

## Команды для обновления

```bash
cd /opt/otto-orders-analytics
sudo git pull
sudo docker-compose down
sudo docker-compose build --no-cache
sudo docker-compose up -d
```

## Проверка статуса

```bash
sudo docker-compose ps
sudo docker-compose logs -f
```
