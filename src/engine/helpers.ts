/* small helpers, shared by the page and the well */
import { coarse, forced } from './device';

export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  mix = (a: number, b: number, t: number) => a + (b - a) * t,
  smooth = (t: number) => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  };
export const rng = (s: number) => () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);
/* Drawing sharpness. Nothing is ever drawn coarser than the screen itself. What stands still is drawn finer: at twice the screen's own pixels, as long as that is no more than 4K.
   A machine with power to spare draws what moves that finely too. */
const UHD = 3840 * 2400; // 4K, on a screen as tall as a laptop's
export const native = () => Math.min(devicePixelRatio || 1, 3, Math.sqrt(UHD / (innerWidth * innerHeight)));
/* always a whole number, so that a pixel of the screen is an exact square of drawn ones and nothing is smeared between them */
export const extra = () => (coarse ? 1 : clamp(Math.floor(Math.min(3840 / (innerWidth * native()), Math.sqrt(UHD / (innerWidth * innerHeight)) / native()) + 0.01), 1, 2));
export let sharp = 1;
export const setSharp = (v: number) => {
  sharp = v;
};
/* the finest the graphics memory has room for, once we have been refused */
let room = Infinity;
export const setRoom = (v: number) => {
  room = v;
};
export const dpr = () => Math.min(native() * (forced ? extra() : sharp), room);
export const canSharpen = () => !forced && room === Infinity && sharp === 1 && extra() > 1;

/* how wide a name on the walls is, for the height of its letters */
const pen = document.createElement('canvas').getContext('2d');
export function breadth(name: string) {
  if (!pen) return name.length * 0.5;
  pen.font = "400 100px 'Yatra One', serif";
  return pen.measureText(name).width / 100;
}
