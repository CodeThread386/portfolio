/* The page. Scrolling is ordinary scrolling; this file turns it into one day passing over the baori.
   React owns what is on the page; this owns where it is and how it moves. */
import gsap from 'gsap';
import { forced, weak } from './device';
import { RM, breadth, clamp, native, setSharp, sharp, smooth } from './helpers';
import { createStill } from './well/createStill';
import { fitted, water } from './well/shapes';
import type { Box, Fit, LiveWell, Shape, Sign, Well } from './well/types';

export interface Ui {
  shown: string | null;
  flat: boolean;
}
/* must render synchronously: the next line usually measures the result */
export type Commit = (change: (ui: Ui) => Partial<Ui>) => void;
export type Page = ReturnType<typeof startPage>;

interface Stop {
  y: number;
  over: number;
  hold: number;
  h: number;
}
interface Trip {
  i: number;
  f: number;
  over: number;
}

const BACK: Record<string, string> = { work: 'All work', experience: 'All experience', about: 'Back' };
export const backLabel = (section: string) => BACK[section];

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!,
  $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];

export function startPage(commit: Commit) {
  const abort = new AbortController(),
    { signal } = abort,
    root = document.documentElement;
  const secs = $$('main>section'),
    plates = secs.map((s) => $('.plate', s)),
    wins = secs.map((s) => $('.win', s)),
    bodies = secs.map((s) => $('.body', s)),
    links = $$<HTMLAnchorElement>('#top nav a:not(.x)'),
    N = secs.length,
    idOf = (i: number) => secs[i].id,
    nameOf = (i: number) => secs[i].dataset.name!;
  const host = $('#well'),
    stillRoot = $('#still'),
    ring = $<SVGGElement>('.photo svg g'),
    paper = $<HTMLDialogElement>('#paper');
  let flat = false,
    shown: string | null = null;
  let W = 0,
    VH = 0,
    PAD = 60,
    T = 500,
    S: Stop[] = [],
    phone = false,
    short = false,
    spec: Box = { x: 0, y: 0, w: 0, h: 0 }, // the water, and the words on it
    scene: Fit = { shape: 'wide205', ...spec }, // the drawing of the well behind them
    built = false;
  const at = { i: 0, f: 0 };
  /* every visit opens on the pictures; a machine that can draw the live well changes over to it when it is ready */
  const still = createStill(stillRoot);
  let well: Well = still,
    live: LiveWell | null = null;

  /* ---------- read more: a story opens in place of the gist, on the same water ---------- */
  const home = (id: string | null) => {
    const m = document.getElementById('d-' + id);
    return m ? secs.indexOf(m.closest<HTMLElement>('main>section')!) : -1;
  };
  /* every click is a step that the browser's Back button undoes. Scrolling is not, so the page being left first has to be written down as what it is */
  const spot = () => '#' + (shown && home(shown) === cur ? shown : idOf(Math.max(0, cur)));
  const visit = (to: string, from: string) => {
    if (to === from) return;
    try {
      history.replaceState(null, '', from);
      history.pushState(null, '', to);
    } catch {
      /* sandboxed frames refuse this */
    }
  };
  function show(id: string | null, focus?: boolean, quiet?: boolean) {
    if (id === shown) return;
    const was = shown,
      i = home(id || was),
      sec = secs[i];
    shown = id;
    commit(() => ({ shown: id }));
    const m = id ? document.getElementById('d-' + id) : null;
    layout();
    signed = '';
    if (quiet) return;
    $('#say').textContent = m ? $('h2', m).textContent : nameOf(i);
    if (!flat && at.i === i && !at.f && scrollY > rest(i)) scrollTo(0, rest(i));
    if (flat && focus) sec.scrollIntoView();
    if (focus) (m ? $('h2', m) : sec.querySelector<HTMLElement>(`.gist [href="#${was}"]`))?.focus({ preventScroll: true });
    if (!RM) {
      gsap.fromTo(m || $('.gist', sec), { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'power1.out', clearProps: 'opacity' });
    }
  }
  /* a story's arrows, and its way back */
  const openStory = (id: string) => {
    const from = spot();
    show(id, true);
    visit('#' + id, from);
  };
  const closeStory = () => {
    const from = spot(),
      list = '#' + idOf(home(shown));
    show(null, true);
    visit(list, from);
  };

  function resume() {
    if (!paper.open) paper.showModal();
    paper.scrollTop = 0;
  }

  /* ---------- where things are ---------- */
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;top:0;height:100vh;height:100svh;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';
  document.body.append(probe);
  const caps = () =>
      $$('#top .cap')
        .map((c) => c.getBoundingClientRect())
        .filter((c) => c.width),
    under = () => Math.max(...caps().map((c) => c.bottom)) + 5; // the foot of the menu
  function measure() {
    W = innerWidth;
    VH = probe.offsetHeight || innerHeight;
    const inset = parseFloat(getComputedStyle(probe).paddingTop) || 0;
    spec = water(W, VH, inset);
    const next = window.__still ? { shape: window.__still, x: 0, y: 0, w: W, h: VH } : fitted(W, VH, inset);
    if (JSON.stringify(next) !== JSON.stringify(scene)) scene = next;
    phone = scene.shape === 'phone';
    short = scene.shape === 'short';
    const tab = scene.shape === 'tablet' || (scene.shape === 'square' && W <= 1020);
    root.classList.toggle('phone', phone);
    root.classList.toggle('short', short);
    root.classList.toggle('small', phone || short);
    root.classList.toggle('tab', tab);
    if (phone || short || tab)
      root.style.setProperty(
        '--rem',
        (tab
          ? clamp(Math.min(W * 0.0225, VH * 0.0165), 15, 20)
          : short
            ? clamp(VH * 0.0365, 12.8, 16)
            : clamp(Math.min(W * 0.041, VH * 0.0242), 13.2, 18.5)
        ).toFixed(2) + 'px',
      );
  }
  /* a story a little too long for one screen is set slightly smaller, so it can be read without scrolling */
  function fit(i: number) {
    const m = shown && home(shown) === i ? document.getElementById('d-' + shown) : null;
    if (!m) return;
    m.style.removeProperty('--k');
    if (phone || short) return;
    const least = Math.max(0.86, 14 / 1.04 / parseFloat(getComputedStyle(root).fontSize)); // but its text never below 14 pixels
    for (let k = 1; k >= least; k -= 0.02) {
      m.style.setProperty('--k', k.toFixed(2));
      if (bodies[i].offsetHeight - wins[i].clientHeight <= 6) return;
    }
    m.style.removeProperty('--k');
  }
  function layout() {
    measure();
    const { w, h } = spec;
    PAD = Math.min(70, VH * 0.08);
    T = VH * 0.5;
    let y = 0;
    const set = (k: string, v: number) => root.style.setProperty(k, v + 'px');
    set('--photo', phone ? Math.min(150, W * 0.305) : Math.min(w * 0.195, h * 0.44));
    set('--name', phone ? w * 0.134 : Math.min(w * 0.08, h * (short ? 0.19 : 0.2)));
    set('--mail', w * (phone ? 0.06 : 0.042));
    if (flat) return;
    S = plates.map((p, i) => {
      Object.assign(p.style, { width: w + 'px', height: h + 'px', left: spec.x - w / 2 + 'px', top: spec.y - h / 2 + 'px' });
      fit(i);
      const d = bodies[i].offsetHeight - wins[i].clientHeight,
        over = d > 6 ? d + 14 : 0;
      wins[i].classList.toggle('long', over > 0);
      const r = { y, over, hold: PAD * 2 + over, h };
      secs[i].style.height = (i < N - 1 ? r.hold + T : PAD + over + VH) + 'px';
      y += r.hold + T;
      return r;
    });
  }
  function where(y: number): Trip {
    let i = 0;
    while (i < N - 1 && y >= S[i + 1].y) i++;
    const l = y - S[i].y;
    return i === N - 1 || l < S[i].hold ? { i, f: 0, over: clamp(l - PAD, 0, S[i].over) } : { i, f: clamp((l - S[i].hold) / T), over: S[i].over };
  }
  const rest = (i: number, end?: boolean) => Math.round(S[i].y + PAD + (end ? S[i].over : 0));
  /* where the visitor is: which section, and what part of the way down its words */
  const place = () => {
    const i = Math.max(0, cur),
      w = flat || !S[i]?.over ? null : where(yy);
    return { i, part: w?.i === i ? w.over / S[i].over : 0 };
  };
  let held: ReturnType<typeof place> | null = null; // kept while the window changes size: a browser moves the page about by itself then, above all when a phone is turned

  /* ---------- getting there ---------- */
  let trip: gsap.core.Tween | null = null,
    stamp = 0,
    dir = 1,
    lastY = 0,
    touching = false,
    yy = 0;
  const stop = () => {
    trip?.kill();
    trip = null;
  };
  const glide = (from: number, to: number, duration: number, ease: string) => {
    const o = { y: from };
    trip = gsap.to(o, {
      y: to,
      duration,
      ease,
      onUpdate: () => scrollTo(0, o.y),
      onComplete: () => {
        trip = null;
      },
    });
  };
  /* going further than the next section is one direct move: the page is there at once, and the words and the light change over once */
  const LEAP = 1.25;
  let leap: { from: number; to: number; t: number; over: number } | null = null,
    after: { i: number; end?: boolean } | null = null; // asked for while still on the way somewhere
  function go(i: number, end?: boolean, soft?: boolean) {
    i = clamp(i, 0, N - 1);
    if (flat) {
      secs[i].scrollIntoView();
      return;
    }
    if (!RM) {
      const w = where(scrollY);
      if (leap || (w.f && i !== w.i && i !== w.i + 1)) {
        after = { i, end };
        if (trip) trip.timeScale(2.5);
        else if (!leap) glide(scrollY, rest(w.f > 0.5 ? w.i + 1 : w.i), 0.3, 'sine.out');
        return;
      }
      if (Math.abs(i - w.i) > 1) {
        stop();
        leap = { from: w.i, to: i, t: 0, over: w.over };
        scrollTo(0, rest(i, end));
        yy = scrollY;
        return;
      }
    }
    const to = rest(i, end),
      from = scrollY,
      far = Math.abs(to - from) / (T + PAD * 2);
    stop();
    if (far < 0.002) return;
    if (RM) {
      scrollTo(0, to);
      return;
    }
    glide(from, to, soft ? clamp(0.3 + far * 0.8, 0.35, 1) : clamp(0.75 + far * 0.22, 0.8, 1.9), soft ? 'sine.out' : 'sine.inOut');
  }
  function open(h: string, jump?: boolean) {
    // a link to a section or a story
    const id = h.replace('#', '');
    if (id === 'resume') {
      resume();
      return true;
    }
    let i = secs.findIndex((s) => s.id === id);
    if (i >= 0) {
      if (shown && home(shown) === i) show(null);
    } else {
      i = home(id);
      if (i < 0) return false;
      show(id, at.i === i && !at.f);
    }
    if (flat) secs[i].scrollIntoView();
    else if (jump) scrollTo(0, rest(i));
    else go(i);
    return true;
  }
  const down = (d: number) => {
    const w = where(scrollY),
      from = scrollY;
    stop();
    glide(from, clamp(from + d * S[w.i].h * 0.5, rest(w.i), rest(w.i, true)), RM ? 0 : 0.5, 'power2.out');
  };
  addEventListener(
    'click',
    (e) => {
      // What was clicked gives the focus back, as links within a page do by themselves. Or the next key would draw an outline around it, wherever the visitor has gone by then
      const on = document.activeElement as HTMLElement | null;
      if (e.detail && on?.matches('a,button')) on.blur();
      const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
      if (!a) return;
      if (a.dataset.more) {
        e.preventDefault();
        return down(1);
      }
      const h = a.getAttribute('href')!;
      if (h[0] === '#') {
        const from = spot();
        if (open(h)) {
          e.preventDefault();
          if (h !== '#resume') visit(h, from);
        }
        return;
      }
      if (/^http/.test(h)) {
        a.target = '_blank';
        a.rel = 'noopener';
      }
    },
    { signal },
  );
  addEventListener(
    'scroll',
    () => {
      const y = scrollY;
      if (y !== lastY) dir = y > lastY ? 1 : -1;
      lastY = y;
      stamp = performance.now();
    },
    { passive: true, signal },
  );
  for (const n of ['wheel', 'touchstart', 'pointerdown'] as const)
    addEventListener(
      n,
      (e) => {
        if (n !== 'pointerdown' || e.target === root || e.target === document.body) stop();
      },
      { passive: true, signal },
    );
  let began: Trip | null = null;
  const start = () => {
    if (!flat && S.length) {
      const w = where(scrollY);
      began = w.f ? null : w;
    }
  }; // a swipe that starts with words still unread stops where they end
  addEventListener(
    'touchstart',
    () => {
      touching = true;
      start();
    },
    { passive: true, signal },
  );
  addEventListener(
    'wheel',
    () => {
      if (performance.now() - stamp > 260) start();
    },
    { passive: true, signal },
  );
  for (const n of ['touchend', 'touchcancel'] as const)
    addEventListener(
      n,
      () => {
        touching = false;
        stamp = performance.now();
      },
      { passive: true, signal },
    );
  addEventListener(
    'keydown',
    (e) => {
      const target = e.target as HTMLElement;
      if (e.key === 'Escape' && shown && !paper.open) return closeStory();
      if (flat || paper.open || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(BUTTON|A)$/.test(target.tagName) && (e.key === ' ' || e.key === 'Enter')) return;
      const keys: Record<string, number> = { ArrowDown: 1, PageDown: 1, ArrowRight: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1, ArrowLeft: -1 };
      const d = keys[e.key];
      if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        return go(e.key === 'Home' ? 0 : N - 1);
      }
      if (!d) return;
      e.preventDefault();
      if (trip) return;
      const w = where(scrollY),
        s = S[w.i];
      if (!w.f && s.over > 6 && (d > 0 ? w.over < s.over - 4 : w.over > 4)) return down(d);
      go(d > 0 ? w.i + 1 : w.f ? w.i : w.i - 1, d < 0);
    },
    { signal },
  );
  /* tabbing to something in another section takes you there */
  addEventListener(
    'focusin',
    (e) => {
      if (flat) return;
      const target = e.target as HTMLElement,
        s = target.closest<HTMLElement>('main>section');
      if (!s) return;
      const i = secs.indexOf(s),
        w = where(scrollY);
      if (w.i !== i || w.f) {
        go(i);
        return;
      }
      const r = target.getBoundingClientRect(),
        b = wins[i].getBoundingClientRect();
      if (S[i].over && wins[i].contains(target) && (r.top < b.top || r.bottom > b.bottom))
        scrollTo(0, clamp(scrollY + (r.top < b.top ? r.top - b.top - 20 : r.bottom - b.bottom + 20), rest(i), rest(i, true)));
    },
    { signal },
  );
  addEventListener('hashchange', () => open(location.hash || '#home'), { signal });

  /* ---------- the menu and the doorways follow ---------- */
  let cur = -1,
    signed = '';
  const here = $('#here'),
    doors = $$<HTMLAnchorElement>('#doors a');
  /* a word half under the pill is light there and dark outside it */
  function ink(l: HTMLElement, under: [number, number] | null) {
    if (!under && !l.style.backgroundImage) return;
    const [a, b] = under || [0, 0],
      dark = 'var(--plum)',
      light = '#ffe6cf';
    l.style.backgroundImage = under ? `linear-gradient(90deg,${dark} ${a}px,${light} ${a}px,${light} ${b}px,${dark} ${b}px)` : '';
    l.style.webkitBackgroundClip = l.style.backgroundClip = under ? 'text' : '';
    l.style.color = under ? 'transparent' : '';
  }
  function mark(i: number, quick: boolean, from = i, to = i, t = 0) {
    const a = links[i],
      m = !quick && !RM;
    if (i !== cur) {
      cur = i;
      links.forEach((l, n) => (n === i ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current')));
      // the outline of the keyboard goes along: in the menu it is around the section that is open
      if (document.activeElement?.matches('#top .me,#top nav a:not(.x)')) a.focus({ preventScroll: true });
    }
    if (t > 0 && !RM) {
      // between two sections the pill travels with the scroll
      const p = links[from],
        q = links[to];
      const x = p.offsetLeft + (q.offsetLeft - p.offsetLeft) * t,
        width = p.offsetWidth + (q.offsetWidth - p.offsetWidth) * t;
      gsap.set(here, { x, width, overwrite: true });
      here.dataset.w = '';
      links.forEach((l) => ink(l, [x - l.offsetLeft, x + width - l.offsetLeft]));
      return;
    }
    links.forEach((l) => ink(l, null));
    if (here.dataset.w !== a.offsetLeft + '/' + a.offsetWidth) {
      here.dataset.w = a.offsetLeft + '/' + a.offsetWidth;
      gsap.to(here, { x: a.offsetLeft, width: a.offsetWidth, duration: m ? 0.4 : 0, ease: 'power2.out', overwrite: true });
      const nav = a.parentElement!;
      if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
    }
  }
  function label(i: number, m: boolean, pair: boolean) {
    // what the arches below the water say
    const key = i + '|' + m + pair + shown;
    if (key === signed) return;
    signed = key;
    const set = (a: HTMLAnchorElement, text: string, href: string, main?: boolean) => {
        a.textContent = text;
        a.href = href;
        a.className = main ? 'main' : '';
        delete a.dataset.more;
        a.hidden = false;
      },
      [l, c, r] = doors,
      last = i === N - 1,
      onward = pair ? r : c;
    if (pair) c.hidden = true;
    if (shown && home(shown) === i) set(l, BACK[idOf(i)], '#' + idOf(i));
    else if (i) set(l, 'Back', '#' + idOf(i - 1));
    else if (phone) set(l, 'Contact me', '#contact');
    else set(l, 'My resume', '#resume');
    if (last) set(onward, 'Back to top', '#home', true);
    else set(onward, 'Next: ' + nameOf(i + 1), '#' + idOf(i + 1), true);
    if (m) {
      onward.textContent = 'More below';
      onward.dataset.more = '1';
    }
    if (!pair) set(r, last ? 'My work' : 'Contact me', last ? '#work' : '#contact');
    letter();
  }

  /* ---------- every picture ---------- */
  let time = 0;
  function put(i: number, a: number, over: number) {
    const st = plates[i].style;
    if (a <= 0.004) {
      if (st.opacity !== '0') {
        st.opacity = '0';
        st.pointerEvents = 'none';
      }
      return;
    }
    st.opacity = a >= 0.996 ? '1' : a.toFixed(3);
    st.pointerEvents = a > 0.9 ? 'auto' : 'none';
    const b = bodies[i].style,
      w = wins[i].style;
    if (S[i].over) {
      const v = Math.round(over),
        tr = `translateY(${-v}px)`;
      if (b.transform !== tr || !w.maskImage) {
        b.transform = tr;
        const A = Math.min(34, v),
          B = Math.min(34, S[i].over - v);
        w.maskImage = w.webkitMaskImage = `linear-gradient(transparent,#000 ${A}px,#000 calc(100% - ${B}px),transparent)`;
      }
    } else if (b.transform) {
      b.transform = '';
      w.maskImage = w.webkitMaskImage = 'none';
    }
  }
  function frame(dt: number) {
    time += dt;
    const now = performance.now(),
      Y = held ? yy : scrollY;
    if (flat) return;
    if (leap && (leap.t += dt / LEAP) >= 1) leap = null;
    if (after && !leap && !trip) {
      const { i, end } = after;
      after = null;
      if (!where(scrollY).f) go(i, end);
    }
    yy = RM || Math.abs(Y - yy) > VH * 6 ? Y : yy + (Y - yy) * (trip ? 1 : 1 - Math.exp(-dt * 13));
    if (Math.abs(Y - yy) < 0.4) yy = Y;
    const w = where(yy);
    at.i = w.i;
    at.f = leap ? 0.5 : w.f;
    const i = leap ? leap.from : w.i,
      f = leap ? leap.t : w.f,
      n = leap ? leap.to : Math.min(N - 1, i + 1),
      over = leap ? leap.over : w.over;
    // stopped between two sections: carry on the way the visitor was going
    if (!trip && !leap && !touching && !window.__hold && f && now - stamp > 130) {
      const real = where(Y);
      if (real.f) {
        const o = began;
        if (o && dir > 0 && o.i === real.i && o.over < S[o.i].over - 10) go(o.i, true, true);
        else if (o && dir < 0 && o.i === real.i + 1 && o.over > 10) go(o.i, false, true);
        else go(dir > 0 ? real.i + 1 : real.i, dir < 0, true);
        began = null;
      }
    }
    // the baori stays still: old words fade, the light moves on, new words surface
    plates.forEach((_, m) => put(m, m === i ? (f ? 1 - smooth(f / 0.42) : 1) : m === n && f ? smooth((f - 0.5) / 0.44) : 0, m === i ? over : 0));
    mark(f > 0.5 ? n : i, false, i, n, smooth(f));
    if (shown && !f && !trip && !leap && !after && home(shown) !== i) show(null, false, true);
    if (i === 0 && !RM && !weak) ring.setAttribute('transform', `rotate(${(time * 3).toFixed(2)})`);
    if (built) {
      // no more often than the eye can use, however fast the screen is
      if ((owed += dt) >= gap - 0.002 || window.__manual) {
        const since = owed;
        owed = 0;
        well.frame(since, {
          from: i,
          to: n,
          k: smooth(f),
          moving: f > 0,
        });
      }
      const k = f > 0.5 ? n : i,
        op = 1 - smooth(Math.min(f, 1 - f) * 5);
      label(k, !f && over < S[i].over - 10, pair);
      doors.forEach((a) => {
        a.style.opacity = op.toFixed(2);
        a.style.pointerEvents = op < 0.8 ? 'none' : 'auto';
      });
    }
  }
  /* The words on the walls are ordinary links in ordinary text, as sharp as the rest of the page, laid over the carved panels. A name the menu would cover is left out. */
  const names = $$<HTMLAnchorElement>('#names a');
  let pair = false; // two doorways instead of three
  /* where the letters stand in a line of this height. Browsers round it in their own ways, so look */
  const ruler = document.createElement('div');
  ruler.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;font-family:'Yatra One',serif";
  ruler.innerHTML = 'x<i style="display:inline-block"></i>';
  document.body.append(ruler);
  const footing = (size: number, line: number) => {
    ruler.style.fontSize = size.toFixed(2) + 'px';
    ruler.style.lineHeight = line + 'px';
    return ruler.lastElementChild!.getBoundingClientRect().bottom - ruler.getBoundingClientRect().top;
  };
  let ways: Sign[] = [];
  function engrave(a: HTMLElement, n: Sign) {
    const w = Math.round(n.w),
      h = Math.round(n.h),
      foot = footing(n.size, h) - h / 2, // from the middle of the box down to the line the letters stand on
      // that line goes half the height of a capital below the middle of the panel, and exactly between two pixels, which keeps the letters sharp
      away = (v: number, way: number) => Math.round((v + way * n.size * 0.325) * devicePixelRatio) / devicePixelRatio - way * foot,
      x = n.turn ? away(n.x, n.turn > 0 ? -1 : 1) : n.x,
      y = n.turn ? n.y : away(n.y, 1);
    Object.assign(a.style, {
      width: w + 'px',
      height: h + 'px',
      fontSize: n.size.toFixed(2) + 'px',
      lineHeight: h + 'px',
      transform: `translate(${(x - w / 2).toFixed(3)}px,${(y - h / 2).toFixed(3)}px) rotate(${n.turn}deg)`,
    });
  }
  /* the doorways all speak in the same size of letters, whatever they say */
  function letter() {
    if (!ways.length) return;
    const set = pair ? [doors[0], doors[2]] : doors,
      size = Math.min(...set.map((a, i) => Math.min(ways[i].size, (ways[i].room * 0.93) / Math.max(1, breadth(a.textContent!)))));
    set.forEach((a, i) => engrave(a, { ...ways[i], size }));
  }
  function carve() {
    if (flat) return;
    const at = still.names(),
      clear = under();
    ways = still.doors();
    pair = ways.length === 2;
    letter();
    names.forEach((a) => {
      const n = at.find((x) => x.name === a.textContent);
      a.hidden = !n || n.y - (n.turn ? n.w : n.size) / 2 < clear;
      if (n) engrave(a, n);
    });
  }

  /* ---------- the live well ---------- */
  /* Once it has begun it never stops, and it never loses sharpness. What a slow spell costs is smoothness: while the machine is behind, the moving things are drawn half as often,
     and every now and then it is tried at full speed again. */
  const EASY = 1 / 80,
    HARD = 1 / 32;
  let gap = EASY, // seconds between two drawings of the well
    owed = 0,
    avg = 0.016,
    seen = 0,
    slowed = 0,
    patience = 6000,
    then = 0,
    raf = 0;
  const steady = () => {
    seen = 0;
    avg = 0.016;
  };
  function sharpness(v: number) {
    setSharp(v);
    live!.sharpen();
    steady();
  }
  function keepPace(raw: number, now: number) {
    if (raw > 0.25) return; // the page was away, not slow
    avg += (raw - avg) * 0.03;
    if (++seen < 90) return;
    if (gap === EASY && avg > 1 / 36) {
      if (sharp > 1) return sharpness(1); // first give back what was extra
      if (native() > 2.2 && sharp === 1) return sharpness(2 / native()); // three drawn pixels to a point is more than a phone needs
      gap = HARD;
      slowed = now;
      steady();
    } else if (gap === HARD && now - slowed > patience) {
      gap = EASY;
      patience = Math.min(60000, patience * 2);
      steady();
    }
  }
  function tick(now: number) {
    raf = requestAnimationFrame(tick); // first of all: whatever may go wrong in one frame, there is a next one
    const raw = (now - then) / 1000 || 0.016;
    then = now;
    if (!document.hidden) {
      if (well === live && built && !flat && !forced) keepPace(raw, now);
      frame(Math.min(0.05, raw));
    }
  }
  function build() {
    still.aim(scene);
    if (live && liveShape !== scene.shape) {
      // it takes another drawing: the pictures show it until the live well has it too
      live.destroy();
      showPictures();
      goLive();
    } else live?.aim(scene);
    built = true;
    signed = '';
    steady();
    carve();
  }
  function showPictures() {
    stillRoot.hidden = false;
    well = still;
    live = null;
    root.classList.remove('live');
  }
  /* The pictures are only ever a stand-in. If the live well could not start, or the graphics chip was reset, it is tried again until it is back. */
  let tries = 0,
    retry = 0,
    liveShape: Shape | '' = '',
    starting = false;
  function later() {
    clearTimeout(retry);
    retry = window.setTimeout(() => (document.hidden ? later() : goLive()), Math.min(60, 2 ** ++tries) * 1000);
  }
  async function goLive() {
    if (weak || live || starting || signal.aborted) return;
    starting = true;
    let made: LiveWell | null = null;
    /* what became of it: true once it is on screen, false if it has to be tried again later, null to begin again at once */
    const begin = async (): Promise<boolean | null> => {
      const { createWell } = await import('./well/createWell');
      if (signal.aborted) return true;
      const cv = document.createElement('canvas');
      cv.id = 'c';
      host.replaceChildren(cv);
      const mine = (made = createWell(cv));
      if (!mine) return false;
      const lost = new Promise<number>((give) =>
        cv.addEventListener('webglcontextlost', () => {
          give(Infinity);
          if (live !== mine) return;
          showPictures();
          later();
        }),
      );
      const { shape } = scene;
      let aimed = scene,
        drawn = at.i;
      const ms = await Promise.race([mine.prepare(scene, drawn), lost]);
      if (ms === Infinity || (ms > 80 && !forced)) return false; // it broke off, or this chip is so slow that pictures serve better
      // meanwhile the window may have changed, or the light moved on. It takes over only when it would show exactly what the pictures show
      while (!signal.aborted && (at.f || drawn !== at.i || aimed !== scene)) {
        if (flat) return false; // nobody is looking
        if (scene.shape !== shape) return null;
        if (aimed !== scene) mine.aim((aimed = scene));
        else if (at.f) {
          await pause(60);
          continue;
        }
        drawn = at.i;
        if ((await Promise.race([mine.draw(drawn), lost])) === Infinity) return false;
      }
      if (signal.aborted) return true;
      live = well = mine;
      liveShape = shape;
      steady();
      root.classList.add('live');
      if (window.__manual) Object.assign(window, { __fine: () => mine.finish(at.i), __well: mine });
      setTimeout(() => {
        if (live !== mine) return;
        stillRoot.hidden = true; // the canvas has faded in over the pictures
        tries = 0;
      }, 600);
      return true;
    };
    const done = await begin().catch(() => false);
    starting = false;
    if (live !== made || signal.aborted) (made as LiveWell | null)?.destroy();
    if (done === null) goLive();
    else if (!done) later();
  }
  function toggleFlat() {
    flat = !flat;
    root.classList.toggle('flatview', flat);
    commit(() => ({ flat }));
    if (flat) {
      plates.forEach((p, i) => {
        p.style.cssText = '';
        bodies[i].style.cssText = '';
        wins[i].style.cssText = '';
      });
      secs.forEach((s) => (s.style.height = ''));
      secs[Math.max(0, cur)].scrollIntoView();
    } else {
      layout();
      if (!built) build(); // the window changed size meanwhile
      carve();
      scrollTo(0, rest(Math.max(0, cur)));
      yy = scrollY;
    }
  }

  try {
    history.scrollRestoration = 'manual';
  } catch {
    /* not allowed everywhere */
  }
  /* ---------- start ---------- */
  if (weak) root.classList.add('weak');
  layout();
  build();
  if (location.hash) open(location.hash, true);
  else if (!flat) scrollTo(0, rest(0));
  yy = scrollY;
  mark(flat ? 0 : where(scrollY).i, true);
  const again = ({ i, part } = place()) => {
    const was = scene;
    layout();
    if (!flat) {
      stop();
      scrollTo(0, rest(i) + part * S[i].over);
      yy = scrollY;
    }
    here.dataset.w = '';
    mark(i, true);
    if (flat)
      built &&= scene === was; // it is built when it is looked at again
    else if (scene === was) carve();
    else build();
  };
  let w0 = innerWidth,
    h0 = probe.offsetHeight,
    t = 0;
  const sized = () => {
    if (innerWidth === w0 && Math.abs(probe.offsetHeight - h0) < 4) return;
    w0 = innerWidth;
    h0 = probe.offsetHeight;
    held ??= place();
    clearTimeout(t);
    t = window.setTimeout(() => {
      again(held!);
      held = null;
    }, 140);
  };
  addEventListener('resize', sized, { signal });
  const watchers = secs.map((s) => {
    const o = new IntersectionObserver((l) => l.forEach((e) => e.isIntersecting && flat && mark(secs.indexOf(e.target as HTMLElement), false)), {
      rootMargin: '-45% 0px -50% 0px',
    });
    o.observe(s);
    return o;
  });
  /* The menu, the words and the baori come up together, once, as soon as the letters and the first picture are there (index.html hides them until then). Where the line is slow, the words do not wait for the picture. */
  Promise.race([Promise.all(["40px 'Yatra One'", ...[400, 500, 600, 700].map((n) => n + ' 20px Mukta')].map((x) => document.fonts.load(x))), pause(2500)])
    .catch(() => {})
    .then(() => {
      if (!signal.aborted) again();
      return Promise.race([still.shown, pause(1500)]);
    })
    .then(() => {
      if (signal.aborted) return;
      root.classList.remove('wait');
      goLive();
      document.fonts.ready.then(() => {
        if (!flat && !signal.aborted) again();
      });
    });
  if (window.__manual) {
    window.__frame = frame;
    frame(0);
  } else raf = requestAnimationFrame(tick);

  const destroy = () => {
    abort.abort();
    cancelAnimationFrame(raf);
    clearTimeout(t);
    clearTimeout(retry);
    stop();
    watchers.forEach((o) => o.disconnect());
    probe.remove();
    ruler.remove();
    live?.destroy();
  };

  return { openStory, closeStory, toggleFlat, destroy };
}
