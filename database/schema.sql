-- TV Tracker Database Schema (MySQL / MariaDB)
-- Compatible with MySQL 8+ and MariaDB 10.6+

CREATE DATABASE IF NOT EXISTS tv_tracker CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE tv_tracker;

-- System settings (e.g. allow_registration toggle)
CREATE TABLE IF NOT EXISTS settings (
    `key` VARCHAR(64) PRIMARY KEY,
    `value` TEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO settings (`key`, `value`) VALUES
    ('allow_registration', '1'),
    ('tmdb_api_key', '');

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'user') NOT NULL DEFAULT 'user',
    api_token VARCHAR(128) UNIQUE DEFAULT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- WebAuthn / Passkey credentials (Face ID, Touch ID, etc.)
CREATE TABLE IF NOT EXISTS webauthn_credentials (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    credential_id VARCHAR(512) NOT NULL UNIQUE,
    public_key TEXT NOT NULL,
    sign_count INT UNSIGNED NOT NULL DEFAULT 0,
    device_name VARCHAR(120) DEFAULT 'Passkey',
    transports VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT fk_webauthn_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cached TV shows from TMDB (shared across users)
CREATE TABLE IF NOT EXISTS shows (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    tmdb_id INT UNSIGNED NOT NULL UNIQUE,
    imdb_id VARCHAR(32) DEFAULT NULL,
    title VARCHAR(255) NOT NULL,
    english_title VARCHAR(255) DEFAULT NULL,
    original_title VARCHAR(255) DEFAULT NULL,
    overview TEXT DEFAULT NULL,
    poster_path VARCHAR(255) DEFAULT NULL,
    original_poster_path VARCHAR(255) DEFAULT NULL,
    backdrop_path VARCHAR(255) DEFAULT NULL,
    first_air_date DATE DEFAULT NULL,
    last_air_date DATE DEFAULT NULL,
    show_status ENUM('Em Exibição', 'Finalizada', 'Cancelada', 'Em Produção') NOT NULL DEFAULT 'Em Exibição',
    raw_tmdb_status VARCHAR(64) DEFAULT NULL,
    total_seasons INT UNSIGNED NOT NULL DEFAULT 0,
    total_episodes INT UNSIGNED NOT NULL DEFAULT 0,
    vote_average DECIMAL(3,1) DEFAULT NULL,
    genres VARCHAR(255) DEFAULT NULL,
    last_synced_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_shows_tmdb_id (tmdb_id),
    INDEX idx_shows_title (title)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seasons & Episodes cache
CREATE TABLE IF NOT EXISTS episodes (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    show_id INT UNSIGNED NOT NULL,
    tmdb_episode_id INT UNSIGNED DEFAULT NULL,
    season_number INT UNSIGNED NOT NULL,
    episode_number INT UNSIGNED NOT NULL,
    name VARCHAR(255) DEFAULT NULL,
    overview TEXT DEFAULT NULL,
    air_date DATE DEFAULT NULL,
    runtime INT UNSIGNED DEFAULT NULL,
    still_path VARCHAR(255) DEFAULT NULL,
    UNIQUE KEY uk_show_season_episode (show_id, season_number, episode_number),
    CONSTRAINT fk_episodes_show FOREIGN KEY (show_id) REFERENCES shows(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- User's personal tracking per show
CREATE TABLE IF NOT EXISTS user_shows (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    show_id INT UNSIGNED NOT NULL,
    watch_status ENUM('Assistindo', 'Finalizada', 'Parei de Assistir', 'Ainda Não Assisti', 'Cancelada') NOT NULL DEFAULT 'Ainda Não Assisti',
    ending_rating ENUM('Excelente', 'Bom', 'Razoável', 'Ruim', 'Péssimo', 'Em Aberto...') DEFAULT NULL,
    score TINYINT UNSIGNED DEFAULT NULL,
    notes TEXT DEFAULT NULL,
    started_at DATE DEFAULT NULL,
    finished_at DATE DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_show (user_id, show_id),
    CONSTRAINT fk_user_shows_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_shows_show FOREIGN KEY (show_id) REFERENCES shows(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- User's watched episodes
CREATE TABLE IF NOT EXISTS user_episodes (
    user_id INT UNSIGNED NOT NULL,
    episode_id INT UNSIGNED NOT NULL,
    watched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, episode_id),
    CONSTRAINT fk_user_episodes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_episodes_episode FOREIGN KEY (episode_id) REFERENCES episodes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
