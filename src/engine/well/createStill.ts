/* The well as pictures: one for each hour, drawn beforehand by the live well (npm run stills) and faded into each other by the scroll.
   Every visit begins on them. The live well takes over with the very same drawing, so nobody can tell when; a machine that cannot draw it stays on the pictures. */
import { breadth, clamp } from '../helpers';
import { SHAPES } from './shapes';
import sets from './stills.json';
import type { Fit, Shape, Sign, Signs, View, Well } from './types';

interface Still extends Signs {
  files: string[]; // one for every hour. Their names change whenever they are drawn again, so an old picture never meets new places for the words
}
const stills: Partial<Record<Shape, Still>> = sets;

export interface StillWell extends Well {
  /** lays the drawing where it belongs in this window */
  aim(fit: Fit): void;
  /** the first picture is on screen */
  shown: Promise<void>;
  /* where the words go: on the doorways below the water, and on the walls */
  doors(): Sign[];
  names(): Sign[];
}

export function createStill(root: HTMLElement): StillWell {
  const sky = root.querySelector<HTMLElement>('.sky')!,
    pics = [...sky.querySelectorAll('img')],
    ready = pics.map(() => false);
  let shape: Shape = 'wide205',
    still: Still | undefined,
    at: Fit = { shape, x: 0, y: 0, w: 1, h: 1 },
    was = '', // what is on screen
    late: ReturnType<typeof setTimeout> | undefined,
    queued: ReturnType<typeof setTimeout> | undefined,
    up!: () => void;
  const shown = new Promise<void>((done) => (up = done));

  const load = (h: number) => {
    const pic = pics[h],
      file = still?.files[h];
    if (!file || pic.dataset.file === file) return;
    pic.dataset.file = file;
    ready[h] = false;
    pic.src = 'well/' + file;
    pic
      .decode()
      .then(() => {
        if (pic.dataset.file === file) ready[h] = true;
      })
      .catch(() => {});
  };

  const place = (s: Sign): Sign => {
    const w = s.w * (s.turn ? at.h : at.w), // a panel turned on its side has its length along the height of the picture
      h = s.h * (s.turn ? at.w : at.h),
      room = s.room * w,
      wider = (at.w * SHAPES[shape].h) / (at.h * SHAPES[shape].w), // than it was drawn
      give = Math.min(1, s.turn ? 1 / wider : wider); // the lotuses beside a name are in the picture: where they are squeezed together, the letters give way
    return { ...s, x: at.x + s.x * at.w, y: at.y + s.y * at.h, w, h, room, size: s.name ? Math.min(s.size * h * give, room / breadth(s.name)) : s.size * h };
  };

  return {
    shown,
    aim(fit) {
      at = fit;
      if (fit.shape !== shape || !still) {
        shape = fit.shape;
        still = stills[shape];
        clearTimeout(queued);
        queued = undefined;
        was = '';
      }
      Object.assign(sky.style, { left: at.x + 'px', top: at.y + 'px', width: at.w + 'px', height: at.h + 'px' });
    },
    frame(_, { from, to, k }: View) {
      const key = [shape, from, to, k.toFixed(3), ready].join();
      if (key === was) return;
      load(from);
      if (k > 0) load(to);
      if (!ready[from] && !(k && ready[to])) return; // keep what is there until the right one has arrived
      const both = ready[from] && ready[to] && from !== to,
        only = ready[from] ? from : to,
        next = pics.map((_, h) =>
          both && k
            ? h === Math.min(from, to)
              ? 1
              : h === Math.max(from, to)
                ? to > from // the later hour lies on top
                  ? k
                  : 1 - k
                : 0
            : +(h === only),
        );
      // a picture that comes late is faded in, not switched on
      if (!document.documentElement.classList.contains('wait') && next.some((o, h) => Math.abs(o - +pics[h].style.opacity) > 0.5)) {
        sky.classList.add('late');
        clearTimeout(late);
        late = setTimeout(() => sky.classList.remove('late'), 400);
      }
      was = key;
      next.forEach((o, h) => Object.assign(pics[h].style, { opacity: clamp(o).toFixed(3), visibility: o ? 'visible' : 'hidden' }));
      up();
      // once the first is up, fetch the others quietly, so a jump to any hour finds its picture waiting
      queued ??= setTimeout(() => !root.hidden && pics.forEach((_, h) => load(h)), 1500);
    },
    doors: () => still?.doors.map(place) ?? [],
    names: () => still?.names.map(place) ?? [],
  };
}
