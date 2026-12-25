# Portfolio (React + TypeScript)

A portfolio set in a baori, an Indian stepwell, seen from above. Six sections, six times of day: moving between them changes only the light.

```sh
npm install
npm run dev       # work on it
npm run build     # type-checks, then writes dist/
npm run preview   # serve dist/
npm test          # builds it and goes through it like a visitor would, in Chrome
```

`dist/` is a plain static site and works from any folder. `vercel.json` lets browsers keep the pictures and scripts for good: their names change whenever what is in them does. Put `resume.pdf` in `public/` and a "Save as PDF" button appears in the resume.

## Where things are

| Where | What |
| --- | --- |
| `src/components/` | the page: header, the six sections, the project pages, the resume |
| `src/content/stories.tsx` | the text behind every "Read more" |
| `src/content/github.json` | the GitHub numbers on the home page; `npm run github` refreshes them |
| `src/engine/page.ts` | scrolling, layout, the menu, and the words on the walls |
| `src/engine/device.ts` | decides whether this machine gets the live 3D or the pictures |
| `src/engine/well/shapes.ts` | the nine windows the stepwell is drawn for, and where its water goes in any other |
| `src/engine/well/createWell.ts` | the live stepwell: what stands where, and what a frame does |
| `src/engine/well/plates.ts` | draws the stone once per hour, very finely, and keeps it |
| `src/engine/well/people.ts`, `beasts.ts`, `parts.ts` | the people, the elephant and the camel, and everything else: birds, boat, umbrellas, pots, flowers. All of it is made to be seen from above |
| `src/engine/well/shaders.ts` | the materials: stone, enamel, water, koi, lamps |
| `src/engine/well/createStill.ts` | the same stepwell from ready-made pictures (`public/well/`) |
| `vite.config.ts` | puts the first look into `index.html`: the baori out of focus, before any script has arrived |
| `test/` | what `npm test` checks |
| `src/cursor/` | the golden cursor |
| `src/site.css`, `story.css` | the look of the page, and of the project pages |

## How a visit begins

The page comes up once and then stays as it is:

1. `index.html` itself shows the baori out of focus, for this window and this time of day.
2. As soon as the letters and the first picture are there, the menu, the words and the sharp baori come up together.
3. If the machine has a graphics chip, the live well is built behind them, a small step at a time. It takes over without anyone noticing, because it is the very same
   drawing: both come from `shapes.ts` and are stretched in the same way. It begins as still as the picture, and then comes to life.

## How the well is drawn

The stone never moves, so it is not drawn over and over. Each hour of it is drawn once, in 16 passes (8 on a phone) that are
averaged for clean edges and soft shadows, and kept. A frame lays that down and draws the water, koi, people and lamps on top. That is why it can be
as sharp as the screen, or up to 4K on a machine with power to spare, and still move smoothly. The live well starts as soon as the first few passes are done,
which already look right, and adds the others while it runs. Of the people, only those who are in the window, or whose shadow is, are drawn.

An elephant stands in the upper left corner, a camel in the lower right one, and an umbrella in each of the other two. `corners()` in `createWell.ts` says where. The two animals move a little: `beasts.ts` has their bones (`FRAME`) and how far and how slowly each of them turns. They begin in the pose they have in the pictures.
Phones, upright tablets and small windows do without them: there the water takes up nearly the whole width.

It never stops once it has begun. On a machine that falls behind, the moving things are drawn half as often until it catches up,
and if the browser resets the graphics chip, the pictures stand in until the live well is back.

A machine without a graphics chip, or with 2 GB of memory or less, stays on the pictures and never downloads Three.js.

The names on the walls are ordinary links laid over the carved panels, so they stay as sharp as the rest of the text.

| Add to the address | |
| --- | --- |
| `?lite` | the version with pictures only |
| `?4k` | always at full 4K |

## After changing the well

The pictures are taken from the live well, so take them again (needs Chrome, ffmpeg and a real graphics chip):

```sh
npm run stills && npm run build
```
