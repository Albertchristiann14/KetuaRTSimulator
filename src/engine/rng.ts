/**
 * Seeded PRNG berbasis Mulberry32 untuk simulasi deterministik.
 * Tidak bergantung pada Math.random() atau API DOM.
 */

export function hashSeed(seed: string | number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (seed >>> 0) || 0x9e3779b9;
  }
  const str = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 0x9e3779b9;
}

export function nextMulberry32(state: number): { value: number; nextState: number } {
  let t = (state + 0x6d2b79f5) | 0;
  const nextState = t >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export interface RngStream {
  /** Mengembalikan angka float [0, 1). */
  next(): number;
  /** Mengembalikan integer inklusif [min, max]. */
  int(min: number, max: number): number;
  /** Mengembalikan true dengan peluang p (0..1). */
  chance(p: number): boolean;
  /** Memilih satu elemen acak dari array non-kosong. */
  pick<T>(items: readonly T[]): T;
  /** Mengembalikan salinan array yang diacak (Fisher-Yates). */
  shuffle<T>(items: readonly T[]): T[];
  /** Mengembalikan state internal 32-bit saat ini untuk serialisasi. */
  getState(): number;
}

export function createRng(seedOrState: string | number): RngStream {
  let state = typeof seedOrState === 'number' && Number.isInteger(seedOrState) && seedOrState > 0
    ? seedOrState >>> 0
    : hashSeed(seedOrState);

  const next = (): number => {
    const res = nextMulberry32(state);
    state = res.nextState;
    return res.value;
  };

  const int = (min: number, max: number): number => {
    if (max < min) {
      throw new Error(`Rentang int tidak valid: ${min}..${max}`);
    }
    return Math.floor(next() * (max - min + 1)) + min;
  };

  const chance = (p: number): boolean => {
    if (p <= 0) return false;
    if (p >= 1) return true;
    return next() < p;
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new Error('Tidak dapat memilih dari array kosong');
    }
    return items[int(0, items.length - 1)];
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = int(0, i);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  const getState = (): number => state;

  return { next, int, chance, pick, shuffle, getState };
}
