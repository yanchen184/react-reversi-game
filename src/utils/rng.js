/**
 * 帶種子的偽亂數產生器（mulberry32）。同一個種子永遠產生同一串 [0, 1) 的數字，
 * 自對打與測試用它重現對局；正式對局沿用 Math.random。
 * @param {number} seed
 * @returns {() => number}
 */
export function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @template T
 * @param {T[]} items
 * @param {() => number} rng
 * @returns {T}
 */
export const pick = (items, rng) => items[Math.floor(rng() * items.length)];
