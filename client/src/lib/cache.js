const PREFIX = 'cc_cache:';
export const DEFAULT_CACHE_MS = 5 * 60 * 1000; // 5 minutes

const memStore = new Map();
const inflight = new Map();

export function readLocalCache(key, maxAgeMs = DEFAULT_CACHE_MS) {
  const mem = memStore.get(key);
  if (mem) {
    if (Date.now() - mem.ts <= maxAgeMs) return mem.data;
    memStore.delete(key);
  }
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - parsed.ts > maxAgeMs) {
      localStorage.removeItem(PREFIX + key);
      return null;
    }
    memStore.set(key, parsed);
    return parsed.data;
  } catch {
    return null;
  }
}

export function writeLocalCache(key, data) {
  const entry = { ts: Date.now(), data };
  memStore.set(key, entry);
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    // ignore storage quota / private mode errors
  }
}

export async function fetchWithCache(key, fetcher, maxAgeMs = DEFAULT_CACHE_MS) {
  const cached = readLocalCache(key, maxAgeMs);
  if (cached !== null) return cached;

  if (inflight.has(key)) return inflight.get(key);

  const p = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      writeLocalCache(key, data);
      return data;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, p);
  return p;
}

export function invalidateLocalCache(key) {
  memStore.delete(key);
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}

export function invalidateLocalCachePrefix(prefix) {
  for (const k of memStore.keys()) {
    if (k.startsWith(prefix)) memStore.delete(k);
  }
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX + prefix)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export function clearAllLocalCache() {
  memStore.clear();
  inflight.clear();
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}
