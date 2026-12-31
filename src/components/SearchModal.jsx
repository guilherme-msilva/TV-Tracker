import React, { useState } from 'react';
import { Loader2, Plus, Search, Star, Tv, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { WATCH_STATUSES, tmdbPoster } from '../lib/constants';

export default function SearchModal({ onClose, onAdded }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [addingId, setAddingId] = useState(null);
  const [defaultStatus, setDefaultStatus] = useState('Assistindo');
  const [error, setError] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/tmdb/search?q=${encodeURIComponent(query.trim())}`);
      setResults(data.results || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (tmdbId) => {
    setAddingId(tmdbId);
    setError('');
    try {
      await apiFetch('/shows', {
        method: 'POST',
        body: JSON.stringify({ tmdb_id: tmdbId, watch_status: defaultStatus }),
      });
      onAdded?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#12121f] shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
          <h2 className="text-lg font-bold">Adicionar série (TMDB)</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSearch} className="p-4 flex flex-col sm:flex-row gap-2 border-b border-slate-200 dark:border-white/10">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ex: Breaking Bad, Dark, Fallout..."
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 pl-10 pr-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
          <select
            value={defaultStatus}
            onChange={(e) => setDefaultStatus(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#19192b] px-3 py-2.5 text-sm outline-none"
          >
            {WATCH_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white text-sm font-semibold hover:opacity-95 transition disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Buscar'}
          </button>
        </form>

        {error && (
          <div className="mx-4 mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-500">
            {error}
          </div>
        )}

        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {!loading && results.length === 0 && (
            <p className="text-center text-sm text-slate-500 dark:text-slate-400 py-10">
              Digite o nome de uma série para buscar no TMDB.
            </p>
          )}
          {results.map((item) => {
            const poster = tmdbPoster(item.poster_path, 'w154');
            return (
              <div
                key={item.tmdb_id}
                className="flex gap-3 p-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.02]"
              >
                {poster ? (
                  <img
                    src={poster}
                    alt={item.title}
                    className="w-14 h-20 rounded-xl object-cover shrink-0"
                  />
                ) : (
                  <div className="w-14 h-20 rounded-xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <Tv className="w-6 h-6 text-slate-400" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold leading-tight">{item.title}</h3>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.first_air_date && <span>{item.first_air_date.slice(0, 4)}</span>}
                        {item.vote_average > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-amber-500">
                            <Star className="w-3 h-3 fill-amber-500" />
                            {item.vote_average}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAdd(item.tmdb_id)}
                      disabled={addingId === item.tmdb_id}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shrink-0 transition disabled:opacity-60"
                    >
                      {addingId === item.tmdb_id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                      Adicionar
                    </button>
                  </div>
                  {item.overview && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2">
                      {item.overview}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
