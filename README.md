# TV Tracker

Webapp moderno estilo **TV Time** para organizar suas séries de TV, acompanhar episódios assistidos, avaliar o final e importar sua planilha `TV Shows.xlsx`.

## Funcionalidades
- **Visual moderno** com **Dark Mode** padrão (e alternância para Light Mode), responsivo para celular e desktop.
- **PWA** pronto para instalar na tela inicial do iPhone (`manifest.json`, `sw.js` e ícones 180/192/512).
- **Login com Face ID / Passkey (WebAuthn)** + login tradicional (e-mail/senha).
- **Multi-usuário** com painel Admin para liberar ou bloquear novos cadastros.
- **Integração TMDB API** (capas, sinopse, status, temporadas/episódios e link direto para o **IMDb**).
- **Avaliação do final** (`Excelente`, `Bom`, `Razoável`, `Ruim`, `Péssimo`, `Em Aberto...`) + nota e comentário opcional.
- **Importador de `TV Shows.xlsx`** com tela de revisão assistida.

## Estrutura do Projeto
- `api/` — API REST em PHP 8.1 (`auth.php`, `shows.php`, `webauthn.php`, `admin.php`)
- `database/schema.sql` — Schema MySQL / MariaDB
- `src/` — Frontend React + Vite + Tailwind CSS
- `public/` — PWA (`manifest.json`, `sw.js`, `icons/`, `.htaccess`)
- `setup.sh` — Script automático de instalação para Ubuntu + Apache + PHP 8.1 + MySQL/MariaDB

## Como instalar no Oracle Cloud (Ubuntu + Apache)
1. Envie a pasta `TV-Tracker` para o servidor (ex: via `scp` ou `git clone`).
2. Execute:
   ```bash
   sudo bash setup.sh
   ```
3. Para ativar **HTTPS** (obrigatório para Face ID / Passkey no iPhone):
   ```bash
   sudo apt install -y certbot python3-certbot-apache
   sudo certbot --apache -d seudominio.com
   ```
4. Acesse o app e crie sua conta — o **primeiro usuário** se torna automaticamente **Administrador**.
5. Em **Configurações**:
   - Cole sua chave gratuita da API do **TMDB** (`themoviedb.org/settings/api`).
   - Cadastre o **Face ID / Passkey** do seu iPhone.
   - Use o botão de planilha no topo para importar o `TV Shows.xlsx`.
