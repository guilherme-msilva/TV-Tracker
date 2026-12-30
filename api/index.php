<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

// Strip leading /api prefix if present
$path = preg_replace('#^/api#', '', $uri);
$path = '/' . trim($path, '/');

if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

try {
    // Health
    if ($path === '/health' && $method === 'GET') {
        json_response([
            'ok' => true,
            'php' => PHP_VERSION,
            'allow_registration' => get_setting('allow_registration', '1') === '1',
        ]);
    }

    // Auth & Passkey routes
    if (str_starts_with($path, '/auth/')) {
        require __DIR__ . '/auth.php';
        exit;
    }

    // WebAuthn (Face ID / Passkey) routes
    if (str_starts_with($path, '/webauthn/')) {
        require __DIR__ . '/webauthn.php';
        exit;
    }

    // Admin routes
    if (str_starts_with($path, '/admin/')) {
        require __DIR__ . '/admin.php';
        exit;
    }

    // Shows, TMDB search, episodes, import routes
    if (
        str_starts_with($path, '/shows')
        || str_starts_with($path, '/tmdb/')
        || str_starts_with($path, '/episodes')
        || str_starts_with($path, '/stats')
    ) {
        require __DIR__ . '/shows.php';
        exit;
    }

    json_error('Rota não encontrada: ' . $path, 404);
} catch (Throwable $e) {
    json_error('Erro interno do servidor: ' . $e->getMessage(), 500);
}
