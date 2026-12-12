/**
 * Hero shelf ka hisaab-kitaab (Vasari prompt se, kitaabon ke hisaab se badla hua).
 *
 * Shelf par har kitaab ek "dabba" (cuboid) hai: saamne uski jild (spine), aur daayein side
 * uska cover. Active kitaab 90° ghoom kar cover saamne kar deti hai.
 */

/** 0..1 ko narm S-curve mein badalta hai: x²(3 − 2x). */
export const smoothstep = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/**
 * Khuli kitaab apne dono padosiyon ko kitna dhakelti hai — `r` (beech se doori) ka
 * lagataar (continuous) function, taaki shelf bina jhatke ke sarke.
 */
export function push(r: number) {
  if (Math.abs(r) >= 1) return Math.sign(r) * 0.5;
  return (r + Math.sin(Math.PI * r) / Math.PI) / 2;
}

export interface ShelfSize {
  /** kitaab ki height (px) */
  H: number;
  /** jild ki chaudai (px) */
  ws: number;
  /** cover ki chaudai = dabbe ki gehraai (px) */
  d: number;
  /** jildon ke beech ka gap (px) */
  gap: number;
}

export function shelfSize(H: number): ShelfSize {
  return { H, ws: H * 0.17, d: H / 1.5, gap: H * 0.03 };
}

/** Beech se `r` jagah door wali kitaab ka x (px). */
export function shelfX(r: number, size: ShelfSize) {
  const { ws, d, gap } = size;
  return r * (ws + gap) + (d - ws + 1.6 * gap) * push(r);
}

/** (v − s) ko −n/2 … +n/2 mein lapetna — shelf kabhi khatam nahi hoti. */
export function wrap(value: number, n: number) {
  return ((((value + n / 2) % n) + n) % n) - n / 2;
}

export const expDecay = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
