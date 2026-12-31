<?php
declare(strict_types=1);

// Handled inside api/index.php with $path and $method already set

if ($path === '/auth/me' && $method === 'GET') {
    $user = current_user();
    json_response([
        'user' => $user,
        'allow_registration' => get_setting('allow_registration', '1') === '1',
    ]);
}

if ($path === '/auth/register' && $method === 'POST') {
    $pdo = db();
    // Always allow registering the very first user (becomes admin automatically)
    $userCount = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    $allowReg = get_setting('allow_registration', '1') === '1';

    if ($userCount > 0 && !$allowReg) {
        json_error('Novos cadastros estão desabilitados pelo administrador no momento.', 403);
    }

    $body = read_json_body();
    $name = trim((string)($body['name'] ?? ''));
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');

    if ($name === '' || strlen($name) < 2) {
        json_error('Informe seu nome.');
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_error('Informe um e-mail válido.');
    }
    if (strlen($password) < 6) {
        json_error('A senha deve ter pelo menos 6 caracteres.');
    }

    $exists = $pdo->prepare('SELECT id FROM users WHERE email = ?');
    $exists->execute([$email]);
    if ($exists->fetch()) {
        json_error('Este e-mail já está cadastrado.', 409);
    }

    $role = ($userCount === 0) ? 'admin' : 'user';
    $hash = password_hash($password, PASSWORD_DEFAULT);

    $stmt = $pdo->prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)');
    $stmt->execute([$name, $email, $hash, $role]);
    $userId = (int)$pdo->lastInsertId();

    start_app_session();
    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;

    json_response([
        'user' => [
            'id' => $userId,
            'name' => $name,
            'email' => $email,
            'role' => $role,
            'is_active' => 1,
        ],
    ], 201);
}

if ($path === '/auth/login' && $method === 'POST') {
    $body = read_json_body();
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');

    if ($email === '' || $password === '') {
        json_error('Preencha e-mail e senha.');
    }

    $stmt = db()->prepare('SELECT id, name, email, password_hash, role, is_active FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        json_error('E-mail ou senha inválidos.', 401);
    }
    if (!(int)$user['is_active']) {
        json_error('Sua conta está desativada. Fale com o administrador.', 403);
    }

    start_app_session();
    session_regenerate_id(true);
    $_SESSION['user_id'] = (int)$user['id'];

    if (!empty($body['remember'])) {
        set_remember_cookie($user);
    }

    unset($user['password_hash']);
    json_response(['user' => $user]);
}

if ($path === '/auth/api-token' && $method === 'GET') {
    $user = require_auth();
    $stmt = db()->prepare('SELECT api_token FROM users WHERE id = ?');
    $stmt->execute([$user['id']]);
    $token = (string)($stmt->fetchColumn() ?: '');
    json_response([
        'has_token' => $token !== '',
        'token' => $token,
        'preview' => $token !== '' ? substr($token, 0, 6) . '••••' . substr($token, -4) : '',
    ]);
}

if ($path === '/auth/api-token' && $method === 'POST') {
    $user = require_auth();
    $token = bin2hex(random_bytes(24));
    db()->prepare('UPDATE users SET api_token = ? WHERE id = ?')->execute([$token, $user['id']]);
    json_response(['token' => $token]);
}

if ($path === '/auth/logout' && $method === 'POST') {
    start_app_session();
    clear_remember_cookie();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'] ?? '', $params['secure'], $params['httponly']);
    }
    session_destroy();
    json_response(['ok' => true]);
}

json_error('Rota de autenticação não encontrada.', 404);
