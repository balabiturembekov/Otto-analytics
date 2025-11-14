FROM nginx:alpine

# Устанавливаем wget для healthcheck
RUN apk add --no-cache wget

# Копируем конфигурацию
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Создаем директории для логов
RUN mkdir -p /var/log/nginx

# Открываем порт 80
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

