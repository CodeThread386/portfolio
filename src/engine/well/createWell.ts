import * as THREE from 'three';
import { forced, modest } from '../device';
import { RM, breadth, canSharpen, clamp, dpr, extra, mix, native, rng, setRoom, setSharp, smooth } from '../helpers';
import { BEASTS, bend } from './beasts';
import { D, EDGE, HOURS, HT, L, LAMP, SC, STONE, TAN, TAU, V, WALL, YARD, rgb } from './constants';
import { THINGS, archPts, koi, merge, roughly, slowly, type Part } from './parts';
import { PEOPLE, type Kind } from './people';
import { createPlates } from './plates';
import {
  BONES,
  FARCH,
  FBELOW,
  FGLOW,
  FINST,
  FKOI,
  FPANEL,
  FPASTE,
  FPETAL,
  FSTONE,
  FUNDER,
  FWATER,
  VBEAST,
  VGLOW,
  VINST,
  VKOI,
  VMESH,
  VPETAL,
  VSTONE,
  VUNDER,
  VWALK,
} from './shaders';
import { SHAPES } from './shapes';
import type { Fit, LiveWell, Shape, Sign, Signs, View } from './types';

type Wall = [number, number];
type Uniforms = Record<string, { value: any }>;
type Placed = [THREE.BufferGeometry, THREE.InstancedBufferAttribute];
/* Building the well takes a few tenths of a second, so all of it is done in steps, and the page can draw itself in between. True: the graphics chip has just been given a lot to do, wait for it. */
type Steps<T = void> = Generator<true | void, T>;
interface Person {
  kind: Kind;
  silk: string;
  second: string;
  step: [phase: number, rate: number];
  at?: THREE.Matrix4; // where they sit
  walk?: { tier: number; d: number; pace: number; s: number }; // or the ledge they go round
}
interface Crowd {
  who: Person[]; // the lists below are in the same order
  at: THREE.InstancedBufferAttribute;
  look: THREE.InstancedBufferAttribute[]; // what they wear, and how they walk
  fine: THREE.BufferGeometry;
  rough: THREE.BufferGeometry;
  drawn: THREE.InstancedMesh[]; // themselves, and their shadows
}
interface Arches {
  carved: THREE.BufferGeometry[];
  plain: THREE.BufferGeometry;
  spot: Spot[];
}
interface Spot {
  side: string;
  nx: number;
  nz: number;
  along: number;
  c: THREE.Vector3;
  base: number;
  w: number;
  h: number;
  full: number;
  name: string;
  rim: THREE.Vector3[]; // evenly spaced round the arch, for its beads
  g: THREE.BufferGeometry; // its panel
  seen: { x0: number; x1: number; top(x: number): number }; // the part of the panel that shows, measured from the middle of its foot
  x: number; // where the middle of the words goes, measured the same way
  y: number;
  text: THREE.Vector3; // and in the well
  size: number; // of the letters
  room: number; // for the words, between the gold lines
  unit: number; // pixels to one of the well's own units, in the window it is drawn for
}

/* The baori behind the page, seen from straight above and always still. The rim is at y = 0, the water at y = -D.
   Only the light changes: each section of the page has its own hour, and scrolling moves the sun from one to the next. Hour 0 is dawn, hour 5 is night.
   The stone is drawn once for each hour, at up to 4K, and kept (plates.ts). Every frame lays that down and draws the water, the koi, the flowers and the people on top.
   Returns null without WebGL. */
export function createWell(cv: HTMLCanvasElement): LiveWell | null {
  let R: THREE.WebGLRenderer;
  try {
    R = new THREE.WebGLRenderer({
      canvas: cv,
      antialias: true,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: !forced,
      preserveDrawingBuffer: !!window.__manual,
    });
  } catch {
    return null;
  }
  R.outputColorSpace = THREE.LinearSRGBColorSpace;
  R.setClearColor(0x3a2370, 1);
  R.debug.checkShaderErrors = import.meta.env.DEV || !!window.__manual; // asking for them holds everything up

  /* ---------- geometry ---------- */
  let W = 0,
    H = 0,
    tall = false,
    X0 = 0,
    Z0 = 0,
    DX = 0,
    DZ = 0;
  let cam: THREE.PerspectiveCamera,
    people: Crowd[] = [],
    under: THREE.InstancedBufferAttribute, // their feet
    arch: Arches,
    set: ReturnType<typeof furnish> extends Steps<infer T> ? T : never;
  const Xi = (i: number) => X0 - i * DX,
    Zi = (i: number) => Z0 - i * DZ;
  /* The steps from one ledge down to the next come in flights, each one narrower than the one below it. How they stand along a wall of this length: */
  const flights = (len: number, cut: number) => {
      const inner = len - Math.min(cut * 0.62, 1.55),
        n = Math.max(2, Math.round((inner * 2) / (tall ? 3.3 : 4.2)));
      return { inner, n, m: (inner * 2) / n };
    },
    deep = (dr: number) => Math.min(dr * 0.6, 1.5), // how far they come out from the wall
    clear = (dr: number) => dr - deep(dr), // and what that leaves to walk on
    /* the nook between two flights on this ledge that is nearest to u */
    nook = ([nx]: Wall, tier: number, u: number) => {
      const { inner, n, m } = nx ? flights(Zi(tier - 1), DZ) : flights(Xi(tier - 1), DX);
      return clamp(Math.round((u + inner) / m), 1, n - 1) * m - inner;
    };
  /* In each corner a yard is cut into the ledges, level with the one the names stand on: an elephant and an umbrella in the far ones, an umbrella and a camel in the near ones.
     Measured from the middle of the well, and the same on the left and on the right. Only where the water leaves room for them. */
  interface Yard {
    from: number; // it begins here along the wall
    to: number;
    front: number; // the ledges beside it end here
    back: number;
    behind: number; // which ledge is at its back
  }
  let yards: { far: Yard; near: Yard; room: number } | null = null;
  function measured(): typeof yards {
    const last = Math.max(...arch.spot.filter((s) => !s.nx).map((s) => Math.abs(s.along) + s.full / 2)), // where the last name on the long walls ends
      beside = Math.max(...arch.spot.filter((s) => s.nx).map((s) => Math.abs(s.along) + s.full / 2)), // and on the short ones
      to = Xi(4);
    return {
      far: { from: last - 1.4, to, front: Zi(YARD), back: Zi(3), behind: 3 },
      near: { from: last - 1.4, to, front: Math.min(beside + 0.35, Zi(YARD)), back: Zi(4), behind: 4 }, // we see less of the wall on this side
      room: to - last,
    };
  }
  interface Place {
    x: number;
    z: number;
    k: number; // how many times its own size
  }
  /* who gets which corner: an elephant and an umbrella on the far side, an umbrella and a camel on the near side */
  function corners() {
    const { far, near, room } = yards!,
      from = far.to - room,
      back = (far.front + far.back) / 2,
      front = 17.7, // half way between the names on the short wall and the edge of the screen
      e = Math.min(1.2, (room - 0.5) / 5.7),
      spare = room - 5.7 * e,
      food = spare > 2.6 ? 0.9 : 0,
      gap = (spare - food) / (food ? 3 : 2),
      c = Math.min(1.15, (room - 0.5) / 4.8),
      t = Math.min(1.5, room / 3.6);
    return {
      elephant: { x: -(far.to - gap - 2.1 * e), z: 0.05 - back, k: e, cane: food && -(from + gap + food / 2) },
      tent: { x: from + room * 0.6, z: -back, k: t, mat: from + room * 0.6 - 1.2 * t - 0.45 },
      awning: { x: -(Xi(YARD) + near.to) / 2, z: front, k: 1.2, mat: -(Xi(YARD) + near.to) / 2 + 1.85 },
      camel: { x: near.to - 0.3 - 1.4 * c, z: front, k: c },
    };
  }
  const stall = () => Math.min(1, (arch.spot.find((s) => s.side === 'right')!.h * 0.76) / 4.3); // as large as fits between the names on the right wall
  /* from this ledge down. The wells below have no rim of their own: that is the lowest ledge of the one above. */
  function stone(top: number, rim = true) {
    const P: number[] = [],
      S: number[] = [],
      I: number[] = [],
      rnd = rng(9),
      add = (x: number, y: number, z: number, w: number, h: number, d: number, t: number, k = 0, j = 0.07) => {
        P.push(x, y, z);
        S.push(w, h, d);
        I.push(t, 1 - j / 2 + rnd() * j, k);
      };
    /* one storey of a wall, two courses of blocks, from u0 to u1 along it */
    const wall = (ax: number, s: number, dist: number, u0: number, u1: number, i: number) => {
        const seg = Math.ceil((u1 - u0) / 2.1),
          sw = (u1 - u0) / seg;
        for (let k = 0; k < seg; k++)
          for (let c = 0; c < 2; c++) {
            const u = u0 + (k + 0.5) * sw,
              yy = -HT * (i + 0.25 + 0.5 * c);
            ax ? add(s * (dist + 0.5), yy, u, 1, HT / 2, sw, i + 0.3 + c * 0.4) : add(u, yy, s * (dist + 0.5), sw, HT / 2, 1, i + 0.3 + c * 0.4);
          }
      },
      floor = (x0: number, x1: number, z0: number, z1: number, i: number) =>
        add((x0 + x1) / 2, -i * HT - 0.15 + (i ? 0 : 0.03), (z0 + z1) / 2, x1 - x0, 0.3, z1 - z0, i, 0, 0.02),
      kerb = (x0: number, x1: number, z0: number, z1: number, i: number) =>
        add((x0 + x1) / 2, -i * HT + 0.07, (z0 + z1) / 2, x1 - x0, 0.14, z1 - z0, 0, 2, 0.02),
      /* from a to b on this side of the middle */
      at = (s: number, a: number, b: number) => (s < 0 ? [-b, -a] : [a, b]) as [number, number],
      /* the yards on that side that this ledge makes way for: it is cut short along the wall, and so are those beside it */
      cutAt = (i: number, s: number) => {
        const y = rim && yards ? (s < 0 ? yards.far : yards.near) : null;
        return y && i > y.behind && i < YARD ? y : null;
      };
    for (let i = top; i <= L; i++) {
      const X = Xi(i),
        Z = Zi(i),
        y = -i * HT,
        ox = i ? DX + 1 : DX / SC,
        oz = i ? DZ + 1 : DZ / SC,
        last = i === YARD - 1, // the ledge just above the yards
        far = cutAt(i, -1),
        near = cutAt(i, 1),
        /* how far the ledges on the short walls reach, that way and this way */
        reach = (more: number, less = 0) =>
          [far ? -(last ? far.front : far.back + 1) + less : -Z - more, near ? (last ? near.front : near.back + 1) - less : Z + more] as const;
      if (i || rim) {
        const [z0, z1] = reach(0),
          [k0, k1] = reach(0, 0.26);
        for (const s of [-1, 1]) {
          const here = s < 0 ? far : near,
            long = here ? here.from : X + ox;
          floor(-long, long, ...at(s, Z, Z + oz), i);
          floor(...at(s, X, X + ox), z0, z1, i);
          if (i < L) {
            const l = here ? here.from : X + 0.26;
            kerb(-l, l, ...at(s, Z, Z + 0.26), i);
            kerb(...at(s, X, X + 0.26), k0, k1, i);
          } else {
            // the stone round the water takes the place of the pale edge
            add(0, y + 0.36, s * (Z - 0.02), X * 2 + 0.7, 0.5, 0.42, 1, 0, 0.01);
            add(s * (X - 0.02), y + 0.36, 0, 0.42, 0.5, Z * 2 + 0.3, 1, 0, 0.01);
          }
        }
      }
      if (i === L) break;
      const sh = HT / 6;
      for (const [len, dist, dr, narrow, ax] of [
        [X, Z, DZ, DX, 0],
        [Z, X, DX, DZ, 1],
      ] as const) {
        const dep = deep(dr),
          { inner, n, m } = flights(len, narrow);
        for (const s of [-1, 1]) {
          const here = s < 0 ? far : near;
          if (ax) wall(1, s, dist, ...reach(1), i);
          else if (here) wall(0, s, dist, -here.from, here.from, i);
          else wall(0, s, dist, -len - 1, len + 1, i);
          for (let k = 0; k < n; k++) {
            const u = -inner + (k + 0.5) * m,
              /* no steps where there is a yard: neither down to it nor up from it */
              gone = (way: number, end: number) => {
                const c = cutAt(i, way) || cutAt(i + 1, way);
                return !!c && end > (ax ? c.front - 0.3 : c.from - 0.2);
              };
            if (ax ? i > YARD - 3 && (gone(-1, m / 2 - u) || gone(1, m / 2 + u)) : gone(s, m / 2 + Math.abs(u))) continue;
            if (rim && !tall && ax && s > 0 && last && Math.abs(u) < 2) continue; // where the flowers are sold
            for (let j = 0; j < 6; j++) {
              const ww = m * (1 - (j + 0.12) / 6) * 0.985,
                yy = y - HT + sh * (j + 0.5),
                r = s * (dist - dep / 2);
              ax ? add(r, yy, u, dep, sh, ww, i + 0.75 - j * 0.09, 1) : add(u, yy, r, ww, sh, dep, i + 0.75 - j * 0.09, 1);
            }
          }
        }
      }
      /* the yards themselves: the floor, the walls round it, and the ends of the ledges it is cut from */
      if (last && rim && yards)
        for (const sz of [-1, 1])
          for (const s of [-1, 1]) {
            const { from, to, front, back, behind } = sz < 0 ? yards.far : yards.near;
            floor(...at(s, from - 1, X + 1), ...at(sz, Z + 1, back + 0.5), YARD);
            floor(...at(s, X + 1, to + 0.5), ...at(sz, front, back + 0.5), YARD);
            for (let j = behind + 1; j < YARD; j++) {
              wall(0, sz, back, ...at(s, from - 1, to + 1), j);
              const end = Zi(j); // of this ledge
              add(s * (from - 0.5), -HT * (j + 0.5), (sz * (end + back)) / 2, 1, HT, back - end, j + 0.5);
              kerb(...at(s, from - 0.26, from), ...at(sz, end + 0.26, j - 1 > behind ? Zi(j - 1) : back), j);
            }
            wall(1, s, to, ...at(sz, front - 0.2, back + 0.5), YARD - 1);
            add(s * (X + DX / 2), -HT * (YARD - 0.5), sz * (front - 0.5), DX, HT, 1, YARD - 0.5);
            kerb(...at(s, X, to), ...at(sz, front - 0.26, front), YARD - 1);
          }
    }
    const b = new THREE.BoxGeometry(1, 1, 1),
      g = new THREE.InstancedBufferGeometry();
    g.index = b.index;
    g.setAttribute('position', b.attributes.position);
    g.setAttribute('normal', b.attributes.normal);
    g.instanceCount = P.length / 3;
    for (const [n, a] of [
      ['aP', P],
      ['aS', S],
      ['aI', I],
    ] as const)
      g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), 3));
    return g;
  }
  const LOTUS = 0.86, // the room a lotus takes beside a name, in heights of its letters
    ROW = () => (tall ? 5 : 6);
  const ON: Record<string, string[]> = { top: ['AquaSpatial', 'Sprout', 'Noxis'], left: ['ITC India', 'Argus'], right: ['Kairos', 'ProofStamp'] };
  function* arches(sides: boolean): Steps<Arches> {
    // doorways standing on the ledges: names on three walls, and the ways onward on the wall below
    const H0 = 3 * DZ - 0.3,
      r = H0 / 2.9,
      f = (tall ? 0.13 : 0.17) * r,
      carved: THREE.BufferGeometry[] = [],
      plain: Part[] = [],
      spot: Spot[] = [];
    for (const [nx, nz] of WALL) {
      if (nx && !sides) continue; // the edge of the screen would cut them in two
      const side = nx < 0 ? 'left' : nx > 0 ? 'right' : nz < 0 ? 'top' : 'low',
        names = tall ? (side === 'top' ? ['Argus', 'ITC India'] : ['', '']) : side === 'low' ? ['', '', ''] : ON[side],
        n = names.length;
      const tier = nx ? 5 : ROW(), // the rows across stand a ledge lower: clear of the menu above and of the edge of the screen below
        sc = nx ? Math.min(1.7, (DX * 2.6) / H0) : 1,
        h = H0 * sc,
        w = nx ? h * 2.64 : tall ? X0 * SC * 0.8 : Math.min(H0 * 4.6, X0 * SC * 0.6),
        f1 = f * sc,
        W1 = w - f1 * 6,
        H1 = h - f1 * 5,
        b = -h / 2,
        In = V(-nx, 0, -nz),
        Up = V(0, 1, 0),
        Xv = V().crossVectors(In, Up);
      for (const [k, name] of names.entries()) {
        const along = (k - (n - 1) / 2) * (nx ? w + h * 0.76 : tall ? X0 * SC * 0.98 : X0 * SC * 0.72),
          dist = nx ? Xi(tier) : Zi(tier),
          c = V(nx, 0, nz)
            .multiplyScalar(dist - h / 2 - 0.02)
            .addScaledVector(Xv, along);
        c.y = -tier * HT + 0.3;
        const M = new THREE.Matrix4().makeBasis(Xv, In, Up).setPosition(c);
        const parts: Part[] = [];
        for (let j = 1; j <= 3; j++)
          for (const [list, smooth] of [
            [parts, 12],
            [plain, 2],
          ] as const) {
            const o = archPts(W1 + f1 * 2 * j, H1 + f1 * 1.7 * j, b, smooth),
              i = archPts(W1 + f1 * 2 * (j - 1), H1 + f1 * 1.7 * (j - 1), b, smooth);
            list.push([
              new THREE.ExtrudeGeometry(new THREE.Shape([...o, ...i.reverse()]), { depth: 0.14 + 0.24 * j, bevelEnabled: false }).applyMatrix4(M),
              j === 3 ? 9 : j === 2 ? 1.2 : 4.2,
            ]);
          }
        carved.push(merge(parts));
        const g = new THREE.ShapeGeometry(new THREE.Shape(archPts(W1, H1, b))),
          p = g.attributes.position,
          uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W1 + 0.5, (p.getY(i) - b) / H1);
        g.applyMatrix4(M);
        g.setAttribute('tone', new THREE.Float32BufferAttribute(new Float32Array(p.count), 1));
        const edge = archPts(W1 + f1 * 3, H1 + f1 * 2.55, b),
          rim: THREE.Vector3[] = [],
          gap = f1 * 1.25;
        for (let i = 1, left = gap / 2; i < edge.length; i++) {
          const p = edge[i - 1],
            q = edge[i],
            len = p.distanceTo(q);
          let d = left;
          for (; d < len; d += gap) rim.push(V(mix(p.x, q.x, d / len), mix(p.y, q.y, d / len), 0.66).applyMatrix4(M));
          left = d - len;
        }
        /* The frame stands proud of its panel, and we look at it from the middle of the well, so on some sides it hides a strip. The words go in the middle of what can be seen. */
        const at = (x: number, y: number, z: number) => {
            const q = V(x, b + y, z)
              .applyMatrix4(M)
              .project(cam);
            return new THREE.Vector2(q.x * W, -q.y * H).divideScalar(2);
          },
          foot = at(0, 0, 0),
          unit = at(1, 0, 0).distanceTo(foot),
          lean = (x: number, y: number, ox: number, oy: number) =>
            at(x, y, 0.38)
              .sub(at(x, y, 0))
              .dot(at(ox, oy, 0).sub(foot)) /
            unit /
            unit,
          x0 = -W1 / 2 + Math.max(0, lean(-W1 / 2, H1 / 2, 1, 0)),
          x1 = W1 / 2 + Math.min(0, lean(W1 / 2, H1 / 2, 1, 0)),
          hid = Math.max(0, -lean(0, H1, 0, 1)),
          x = (x0 + x1) / 2,
          top = (u: number) => H1 * (0.7 + 0.3 * Math.sin((Math.pow(clamp(1 - Math.abs(u - x) / ((x1 - x0) / 2)), 0.92) * Math.PI) / 2)) - hid;
        let y = 0;
        for (let i = -8; i <= 8; i++) y += top(x + (i / 40) * (x1 - x0)) / 17 / 2; // half way up, on average, over the length of a name
        spot.push({
          side,
          nx,
          nz,
          along,
          c,
          base: dist,
          w: W1,
          h: H1,
          full: w,
          name,
          rim,
          g,
          seen: { x0, x1, top },
          x,
          y,
          text: V(x, b + y, 0).applyMatrix4(M),
          size: 0,
          room: (x1 - x0 - H1 * 0.17) * 0.96,
          unit,
        });
        yield;
      }
    }
    // one size of lettering for the names on the two long walls, and one for both rows across, set by whichever fits least easily
    for (const row of [true, false]) {
      const set = spot.filter((a) => !a.nx === row),
        // on a small screen the letters fill more of the panel, to stay easy to read
        size = Math.min(
          ...set.map((a) =>
            Math.min(
              Math.max(a.h * (row ? 0.58 : 0.42), Math.min(a.h * 0.7, 15 / a.unit)),
              a.name ? (a.room * 0.96) / (breadth(a.name) + LOTUS * 2) : Infinity,
            ),
          ),
        );
      set.forEach((a) => (a.size = size));
    }
    return { carved, plain: merge(plain), spot };
  }
  function sign(s: Spot) {
    const q = Math.min(200, 2048 / s.w), // well over what a 4K screen shows
      c = document.createElement('canvas');
    c.width = Math.round(s.w * q);
    c.height = Math.round(s.h * q);
    const g = c.getContext('2d')!,
      X = (x: number) => (x / s.w + 0.5) * c.width,
      Y = (y: number) => (1 - y / s.h) * c.height;
    // enamel, with a faint lattice pressed into it
    const sheen = g.createRadialGradient(X(s.x), Y(s.y), 0, X(s.x), Y(s.y), c.width * 0.6);
    sheen.addColorStop(0, '#3b1a6b');
    sheen.addColorStop(1, '#220c45');
    g.fillStyle = sheen;
    g.fillRect(0, 0, c.width, c.height);
    const cell = c.height / 7;
    g.strokeStyle = 'rgba(214,150,255,.10)';
    g.lineWidth = cell * 0.07;
    for (let y = 0; y <= 8; y++)
      for (let x = 0; x <= c.width / cell + 1; x++) {
        g.beginPath();
        g.arc((x + (y % 2) / 2) * cell, y * cell, cell * 0.5, 0, TAU);
        g.stroke();
      }
    // gold lines, the same distance from the frame all the way round
    const trace = (inset: number, width: number, colour: string) => {
      const { x0, x1, top } = s.seen;
      g.beginPath();
      g.moveTo(X(x1 - inset), Y(inset));
      for (let i = 0; i <= 80; i++) {
        const u = mix(x1, x0, i / 80);
        g.lineTo(X(clamp(u, x0 + inset, x1 - inset)), Y(top(u) - inset));
      }
      g.lineTo(X(x0 + inset), Y(inset));
      g.closePath();
      g.strokeStyle = colour;
      g.lineWidth = width * q;
      g.lineJoin = 'round';
      g.stroke();
    };
    const across = !s.nx;
    trace(s.h * 0.085, s.h * (across ? 0.032 : 0.022), '#ffc93c');
    if (!across) trace(s.h * 0.135, s.h * 0.009, 'rgba(255,214,130,.75)');
    if (s.name) {
      // a small lotus on either side of the name. The name itself is real text, laid over the panel by the page
      const r = s.size * 0.19 * q,
        off = (breadth(s.name) / 2 + LOTUS * 0.68) * s.size,
        way = s.side === 'top' ? -1 : 1; // that wall is upside down
      for (const side of [-1, 1])
        for (let k = -2; k <= 2; k++) {
          g.save();
          g.translate(X(s.x + side * off), Y(s.y) + way * r * 0.675);
          g.rotate(k * 0.62 + (way < 0 ? Math.PI : 0));
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(-r * 0.42, -r * 0.7, 0, -r * 1.35);
          g.quadraticCurveTo(r * 0.42, -r * 0.7, 0, 0);
          g.fillStyle = k ? (k % 2 ? '#ff7fa8' : '#d8477f') : '#ffc3d6';
          g.fill();
          g.restore();
        }
    }
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = R.capabilities.getMaxAnisotropy();
    return t;
  }
  /* flowers drifting round the edges of the water */
  function flowers(seed: number) {
    const out: number[] = [],
      rnd = rng(seed + 3),
      hx = X0 * SC,
      hz = Z0 * SC;
    for (let i = 0; i < (tall ? 34 : 80); i++) {
      const side = rnd() < hx / (hx + hz),
        a = (rnd() - 0.5) * 2,
        b = tall ? 0.965 + rnd() * 0.025 : 0.925 + rnd() * 0.06,
        sg = rnd() < 0.5 ? -1 : 1;
      out.push(side ? a * hx * 0.97 : sg * hx * (1 - ((1 - b) * hz) / hx), side ? sg * hz * b : a * hz * 0.95, 1.5 + rnd() * 1.6, rnd());
    }
    const q = new THREE.PlaneGeometry(1, 1),
      G = new THREE.InstancedBufferGeometry();
    G.index = q.index;
    for (const k of ['position', 'normal', 'uv'] as const) G.setAttribute(k, q.attributes[k]);
    G.setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(out), 4));
    G.instanceCount = out.length / 4;
    return G;
  }
  function glows(top: number) {
    const a: number[] = [],
      rnd = rng(6);
    for (let i = top; i <= L; i++) {
      const X = Xi(i),
        Z = Zi(i);
      for (const [len, dist, ax] of [
        [X, Z, 0],
        [Z, X, 1],
      ] as const)
        for (const s of [-1, 1])
          for (let n = -Math.floor(len / LAMP); n < Math.floor(len / LAMP); n++) {
            const u = (n + 0.5) * LAMP;
            const y = yards && (ax ? u : s) < 0 ? yards.far : yards?.near;
            if (y && i > y.behind && i < YARD && (ax ? i === YARD - 1 && Math.abs(u) > y.front : Math.abs(u) > y.from)) continue;
            a.push(ax ? s * (dist + EDGE) : u, -i * HT + 0.42, ax ? u : s * (dist + EDGE), rnd());
          }
    }
    // the lanterns on the walls of the yards
    if (yards)
      for (const s of [-1, 1])
        for (let u = LAMP / 2; u < yards.far.to - 0.3; u += LAMP) if (u > yards.far.from + 0.3) a.push(s * u, 2 - YARD * HT, 0.3 - yards.far.back, rnd());
    const q = new THREE.PlaneGeometry(1, 1),
      G = new THREE.InstancedBufferGeometry();
    G.index = q.index;
    for (const n of ['position', 'normal', 'uv'] as const) G.setAttribute(n, q.attributes[n]);
    G.setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(a), 4));
    G.instanceCount = a.length / 4;
    return G;
  }

  /* ---------- koi: they keep to the edges of the pool, going round at their own pace ---------- */
  let fish: { x: number; z: number; a: number; s: number; lane: number; way: number; pace: number }[] = [],
    shoal: THREE.InstancedBufferAttribute;
  const ringAt = (th: number, lane: number): [number, number] => {
    // a lap of the pool, squared off to follow its walls
    const inset = (tall ? 0.55 : 0.75) + lane * (tall ? 0.4 : 0.6), // never as far in as the words
      c = Math.cos(th),
      s = Math.sin(th),
      r = Math.pow(Math.pow(Math.abs(c), 16) + Math.pow(Math.abs(s), 16), -1 / 16);
    return [c * r * (X0 * SC - inset), s * r * (Z0 * SC - inset)];
  };
  function swim(dt: number) {
    const hx = X0 * SC - 0.5,
      hz = Z0 * SC - 0.5;
    fish.forEach((f, i) => {
      const th = Math.atan2(f.z / hz, f.x / hx);
      const [tx, tz] = ringAt(th + f.way * (tall ? 0.18 : 0.1), f.lane);
      const want = Math.atan2(tx - f.x, tz - f.z),
        off = Math.atan2(Math.sin(want - f.a), Math.cos(want - f.a));
      f.a += clamp(off, -1.6 * dt, 1.6 * dt);
      f.x = clamp(f.x + Math.sin(f.a) * f.pace * dt, -hx, hx);
      f.z = clamp(f.z + Math.cos(f.a) * f.pace * dt, -hz, hz);
      _m.makeRotationY(f.a)
        .scale(_s.set(f.s, f.s, f.s))
        .setPosition(f.x, -D + 0.27, f.z)
        .toArray(shoal.array, i * 16);
    });
    shoal.needsUpdate = true;
  }
  const ident = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16);
  /* Upright on their own feet at p, facing f. True to life we would see whoever is on the far ledges from the side, so they lean towards us, just enough to be seen from above wherever they are. */
  const ABOVE = 0.37;
  function upright(p: THREE.Vector3, f: THREE.Vector3, s: number, lean = true) {
    _r.copy(cam.position).sub(p).normalize();
    const off = Math.acos(_r.y),
      keep = lean ? Math.min(off, ABOVE) : off;
    _u.set(0, Math.sin(keep), 0)
      .addScaledVector(_r, Math.sin(off - keep))
      .normalize();
    _f.copy(f).addScaledVector(_u, -f.dot(_u)).normalize();
    _r.crossVectors(_u, _f);
    return _m
      .makeBasis(_r, _u, _f)
      .scale(_s.set(s, s, s))
      .setPosition(p);
  }
  /* What is big would look crooked if it leant like that. Its feet stay flat on the ground, and the higher a part of it is, the further it is moved towards us: then we look straight down on it, or very nearly, and round things stay round. */
  function above(p: THREE.Vector3, f: THREE.Vector3, s: number, keep = 0.16, flip = 1) {
    _r.copy(cam.position).sub(p);
    const y = _r.y,
      off = Math.hypot(_r.x, _r.z);
    _u.set(_r.x, 0, _r.z)
      .multiplyScalar(Math.max(0, off / y - Math.tan(keep)) / Math.max(off, 1e-6))
      .setY(1);
    _f.copy(f).setY(0).normalize();
    _r.set(_f.z * flip, 0, -_f.x * flip);
    return _m
      .makeBasis(_r, _u, _f)
      .scale(_s.set(s, s, s))
      .setPosition(p);
  }
  /* What stands about: pots, flowers and plants in the nooks between the steps, and a peacock where there is room. Nobody walks on the ledge of the names, so most of it is there. */
  function* furnish() {
    const at: Record<string, THREE.Matrix4[]> = {},
      flat = (kind: string, x: number, y: number, z: number, s: number, a: number) =>
        (at[kind] ??= []).push(upright(V(x, y, z), V(Math.sin(a), 0, Math.cos(a)), s, kind !== 'peacock' && kind !== 'lotus').clone()),
      /* with its back to the wall: so far along it, and so far from the edge of the ledge */
      put = (kind: string, [nx, nz]: Wall, tier: number, u: number, out: number, s = 1, lift = 0) => {
        const r = (nx ? Xi(tier) : Zi(tier)) + out;
        flat(kind, nx * r + (nx ? 0 : u), -tier * HT + lift, nz * r + (nx ? u : 0), s, Math.atan2(-nx, -nz));
      },
      /* on the lowest step of a nook */
      tuck = (kind: string, wall: Wall, tier: number, u: number, back = 0) => {
        const dr = wall[0] ? DX : DZ;
        put(kind, wall, tier, nook(wall, tier, u), clear(dr) + (wall[0] ? 0.42 + back * 0.56 : deep(dr) / 2), Math.min(1, deep(dr) / 0.62), HT / 6);
      };
    const [low, right, top, left] = WALL,
      row = ROW(),
      hx = X0 * SC,
      hz = Z0 * SC,
      beasts: { kind: keyof typeof BEASTS; at: THREE.Matrix4; under: THREE.Matrix4 }[] = [],
      stand = (kind: string, x: number, z: number, s: number, a: number, keep?: number) =>
        (at[kind] ??= []).push(above(V(x, -YARD * HT, z), V(Math.sin(a), 0, Math.cos(a)), s, keep).clone());
    if (tall) {
      tuck('pots', low, row, 0);
      tuck('plant', top, row, 0);
      for (const [kind, wall, tier, u] of [
        ['flowers', low, 7, -0.55],
        ['plant', low, 7, 0.6],
        ['pots', top, 7, 0.55],
        ['flowers', top, 7, -0.6],
        ['plant', low, 4, -0.62],
        ['pots', low, 4, 0.62],
        ['pots', top, 4, -0.62],
        ['plant', top, 4, 0.62],
      ] as const)
        tuck(kind, wall, tier, u * hx);
    } else {
      const gap = hx * 0.36;
      for (const [kind, wall, tier, u, back] of [
        ['pots', low, row, -gap - 2.1],
        ['plant', low, row, -gap + 2.1],
        ['flowers', low, row, gap - 2.1],
        ['pots', low, row, gap + 2.1],
        ['plant', top, row, -gap - 2.1],
        ['flowers', top, row, -gap + 2.1],
        ['pots', top, row, gap - 2.1],
        ['plant', top, row, gap + 2.1],
        // and on the ledge nearest the water
        ['pots', left, 7, -hz * 0.79],
        ['plant', left, 7, hz * 0.27],
        ['flowers', left, 7, hz * 0.27, 1],
        ['plant', right, 7, -hz * 0.52],
        ['pots', right, 7, hz * 0.79],
        ['flowers', right, 7, 0],
      ] as [string, Wall, number, number, number?][])
        tuck(kind, wall, tier, u, back);
      if (yards) {
        // between the names on the left a peacock, and on the right somebody who sells flowers
        put('peacock', left, row, 0, 0.7, 0.6);
        for (const u of [-1.72, 1.72]) put('plant', left, row, u, 0.45);
        stand('stall', Xi(row) + 0.55 + 1.25 * stall(), 0, 0.92 * stall(), -Math.PI / 2);
        const { elephant, camel, tent, awning } = corners(),
          beast = (kind: keyof typeof BEASTS, { x, z, k }: Place, flip: number) => {
            const p = V(x, -YARD * HT, z),
              f = V(-Math.sign(x), 0, 0.1 * Math.sign(-z)).normalize(); // towards the middle
            beasts.push({
              kind,
              at: above(p, f, k, 0.2, flip).clone(),
              under: new THREE.Matrix4()
                .makeRotationY(Math.atan2(f.x, f.z))
                .scale(V(k * 2.3, 1, k * 4))
                .setPosition(p),
            });
          };
        beast('elephant', elephant, elephant.cane ? -1 : 1); // where an arch is close to its trunk, that curls the other way
        beast('camel', camel, -1);
        if (elephant.cane) stand('cane', elephant.cane, elephant.z + 0.7, 0.95, 2.3);
        for (const [kind, { x, z, k, mat }] of [
          ['parasolA', tent],
          ['parasolB', awning],
        ] as const) {
          stand('mat', mat, z, 1.15, 0.05 * Math.sign(x));
          stand(kind, x, z, k, 0.2);
        }
      } else for (const s of [-1, 1]) for (const t of [-1, 1]) flat('plant', s * (Xi(row) + DX * 0.52), -row * HT, t * (Zi(row) + DZ * 0.52), 1, s + t);
    }
    // lotuses in opposite corners of the water, clear of the words
    const m = tall ? 0.62 : 1.05;
    flat('lotus', hx - 1.75 * m, -D + 0.36, -hz + 1.65 * m, m, 0.4);
    if (!tall) flat('lotus', -hx + 1.75 * m, -D + 0.36, hz - 1.65 * m, m, 2.6);
    // marigold strings hanging from arch to arch over the heads of the people
    let beads: THREE.Matrix4[] = [],
      cols: number[] = [];
    const strings: Placed[] = [],
      tie = () => {
        const g = THINGS.bead(),
          t = ident(beads.length);
        g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(cols), 3));
        beads.forEach((M, i) => M.toArray(t.array, i * 16));
        strings.push([g, t]);
        beads = [];
        cols = [];
      };
    const walls: Record<string, Spot[]> = {};
    arch.spot.forEach((a) => (walls[a.side] ??= []).push(a));
    for (const side in walls) {
      const l = walls[side].sort((a, b) => a.along - b.along);
      for (let i = 1; i < l.length; i++) {
        const a = l[i - 1],
          b = l[i],
          In = V(-a.nx, 0, -a.nz),
          Up = V(0, 1, 0),
          Xv = V().crossVectors(In, Up),
          x0 = a.along + a.full * 0.47,
          x1 = b.along - b.full * 0.47,
          n = Math.max(7, Math.round((x1 - x0) / 0.36));
        for (let j = 0; j <= n; j++) {
          const q = j / n,
            c = V(a.nx, 0, a.nz)
              .multiplyScalar(a.base)
              .addScaledVector(Xv, mix(x0, x1, q))
              .addScaledVector(In, a.h * (a.nx ? 1.06 : 0.98));
          c.y = a.c.y + 1.0 - Math.sin(q * Math.PI) * a.h * (a.nx ? 0.45 : 0.2);
          beads.push(
            new THREE.Matrix4()
              .makeBasis(Xv, In, Up)
              .scale(V(0.19, 0.19, 0.19))
              .setPosition(c),
          );
          cols.push(...rgb(j % 3 ? '#ff9a1c' : '#ffd23f').toArray());
        }
        tie();
      }
    }
    // gold beads round every arch, a ruby among every five
    for (const a of arch.spot) {
      a.rim.forEach((p, i) => {
        const s = (a.full - a.w) * (i % 5 === 2 ? 0.088 : 0.066);
        beads.push(new THREE.Matrix4().makeScale(s, s, s).setPosition(p));
        cols.push(...rgb(i % 5 === 2 ? '#d81f5c' : '#ffc93c').toArray());
      });
      tie();
    }
    const { parasol, ...others } = THINGS,
      shapes: Record<string, () => THREE.BufferGeometry> = {
        ...others,
        parasolA: () => parasol('#c01a43', '#fff1dc', '#0f8a90'),
        parasolB: () => parasol('#0f8a90', '#ffd79a', '#c01a43'),
      },
      geo: Record<string, THREE.BufferGeometry> = {},
      plain: Record<string, THREE.BufferGeometry> = {};
    for (const n in at) {
      geo[n] = roughly(0.8, shapes[n]);
      plain[n] = roughly(0.4, shapes[n]);
      yield;
    }
    const placed = Object.entries(at).map(([n, ms]) => {
      const t = ident(ms.length);
      ms.forEach((M, i) => M.toArray(t.array, i * 16));
      return { n, t, geo: geo[n], low: plain[n] };
    });
    const floats = placed.filter(({ n }) => n === 'lotus'),
      stands = placed.filter((p) => !floats.includes(p)),
      // every one by itself, so that a tile only has to draw its own
      things = stands.flatMap(({ t, geo }) =>
        [...Array(t.count).keys()].map((i): Placed => [geo, new THREE.InstancedBufferAttribute(t.array.slice(i * 16, i * 16 + 16), 16)]),
      );
    // the animals only move their heads, a trunk or a tail, but that is enough to be drawn with the living
    const alive: {
      kind: keyof typeof BEASTS;
      bones: THREE.Matrix4[];
      fine: THREE.BufferGeometry;
      rough: THREE.BufferGeometry;
      at: THREE.InstancedBufferAttribute;
    }[] = [];
    for (const { kind, at } of beasts) {
      const fine = yield* slowly(modest && !forced ? 0.55 : 0.85, BEASTS[kind]);
      yield;
      const rough = yield* slowly(0.4, BEASTS[kind]);
      yield;
      const bones = Array.from({ length: BONES }, () => new THREE.Matrix4());
      alive.push({ kind, bones, fine, rough, at: new THREE.InstancedBufferAttribute(new Float32Array(at.elements), 16) });
    }
    // the few that move about
    const mv = { boat: ident(1), birds: ident(3), wings: ident(6) };
    Object.values(mv).forEach((a) => a.setUsage(THREE.DynamicDrawUsage));
    const moving = roughly(0.6, (): Placed[] => [
        [THINGS.boat(), mv.boat],
        [THINGS.bird(), mv.birds],
        [THINGS.wing(), mv.wings],
      ]),
      fine = ({ geo, t }: (typeof placed)[0]): Placed => [geo, t],
      rough = ({ low, t }: (typeof placed)[0]): Placed => [low, t];
    return {
      beads: strings,
      lotus: floats.map(fine),
      things,
      rough: stands.map(rough),
      beasts: alive,
      under: beasts.map((b) => b.under),
      moving,
      mv,
    };
  }
  /* Who is about today. On every ledge but that of the names they walk round, all the same way and at the same pace, so that nobody ever walks through anybody; some sit on the steps, and some at the edge with their feet in the water. */
  function folk(top: number) {
    const rnd = rng(21),
      any = <T>(l: readonly T[]) => l[(rnd() * l.length) | 0],
      sari = [
        ['#ff3d6e', '#ffd23f'],
        ['#ffd23f', '#e5194b'],
        ['#12b5a6', '#ff7a1a'],
        ['#ff7a1a', '#6d35e0'],
        ['#2f7bff', '#ffd23f'],
        ['#e5194b', '#2fd07a'],
        ['#ff9fc4', '#6d35e0'],
        ['#2fd07a', '#e5194b'],
        ['#fff1dc', '#e5194b'],
      ] as const,
      turban = ['#ff7a1a', '#e5194b', '#ffd23f', '#12b5a6', '#ff3d6e'],
      cotton = ['#f8f1e4', '#ffe6bd', '#dcebf7', '#ffd9c2'],
      dress = (kind: Kind, step: Person['step']): Person => {
        const [a, b] = kind === 'gentleman' || kind === 'elder' ? [any(turban), any(cotton)] : any(sari);
        return { kind, silk: a, second: b, step };
      };
    const s = tall ? 1.42 : 1.3, // a little larger than life
      out: Person[] = [];
    // only where they can be seen from head to foot: not under the names, nor half behind the edge of the water
    for (const tier of (tall ? [1, 2, 3, 4, 8] : [1, 2, 3, 7]).filter((i) => i >= top)) {
      const round = lap(tier, 0),
        pace = (0.36 + 0.05 * (tier % 3)) * (tier % 2 ? 1 : -1),
        rate = (Math.abs(pace) * 5.1) / s,
        walk = (kind: Kind, d: number, k = 1) => out.push({ ...dress(kind, [rnd() * 9, rate / k]), walk: { tier, d, pace, s: s * k * (0.94 + rnd() * 0.06) } });
      for (let d = 1 + rnd() * 3; d < round - 1.8; d += 1.75 + rnd() * rnd() * (tier > 6 ? 15 : 24)) {
        const kind = any(['carrier', 'carrier', 'garlander', 'garlander', 'balancer', 'gentleman', 'gentleman', 'gentleman'] as const);
        walk(kind === 'balancer' && tier === 7 ? 'carrier' : kind, d); // her pot would touch the names overhead
        if (rnd() < 0.3) walk('child', (d += 1.15), 0.74);
      }
    }
    /* sitting with their back to the wall, the height of the seat given */
    const sit = (kind: Kind, [nx, nz]: Wall, tier: number, u: number, off: number, y: number, rate: number) => {
      const r = (nx ? Xi(tier) : Zi(tier)) + off;
      const turn = (rnd() - 0.5) * 0.3;
      out.push({
        ...dress(kind, [rnd() * 9, rate]),
        at: upright(V(nx * r + (nx ? 0 : u), -tier * HT + y, nz * r + (nx ? u : 0)), V(-nx + nz * turn, 0, -nz - nx * turn), s).clone(),
      });
    };
    const [low, right, topW, left] = WALL,
      gap = X0 * SC * (tall ? 0.5 : 0.36);
    for (const [kind, wall, u] of (tall
      ? [
          ['bather', topW, -0.4],
          ['bather', topW, 0.55],
          ['elder', low, 0.2],
          ['bather', low, -0.8],
        ]
      : [
          ['bather', topW, -gap - 0.5],
          ['bather', topW, -gap + 0.55],
          ['elder', low, -gap - 1.1],
          ['bather', low, gap],
          ['bather', left, -5.4],
          ['bather', left, -4.3],
          ['elder', right, 4.6],
          ['bather', right, 5.7],
        ]) as [Kind, Wall, number][])
      sit(kind, wall, L, u, tall ? -0.1 : 0.02, 0.61, 0.8);
    const resting: Person[] = [];
    if (!tall) {
      // on the second step, either side of a nook
      const walking = out.length;
      for (const [wall, u, a, b] of [
        [left, 0.79, 'elder', 'bather'],
        [right, -0.27, 'bather', 'elder'],
      ] as [Wall, number, Kind, Kind][])
        [a, b].forEach((kind, i) => sit(kind, wall, 7, nook(wall, 7, u * Z0 * SC) + (i ? 0.62 : -0.62), clear(DX) + 0.16, HT / 3, 0));
      const rest = (kind: Kind, x: number, z: number, y: number, way: [number, number], k = 1) =>
        out.push({ ...dress(kind, [0, 0]), at: upright(V(x, y - YARD * HT, z), V(way[0], 0, way[1]), s * k).clone() });
      if (yards) {
        const { elephant, camel, tent, awning } = corners();
        if (elephant.cane) rest('child', elephant.cane + 0.1, elephant.z - 0.55, 0, [-1, 0.1], 0.8);
        rest('gentleman', camel.x - 3.2 * camel.k, camel.z + 0.45, 0, [1, -0.3]);
        rest('elder', tent.mat - 0.35, tent.z - 0.5, 0.14, [0.3, 1]);
        rest('bather', tent.mat - 0.2, tent.z + 0.6, 0.14, [-0.2, 1]);
        rest('bather', awning.mat + 0.45, awning.z + 0.4, 0.14, [0.2, -1]);
        const k = stall();
        rest('bather', Xi(YARD) + 0.55 + 1.45 * k, 0.72 * k, 0.14 * k, [-1, 0.1], k);
      }
      resting.push(...out.splice(walking));
    }
    /* the outer ledges are beyond the edge of a wide window all the way round. Nobody is needed there */
    const inside = (tier: number) => {
      for (let d = 0; d < lap(tier, d); d += 0.5) {
        const { x, y } = _p.project(cam);
        if (Math.abs(x) < 1.03 && Math.abs(y) < 1.06) return true;
      }
      return false;
    };
    const empty = [1, 2, 3, 4].filter((tier) => !inside(tier));
    return { about: out.filter(({ walk }) => !walk || !empty.includes(walk.tier)), resting };
  }
  /* everyone of one kind together, in detail and as their shadows need them */
  function* crowds(who: Person[]): Steps<Crowd[]> {
    const out: Crowd[] = [];
    for (const kind of new Set(who.map((p) => p.kind))) {
      const l = who.filter((p) => p.kind === kind),
        at = ident(l.length),
        shapes = [modest && !forced ? 0.5 : 0.75, 0.4].map((d) => roughly(d, PEOPLE[kind]));
      l.forEach((p, i) => p.at?.toArray(at.array, i * 16));
      const look = (
        [
          ['aC', 3, (p) => rgb(p.silk).toArray()],
          ['aE', 3, (p) => rgb(p.second).toArray()],
          ['aW', 2, (p) => p.step],
        ] as [string, number, (p: Person) => number[]][]
      ).map(([name, size, of]) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(l.flatMap(of)), size);
        shapes.forEach((g) => g.setAttribute(name, a));
        return a;
      });
      out.push({ who: l, at, look, fine: shapes[0], rough: shapes[1], drawn: [] });
      yield;
    }
    return out;
  }
  const _q = new THREE.Quaternion(),
    _e = new THREE.Euler(),
    _s = V(),
    _w = new THREE.Matrix4(),
    _m = new THREE.Matrix4(),
    _u = V(),
    _f = V(),
    _r = V(),
    _d = V(),
    _p = V();
  function stroll(t: number) {
    // one paper boat, and now and then three parakeets
    const { mv } = set!;
    {
      const g = tall ? 0.7 : 1.15,
        a = -X0 * SC + 2.2 * g,
        b = X0 * SC - 4.4 * (tall ? 0.62 : 1.05),
        q = (t / 70 + 0.3) % 2,
        f = q < 1 ? q : 2 - q,
        way = q < 1 ? 1 : -1,
        x = mix(a, b, smooth(f));
      _m.compose(
        _p.set(x, -D + 0.75, -Z0 * SC + (tall ? 1.3 : 1.55) * g + Math.sin(t * 0.8) * 0.05),
        _q.setFromEuler(_e.set(Math.sin(t * 0.9) * 0.06, Math.sin(t * 0.23) * 0.16, Math.sin(t * 1.1) * 0.05)),
        _s.set(g * way, g, g),
      ).toArray(mv.boat.array, 0);
      mv.boat.needsUpdate = true;
    } // back and forth along the far edge, above the words
    const T = 26,
      q = ((t + 14) % T) / 7.5,
      side = Math.floor((t + 14) / T) % 2 ? 1 : -1,
      over = ((Xi(7) + DX / 2) * (cam.position.y + 3)) / (cam.position.y + 7 * HT); // seen from here they pass over the ledge beside the water, clear of the signs
    for (let i = 0; i < 3; i++) {
      const on = q < 1 && !RM,
        y = -3 + i * 0.25,
        z = side * mix(34, -34, q) + [0, 1.5, 1.7][i] * side * 1.1,
        x = side * (over + [0, -1.1, 1.0][i] + Math.sin(q * 9 + i) * 0.8),
        g = on ? 1.05 : 0.0001;
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, side > 0 ? Math.PI : 0, Math.sin(q * 9 + i) * 0.15, 'YXZ')), _s.set(g, g, g)).toArray(
        mv.birds.array,
        i * 16,
      );
      const f = Math.sin(t * 13 + i * 1.7) * 0.75;
      for (const s of [0, 1]) {
        _w.compose(_p.set(0, 0.04, 0.1), _q.setFromEuler(_e.set(0, 0, s ? Math.PI - f : f)), _s.set(1, 1, 1));
        _w.premultiply(_m).toArray(mv.wings.array, (i * 2 + s) * 16);
      }
    }
    mv.birds.needsUpdate = mv.wings.needsUpdate = true;
  }

  /* Once round a ledge, along the strip in front of its steps and turning at the corners: where someone is when they have gone this far (_p), and which way that is (_f). Gives back how long it is. */
  function lap(tier: number, d: number) {
    const strip = (dr: number) => Math.max(clear(dr) / 2 + EDGE, tall && tier === L ? 0.5 : 0), // behind those who sit at the edge of the water
      hx = Xi(tier) + strip(DX),
      hz = Zi(tier) + strip(DZ),
      r = 0.45,
      bend = (r * Math.PI) / 2,
      round = 4 * (hx + hz - 2 * r + bend);
    d = ((d % round) + round) % round;
    for (const [nx, nz] of WALL) {
      const h = nx ? hx : hz,
        len = 2 * ((nx ? hz : hx) - r),
        on = Math.min(d, len) - len / 2,
        a = clamp(d - len, 0, bend) / r,
        c = Math.cos(a),
        s = Math.sin(a),
        away = h - r + r * c,
        along = on + r * s;
      if ((d -= len + bend) > 0) continue;
      _p.set(nx * away + nz * along, -tier * HT, nz * away - nx * along);
      _f.set(nz * c - nx * s, 0, -nx * c - nz * s);
      break;
    }
    return round;
  }
  function walk(t: number) {
    let n = 0;
    for (const { who, at } of people) {
      who.forEach(({ walk: w, step }, i) => {
        if (!w) return;
        lap(w.tier, w.d + w.pace * t);
        _p.y += Math.abs(Math.sin(step[0] + t * step[1])) * 0.03;
        upright(_p, _d.copy(_f).multiplyScalar(Math.sign(w.pace)), w.s).toArray(at.array, i * 16);
        _m.makeRotationY(Math.atan2(_f.x, _f.z))
          .scale(_s.set(w.s, w.s, w.s))
          .setPosition(_p)
          .toArray(under.array, n++ * 16);
      });
      at.needsUpdate = true;
    }
    under.needsUpdate = true;
  }
  /* More than half of those who walk round are outside the window at any moment. Whoever can be seen, or whose shadow can, moves to the front of the lists, and only that many are drawn. */
  function sift() {
    const sun = own.uDir.value as THREE.Vector3;
    for (const { who, at, look, drawn } of people) {
      let n = 0;
      for (let i = 0; i < who.length; i++) {
        _p.fromArray(at.array, i * 16 + 12);
        _f.copy(_p)
          .addScaledVector(sun, -(2.5 + D + _p.y) / sun.y)
          .project(cam); // the end of their shadow, should it fall as far as the water
        _p.project(cam);
        if (Math.min(_p.x, _f.x) > 1.05 || Math.max(_p.x, _f.x) < -1.05 || Math.min(_p.y, _f.y) > 1.1 || Math.max(_p.y, _f.y) < -1.1) continue;
        if (i !== n) {
          [who[i], who[n]] = [who[n], who[i]];
          for (const list of [at, ...look]) {
            const { array, itemSize } = list;
            for (let k = 0; k < itemSize; k++) [array[i * itemSize + k], array[n * itemSize + k]] = [array[n * itemSize + k], array[i * itemSize + k]];
            list.needsUpdate = true;
          }
        }
        n++;
      }
      for (const o of drawn) o.count = n;
    }
  }

  /* ---------- light ---------- */
  type Target = THREE.WebGLRenderTarget;
  const U = { uTime: { value: 0 }, uDim: { value: new THREE.Vector4() }, uFar: { value: new THREE.Vector4() }, uNear: { value: new THREE.Vector4() } };
  const lightSet = (): Uniforms => ({
    ...U,
    uR: { value: STONE.ramp.map(rgb) },
    uLip: { value: rgb(STONE.lip) },
    uSun: { value: V() },
    uSky: { value: V() },
    uDir: { value: V(0, 1, 0) },
    uLamp: { value: 0 },
    uWd: { value: V() },
    uWb: { value: V() },
    uCc: { value: V() },
    uSM: { value: new THREE.Matrix4() },
    uSh: { value: null },
    uTx: { value: 1 },
  });
  const own = lightSet(), // the light of this moment
    kept: Uniforms = { ...lightSet(), uTime: { value: 3 }, uAM: { value: new THREE.Matrix4() }, uAh: { value: null }, uAx: { value: 1 } }, // that of the hour being drawn
    laid = { uA: { value: null as THREE.Texture | null }, uB: { value: null as THREE.Texture | null }, uK: { value: 0 }, uRes: { value: new THREE.Vector2() } },
    passing = { uMv: { value: null as THREE.Texture | null }, uMx: { value: 1 } },
    LIT = 0.8, // even by day: it is dim down there
    glowing = [{ value: LIT }, { value: LIT }]; // the lamps, now and in the drawings
  const cA = V(),
    cB = V(),
    blend = (v: THREE.Vector3, a: number[], b: number[], t: number) => v.set(a[0], a[1], a[2]).lerp(cB.set(b[0], b[1], b[2]), t),
    blendHex = (v: THREE.Vector3, a: string, b: string, t: number) => v.copy(cA.copy(rgb(a))).lerp(rgb(b), t);
  /* the light at any moment, mixed from the hour it is leaving and the hour it is going to */
  function setLight(u: Uniforms, from: number, to: number, k: number) {
    const a = HOURS[from],
      b = HOURS[to];
    blend(u.uSky.value, a.sky, b.sky, k);
    blend(u.uSun.value, a.sun, b.sun, k);
    blendHex(u.uWd.value, a.water[0], b.water[0], k);
    blendHex(u.uWb.value, a.water[1], b.water[1], k);
    blendHex(u.uCc.value, a.calm, b.calm, k);
    u.uLamp.value = mix(a.lamp, b.lamp, k);
    // the sun takes the shorter way round
    const turn = Math.atan2(Math.sin(b.az - a.az), Math.cos(b.az - a.az)),
      az = a.az + turn * k,
      el = mix(a.el, b.el, k);
    u.uDir.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
  }
  const lightCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 130);
  const shadowMap = (size: number): Target =>
    new THREE.WebGLRenderTarget(size, size, {
      format: THREE.RedFormat, // nobody looks at its colours
      depthTexture: Object.assign(new THREE.DepthTexture(size, size, THREE.UnsignedIntType), {
        compareFunction: THREE.LessEqualCompare,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      }),
    });
  const drop = (t: Target | undefined) => {
    t?.depthTexture?.dispose();
    t?.dispose();
  };
  function cast(scene: THREE.Scene, map: Target, dir: THREE.Vector3, into: THREE.Matrix4) {
    lightCam.position.set(dir.x * 62, dir.y * 62 - D / 2, dir.z * 62);
    lightCam.up.set(0, 0, 1);
    lightCam.lookAt(0, -D / 2, 0);
    lightCam.updateMatrixWorld();
    into.multiplyMatrices(lightCam.projectionMatrix, lightCam.matrixWorldInverse.copy(lightCam.matrixWorld).invert());
    R.setRenderTarget(map);
    R.render(scene, lightCam);
    R.setRenderTarget(null);
  }
  const still = shadowMap(modest ? 1024 : 2048), // cast by what stands still, on what moves
    moving = shadowMap(modest ? 1024 : 2048); // cast by what moves, on what stands still
  own.uSh.value = still.depthTexture;
  own.uTx.value = 1 / still.width;
  passing.uMv.value = moving.depthTexture;
  passing.uMx.value = 1 / moving.width;

  /* ---------- the drawings ---------- */
  let rock: THREE.Scene, // everything that stands still, and the wells below it
    scene: THREE.Scene | undefined, // what is drawn every frame
    caster: THREE.Scene, // what throws a shadow, still and moving
    movers: THREE.Scene,
    fineCaster: THREE.Scene, // the same as caster, in full detail, for the drawings
    below: THREE.Object3D[] = [], // the wells further down
    sunMap: Target | undefined,
    skyMap: Target | undefined;
  const way = V(),
    brim = new THREE.Vector4(); // the edges of the water on screen, as fractions from the lower left corner
  const plates = createPlates(R, {
    passes: modest && !forced ? 8 : 16,
    tile: 512,
    keep: modest ? 3 : HOURS.length,
    hours: HOURS.length,
    light(hour, n, of) {
      sunMap ??= shadowMap(modest ? 2048 : 4096);
      if (!skyMap) {
        skyMap = shadowMap(modest ? 1024 : 2048);
        R.setRenderTarget(skyMap);
        R.clear(); // a quick pass does without it, but some drivers draw nothing at all while it is blank
        R.setRenderTarget(null);
      }
      kept.uSh.value = sunMap.depthTexture;
      kept.uTx.value = 1 / sunMap.width;
      kept.uAh.value = skyMap.depthTexture;
      kept.uAx.value = 1 / skyMap.width;
      setLight(kept, hour, hour, 0);
      glowing[1].value = Math.max(LIT, kept.uLamp.value);
      kept.uAll.value = of > 1 ? 1 : 0;
      // every pass sees another spot of the sun, and another part of the sky. In this order the first few are spread over all of it already
      const m = (n * 7) % of,
        a = m * 2.399963,
        d = kept.uDir.value as THREE.Vector3;
      if (of > 1) {
        const r = Math.sqrt((m + 0.5) / of);
        _u.crossVectors(d, _f.set(0, 1, 0)).normalize();
        _r.crossVectors(d, _u);
        d.addScaledVector(_u, Math.cos(a) * r * 0.02)
          .addScaledVector(_r, Math.sin(a) * r * 0.02)
          .normalize();
        way.set(Math.cos(a) * r * 0.92, Math.sqrt(1 - r * r * 0.85), Math.sin(a) * r * 0.92).normalize();
        cast(fineCaster, skyMap, way, kept.uAM.value);
      }
      cast(fineCaster, sunMap, d, kept.uSM.value);
    },
    within(x0, y0, x1, y1) {
      // they only show through the water
      const see = x1 > brim.x && x0 < brim.z && y1 > brim.y && y0 < brim.w;
      below.forEach((o) => (o.visible = see));
    },
  });
  kept.uAll = { value: 1 };

  /* ---------- build ---------- */
  /* Exactly one drawn pixel to each pixel of the screen, or a whole number of them, at any zoom.
     Short of graphics memory, a browser quietly hands over a smaller canvas than it was asked for, and the picture would be cut off. So look at what came back, and draw at that. */
  function fitCanvas(): [number, number] {
    const box = cv.getBoundingClientRect();
    let w = 1,
      h = 1;
    for (let i = 0; i < 5; i++) {
      w = Math.max(1, Math.round(box.width * dpr()));
      h = Math.max(1, Math.round(box.height * dpr()));
      R.setPixelRatio(1);
      R.setSize(w, h, false);
      const got = R.getContext().drawingBufferWidth / w;
      if (!(got > 0) || got > 0.98) break;
      setRoom(dpr() * got);
    }
    laid.uRes.value.set(w, h);
    return [w, h];
  }
  const starved = () => {
    const gl = R.getContext();
    for (let i = 0, e; i < 8 && (e = gl.getError()); i++) if (e === gl.OUT_OF_MEMORY) return true;
    return false;
  };
  const clean = (s?: THREE.Scene) =>
    s?.traverse((o) => {
      const { geometry, material } = o as Partial<THREE.Mesh>;
      geometry?.dispose();
      (material as THREE.Material | undefined)?.dispose();
    });
  let panels: THREE.Texture[] = [],
    petals: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>,
    built: Shape | '' = '';
  const lens = new THREE.Matrix4(); // the view as it is drawn, before it is stretched to fit this window
  function* making(shape: Shape): Steps {
    const { w, h, pool, yards: any } = SHAPES[shape],
      a = w / h;
    built = shape;
    W = w;
    H = h;
    tall = a < 1;
    [rock, scene, caster, movers, fineCaster].forEach(clean);
    panels.forEach((t) => t.dispose());
    Z0 = a > 1 ? 24 : 33;
    X0 = (Z0 * a * pool.w) / pool.h;
    DX = (X0 * (1 - SC)) / L;
    DZ = (Z0 * (1 - SC)) / L;
    U.uDim.value.set(X0, Z0, DX, DZ);
    // the camera never moves; only the middle of the picture is shifted, to sit under the words
    cam = new THREE.PerspectiveCamera(62, a, 0.25, 320);
    cam.position.set(0, (Z0 * SC) / (TAN * pool.h) - D, 0);
    cam.up.set(0, 0, -1);
    cam.lookAt(0, -D, 0);
    cam.updateMatrixWorld();
    cam.projectionMatrix.elements[8] = 1 - pool.x * 2;
    cam.projectionMatrix.elements[9] = pool.y * 2 - 1;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    lens.copy(cam.projectionMatrix);
    const ext = Math.hypot(X0, Z0) + 2;
    Object.assign(lightCam, { left: -ext, right: ext, top: ext, bottom: -ext });
    lightCam.updateProjectionMatrix();

    arch = yield* arches(any);
    yards = any ? measured() : null;
    for (const [u, y] of [
      [U.uFar, yards?.far],
      [U.uNear, yards?.near],
    ] as [{ value: THREE.Vector4 }, Yard | undefined][])
      y ? u.value.set(y.from, y.to, y.back, y.front) : u.value.set(1e6, 0, 0, 0);
    panels = [];
    for (const s of arch.spot) {
      panels.push(sign(s));
      yield;
    }
    set = yield* furnish();
    const spotOn = (i: number) =>
      [V(Xi(i), -i * HT, 0), V(-Xi(i), -i * HT, 0), V(0, -i * HT, Zi(i)), V(0, -i * HT, -Zi(i))].some(
        (p) => Math.max(Math.abs(p.project(cam).x), Math.abs(p.y)) < 1.2, // with some to spare: a window may show a little more than the drawing it gets
      );
    let first = 0;
    while (first < 5 && !spotOn(first + 1)) first++; // the highest ledge with anything to see on it
    const wall = stone(yards ? Math.min(first, 3) : first),
      whole = stone(0),
      sunk = stone(0, false),
      glow = glows(first),
      lamps = glows(0);
    yield;
    const { about, resting } = folk(first),
      walkers = about.filter((p) => p.walk).length;
    people = yield* crowds(about);
    const seated = yield* crowds(resting);
    people.forEach(({ at }) => at.setUsage(THREE.DynamicDrawUsage));
    under = ident(walkers + set.under.length);
    set.under.forEach((M, i) => M.toArray(under.array, (walkers + i) * 16));
    under.setUsage(THREE.DynamicDrawUsage);

    const add = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, order = 0, at?: THREE.InstancedBufferAttribute) => {
      const o = at ? new THREE.InstancedMesh(g, m, at.count) : new THREE.Mesh(g, m);
      if (at) (o as THREE.InstancedMesh).instanceMatrix = at;
      o.frustumCulled = false;
      o.renderOrder = order;
      to.add(o);
      return o;
    };
    const both = { side: THREE.DoubleSide },
      clear = { transparent: true, depthWrite: false, ...both },
      adding = { ...clear, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor },
      mat = (light: Uniforms, vertexShader: string, fragmentShader: string, more: Uniforms = {}, o: THREE.ShaderMaterialParameters = {}) =>
        new THREE.ShaderMaterial({ uniforms: { ...light, ...more }, vertexShader, fragmentShader, defines: light === kept ? { PLATE: '' } : {}, ...o }),
      dull = (vertexShader: string, uniforms: Uniforms = {}) =>
        new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', ...both }),
      bare = () => Object.assign(new THREE.Scene(), { matrixAutoUpdate: false });

    /* ---- what throws a shadow */
    caster = bare();
    movers = bare();
    fineCaster = bare();
    const dS = dull(VSTONE),
      dM = dull(VMESH),
      dI = dull(VINST);
    for (const fine of [false, true]) {
      const to = fine ? fineCaster : caster;
      add(to, whole, dS);
      (fine ? arch.carved : [arch.plain]).forEach((g) => add(to, g, dM));
      arch.spot.forEach((s) => add(to, s.g, dM));
      [...(fine ? [...set.things, ...set.beads] : set.rough), ...set.lotus].forEach(([g, t]) => add(to, g, dI, 0, t));
    }
    const dW = dull(VWALK, { uTime: U.uTime });
    people.forEach((c) => c.drawn.push(add(movers, c.rough, dW, 0, c.at) as THREE.InstancedMesh));
    set.beasts.forEach(({ rough, at, bones }) => add(movers, rough, dull(VBEAST, { uBone: { value: bones } }), 0, at));
    set.moving.forEach(([g, t]) => add(movers, g, dI, 0, t));
    seated.forEach(({ rough, at }) => add(fineCaster, rough, dull(VWALK, { uTime: kept.uTime }), 0, at));

    /* ---- what stands still, to be drawn once for every hour: this well, and the two below it that show through the water */
    rock = bare();
    const K1 = mat(kept, VSTONE, FSTONE),
      K3 = mat(kept, VINST, FINST, { uKind: { value: 0 } }, both),
      K4 = mat(kept, VMESH, FARCH),
      K5 = panels.map((t) => mat(kept, VMESH, FPANEL, { uA: { value: t } })),
      K6 = mat(kept, VMESH, FBELOW, {}, { transparent: true }),
      K7 = mat(kept, VGLOW, FGLOW, { uLamp: glowing[1] }, adding),
      K8 = mat(kept, VWALK, FINST, { uKind: { value: 0.2 } }, both),
      surface = new THREE.PlaneGeometry(X0 * SC * 2, Z0 * SC * 2, 1, 1).rotateX(-Math.PI / 2).translate(0, -D + 0.25, 0),
      lower = new THREE.Matrix4()
        .makeRotationY(Math.PI)
        .scale(V(SC, SC, SC))
        .setPosition(0, -D - 0.03, 0); // a little below the lowest ledge, or the tops of its walls would show through the floor
    surface.setAttribute('tone', new THREE.Float32BufferAttribute([0, 0, 0, 0], 1));
    below = [];
    for (let j = 0; j < 3; j++) {
      const G = new THREE.Group(),
        order = 10 + (2 - j) * 10; // solid things from the top down, then the deepest water first
      G.matrixAutoUpdate = false;
      for (let i = 0; i < j; i++) G.matrix.multiply(lower);
      G.matrixWorldNeedsUpdate = true;
      const only = (g: THREE.BufferGeometry, m: THREE.Material, at?: THREE.InstancedBufferAttribute) => (add(G, g, m, j, at).frustumCulled = true); // left out of the tiles it is not in
      if (j) {
        add(G, arch.plain, K4, j);
        arch.spot.forEach((s, i) => add(G, s.g, K5[i], j));
        add(G, sunk, K1, j);
        add(G, surface, K6, order);
        add(G, lamps, K7, order + 1);
        below.push(G);
      } else {
        arch.carved.forEach((g) => only(g, K4));
        arch.spot.forEach((s, i) => only(s.g, K5[i]));
        [...set.things, ...set.beads].forEach(([g, t]) => only(g, K3, t));
        seated.forEach(({ fine, at }) => add(G, fine, K8, 0, at));
        add(G, wall, K1);
      }
      rock.add(G);
    }

    /* ---- what every frame draws */
    scene = bare();
    const P = { ...laid, ...passing };
    const flat = mat(own, VMESH, FPASTE, P),
      alive = mat(own, VINST, FINST, { uKind: { value: 0 } }, both),
      walking = mat(own, VWALK, FINST, { uKind: { value: 0.2 } }, both);
    add(scene, arch.plain, flat);
    arch.spot.forEach((s) => add(scene!, s.g, flat));
    add(scene, wall, mat(own, VSTONE, FPASTE, P));
    people.forEach((c) => c.drawn.push(add(scene!, c.fine, walking, 0, c.at) as THREE.InstancedMesh));
    set.beasts.forEach(({ fine, at, bones }) => add(scene!, fine, mat(own, VBEAST, FINST, { uKind: { value: 0.2 }, uBone: { value: bones } }, both), 0, at));
    add(
      scene,
      new THREE.PlaneGeometry(0.98, 0.92).rotateX(-Math.PI / 2).translate(0, 0.02, 0),
      mat(own, VUNDER, FUNDER, {}, { transparent: true, depthWrite: false }),
      0,
      under,
    );
    [...set.moving, ...set.lotus].forEach(([g, t]) => add(scene!, g, alive, 0, t));
    // the water. What is seen through it must come from inside its own edges
    add(scene, surface, mat(own, VMESH, FWATER, { ...P, uCalm: { value: 0.95 }, uPool: { value: brim } }, { transparent: true }), 1);
    // koi under the surface, each with its shadow on the floor of the pool
    fish = [];
    const wild = rng(77),
      count = tall ? 5 : 9,
      size = tall ? 1.15 : 1.75,
      looks: number[] = [];
    for (let i = 0; i < count; i++) {
      const th = (i / count) * TAU + wild() * 0.4,
        way = i % 3 ? 1 : -1,
        p = ringAt(th, 0.4 + wild() * 0.6);
      fish.push({ x: p[0], z: p[1], a: th, s: size * (0.72 + wild() * 0.5), lane: wild(), way, pace: 0.55 + wild() * 0.5 });
      looks.push(wild(), wild(), wild());
    }
    shoal = ident(count);
    shoal.setUsage(THREE.DynamicDrawUsage);
    const body = koi();
    body.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(looks), 3));
    for (const shade of [1, 0]) add(scene, body, mat(own, VKOI, FKOI, { uShade: { value: shade } }, clear), 2, shoal);
    for (let i = 0; i < 90; i++) swim(0.1);
    petals = add(
      scene,
      flowers(9),
      mat(
        own,
        VPETAL,
        FPETAL,
        { uPs: { value: tall ? 0.52 : 0.46 }, uFl: { value: 0 }, uOn: { value: 1 }, uPa: { value: V() }, uPb: { value: V() } },
        { ...clear, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor },
      ),
      3,
    ) as typeof petals;
    add(scene, glow, mat(own, VGLOW, FGLOW, { uLamp: glowing[0] }, adding), 4);
  }
  /* the same view in the window as it is now: the drawing it was built for ends up where the page wants it */
  function aim({ x, y, w, h }: Fit) {
    const cw = cv.clientWidth || innerWidth,
      ch = cv.clientHeight || innerHeight;
    _m.set(w / cw, 0, 0, (2 * x + w) / cw - 1, 0, h / ch, 0, 1 - (2 * y + h) / ch, 0, 0, 1, 0, 0, 0, 0, 1);
    cam.projectionMatrix.multiplyMatrices(_m, lens);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const edge = (s: number): [number, number] => {
      const p = V(s * X0 * SC, -D + 0.25, -s * Z0 * SC).project(cam);
      return [(p.x + 1) / 2 - (s * 2) / cw, (p.y + 1) / 2 - (s * 2) / ch];
    };
    brim.set(...edge(-1), ...edge(1));
    fitCanvas();
  }
  /* The drawings are kept at exactly the screen's own pixels, or on a machine with power to spare at up to 4K, where the canvas is that fine too. With too little graphics memory, coarser until it fits. */
  let quick = forced;
  function* drawing(first = false): Steps {
    const box = cv.getBoundingClientRect();
    let per = quick ? extra() : 1;
    for (let i = 0; i < 4; i++) {
      const q = Math.min(native(), dpr());
      plates.aim(rock, cam, Math.round(box.width * q) * per, Math.round(box.height * q) * per, per);
      starved();
      yield* plates.drawing(hour, first, first);
      if (!starved()) break;
      if (per > 1) per = 1;
      else setRoom(dpr() * 0.75);
      fitCanvas();
    }
    sunAt = -1;
    resting = false;
    if (window.__manual) Object.assign(window, { __parts: { scene, rock, caster, fineCaster, movers, plates, kept } });
  }
  const meshes = (s: THREE.Scene) => {
      const out: THREE.Mesh[] = [];
      s.traverse((o) => o instanceof THREE.Mesh && out.push(o));
      return out;
    },
    /* one for every shader in it */
    samples = (s: THREE.Scene) => meshes(s).filter((o, i, l) => l.findIndex((x) => x.material === o.material) === i);
  /* A driver takes a moment over the first use of a shader. So before the first real picture each of them gets a turn by itself, out of sight. */
  function* warming(s: THREE.Scene, draw: () => void): Steps {
    const things = meshes(s);
    for (const one of samples(s)) {
      things.forEach((o) => (o.visible = o === one));
      draw();
      yield true;
    }
    things.forEach((o) => (o.visible = true));
  }
  const breath = () => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done)));
  let gone = false;
  /* until the chip is done with the shaders it was given. Three's own way of waiting (compileAsync) fails if the chip is reset meanwhile */
  async function compiled() {
    while (!gone && (R.info.programs as unknown as { isReady(): boolean }[]).some((p) => !p.isReady())) await new Promise((r) => setTimeout(r, 10));
  }
  /* As many steps at a time as the chip does in a hundredth of a second, however fast it is. Then it is waited for, and that is when the page gets its turn. */
  async function paced(steps: Steps) {
    const gl = R.getContext() as WebGL2RenderingContext;
    for (let n = 1; !gone && !gl.isContextLost();) {
      const then = performance.now();
      for (let i = 0; i < n; i++) if (steps.next().done) return;
      const drawn = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!;
      gl.flush();
      do await new Promise((r) => setTimeout(r));
      while (!gone && !gl.isContextLost() && gl.getSyncParameter(drawn, gl.SYNC_STATUS) === gl.UNSIGNALED);
      gl.deleteSync(drawn);
      n = clamp(Math.round(n * clamp(10 / (performance.now() - then), 0.5, 2)), 1, 64);
    }
  }
  /* a few steps, then the page's turn */
  async function calmly(steps: Steps) {
    for (let t = performance.now(), s = steps.next(); !s.done && !gone; s = steps.next())
      if (s.value || performance.now() - t > 6) {
        await breath();
        t = performance.now();
      }
  }

  /* ---------- one frame ---------- */
  const HOLD = 0.4; // it begins as still as the pictures it takes over from, and comes to life once they are gone
  let time = 0,
    since = 0, // it was first on screen, in seconds
    frameNo = 0,
    hour = 0,
    sunAt = -1,
    tiles = 0.5, // to a frame
    most = 24, // what was once too many
    due = 0,
    resting = false; // every drawing is finished
  function frame(dt: number, v: View) {
    if (!scene) return;
    since += dt;
    const life = RM ? 0 : dt * smooth((since - HOLD) / 1.2);
    time += life;
    frameNo++;
    U.uTime.value = time;
    const { from, k } = v,
      to = k > 0 ? v.to : from,
      h = HOURS[k < 0.5 ? from : to],
      u = petals.material.uniforms;
    hour = k < 0.5 ? from : to;
    setLight(own, from, to, k);
    glowing[0].value = Math.max(LIT, own.uLamp.value);
    u.uFl.value = h.flower;
    u.uPa.value.copy(rgb(h.petals[0]));
    u.uPb.value.copy(rgb(h.petals[1]));
    u.uOn.value = HOURS[from].flower === HOURS[to].flower ? 1 : smooth(Math.abs(k - 0.5) * 4);
    laid.uA.value = plates.of(from, to);
    laid.uB.value = k > 0 ? plates.of(to, from) : laid.uA.value;
    laid.uK.value = k;
    walk(time);
    sift();
    set!.beasts.forEach(({ kind, bones }) => bend(kind, time, bones));
    stroll(time);
    swim(life);
    const sun = from + to * 10 + k * 1000;
    if (sun !== sunAt) cast(caster, still, own.uDir.value, own.uSM.value); // it only moves from one section to the next
    if (sun !== sunAt || frameNo % 2) cast(movers, moving, own.uDir.value, own.uSM.value);
    sunAt = sun;
    R.render(scene, cam);
    // whatever is left to draw of the stone, a few tiles at a time, as many as the machine has time for
    if (!v.moving && !resting && !window.__manual) {
      if (dt > 1 / 48) {
        most = Math.max(0.2, tiles * 0.8);
        tiles = most * 0.6;
      } else tiles = Math.min(24, tiles * (tiles < most ? 1.06 : 1.002));
      due = Math.min(due + tiles, 24);
      const now = Math.floor(due);
      due -= now;
      if (now && !plates.work(hour, now)) {
        resting = true;
        drop(sunMap);
        drop(skyMap);
        sunMap = skyMap = undefined;
      }
    }
  }

  /* a panel, in fractions of the drawing. One turned on its side has its length along the height of it */
  const lettered = ({ name, nx, w, h, size, room, unit, text }: Spot): Sign => {
    const q = text.clone().applyMatrix4(cam.matrixWorldInverse).applyMatrix4(lens);
    return {
      name,
      turn: nx ? -90 * nx : 0,
      x: (q.x + 1) / 2,
      y: (1 - q.y) / 2,
      w: (w * unit) / (nx ? H : W),
      h: (h * unit) / (nx ? W : H),
      size: size / h,
      room: room / w,
    };
  };
  return {
    async prepare(fit, at) {
      hour = at;
      const now = () => frame(0, { from: at, to: at, k: 0, moving: true }),
        measure = async () => {
          let ms = Infinity;
          for (let i = 0; i < 3 && !gone; i++) {
            await breath();
            ms = Math.min(ms, this.cost());
          }
          return ms;
        };
      await calmly(making(fit.shape));
      aim(fit);
      // one after the other, or the chip has no time for the page
      for (const s of [rock, scene!, caster, movers, fineCaster])
        for (const one of samples(s)) {
          if (gone) return Infinity;
          R.compile(one, cam, s);
          await compiled();
        }
      if (gone) return Infinity;
      plates.compile();
      await compiled();
      if (gone) return Infinity;
      for (const p of R.info.programs ?? []) p.getUniforms(); // answered at once only as long as nothing is being drawn
      const small = new THREE.WebGLRenderTarget(8, 8, { samples: 4 });
      await calmly(
        warming(rock, () => {
          R.setRenderTarget(small);
          R.render(rock, cam);
          R.setRenderTarget(null);
        }),
      );
      small.dispose();
      await calmly(warming(fineCaster, () => cast(fineCaster, still, kept.uDir.value, kept.uSM.value)));
      await paced(drawing(true));
      if (gone) return Infinity;
      await calmly(warming(scene!, now));
      now();
      let ms = await measure();
      if (!gone && !quick && canSharpen() && ms < 3) {
        quick = true;
        setSharp(extra());
        fitCanvas();
        await paced(drawing(true));
        now();
        ms = await measure();
      }
      await this.draw(at);
      return ms;
    },
    async draw(at) {
      hour = at;
      if (!gone && !plates.presentable(at)) await paced(plates.drawing(at, true, true));
      if (gone) return;
      sunAt = -1;
      frame(0, { from: at, to: at, k: 0, moving: true });
    },
    aim(fit) {
      if (gone || !scene) return;
      aim(fit);
      for (const _ of drawing());
    },
    sharpen: () => void fitCanvas(),
    frame,
    finish(at) {
      plates.now(at, true);
      sunAt = -1;
    },
    cost() {
      if (!scene) return Infinity;
      const gl = R.getContext(),
        then = performance.now();
      R.render(scene, cam);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // waits until it has really been drawn
      return performance.now() - then;
    },
    /* where the words go: on the doorways of the wall below, from left to right, and on the other walls */
    signs: (): Signs => ({
      doors: arch.spot
        .filter((a) => a.side === 'low')
        .sort((a, b) => a.c.x - b.c.x)
        .map(lettered),
      names: arch.spot.filter((a) => a.name).map(lettered),
    }),
    destroy() {
      gone = true;
      [rock, scene, caster, movers, fineCaster].forEach(clean);
      scene = undefined;
      panels.forEach((t) => t.dispose());
      plates.dispose();
      [still, moving, sunMap, skyMap].forEach(drop);
      R.setSize(1, 1, false);
      R.dispose();
      R.forceContextLoss();
    },
  };
}
