<?php
declare(strict_types=1);

$user = require_auth();
$pdo = db();

// Helper: sync show metadata from TMDB into local `shows` table
function sync_show_from_tmdb(int $tmdbId): array
{
    $pdo = db();
    $data = tmdb_request('/tv/' . $tmdbId, ['append_to_response' => 'external_ids']);
    $enData = null;
    try {
        $enData = tmdb_request('/tv/' . $tmdbId, ['language' => 'en-US']);
    } catch (Throwable) {
        $enData = null;
    }
    $originalPosterPath = $enData['poster_path'] ?? ($data['poster_path'] ?? null);
    $englishTitle = $enData['name'] ?? null;

    $rawStatus = $data['status'] ?? null;
    $showStatus = map_tmdb_status($rawStatus);
    $imdbId = $data['external_ids']['imdb_id'] ?? null;
    $genres = isset($data['genres']) && is_array($data['genres'])
        ? implode(', ', array_map(fn($g) => $g['name'] ?? '', $data['genres']))
        : null;

    $stmt = $pdo->prepare(
        'INSERT INTO shows (
            tmdb_id, imdb_id, title, english_title, original_title, overview,
            poster_path, original_poster_path, backdrop_path, first_air_date, last_air_date,
            show_status, raw_tmdb_status, total_seasons, total_episodes,
            vote_average, genres, last_synced_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE
            imdb_id = VALUES(imdb_id),
            title = VALUES(title),
            english_title = VALUES(english_title),
            original_title = VALUES(original_title),
            overview = VALUES(overview),
            poster_path = VALUES(poster_path),
            original_poster_path = VALUES(original_poster_path),
            backdrop_path = VALUES(backdrop_path),
            first_air_date = VALUES(first_air_date),
            last_air_date = VALUES(last_air_date),
            show_status = VALUES(show_status),
            raw_tmdb_status = VALUES(raw_tmdb_status),
            total_seasons = VALUES(total_seasons),
            total_episodes = VALUES(total_episodes),
            vote_average = VALUES(vote_average),
            genres = VALUES(genres),
            last_synced_at = NOW()'
    );

    $stmt->execute([
        $tmdbId,
        $imdbId ?: null,
        $data['name'] ?? ($data['original_name'] ?? 'Sem título'),
        $englishTitle,
        $data['original_name'] ?? null,
        $data['overview'] ?? null,
        $data['poster_path'] ?? null,
        $originalPosterPath,
        $data['backdrop_path'] ?? null,
        ($data['first_air_date'] ?? '') !== '' ? $data['first_air_date'] : null,
        ($data['last_air_date'] ?? '') !== '' ? $data['last_air_date'] : null,
        $showStatus,
        $rawStatus,
        (int)($data['number_of_seasons'] ?? 0),
        (int)($data['number_of_episodes'] ?? 0),
        isset($data['vote_average']) ? round((float)$data['vote_average'], 1) : null,
        $genres,
    ]);

    $fetch = $pdo->prepare('SELECT * FROM shows WHERE tmdb_id = ?');
    $fetch->execute([$tmdbId]);
    $show = $fetch->fetch();

    return $show;
}

// Helper: sync all seasons/episodes for a show
function sync_episodes_from_tmdb(array $show): void
{
    $pdo = db();
    $tmdbId = (int)$show['tmdb_id'];
    $showId = (int)$show['id'];
    $totalSeasons = (int)$show['total_seasons'];

    $upsert = $pdo->prepare(
        'INSERT INTO episodes (show_id, tmdb_episode_id, season_number, episode_number, name, overview, air_date, runtime, still_path)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
            tmdb_episode_id = VALUES(tmdb_episode_id),
            name = VALUES(name),
            overview = VALUES(overview),
            air_date = VALUES(air_date),
            runtime = VALUES(runtime),
            still_path = VALUES(still_path)'
    );

    for ($s = 1; $s <= $totalSeasons; $s++) {
        try {
            $seasonData = tmdb_request("/tv/{$tmdbId}/season/{$s}");
        } catch (Throwable) {
            continue;
        }
        $episodes = $seasonData['episodes'] ?? [];
        foreach ($episodes as $ep) {
            $upsert->execute([
                $showId,
                $ep['id'] ?? null,
                (int)($ep['season_number'] ?? $s),
                (int)($ep['episode_number'] ?? 0),
                $ep['name'] ?? null,
                $ep['overview'] ?? null,
                ($ep['air_date'] ?? '') !== '' ? $ep['air_date'] : null,
                isset($ep['runtime']) ? (int)$ep['runtime'] : null,
                $ep['still_path'] ?? null,
            ]);
        }
    }
}

// GET /tmdb/search?q=...
if ($path === '/tmdb/search' && $method === 'GET') {
    $q = trim((string)($_GET['q'] ?? ''));
    if ($q === '') {
        json_response(['results' => []]);
    }
    $data = tmdb_request('/search/tv', ['query' => $q, 'page' => 1]);
    $results = array_map(fn($item) => [
        'tmdb_id' => $item['id'],
        'title' => $item['name'] ?? $item['original_name'] ?? '',
        'original_title' => $item['original_name'] ?? '',
        'overview' => $item['overview'] ?? '',
        'poster_path' => $item['poster_path'] ?? null,
        'first_air_date' => $item['first_air_date'] ?? null,
        'vote_average' => isset($item['vote_average']) ? round((float)$item['vote_average'], 1) : null,
    ], array_slice($data['results'] ?? [], 0, 12));

    json_response(['results' => $results]);
}

// GET /stats
if ($path === '/stats' && $method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT
            COUNT(*) AS total,
            SUM(watch_status = "Assistindo") AS watching,
            SUM(watch_status = "Finalizada") AS completed,
            SUM(watch_status = "Ainda Não Assisti") AS plan_to_watch,
            SUM(watch_status = "Parei de Assistir") AS dropped,
            SUM(watch_status = "Cancelada") AS canceled
         FROM user_shows
         WHERE user_id = ?'
    );
    $stmt->execute([$user['id']]);
    $counts = $stmt->fetch() ?: [];

    $epStmt = $pdo->prepare('SELECT COUNT(*) FROM user_episodes WHERE user_id = ?');
    $epStmt->execute([$user['id']]);
    $watchedEpisodes = (int)$epStmt->fetchColumn();

    json_response([
        'total' => (int)($counts['total'] ?? 0),
        'watching' => (int)($counts['watching'] ?? 0),
        'completed' => (int)($counts['completed'] ?? 0),
        'plan_to_watch' => (int)($counts['plan_to_watch'] ?? 0),
        'dropped' => (int)($counts['dropped'] ?? 0),
        'canceled' => (int)($counts['canceled'] ?? 0),
        'watched_episodes' => $watchedEpisodes,
    ]);
}

// GET /episodes/upcoming (next unwatched episode for each show the user is watching)
if ($path === '/episodes/upcoming' && $method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT e.id AS episode_id, e.season_number, e.episode_number, e.name AS episode_name,
                e.air_date, e.runtime,
                s.id AS show_id, s.title, s.english_title, s.original_title, s.poster_path, s.original_poster_path, s.show_status
         FROM user_shows us
         INNER JOIN shows s ON s.id = us.show_id
         INNER JOIN episodes e ON e.show_id = s.id AND e.season_number > 0
         LEFT JOIN user_episodes ue ON ue.episode_id = e.id AND ue.user_id = us.user_id
         WHERE us.user_id = ?
           AND us.watch_status = "Assistindo"
           AND ue.episode_id IS NULL
           AND e.id = (
               SELECT e2.id FROM episodes e2
               LEFT JOIN user_episodes ue2 ON ue2.episode_id = e2.id AND ue2.user_id = us.user_id
               WHERE e2.show_id = s.id AND e2.season_number > 0 AND ue2.episode_id IS NULL
               ORDER BY (e2.air_date IS NULL) ASC, e2.air_date ASC, e2.season_number ASC, e2.episode_number ASC
               LIMIT 1
           )
         ORDER BY (e.air_date IS NULL) ASC, e.air_date ASC, s.title ASC
         LIMIT 20'
    );
    $stmt->execute([$user['id']]);
    json_response(['episodes' => $stmt->fetchAll()]);
}

// GET /shows
if ($path === '/shows' && $method === 'GET') {
    $status = trim((string)($_GET['watch_status'] ?? ''));
    $showStatus = trim((string)($_GET['show_status'] ?? ''));
    $search = trim((string)($_GET['q'] ?? ''));
    $sort = trim((string)($_GET['sort'] ?? 'recent'));
    $titleLang = trim((string)($_GET['title_lang'] ?? 'pt'));
    $titleExpr = match ($titleLang) {
        'original' => "COALESCE(NULLIF(s.original_title, ''), s.title)",
        'en' => "COALESCE(NULLIF(s.english_title, ''), NULLIF(s.original_title, ''), s.title)",
        default => 's.title',
    };

    $sql = 'SELECT s.*,
                   us.watch_status, us.ending_rating, us.score, us.notes,
                   us.started_at, us.finished_at, us.updated_at AS user_updated_at,
                   (SELECT COUNT(*) FROM episodes e WHERE e.show_id = s.id AND e.season_number > 0) AS synced_episodes,
                   (SELECT COUNT(*) FROM user_episodes ue
                    INNER JOIN episodes e ON e.id = ue.episode_id
                    WHERE ue.user_id = us.user_id AND e.show_id = s.id) AS watched_episodes,
                   (SELECT MAX(ue.watched_at) FROM user_episodes ue
                    INNER JOIN episodes e ON e.id = ue.episode_id
                    WHERE ue.user_id = us.user_id AND e.show_id = s.id) AS last_watched_at
            FROM user_shows us
            INNER JOIN shows s ON s.id = us.show_id
            WHERE us.user_id = ?';
    $params = [$user['id']];

    if ($status !== '' && $status !== 'Todas') {
        $sql .= ' AND us.watch_status = ?';
        $params[] = $status;
    }
    if ($showStatus !== '' && $showStatus !== 'Todos') {
        $sql .= ' AND s.show_status = ?';
        $params[] = $showStatus;
    }
    if ($search !== '') {
        $sql .= ' AND (s.title LIKE ? OR s.original_title LIKE ?)';
        $params[] = '%' . $search . '%';
        $params[] = '%' . $search . '%';
    }

    $orderBy = match ($sort) {
        'title_asc' => "$titleExpr ASC",
        'title_desc' => "$titleExpr DESC",
        'air_date_desc' => "(s.first_air_date IS NULL) ASC, s.first_air_date DESC, $titleExpr ASC",
        'air_date_asc' => "(s.first_air_date IS NULL) ASC, s.first_air_date ASC, $titleExpr ASC",
        default => "(last_watched_at IS NULL) ASC, last_watched_at DESC, $titleExpr ASC",
    };
    $sql .= ' ORDER BY ' . $orderBy;

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    json_response(['shows' => $stmt->fetchAll()]);
}

// POST /shows (add a show by tmdb_id)
if ($path === '/shows' && $method === 'POST') {
    $body = read_json_body();
    $tmdbId = (int)($body['tmdb_id'] ?? 0);
    if ($tmdbId <= 0) {
        json_error('tmdb_id inválido.');
    }

    $watchStatus = (string)($body['watch_status'] ?? 'Ainda Não Assisti');
    $validWatch = ['Assistindo', 'Finalizada', 'Parei de Assistir', 'Ainda Não Assisti', 'Cancelada'];
    if (!in_array($watchStatus, $validWatch, true)) {
        $watchStatus = 'Ainda Não Assisti';
    }

    $endingRating = $body['ending_rating'] ?? null;
    $validEnding = ['Excelente', 'Bom', 'Razoável', 'Ruim', 'Péssimo', 'Em Aberto...'];
    if (!in_array($endingRating, $validEnding, true)) {
        $endingRating = null;
    }

    $score = isset($body['score']) && $body['score'] !== '' ? max(0, min(10, (int)$body['score'])) : null;
    $notes = isset($body['notes']) ? trim((string)$body['notes']) : null;

    $show = sync_show_from_tmdb($tmdbId);

    // Optional: skip if already in user's list (used by Excel importer)
    if (!empty($body['skip_existing'])) {
        $chk = $pdo->prepare('SELECT 1 FROM user_shows WHERE user_id = ? AND show_id = ?');
        $chk->execute([$user['id'], $show['id']]);
        if ($chk->fetch()) {
            json_response(['show' => $show, 'ok' => true, 'skipped' => true], 200);
        }
    }

    $stmt = $pdo->prepare(
        'INSERT INTO user_shows (user_id, show_id, watch_status, ending_rating, score, notes)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
            watch_status = VALUES(watch_status),
            ending_rating = VALUES(ending_rating),
            score = VALUES(score),
            notes = VALUES(notes)'
    );
    $stmt->execute([$user['id'], $show['id'], $watchStatus, $endingRating, $score, $notes ?: null]);

    // Sync episodes if none cached yet
    $epCount = (int)$pdo->query('SELECT COUNT(*) FROM episodes WHERE show_id = ' . (int)$show['id'])->fetchColumn();
    if ($epCount === 0 && (int)$show['total_seasons'] > 0) {
        sync_episodes_from_tmdb($show);
    }

    // Auto-mark all episodes as watched if the show is already completed
    if ($watchStatus === 'Finalizada') {
        $epIds = $pdo->prepare('SELECT id FROM episodes WHERE show_id = ? AND season_number > 0');
        $epIds->execute([$show['id']]);
        $insEp = $pdo->prepare('INSERT IGNORE INTO user_episodes (user_id, episode_id) VALUES (?, ?)');
        foreach ($epIds->fetchAll(PDO::FETCH_COLUMN) as $eid) {
            $insEp->execute([$user['id'], $eid]);
        }
    }

    json_response(['show' => $show, 'ok' => true], 201);
}

// GET /shows/{id} (show details + episodes grouped)
if (preg_match('#^/shows/(\d+)$#', $path, $m) && $method === 'GET') {
    $showId = (int)$m[1];
    $stmt = $pdo->prepare(
        'SELECT s.*, us.watch_status, us.ending_rating, us.score, us.notes, us.started_at, us.finished_at
         FROM shows s
         INNER JOIN user_shows us ON us.show_id = s.id AND us.user_id = ?
         WHERE s.id = ?'
    );
    $stmt->execute([$user['id'], $showId]);
    $show = $stmt->fetch();
    if (!$show) {
        json_error('Série não encontrada na sua lista.', 404);
    }

    $epStmt = $pdo->prepare(
        'SELECT e.*, IF(ue.episode_id IS NOT NULL, 1, 0) AS watched
         FROM episodes e
         LEFT JOIN user_episodes ue ON ue.episode_id = e.id AND ue.user_id = ?
         WHERE e.show_id = ? AND e.season_number > 0
         ORDER BY e.season_number ASC, e.episode_number ASC'
    );
    $epStmt->execute([$user['id'], $showId]);
    $episodes = $epStmt->fetchAll();

    json_response(['show' => $show, 'episodes' => $episodes]);
}

// PUT /shows/{id} (update user tracking)
if (preg_match('#^/shows/(\d+)$#', $path, $m) && $method === 'PUT') {
    $showId = (int)$m[1];
    $body = read_json_body();

    $validWatch = ['Assistindo', 'Finalizada', 'Parei de Assistir', 'Ainda Não Assisti', 'Cancelada'];
    $validEnding = ['Excelente', 'Bom', 'Razoável', 'Ruim', 'Péssimo', 'Em Aberto...'];

    $watchStatus = isset($body['watch_status']) && in_array($body['watch_status'], $validWatch, true)
        ? $body['watch_status'] : null;
    $endingRating = array_key_exists('ending_rating', $body)
        ? (in_array($body['ending_rating'], $validEnding, true) ? $body['ending_rating'] : null)
        : false;
    $score = array_key_exists('score', $body)
        ? ($body['score'] !== '' && $body['score'] !== null ? max(0, min(10, (int)$body['score'])) : null)
        : false;
    $notes = array_key_exists('notes', $body) ? trim((string)$body['notes']) : false;

    $fields = [];
    $params = [];
    if ($watchStatus !== null) {
        $fields[] = 'watch_status = ?';
        $params[] = $watchStatus;
    }
    if ($endingRating !== false) {
        $fields[] = 'ending_rating = ?';
        $params[] = $endingRating;
    }
    if ($score !== false) {
        $fields[] = 'score = ?';
        $params[] = $score;
    }
    if ($notes !== false) {
        $fields[] = 'notes = ?';
        $params[] = $notes !== '' ? $notes : null;
    }

    if (!$fields) {
        json_error('Nenhum campo para atualizar.');
    }

    $params[] = $user['id'];
    $params[] = $showId;
    $sql = 'UPDATE user_shows SET ' . implode(', ', $fields) . ' WHERE user_id = ? AND show_id = ?';
    $pdo->prepare($sql)->execute($params);

    json_response(['ok' => true]);
}

// DELETE /shows/{id}
if (preg_match('#^/shows/(\d+)$#', $path, $m) && $method === 'DELETE') {
    $showId = (int)$m[1];
    $pdo->prepare('DELETE FROM user_shows WHERE user_id = ? AND show_id = ?')->execute([$user['id'], $showId]);
    json_response(['ok' => true]);
}

// POST /shows/{id}/sync (refresh metadata + episodes from TMDB)
if (preg_match('#^/shows/(\d+)/sync$#', $path, $m) && $method === 'POST') {
    $showId = (int)$m[1];
    $stmt = $pdo->prepare('SELECT * FROM shows WHERE id = ?');
    $stmt->execute([$showId]);
    $show = $stmt->fetch();
    if (!$show) {
        json_error('Série não encontrada.', 404);
    }
    $updated = sync_show_from_tmdb((int)$show['tmdb_id']);
    sync_episodes_from_tmdb($updated);
    json_response(['ok' => true, 'show' => $updated]);
}

// POST or GET /episodes/scrobble (used by Chrome extension and VLC Lua extension)
if ($path === '/episodes/scrobble' && ($method === 'POST' || $method === 'GET')) {
    $isGet = ($method === 'GET');
    $body = $isGet ? $_GET : read_json_body();
    $title = trim((string)($body['title'] ?? ''));
    $season = (int)($body['season'] ?? 0);
    $episode = (int)($body['episode'] ?? 0);

    $renderResult = function (bool $ok, string $message, int $code = 200) use ($isGet): never {
        if (!$isGet) {
            if ($ok) {
                json_response(['ok' => true, 'message' => $message], $code);
            }
            json_error($message, $code);
        }
        http_response_code($code);
        header('Content-Type: text/html; charset=utf-8');
        $color = $ok ? '#10b981' : '#f43f5e';
        $icon = $ok ? '✅' : '⚠️';
        $safeMsg = htmlspecialchars($message, ENT_QUOTES, 'UTF-8');
        echo "<!doctype html><html lang='pt-BR'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>TV Tracker</title></head>"
            . "<body style='margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0b12;color:#f1f5f9;font-family:system-ui,sans-serif;padding:24px;text-align:center'>"
            . "<div style='max-width:420px;border:1px solid rgba(255,255,255,.12);background:#141422;border-radius:24px;padding:32px'>"
            . "<div style='font-size:40px;margin-bottom:12px'>{$icon}</div>"
            . "<h1 style='font-size:20px;margin:0 0 8px;color:{$color}'>TV Tracker</h1>"
            . "<p style='font-size:14px;color:#cbd5e1;margin:0 0 20px'>{$safeMsg}</p>"
            . "<p style='font-size:12px;color:#64748b;margin:0'>Você já pode fechar esta aba.</p>"
            . "</div>"
            . ($ok ? "<script>setTimeout(()=>window.close(), 2500);</script>" : "")
            . "</body></html>";
        exit;
    };

    if ($title === '' || $season <= 0 || $episode <= 0) {
        $renderResult(false, 'Informe title, season e episode válidos.', 400);
    }

    $like = '%' . $title . '%';
    $stmt = $pdo->prepare(
        'SELECT s.id, s.title
         FROM user_shows us
         INNER JOIN shows s ON s.id = us.show_id
         WHERE us.user_id = ?
           AND (LOWER(s.title) = LOWER(?)
                OR LOWER(s.english_title) = LOWER(?)
                OR LOWER(s.original_title) = LOWER(?)
                OR s.title LIKE ?
                OR s.english_title LIKE ?
                OR s.original_title LIKE ?)
         LIMIT 1'
    );
    $stmt->execute([$user['id'], $title, $title, $title, $like, $like, $like]);
    $show = $stmt->fetch();
    if (!$show) {
        $renderResult(false, 'Série não encontrada na sua lista: ' . $title, 404);
    }

    $epStmt = $pdo->prepare(
        'SELECT id, name FROM episodes WHERE show_id = ? AND season_number = ? AND episode_number = ? LIMIT 1'
    );
    $epStmt->execute([$show['id'], $season, $episode]);
    $ep = $epStmt->fetch();
    if (!$ep) {
        $renderResult(false, "Episódio T{$season}E{$episode} não encontrado em {$show['title']}.", 404);
    }

    $pdo->prepare('INSERT IGNORE INTO user_episodes (user_id, episode_id) VALUES (?, ?)')
        ->execute([$user['id'], $ep['id']]);
    $pdo->prepare('UPDATE user_shows SET watch_status = "Assistindo" WHERE user_id = ? AND show_id = ? AND watch_status = "Ainda Não Assisti"')
        ->execute([$user['id'], $show['id']]);

    if ($isGet) {
        $epLabel = sprintf('%s — T%02dE%02d', $show['title'], $season, $episode);
        if (!empty($ep['name'])) {
            $epLabel .= ' (' . $ep['name'] . ')';
        }
        $renderResult(true, $epLabel . ' marcado como assistido!');
    }

    json_response([
        'ok' => true,
        'show' => $show['title'],
        'season' => $season,
        'episode' => $episode,
        'episode_name' => $ep['name'],
    ]);
}

// POST /episodes/{id}/toggle
if (preg_match('#^/episodes/(\d+)/toggle$#', $path, $m) && $method === 'POST') {
    $epId = (int)$m[1];
    $stmt = $pdo->prepare('SELECT 1 FROM user_episodes WHERE user_id = ? AND episode_id = ?');
    $stmt->execute([$user['id'], $epId]);
    if ($stmt->fetch()) {
        $pdo->prepare('DELETE FROM user_episodes WHERE user_id = ? AND episode_id = ?')->execute([$user['id'], $epId]);
        $watched = false;
    } else {
        $pdo->prepare('INSERT IGNORE INTO user_episodes (user_id, episode_id) VALUES (?, ?)')->execute([$user['id'], $epId]);
        $watched = true;
    }
    json_response(['ok' => true, 'watched' => $watched]);
}

// POST /shows/mark-completed (mark all episodes of user's completed shows as watched)
if ($path === '/shows/mark-completed' && $method === 'POST') {
    $stmt = $pdo->prepare(
        'INSERT IGNORE INTO user_episodes (user_id, episode_id)
         SELECT us.user_id, e.id
         FROM user_shows us
         INNER JOIN episodes e ON e.show_id = us.show_id AND e.season_number > 0
         WHERE us.user_id = ? AND us.watch_status = "Finalizada"'
    );
    $stmt->execute([$user['id']]);
    json_response(['ok' => true, 'marked' => $stmt->rowCount()]);
}

// POST /shows/{id}/mark-all (mark/unmark all episodes of a show)
if (preg_match('#^/shows/(\d+)/mark-all$#', $path, $m) && $method === 'POST') {
    $showId = (int)$m[1];
    $body = read_json_body();
    $watched = (bool)($body['watched'] ?? true);

    $epStmt = $pdo->prepare('SELECT id FROM episodes WHERE show_id = ? AND season_number > 0');
    $epStmt->execute([$showId]);
    $ids = $epStmt->fetchAll(PDO::FETCH_COLUMN);

    if ($ids) {
        if ($watched) {
            $ins = $pdo->prepare('INSERT IGNORE INTO user_episodes (user_id, episode_id) VALUES (?, ?)');
            foreach ($ids as $id) {
                $ins->execute([$user['id'], $id]);
            }
        } else {
            $placeholders = implode(',', array_fill(0, count($ids), '?'));
            $del = $pdo->prepare("DELETE FROM user_episodes WHERE user_id = ? AND episode_id IN ($placeholders)");
            $del->execute(array_merge([$user['id']], $ids));
        }
    }
    json_response(['ok' => true, 'watched' => $watched, 'count' => count($ids)]);
}

// POST /shows/{id}/season/{season}/mark
if (preg_match('#^/shows/(\d+)/season/(\d+)/mark$#', $path, $m) && $method === 'POST') {
    $showId = (int)$m[1];
    $season = (int)$m[2];
    $body = read_json_body();
    $watched = (bool)($body['watched'] ?? true);

    $epStmt = $pdo->prepare('SELECT id FROM episodes WHERE show_id = ? AND season_number = ?');
    $epStmt->execute([$showId, $season]);
    $ids = $epStmt->fetchAll(PDO::FETCH_COLUMN);

    if ($ids) {
        if ($watched) {
            $ins = $pdo->prepare('INSERT IGNORE INTO user_episodes (user_id, episode_id) VALUES (?, ?)');
            foreach ($ids as $id) {
                $ins->execute([$user['id'], $id]);
            }
        } else {
            $placeholders = implode(',', array_fill(0, count($ids), '?'));
            $del = $pdo->prepare("DELETE FROM user_episodes WHERE user_id = ? AND episode_id IN ($placeholders)");
            $del->execute(array_merge([$user['id']], $ids));
        }
    }
    json_response(['ok' => true, 'watched' => $watched, 'count' => count($ids)]);
}

json_error('Rota de séries não encontrada.', 404);
