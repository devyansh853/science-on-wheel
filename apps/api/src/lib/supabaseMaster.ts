// Server-only Supabase PostgREST client for "Science On Wheels - Master".
// Uses SUPABASE_URL and SUPABASE_SECRET_KEY exclusively on the API server.
// Never expose SUPABASE_SECRET_KEY to the browser or VITE_* variables.

export function getMasterConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const secretKey = process.env.SUPABASE_SECRET_KEY || '';
  if (!url || !secretKey) {
    throw Object.assign(
      new Error('Master Supabase configuration missing. Set SUPABASE_URL and SUPABASE_SECRET_KEY in apps/api/.env.'),
      { status: 503 }
    );
  }
  return { url, secretKey };
}

function buildHeaders(secretKey: string, extra?: Record<string, string>) {
  return {
    apikey: secretKey,
    Authorization: `Bearer ${secretKey}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

export interface MasterQueryOptions {
  select?: string;
  filters?: Record<string, string | number | boolean | undefined>;
  order?: string;
  limit?: number;
  offset?: number;
}

export async function masterSelect<T = Record<string, unknown>>(
  table: string,
  options: MasterQueryOptions = {}
): Promise<T[]> {
  const { url, secretKey } = getMasterConfig();
  const params = new URLSearchParams();
  params.set('select', options.select || '*');
  if (options.filters) {
    for (const [k, v] of Object.entries(options.filters)) {
      if (v === undefined || v === '') continue;
      params.set(k, typeof v === 'string' && /^(eq|neq|gt|gte|lt|lte|like|ilike|is|in)\./.test(v) ? v : `eq.${v}`);
    }
  }
  if (options.order) params.set('order', options.order);
  if (options.limit !== undefined) params.set('limit', String(options.limit));
  if (options.offset !== undefined) params.set('offset', String(options.offset));

  const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}?${params.toString()}`, {
    method: 'GET',
    headers: buildHeaders(secretKey),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw Object.assign(new Error(`Master DB read failed (${res.status}) on ${table}. ${errText.slice(0, 180)}`), {
      status: res.status === 404 ? 404 : 502,
    });
  }
  return (await res.json()) as T[];
}

export async function masterCount(table: string): Promise<number> {
  const { url, secretKey } = getMasterConfig();
  const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}?select=*&limit=0`, {
    method: 'HEAD',
    headers: buildHeaders(secretKey, { Prefer: 'count=exact' }),
  });
  const range = res.headers.get('content-range');
  if (!range) return 0;
  const match = range.match(/\/(\d+)$/);
  return match ? Number(match[1]) : 0;
}

export async function masterInsert<T = Record<string, unknown>>(
  table: string,
  payload: Record<string, unknown>
): Promise<T> {
  const { url, secretKey } = getMasterConfig();
  const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}`, {
    method: 'POST',
    headers: buildHeaders(secretKey, { Prefer: 'return=representation' }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw Object.assign(new Error(`Master DB insert failed (${res.status}) on ${table}. ${errText.slice(0, 220)}`), {
      status: res.status === 409 ? 409 : res.status === 400 ? 400 : 502,
    });
  }
  const rows = (await res.json()) as T[];
  return rows[0];
}

export async function masterUpdate<T = Record<string, unknown>>(
  table: string,
  id: string,
  payload: Record<string, unknown>
): Promise<T | null> {
  const { url, secretKey } = getMasterConfig();
  const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: buildHeaders(secretKey, { Prefer: 'return=representation' }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw Object.assign(new Error(`Master DB update failed (${res.status}) on ${table}. ${errText.slice(0, 220)}`), {
      status: res.status === 409 ? 409 : res.status === 400 ? 400 : 502,
    });
  }
  const rows = (await res.json()) as T[];
  return rows[0] || null;
}

export async function masterDelete(table: string, id: string): Promise<boolean> {
  const { url, secretKey } = getMasterConfig();
  const res = await fetch(`${url}/rest/v1/${encodeURIComponent(table)}?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildHeaders(secretKey, { Prefer: 'return=representation' }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw Object.assign(new Error(`Master DB delete failed (${res.status}) on ${table}. ${errText.slice(0, 220)}`), {
      status: 502,
    });
  }
  const rows = (await res.json()) as unknown[];
  return rows.length > 0;
}

