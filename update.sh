#!/usr/bin/env bash
set -euo pipefail

# TV Tracker — Script de atualização automática
# Uso: sudo bash update.sh (de dentro de /var/www/tv-tracker)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

WEB_ROOT="$SCRIPT_DIR/public_html"

echo "==> 1. Atualizando código do Git..."
git pull

echo "==> 2. Atualizando dependências JavaScript..."
npm install

echo "==> 3. Compilando frontend (React + Vite + Tailwind)..."
npm run build

echo "==> 4. Publicando arquivos em ${WEB_ROOT} (preservando api/config.php)..."
mkdir -p "$WEB_ROOT/api" "$WEB_ROOT/icons"
cp -r dist/* "$WEB_ROOT/"
cp -r public/icons/* "$WEB_ROOT/icons/"
cp -r api/*.php "$WEB_ROOT/api/"
cp public/.htaccess "$WEB_ROOT/.htaccess"

echo "==> 5. Ajustando permissões..."
chown -R www-data:www-data "$WEB_ROOT"
if [ -f "$WEB_ROOT/api/config.php" ]; then
  chmod 640 "$WEB_ROOT/api/config.php"
fi

echo ""
echo "=========================================="
echo " TV Tracker atualizado com sucesso!"
echo "=========================================="
