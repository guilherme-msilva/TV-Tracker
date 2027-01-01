<?php
declare(strict_types=1);

function get_config(): array
{
    static $config = null;
    if ($config !== null) {
        return $config;
    }
    $path = __DIR__ . '/config.php';
    if (!file_exists($path)) {
        $path = __DIR__ . '/config.example.php';
    }
    $config = require $path;
    return $config;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }
    $cfg = get_config()['db'];
    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        $cfg['host'],
        $cfg['port'],
        $cfg['name']
    );
    $pdo = new PDO($dsn, $cfg['user'], $cfg['pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    return $pdo;
}

function get_setting(string $key, string $default = ''): string
{
    $stmt = db()->prepare('SELECT `value` FROM settings WHERE `key` = ?');
    $stmt->execute([$key]);
    $row = $stmt->fetch();
    return $row ? (string)$row['value'] : $default;
}

function set_setting(string $key, string $value): void
{
    $stmt = db()->prepare(
        'INSERT INTO settings (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)'
    );
    $stmt->execute([$key, $value]);
}

function start_app_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $cfg = get_config();
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

    $lifetime = (int)($cfg['session_lifetime'] ?? (60 * 60 * 24 * 365));
    ini_set('session.gc_maxlifetime', (string)$lifetime);
    ini_set('session.cookie_lifetime', (string)$lifetime);

    session_name($cfg['session_name'] ?? 'tvtracker_sid');
    session_set_cookie_params([
        'lifetime' => $lifetime,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function remember_cookie_secret(): string
{
    $cfg = get_config();
    return hash('sha256', 'tvtracker-remember|' . ($cfg['db']['pass'] ?? '') . '|' . ($cfg['rp_id'] ?? ''));
}

function set_remember_cookie(array $user): void
{
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    $uid = (string)$user['id'];
    $sig = hash_hmac('sha256', $uid . '|' . ($user['password_hash'] ?? ''), remember_cookie_secret());
    $value = $uid . '.' . $sig;
    setcookie('tvtracker_remember', $value, [
        'expires' => time() + (60 * 60 * 24 * 365 * 5), // 5 years
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function clear_remember_cookie(): void
{
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    setcookie('tvtracker_remember', '', [
        'expires' => time() - 3600,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function json_response(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_error(string $message, int $status = 400): never
{
    json_response(['error' => $message], $status);
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function current_user(): ?array
{
    // Support Bearer API token header OR ?token= query param (Chrome extension / VLC Lua)
    $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    $token = '';
    if (preg_match('/^Bearer\s+(.+)$/i', trim($authHeader), $m)) {
        $token = trim($m[1]);
    } elseif (!empty($_GET['token'])) {
        $token = trim((string)$_GET['token']);
    }
    if ($token !== '') {
        $stmt = db()->prepare('SELECT id, name, email, role, is_active, created_at FROM users WHERE api_token = ? AND is_active = 1');
        $stmt->execute([$token]);
        $user = $stmt->fetch();
        if ($user) {
            return $user;
        }
    }

    start_app_session();
    $userId = $_SESSION['user_id'] ?? null;
    if ($userId) {
        $stmt = db()->prepare('SELECT id, name, email, role, is_active, created_at FROM users WHERE id = ? AND is_active = 1');
        $stmt->execute([$userId]);
        $user = $stmt->fetch();
        if ($user) {
            return $user;
        }
    }

    // Persistent "Keep me logged in" cookie fallback (survives PHP session GC)
    $remember = $_COOKIE['tvtracker_remember'] ?? '';
    if ($remember !== '' && str_contains($remember, '.')) {
        [$uid, $sig] = explode('.', $remember, 2);
        if (ctype_digit($uid) && $sig !== '') {
            $stmt = db()->prepare('SELECT id, name, email, password_hash, role, is_active, created_at FROM users WHERE id = ? AND is_active = 1');
            $stmt->execute([(int)$uid]);
            $user = $stmt->fetch();
            if ($user) {
                $expected = hash_hmac('sha256', $uid . '|' . ($user['password_hash'] ?? ''), remember_cookie_secret());
                if (hash_equals($expected, $sig)) {
                    $_SESSION['user_id'] = (int)$user['id'];
                    unset($user['password_hash']);
                    return $user;
                }
            }
        }
    }

    return null;
}

function require_auth(): array
{
    $user = current_user();
    if (!$user) {
        json_error('Não autenticado.', 401);
    }
    return $user;
}

function require_admin(): array
{
    $user = require_auth();
    if ($user['role'] !== 'admin') {
        json_error('Acesso restrito a administradores.', 403);
    }
    return $user;
}

function map_tmdb_status(?string $rawStatus): string
{
    return match ($rawStatus) {
        'Ended' => 'Finalizada',
        'Canceled' => 'Cancelada',
        'In Production', 'Planned' => 'Em Produção',
        default => 'Em Exibição',
    };
}

function tmdb_request(string $endpoint, array $params = []): array
{
    $apiKey = get_setting('tmdb_api_key', '');
    if ($apiKey === '') {
        $apiKey = get_config()['tmdb_api_key'] ?? '';
    }
    if ($apiKey === '') {
        json_error('Chave da API do TMDB não configurada. Peça ao administrador para configurar em Configurações.', 503);
    }

    $params['api_key'] = $apiKey;
    if (!isset($params['language'])) {
        $params['language'] = 'pt-BR';
    }
    $url = 'https://api.themoviedb.org/3' . $endpoint . '?' . http_build_query($params);

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 12,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_HTTPHEADER => ['Accept: application/json'],
    ]);
    $body = curl_exec($ch);
    $err = curl_error($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($body === false || $err) {
        json_error('Erro ao conectar com o TMDB: ' . $err, 502);
    }
    $decoded = json_decode($body, true);
    if ($code >= 400 || !is_array($decoded)) {
        $msg = $decoded['status_message'] ?? 'Erro retornado pelo TMDB.';
        json_error($msg, $code >= 400 ? $code : 502);
    }
    return $decoded;
}

function b64url_encode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function b64url_decode(string $data): string
{
    $pad = strlen($data) % 4;
    if ($pad) {
        $data .= str_repeat('=', 4 - $pad);
    }
    return base64_decode(strtr($data, '-_', '+/')) ?: '';
}
