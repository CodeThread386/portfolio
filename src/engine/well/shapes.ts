/* The well is drawn for nine windows. Any other window gets the nearest of them, stretched until its water lies exactly under the words.
   The pictures and the live well are stretched alike, so nothing moves when one takes over from the other. */
import type { Box, Fit } from './types';

/* vite.config.ts copies the next two functions into the page itself, so that the first look is right before any script has arrived. They may use nothing but each other. */
export function shapeOf(W: number, H: number) {
  const ratio = W / H;
  if (H <= 500 && ratio > 1) return 'short'; // a phone on its side
  if (W <= 600) return 'phone';
  if (ratio < 0.83) return 'tablet';
  if (ratio < 1.2) return 'square';
  if (W <= 1020) return 'compact';
  return ratio < 1.56 ? 'wide142' : ratio < 1.88 ? 'wide172' : ratio < 2.24 ? 'wide205' : 'wide245';
}
/* where the words go, and so the water. inset: what the notch of a phone takes away at the top */
export function water(W: number, H: number, inset = 0): Box {
  const shape = shapeOf(W, H),
    x = W / 2;
  if (shape === 'phone') {
    // the menu lies on the stone above the water, the doorways stay clear below it
    const h = Math.min(H - 152 - inset, H * 0.765);
    return { x, y: 65 + inset + (H - 152 - inset - h) * 0.35 + h / 2, w: W * 0.925, h };
  }
  if (shape === 'short') {
    const h = (H - 53 - inset) / 1.215;
    return { x, y: 51 + inset + h / 2, w: W * 0.8, h };
  }
  const wide = { tablet: 0.9, compact: 0.84, square: 0.8 }[shape as string] ?? 0.68;
  return { x, y: H * (shape === 'tablet' ? 0.53 : 0.5363), w: W * wide, h: H * 0.67 };
}

/* A window it is drawn for, and how much more of the stone there is above and below it: the bars of a phone's browser come and go. All of the water's place is a fraction of the whole drawing. */
const drawn = (w: number, h: number, above = 0, below = 0) => {
    const at = water(w, h),
      all = above + h + below;
    return { w, h: all, pool: { x: at.x / w, y: (above + at.y) / all, w: at.w / w, h: at.h / all }, yards: false };
  },
  /* wide enough for the elephant, the camel and their umbrellas in the corners */
  wide = (w: number) => ({ ...drawn(w, 950), yards: true });
export const SHAPES = {
  wide245: wide(2328),
  wide205: wide(1948),
  wide172: wide(1634),
  wide142: wide(1350),
  compact: drawn(960, 600, 0, 60),
  square: drawn(960, 950),
  tablet: drawn(820, 1180, 0, 70),
  phone: drawn(390, 700, 32, 90),
  short: drawn(844, 360, 16, 56),
};

/* which drawing this window gets, and where its edges end up */
export function fitted(W: number, H: number, inset = 0): Fit {
  const shape = shapeOf(W, H),
    at = water(W, H, inset),
    { pool } = SHAPES[shape],
    w = at.w / pool.w,
    h = at.h / pool.h;
  return { shape, x: at.x - pool.x * w, y: at.y - pool.y * h, w, h };
}
