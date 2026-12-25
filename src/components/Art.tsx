/* lily pads for the work, marigolds round the photo */
const art = {
  itc: '<path d="M22 22h56v56H22z" fill="var(--ink)"/><g stroke="var(--ink)" stroke-width="5" stroke-linecap="round"><path d="M34 8v12M50 8v12M66 8v12M34 80v12M50 80v12M66 80v12M8 34h12M8 50h12M8 66h12M80 34h12M80 50h12M80 66h12"/></g><path d="M31 31h38v38H31z" fill="var(--accent)"/><path d="M39 50l8 8 15-17" fill="none" stroke="var(--plate)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
  proofstamp: '<path d="M50 6l9 8 12-3 5 11 12 3-1 12 9 9-7 10 4 12-11 5-3 12-12 0-8 9-11-6-11 6-8-9-12 0-3-12-11-5 4-12-7-10 9-9-1-12 12-3 5-11 12 3z" fill="var(--accent)"/><circle cx="50" cy="48" r="25" fill="var(--plate)"/><path d="M38 48l9 9 16-18" fill="none" stroke="var(--ink)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 82l-6 15 12-4 7 6 3-12 3 12 7-6 12 4-6-15" fill="var(--f1)"/>',
  argus: '<path d="M50 4C22 22 12 46 16 62c4 20 20 32 34 34 14-2 30-14 34-34 4-16-6-40-34-58z" fill="#1b8f7a"/><path d="M50 22C32 34 26 50 28 61c3 14 13 21 22 23 9-2 19-9 22-23 2-11-4-27-22-39z" fill="var(--f1)"/><circle cx="50" cy="60" r="17" fill="#1f63c4"/><circle cx="50" cy="60" r="10" fill="#1a1140"/><circle cx="54" cy="56" r="3.4" fill="#fff"/>',
  kairos: '<path d="M22 8h56v9H22zM22 83h56v9H22z" fill="var(--ink)"/><path d="M28 17h44c0 18-14 24-17 33 3 9 17 15 17 33H28c0-18 14-24 17-33-3-9-17-15-17-33z" fill="var(--plate)" stroke="var(--ink)" stroke-width="4"/><path d="M35 27h30c-3 8-11 13-15 20-4-7-12-12-15-20z" fill="var(--accent)"/><path d="M50 47v22" stroke="var(--accent)" stroke-width="4" stroke-dasharray="5 4"/><path d="M34 79c2-8 9-12 16-12s14 4 16 12z" fill="var(--f1)"/>',
  noxis: '<rect x="25" y="5" width="50" height="90" rx="9" fill="var(--ink)"/><rect x="31" y="15" width="38" height="68" fill="var(--f1)"/><path d="M50 24l15 6v14c0 14-8 21-15 25-7-4-15-11-15-25V30z" fill="var(--accent)"/><path d="M43 46l6 6 9-12" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="89" r="2.6" fill="var(--plate)"/>',
  sprout: '<path d="M50 96V46" stroke="#2c8a4b" stroke-width="7" stroke-linecap="round"/><path d="M50 52C48 28 30 16 8 16c0 24 18 38 42 36z" fill="#37b36a"/><path d="M50 42c0-20 16-32 42-34 2 24-16 38-42 34z" fill="#7fd36a"/><path d="M50 76L28 94M50 76l22 18" stroke="var(--ink)" stroke-width="4"/><circle cx="28" cy="93" r="6" fill="var(--accent)"/><circle cx="72" cy="93" r="6" fill="var(--accent)"/><circle cx="50" cy="76" r="6" fill="var(--f1)"/>',
  aquaspatial: '<path d="M50 52l44 21-44 21L6 73z" fill="var(--ink)"/><path d="M50 40l44 21-44 21L6 61z" fill="var(--f1)"/><path d="M28 50.5l44 21M72 50.500l-44 21" stroke="var(--plate)" stroke-width="3"/><path d="M50 4c12 16 18 25 18 35a18 18 0 0 1-36 0C32 29 38 20 50 4z" fill="#1c86d1"/><path d="M41 38a9 9 0 0 0 7 10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'
};
const lily = '<path d="M50 -9C84 -9 109 17 109 50S84 109 50 109-9 84-9 50C-9 30 1 12 17 1L48 44 40-8Z" fill="#1f8a5b"/><path d="M50 -2C80 -2 102 20 102 50S80 102 50 102-2 80-2 50C-2 33 6 18 19 9L49 48 43-1Z" fill="#35b06f"/><g stroke="#1f8a5b" stroke-width="2.4" opacity=".55"><path d="M50 50L102 50M50 50L87 87M50 50L50 102M50 50L13 87M50 50L-2 50M50 50L87 13"/></g><circle cx="50" cy="50" r="37" fill="#fff1e0"/>';

export type ArtName = keyof typeof art;

export function LilyPad({ name }: { name: ArtName }) {
  const html = `${lily}<g transform="translate(24 24) scale(.52)" style="--accent:#c2255f;--plate:#fff1e0;--ink:#2a1150;--f1:#ffad85">${art[name]}</g>`;
  return <svg viewBox="0 0 100 100" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}

/* a scalloped circle: n petals, radius r, q how deep the scallops cut */
const lobes = (n: number, r: number, q: number) => {
  let d = '';
  for (let i = 0; i <= n * 6; i++) {
    const a = (i / (n * 6)) * Math.PI * 2,
      R = r * (1 - q + q * Math.abs(Math.cos((a * n) / 2)));
    d += (i ? 'L' : 'M') + (Math.cos(a) * R).toFixed(1) + ' ' + (Math.sin(a) * R).toFixed(1);
  }
  return d + 'Z';
};
const flower = (a: string, b: string, c: string, d: string) =>
  `<path d="${lobes(13, 13, 0.2)}" fill="${a}"/><path d="${lobes(11, 10, 0.2)}" fill="${b}"/><path d="${lobes(9, 6.6, 0.24)}" fill="${c}"/><circle r="2.6" fill="${d}"/>`;
const garland = Array.from(
  { length: 24 },
  (_, i) =>
    `<g transform="rotate(${i * 15}) translate(0 -86) rotate(${i * 47})">${i % 3 ? flower('#e2660b', '#ff8f17', '#ffb52e', '#ffd976') : flower('#e8a200', '#ffc81f', '#ffdf62', '#fff3b8')}</g>`,
).join('');

export function Garland() {
  return <svg viewBox="-100 -100 200 200" aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<g>${garland}</g>` }} />;
}
