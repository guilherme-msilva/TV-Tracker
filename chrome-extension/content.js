// Content script for Max (play.max.com / hbomax.com)
// Detects currently playing show/season/episode and scrobbles at >= 85% progress.

const SCROBBLE_THRESHOLD = 0.85;
const scrobbledKeys = new Set();

function parseEpisodeInfo() {
  // Try document.title and common Max player metadata elements
  const candidates = [
    document.querySelector('[data-testid="player-ux-asset-title"]')?.textContent,
    document.querySelector('[data-testid="player-ux-asset-subtitle"]')?.textContent,
    document.querySelector('[class*="Title"]')?.textContent,
    document.title,
  ]
    .filter(Boolean)
    .map((s) => s.replace(/\s+/g, ' ').trim());

  const joined = candidates.join(' | ');
  // Matches: "S1 E3", "S01E03", "T1 E3", "Temp. 1 Ep. 3", "Temporada 1 • Episódio 3"
  const seMatch =
    joined.match(/(?:S|T|Temp\.?|Temporada|Season)\s*(\d+)\s*[,•:\-\s]*(?:E|Ep\.?|Epis[oó]dio|Episode)\s*(\d+)/i);

  if (!seMatch) return null;

  const season = parseInt(seMatch[1], 10);
  const episode = parseInt(seMatch[2], 10);

  // Best-effort show title extraction
  let title =
    document.querySelector('[data-testid="player-ux-asset-title"]')?.textContent?.trim() ||
    document.title.split(' - ')[0].split('|')[0].replace(/•.*/, '').trim();

  if (!title || !season || !episode) return null;
  return { title, season, episode };
}

function checkVideo() {
  const video = document.querySelector('video');
  if (!video || !video.duration || video.duration < 60) return;

  const progress = video.currentTime / video.duration;
  if (progress < SCROBBLE_THRESHOLD) return;

  const info = parseEpisodeInfo();
  if (!info) return;

  const key = `${info.title.toLowerCase()}|${info.season}|${info.episode}`;
  if (scrobbledKeys.has(key)) return;
  scrobbledKeys.add(key);

  chrome.runtime.sendMessage({ type: 'SCROBBLE', payload: info }, (resp) => {
    if (resp?.ok) {
      console.log('[TV Tracker] Episódio marcado:', info);
    } else {
      console.warn('[TV Tracker] Falha ao marcar:', resp?.error);
      scrobbledKeys.delete(key);
    }
  });
}

setInterval(checkVideo, 15000);
