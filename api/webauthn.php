<?php
declare(strict_types=1);

// WebAuthn / Passkey (Face ID, Touch ID) endpoints
// Note: Works in production over HTTPS with a valid domain matching rp_id in config.php.

$cfg = get_config();
$host = $_SERVER['HTTP_HOST'] ?? 'localhost';
$rpId = $cfg['rp_id'] ?: preg_replace('/:\d+$/', '', $host);
$rpName = $cfg['rp_name'] ?? 'TV Tracker';

if ($path === '/webauthn/list' && $method === 'GET') {
    $user = require_auth();
    $stmt = db()->prepare('SELECT id, device_name, created_at, last_used_at FROM webauthn_credentials WHERE user_id = ? ORDER BY created_at DESC');
    $stmt->execute([$user['id']]);
    json_response(['credentials' => $stmt->fetchAll()]);
}

if (preg_match('#^/webauthn/credentials/(\d+)$#', $path, $m) && $method === 'DELETE') {
    $user = require_auth();
    $stmt = db()->prepare('DELETE FROM webauthn_credentials WHERE id = ? AND user_id = ?');
    $stmt->execute([(int)$m[1], $user['id']]);
    json_response(['ok' => true]);
}

if ($path === '/webauthn/register/options' && $method === 'POST') {
    $user = require_auth();
    start_app_session();

    $challenge = random_bytes(32);
    $_SESSION['webauthn_register_challenge'] = b64url_encode($challenge);

    $stmt = db()->prepare('SELECT credential_id FROM webauthn_credentials WHERE user_id = ?');
    $stmt->execute([$user['id']]);
    $exclude = [];
    foreach ($stmt->fetchAll() as $row) {
        $exclude[] = [
            'type' => 'public-key',
            'id' => $row['credential_id'],
        ];
    }

    json_response([
        'challenge' => b64url_encode($challenge),
        'rp' => [
            'name' => $rpName,
            'id' => $rpId,
        ],
        'user' => [
            'id' => b64url_encode((string)$user['id']),
            'name' => $user['email'],
            'displayName' => $user['name'],
        ],
        'pubKeyCredParams' => [
            ['type' => 'public-key', 'alg' => -7],   // ES256
            ['type' => 'public-key', 'alg' => -257], // RS256
        ],
        'authenticatorSelection' => [
            'authenticatorAttachment' => 'platform',
            'residentKey' => 'preferred',
            'userVerification' => 'preferred',
        ],
        'timeout' => 60000,
        'attestation' => 'none',
        'excludeCredentials' => $exclude,
    ]);
}

if ($path === '/webauthn/register/verify' && $method === 'POST') {
    $user = require_auth();
    start_app_session();
    $body = read_json_body();

    $expectedChallenge = $_SESSION['webauthn_register_challenge'] ?? null;
    unset($_SESSION['webauthn_register_challenge']);
    if (!$expectedChallenge) {
        json_error('Desafio WebAuthn expirado. Tente novamente.');
    }

    $credentialId = (string)($body['id'] ?? '');
    $clientDataJSON = b64url_decode((string)($body['clientDataJSON'] ?? ''));
    $deviceName = trim((string)($body['deviceName'] ?? 'Face ID / Passkey'));
    $publicKey = (string)($body['publicKey'] ?? $body['attestationObject'] ?? '');
    $transports = is_array($body['transports'] ?? null) ? implode(',', $body['transports']) : null;

    if ($credentialId === '' || $clientDataJSON === '') {
        json_error('Dados da passkey incompletos.');
    }

    $clientData = json_decode($clientDataJSON, true);
    if (!is_array($clientData) || ($clientData['type'] ?? '') !== 'webauthn.create') {
        json_error('Tipo de resposta WebAuthn inválido.');
    }
    if (!hash_equals($expectedChallenge, (string)($clientData['challenge'] ?? ''))) {
        json_error('Desafio WebAuthn inválido.');
    }

    $stmt = db()->prepare(
        'INSERT INTO webauthn_credentials (user_id, credential_id, public_key, device_name, transports)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE device_name = VALUES(device_name)'
    );
    $stmt->execute([$user['id'], $credentialId, $publicKey, $deviceName, $transports]);

    json_response(['ok' => true, 'message' => 'Passkey cadastrada com sucesso!']);
}

if ($path === '/webauthn/login/options' && $method === 'POST') {
    start_app_session();
    $body = read_json_body();
    $email = strtolower(trim((string)($body['email'] ?? '')));

    $challenge = random_bytes(32);
    $_SESSION['webauthn_login_challenge'] = b64url_encode($challenge);

    $allowCredentials = [];
    if ($email !== '') {
        $stmt = db()->prepare(
            'SELECT wc.credential_id, wc.transports
             FROM webauthn_credentials wc
             INNER JOIN users u ON u.id = wc.user_id
             WHERE u.email = ? AND u.is_active = 1'
        );
        $stmt->execute([$email]);
        foreach ($stmt->fetchAll() as $row) {
            $item = ['type' => 'public-key', 'id' => $row['credential_id']];
            if (!empty($row['transports'])) {
                $item['transports'] = explode(',', $row['transports']);
            }
            $allowCredentials[] = $item;
        }
    }

    json_response([
        'challenge' => b64url_encode($challenge),
        'rpId' => $rpId,
        'timeout' => 60000,
        'userVerification' => 'preferred',
        'allowCredentials' => $allowCredentials,
    ]);
}

if ($path === '/webauthn/login/verify' && $method === 'POST') {
    start_app_session();
    $body = read_json_body();

    $expectedChallenge = $_SESSION['webauthn_login_challenge'] ?? null;
    unset($_SESSION['webauthn_login_challenge']);
    if (!$expectedChallenge) {
        json_error('Desafio WebAuthn expirado. Tente novamente.');
    }

    $credentialId = (string)($body['id'] ?? '');
    $clientDataJSON = b64url_decode((string)($body['clientDataJSON'] ?? ''));

    if ($credentialId === '' || $clientDataJSON === '') {
        json_error('Dados de autenticação Passkey incompletos.');
    }

    $clientData = json_decode($clientDataJSON, true);
    if (!is_array($clientData) || ($clientData['type'] ?? '') !== 'webauthn.get') {
        json_error('Tipo de resposta WebAuthn inválido.');
    }
    if (!hash_equals($expectedChallenge, (string)($clientData['challenge'] ?? ''))) {
        json_error('Desafio WebAuthn inválido.');
    }

    $stmt = db()->prepare(
        'SELECT u.id, u.name, u.email, u.role, u.is_active, wc.id AS cred_pk
         FROM webauthn_credentials wc
         INNER JOIN users u ON u.id = wc.user_id
         WHERE wc.credential_id = ?'
    );
    $stmt->execute([$credentialId]);
    $row = $stmt->fetch();

    if (!$row || !(int)$row['is_active']) {
        json_error('Passkey não encontrada ou usuário desativado.', 401);
    }

    db()->prepare('UPDATE webauthn_credentials SET last_used_at = NOW(), sign_count = sign_count + 1 WHERE id = ?')
        ->execute([$row['cred_pk']]);

    session_regenerate_id(true);
    $_SESSION['user_id'] = (int)$row['id'];

    json_response([
        'user' => [
            'id' => (int)$row['id'],
            'name' => $row['name'],
            'email' => $row['email'],
            'role' => $row['role'],
            'is_active' => (int)$row['is_active'],
        ],
    ]);
}

json_error('Rota WebAuthn não encontrada.', 404);
