import * as THREE from 'three';

export const TAU = Math.PI * 2,
  L = 8,
  HT = 1.6,
  D = L * HT,
  SC = 0.64,
  TAN = Math.tan((31 * Math.PI) / 180),
  LAMP = 4.2, // from one lamp to the next
  EDGE = 0.13, // and how far in from the edge of a ledge they stand
  YARD = 6, // the ledge that the yards of the animals open onto
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return V((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/* ---------- the hours ---------- */
export const STONE = { ramp: ['#ffdcb8', '#ffcd9e', '#ffb987', '#ffa277', '#fc856a', '#ea606e', '#bd477e', '#77317f', '#432672'], lip: '#ffecd6' };
export const HOURS = [
  // dawn, noon, afternoon, evening, dusk, night: sky and sun light, where the sun stands, how bright the lamps are
  {
    flower: 0,
    petals: ['#ffb11f', '#ff7a14'],
    sky: [0.68, 0.56, 0.78],
    sun: [0.74, 0.6, 0.36],
    az: 0.8,
    el: 0.86,
    lamp: 0,
    water: ['#063f55', '#19c3bd'],
    calm: '#0b5a6e',
  },
  {
    flower: 2,
    petals: ['#ffe3ef', '#ff6fa8'],
    sky: [0.72, 0.62, 0.8],
    sun: [0.66, 0.56, 0.4],
    az: 1.9,
    el: 1.12,
    lamp: 0,
    water: ['#07406b', '#1fb4d8'],
    calm: '#0c5578',
  },
  {
    flower: 0,
    petals: ['#ffd23f', '#ff9a1c'],
    sky: [0.68, 0.57, 0.74],
    sun: [0.78, 0.58, 0.34],
    az: 2.8,
    el: 0.92,
    lamp: 0,
    water: ['#064452', '#1fbdae'],
    calm: '#0b5863',
  },
  {
    flower: 1,
    petals: ['#ffffff', '#ffe07a'],
    sky: [0.6, 0.46, 0.66],
    sun: [0.88, 0.5, 0.22],
    az: 3.5,
    el: 0.6,
    lamp: 0.3,
    water: ['#07404a', '#22b89a'],
    calm: '#0c5360',
  },
  {
    flower: 2,
    petals: ['#ffd9ec', '#d86bff'],
    sky: [0.47, 0.39, 0.66],
    sun: [0.58, 0.34, 0.36],
    az: 4.2,
    el: 0.5,
    lamp: 0.75,
    water: ['#0a2c52', '#2b86b0'],
    calm: '#0e3f66',
  },
  {
    flower: 3,
    petals: ['#ffe9a0', '#ff9a2e'],
    sky: [0.36, 0.33, 0.62],
    sun: [0.26, 0.28, 0.48],
    az: 5.0,
    el: 0.95,
    lamp: 1.05,
    water: ['#08163f', '#1f6fae'],
    calm: '#0d2d5c',
  },
];
/* wall order: each step turns gravity a quarter turn the same way */
export const WALL: [number, number][] = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];
