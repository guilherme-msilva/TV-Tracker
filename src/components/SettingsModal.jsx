import React, { useEffect, useState } from 'react';
import { Copy, Eye, EyeOff, Fingerprint, KeyRound, Loader2, Shield, Trash2, Users, X } from 'lucide-react';
import { apiFetch, isWebAuthnSupported, registerPasskey } from '../lib/api';

export default function SettingsModal({ user, titleLang, onChangeTitleLang, onClose }) {
  const [credentials, setCredentials] = useState([]);
  const [deviceName, setDeviceName] = useState('iPhone / Face ID');
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [markingCompleted, setMarkingCompleted] = useState(false);
  const [apiTokenPreview, setApiTokenPreview] = useState('');
  const [generatedToken, setGeneratedToken] = useState('');
  const [showToken, setShowToken] = useState(false);

  const [allowReg, setAllowReg] = useState(true);
  const [tmdbKey, setTmdbKey] = useState('');
  const [tmdbConfigured, setTmdbConfigured] = useState(false);
  const [tmdbPreview, setTmdbPreview] = useState('');
  const [users, setUsers] = useState([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';

  const loadData = async () => {
    try {
      const credRes = await apiFetch('/webauthn/list');
      setCredentials(credRes.credentials || []);
      const tokRes = await apiFetch('/auth/api-token');
      setApiTokenPreview(tokRes.preview || '');
      setGeneratedToken(tokRes.token || '');
      if (isAdmin) {
        const s = await apiFetch('/admin/settings');
        setAllowReg(!!s.allow_registration);
        setTmdbConfigured(!!s.tmdb_api_key_configured);
        setTmdbPreview(s.tmdb_api_key_preview || '');
        const u = await apiFetch('/admin/users');
        setUsers(u.users || []);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddPasskey = async () => {
    setPasskeyBusy(true);
    setError('');
    setMsg('');
    try {
      await registerPasskey(deviceName || 'Passkey');
      setMsg('Passkey / Face ID cadastrada com sucesso!');
      loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setPasskeyBusy(false);
    }
  };

  const handleDeletePasskey = async (id) => {
    try {
      await apiFetch(`/webauthn/credentials/${id}`, { method: 'DELETE' });
      setCredentials((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleGenerateToken = async () => {
    setError('');
    setMsg('');
    try {
      const res = await apiFetch('/auth/api-token', { method: 'POST' });
      setGeneratedToken(res.token || '');
      setShowToken(true);
      setApiTokenPreview(res.token ? `${res.token.slice(0, 6)}••••${res.token.slice(-4)}` : '');
      setMsg('Novo token gerado! Copie e cole na extensão do Chrome.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMarkCompletedShows = async () => {
    setMarkingCompleted(true);
    setError('');
    setMsg('');
    try {
      const res = await apiFetch('/shows/mark-completed', { method: 'POST' });
      setMsg(`${res.marked || 0} episódios de séries finalizadas foram marcados como assistidos!`);
    } catch (err) {
      setError(err.message);
    } finally {
      setMarkingCompleted(false);
    }
  };

  const handleSaveAdmin = async () => {
    setError('');
    setMsg('');
    try {
      await apiFetch('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          allow_registration: allowReg,
          ...(tmdbKey.trim() ? { tmdb_api_key: tmdbKey.trim() } : {}),
        }),
      });
      setTmdbKey('');
      setMsg('Configurações salvas!');
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleUserActive = async (target) => {
    try {
      await apiFetch(`/admin/users/${target.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !Number(target.is_active) }),
      });
      loadData();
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
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#12121f] shadow-2xl">
        <div className="p-5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
          <h2 className="text-lg font-bold">Configurações</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {msg && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-600 dark:text-emerald-300">
              {msg}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-500">
              {error}
            </div>
          )}

          {/* Display preferences */}
          <section className="space-y-2.5">
            <h3 className="font-semibold">Preferências de exibição</h3>
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02]">
              <div>
                <p className="text-sm font-medium">Idioma dos títulos das séries</p>
                <p className="text-xs text-slate-500">
                  Escolha entre o nome em português ou o título original.
                </p>
              </div>
              <div className="flex rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden shrink-0">
                {[
                  { id: 'pt', label: 'Português' },
                  { id: 'en', label: 'Inglês' },
                  { id: 'original', label: 'Original' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeTitleLang(opt.id)}
                    className={`px-3 py-1.5 text-xs font-semibold transition ${
                      titleLang === opt.id
                        ? 'bg-violet-600 text-white'
                        : 'bg-white dark:bg-[#19192b] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02]">
              <div>
                <p className="text-sm font-medium">Séries finalizadas</p>
                <p className="text-xs text-slate-500">
                  Marca todos os episódios como assistidos nas séries com status &ldquo;Finalizada&rdquo;.
                </p>
              </div>
              <button
                type="button"
                onClick={handleMarkCompletedShows}
                disabled={markingCompleted}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0 transition disabled:opacity-60"
              >
                {markingCompleted ? 'Marcando...' : 'Marcar todos'}
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02]">
              <div>
                <p className="text-sm font-medium">Token de API (Extensão Chrome)</p>
                <p className="text-xs text-slate-500">
                  {apiTokenPreview ? `Atual: ${apiTokenPreview}` : 'Nenhum token gerado ainda.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {generatedToken && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowToken((v) => !v)}
                      title={showToken ? 'Ocultar token' : 'Visualizar token'}
                      className="p-2 rounded-xl border border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 transition"
                    >
                      {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(generatedToken);
                        setMsg('Token copiado!');
                      }}
                      title="Copiar token"
                      className="p-2 rounded-xl border border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 transition"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleGenerateToken}
                  className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shrink-0 transition"
                >
                  {apiTokenPreview ? 'Gerar novo' : 'Gerar token'}
                </button>
              </div>
            </div>
            {generatedToken && showToken && (
              <div className="p-3 rounded-xl border border-violet-500/30 bg-violet-500/10 text-xs break-all font-mono select-all">
                {generatedToken}
              </div>
            )}
          </section>

          <hr className="border-slate-200 dark:border-white/10" />

          {/* Face ID / Passkey */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Fingerprint className="w-5 h-5 text-cyan-500" />
              <h3 className="font-semibold">Face ID / Passkey</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cadastre o Face ID do seu iPhone para entrar sem senha (requer HTTPS com domínio válido).
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                placeholder="Nome do dispositivo"
                className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-3 py-2 text-sm outline-none"
              />
              <button
                type="button"
                onClick={handleAddPasskey}
                disabled={passkeyBusy || !isWebAuthnSupported()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold transition disabled:opacity-60"
              >
                {passkeyBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Fingerprint className="w-4 h-4" />}
                Adicionar Passkey
              </button>
            </div>
            {credentials.length > 0 && (
              <div className="space-y-2">
                {credentials.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] text-sm"
                  >
                    <div>
                      <p className="font-medium">{c.device_name}</p>
                      <p className="text-[11px] text-slate-500">Criada em {c.created_at}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePasskey(c.id)}
                      className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Admin section */}
          {isAdmin && (
            <>
              <hr className="border-slate-200 dark:border-white/10" />
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-violet-500" />
                  <h3 className="font-semibold">Administração</h3>
                </div>

                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] cursor-pointer">
                  <div>
                    <p className="text-sm font-medium">Permitir novos cadastros</p>
                    <p className="text-xs text-slate-500">
                      Desative para bloquear a criação de novas contas no app.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={allowReg}
                    onChange={(e) => setAllowReg(e.target.checked)}
                    className="w-5 h-5 accent-violet-600"
                  />
                </label>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <KeyRound className="w-3.5 h-3.5" />
                    Chave da API do TMDB {tmdbConfigured ? `(atual: ${tmdbPreview})` : '(não configurada)'}
                  </label>
                  <input
                    type="text"
                    value={tmdbKey}
                    onChange={(e) => setTmdbKey(e.target.value)}
                    placeholder="Cole sua API Key (v3) do themoviedb.org"
                    className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-3 py-2 text-sm outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSaveAdmin}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition"
                >
                  Salvar configurações
                </button>
              </section>

              <section className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-violet-500" />
                  <h3 className="font-semibold">Usuários ({users.length})</h3>
                </div>
                <div className="space-y-2">
                  {users.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] text-sm"
                    >
                      <div>
                        <p className="font-medium">
                          {u.name}{' '}
                          <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-500 ml-1">
                            {u.role}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {u.email} • {u.shows_count} séries
                        </p>
                      </div>
                      {u.id !== user.id && (
                        <button
                          type="button"
                          onClick={() => toggleUserActive(u)}
                          className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                            Number(u.is_active)
                              ? 'border-rose-500/30 text-rose-500 hover:bg-rose-500/10'
                              : 'border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/10'
                          }`}
                        >
                          {Number(u.is_active) ? 'Desativar' : 'Ativar'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
