/* Refreshes the GitHub numbers on the home page: npm run github
   Reads only what anyone can see on the public profile, so the page never claims more than a visitor can check. */
import { setDefaultResultOrder } from 'node:dns';
import { writeFileSync } from 'node:fs';

setDefaultResultOrder('ipv4first'); // Node 18 gives up when a network has no IPv6

const USER = 'CodeThread386';
const get = async (url) => {
  const r = await fetch(url, { headers: { 'User-Agent': 'portfolio-build' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  return r;
};
const page = await (await get(`https://github.com/users/${USER}/contributions`)).text(),
  contributions = Number(page.match(/([\d,]+)\s+contributions?\s+in the last year/)?.[1].replace(/,/g, '')),
  merged = (await (await get(`https://api.github.com/search/issues?q=author:${USER}+is:pr+is:merged&per_page=1`)).json()).total_count;
if (!contributions || !merged) throw new Error('GitHub has changed its page; nothing was written');
const stats = { contributions, merged, checked: new Date().toISOString().slice(0, 10) };
writeFileSync('src/content/github.json', JSON.stringify(stats, null, 2) + '\n');
console.log(stats);
