const CLIENT_KEY = 'aiguard_client_id';
const PUBLISH_KEY = 'aiguard_pool_publish';

export function getClientId() {
  let id = localStorage.getItem(CLIENT_KEY);
  if (!id) {
    id = crypto.randomUUID?.() || `client-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(CLIENT_KEY, id);
  }
  return id;
}

export function getPublishToPoolPreference() {
  const v = localStorage.getItem(PUBLISH_KEY);
  if (v === null) return true;
  return v === 'true';
}

export function setPublishToPoolPreference(value) {
  localStorage.setItem(PUBLISH_KEY, value ? 'true' : 'false');
}

export async function fetchCommunityPool(status = null) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  const resp = await fetch(`/integrations/community/pool${qs}`);
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.detail || 'Havuz yüklenemedi.');
  }
  return resp.json();
}

export async function fetchPoolEntry(entryId) {
  const resp = await fetch(`/integrations/community/pool/${entryId}`);
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.detail || 'Kayıt bulunamadı.');
  }
  return resp.json();
}

export async function togglePoolPublish(sourceUrl, publish) {
  const resp = await fetch('/integrations/community/pool/publish', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source_url: sourceUrl,
      client_id: getClientId(),
      publish,
    }),
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.detail || 'Yayın ayarı güncellenemedi.');
  }
  return resp.json();
}

export function formatPoolStatus(status) {
  if (status === 'risky') return { label: 'Riskli', badge: 'badge-danger' };
  if (status === 'recommended') return { label: 'Tavsiye', badge: 'badge-success' };
  return { label: 'Nötr', badge: 'badge-neutral' };
}

export function formatPrice(cents, currency = 'TRY') {
  if (cents == null) return '—';
  const amount = (cents / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2 });
  const symbols = { TRY: '₺', USD: '$', EUR: '€' };
  return `${symbols[currency] || ''}${amount}`;
}
