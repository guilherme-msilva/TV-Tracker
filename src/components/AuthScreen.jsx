import React, { useState } from 'react';
import { Fingerprint, Loader2, LogIn, UserPlus } from 'lucide-react';
import { apiFetch, isWebAuthnSupported, loginWithPasskey } from '../lib/api';

export default function AuthScreen({ allowRegistration, onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload = mode === 'login' ? { email, password, remember } : { name, email, password };
      const data = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePasskey = async () => {
    setError('');
    setPasskeyLoading(true);
    try {
      const data = await loginWithPasskey(email);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setPasskeyLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-100 via-white to-violet-50 dark:from-[#0b0b12] dark:via-[#11111d] dark:to-[#16102b]">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#141422]/85 backdrop-blur-xl shadow-2xl p-7 sm:p-8">
        <div className="flex flex-col items-center text-center mb-7">
          <img
            src="/icons/icon-192.png"
            alt="TV Tracker"
            className="w-16 h-16 rounded-2xl shadow-lg shadow-violet-500/20 mb-3"
          />
          <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-violet-500 to-cyan-400 bg-clip-text text-transparent">
            TV Tracker
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {mode === 'login'
              ? 'Entre para acompanhar suas séries e episódios'
              : 'Crie sua conta para começar'}
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Nome
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              E-mail
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@exemplo.com"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Senha
            </label>
            <input
              type="password"
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>

          {mode === 'login' && (
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="w-4 h-4 rounded accent-violet-600"
              />
              Manter conectado (não expirar login)
            </label>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 hover:from-violet-500 hover:to-cyan-400 text-white font-semibold py-2.5 px-4 transition shadow-lg shadow-violet-500/25 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : mode === 'login' ? (
              <LogIn className="w-4 h-4" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            {mode === 'login' ? 'Entrar' : 'Criar conta'}
          </button>
        </form>

        {mode === 'login' && isWebAuthnSupported() && (
          <div className="mt-4">
            <button
              type="button"
              onClick={handlePasskey}
              disabled={passkeyLoading}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white/60 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 font-medium py-2.5 px-4 text-sm transition disabled:opacity-60"
            >
              {passkeyLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Fingerprint className="w-4 h-4 text-cyan-500" />
              )}
              Entrar com Face ID / Passkey
            </button>
          </div>
        )}

        <div className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          {mode === 'login' ? (
            allowRegistration ? (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('register');
                }}
                className="text-violet-600 dark:text-violet-400 hover:underline font-medium"
              >
                Não tem conta? Cadastre-se
              </button>
            ) : (
              <span>Cadastros fechados pelo administrador.</span>
            )
          ) : (
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode('login');
              }}
              className="text-violet-600 dark:text-violet-400 hover:underline font-medium"
            >
              Já tem conta? Fazer login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
