const store = new Map();
const MAX_ENTRIES = 500;

function pruneExpired() {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (now > entry.expiresAt) store.delete(key);
  }
}

export function getCache(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  // Refresh insertion order for lightweight LRU behavior
  store.delete(key);
  store.set(key, entry);
  return entry.value;
}

export function setCache(key, value, ttlMs = 60_000) {
  if (store.size >= MAX_ENTRIES && !store.has(key)) {
    pruneExpired();
    if (store.size >= MAX_ENTRIES) {
      const oldestKey = store.keys().next().value;
      if (oldestKey !== undefined) store.delete(oldestKey);
    }
  }
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function delCache(key) {
  store.delete(key);
}

export function delCachePrefix(prefix) {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}
