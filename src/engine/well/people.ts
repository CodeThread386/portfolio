import * as THREE from 'three';
import { bone, jointed, lathe, merge, orb, type Joint, type Moves, type Triple } from './parts';

/* ---------- the people ----------
   We look down on them, so what tells you it is a person is what shows from there: the head and what is on it, the shoulders, an arm going forward with the opposite foot, and whatever they carry.
   y is up, they face +z with their left at +x, and stand about 1.4 tall.
   Tones: 0 their own silk, 1 skin, 2 brass and gold thread, 3 hair, 4 their second cloth, 5 white, 6 marigold, 7 the dark inside of a pot, 8 leather. */
export type Piece = [THREE.BufferGeometry, number, Moves?];
type Station = [Triple, Triple];

const LEG: Joint = [0.46, 0.6, 0],
  ARM: Joint = [0.6, 0.97, 0],
  HEM: Joint = [0, 0.6, 0], // cloth that a stride pulls out
  SHIN: Joint = [0.3, 0.07, 0.36],
  both = ([s, y, z]: Joint, side: number): Joint => [s * side, y, z];

const gather = (list: Piece[]) => jointed(merge(list.map(([g, tone]) => [g, tone])), list),
  dot = (x: number, y: number, z: number, r: number, seg = 6) => orb(x, y, z, r, r, r, 0, seg),
  flat = (g: THREE.BufferGeometry, k: number) => g.scale(1, 1, k);

/* a length of cloth, from one pair of edges to the next, with a gold border down both sides */
function cloth(at: Station[], sway?: number, border = 0.16, tone = 0): Piece[] {
  const strip = (from: number, to: number) => {
    const p: number[] = [],
      side = ([a, b]: Station, k: number): Triple => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    for (let i = 1; i < at.length; i++) {
      const a = side(at[i - 1], from),
        b = side(at[i - 1], to),
        c = side(at[i], from),
        d = side(at[i], to);
      p.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    // lit from outside, whichever way it was laid
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++)
      if (n.getX(i) * p[i * 3] + n.getY(i) * (p[i * 3 + 1] - 0.8) + n.getZ(i) * p[i * 3 + 2] < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    return g;
  };
  return [
    [strip(border, 1 - border), tone, sway],
    [strip(0, border), 2, sway],
    [strip(1 - border, 1), 2, sway],
  ];
}

/* ---------- heads ---------- */
const face = (y = 0): Piece[] => [
    [bone([0, 1.0 + y, -0.01], [0, 1.12 + y, 0], 0.058, 0.055), 1],
    [orb(0, 1.195 + y, 0.028, 0.122, 0.145, 0.135, 0, 9), 1],
    [orb(0, 1.18 + y, 0.166, 0.024, 0.03, 0.03, 0, 4), 1],
  ],
  // two halves, so that there is a parting between them
  hair = (y = 0): Piece[] => [-1, 1].map((s): Piece => [orb(s * 0.042, 1.235 + y, -0.035, 0.106, 0.142, 0.15, 0, 9), 3]),
  bun = (y = 0): Piece[] => [
    [dot(0, 1.21 + y, -0.215, 0.085, 7), 3],
    [new THREE.TorusGeometry(0.082, 0.03, 5, 12).translate(0, 1.21 + y, -0.2), 5],
  ],
  braid = (y = 0, low = 0.5): Piece[] => [
    ...[0, 1, 2, 3, 4, 5].map((i): Piece => [
      orb(0, 1.14 + y - ((1.14 - low) * i) / 5, -0.165 - Math.min(i, 2) * 0.022, 0.056 - i * 0.004, 0.085, 0.05, 0, 5),
      3,
      0.05,
    ]),
    [dot(0, low - 0.06 + y, -0.21, 0.04, 4), 2, 0.05],
    // jasmine
    ...[-2, -1, 0, 1, 2].map((i): Piece => [dot(Math.sin(i * 0.42) * 0.135, 1.2 + y + Math.abs(i) * 0.02, -0.035 - Math.cos(i * 0.42) * 0.14, 0.034, 4), 5]),
  ],
  turban = (y = 0): Piece[] => {
    const l: Piece[] = [[orb(0, 1.315 + y, -0.005, 0.12, 0.1, 0.125, 0, 8), 0]];
    // wound of two cloths, so it shows as stripes going round
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 8; i++)
        l.push([
          new THREE.TorusGeometry(0.122 - j * 0.03, 0.052 - j * 0.004, 5, 3, Math.PI / 4 + 0.02)
            .rotateZ((i + j * 0.5) * (Math.PI / 4))
            .rotateX(-Math.PI / 2 + (j ? -0.16 : 0.12))
            .translate(0, 1.262 + y + j * 0.075, -0.008),
          (i + j) % 2 ? 0 : 2,
        ]);
    return l;
  };

/* ---------- bodies ---------- */
const chest = (tone: number, broad = 1): Piece => [
    flat(
      lathe(
        [
          [0.13, 0.58],
          [0.145, 0.66],
          [0.17 * broad, 0.8],
          [0.212 * broad, 0.92],
          [0.215 * broad, 0.98],
          [0.17 * broad, 1.035],
          [0.06, 1.075],
        ],
        14,
      ),
      0.64,
    ),
    tone,
  ],
  /* one arm: down to the elbow in its sleeve, bare from there, a bangle at the wrist */
  arm = (side: number, elbow: Triple, hand: Triple, sleeve: number, swing: boolean, long = false): Piece[] => {
    const at: Triple = [side * 0.205, 0.975, 0],
      how = swing ? both(ARM, -side) : undefined,
      w = (k: number): Triple => [elbow[0] + (hand[0] - elbow[0]) * k, elbow[1] + (hand[1] - elbow[1]) * k, elbow[2] + (hand[2] - elbow[2]) * k];
    return [
      [dot(...at, 0.066), sleeve, how],
      [bone(at, elbow, 0.062, 0.05), sleeve, how],
      [dot(...elbow, 0.05, 5), long ? sleeve : 1, how],
      [bone(elbow, hand, 0.046, 0.036), long ? sleeve : 1, how],
      [bone(w(0.72), w(0.86), 0.05, 0.05), 2, how],
      [dot(...hand, 0.047, 5), 1, how],
    ];
  },
  loose = (side: number, sleeve: number, long = false) => arm(side, [side * 0.268, 0.77, -0.02], [side * 0.262, 0.56, 0.07], sleeve, true, long),
  foot = (side: number, tone = 1): Piece => [orb(side * 0.085, 0.045, 0.045, 0.052, 0.045, 0.115, 0, 5), tone, both(LEG, side)],
  skirt = (): Piece[] => {
    const at: [number, number][] = [
        [0.222, 0.035],
        [0.205, 0.2],
        [0.185, 0.42],
        [0.172, 0.54],
        [0.14, 0.64],
      ],
      g = lathe(at, 20),
      p = g.attributes.position;
    // gathered into pleats
    for (let i = 0; i < p.count; i++) {
      const k = 1 + 0.06 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 10) * Math.max(0, 1 - p.getY(i) / 0.62);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return [
      [flat(g, 0.9), 0, HEM],
      [
        flat(
          lathe(
            [
              [0.232, 0.02],
              [0.236, 0.06],
              [0.22, 0.1],
            ],
            16,
          ),
          0.9,
        ),
        2,
        HEM,
      ],
    ];
  },
  /* the end of a sari: up from the waist, over the left shoulder and down the back */
  sari = (): Piece[] => [
    ...cloth([
      [
        [-0.16, 0.7, 0.085],
        [-0.075, 0.6, 0.118],
      ],
      [
        [-0.06, 0.86, 0.135],
        [0.05, 0.75, 0.138],
      ],
      [
        [0.045, 1.0, 0.115],
        [0.165, 0.9, 0.13],
      ],
      [
        [0.062, 1.092, 0.01],
        [0.222, 1.035, 0.01],
      ],
      [
        [0.05, 1.0, -0.128],
        [0.215, 0.95, -0.105],
      ],
    ]),
    ...cloth(
      [
        [
          [0.05, 1.0, -0.128],
          [0.215, 0.95, -0.105],
        ],
        [
          [0.035, 0.78, -0.175],
          [0.215, 0.76, -0.15],
        ],
        [
          [0.02, 0.5, -0.25],
          [0.225, 0.5, -0.225],
        ],
        [
          [0.0, 0.3, -0.335],
          [0.235, 0.3, -0.31],
        ],
      ],
      0.05,
    ),
  ],
  /* a brass pot, its mouth open to us */
  pot = (x: number, y: number, z: number, r: number): Piece[] => [
    [
      lathe(
        [
          [0, 0],
          [0.55, 0.06],
          [0.95, 0.42],
          [1, 0.75],
          [0.82, 1.16],
          [0.46, 1.36],
          [0.42, 1.5],
          [0.62, 1.66],
          [0.5, 1.68],
        ],
        16,
      )
        .scale(r, r, r)
        .translate(x, y, z),
      2,
    ],
    [new THREE.CircleGeometry(0.52 * r, 12).rotateX(-Math.PI / 2).translate(x, y + 1.62 * r, z), 7],
  ],
  basket = (x: number, y: number, z: number, r: number): Piece[] => {
    const l: Piece[] = [
      [
        lathe(
          [
            [0.55, 0],
            [0.9, 0.3],
            [1.05, 0.52],
            [0.92, 0.5],
          ],
          14,
        )
          .scale(r, r, r)
          .translate(x, y, z),
        8,
      ],
    ];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        d = i ? 0.24 + 0.36 * (i > 4 ? 1 : 0.2 + (i % 2) * 0.55) : 0;
      l.push([orb(x + Math.cos(a) * d * r, y + (0.62 - d * 0.18) * r, z + Math.sin(a) * d * r, r * 0.3, r * 0.22, r * 0.3, 0, 5), i % 3 === 1 ? 2 : 6]);
    }
    return l;
  };

/* sitting down: the seat at y = 0, the knees over the edge and the feet hanging */
const down = (list: Piece[], by: number): Piece[] => list.map(([g, tone, how]) => [g.translate(0, -by, 0), tone, typeof how === 'number' ? how : undefined]);
const shins = (tone: number): Piece[] =>
  [-1, 1].flatMap((s): Piece[] => [
    [bone([s * 0.085, 0.07, 0.34], [s * 0.09, -0.2, 0.385], 0.062, 0.05), tone, both(SHIN, s)],
    [bone([s * 0.09, -0.19, 0.385], [s * 0.09, -0.34, 0.4], 0.04, 0.036), 1, both(SHIN, s)],
    [orb(s * 0.09, -0.36, 0.45, 0.045, 0.04, 0.1, 0, 5), 1, both(SHIN, s)],
  ]);

/* one who sits astride, the seat at y = 0 */
export const rider = (): Piece[] => [
  ...down(
    [
      chest(4, 1.1),
      ...face(),
      [dot(0, 1.2, -0.07, 0.118, 7), 3],
      ...turban(),
      ...arm(1, [0.3, 0.78, 0.1], [0.15, 0.72, 0.34], 4, false, true),
      ...arm(-1, [-0.3, 0.78, 0.1], [-0.15, 0.72, 0.34], 4, false, true),
    ],
    0.56,
  ),
  ...[-1, 1].flatMap((s): Piece[] => [
    [bone([s * 0.09, 0.05, 0.0], [s * 0.36, -0.06, 0.2], 0.1, 0.075), 5],
    [bone([s * 0.36, -0.06, 0.2], [s * 0.42, -0.36, 0.06], 0.07, 0.05), 5],
    [orb(s * 0.42, -0.4, 0.12, 0.045, 0.04, 0.1, 0, 5), 1],
  ]),
];
export const PEOPLE = {
  /* a pot of water on her hip, one arm round it */
  carrier: () =>
    gather([
      ...skirt(),
      chest(4),
      ...sari(),
      ...face(),
      ...hair(),
      ...bun(),
      ...loose(1, 4),
      ...pot(-0.335, 0.52, 0.03, 0.17),
      ...arm(-1, [-0.44, 0.86, -0.08], [-0.45, 0.76, 0.14], 4, false),
      foot(1),
      foot(-1),
    ]),
  /* marigolds for the evening, held in both hands */
  garlander: () =>
    gather([
      ...skirt(),
      chest(4),
      ...sari(),
      ...face(),
      ...hair(),
      ...braid(),
      ...arm(1, [0.27, 0.8, 0.1], [0.17, 0.78, 0.29], 4, false),
      ...arm(-1, [-0.27, 0.8, 0.1], [-0.17, 0.78, 0.29], 4, false),
      ...basket(0, 0.74, 0.37, 0.2),
      foot(1),
      foot(-1),
    ]),
  /* a pot on her head, steadied with one hand */
  balancer: () =>
    gather([
      ...skirt(),
      chest(4),
      ...sari(),
      ...face(),
      ...hair(),
      ...bun(),
      [new THREE.TorusGeometry(0.075, 0.028, 5, 12).rotateX(Math.PI / 2).translate(0, 1.375, -0.01), 6],
      ...pot(0, 1.375, -0.01, 0.145),
      ...loose(1, 4),
      ...arm(-1, [-0.36, 1.16, 0.05], [-0.16, 1.45, 0.03], 4, false),
      foot(1),
      foot(-1),
    ]),
  /* a long shirt, a wound turban, and a shawl over one shoulder */
  gentleman: () =>
    gather([
      [
        flat(
          lathe(
            [
              [0.2, 0.33],
              [0.182, 0.5],
              [0.16, 0.64],
            ],
            14,
          ),
          0.82,
        ),
        4,
        HEM,
      ],
      chest(4, 1.1),
      ...cloth(
        [
          [
            [0.075, 0.62, 0.13],
            [0.195, 0.62, 0.105],
          ],
          [
            [0.07, 0.93, 0.15],
            [0.205, 0.92, 0.12],
          ],
          [
            [0.072, 1.085, 0.01],
            [0.222, 1.04, 0.01],
          ],
          [
            [0.07, 0.93, -0.15],
            [0.205, 0.92, -0.12],
          ],
          [
            [0.075, 0.58, -0.185],
            [0.205, 0.58, -0.165],
          ],
        ],
        undefined,
        0.18,
      ),
      ...face(),
      [dot(0, 1.2, -0.07, 0.118, 7), 3],
      ...turban(),
      // its loose end
      ...cloth(
        [
          [
            [-0.05, 1.29, -0.13],
            [0.05, 1.29, -0.13],
          ],
          [
            [-0.065, 1.08, -0.19],
            [0.06, 1.08, -0.19],
          ],
          [
            [-0.08, 0.8, -0.215],
            [0.05, 0.8, -0.215],
          ],
        ],
        0.05,
      ),
      ...loose(1, 4, true),
      ...loose(-1, 4, true),
      ...[-1, 1].flatMap((s): Piece[] => [[bone([s * 0.08, 0.56, 0], [s * 0.085, 0.09, -0.005], 0.082, 0.056), 5, both(LEG, s)], foot(s, 8)]),
    ]),
  /* bare arms, short trousers, a big head */
  child: () =>
    gather([
      chest(0, 0.94),
      [
        flat(
          lathe(
            [
              [0.175, 0.42],
              [0.165, 0.52],
              [0.145, 0.62],
            ],
            12,
          ),
          0.8,
        ),
        0,
        HEM,
      ],
      [orb(0, 1.225, 0.028, 0.142, 0.16, 0.152, 0, 9), 1],
      [orb(0, 1.2, 0.186, 0.026, 0.03, 0.03, 0, 4), 1],
      ...[-1, 1].map((s): Piece => [orb(s * 0.046, 1.275, -0.03, 0.12, 0.155, 0.166, 0, 9), 3]),
      ...loose(1, 0),
      ...loose(-1, 0),
      ...[-1, 1].flatMap((s): Piece[] => [
        [bone([s * 0.08, 0.5, 0], [s * 0.085, 0.3, 0], 0.084, 0.076), 4, both(LEG, s)],
        [bone([s * 0.085, 0.32, 0], [s * 0.085, 0.08, -0.005], 0.052, 0.042), 1, both(LEG, s)],
        foot(s, 8),
      ]),
    ]),
  /* sitting at the edge with her feet in the water */
  bather: () =>
    gather([
      ...down([chest(4), ...sari().slice(0, 3), ...face(), ...hair(), ...braid(0, 0.66)], 0.55),
      [orb(0, 0.06, 0.02, 0.2, 0.14, 0.19, 0, 9), 0],
      [orb(0.075, 0.075, 0.2, 0.1, 0.085, 0.2, 0, 8), 0],
      [orb(-0.075, 0.075, 0.2, 0.1, 0.085, 0.2, 0, 8), 0],
      ...down([...arm(1, [0.31, 0.77, -0.07], [0.27, 0.59, 0.04], 4, false), ...arm(-1, [-0.31, 0.77, -0.07], [-0.27, 0.59, 0.04], 4, false)], 0.55),
      ...shins(0),
    ]),
  /* and an old man beside her, leaning on his knees */
  elder: () =>
    gather([
      ...down([chest(4, 1.1), ...face(), [dot(0, 1.2, -0.07, 0.118, 7), 3], ...turban()], 0.55).map(([g, tone, how]): Piece => [g.rotateX(0.16), tone, how]),
      [orb(0, 0.06, 0.02, 0.19, 0.14, 0.18, 0, 9), 4],
      [orb(0.085, 0.075, 0.2, 0.088, 0.08, 0.2, 0, 8), 5],
      [orb(-0.085, 0.075, 0.2, 0.088, 0.08, 0.2, 0, 8), 5],
      ...down([...arm(1, [0.3, 0.76, 0.12], [0.12, 0.69, 0.33], 4, false, true), ...arm(-1, [-0.3, 0.76, 0.12], [-0.12, 0.69, 0.33], 4, false, true)], 0.55),
      ...shins(5),
    ]),
};
export type Kind = keyof typeof PEOPLE;
