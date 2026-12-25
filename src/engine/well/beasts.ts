import * as THREE from 'three';
import { smooth } from '../helpers';
import { between, bone, boned, cut, orb, sheet, type Follow, type Painted, type Triple } from './parts';
import { rider, type Piece } from './people';

/* ---------- the animals ----------
   They are drawn for being looked down on. An elephant is then its ears, its trunk and the cloth over its back; a camel is a long neck, a hump and a saddle.
   y is up, they face +z with their left at +x, and stand on their own feet. They are the largest things about, so they are made a piece at a time. */
type Ring = [x: number, y: number, z: number, wide: number, high: number];

/* the ring this far along a smooth line through them all */
const along = (l: Ring[], t: number): Ring => {
  const n = l.length - 1,
    i = Math.max(0, Math.min(n - 1, Math.floor(t * n))),
    k = t * n - i,
    [a, b, c, d] = [l[Math.max(0, i - 1)], l[i], l[i + 1], l[Math.min(n, i + 2)]];
  return b.map(
    (_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k * k * k),
  ) as Ring;
};
const TURN = Math.PI * 2;
/* the skin over a row of rings: a body, a neck, a trunk or a leg. v goes round it, from its left over its back */
function skin(l: Ring[]) {
  const seen = new Map<number, { r: Ring; side: THREE.Vector3; up: THREE.Vector3 }>(),
    ring = (u: number) => {
      const old = seen.get(u);
      if (old) return old;
      const a = along(l, u - 0.01),
        b = along(l, u + 0.01),
        way = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
        side = new THREE.Vector3(1, 0, 0).addScaledVector(way, -way.x).normalize(),
        made = { r: along(l, u), side, up: way.cross(side) };
      seen.set(u, made);
      return made;
    };
  return (u: number, v: number, more = 0): Triple => {
    const { r, side, up } = ring(u),
      c = Math.cos(v * TURN) * (Math.max(r[3], 0.004) + more),
      s = Math.sin(v * TURN) * (Math.max(r[4], 0.004) + more);
    return [r[0] + side.x * c + up.x * s, r[1] + side.y * c + up.y * s, r[2] + side.z * c + up.z * s];
  };
}
const limb = (l: Ring[], long: number, round: number, colour: (u: number, v: number) => string, sharp = false) =>
    sheet(cut(long, 4), cut(round, 6), skin(l), colour, sharp, true),
  /* how far along a body it is at this z */
  reach = (l: Ring[], z: number) => {
    let a = 0,
      b = 1;
    for (let i = 0; i < 24; i++) along(l, (a + b) / 2)[2] < z ? (a = (a + b) / 2) : (b = (a + b) / 2);
    return a;
  },
  /* cloth laid over a back from one z to another, its sides standing out a little: u across from left to right, v from back to front */
  drape = (body: Ring[], from: number, to: number, flare: number) => {
    const on = skin(body),
      ends = new Map<number, number>(),
      t = (v: number) => ends.get(v) ?? ends.set(v, reach(body, from + (to - from) * v)).get(v)!;
    return (u: number, v: number, up = 0): Triple => {
      const w = 1 - u * 2,
        k = Math.min(1, Math.abs(w) / 0.8),
        out = Math.max(0, Math.abs(w) - 0.8) / 0.2,
        [x, y, z] = on(t(v), 0.25 - (Math.sign(w) * k * 86) / 360, 0.045 + up);
      return [x + Math.sign(w) * out * flare, y - out * 0.42, z];
    };
  },
  /* a star or a round spot sewn onto a cloth, at u, v of it and so many of those across */
  patch = (on: (u: number, v: number, up: number) => Triple, u: number, v: number, ru: number, rv: number, up: number, colour: string, points = 0): Painted => [
    sheet(
      cut(points ? 4 : 2, 1),
      cut(points ? points * 4 : 24, 8),
      (r, a) => {
        const d = Math.max(0, r) * (points ? 1 - 0.34 * Math.abs(Math.sin(a * Math.PI * points)) : 1);
        return on(u + Math.sin(a * TURN) * d * ru, v + Math.cos(a * TURN) * d * rv, up);
      },
      () => colour,
      true,
    ),
    '',
  ],
  /* who rides wears the same as everyone else */
  dressed = (list: Piece[], silk: string, second: string): Painted[] =>
    list.map(([g, tone]) => [g, [silk, 'skin', 'gold', 'hair', second, '#f7f0e6', '#ff8012', '#291021', '#7a3d21'][tone]]),
  placed = (list: Painted[], s: number, x: number, y: number, z: number): Painted[] => list.map(([g, c, m]) => [g.scale(s, s, s).translate(x, y, z), c, m]);

const GREY = '#8f8894',
  SHADE = '#5d5568',
  PINK = '#d79a9c',
  CRIMSON = '#c01a43',
  TEAL = '#0f8a90',
  SAFFRON = '#f7a823',
  IVORY = '#fff1dc';
const ELEPHANT: Ring[] = [
    [0, 1.52, -1.66, 0.03, 0.04],
    [0, 1.48, -1.56, 0.36, 0.4],
    [0, 1.44, -1.28, 0.64, 0.68],
    [0, 1.44, -0.84, 0.81, 0.82],
    [0, 1.47, -0.3, 0.88, 0.88],
    [0, 1.5, 0.25, 0.86, 0.86],
    [0, 1.54, 0.72, 0.74, 0.8],
    [0, 1.64, 1.1, 0.56, 0.68],
    [0, 1.8, 1.4, 0.45, 0.57],
    [0, 1.92, 1.68, 0.48, 0.58],
    [0, 1.94, 1.96, 0.52, 0.56],
    [0, 1.86, 2.22, 0.45, 0.5],
    [0, 1.68, 2.44, 0.33, 0.4],
    [0, 1.44, 2.58, 0.2, 0.25],
  ],
  TRUNK: Ring[] = [
    [0, 1.72, 2.18, 0.33, 0.36],
    [0, 1.42, 2.52, 0.255, 0.27],
    [0.01, 1.06, 2.74, 0.21, 0.215],
    [0.05, 0.72, 2.92, 0.182, 0.18],
    [0.15, 0.44, 3.14, 0.162, 0.16],
    [0.31, 0.28, 3.38, 0.146, 0.14],
    [0.53, 0.25, 3.55, 0.13, 0.125],
    [0.75, 0.34, 3.6, 0.112, 0.11],
    [0.9, 0.5, 3.55, 0.095, 0.095],
    [0.95, 0.6, 3.5, 0.05, 0.05],
  ],
  TAIL: Ring[] = [
    [0, 1.78, -1.56, 0.07, 0.07],
    [0.05, 1.5, -1.8, 0.05, 0.05],
    [0.16, 1.15, -1.98, 0.04, 0.04],
    [0.27, 0.85, -2.08, 0.035, 0.035],
  ],
  // the camel's
  NECK: Ring[] = [
    [0, 1.68, 0.8, 0.27, 0.34],
    [0.02, 1.62, 1.18, 0.2, 0.25],
    [0.09, 1.72, 1.52, 0.165, 0.19],
    [0.24, 1.98, 1.82, 0.145, 0.16],
    [0.43, 2.3, 2.02, 0.135, 0.15],
    [0.58, 2.56, 2.12, 0.13, 0.15],
    [0.66, 2.66, 2.16, 0.09, 0.1],
  ],
  TASSEL: Ring[] = [
    [0, 1.9, -1.2, 0.06, 0.06],
    [-0.04, 1.66, -1.42, 0.04, 0.04],
    [-0.12, 1.3, -1.54, 0.03, 0.03],
  ];

/* ---------- how they move ----------
   A little, and slowly: they are standing about. Each has a few bones. A bone turns about its own joint and takes along the ones that hang from it; bone 0 is the body, which stays.
   They begin in the very pose they were made in, because that is the one in the pictures. */
interface Bone {
  from: number; // the bone it hangs from
  at: Triple; // its joint
}
type Turn = [nod: number, turn: number, swing: number]; // up and down, to the left and right as seen from above, and from side to side like something that hangs
const wave = (t: number, seconds: number, late = 0) => Math.sin((t / seconds - late) * TURN),
  /* 0 most of the time. Every so often it goes up to 1 and back, for a while */
  spell = (t: number, every: number, lasts: number, from: number) => {
    const q = ((((t - from) % every) + every) % every) / lasts;
    return q < 1 ? Math.sin(q * Math.PI) ** 2 : 0;
  },
  /* bones one after the other along a neck, a trunk or a tail, with their joints this far along it */
  row = (l: Ring[], joints: number[], from: number, first: number): Bone[] =>
    joints.map((u, i) => {
      const [x, y, z] = along(l, u);
      return { from: i ? first + i - 1 : from, at: [x, y, z] };
    }),
  /* the skin of it bends evenly from one joint to the next */
  bends = (l: Ring[], joints: number[], from: number, first: number): Follow => {
    const N = 48,
      line = Float32Array.from([...Array(N + 1).keys()].flatMap((i) => along(l, i / N).slice(0, 3)));
    return (x, y, z) => {
      let least = Infinity,
        u = 0; // the place along it that is nearest
      for (let i = 0; i <= N; i++) {
        const a = x - line[i * 3],
          b = y - line[i * 3 + 1],
          c = z - line[i * 3 + 2],
          far = a * a + b * b + c * c;
        if (far < least) {
          least = far;
          u = i / N;
        }
      }
      // halfway between two bones at their joint, and all with one of them in the middle of it
      const k = joints.findIndex((j) => u < j),
        next = k < 0 ? joints.length : k,
        a = next ? joints[next - 1] : 2 * joints[0] - (joints[1] ?? 1),
        b = joints[next] ?? 2 * a - (joints[next - 2] ?? 0),
        s = Math.min(joints.length, Math.max(0, next - 0.5 + (u - a) / (b - a))),
        i = Math.min(joints.length - 1, Math.floor(s));
      return [i ? first + i - 1 : from, first + i, s - i];
    };
  };

const HEAD = 1, // of the elephant, then its trunk, its left and right ear, and its tail
  PROBOSCIS = [0.14, 0.32, 0.5, 0.67, 0.83],
  EAR = 7,
  DOCK = [0.02, 0.4, 0.72],
  NAPE = [0.14, 0.36, 0.58, 0.8, 0.97]; // the camel's neck, the last one being its head. Then its tail
const FRAME: Record<'elephant' | 'camel', { bones: Bone[]; pose(t: number): Turn[] }> = {
  elephant: {
    bones: [
      { from: 0, at: [0, 1.75, 1.3] },
      ...row(TRUNK, PROBOSCIS, HEAD, 2),
      { from: HEAD, at: [0.44, 2, 1.72] },
      { from: HEAD, at: [-0.44, 2, 1.72] },
      ...row(TAIL, DOCK, 0, 9),
    ],
    pose(t) {
      const flap = 0.05 * wave(t, 4.1) + 0.26 * spell(t, 9.5, 3.6, 2.5) * wave(t, 1.2),
        swish = 0.35 + 0.65 * spell(t, 8, 3.8, 5);
      return [
        [0.03 * wave(t, 5.3), 0.075 * wave(t, 8.7), 0],
        ...[0.05, 0.07, 0.09, 0.12, 0.16].map((a, i): Turn => [0, a * wave(t, 6.4, 0.06 + i * 0.07) + (i > 2 ? 0.12 * wave(t, 4.3) : 0), 0]), // it runs down the trunk
        [0, -flap, 0],
        [0, flap, 0],
        ...[0.12, 0.15, 0.2].map((a, i): Turn => [0, 0, swish * a * wave(t, 2.4, i * 0.1)]),
      ];
    },
  },
  camel: {
    bones: [...row(NECK, NAPE, 0, 1), ...row(TASSEL, DOCK, 0, 6)],
    pose(t) {
      const look = (t: number) => 0.56 * wave(t, 11.5) + 0.24 * wave(t, 6.7) - 0.25, // rather towards its man than towards the arch
        swish = 0.3 + 0.7 * spell(t, 9, 3.2, 1.5);
      return [
        ...[0.03, 0.035, 0.04, 0.045].map((a, i): Turn => [0.012 * wave(t, 5.1, i * 0.05), a * look(t), 0]),
        [0.09 * spell(t, 10.5, 3, 4) * wave(t, 1.4), 0.2 * look(t + 0.7), 0], // it turns its head first, and the neck follows
        ...[0.14, 0.18, 0.24].map((a, i): Turn => [0, 0, swish * a * wave(t, 1.9, i * 0.1)]),
      ];
    },
  },
};
const _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _v = new THREE.Vector3();
/** puts the bones of an animal where they are at this moment */
export function bend(kind: keyof typeof FRAME, t: number, to: THREE.Matrix4[]) {
  const { bones, pose } = FRAME[kind],
    k = smooth(t / 2.5);
  pose(t).forEach(([nod, turn, swing], i) => {
    const { from, at } = bones[i];
    _q.setFromEuler(_e.set(nod * k, turn * k, swing * k));
    _v.set(...at).applyQuaternion(_q);
    to[i + 1]
      .makeRotationFromQuaternion(_q)
      .setPosition(at[0] - _v.x, at[1] - _v.y, at[2] - _v.z)
      .premultiply(to[from]);
  });
}

export const BEASTS: Record<'elephant' | 'camel', () => Generator<void, THREE.BufferGeometry>> = {
  /* dressed for a wedding, its driver on its neck */
  *elephant() {
    const cloth = drape(ELEPHANT, -1.12, 0.8, 0.2),
      skull: Follow = (_x, _y, z) => [0, HEAD, smooth((z - 0.95) / 0.85)],
      l: Painted[] = [[limb(ELEPHANT, 60, 30, (u, v) => between(between(GREY, SHADE, 0.5 - Math.sin(v * TURN) * 0.75), PINK, (u - 0.86) * 0.8)), '', skull]];
    yield;
    l.push(
      // painted bands down the trunk
      [
        limb(
          TRUNK,
          44,
          14,
          (u, v) => {
            const k = u * 22,
              top = Math.sin(v * TURN) > 0.05;
            return top && u > 0.1 && u < 0.62 && Math.floor(k) % 3 === 0
              ? [SAFFRON, IVORY, '#e8517f'][Math.floor(k / 3) % 3]
              : between(GREY, PINK, 0.15 + Math.max(0, u - 0.5) * 0.7);
          },
          true,
        ),
        '',
        bends(TRUNK, PROBOSCIS, HEAD, 2),
      ],
    );
    yield;
    l.push(
      // the cloth: a border of gold and teal, gold thread in the field
      [
        sheet(
          cut(56, 12),
          cut(46, 10),
          cloth,
          (u, v) => {
            const e = Math.min(Math.min(u, 1 - u) * 2.35, Math.min(v, 1 - v) * 1.92);
            if (e < 0.06) return 'gold';
            if (e < 0.19) return Math.floor(u * 28 + 0.5) % 2 === Math.floor(v * 24) % 2 && e > 0.09 && e < 0.16 ? IVORY : TEAL;
            if (e < 0.235) return 'gold';
            if (e > 0.31 && e < 0.345) return SAFFRON;
            return CRIMSON;
          },
          true,
        ),
        '',
      ],
    );
    yield;
    // a sun in the middle of it, and stars around that
    const sun = (r: number, up: number, colour: string, points = 0) => patch(cloth, 0.5, 0.49, r * 0.41, r * 0.52, up, colour, points);
    l.push(sun(0.52, 0.015, 'gold', 14), sun(0.36, 0.03, TEAL), sun(0.3, 0.045, IVORY, 8), sun(0.13, 0.06, 'gold'));
    for (const [u, v] of [
      [0.27, 0.3],
      [0.27, 0.68],
      [0.73, 0.3],
      [0.73, 0.68],
      [0.5, 0.79],
      [0.5, 0.2],
    ])
      l.push(patch(cloth, u, v, 0.045, 0.057, 0.015, 'gold', 6));
    for (let i = 0; i <= 11; i++)
      for (const u of [0, 1]) {
        const [x, y, z] = cloth(u, i / 11);
        l.push([orb(x, y - 0.03, z, 0.055, 0.09, 0.055, 0, 5), i % 2 ? TEAL : 'gold']);
      }
    for (let i = 1; i < 8; i++) {
      const [x, y, z] = cloth(i / 8, 0);
      l.push([orb(x, y - 0.02, z - 0.03, 0.05, 0.07, 0.05, 0, 5), i % 2 ? TEAL : 'gold']);
    }
    yield;
    // a pointed cloth down its forehead
    const on = skin(ELEPHANT),
      [t0, t1] = [reach(ELEPHANT, 1.5), reach(ELEPHANT, 2.44)],
      brow = (u: number, v: number, up = 0): Triple =>
        on(t0 + (t1 - t0) * v, 0.25 - (0.5 - u) * 0.36 * (1 - 0.82 * v) * (0.4 + 0.6 * Math.min(1, v * 5)), 0.03 + up);
    for (const [g, colour] of [
      [sheet(cut(16, 5), cut(22, 6), brow, (u, v) => (Math.min(u, 1 - u) < 0.13 || v < 0.06 ? 'gold' : CRIMSON), true), ''],
      patch(brow, 0.5, 0.36, 0.3, 0.2, 0.012, IVORY, 6),
      patch(brow, 0.5, 0.36, 0.13, 0.085, 0.03, TEAL),
      [orb(...brow(0.5, 0.72), 0.05, 0.045, 0.05, 0, 6), 'gold'],
    ] as Painted[])
      l.push([g, colour, skull]);
    yield;
    for (const s of [-1, 1]) {
      const flaps: Follow = (x) => [HEAD, s > 0 ? EAR : EAR + 1, smooth((Math.abs(x) - 0.4) / 0.4)];
      // an ear: a fan from the side of the head, laid back
      const ear = (r: number, v: number): Triple => {
        const a = -0.62 + v * 2.5,
          R = (1.1 - 0.36 * Math.pow(Math.max(0, a - 0.35), 1.6) * 0.62 - 0.55 * Math.pow(Math.max(0, 0.05 - a), 1.25)) * r,
          x = R * Math.cos(a),
          b = R * Math.sin(a);
        return [s * (0.4 + x * 0.98), 2.1 - b * 0.42 - x * 0.16 + 0.035 * Math.sin(a * 6) * r * r, 1.74 - b * 0.9 - x * 0.1];
      };
      l.push([
        sheet(cut(12, 4), cut(26, 8), s > 0 ? ear : (r, v) => ear(r, 1 - v), (r) => between(between(SHADE, GREY, r * 1.5), PINK, (r - 0.45) * 1.7)),
        '',
        flaps,
      ]);
      // a flower painted on it
      const [fx, fy, fz] = ear(0.56, 0.44);
      for (let i = 0; i < 6; i++)
        l.push([
          orb(fx + Math.cos((i / 6) * TURN) * 0.115, fy + 0.03, fz + Math.sin((i / 6) * TURN) * 0.115, 0.06, 0.02, 0.06, 0, 5),
          i % 2 ? IVORY : '#ff7fa8',
          flaps,
        ]);
      l.push([orb(fx, fy + 0.035, fz, 0.06, 0.025, 0.06, 0, 5), 'gold', flaps]);
      // tusk, eye, legs
      const tusk: Ring[] = [
        [s * 0.25, 1.55, 2.3, 0.085, 0.085],
        [s * 0.35, 1.32, 2.66, 0.075, 0.075],
        [s * 0.38, 1.24, 2.95, 0.058, 0.058],
        [s * 0.31, 1.28, 3.2, 0.02, 0.02],
      ];
      l.push(
        [limb(tusk, 12, 8, (u) => (u > 0.42 && u < 0.56 ? 'gold' : '#fff6e2'), true), '', skull],
        [orb(s * 0.475, 2.02, 2.1, 0.05, 0.05, 0.06, 0, 6), '#160b20', skull],
      );
      for (const z of [0.88, -0.92])
        l.push(
          [
            limb(
              [
                [s * 0.44, 1.3, z, 0.3, 0.3],
                [s * 0.47, 0.6, z, 0.25, 0.25],
                [s * 0.48, 0.2, z + 0.01, 0.27, 0.27],
                [s * 0.48, 0.0, z + 0.02, 0.29, 0.29],
              ],
              8,
              12,
              (u) => (u > 0.6 && u < 0.75 ? 'gold' : between(GREY, SHADE, 0.6)),
              true,
            ),
            '',
          ],
          ...[-1, 0, 1].map((i): Painted => [orb(s * 0.48 + i * 0.13, 0.07, z + 0.27 - Math.abs(i) * 0.04, 0.05, 0.06, 0.03, 0, 4), IVORY]),
        );
    }
    yield;
    const tail = bends(TAIL, DOCK, 0, 9);
    l.push(
      [limb(TAIL, 12, 6, () => SHADE), '', tail],
      [orb(0.31, 0.74, -2.13, 0.06, 0.16, 0.09, 0, 6), '#2c2233', tail],
      ...placed(dressed(rider(), '#ff7a1a', '#fff8ea'), 1.36, 0, 2.28, 1.02),
    );
    yield;
    return yield* boned(l);
  },

  /* saddled, and looking round to see who is there */
  *camel() {
    const TAN = '#dfa862',
      DARK = '#a8743a',
      PALE = '#f3cf94',
      BODY: Ring[] = [
        [0, 1.74, -1.3, 0.03, 0.04],
        [0, 1.73, -1.2, 0.24, 0.28],
        [0, 1.72, -0.92, 0.38, 0.42],
        [0, 1.75, -0.4, 0.45, 0.47],
        [0, 1.75, 0.15, 0.47, 0.48],
        [0, 1.72, 0.62, 0.41, 0.46],
        [0, 1.7, 0.95, 0.29, 0.38],
        [0, 1.68, 1.14, 0.12, 0.2],
      ],
      FACE: Ring[] = [
        [0.5, 2.62, 2.0, 0.05, 0.06],
        [0.58, 2.65, 2.09, 0.145, 0.15],
        [0.72, 2.66, 2.24, 0.165, 0.165],
        [0.88, 2.6, 2.41, 0.13, 0.14],
        [1.03, 2.53, 2.57, 0.1, 0.11],
        [1.15, 2.48, 2.7, 0.108, 0.105],
        [1.22, 2.45, 2.78, 0.05, 0.05],
      ],
      hide = (_: number, v: number) => between(TAN, DARK, 0.42 - Math.sin(v * TURN) * 0.7),
      cloth = drape(BODY, -0.86, 0.62, 0.26),
      stripes = [TEAL, TEAL, IVORY, CRIMSON, CRIMSON, CRIMSON, SAFFRON],
      bows = bends(NECK, NAPE, 0, 1),
      looks: Follow = () => [NAPE.length, NAPE.length, 0],
      l: Painted[] = [
        [limb(BODY, 36, 22, hide), ''],
        [limb(NECK, 30, 14, (u, v) => between(hide(u, v), PALE, 0.15)), '', bows],
        [limb(FACE, 24, 14, (u, v) => (u > 0.8 ? between(DARK, TAN, 0.35) : between(hide(u, v), PALE, 0.35))), '', looks],
      ];
    yield;
    l.push(
      [
        sheet(
          cut(40, 10),
          cut(44, 10),
          cloth,
          (u, v) => {
            const e = Math.min(Math.min(u, 1 - u) * 1.9, Math.min(v, 1 - v) * 1.48);
            if (e < 0.07) return 'gold';
            return stripes[Math.floor(v * 21) % stripes.length];
          },
          true,
        ),
        '',
      ],
      // the hump, with the saddle round it
      [orb(0, 2.2, -0.12, 0.37, 0.44, 0.52, 0, 14), between(DARK, TAN, 0.25)],
      [orb(0, 2.34, -0.12, 0.27, 0.34, 0.38, 0, 12), between(DARK, TAN, 0.7)],
    );
    yield;
    const ring = (y: number, a: number, c: number, r: number, z: number) =>
      new THREE.TorusGeometry(1, r / a, 6, cut(30, 10))
        .rotateX(Math.PI / 2)
        .scale(a, a, c)
        .translate(0, y, z);
    l.push(
      [ring(2.22, 0.45, 0.6, 0.085, -0.12), CRIMSON],
      [ring(2.29, 0.43, 0.58, 0.028, -0.12), 'gold'],
      [bone([0, 2.2, 0.5], [0, 2.62, 0.56], 0.055, 0.04), 'gold'],
      [orb(0, 2.66, 0.56, 0.075, 0.075, 0.075, 0, 8), TEAL],
      [bone([0, 2.2, -0.74], [0, 2.52, -0.8], 0.05, 0.035), 'gold'],
      [orb(0, 2.56, -0.8, 0.06, 0.06, 0.06, 0, 8), TEAL],
    );
    for (let i = 0; i <= 8; i++)
      for (const u of [0, 1]) {
        const [x, y, z] = cloth(u, i / 8);
        l.push([orb(x, y - 0.03, z, 0.06, 0.09, 0.06, 0, 5), [CRIMSON, 'gold', TEAL][i % 3]]);
      }
    yield;
    // collars with woollen balls, and a halter
    const neck = skin(NECK),
      head = skin(FACE),
      collar = (u: number, wide: number, colour: string, balls: number): Painted[] => [
        [
          sheet(
            2,
            cut(18, 8),
            (a, v) => neck(u + (a - 0.5) * wide, v, 0.028),
            () => colour,
            true,
          ),
          '',
          bows,
        ],
        ...[...Array(balls).keys()].map((i): Painted => [
          orb(...neck(u, 0.02 + (i / (balls - 1)) * 0.46, 0.06), 0.05, 0.05, 0.05, 0, 5),
          i % 2 ? SAFFRON : '#e8517f',
          bows,
        ]),
      ];
    l.push(...collar(0.24, 0.09, CRIMSON, 0), ...collar(0.33, 0.05, SAFFRON, 6), ...collar(0.52, 0.07, TEAL, 5));
    for (const u of [0.32, 0.66])
      l.push([
        sheet(
          2,
          cut(14, 8),
          (a, v) => head(u + (a - 0.5) * 0.09, v, 0.02),
          () => CRIMSON,
          true,
        ),
        '',
        looks,
      ]);
    for (const s of [0, 0.5])
      l.push([
        sheet(
          4,
          2,
          (a, b) => head(0.32 + a * 0.34, s + (b - 0.5) * 0.09, 0.022),
          () => CRIMSON,
          true,
        ),
        '',
        looks,
      ]);
    for (const s of [-1, 1]) {
      const side = s > 0 ? 0.02 : 0.48,
        [ex, ey, ez] = head(0.4, side, 0),
        [ax, ay, az] = head(0.15, s > 0 ? 0.09 : 0.41, 0);
      l.push(
        [orb(ex, ey + 0.05, ez, 0.042, 0.045, 0.05, 0, 6), '#1b0f14', looks],
        [bone([ax, ay, az], [ax + s * 0.1 - 0.06, ay + 0.09, az - s * 0.09 - 0.05], 0.05, 0.012, 6), DARK, looks],
      );
      for (const z of [0.66, -0.78])
        l.push([
          limb(
            [
              [s * 0.24, 1.55, z, 0.17, 0.2],
              [s * 0.26, 0.86, z + 0.05, 0.085, 0.09],
              [s * 0.26, 0.74, z + 0.05, 0.095, 0.1],
              [s * 0.26, 0.14, z, 0.062, 0.065],
              [s * 0.26, 0.05, z + 0.02, 0.12, 0.14],
              [s * 0.26, 0.0, z + 0.02, 0.12, 0.14],
            ],
            12,
            9,
            (u) => between(TAN, DARK, 0.3 + u * 0.4),
          ),
          '',
        ]);
    }
    yield;
    const tail = bends(TASSEL, DOCK, 0, 6);
    l.push([limb(TASSEL, 10, 6, () => DARK), '', tail], [orb(-0.15, 1.18, -1.57, 0.05, 0.13, 0.07, 0, 5), '#4a2c18', tail]);
    return yield* boned(l);
  },
};
