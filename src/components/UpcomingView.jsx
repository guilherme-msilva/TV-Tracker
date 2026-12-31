import React, { useMemo, useState } from 'react';
import { Calendar, Check, Clock, Tv } from 'lucide-react';
import { displayPoster, displayTitle } from '../lib/constants';

function formatPtDateWithWeekday(isoDate) {
  if (!isoDate) return 'Data não informada';
  const [y, m, d] = String(isoDate).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dateObj = new Date(y, m - 1, d);
  const weekday = dateObj.toLocaleDateString('pt-BR', { weekday: 'long' });
  const capitalized = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  const dd = String(d).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  return `${capitalized}, ${dd}/${mm}/${y}`;
}

export default function UpcomingView({ episodes, titleLang, onSelectShow, onMarkWatched }) {
  const [tab, setTab] = useState('aired'); // aired | future

  const todayIso = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const { aired, future } = useMemo(() => {
    const airedList = [];
    const futureList = [];
    for (const ep of episodes) {
      if (!ep.air_date || ep.air_date > todayIso) {
        futureList.push(ep);
      } else {
        airedList.push(ep);
      }
    }
    return { aired: airedList, future: futureList };
  }, [episodes, todayIso]);

  const list = tab === 'future' ? future : aired;

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Próximos Episódios</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Próximo episódio pendente de cada série em &ldquo;Assistindo&rdquo;
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('aired')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition ${
              tab === 'aired'
                ? 'bg-violet-600 text-white border-violet-600 shadow-md shadow-violet-500/20'
                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <Tv className="w-3.5 h-3.5" />
            Já exibidos ({aired.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('future')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition ${
              tab === 'future'
                ? 'bg-cyan-600 text-white border-cyan-600 shadow-md shadow-cyan-500/20'
                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Futuros ({future.length})
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-white/15 py-16 px-4 text-center">
          <Calendar className="w-10 h-10 mx-auto text-slate-400 mb-3" />
          <p className="text-sm font-medium">
            {tab === 'future'
              ? 'Nenhum episódio futuro agendado nas séries que você está assistindo.'
              : 'Tudo em dia! Nenhum episódio já exibido pendente.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {list.map((ep) => {
            const poster = displayPoster(ep, titleLang, 'w154');
            return (
              <div
                key={`up-page-${ep.episode_id}`}
                className="flex items-center gap-3.5 p-3 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#141422] hover:border-violet-500/40 transition"
              >
                <button
                  type="button"
                  onClick={() => onSelectShow(ep.show_id)}
                  className="flex items-center gap-3.5 flex-1 min-w-0 text-left"
                >
                  {poster ? (
                    <img
                      src={poster}
                      alt=""
                      className="w-12 h-16 rounded-xl object-cover shrink-0 shadow"
                    />
                  ) : (
                    <div className="w-12 h-16 rounded-xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center shrink-0">
                      <Tv className="w-5 h-5 text-slate-400" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{displayTitle(ep, titleLang)}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      T{String(ep.season_number).padStart(2, '0')}E
                      {String(ep.episode_number).padStart(2, '0')}
                      {ep.episode_name ? ` • ${ep.episode_name}` : ''}
                    </p>
                    <p className="text-xs text-cyan-600 dark:text-cyan-400 font-medium mt-1">
                      {formatPtDateWithWeekday(ep.air_date)}
                    </p>
                  </div>
                </button>
                {tab === 'aired' ? (
                  <button
                    type="button"
                    onClick={() => onMarkWatched(ep.episode_id)}
                    title="Marcar episódio como assistido"
                    className="p-2.5 rounded-full border border-slate-200 dark:border-white/15 hover:bg-emerald-500 hover:border-emerald-500 hover:text-white active:scale-90 transition shrink-0"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30 shrink-0">
                    <Clock className="w-3 h-3" />
                    Em breve
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
