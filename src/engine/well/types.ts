import type { SHAPES } from './shapes';

export type Shape = keyof typeof SHAPES;
export interface Box {
  x: number; // centre
  y: number;
  w: number;
  h: number;
}
/* one of the drawings in shapes.ts, and where on the page its upper left corner is, and how large it is there */
export interface Fit extends Box {
  shape: Shape;
}
export interface View {
  from: number; // the hour it is leaving, the hour it is going to, and how far along it is
  to: number;
  k: number;
  moving: boolean;
}
/** a carved panel with words on it: x and y are where the middle of the words goes, w runs along them and h across them, whichever way they are turned */
export interface Sign extends Box {
  name: string; // empty on a doorway, whose words change
  turn: number; // degrees
  size: number; // of the letters
  room: number; // the most the words may take along the panel
}
/* the same, measured in fractions: of the drawing, and for the letters of the panel itself */
export interface Signs {
  doors: Sign[]; // from left to right
  names: Sign[];
}
/* What the page needs from a well. There are two: the live one in Three.js, and pictures of it, for the first moments and for machines that cannot draw it. */
export interface Well {
  frame(dt: number, view: View): void;
}
export interface LiveWell extends Well {
  /** builds it and gets everything ready without holding up the page. Gives back how many milliseconds a frame takes */
  prepare(fit: Fit, hour: number): Promise<number>;
  /** finishes the drawing of an hour without holding up the page */
  draw(hour: number): Promise<void>;
  /** the window has changed size, but not so much that it needs another drawing */
  aim(fit: Fit): void;
  /** the sharpness has been changed */
  sharpen(): void;
  /** draws a frame and waits for it: how many milliseconds that took */
  cost(): number;
  /** finishes the drawing of an hour here and now */
  finish(hour: number): void;
  signs(): Signs;
  destroy(): void;
}
