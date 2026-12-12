// Deterministic seeded randomness: a run is fully described by its seed,
// which also makes screenshot staging and balance playtests reproducible.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    sample(arr, n) {
      return this.shuffle(arr).slice(0, n);
    },
  };
}

export function seedFromUrl() {
  const q = new URLSearchParams(location.search);
  const raw = q.get('seed');
  if (raw !== null && raw !== '') {
    const n = Number(raw);
    if (Number.isFinite(n)) return Math.floor(Math.abs(n)) || 1;
  }
  return Math.floor(Math.random() * 900000) + 1000;
}
