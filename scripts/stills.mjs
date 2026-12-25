/* Draws the pictures in public/well/ from the live well. Run it after changing the well itself:
     npm run stills && npm run build
   Needs Chrome, ffmpeg and a real graphics chip. CHROME=/path/to/chrome if it is not in the usual place. */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import puppeteer from 'puppeteer-core';
import { build, preview, transformWithEsbuild } from 'vite';

const SECTIONS = ['home', 'work', 'experience', 'skills', 'about', 'contact'],
  WELL = 'src/engine/well/',
  AT_ONCE = 2; // shapes drawn side by side. Needs about 1 GB of graphics memory for each
/* how many pixels across a picture is, and its quality */
const FILES = { tablet: [1640, 84], phone: [1170, 84], short: [1688, 84], square: [1920, 84], compact: [1920, 84] },
  WIDE = [2560, 85],
  OUT_OF_FOCUS = "scale='if(gt(iw,ih),16,10)':-2:flags=area,scale=iw*2:-2:flags=bicubic";
const run = promisify(execFile),
  wait = (ms) => new Promise((r) => setTimeout(r, ms)),
  webp = (from, to, filter, quality) =>
    run('ffmpeg', ['-loglevel', 'error', '-y', '-i', from, '-vf', filter, '-c:v', 'libwebp', '-quality', quality, '-compression_level', '6', to]);

const { code } = await transformWithEsbuild(readFileSync(WELL + 'shapes.ts', 'utf8'), 'shapes.ts'),
  { SHAPES } = await import('data:text/javascript,' + encodeURIComponent(code));
const tmp = mkdtempSync(join(tmpdir(), 'stills-')),
  dist = join(tmp, 'dist'),
  sets = {},
  looks = {};
await build({ logLevel: 'error', build: { outDir: dist } });
await preview({ build: { outDir: dist }, preview: { port: 4179, strictPort: true, host: '127.0.0.1' } });
const open = () =>
  puppeteer.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    headless: true,
    args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--hide-scrollbars'],
    protocolTimeout: 300000,
  });

async function draw(browser, shape) {
  const { w: width, h: height } = SHAPES[shape],
    deviceScaleFactor = shape === 'phone' ? 3 : 2,
    [across, quality] = FILES[shape] ?? WIDE,
    page = await browser.newPage(),
    files = [],
    look = [];
  await page.setViewport({ width, height, deviceScaleFactor });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); // nobody moves: they stand in the same places in all six, just as they do when the live well begins
  await page.evaluateOnNewDocument((shape) => {
    window.__manual = window.__hold = true;
    window.__still = shape;
  }, shape);
  await page.goto('http://127.0.0.1:4179/?4k', { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.classList.contains('live'), { timeout: 120000 });
  const got = await page.evaluate(() => document.querySelector('#c').getContext('webgl2').drawingBufferWidth);
  if (got < width * deviceScaleFactor * 0.98)
    throw new Error(`The graphics chip had room for only ${got} pixels across. Close whatever is using it and run this again.`);
  await page.addStyleTag({ content: '#root>:not(#well),#root>:not(#well) *{visibility:hidden!important}#c{transition:none!important}' });
  const saving = [];
  for (const [hour, section] of SECTIONS.entries()) {
    await page.evaluate((s) => void (location.hash = '#' + s), section);
    await wait(300);
    await page.evaluate(() => {
      for (let i = 0; i < 60; i++) window.__frame(0.05); // there
      window.__fine(); // every last pass of its drawing
      window.__frame(0.05);
      document.querySelector('#c').getContext('webgl2').finish(); // the picture would be taken before it is all there
    });
    await wait(200);
    const png = join(tmp, `${shape}-${hour}.png`),
      name = png.replace('png', 'webp');
    await page.screenshot({ path: png });
    saving.push(
      (async () => {
        await webp(png, name, `scale=${across}:-2:flags=lanczos`, quality);
        // named after what is in it: browsers may keep it for ever
        files[hour] = `${shape}-${hour}.${createHash('sha256').update(readFileSync(name)).digest('hex').slice(0, 8)}.webp`;
        renameSync(name, join(tmp, files[hour]));
        if (shape === 'wide205' || !SHAPES[shape].yards) {
          const small = join(tmp, `look-${shape}-${hour}.webp`);
          await webp(png, small, OUT_OF_FOCUS, 88);
          look[hour] = readFileSync(small).toString('base64');
        }
      })(),
    );
  }
  const signs = await page.evaluate(() => window.__well.signs()),
    short = (_, v) => (typeof v === 'number' ? +v.toFixed(4) : v);
  await Promise.all(saving);
  await page.close();
  sets[shape] = { files, ...JSON.parse(JSON.stringify(signs, short)) };
  if (look.length && shape !== 'compact') looks[shape] = look;
  console.log(shape);
}
const todo = Object.keys(SHAPES);
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    const browser = await open(); // one each: a page that is not in front stands still
    for (let shape; (shape = todo.shift());) await draw(browser, shape);
    await browser.close();
  }),
);
// all of them, or none: the pictures and the places of the words belong together
mkdirSync('public/well', { recursive: true });
for (const old of readdirSync('public/well')) if (/\.webp$/.test(old)) rmSync(join('public/well', old));
for (const { files } of Object.values(sets)) for (const file of files) writeFileSync(join('public/well', file), readFileSync(join(tmp, file)));
const inOrder = (of) =>
  JSON.stringify(
    Object.fromEntries(
      Object.keys(SHAPES)
        .filter((k) => of[k])
        .map((k) => [k, of[k]]),
    ),
    null,
    1,
  ) + '\n';
writeFileSync(WELL + 'stills.json', inOrder(sets));
writeFileSync(WELL + 'looks.json', inOrder(looks));
process.exit(0);
