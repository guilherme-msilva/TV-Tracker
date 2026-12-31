import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  Calendar,
  Check,
  CheckCheck,
  CheckSquare,
  FileSpreadsheet,
  Loader2,
  LogOut,
  Moon,
  Play,
  Plus,
  Search,
  Settings,
  Sun,
  Tv,
  X,
} from 'lucide-react';
import AuthScreen from './components/AuthScreen';
import ImportModal from './components/ImportModal';
import SearchModal from './components/SearchModal';
import SettingsModal from './components/SettingsModal';
import ShowCard from './components/ShowCard';
import ShowDetailModal from './components/ShowDetailModal';
import UpcomingView from './components/UpcomingView';
import { apiFetch } from './lib/api';
import { WATCH_STATUSES } from './lib/constants';

export default function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [allowRegistration, setAllowRegistration] = useState(true);

  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved ? saved === 'dark' : true;
  });
  const [titleLang, setTitleLang] = useState(() => localStorage.getItem('titleLang') || 'pt');

  useEffect(() => {
    localStorage.setItem('titleLang', titleLang);
  }, [titleLang]);

  const [shows, setShows] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [stats, setStats] = useState({ total: 0, watching: 0, completed: 0, watched_episodes: 0 });
  const [loadingShows, setLoadingShows] = useState(false);
  const [filterStatus, setFilterStatus] = useState('Todas');
  const [filterShowStatus, setFilterShowStatus] = useState('Todos');
  const [sortBy, setSortBy] = useState('recent');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedShowId, setSelectedShowId] = useState(null);
  const [activeView, setActiveView] = useState('library'); // library | watchlist | upcoming
  const [showSearch, setShowSearch] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone });
    window.clearTimeout(window.__tvTrackerToast);
    window.__tvTrackerToast = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkStatus, setBulkStatus] = useState('Finalizada');
  const [bulkBusy, setBulkBusy] = useState(false);

  const toggleSelectShow = (show) => {
    setSelectedIds((prev) =>
      prev.includes(show.id) ? prev.filter((id) => id !== show.id) : [...prev, show.id]
    );
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds([]);
  };

  const handleBulkStatus = async () => {
    if (!selectedIds.length) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          apiFetch(`/shows/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ watch_status: bulkStatus }),
          })
        )
      );
      await loadLibrary();
      exitSelectMode();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkMarkAllWatched = async () => {
    if (!selectedIds.length) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          apiFetch(`/shows/${id}/mark-all`, {
            method: 'POST',
            body: JSON.stringify({ watched: true }),
          })
        )
      );
      await loadLibrary();
      exitSelectMode();
    } finally {
      setBulkBusy(false);
    }
  };

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [dark]);

  useEffect(() => {
    apiFetch('/auth/me')
      .then((data) => {
        setUser(data.user || null);
        setAllowRegistration(!!data.allow_registration);
      })
      .catch(() => {})
      .finally(() => setAuthLoading(false));
  }, []);

  const loadLibrary = useCallback(async () => {
    if (!user) return;
    setLoadingShows(true);
    try {
      const params = new URLSearchParams();
      if (activeView === 'watchlist') {
        params.set('watch_status', 'Ainda Não Assisti');
      } else if (filterStatus !== 'Todas') {
        params.set('watch_status', filterStatus);
      }
      if (filterShowStatus !== 'Todos') params.set('show_status', filterShowStatus);
      if (sortBy) params.set('sort', sortBy);
      params.set('title_lang', titleLang);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());

      const [showsRes, statsRes, upcomingRes] = await Promise.all([
        apiFetch(`/shows?${params.toString()}`),
        apiFetch('/stats'),
        apiFetch('/episodes/upcoming'),
      ]);
      const allShows = showsRes.shows || [];
      setShows(
        activeView === 'library' && filterStatus === 'Todas'
          ? allShows.filter((s) => s.watch_status !== 'Ainda Não Assisti')
          : allShows
      );
      setStats(statsRes);
      setUpcoming(upcomingRes.episodes || []);
    } catch {
      // handled silently on quick filter changes
    } finally {
      setLoadingShows(false);
    }
  }, [user, activeView, filterStatus, filterShowStatus, sortBy, titleLang, searchQuery]);

  const handleStartShow = async (showId) => {
    try {
      await apiFetch(`/shows/${showId}`, {
        method: 'PUT',
        body: JSON.stringify({ watch_status: 'Assistindo' }),
      });
      loadLibrary();
    } catch {
      // ignore
    }
  };

  const handleQuickMarkEpisode = async (epId) => {
    try {
      const res = await apiFetch(`/episodes/${epId}/toggle`, { method: 'POST' });
      showToast(res?.watched ? 'Episódio marcado como assistido!' : 'Episódio desmarcado.');
      loadLibrary();
    } catch {
      showToast('Erro ao atualizar episódio.', 'error');
    }
  };

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const handleLogout = async () => {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
    setShows([]);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-violet-500" />
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        allowRegistration={allowRegistration}
        onAuthenticated={(u) => setUser(u)}
      />
    );
  }

  const tabs = ['Todas', ...WATCH_STATUSES.filter((s) => s !== 'Ainda Não Assisti')];

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 dark:bg-[#0b0b12] text-slate-900 dark:text-slate-100 pb-20 sm:pb-8">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 safe-top border-b border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-[#0b0b12]/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/icons/icon-192.png" alt="TV Tracker" className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl shadow-md shrink-0" />
            <span className="text-base sm:text-lg font-bold tracking-tight bg-gradient-to-r from-violet-500 to-cyan-400 bg-clip-text text-transparent truncate">
              TV Tracker
            </span>
            <nav className="hidden sm:flex items-center gap-1 ml-4 bg-slate-100 dark:bg-white/5 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveView('library')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  activeView === 'library'
                    ? 'bg-white dark:bg-[#1b1b2e] shadow text-violet-600 dark:text-violet-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Séries
              </button>
              <button
                type="button"
                onClick={() => setActiveView('watchlist')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  activeView === 'watchlist'
                    ? 'bg-white dark:bg-[#1b1b2e] shadow text-amber-600 dark:text-amber-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                Quero Assistir
              </button>
              <button
                type="button"
                onClick={() => setActiveView('upcoming')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  activeView === 'upcoming'
                    ? 'bg-white dark:bg-[#1b1b2e] shadow text-cyan-600 dark:text-cyan-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                Próximos
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSearch(true)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 hover:from-violet-500 hover:to-cyan-400 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-violet-500/20 active:scale-95 transition"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Adicionar</span>
            </button>
            <button
              type="button"
              onClick={() => setShowImport(true)}
              title="Importar planilha"
              className="p-2 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            </button>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              title="Alternar tema"
              className="p-2 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              title="Configurações"
              className="p-2 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Sair"
              className="p-2 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-rose-500/10 hover:text-rose-500 active:scale-95 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6">
        {activeView === 'upcoming' ? (
          <UpcomingView
            episodes={upcoming}
            titleLang={titleLang}
            onSelectShow={(id) => setSelectedShowId(id)}
            onMarkWatched={handleQuickMarkEpisode}
          />
        ) : activeView === 'watchlist' ? (
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Quero Assistir</h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Séries salvas para começar depois. Ao iniciar, elas vão para a página Séries.
                </p>
              </div>
              <div className="relative sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar em Quero Assistir..."
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
            </div>

            {loadingShows ? (
              <div className="py-20 flex justify-center">
                <Loader2 className="w-7 h-7 animate-spin text-violet-500" />
              </div>
            ) : shows.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 dark:border-white/15 py-16 px-4 text-center">
                <Bookmark className="w-10 h-10 mx-auto text-slate-400 mb-3" />
                <p className="text-sm font-medium">Nenhuma série na lista Quero Assistir.</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Adicione novas séries ou mova séries existentes usando o status &ldquo;Ainda Não Assisti&rdquo;.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                {shows.map((s) => (
                  <div key={s.id} className="flex flex-col gap-2">
                    <ShowCard
                      show={s}
                      titleLang={titleLang}
                      onClick={(item) => setSelectedShowId(item.id)}
                    />
                    <button
                      type="button"
                      onClick={() => handleStartShow(s.id)}
                      className="inline-flex items-center justify-center gap-1.5 w-full py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Iniciar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
        <>
        {/* Stats bar */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total de Séries', value: stats.total, color: 'from-violet-500/15 to-cyan-500/10' },
            { label: 'Assistindo', value: stats.watching, color: 'from-violet-500/20 to-violet-500/5' },
            { label: 'Finalizadas', value: stats.completed, color: 'from-emerald-500/20 to-emerald-500/5' },
            { label: 'Episódios Vistos', value: stats.watched_episodes, color: 'from-cyan-500/20 to-cyan-500/5' },
          ].map((item) => (
            <div
              key={item.label}
              className={`rounded-2xl border border-slate-200/80 dark:border-white/10 bg-gradient-to-br ${item.color} p-4`}
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
              <p className="text-2xl font-bold mt-1">{item.value}</p>
            </div>
          ))}
        </section>

        {/* Continue Watching highlight */}
        {!searchQuery.trim() && filterStatus === 'Todas' && (() => {
          const recentWatching = shows
            .filter((s) => s.watch_status === 'Assistindo')
            .slice(0, 6);
          if (!recentWatching.length) return null;
          return (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base sm:text-lg font-bold tracking-tight">
                  Continuar Assistindo
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Últimas atualizadas primeiro
                </span>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
                {recentWatching.map((s) => (
                  <div key={`recent-${s.id}`} className="w-36 sm:w-40 shrink-0">
                    <ShowCard
                      show={s}
                      titleLang={titleLang}
                      onClick={(item) => setSelectedShowId(item.id)}
                    />
                  </div>
                ))}
              </div>
            </section>
          );
        })()}

        {/* Search & Filter pills */}
        <section className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {tabs.map((tab) => {
              const active = filterStatus === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterStatus(tab)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition ${
                    active
                      ? 'bg-violet-600 text-white border-violet-600 shadow-md shadow-violet-500/20'
                      : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                selectMode
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              {selectMode ? 'Cancelar' : 'Selecionar'}
            </button>
            <div className="relative sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar na minha lista..."
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
          </div>
        </section>

        {/* Subfilters (show status) & Sort */}
        <section className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {['Todos', 'Em Exibição', 'Finalizada', 'Cancelada', 'Em Produção'].map((st) => {
              const active = filterShowStatus === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterShowStatus(st)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium border transition ${
                    active
                      ? 'bg-cyan-600 text-white border-cyan-600'
                      : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141422] px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-violet-500"
          >
            <option value="recent">Ordenar: Últimas assistidas</option>
            <option value="title_asc">Ordenar: Nome (A–Z)</option>
            <option value="title_desc">Ordenar: Nome (Z–A)</option>
            <option value="air_date_desc">Ordenar: Lançamento (mais recente)</option>
            <option value="air_date_asc">Ordenar: Lançamento (mais antigo)</option>
          </select>
        </section>

        {/* Bulk action bar */}
        {selectMode && (
          <section className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl border border-violet-500/40 bg-white/95 dark:bg-[#17172a]/95 backdrop-blur-xl shadow-lg">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span>{selectedIds.length} selecionada(s)</span>
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(
                    selectedIds.length === shows.length ? [] : shows.map((s) => s.id)
                  )
                }
                className="text-xs text-violet-600 dark:text-violet-400 hover:underline font-medium"
              >
                {selectedIds.length === shows.length ? 'Desmarcar todas' : 'Selecionar todas'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#19192b] px-3 py-1.5 text-xs outline-none"
              >
                {WATCH_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleBulkStatus}
                disabled={bulkBusy || !selectedIds.length}
                className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition disabled:opacity-50"
              >
                Alterar status
              </button>
              <button
                type="button"
                onClick={handleBulkMarkAllWatched}
                disabled={bulkBusy || !selectedIds.length}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Marcar episódios vistos
              </button>
              <button
                type="button"
                onClick={exitSelectMode}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* Library Grid */}
        {loadingShows ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="w-7 h-7 animate-spin text-violet-500" />
          </div>
        ) : shows.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 dark:border-white/15 py-16 px-4 text-center">
            <Tv className="w-12 h-12 mx-auto text-slate-400 mb-3" />
            <h3 className="text-base font-semibold">Nenhuma série por aqui</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-5">
              Adicione séries pelo TMDB ou importe sua planilha <strong>TV Shows.xlsx</strong>.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowSearch(true)}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition"
              >
                Adicionar série
              </button>
              <button
                type="button"
                onClick={() => setShowImport(true)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-sm font-medium transition"
              >
                Importar XLSX
              </button>
            </div>
          </div>
        ) : (
          <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {shows.map((s) => (
              <ShowCard
                key={s.id}
                show={s}
                titleLang={titleLang}
                selectable={selectMode}
                selected={selectedIds.includes(s.id)}
                onClick={(item) =>
                  selectMode ? toggleSelectShow(item) : setSelectedShowId(item.id)
                }
              />
            ))}
          </section>
        )}
        </>
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 safe-bottom border-t border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-[#0f0f1a]/95 backdrop-blur-xl">
        <div className="grid grid-cols-3 h-14">
          {[
            { id: 'library', label: 'Séries', Icon: Tv, activeClass: 'text-violet-600 dark:text-violet-400' },
            { id: 'watchlist', label: 'Quero Assistir', Icon: Bookmark, activeClass: 'text-amber-600 dark:text-amber-400' },
            { id: 'upcoming', label: 'Próximos', Icon: Calendar, activeClass: 'text-cyan-600 dark:text-cyan-400' },
          ].map(({ id, label, Icon, activeClass }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveView(id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold active:scale-95 transition ${
                  active ? activeClass : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast feedback */}
      {toast && (
        <div
          className={`fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full text-xs font-semibold shadow-xl border backdrop-blur-md transition ${
            toast.tone === 'error'
              ? 'bg-rose-600/95 text-white border-rose-400/40'
              : 'bg-emerald-600/95 text-white border-emerald-400/40'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Modals */}
      {selectedShowId && (
        <ShowDetailModal
          showId={selectedShowId}
          titleLang={titleLang}
          onClose={() => setSelectedShowId(null)}
          onUpdated={loadLibrary}
          onToast={showToast}
        />
      )}
      {showSearch && (
        <SearchModal onClose={() => setShowSearch(false)} onAdded={loadLibrary} />
      )}
      {showImport && (
        <ImportModal onClose={() => setShowImport(false)} onImported={loadLibrary} />
      )}
      {showSettings && (
        <SettingsModal
          user={user}
          titleLang={titleLang}
          onChangeTitleLang={setTitleLang}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
