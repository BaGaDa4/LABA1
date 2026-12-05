class TtlCache {
  constructor(ttlMs) {
    this.ttlMs = ttlMs;
    this.store = new Map();
    this.hits = 0;
    this.misses = 0;
    this.invalidations = 0;
  }

  get(key) {
    const entry = this.store.get(key);
    if (entry && entry.expires > Date.now()) {
      this.hits++;
      return entry.value;
    }
    if (entry) this.store.delete(key);
    this.misses++;
    return undefined;
  }

  set(key, value) {
    this.store.set(key, { value, expires: Date.now() + this.ttlMs });
  }

  clear() {
    this.invalidations++;
    this.store.clear();
  }

  stats() {
    const total = this.hits + this.misses;
    return {
      ttlSeconds: this.ttlMs / 1000,
      entries: this.store.size,
      hits: this.hits,
      misses: this.misses,
      hitRate: total ? Number((this.hits / total).toFixed(2)) : 0,
      invalidations: this.invalidations,
    };
  }
}

module.exports = TtlCache;