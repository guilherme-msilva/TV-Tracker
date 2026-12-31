import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  ENDING_RATINGS,
  SHOW_STATUS_STYLES,
  WATCH_STATUSES,
  displayPoster,
  displaySubtitle,
  displayTitle,
  imdbUrl,
  tmdbBackdrop,
} from '../lib/constants';

export default function ShowDetailModal({ showId, titleLang = 'pt', onClose, onUpdated, onToast }) {
  const [show, setShow] = useState(null);
  const [episodes, setEpisodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeSeason, setActiveSeason] = useState(1);
  const [error, setError] = useState('');

  const [watchStatus, setWatchStatus] = useState('Ainda Não Assisti');
  const [endingRating, setEndingRating] = useState('');
  const [score, setScore] = useState('');
  const [notes, setNotes] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/shows/${showId}`);
      setShow(data.show);
      setEpisodes(data.episodes || []);
      setWatchStatus(data.show.watch_status || 'Ainda Não Assisti');
      setEndingRating(data.show.ending_rating || '');
      setScore(data.show.score ?? '');
      setNotes(data.show.notes || '');
      if (data.episodes?.length) {
        const firstUnwatched = data.episodes.find((e) => !Number(e.watched));
        setActiveSeason(firstUnwatched ? Number(firstUnwatched.season_number) : 1);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [showId]);

  const seasons = useMemo(() => {
    const map = new Map();
    for (const ep of episodes) {
      const s = Number(ep.season_number);
      if (!map.has(s)) map.set(s, []);
      map.get(s).push(ep);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [episodes]);

  const currentSeasonEpisodes = useMemo(() => {
    const found = seasons.find(([s]) => s === activeSeason);
    return found ? found[1] : [];
  }, [seasons, activeSeason]);

  const watchedTotal = episodes.filter((e) => Number(e.watched)).length;
  const totalEp = episodes.length;
  const progressPct = totalEp > 0 ? Math.round((watchedTotal / totalEp) * 100) : 0;

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiFetch(`/shows/${showId}`, {
        method: 'PUT',
        body: JSON.stringify({
          watch_status: watchStatus,
          ending_rating: endingRating || null,
          score: score === '' ? null : Number(score),
          notes,
        }),
      });
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEpisode = async (epId) => {
    const target = episodes.find((e) => e.id === epId);
    const willBeWatched = !Number(target?.watched);
    setEpisodes((prev) =>
      prev.map((ep) => (ep.id === epId ? { ...ep, watched: willBeWatched ? 1 : 0 } : ep))
    );
    try {
      await apiFetch(`/episodes/${epId}/toggle`, { method: 'POST' });
      onToast?.(
        willBeWatched
          ? `E${String(target?.episode_number || '').padStart(2, '0')} marcado como assistido!`
          : `E${String(target?.episode_number || '').padStart(2, '0')} desmarcado.`
      );
      onUpdated?.();
    } catch (err) {
      setError(err.message);
      load();
    }
  };

  const handleMarkAll = async (watched) => {
    try {
      await apiFetch(`/shows/${showId}/mark-all`, {
        method: 'POST',
        body: JSON.stringify({ watched }),
      });
      setEpisodes((prev) => prev.map((ep) => ({ ...ep, watched: watched ? 1 : 0 })));
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMarkSeason = async (watched) => {
    try {
      await apiFetch(`/shows/${showId}/season/${activeSeason}/mark`, {
        method: 'POST',
        body: JSON.stringify({ watched }),
      });
      setEpisodes((prev) =>
        prev.map((ep) =>
          Number(ep.season_number) === activeSeason ? { ...ep, watched: watched ? 1 : 0 } : ep
        )
      );
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setError('');
    try {
      await apiFetch(`/shows/${showId}/sync`, { method: 'POST' });
      await load();
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Remover esta série da sua lista?')) return;
    try {
      await apiFetch(`/shows/${showId}`, { method: 'DELETE' });
      onUpdated?.();
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#12121f] shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition"
        >
          <X className="w-5 h-5" />
        </button>

        {loading ? (
          <div className="py-24 flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-violet-500" />
          </div>
        ) : show ? (
          <>
            {/* Backdrop hero */}
            <div className="relative h-48 sm:h-64 w-full overflow-hidden bg-slate-900">
              {tmdbBackdrop(show.backdrop_path) && (
                <img
                  src={tmdbBackdrop(show.backdrop_path)}
                  alt=""
                  className="w-full h-full object-cover opacity-70"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-white dark:from-[#12121f] via-black/40 to-transparent" />
            </div>

            <div className="px-5 sm:px-8 pb-8 -mt-20 relative z-10">
              <div className="flex flex-col sm:flex-row gap-5">
                {displayPoster(show, titleLang, 'w342') && (
                  <img
                    src={displayPoster(show, titleLang, 'w342')}
                    alt={show.title}
                    className="w-28 sm:w-36 aspect-[2/3] rounded-2xl object-cover shadow-2xl border border-white/15 shrink-0"
                  />
                )}
                <div className="flex-1 pt-2 sm:pt-14">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                        SHOW_STATUS_STYLES[show.show_status] || ''
                      }`}
                    >
                      {show.show_status}
                    </span>
                    {show.first_air_date && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {show.first_air_date.slice(0, 4)}
                      </span>
                    )}
                    {show.genres && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        • {show.genres}
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                    {displayTitle(show, titleLang)}
                  </h2>
                  {displaySubtitle(show, titleLang) && (
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      {displaySubtitle(show, titleLang)}
                    </p>
                  )}
                  {show.overview && (
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-4">
                      {show.overview}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    {imdbUrl(show.imdb_id) && (
                      <a
                        href={imdbUrl(show.imdb_id)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-semibold text-xs transition"
                      >
                        Ver no IMDb
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {watchStatus === 'Ainda Não Assisti' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          setWatchStatus('Assistindo');
                          await apiFetch(`/shows/${showId}`, {
                            method: 'PUT',
                            body: JSON.stringify({ watch_status: 'Assistindo' }),
                          });
                          onUpdated?.();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition"
                      >
                        Iniciar série
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          setWatchStatus('Ainda Não Assisti');
                          await apiFetch(`/shows/${showId}`, {
                            method: 'PUT',
                            body: JSON.stringify({ watch_status: 'Ainda Não Assisti' }),
                          });
                          onUpdated?.();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-500/30 text-amber-600 dark:text-amber-300 hover:bg-amber-500/10 text-xs font-medium transition"
                      >
                        Mover para Quero Assistir
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSync}
                      disabled={syncing}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-medium transition disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                      Atualizar do TMDB
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 text-xs font-medium transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remover
                    </button>
                  </div>
                </div>
              </div>

              {error && (
                <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-500">
                  {error}
                </div>
              )}

              {/* Tracking controls */}
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03]">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Meu acompanhamento
                  </label>
                  <select
                    value={watchStatus}
                    onChange={(e) => setWatchStatus(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#19192b] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-500"
                  >
                    {WATCH_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Avaliação do Final
                  </label>
                  <select
                    value={endingRating}
                    onChange={(e) => setEndingRating(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#19192b] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-500"
                  >
                    <option value="">Sem avaliação</option>
                    {ENDING_RATINGS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Nota (0 a 10)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    placeholder="Opcional"
                    className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#19192b] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>

                <div className="sm:col-span-3 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Comentário / anotação pessoal
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ex: Final incrível, mas temporada 4 foi lenta..."
                      className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#19192b] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 hover:from-violet-500 hover:to-cyan-400 text-white text-sm font-semibold transition disabled:opacity-60 shrink-0"
                  >
                    {saving ? 'Salvando...' : 'Salvar'}
                  </button>
                </div>
              </div>

              {/* Episode Tracker */}
              <div className="mt-7">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div>
                    <h3 className="text-lg font-bold">Episódios</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {watchedTotal} de {totalEp} assistidos ({progressPct}%)
                    </p>
                  </div>
                  {seasons.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleMarkAll(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/25 transition"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Marcar série toda
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkSeason(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300 hover:bg-violet-500/25 transition"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Marcar temp. {activeSeason}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkSeason(false)}
                        className="text-xs font-medium px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 transition"
                      >
                        Desmarcar temp.
                      </button>
                    </div>
                  )}
                </div>

                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden mb-4">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {seasons.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                    Nenhum episódio sincronizado ainda. Clique em &ldquo;Atualizar do TMDB&rdquo; acima.
                  </p>
                ) : (
                  <>
                    <div className="flex gap-2 overflow-x-auto pb-2 mb-3">
                      {seasons.map(([sNum, list]) => {
                        const done = list.filter((e) => Number(e.watched)).length;
                        const isActive = sNum === activeSeason;
                        return (
                          <button
                            key={sNum}
                            type="button"
                            onClick={() => setActiveSeason(sNum)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
                              isActive
                                ? 'bg-violet-600 text-white border-violet-600'
                                : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10'
                            }`}
                          >
                            Temp. {sNum} ({done}/{list.length})
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-2">
                      {currentSeasonEpisodes.map((ep) => {
                        const isWatched = Number(ep.watched) === 1;
                        const todayIso = new Date().toISOString().slice(0, 10);
                        const isFuture = !ep.air_date || ep.air_date > todayIso;
                        if (isFuture && !isWatched) {
                          return (
                            <div
                              key={ep.id}
                              className="w-full flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.02] text-left opacity-80"
                            >
                              <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 border border-cyan-500/30 bg-cyan-500/10 text-cyan-500">
                                <Clock className="w-3.5 h-3.5" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">
                                  <span className="text-slate-400 mr-2">
                                    E{String(ep.episode_number).padStart(2, '0')}
                                  </span>
                                  {ep.name || 'Sem título'}
                                </p>
                                <p className="text-[11px] text-cyan-600 dark:text-cyan-400 font-medium">
                                  {ep.air_date ? `Estreia em ${ep.air_date}` : 'Em breve'}
                                </p>
                                {ep.overview && (
                                  <p className="text-xs text-slate-600 dark:text-slate-300/90 mt-1 line-clamp-2 leading-relaxed">
                                    {ep.overview}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        }
                        return (
                          <button
                            key={ep.id}
                            type="button"
                            onClick={() => handleToggleEpisode(ep.id)}
                            className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left active:scale-[0.99] transition ${
                              isWatched
                                ? 'border-emerald-500/40 bg-emerald-500/12'
                                : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] hover:border-violet-500/40'
                            }`}
                          >
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border transition ${
                                isWatched
                                  ? 'bg-emerald-500 border-emerald-500 text-white animate-check-pop shadow-sm shadow-emerald-500/40'
                                  : 'border-slate-300 dark:border-white/25'
                              }`}
                            >
                              {isWatched && <Check className="w-4 h-4" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">
                                <span className="text-slate-400 mr-2">
                                  E{String(ep.episode_number).padStart(2, '0')}
                                </span>
                                {ep.name || 'Sem título'}
                              </p>
                              {ep.air_date && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {ep.air_date}
                                  {ep.runtime ? ` • ${ep.runtime} min` : ''}
                                </p>
                              )}
                              {ep.overview && (
                                <p className="text-xs text-slate-600 dark:text-slate-300/90 mt-1 line-clamp-2 leading-relaxed">
                                  {ep.overview}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
