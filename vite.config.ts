import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { SHAPES, fitted, shapeOf, water } from './src/engine/well/shapes';

/* What a visitor sees before any script has arrived: the baori for this window and this hour, out of focus, exactly where the sharp one will be. The sharp one is sent for at once. */
const firstLook = (): Plugin => ({
  name: 'first-look',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      const read = (file: string) => JSON.parse(readFileSync(new URL(`./src/engine/well/${file}`, import.meta.url), 'utf8')),
        files = Object.fromEntries(Object.entries<{ files: string[] }>(read('stills.json')).map(([shape, { files }]) => [shape, files]));
      const run = `{${shapeOf};${water};const SHAPES=${JSON.stringify(SHAPES)};${fitted};
const at=fitted(innerWidth,innerHeight),id=location.hash.slice(1),hour=id&&id!=='resume'?['home','work','experience','skills','about','contact'].indexOf(id):0,h=hour<0?1:hour,
look=${JSON.stringify(read('looks.json'))}[/wide/.test(at.shape)?'wide205':at.shape==='compact'?'square':at.shape],file=${JSON.stringify(files)}[at.shape];
Object.assign(document.querySelector('#first i').style,{left:at.x+'px',top:at.y+'px',width:at.w+'px',height:at.h+'px',backgroundImage:look?'url(data:image/webp;base64,'+look[h]+')':''});
if(file)document.head.append(Object.assign(document.createElement('link'),{rel:'preload',as:'image',fetchPriority:'high',href:'well/'+file[h]}))}`;
      return {
        html: html.replace('<!-- first look -->', () => `<script>${run}</script>`),
        tags: Object.keys(bundle ?? {})
          .filter((file) => /(yatra-one|mukta)-latin-\d+-normal.*woff2$/.test(file))
          .map((file) => ({
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: './' + file },
            injectTo: 'head' as const,
          })),
      };
    },
  },
});

export default defineConfig({
  base: './', // the build works from any folder
  appType: 'mpa', // a missing resume.pdf must 404, not fall back to the page
  plugins: [react(), firstLook()],
});
