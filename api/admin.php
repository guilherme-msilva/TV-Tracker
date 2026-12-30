<?php
declare(strict_types=1);

$admin = require_admin();

if ($path === '/admin/settings' && $method === 'GET') {
    $tmdbKey = get_setting('tmdb_api_key', '');
    json_response([
        'allow_registration' => get_setting('allow_registration', '1') === '1',
        'tmdb_api_key_configured' => $tmdbKey !== '',
        'tmdb_api_key_preview' => $tmdbKey !== '' ? substr($tmdbKey, 0, 4) . '••••' . substr($tmdbKey, -4) : '',
    ]);
}

if ($path === '/admin/settings' && $method === 'PUT') {
    $body = read_json_body();
    if (array_key_exists('allow_registration', $body)) {
        set_setting('allow_registration', $body['allow_registration'] ? '1' : '0');
    }
    if (isset($body['tmdb_api_key']) && trim((string)$body['tmdb_api_key']) !== '') {
        set_setting('tmdb_api_key', trim((string)$body['tmdb_api_key']));
    }
    json_response(['ok' => true]);
}

if ($path === '/admin/users' && $method === 'GET') {
    $stmt = db()->query(
        'SELECT u.id, u.name, u.email, u.role, u.is_active, u.created_at,
                (SELECT COUNT(*) FROM user_shows us WHERE us.user_id = u.id) AS shows_count
         FROM users u
         ORDER BY u.created_at ASC'
    );
    json_response(['users' => $stmt->fetchAll()]);
}

if (preg_match('#^/admin/users/(\d+)$#', $path, $m) && $method === 'PUT') {
    $targetId = (int)$m[1];
    $body = read_json_body();
    $pdo = db();

    if ($targetId === (int)$admin['id'] && isset($body['is_active']) && !$body['is_active']) {
        json_error('Você não pode desativar a própria conta.');
    }

    if (array_key_exists('is_active', $body)) {
        $pdo->prepare('UPDATE users SET is_active = ? WHERE id = ?')->execute([$body['is_active'] ? 1 : 0, $targetId]);
    }
    if (isset($body['role']) && in_array($body['role'], ['admin', 'user'], true)) {
        $pdo->prepare('UPDATE users SET role = ? WHERE id = ?')->execute([$body['role'], $targetId]);
    }
    json_response(['ok' => true]);
}

json_error('Rota administrativa não encontrada.', 404);
