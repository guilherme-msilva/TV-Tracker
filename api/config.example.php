<?php
// Copy to config.php and fill in your credentials (setup.sh creates it automatically)

return [
    'db' => [
        'host' => getenv('DB_HOST') ?: '127.0.0.1',
        'port' => getenv('DB_PORT') ?: '3306',
        'name' => getenv('DB_NAME') ?: 'tv_tracker',
        'user' => getenv('DB_USER') ?: 'tv_tracker',
        'pass' => getenv('DB_PASS') ?: '',
    ],
    'tmdb_api_key' => getenv('TMDB_API_KEY') ?: '',
    'app_url' => getenv('APP_URL') ?: 'http://localhost',
    'rp_id' => getenv('RP_ID') ?: 'localhost',
    'rp_name' => 'TV Tracker',
    'session_name' => 'tvtracker_sid',
    'session_lifetime' => 60 * 60 * 24 * 30, // 30 days
];
