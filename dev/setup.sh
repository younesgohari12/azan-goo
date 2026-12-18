#!/bin/sh
# Idempotent WordPress install for the Base44 sandbox.
# Local development credentials only; never reuse them on a real site.
set -e
cd /var/www/html

echo "waiting for WordPress core files..."
i=0
until [ -f /var/www/html/wp-settings.php ] || [ "$i" -ge 60 ]; do
  i=$((i + 1))
  sleep 2
done
[ -f /var/www/html/wp-settings.php ] || { echo "core files missing"; exit 1; }

echo "waiting for the database..."
until wp db check >/dev/null 2>&1; do sleep 2; done

if ! wp core is-installed >/dev/null 2>&1; then
  wp core install \
    --url="http://localhost:3000" \
    --title="Loginova Dev" \
    --admin_user="loginova" \
    --admin_password="loginova-dev-pass" \
    --admin_email="dev@example.test" \
    --skip-email
  echo "wordpress installed"
else
  echo "wordpress already installed"
fi

wp plugin activate loginova || true
wp rewrite structure '/%postname%/' >/dev/null 2>&1 || true
wp option update timezone_string 'Asia/Tehran' >/dev/null 2>&1 || true
mkdir -p wp-content/uploads
echo "setup ok: $(wp user get loginova --field=user_login)"
