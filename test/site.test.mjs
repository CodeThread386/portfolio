/* A visitor's way through the finished site, in a real browser: npm test
   Needs Chrome (CHROME=/path/to/chrome if it is not in the usual place). */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';

const PORT = 4178,
  URL_ = `http://127.0.0.1:${PORT}/`,
  LAPTOP = { width: 1366, height: 768 },
  PHONE = { width: 390, height: 780, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  SIDEWAYS = { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let server, browser;

before(async () => {
  server = await preview({ preview: { port: PORT, strictPort: true, host: '127.0.0.1' } });
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    headless: true,
    args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--hide-scrollbars'],
    protocolTimeout: 120000,
  });
});
after(async () => {
  await browser?.close();
  await new Promise((r) => server.httpServer.close(r));
});

/* a new visit, and everything that goes wrong during it */
async function visit(viewport, path = '', prepare) {
  const context = await browser.createBrowserContext(),
    page = await context.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/resume\.pdf|404/.test(m.text() + m.location().url) && errors.push(m.text().slice(0, 300)));
  await page.setViewport(viewport);
  if (prepare) await page.evaluateOnNewDocument(prepare);
  await page.goto(URL_ + path, { waitUntil: 'load' });
  return { page, errors, close: () => context.close() };
}
const up = (page) =>
  page.waitForFunction(() => !document.documentElement.classList.contains('wait') && getComputedStyle(document.querySelector('#root')).opacity === '1', {
    timeout: 15000,
  });
const settled = (page) =>
  page.waitForFunction(() => /\b(live|weak)\b/.test(document.documentElement.className) && !document.documentElement.classList.contains('wait'), {
    timeout: 40000,
  });

/* what somebody looking at the page would say about it */
const look = (page) =>
  page.evaluate(() => {
    const menu = document.querySelector('#top nav [aria-current]')?.textContent,
      section = [...document.querySelectorAll('main>section')].find((s) => s.dataset.name === menu),
      heading = section?.querySelector('.more:not([hidden]) h2, .gist:not([hidden]) h1, .gist:not([hidden]) h2');
    let seen = 0;
    if (heading) {
      const r = heading.getBoundingClientRect();
      seen = +(r.bottom > 0 && r.top < innerHeight && r.width > 2);
      for (let e = heading; e; e = e.parentElement) seen *= +getComputedStyle(e).opacity;
    }
    return {
      menu,
      hash: location.hash,
      seen: Math.round(seen * 100) / 100,
      story: [...(section?.querySelectorAll('.more') ?? [])].find((m) => !m.hidden)?.id ?? '-',
      resume: document.querySelector('#paper').open,
      simple: document.documentElement.classList.contains('flatview'),
      tooWide: document.documentElement.scrollWidth > innerWidth,
    };
  });

async function wander(viewport, path) {
  const { page, errors, close } = await visit(viewport, path),
    phone = viewport.width < 600,
    wrong = [];
  await settled(page);
  const check = async (step, want) => {
    const got = await look(page),
      off = Object.entries({ seen: 1, tooWide: false, ...want }).filter(([k, v]) => (v instanceof RegExp ? !v.test(got[k]) : got[k] !== v));
    if (off.length) wrong.push(`${step}: ${off.map(([k, v]) => `${k} should be ${v}, is ${got[k]}`).join(', ')}`);
  };
  /* until it looks the way it should, but no longer than this */
  const reach = async (step, want, ms = 4000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(100)) {
      const before = wrong.length;
      await check(step, want);
      if (wrong.length === before) return;
      if (Date.now() + 100 < end) wrong.length = before;
    }
  };
  const click = async (selector, text, want) => {
    const there = await page.evaluate(
      (selector, text) => {
        const e = [...document.querySelectorAll(selector)].find(
          (e) => (!text || e.textContent.trim() === text) && !e.closest('[hidden]') && e.getClientRects().length,
        );
        e?.click();
        return !!e;
      },
      selector,
      text,
    );
    there ? await reach(text || selector, want) : wrong.push(`nothing to click: ${selector} ${text ?? ''}`);
  };
  const key = async (name, want) => {
    await page.keyboard.press(name);
    await reach(name, want);
  };
  const on = (menu) => ({ menu, story: '-' });
  await reach('the start', on('Home'));
  if (!phone) {
    await key('ArrowDown', on('Work'));
    await key('End', on('Contact'));
    await key('Home', on('Home'));
  }
  await click('#top nav a', 'Work', on('Work'));
  await click('.best a[data-art=itc]', null, { menu: 'Work', story: 'd-itc' });
  await click('.more:not([hidden]) [aria-label=Next]', null, { menu: 'Work', story: /^d-(?!itc)/ });
  await click('.more:not([hidden]) [data-back]', null, on('Work'));
  await click('#doors a.main', null, on('Experience'));
  await click('.rows a[href="#twilio"]', null, { menu: 'Experience', story: 'd-twilio' });
  await click('#top nav a', 'Skills', on('Skills'));
  await click('.four a', 'TensorFlow Lite', { menu: 'Work', story: 'd-noxis' });
  await click('#top nav a', 'About', on('About'));
  await click('a[href="#awards"]', null, { menu: 'About', story: 'd-awards' });
  await click('#top nav a', 'Contact', on('Contact'));
  await click('#contact a[href="#resume"], #contact .go button', 'Resume', { resume: true });
  await click('#shut', null, { resume: false, menu: 'Contact' });
  if (!phone) {
    await click('#names a', 'Argus', { menu: 'Work', story: 'd-argus' });
    await page.goBack();
    await reach('browser back', on('Contact'));
  }
  await click('#top nav a', 'Home', on('Home'));
  await click('.flat', null, { simple: true });
  await click('.flat', null, { simple: false, menu: 'Home' });
  await page.setViewport(phone ? SIDEWAYS : { width: 820, height: 1180 });
  await wait(300);
  await reach('another size of window', on('Home'));
  await page.setViewport(viewport);
  await wait(300);
  await reach('and back', on('Home'));
  await close();
  assert.deepEqual({ wrong, errors }, { wrong: [], errors: [] });
}

describe('every link and key leads where it should', { concurrency: 3 }, () => {
  test('on a laptop', () => wander(LAPTOP));
  test('on a machine that only gets the pictures', () => wander(LAPTOP, '?lite'));
  test('on a phone', () => wander(PHONE));
});

/* how far apart two screenshots are, from 0 to 255: on average, and in the worst of many small squares */
const apart = (page, a, b) =>
  page.evaluate(
    async (...shots) => {
      const [p, q] = await Promise.all(
          shots.map(async (data) => {
            const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob()),
              pen = new OffscreenCanvas(image.width, image.height).getContext('2d');
            pen.drawImage(image, 0, 0);
            return pen.getImageData(0, 0, image.width, image.height);
          }),
        ),
        N = 24,
        cols = Math.ceil(p.width / N),
        sums = new Float64Array(cols * Math.ceil(p.height / N));
      let all = 0;
      for (let i = 0; i < p.data.length; i += 4) {
        const d = (Math.abs(p.data[i] - q.data[i]) + Math.abs(p.data[i + 1] - q.data[i + 1]) + Math.abs(p.data[i + 2] - q.data[i + 2])) / 3,
          x = (i / 4) % p.width,
          y = Math.floor(i / 4 / p.width);
        all += d;
        sums[Math.floor(y / N) * cols + Math.floor(x / N)] += d / (N * N);
      }
      return { mean: all / (p.width * p.height), worst: Math.max(...sums) };
    },
    a,
    b,
  );

describe('the page has one look from the start', { concurrency: 3 }, () => {
  for (const [name, viewport, path] of [
    ['on a laptop', LAPTOP, ''],
    ['on a large screen', { width: 1920, height: 950 }, ''],
    ['opened at another section', LAPTOP, '#contact'],
    ['on a phone', PHONE, ''],
  ])
    test(name, async () => {
      const shot = async (query, prepare) => {
        const { page, errors, close } = await visit(viewport, query + path, prepare);
        await settled(page);
        await up(page);
        if (!prepare)
          await page.waitForFunction(
            () => !document.querySelector('.late') && [...document.querySelectorAll('#still img')].some((i) => +i.style.opacity === 1),
            { timeout: 15000 },
          );
        await wait(700);
        if (prepare) await page.evaluate(() => window.__frame(0));
        await page.addStyleTag({ content: '#top,.photo svg{visibility:hidden}' }); // they look a little different without a graphics chip
        await wait(100);
        const image = await page.screenshot({ encoding: 'base64' });
        assert.deepEqual(errors, []);
        return { page, image, close };
      };
      // the pictures everybody begins with, and the very first moment of the live well that takes over
      const [pictures, live] = await Promise.all([
          shot('?lite'),
          shot('', () => {
            window.__manual = window.__hold = true;
          }),
        ]),
        { mean, worst } = await apart(live.page, pictures.image, live.image);
      await Promise.all([pictures.close(), live.close()]);
      assert.ok(mean < 7 && worst < 40, `the live well differs from the pictures: ${mean.toFixed(2)} on average, ${worst.toFixed(1)} at worst`);
    });

  test('nothing jumps while it loads', async () => {
    const { page, close } = await visit(LAPTOP, '', () => {
      window.__shift = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__shift += e.value))).observe({ type: 'layout-shift', buffered: true });
    });
    const places = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('#home h1,#home .intro,#top nav a,#names a:not([hidden]),#doors a')].map((e) => {
          const r = e.getBoundingClientRect();
          return [e.textContent, Math.round(r.x), Math.round(r.y), Math.round(r.width)].join();
        }),
      );
    await up(page);
    const first = await places();
    await settled(page);
    await wait(1500);
    assert.deepEqual(await places(), first);
    assert.ok((await page.evaluate(() => window.__shift)) < 0.002);
    await close();
  });
});

test('the menu never covers the elephant or the umbrella, and no name on the walls', async () => {
  const { page, close } = await visit(LAPTOP, '?lite');
  await settled(page);
  const wrong = [];
  for (const [width, height] of [
    [1024, 768],
    [1100, 640],
    [1181, 700],
    [1241, 800],
    [1280, 560],
    [1366, 620],
    [1440, 780],
    [1536, 730],
    [1920, 950],
    [2560, 1300],
    [3440, 1300],
  ]) {
    await page.setViewport({ width, height });
    await wait(450);
    const got = await page.evaluate(() => {
      const menu = [...document.querySelectorAll('#top .cap')].map((c) => c.getBoundingClientRect()).filter((r) => r.width),
        shown = [...document.querySelectorAll('#names a')].filter((a) => !a.hidden);
      return {
        left: Math.min(...menu.map((r) => r.left)) / innerWidth,
        right: Math.max(...menu.map((r) => r.right)) / innerWidth,
        names: shown.length,
        under: shown.filter((a) => a.getBoundingClientRect().top + a.getBoundingClientRect().height / 2 < Math.max(...menu.map((r) => r.bottom))).length,
      };
    });
    if (got.left < 0.12 || got.right > 0.875 || got.names < 7 || got.under) wrong.push([width, height, JSON.stringify(got)].join(' '));
  }
  await close();
  assert.deepEqual(wrong, []);
});

test('the outline of the keyboard is never around a section that is not open', async () => {
  const { page, close } = await visit(LAPTOP, '?lite');
  await settled(page);
  // a key pressed on the way somewhere counts for nothing, so wait until the page stands still
  const press = async (name, open) => {
      await page.keyboard.press(name);
      await page.waitForFunction(
        (open) => document.querySelector('#top nav [aria-current]').textContent === open && window.__was === (window.__was = scrollY),
        { timeout: 5000, polling: 120 },
        open,
      );
    },
    outlined = () => page.evaluate(() => [...document.querySelectorAll('#top :focus-visible')].map((e) => e.textContent).join());
  // a click with the mouse, and then the keys
  await page.click('#top nav a[href="#home"]');
  await press('ArrowDown', 'Work');
  await press('ArrowDown', 'Experience');
  assert.equal(await outlined(), '');
  // the keyboard alone
  for (let i = 0; i < 20 && (await outlined()) !== 'Skills'; i++) await page.keyboard.press('Tab');
  await press('Enter', 'Skills');
  assert.equal(await outlined(), 'Skills');
  await press('ArrowDown', 'About');
  assert.equal(await outlined(), 'About');
  await press('Home', 'Home');
  assert.equal(await outlined(), 'Home');
  await close();
});
