const API_BASE = '/api';

export async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new Error(data?.error || `Erro HTTP ${res.status}`);
  }
  return data;
}

// Base64URL helpers for WebAuthn (Face ID / Passkey)
export function b64urlToBuffer(b64url) {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const base64 = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes.buffer;
}

export function bufferToB64url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isWebAuthnSupported() {
  return typeof window !== 'undefined' && !!window.PublicKeyCredential;
}

export async function registerPasskey(deviceName = 'iPhone / Face ID') {
  if (!isWebAuthnSupported()) {
    throw new Error('Seu navegador não suporta Passkey / Face ID.');
  }
  const options = await apiFetch('/webauthn/register/options', { method: 'POST' });
  const publicKey = {
    ...options,
    challenge: b64urlToBuffer(options.challenge),
    user: {
      ...options.user,
      id: b64urlToBuffer(options.user.id),
    },
    excludeCredentials: (options.excludeCredentials || []).map((c) => ({
      ...c,
      id: b64urlToBuffer(c.id),
    })),
  };

  const credential = await navigator.credentials.create({ publicKey });
  if (!credential) {
    throw new Error('Criação da passkey cancelada.');
  }

  return apiFetch('/webauthn/register/verify', {
    method: 'POST',
    body: JSON.stringify({
      id: credential.id,
      clientDataJSON: bufferToB64url(credential.response.clientDataJSON),
      attestationObject: bufferToB64url(credential.response.attestationObject),
      transports: credential.response.getTransports ? credential.response.getTransports() : [],
      deviceName,
    }),
  });
}

export async function loginWithPasskey(email = '') {
  if (!isWebAuthnSupported()) {
    throw new Error('Seu navegador não suporta Passkey / Face ID.');
  }
  const options = await apiFetch('/webauthn/login/options', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });

  const publicKey = {
    ...options,
    challenge: b64urlToBuffer(options.challenge),
    allowCredentials: (options.allowCredentials || []).map((c) => ({
      ...c,
      id: b64urlToBuffer(c.id),
    })),
  };

  const assertion = await navigator.credentials.get({ publicKey });
  if (!assertion) {
    throw new Error('Autenticação cancelada.');
  }

  return apiFetch('/webauthn/login/verify', {
    method: 'POST',
    body: JSON.stringify({
      id: assertion.id,
      clientDataJSON: bufferToB64url(assertion.response.clientDataJSON),
      authenticatorData: bufferToB64url(assertion.response.authenticatorData),
      signature: bufferToB64url(assertion.response.signature),
    }),
  });
}
