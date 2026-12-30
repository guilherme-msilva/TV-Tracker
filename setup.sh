#!/usr/bin/env bash
set -euo pipefail

# TV Tracker — Setup script for Ubuntu + Apache + PHP 8.1 + MariaDB/MySQL
# NÃO instala nem remove PHP, Apache, MySQL ou MariaDB (apenas bibliotecas JS/Node se necessário).
# Run as root: sudo bash setup.sh

APP_DIR="/var/www/tv-tracker"
DOMAIN="tv.no-ip.org"
DB_NAME="tv_tracker"
DB_USER="tv_tracker"
DB_PASS="$(openssl rand -hex 16)"

if ! command -v node >/dev/null 2>&1; then
  echo "==> Node.js não encontrado. Instalando Node.js 20 LTS para compilar o frontend..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi

echo "==> Configuração do TV Tracker"
echo "    Domínio Apache: ${DOMAIN}"
read -rp "Informe sua API Key (v3) do TMDB (pode deixar em branco e configurar depois no app): " TMDB_KEY

echo "==> 1. Copiando arquivos para $APP_DIR..."
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
mkdir -p "$APP_DIR"
cp -r "$SCRIPT_DIR/"* "$APP_DIR/"
cd "$APP_DIR"

echo "==> 2. Instalando dependências JavaScript e compilando frontend (React + Vite + Tailwind)..."
npm install
npm run build

# Copy compiled frontend + api + .htaccess into webroot
WEB_ROOT="$APP_DIR/public_html"
rm -rf "$WEB_ROOT"
mkdir -p "$WEB_ROOT"
cp -r "$APP_DIR/dist/"* "$WEB_ROOT/"
cp -r "$APP_DIR/api" "$WEB_ROOT/api"
cp "$APP_DIR/public/.htaccess" "$WEB_ROOT/.htaccess"

echo "==> 3. Configurando banco de dados ${DB_NAME} no MariaDB/MySQL existente..."
mysql -u root <<EOF
CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';
ALTER USER '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';
GRANT ALL PRIVILEGES ON \`${DB_NAME}\`.* TO '${DB_USER}'@'localhost';
FLUSH PRIVILEGES;
EOF
mysql -u root "$DB_NAME" < "$APP_DIR/database/schema.sql"

if [ -n "$TMDB_KEY" ]; then
  mysql -u root "$DB_NAME" -e "INSERT INTO settings (\`key\`, \`value\`) VALUES ('tmdb_api_key', '${TMDB_KEY}') ON DUPLICATE KEY UPDATE \`value\` = '${TMDB_KEY}';"
fi

echo "==> 4. Criando api/config.php..."
cat > "$WEB_ROOT/api/config.php" <<EOF
<?php
return [
    'db' => [
        'host' => '127.0.0.1',
        'port' => '3306',
        'name' => '${DB_NAME}',
        'user' => '${DB_USER}',
        'pass' => '${DB_PASS}',
    ],
    'tmdb_api_key' => '${TMDB_KEY}',
    'app_url' => 'https://${DOMAIN}',
    'rp_id' => '${DOMAIN}',
    'rp_name' => 'TV Tracker',
    'session_name' => 'tvtracker_sid',
    'session_lifetime' => 60 * 60 * 24 * 30,
];
EOF

chown -R www-data:www-data "$WEB_ROOT"
chmod 640 "$WEB_ROOT/api/config.php"

echo "==> 5. Configurando VirtualHost Apache para ${DOMAIN}..."
a2enmod rewrite headers || true

cat > /etc/apache2/sites-available/tv-tracker.conf <<EOF
<VirtualHost *:80>
    ServerName ${DOMAIN}
    DocumentRoot ${WEB_ROOT}

    <Directory ${WEB_ROOT}>
        Options -Indexes +FollowSymLinks
        AllowOverride All
        Require all granted
    </Directory>

    ErrorLog \${APACHE_LOG_DIR}/tv-tracker-error.log
    CustomLog \${APACHE_LOG_DIR}/tv-tracker-access.log combined
</VirtualHost>
EOF

a2ensite tv-tracker.conf
apache2ctl configtest
systemctl reload apache2

echo ""
echo "=========================================================="
echo " TV Tracker instalado com sucesso!"
echo " Pasta web: ${WEB_ROOT}"
echo " Domínio:   http://${DOMAIN}"
echo ""
echo " Próximo passo (HTTPS para Face ID / Passkey):"
echo "   sudo certbot --apache -d ${DOMAIN}"
echo ""
echo " O PRIMEIRO usuário cadastrado vira Administrador."
echo "=========================================================="
