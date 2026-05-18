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

/** Trust model kararı (trusted | suspicious | risky) */
export function formatTrustVerdict(verdict) {
  if (verdict === 'trusted') return 'Güvenilir';
  if (verdict === 'suspicious') return 'Şüpheli';
  if (verdict === 'risky') return 'Riskli';
  return '—';
}

/**
 * Havuz kartı / bölüm gruplaması için model kararı (özet.trust_verdict öncelikli).
 */
export function resolveTrustVerdictKey(item) {
  const v = item.summary?.trust_verdict;
  if (v === 'trusted' || v === 'suspicious' || v === 'risky') return v;
  if (item.pool_status === 'risky') return 'risky';
  if (item.pool_status === 'recommended') return 'trusted';
  const ts = item.summary?.trust_score;
  if (typeof ts === 'number' && !Number.isNaN(ts)) {
    if (ts < 40) return 'risky';
    if (ts < 70) return 'suspicious';
    return 'trusted';
  }
  const fake = Number(item.summary?.avg_fake_score ?? 0);
  const susp = Number(item.summary?.suspicious_count ?? 0);
  const total = Number(item.summary?.total_reviews ?? 0);
  if (fake >= 55 || (total > 0 && susp / total >= 0.35)) return 'risky';
  if (fake < 28 && susp === 0 && total >= 1) return 'trusted';
  return 'suspicious';
}

export function verdictBadgeForKey(key) {
  if (key === 'risky') return { label: 'Riskli', badge: 'badge-danger' };
  if (key === 'suspicious') return { label: 'Şüpheli', badge: 'badge-warning' };
  if (key === 'trusted') return { label: 'Güvenilir', badge: 'badge-success' };
  return { label: 'Belirsiz', badge: 'badge-neutral' };
}

export function formatPrice(cents, currency = 'TRY') {
  if (cents == null) return '—';
  const amount = (cents / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2 });
  const symbols = { TRY: '₺', USD: '$', EUR: '€' };
  return `${symbols[currency] || ''}${amount}`;
}
