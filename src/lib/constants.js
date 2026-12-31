export const WATCH_STATUSES = [
  'Assistindo',
  'Finalizada',
  'Ainda Não Assisti',
  'Parei de Assistir',
  'Cancelada',
];

export const ENDING_RATINGS = [
  'Excelente',
  'Bom',
  'Razoável',
  'Ruim',
  'Péssimo',
  'Em Aberto...',
];

export const SHOW_STATUS_STYLES = {
  'Em Exibição': 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  Finalizada: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
  Cancelada: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30',
  'Em Produção': 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
};

export const WATCH_STATUS_STYLES = {
  Assistindo: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
  Finalizada: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'Ainda Não Assisti': 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  'Parei de Assistir': 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  Cancelada: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
};

export const ENDING_RATING_STYLES = {
  Excelente: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  Bom: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
  Razoável: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  Ruim: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
  Péssimo: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  'Em Aberto...': 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30',
};

export function tmdbPoster(path, size = 'w342') {
  if (!path) return null;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export function tmdbBackdrop(path) {
  if (!path) return null;
  return `https://image.tmdb.org/t/p/w1280${path}`;
}

export function imdbUrl(imdbId) {
  if (!imdbId) return null;
  return `https://www.imdb.com/title/${imdbId}/`;
}

export function displayTitle(show, titleLang = 'pt') {
  if (!show) return '';
  if (titleLang === 'original') {
    return show.original_title || show.english_title || show.title || '';
  }
  if (titleLang === 'en') {
    return show.english_title || show.original_title || show.title || '';
  }
  return show.title || show.english_title || show.original_title || '';
}

export function displaySubtitle(show, titleLang = 'pt') {
  if (!show) return null;
  const main = displayTitle(show, titleLang);
  const sub =
    titleLang === 'original'
      ? show.title
      : show.original_title;
  if (!sub || sub.toLowerCase() === main.toLowerCase()) return null;
  return sub;
}

export function displayPoster(show, titleLang = 'pt', size = 'w342') {
  if (!show) return null;
  const path =
    titleLang === 'original' || titleLang === 'en'
      ? show.original_poster_path || show.poster_path
      : show.poster_path || show.original_poster_path;
  return tmdbPoster(path, size);
}
