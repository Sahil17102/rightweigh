FROM php:8.4-cli-alpine

RUN apk add --no-cache oniguruma-dev postgresql-dev \
    && docker-php-ext-install mbstring pdo_pgsql

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /var/www/html
COPY . .

RUN composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader \
    && mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views bootstrap/cache \
    && chmod -R 775 storage bootstrap/cache

ENV APP_ENV=production APP_DEBUG=false
EXPOSE 10000
CMD ["sh", "-c", "case \"$APP_KEY\" in base64:*) ;; *) export APP_KEY=base64:$APP_KEY ;; esac && php artisan migrate --force && (php artisan storage:link || true) && php artisan rightweigh:provision-initial-super-admin && php artisan serve --host=0.0.0.0 --port=${PORT:-10000}"]
