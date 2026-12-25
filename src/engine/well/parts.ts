import * as THREE from 'three';
import { rgb } from './constants';

export type Triple = [number, number, number];
export type Part = [THREE.BufferGeometry, number];
/* turns about a line from side to side through (y, z), by so much with every step */
export type Joint = [swing: number, y: number, z: number];
export type Moves = Joint | number; // a number is how far it sways, for what hangs loose
/* the two bones of an animal that a point of it goes along with, and how much with the second */
export type Follow = (x: number, y: number, z: number) => [bone: number, next: number, share: number];
/* a colour, or one of the three that the light knows about: gold, skin and hair. Nothing at all for what brings its own (sheet) */
export type Painted = [THREE.BufferGeometry, string, Follow?];

const flatten = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g),
  cornersOf = (list: THREE.BufferGeometry[]) => list.reduce((n, g) => n + g.attributes.position.count, 0),
  shape = (of: Record<string, [Float32Array, number]>) => {
    const g = new THREE.BufferGeometry();
    for (const name in of) g.setAttribute(name, new THREE.BufferAttribute(...of[name]));
    return g;
  };
export const merge = (list: Part[]) => {
  const all = list.map(([g]) => flatten(g)),
    count = cornersOf(all),
    p = new Float32Array(count * 3),
    n = new Float32Array(count * 3),
    t = new Float32Array(count);
  let at = 0;
  all.forEach(({ attributes: { position, normal } }, i) => {
    p.set(position.array, at * 3);
    n.set(normal.array, at * 3);
    t.fill(list[i][1], at, (at += position.count));
  });
  return shape({ position: [p, 3], normal: [n, 3], tone: [t, 1], uv: [new Float32Array(count * 2), 2] });
};
/* what each part of a merged shape does as it moves (VWALK) */
export function jointed(g: THREE.BufferGeometry, list: [THREE.BufferGeometry, unknown, Moves?][]) {
  const p = g.attributes.position,
    joint = new Float32Array(p.count * 4);
  let i = 0;
  for (const [geo, , how] of list)
    for (const end = i + (geo.index ?? geo.attributes.position).count; i < end; i++)
      if (typeof how === 'number') joint[i * 4 + 3] = how * Math.max(0, Math.min(1, (0.98 - p.getY(i)) * 1.8));
      else if (how) joint.set(how, i * 4);
  g.setAttribute('joint', new THREE.BufferAttribute(joint, 4));
  return g;
}
/* the same for an animal, that has bones (VBEAST). What follows none of them stays with the body */
export function* boned(list: Painted[]): Generator<void, THREE.BufferGeometry> {
  const g = paint(list),
    p = g.attributes.position.array,
    bone = new Float32Array(p.length);
  yield;
  let i = 0;
  for (const [geo, , follow] of list)
    for (const end = i + (geo.index ?? geo.attributes.position).count * 3; i < end; i += 3)
      if (follow) [bone[i], bone[i + 1], bone[i + 2]] = follow(p[i], p[i + 1], p[i + 2]);
  return g.setAttribute('bone', new THREE.BufferAttribute(bone, 3));
}
/* How finely round things are cut: 1 for the drawings of the stone, less for what is only a shadow, or a shape in someone's way. */
let detail = 1;
export function roughly<T>(d: number, make: () => T): T {
  detail = d;
  const made = make();
  detail = 1;
  return made;
}
/* the same for what is made a piece at a time */
export function* slowly<T>(d: number, make: () => Generator<void, T>): Generator<void, T> {
  const work = make();
  for (;;) {
    const step = roughly(d, () => work.next());
    if (step.done) return step.value;
    yield;
  }
}
export const cut = (n: number, least: number) => Math.max(least, Math.round(n * detail));
export const lathe = (pts: [number, number][], seg = 18) =>
  new THREE.LatheGeometry(
    pts.map((p) => new THREE.Vector2(...p)),
    cut(seg, 6),
  );
/* a koi one unit long, seen from above: head towards +z. Tone 0 is the body, 1 the fins. */
export function koi() {
  const pos: number[] = [],
    tone: number[] = [],
    tri = (a: number[], b: number[], c: number[], t: number) => {
      pos.push(...a, ...b, ...c);
      tone.push(t, t, t);
    },
    N = 18,
    half = (t: number) => 0.15 * Math.sqrt(Math.max(0.02, Math.sin(Math.PI * Math.min(1, Math.pow(t, 0.62) * 0.97 + 0.02)))) * (1 - 0.25 * t),
    at = (t: number, s: number, y = 0.02) => [half(t) * s, y, 0.5 - t * 0.8];
  for (let i = 0; i < N; i++) {
    const a = i / N,
      b = (i + 1) / N;
    for (const s of [-1, 0]) {
      tri(at(a, s), at(b, s), at(b, s + 1), 0);
      tri(at(a, s), at(b, s + 1), at(a, s + 1), 0);
    }
  }
  for (const s of [-1, 1]) {
    tri([0, 0.01, -0.27], [s * 0.15, 0.01, -0.56], [s * 0.03, 0.01, -0.42], 1); // tail
    tri([s * 0.11, 0.01, 0.24], [s * 0.3, 0.01, 0.1], [s * 0.12, 0.01, 0.12], 1); // side fins
    tri([s * 0.09, 0.01, -0.04], [s * 0.18, 0.01, -0.14], [s * 0.07, 0.01, -0.12], 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 1));
  return g;
}
/* scalloped arch, bottom edge at y = b */
export function archPts(w: number, h: number, b: number, smooth = 12) {
  const s = new THREE.Shape(),
    rise = h * 0.3,
    y1 = b + h - rise,
    n = 5,
    P = (i: number) => {
      const t = i / n;
      return [(w / 2) * (1 - t), y1 + rise * Math.sin((Math.pow(t, 0.92) * Math.PI) / 2)];
    };
  s.moveTo(w / 2, b);
  s.lineTo(w / 2, y1);
  for (let i = 1; i <= n; i++) {
    const p = P(i - 1),
      q = P(i);
    s.quadraticCurveTo(p[0] - (p[0] - q[0]) * 0.1, q[1] + rise * 0.06, q[0], q[1]);
  }
  for (let i = n - 1; i >= 0; i--) {
    const p = P(i + 1),
      q = P(i);
    s.quadraticCurveTo(-(q[0] - (q[0] - p[0]) * 0.1), p[1] + rise * 0.06, -q[0], q[1]);
  }
  s.lineTo(-w / 2, b);
  return s.getPoints(smooth);
}

/* ---------- things people leave around a baori ----------
   All of them stand upright, y up, facing the water at +z. We see them from above, so their tops are what matters. */
const SHINE: Record<string, number> = { skin: 1, gold: 2, hair: 3 };
export const paint = (list: Painted[]) => {
  const all = list.map(([g]) => flatten(g)),
    count = cornersOf(all),
    p = new Float32Array(count * 3),
    n = new Float32Array(count * 3),
    c = new Float32Array(count * 3),
    t = new Float32Array(count);
  let at = 0;
  all.forEach(({ attributes: { position, normal, tone, aC } }, i) => {
    const hex = list[i][1],
      end = at + position.count;
    p.set(position.array, at * 3);
    n.set(normal.array, at * 3);
    if (aC) {
      t.set(tone.array, at);
      c.set(aC.array, at * 3);
    } else {
      const k = rgb(hex[0] === '#' ? hex : '#ffffff');
      t.fill(SHINE[hex] ?? 0, at, end);
      for (let v = at; v < end; v++) k.toArray(c, v * 3);
    }
    at = end;
  });
  return shape({ position: [p, 3], normal: [n, 3], tone: [t, 1], aC: [c, 3] });
};
/* A curved surface, given where each point of it is (u and v from 0 to 1) and its colour there. sharp: one colour to each little square, so that a border has a clean edge.
   Cloth and the like is lit from above; what closes round on itself is lit from outside. */
export function sheet(nu: number, nv: number, at: (u: number, v: number) => Triple, colour: (u: number, v: number) => string, sharp = false, closed = false) {
  const count = nu * nv * 6,
    p = new Float32Array(count * 3),
    n = new Float32Array(count * 3),
    c = new Float32Array(count * 3),
    t = new Float32Array(count),
    known = new Map<string, THREE.Vector3>(),
    shade = (hex: string) => known.get(hex) ?? known.set(hex, rgb(hex[0] === '#' ? hex : '#ffffff')).get(hex)!,
    row = nv + 3, // with one more all the way round, to tell which way the edges lean
    grid: Triple[] = [],
    out: Triple[] = [],
    tints: string[] = [];
  for (let i = -1; i <= nu + 1; i++) for (let j = -1; j <= nv + 1; j++) grid.push(at(i / nu, j / nv));
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const o = (i + 1) * row + j + 1,
        [u0, u1, v0, v1] = [grid[o - row], grid[o + row], grid[o - 1], grid[o + 1]],
        [ax, ay, az] = [u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]],
        [bx, by, bz] = [v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]],
        x = by * az - bz * ay,
        y = bz * ax - bx * az,
        z = bx * ay - by * ax,
        size = Math.hypot(x, y, z) * (!closed && y < 0 ? -1 : 1) || 1;
      out.push([x / size, y / size, z / size]);
      if (!sharp) tints.push(colour(i / nu, j / nv));
    }
  let v = 0;
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const own = sharp ? colour((i + 0.5) / nu, (j + 0.5) / nv) : '';
      for (const corner of [0, 1, 2, 1, 3, 2]) {
        const a = i + (corner >> 1),
          b = j + (corner & 1),
          k = a * (nv + 1) + b,
          hex = own || tints[k];
        p.set(grid[(a + 1) * row + b + 1], v * 3);
        n.set(out[k], v * 3);
        shade(hex).toArray(c, v * 3);
        t[v++] = SHINE[hex] ?? 0;
      }
    }
  return shape({ position: [p, 3], normal: [n, 3], tone: [t, 1], aC: [c, 3] });
}
/* where two colours meet */
export const between = (a: string, b: string, k: number) =>
  '#' +
  rgb(a)
    .lerp(rgb(b), Math.max(0, Math.min(1, k)))
    .toArray()
    .map((x) =>
      Math.round(x * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
export const orb = (x: number, y: number, z: number, a: number, b: number, c: number, rz = 0, seg = 12) =>
    new THREE.SphereGeometry(1, cut(seg * 1.5, 5), cut(Math.max(6, seg), 3)).scale(a, b, c).rotateZ(rz).translate(x, y, z),
  rod = (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, z = 0) => {
    const d = Math.hypot(x1 - x0, y1 - y0);
    return new THREE.CylinderGeometry(r1, r0, d, cut(12, 4)).rotateZ(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2).translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  };
const _y = new THREE.Vector3(0, 1, 0);
/* a length of arm, leg, stem or neck */
export const bone = (a: Triple, b: Triple, r0: number, r1: number, seg = 7) => {
  const p = new THREE.Vector3(...a),
    d = new THREE.Vector3(...b).sub(p),
    len = d.length();
  return new THREE.CylinderGeometry(r1, r0, len, cut(seg, 4))
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_y, d.normalize()))
    .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
};
const ring = (y: number, a: number, c: number, r: number, z = 0, seg = 28) =>
    new THREE.TorusGeometry(1, r / a, 5, cut(seg, 10))
      .rotateX(Math.PI / 2)
      .scale(a, a, c)
      .translate(0, y, z),
  disc = (x: number, y: number, z: number, r: number) => new THREE.CircleGeometry(r, cut(18, 8)).rotateX(-Math.PI / 2).translate(x, y, z),
  jar = (x: number, y: number, z: number, r: number, clay: string, band: string, full: string): Painted[] => [
    [
      lathe(
        [
          [0, 0],
          [0.55, 0.04],
          [0.93, 0.4],
          [1, 0.72],
          [0.86, 1.06],
          [0.6, 1.24],
          [0.56, 1.34],
          [0.78, 1.48],
          [0.64, 1.5],
          [0.6, 1.4],
        ],
        22,
      )
        .scale(r, r, r)
        .translate(x, y, z),
      clay,
    ],
    [new THREE.CylinderGeometry(0.985 * r, 1.012 * r, 0.13 * r, 22, 1, true).translate(x, y + 0.78 * r, z), band],
    [new THREE.CylinderGeometry(0.76 * r, 0.85 * r, 0.08 * r, 22, 1, true).translate(x, y + 1.13 * r, z), band],
    [disc(x, y + 1.4 * r, z, 0.62 * r), full],
  ],
  /* a flat basket, heaped with flowers */
  heap = (x: number, y: number, z: number, r: number, a: string, b: string): Painted[] => {
    const l: Painted[] = [
      [
        lathe(
          [
            [0.6, 0],
            [0.94, 0.28],
            [1.04, 0.42],
            [0.92, 0.42],
          ],
          20,
        )
          .scale(r, r, r)
          .translate(x, y, z),
        '#a8632c',
      ],
    ];
    for (let i = 0; i < 19; i++) {
      const t = i * 2.39996,
        d = Math.sqrt(i / 19) * 0.86;
      l.push([orb(x + Math.cos(t) * d * r, y + (0.66 - d * d * 0.3) * r, z + Math.sin(t) * d * r, 0.21 * r, 0.15 * r, 0.21 * r, 0, 6), i % 3 ? a : b]);
    }
    return l;
  };
/* cloth on the ground, with a border at both ends */
const rug = (x0: number, x1: number, z0: number, z1: number, colour: string, light: string): Painted => {
  const N = Math.round((x1 - x0) * 16),
    ends = [light, colour, light, light, '#e8517f', light];
  return [
    sheet(
      N,
      1,
      (u, v) => [x1 + (x0 - x1) * u, 0.035, z0 + (z1 - z0) * v],
      (u) => ends[Math.floor(Math.min(u, 1 - u) * N)] ?? (Math.floor(u * N) % 8 === 4 ? between(colour, light, 0.35) : colour),
      true,
    ),
    '',
  ];
};
/* how much higher the second of the steps is than the first: the smaller things stand there */
const STEP = 0.267;
export const THINGS = {
  pots: () =>
    paint([
      ...jar(0, 0, 0, 0.36, '#d2622f', '#ffe3bd', '#1b8fa0'),
      ...jar(-0.63, STEP, 0.02, 0.25, '#e9a43a', '#b3361f', '#3a1230'),
      ...jar(0.6, STEP, 0.03, 0.22, '#1b9c9a', '#ffe3bd', '#1b8fa0'),
    ]),
  flowers: () =>
    paint([
      ...heap(-0.02, 0, 0.02, 0.37, '#ff9a1c', '#ffd23f'),
      ...heap(-0.62, STEP, 0, 0.26, '#ff4f8f', '#ffb9d6'),
      ...heap(0.6, STEP, 0.02, 0.25, '#fff4e6', '#ffe3a8'),
    ]),
  plant() {
    const l: Painted[] = [
      ...jar(0, 0, 0, 0.31, '#d2622f', '#ffe3bd', '#2a1420'),
      // leaves, whorl upon whorl
      ...[0, 1, 2].flatMap((w) =>
        [...Array(8 - w * 2).keys()].map((i): Painted => {
          const a = ((i + w * 0.5) / (8 - w * 2)) * Math.PI * 2 + w,
            up = 0.25 + w * 0.42,
            len = 0.33 - w * 0.03;
          return [
            new THREE.SphereGeometry(1, cut(8, 5), cut(6, 4))
              .scale(0.13, 0.035, len)
              .translate(0, 0, len * 0.95)
              .rotateX(-up)
              .rotateY(a)
              .translate(0, 0.5 + w * 0.07, 0),
            ['#1f7d48', '#2f9a52', '#49b862'][(w + i) % 3],
          ];
        }),
      ),
    ];
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        d = i ? 0.2 + (i % 3) * 0.12 : 0;
      l.push([orb(Math.cos(a) * d, 0.98 - d * 0.62, Math.sin(a) * d, 0.09, 0.07, 0.09, 0, 6), i % 2 ? '#ff4f8f' : '#ffb01f']);
    }
    return paint(l);
  },
  peacock() {
    const l: Painted[] = [];
    for (let r = 0; r < 2; r++)
      for (let i = 0; i <= 12 - r * 2; i++) {
        const a = Math.PI * (0.04 + (0.92 * i) / (12 - r * 2)),
          R = 2.05 - r * 0.62,
          x = Math.cos(a) * R,
          y = 0.72 + Math.sin(a) * R;
        l.push(
          [orb(Math.cos(a) * R * 0.55, 0.72 + Math.sin(a) * R * 0.55, -0.18 + r * 0.06, 0.13, R * 0.5, 0.04, a - Math.PI / 2, 8), r ? '#1fa37c' : '#128063'],
          [orb(x, y, -0.12 + r * 0.08, 0.24, 0.3, 0.05, a - Math.PI / 2, 10), '#e7b43a'],
          [orb(x, y, -0.07 + r * 0.08, 0.155, 0.2, 0.05, a - Math.PI / 2, 8), '#17a0a8'],
          [orb(x, y - 0.02, -0.03 + r * 0.08, 0.08, 0.11, 0.05, a - Math.PI / 2, 8), '#2a2f9e'],
        );
      }
    l.push(
      [orb(0, 0.7, 0.18, 0.4, 0.5, 0.34), '#1f4fd0'],
      [rod(0, 0.95, 0.1, 1.62, 0.2, 0.12, 0.25), '#2a63e6'],
      [orb(0.13, 1.72, 0.27, 0.19, 0.18, 0.17), '#2a63e6'],
      [rod(0.28, 1.72, 0.5, 1.66, 0.07, 0.01, 0.28), '#f2a33a'],
      [orb(0.19, 1.76, 0.43, 0.035, 0.035, 0.03, 0, 6), '#160b2a'],
      [rod(-0.12, 0.25, -0.12, 0, 0.04, 0.04, 0.2), '#f2a33a'],
      [rod(0.14, 0.25, 0.14, 0, 0.04, 0.04, 0.2), '#f2a33a'],
    );
    for (const d of [-0.1, 0, 0.1])
      l.push([rod(0.11, 1.86, 0.11 + d, 2.1, 0.015, 0.012, 0.25), '#17a0a8'], [orb(0.11 + d, 2.13, 0.25, 0.045, 0.045, 0.04, 0, 6), '#e7b43a']);
    return paint(l);
  },
  /* A big umbrella of stitched cloth on a pole, seen from above: eight panels drawn tight between its ribs, a border, and gold at the end of every rib */
  parasol(cloth: string, light: string, band: string) {
    const RIBS = 8,
      R = 1.2,
      TOP = 2.75,
      around = (v: number) => Math.abs(Math.sin(v * Math.PI * RIBS)), // 0 on a rib, 1 half way to the next
      at = (u: number, v: number): Triple => {
        const s = around(v),
          r = Math.abs(u),
          d = R * u * (1 - 0.075 * s * r * r);
        return [Math.sin(v * Math.PI * 2) * d, TOP - 0.62 * Math.pow(r, 1.55) - 0.085 * s * r, Math.cos(v * Math.PI * 2) * d];
      },
      l: Painted[] = [
        [
          sheet(
            cut(26, 8),
            cut(8, 2) * RIBS,
            at,
            (u, v) => {
              const panel = Math.floor(v * RIBS) % 2 ? cloth : light,
                s = around(v);
              if (u > 0.955) return 'gold';
              if (u > 0.77) return u > 0.9 || u < 0.8 ? between(band, '#000000', 0.18) : s > 0.55 && u < 0.88 && u > 0.82 ? '#fff1dc' : band;
              if (u > 0.735) return 'gold';
              if (u < 0.15) return band;
              if (u < 0.19) return 'gold';
              return s < 0.13 ? between(panel, '#3a1020', 0.28) : panel;
            },
            true,
          ),
          '',
        ],
        [bone([0, 0, 0], [0, TOP, 0], 0.055, 0.05, 8), '#8a5a2c'],
        [new THREE.CylinderGeometry(0.03, 0.09, 0.12, cut(10, 5)).translate(0, TOP + 0.05, 0), 'gold'],
        [orb(0, TOP + 0.16, 0, 0.085, 0.1, 0.085, 0, 8), 'gold'],
      ];
    for (let i = 0; i < RIBS; i++) {
      const [x, y, z] = at(1.015, i / RIBS);
      l.push([orb(x, y - 0.03, z, 0.07, 0.08, 0.07, 0, 6), 'gold']);
    }
    return paint(l);
  },
  /* a woven mat to sit on */
  mat: () => paint([rug(-1.05, 1.05, -0.8, 0.8, '#1a7f86', '#ffe0ac')]),
  /* and a longer one with somebody's flowers on it, for sale */
  stall: () =>
    paint([
      rug(-1.75, 1.85, -0.7, 0.75, '#b3223f', '#ffd9a0'),
      ...heap(1.42, 0.03, 0.34, 0.34, '#ff9a1c', '#ffd23f'),
      ...heap(1.42, 0.03, -0.33, 0.27, '#fff4e6', '#ffe3a8'),
      ...heap(0.84, 0.03, 0.44, 0.27, '#ff4f8f', '#ffb9d6'),
      ...heap(0.24, 0.03, 0.46, 0.26, '#ff7a1a', '#ffb01f'),
    ]),
  /* sugar cane and leaves, cut for the animals */
  cane() {
    const l: Painted[] = [],
      wild = (i: number) => (Math.sin(i * 91.7) * 43758.5) % 1;
    for (let i = 0; i < 17; i++) {
      const x = ((i % 6) - 2.5) * 0.115 + wild(i) * 0.05,
        y = 0.06 + Math.floor(i / 6) * 0.1,
        turn = wild(i + 40) * 0.16,
        len = 0.78 + wild(i + 9) * 0.2;
      l.push([bone([x - turn, y, -len], [x + turn, y, len * 0.7], 0.052, 0.045, 6), ['#a8b64a', '#c6c45a', '#8fa53c'][i % 3]]);
    }
    for (let i = 0; i < 20; i++) {
      const a = wild(i + 70) * 1.1,
        up = 0.22 + (i % 4) * 0.05,
        len = 0.42 + Math.abs(wild(i + 3)) * 0.3;
      l.push([
        new THREE.SphereGeometry(1, cut(6, 4), cut(6, 3))
          .scale(0.06, 0.02, len)
          .translate(0, 0, len * 0.8)
          .rotateX(-0.22 - (i % 3) * 0.1)
          .rotateY(a)
          .translate(((i % 5) - 2) * 0.09, up, 0.42),
        ['#2f9a52', '#49b862', '#6cc85a', '#1f7d48'][i % 4],
      ]);
    }
    l.push([new THREE.BoxGeometry(0.78, 0.36, 0.09).translate(0, 0.15, -0.28), '#b3223f']);
    return paint(l);
  },
  bead() {
    return paint([[new THREE.SphereGeometry(1, 9, 6).scale(1, 1, 0.8), '#ffffff']]);
  },
  lotus() {
    const l: Painted[] = [],
      pad = (x: number, z: number, r: number, a: number, c: string) =>
        l.push(
          [new THREE.CircleGeometry(r, 22, a, Math.PI * 1.82).rotateX(-Math.PI / 2).translate(x, 0.03, z), c],
          [new THREE.CircleGeometry(r * 0.82, 22, a, Math.PI * 1.82).rotateX(-Math.PI / 2).translate(x, 0.045, z), '#3aa869'],
        );
    pad(-0.95, 0.35, 0.95, 0.6, '#1f7d48');
    pad(0.85, 0.75, 0.72, 2.6, '#1f7d48');
    pad(0.45, -0.95, 0.6, 4.4, '#1f7d48');
    const petal = (R: number, n: number, len: number, h: number, c: string, o: number) => {
      for (let i = 0; i < n; i++) {
        const a = ((i + o) / n) * Math.PI * 2;
        l.push([
          new THREE.SphereGeometry(1, 8, 6)
            .scale(0.17, 0.07, len)
            .rotateX(-h)
            .translate(0, 0.16 + h * 0.22, R)
            .rotateY(a)
            .translate(0.05, 0, 0),
          c,
        ]);
      }
    };
    petal(0.48, 9, 0.44, 0.3, '#ff8fbd', 0);
    petal(0.32, 8, 0.36, 0.65, '#ffb9d6', 0.5);
    petal(0.17, 6, 0.26, 1.0, '#ffe0ee', 0);
    l.push([new THREE.SphereGeometry(0.13, 8, 6).translate(0.05, 0.34, 0), '#ffc93c']);
    return paint(l);
  },
  /* folded from a sheet of paper: a pointed hull, open to us, and the peak in the middle of it */
  boat() {
    const face = (...p: Triple[]) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
        g.computeVertexNormals();
        const n = g.attributes.normal; // the light falls on it from above, inside and out
        for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
        return g;
      },
      l: Painted[] = [];
    for (const z of [-1, 1])
      for (const x of [-1, 1]) {
        const bow: Triple = [x * 1.12, 0.46, 0],
          side: Triple = [0, 0.34, z * 0.5],
          half: Triple = [x * 0.56, 0.38, z * 0.36],
          keel: Triple = [x * 0.62, 0.02, 0],
          mid: Triple = [0, 0.02, z * 0.12],
          foot: Triple = [x * 0.5, 0.16, 0],
          top: Triple = [0, 0.98, 0],
          fold: Triple = [0, 0.2, z * 0.3];
        l.push(
          [face(bow, half, keel), '#fff8ee'],
          [face(half, side, mid), z > 0 ? '#ffe9d6' : '#fff3e4'],
          [face(half, mid, keel), z > 0 ? '#ffe9d6' : '#fff3e4'],
          [face(foot, fold, top), x * z > 0 ? '#ff8fae' : '#ffb9cb'],
          // the rim, folded over
          [face(bow, half, [x * 0.55, 0.385, z * 0.29]), '#ff6f96'],
          [face(half, side, [0, 0.345, z * 0.42]), '#ff6f96'],
          [face(half, [0, 0.345, z * 0.42], [x * 0.55, 0.385, z * 0.29]), '#ff6f96'],
        );
      }
    return paint(l);
  },
  bird() {
    return paint([
      [orb(0, 0, 0, 0.13, 0.11, 0.42, 0, 10), '#37c46a'],
      [orb(0, 0.03, 0.44, 0.11, 0.11, 0.13, 0, 8), '#37c46a'],
      [new THREE.ConeGeometry(0.05, 0.16, 6).rotateX(Math.PI / 2).translate(0, 0.01, 0.6), '#ff4f4f'],
      [orb(0, 0, -0.62, 0.06, 0.03, 0.4, 0, 8), '#1f9ad0'],
      [orb(0, 0.06, 0.33, 0.115, 0.05, 0.05, 0, 8), '#ff6f91'],
    ]);
  },
  wing() {
    return paint([
      [orb(0.36, 0, 0.02, 0.38, 0.025, 0.17, 0, 8), '#2aa85a'],
      [orb(0.62, 0, -0.06, 0.22, 0.02, 0.11, 0, 8), '#1f9ad0'],
    ]);
  },
};
