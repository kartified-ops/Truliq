/**
 * Tiny in-process TTL cache for read-mostly data that is expensive to build and the same for every
 * caller (e.g. the service / parts catalog shown on the billing screen).
 *
 * - Concurrent callers share one in-flight load instead of each hitting the database.
 * - A failed load is never cached.
 * - `invalidate(key)` can be called after an admin edit; otherwise entries simply expire.
 */
const store = new Map(); // key -> { value, expires }
const inflight = new Map(); // key -> Promise

const cached = async (key, ttlMs, loader) => {
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;

  if (inflight.has(key)) return inflight.get(key);

  const promise = (async () => {
    try {
      const value = await loader();
      store.set(key, { value, expires: Date.now() + ttlMs });
      return value;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, promise);
  return promise;
};

const invalidate = (keyPrefix) => {
  for (const key of store.keys()) {
    if (!keyPrefix || key.startsWith(keyPrefix)) store.delete(key);
  }
};

module.exports = { cached, invalidate };
