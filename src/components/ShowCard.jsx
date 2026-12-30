import React from 'react';
import { Check, Star, Tv } from 'lucide-react';
import {
  ENDING_RATING_STYLES,
  SHOW_STATUS_STYLES,
  WATCH_STATUS_STYLES,
  displayPoster,
  displayTitle,
} from '../lib/constants';

export default function ShowCard({ show, titleLang = 'pt', selectable = false, selected = false, onClick }) {
  const poster = displayPoster(show, titleLang, 'w342');
  const title = displayTitle(show, titleLang);
  const totalEp = Number(show.synced_episodes || show.total_episodes || 0);
  const watchedEp = Number(show.watched_episodes || 0);
  const pct = totalEp > 0 ? Math.min(100, Math.round((watchedEp / totalEp) * 100)) : 0;

  return (
    <button
      type="button"
      onClick={() => onClick(show)}
      className={`group relative flex flex-col text-left rounded-2xl overflow-hidden border bg-white dark:bg-[#141422] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-violet-500/10 focus:outline-none focus:ring-2 focus:ring-violet-500 ${
        selected
          ? 'border-violet-500 ring-2 ring-violet-500/60'
          : 'border-slate-200/80 dark:border-white/10 hover:border-violet-500/50'
      }`}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-200 dark:bg-slate-900">
        {selectable && (
          <div
            className={`absolute top-2.5 right-2.5 z-20 w-6 h-6 rounded-full border-2 flex items-center justify-center transition ${
              selected
                ? 'bg-violet-600 border-violet-600 text-white'
                : 'bg-black/50 border-white/80'
            }`}
          >
            {selected && <Check className="w-3.5 h-3.5" />}
          </div>
        )}
        {poster ? (
          <img
            src={poster}
            alt={show.title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400">
            <Tv className="w-10 h-10" />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />

        {/* Show status badge (top left) */}
        <span
          className={`absolute top-2.5 left-2.5 text-[10px] font-semibold px-2 py-0.5 rounded-full border backdrop-blur-md ${
            SHOW_STATUS_STYLES[show.show_status] || SHOW_STATUS_STYLES['Em Exibição']
          }`}
        >
          {show.show_status}
        </span>

        {/* TMDB Score (top right) */}
        {show.vote_average > 0 && (
          <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-black/60 text-amber-300 backdrop-blur-md">
            <Star className="w-2.5 h-2.5 fill-amber-300" />
            {Number(show.vote_average).toFixed(1)}
          </span>
        )}

        {/* Bottom overlay title + progress */}
        <div className="absolute bottom-0 inset-x-0 p-3">
          <h3 className="text-sm font-semibold text-white line-clamp-2 leading-tight">
            {title}
          </h3>
          {totalEp > 0 && (
            <div className="mt-2">
              <div className="flex items-center justify-between text-[10px] text-slate-200/90 mb-1">
                <span>
                  {watchedEp}/{totalEp} ep.
                </span>
                <span>{pct}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer badges */}
      <div className="p-2.5 flex flex-wrap gap-1.5">
        <span
          className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
            WATCH_STATUS_STYLES[show.watch_status] || WATCH_STATUS_STYLES['Ainda Não Assisti']
          }`}
        >
          {show.watch_status}
        </span>
        {show.ending_rating && (
          <span
            className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
              ENDING_RATING_STYLES[show.ending_rating] || ''
            }`}
          >
            Final: {show.ending_rating}
          </span>
        )}
      </div>
    </button>
  );
}
