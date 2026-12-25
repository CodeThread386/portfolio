/* The stone never moves, so it is not drawn over and over. Each hour of it is drawn once, very finely, and kept: a plate. A frame then only lays the plate down and draws what is alive on top.
   A plate is the average of several passes. Each looks through a slightly different part of every pixel, with the sun at a slightly different spot of its disc and the sky lit from a different side,
   so together they have clean edges and soft shadows that no single frame could afford. The work is cut into tiles, a few to a frame, so it never holds up the page.
   Nobody has to wait for all of them: after the first four it looks as it should, and the others only make it finer. */
import * as THREE from 'three';
import { FADD, FFINISH, VQUAD } from './shaders';

type Target = THREE.WebGLRenderTarget;
interface Plate {
  rt: Target;
  n: number; // how many passes are in it. Even a single quick one will do until there is time for more
}
interface Setup {
  /** puts the light of an hour on the rock for the n-th pass of so many, and draws its shadows */
  light(hour: number, n: number, of: number): void;
  /** about to draw this part of the picture, in fractions of it from the lower left corner */
  within(x0: number, y0: number, x1: number, y1: number): void;
  passes: number;
  tile: number; // pixels along the side of a tile
  keep: number; // how many hours there is memory for
  hours: number;
}

const ENOUGH = 4, // passes that make a drawing fit to begin with
  PATIENCE = 700, // milliseconds that may go into the first one, if there could be more of them
  SOFT = 40; // frames in which the finished drawing comes up over the one before

export function createPlates(R: THREE.WebGLRenderer, { light, within, passes, tile, keep, hours }: Setup) {
  const plates: (Plate | undefined)[] = [],
    side = tile + 2, // a tile is drawn with a pixel to spare
    cell: Target = new THREE.WebGLRenderTarget(side, side, { samples: 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
    eye = new THREE.PerspectiveCamera(),
    shift = new THREE.Matrix4(),
    screen = new THREE.PlaneGeometry(2, 2),
    blend = {
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.ConstantAlphaFactor,
      blendDst: THREE.OneMinusConstantAlphaFactor,
    } as const,
    add = new THREE.ShaderMaterial({
      ...blend,
      uniforms: { uT: { value: cell.texture }, uPart: { value: new THREE.Vector2() }, uFrom: { value: new THREE.Vector2() } },
      vertexShader: VQUAD,
      fragmentShader: FADD,
    }),
    finish = new THREE.ShaderMaterial({
      ...blend,
      uniforms: { uT: { value: null as THREE.Texture | null }, uPx: { value: new THREE.Vector2() }, uSharp: { value: 0.16 } },
      vertexShader: VQUAD,
      fragmentShader: FFINISH,
    }),
    sheet = new THREE.Mesh(screen, add),
    table = new THREE.Scene();
  sheet.frustumCulled = false;
  table.add(sheet);
  eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false;
  let W = 0,
    H = 0,
    rock: THREE.Scene,
    cam: THREE.PerspectiveCamera,
    sum: Target | undefined,
    job: { hour: number; of: number; n: number; k: number } | null = null, // k: the tile, -1 for the light before the first one
    fade: { hour: number; left: number } | null = null; // the finished drawing comes up over the first one, not with a jump

  function lay(material: THREE.ShaderMaterial, onto: Target, share: number) {
    sheet.material = material;
    material.blendAlpha = share;
    R.autoClear = false;
    R.setRenderTarget(onto);
    R.render(table, eye);
    R.setRenderTarget(null);
    R.autoClear = true;
  }
  const target = (type: THREE.TextureDataType, filter: THREE.MinificationTextureFilter & THREE.MagnificationTextureFilter) =>
    new THREE.WebGLRenderTarget(W, H, { type, depthBuffer: false, generateMipmaps: false, minFilter: filter, magFilter: filter });

  /* the light for a pass, or one tile of it */
  function step() {
    const { hour, of, n, k } = job!;
    if (k < 0) {
      light(hour, n, of);
      return void (job!.k = 0);
    }
    sum ??= target(THREE.HalfFloatType, THREE.NearestFilter);
    const cols = Math.ceil(W / tile),
      rows = Math.ceil(H / tile),
      x = (k % cols) * tile,
      y = Math.floor(k / cols) * tile,
      w = Math.min(tile, W - x),
      h = Math.min(tile, H - y),
      jx = of > 1 ? ((0.5 + n * 0.7548776662) % 1) - 0.5 : 0,
      jy = of > 1 ? ((0.5 + n * 0.569840291) % 1) - 0.5 : 0,
      // a graphics chip works out slopes for blocks of two by two pixels; the blocks fall differently in every pass, so that none of them show
      bx = n & 1,
      by = (n >> 1) & 1;
    // the same view, with this tile filling it
    shift.set(W / side, 0, 0, (W - 2 * (x - bx) - side + 2 * jx) / side, 0, H / side, 0, (H - 2 * (y - by) - side + 2 * jy) / side, 0, 0, 1, 0, 0, 0, 0, 1);
    eye.projectionMatrix.multiplyMatrices(shift, cam.projectionMatrix);
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    eye.matrixWorld.copy(cam.matrixWorld);
    eye.matrixWorldInverse.copy(cam.matrixWorldInverse);
    within(x / W, y / H, (x + w) / W, (y + h) / H);
    R.setRenderTarget(cell);
    R.render(rock, eye);
    add.uniforms.uPart.value.set(w / side, h / side);
    add.uniforms.uFrom.value.set(bx / side, by / side);
    sum.viewport.set(x, y, w, h);
    lay(add, sum, 1 / (n + 1));
    if (++job!.k < cols * rows) return;
    job!.k = -1;
    if (++job!.n < of) return;
    job = null;
    print(hour, of);
  }
  /* the average of the passes so far goes on the plate */
  function print(hour: number, n: number) {
    finish.uniforms.uT.value = sum!.texture;
    const old = plates[hour];
    plates[hour] = { rt: old?.rt || target(THREE.UnsignedByteType, THREE.LinearFilter), n };
    if (old && n === passes && !rush) fade = { hour, left: SOFT };
    else lay(finish, plates[hour]!.rt, 1);
  }
  let rush = false,
    held = -1; // the hour being left, still on screen
  const start = (hour: number, all: boolean) => {
    if (fade) lay(finish, plates[fade.hour]!.rt, 1); // its average is about to be painted over
    fade = null;
    job = { hour, of: all ? passes : 1, n: 0, k: -1 };
  };
  /* memory is only for the hours nearest to this one */
  function forget(here: number) {
    plates
      .map((p, hour) => ({ p, hour, far: hour === held ? 0 : Math.abs(hour - here) }))
      .filter((x) => x.p)
      .sort((a, b) => a.far - b.far)
      .slice(keep)
      .forEach(({ p, hour }) => {
        p!.rt.dispose();
        plates[hour] = undefined;
        if (fade?.hour === hour) fade = null;
      });
  }
  const poor = (hour: number) => !!plates[hour] && plates[hour]!.n < ENOUGH;
  /* first what somebody is looking at, then a quick one of every other hour, so that they can go anywhere at once, and then the finished ones */
  function next(here: number) {
    if (poor(here)) return start(here, true);
    const near = [...Array(hours).keys()].sort((a, b) => Math.abs(a - here) - Math.abs(b - here)).slice(0, keep);
    const missing = near.find((h) => !plates[h]);
    if (missing !== undefined) return start(missing, false);
    const rough = near.find((h) => plates[h]!.n < passes);
    if (rough !== undefined) start(rough, true);
  }

  return {
    /** a new view of the well: nothing drawn so far is any use. per: pixels of a plate to one of the screen */
    aim(scene: THREE.Scene, camera: THREE.PerspectiveCamera, w: number, h: number, per: number) {
      rock = scene;
      cam = camera;
      job = fade = null;
      plates.forEach((p) => p?.rt.dispose());
      if (w !== W || h !== H) {
        sum?.dispose();
        sum = undefined;
        W = w;
        H = h;
      }
      plates.length = 0;
      finish.uniforms.uPx.value.set(per / w, per / h);
    },
    /** the drawing of an hour, made on the spot if it is not there yet. beside: another one that is on screen with it */
    of(hour: number, beside = hour): THREE.Texture {
      held = beside;
      if (!plates[hour]) this.now(hour, false);
      return plates[hour]!.rt.texture;
    },
    now(hour: number, whole: boolean) {
      for (const _ of this.drawing(hour, whole));
    },
    /** the same, a tile at a time: the drawing is there once this has run to its end. In a hurry it ends as soon as there is enough to show, and work() makes the finished one later */
    *drawing(hour: number, whole: boolean, hurry = false): Generator<true> {
      const then = performance.now();
      start(hour, whole);
      rush = true;
      while (job) {
        step();
        yield true;
        if (hurry && job && job.k < 0 && job.n >= ENOUGH && performance.now() - then > PATIENCE) {
          print(hour, job.n);
          job = null;
        }
      }
      rush = false;
      forget(hour);
    },
    /** hands the chip its own shaders */
    compile() {
      for (const m of [add, finish]) {
        sheet.material = m;
        R.compile(table, eye);
      }
    },
    /** a little more of whatever is still missing. False when there is nothing left to do */
    work(here: number, tiles: number): boolean {
      if (fade) {
        lay(finish, plates[fade.hour]!.rt, 1 / fade.left);
        if (!--fade.left) fade = null;
        return true;
      }
      if (job && job.hour !== here && poor(here)) job = null; // that can wait
      for (let i = 0; i < tiles; i++) {
        if (!job) next(here);
        if (!job) {
          sum?.dispose();
          sum = undefined;
          return false;
        }
        step();
        if (!job) forget(here);
        if (fade) break;
      }
      return true;
    },
    /** it looks as it should already */
    presentable: (hour: number) => (plates[hour]?.n ?? 0) >= ENOUGH,
    dispose() {
      plates.forEach((p) => p?.rt.dispose());
      plates.length = 0;
      for (const x of [sum, cell, screen, add, finish]) x?.dispose();
      sum = undefined;
      job = fade = null;
    },
  };
}
