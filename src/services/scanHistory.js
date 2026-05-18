/** Kullanıcıya özel URL tarama geçmişi (localStorage). */

const PREFIX = 'aiguard_user_scans_v1';

export function getScansStorageKey(userId) {
  return `${PREFIX}:${userId}`;
}

export function normalizeUrl(u) {
  if (!u || typeof u !== 'string') return '';
  try {
    const x = new URL(u.trim());
    x.hash = '';
    let href = x.href;
    if (href.endsWith('/') && x.pathname.length > 1) href = href.slice(0, -1);
    return href.toLowerCase();
  } catch {
    return u.trim().toLowerCase().replace(/\/$/, '');
  }
}

function buildSlimScan(data) {
  const suspiciousSamples = (data.reviews || [])
    .filter((r) => r.is_suspicious)
    .slice(0, 6)
    .map((r) => ({
      text: (r.text || '').slice(0, 220),
      fake_score: r.fake_score ?? 0,
    }));

  const pool = data.pool
    ? {
        published: !!data.pool.published,
        pool_entry_id: data.pool.pool_entry_id ?? null,
        pool_status: data.pool.pool_status ?? null,
        trust_verdict: data.pool.trust_verdict ?? null,
        trust_score: data.pool.trust_score ?? null,
      }
    : { published: false };

  return {
    id: crypto.randomUUID(),
    scannedAt: new Date().toISOString(),
    product: {
      source_url: data.product.source_url,
      title: data.product.title || 'Başlıksız ürün',
      external_source: data.product.external_source || '',
      external_product_id: data.product.external_product_id || '',
      sku: data.product.sku || '',
      price_cents: data.product.price_cents,
      currency: data.product.currency || 'TRY',
    },
    summary: {
      total_reviews: data.summary.total_reviews ?? 0,
      suspicious_count: data.summary.suspicious_count ?? 0,
      avg_fake_score: data.summary.avg_fake_score ?? 0,
      risk_level: data.summary.risk_level || 'medium',
      risk_summary_tr: (data.summary.risk_summary_tr || '').slice(0, 600),
    },
    pool,
    suspiciousSamples,
  };
}

export function loadScans(userId) {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(getScansStorageKey(userId));
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveScanFromImport(userId, data) {
  if (!userId || !data?.product?.source_url) return null;
  const scans = loadScans(userId);
  const norm = normalizeUrl(data.product.source_url);
  const slim = buildSlimScan(data);
  const idx = scans.findIndex((s) => normalizeUrl(s.product?.source_url) === norm);
  if (idx >= 0) {
    slim.id = scans[idx].id;
    scans[idx] = slim;
  } else {
    scans.unshift(slim);
  }
  const trimmed = scans.slice(0, 120);
  localStorage.setItem(getScansStorageKey(userId), JSON.stringify(trimmed));
  window.dispatchEvent(new CustomEvent('aiguard-scans-updated', { detail: { userId } }));
  return slim;
}

export function deleteScan(userId, scanId) {
  const scans = loadScans(userId).filter((s) => s.id !== scanId);
  localStorage.setItem(getScansStorageKey(userId), JSON.stringify(scans));
  window.dispatchEvent(new CustomEvent('aiguard-scans-updated', { detail: { userId } }));
}

export function updateScanPool(userId, sourceUrl, patch) {
  const scans = loadScans(userId);
  const norm = normalizeUrl(sourceUrl);
  const s = scans.find((x) => normalizeUrl(x.product?.source_url) === norm);
  if (!s) return false;
  s.pool = { ...(s.pool || { published: false }), ...patch };
  localStorage.setItem(getScansStorageKey(userId), JSON.stringify(scans));
  window.dispatchEvent(new CustomEvent('aiguard-scans-updated', { detail: { userId } }));
  return true;
}
