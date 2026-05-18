const TOKEN_KEY = 'aiguard_auth_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function parseDetail(detail) {
  if (!detail) return 'İşlem başarısız.';
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail.map((e) => e.msg || e.detail || JSON.stringify(e)).join(' ');
  }
  return String(detail);
}

async function parseJsonSafe(resp) {
  const text = await resp.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text.slice(0, 280) || resp.statusText };
  }
}

export async function authRegister({ email, password, displayName }) {
  const resp = await fetch('/integrations/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: email.trim(),
      password,
      display_name: displayName.trim(),
    }),
  });
  const data = await parseJsonSafe(resp);
  if (!resp.ok) throw new Error(parseDetail(data.detail));
  return data;
}

export async function authLogin({ email, password }) {
  const resp = await fetch('/integrations/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const data = await parseJsonSafe(resp);
  if (!resp.ok) throw new Error(parseDetail(data.detail));
  return data;
}

export async function authMe(token) {
  const resp = await fetch('/integrations/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) return null;
  return resp.json();
}
