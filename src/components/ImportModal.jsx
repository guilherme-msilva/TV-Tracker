import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { CheckCircle2, FileSpreadsheet, Loader2, Search, Upload, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ENDING_RATINGS, WATCH_STATUSES, tmdbPoster } from '../lib/constants';

const normalizeWatch = (val) => {
  const s = String(val || '').trim();
  return WATCH_STATUSES.includes(s) ? s : 'Ainda Não Assisti';
};

const normalizeEnding = (val) => {
  const s = String(val || '').trim();
  return ENDING_RATINGS.includes(s) ? s : null;
};

export default function ImportModal({ onClose, onImported }) {
  const [rows, setRows] = useState([]);
  const [activeTab, setActiveTab] = useState('pending'); // pending | skipped | imported
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      const parsed = json
        .map((r, idx) => ({
          idx,
          title: String(r['TV Show'] || r['Serie'] || r['Série'] || '').trim(),
          watch_status: normalizeWatch(r['Situação'] || r['Situacao']),
          ending_rating: normalizeEnding(r['Final']),
          selectedTmdbId: null,
          candidates: [],
          status: 'pending', // pending | matched | imported | error | skipped
          errorMsg: '',
        }))
        .filter((r) => r.title !== '');

      if (!parsed.length) {
        setError('Nenhuma série encontrada. Verifique se a planilha tem a coluna "TV Show".');
      }
      setRows(parsed);
    } catch (err) {
      setError('Erro ao ler planilha: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const searchAll = async () => {
    setLoading(true);
    setError('');
    const updated = [...rows];
    for (let i = 0; i < updated.length; i++) {
      if (updated[i].status === 'imported' || updated[i].status === 'skipped') continue;
      setProgress(`Buscando ${i + 1}/${updated.length}: ${updated[i].title}`);
      try {
        const res = await apiFetch(`/tmdb/search?q=${encodeURIComponent(updated[i].title)}`);
        const candidates = (res.results || []).slice(0, 4);
        updated[i] = {
          ...updated[i],
          candidates,
          selectedTmdbId: candidates[0]?.tmdb_id || null,
          status: candidates.length ? 'matched' : 'error',
          errorMsg: candidates.length ? '' : 'Não encontrado no TMDB',
        };
      } catch (err) {
        updated[i] = { ...updated[i], status: 'error', errorMsg: err.message };
      }
      setRows([...updated]);
    }
    setProgress('');
    setLoading(false);
  };

  const searchSingle = async (idx, query) => {
    try {
      const res = await apiFetch(`/tmdb/search?q=${encodeURIComponent(query)}`);
      const candidates = (res.results || []).slice(0, 5);
      setRows((prev) =>
        prev.map((r, i) =>
          i === idx
            ? {
                ...r,
                candidates,
                selectedTmdbId: candidates[0]?.tmdb_id || null,
                status: candidates.length ? 'matched' : 'error',
                errorMsg: candidates.length ? '' : 'Não encontrado',
              }
            : r
        )
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const handleImportConfirmed = async () => {
    const toImport = rows.filter((r) => r.selectedTmdbId && r.status !== 'imported' && r.status !== 'skipped');
    if (!toImport.length) {
      setError('Nenhuma série selecionada para importar.');
      return;
    }
    setImporting(true);
    setError('');
    let done = 0;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r.selectedTmdbId || r.status === 'imported' || r.status === 'skipped') continue;
      done++;
      setProgress(`Importando ${done}/${toImport.length}: ${r.title}`);
      try {
        const res = await apiFetch('/shows', {
          method: 'POST',
          body: JSON.stringify({
            tmdb_id: r.selectedTmdbId,
            watch_status: r.watch_status,
            ending_rating: r.ending_rating,
            skip_existing: true,
          }),
        });
        setRows((prev) =>
          prev.map((item, idx) =>
            idx === i
              ? { ...item, status: res?.skipped ? 'skipped' : 'imported', errorMsg: res?.skipped ? 'Já está na sua lista (ignorada)' : '' }
              : item
          )
        );
      } catch (err) {
        setRows((prev) =>
          prev.map((item, idx) => (idx === i ? { ...item, status: 'error', errorMsg: err.message } : item))
        );
      }
    }
    setProgress('');
    setImporting(false);
    onImported?.();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#12121f] shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
            <h2 className="text-lg font-bold">Importar Planilha (.xlsx)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 cursor-pointer text-sm font-medium transition">
            <Upload className="w-4 h-4" />
            Escolher TV Shows.xlsx
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} className="hidden" />
          </label>

          {rows.length > 0 && (
            <>
              <button
                type="button"
                onClick={searchAll}
                disabled={loading || importing}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition disabled:opacity-60"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                Buscar correspondências no TMDB
              </button>
              <button
                type="button"
                onClick={handleImportConfirmed}
                disabled={loading || importing}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition disabled:opacity-60"
              >
                {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Importar selecionadas
              </button>
            </>
          )}

          {progress && <span className="text-xs text-slate-500 dark:text-slate-400">{progress}</span>}
        </div>

        {error && (
          <div className="mx-4 mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-500">
            {error}
          </div>
        )}

        <div className="p-4 overflow-y-auto flex-1 space-y-2.5">
          {rows.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-500 dark:text-slate-400">
              Selecione o arquivo <strong>TV Shows.xlsx</strong> para revisar as correspondências no TMDB e importar com seus status e avaliações do final.
            </div>
          ) : (() => {
            const pendingRows = rows.map((r, i) => ({ ...r, _i: i })).filter((r) => r.status !== 'skipped' && r.status !== 'imported');
            const skippedRows = rows.map((r, i) => ({ ...r, _i: i })).filter((r) => r.status === 'skipped');
            const importedRows = rows.map((r, i) => ({ ...r, _i: i })).filter((r) => r.status === 'imported');
            const visibleRows = activeTab === 'skipped' ? skippedRows : activeTab === 'imported' ? importedRows : pendingRows;

            return (
              <>
                <div className="flex gap-2 pb-2 border-b border-slate-200 dark:border-white/10">
                  {[
                    { id: 'pending', label: `Pendentes / Novas (${pendingRows.length})` },
                    { id: 'skipped', label: `Ignoradas / Já cadastradas (${skippedRows.length})` },
                    { id: 'imported', label: `Importadas (${importedRows.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition border ${
                        activeTab === tab.id
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {visibleRows.length === 0 ? (
                  <p className="text-center py-8 text-sm text-slate-500 dark:text-slate-400">
                    Nenhuma série nesta aba.
                  </p>
                ) : (
                  visibleRows.map((r) => {
                    const idx = r._i;
                    return (
              <div
                key={r.idx}
                className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center gap-3 ${
                  r.status === 'imported'
                    ? 'border-emerald-500/30 bg-emerald-500/10'
                    : r.status === 'skipped'
                    ? 'opacity-75 border-slate-200 dark:border-white/5 bg-slate-50/40 dark:bg-white/[0.01]'
                    : 'border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.02]'
                }`}
              >
                <div className="sm:w-56 shrink-0">
                  <p className="text-sm font-semibold">{r.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {r.watch_status}
                    {r.ending_rating ? ` • Final: ${r.ending_rating}` : ''}
                  </p>
                  {r.errorMsg && <p className="text-[11px] text-rose-500 mt-0.5">{r.errorMsg}</p>}
                </div>

                <div className="flex-1 flex flex-wrap items-center gap-2">
                  {r.status === 'imported' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" /> Importada
                    </span>
                  ) : (
                    <>
                      {r.candidates.length > 0 && (
                        <select
                          value={r.selectedTmdbId || ''}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, selectedTmdbId: Number(e.target.value) || null } : item
                              )
                            )
                          }
                          className="flex-1 min-w-[200px] rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#19192b] px-3 py-1.5 text-xs outline-none"
                        >
                          <option value="">— Não importar —</option>
                          {r.candidates.map((c) => (
                            <option key={c.tmdb_id} value={c.tmdb_id}>
                              {c.title} {c.first_air_date ? `(${c.first_air_date.slice(0, 4)})` : ''}
                            </option>
                          ))}
                        </select>
                      )}
                      {r.selectedTmdbId && (
                        (() => {
                          const chosen = r.candidates.find((c) => c.tmdb_id === r.selectedTmdbId);
                          const poster = tmdbPoster(chosen?.poster_path, 'w92');
                          return poster ? (
                            <img src={poster} alt="" className="w-7 h-10 rounded object-cover" />
                          ) : null;
                        })()
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const q = window.prompt('Corrigir busca no TMDB:', r.title);
                          if (q) searchSingle(idx, q);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs hover:bg-slate-100 dark:hover:bg-white/10"
                      >
                        Refinar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, status: item.status === 'skipped' ? 'matched' : 'skipped' } : item
                            )
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white"
                      >
                        {r.status === 'skipped' ? 'Restaurar' : 'Ignorar'}
                      </button>
                    </>
                  )}
                </div>
              </div>
                    );
                  })
                )}
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
