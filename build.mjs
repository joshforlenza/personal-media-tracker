// Joins src/ into single-file pages in dist/.
//   personal-media-tracker-local.html   everything inlined; opens from disk, works offline
//   personal-media-tracker-hosted.html  loads libraries and font from CDNs; used for the Claude-hosted version
import {readFileSync as read, readdirSync, writeFileSync, mkdirSync} from 'node:fs';
const text = p => read(new URL(p, import.meta.url), 'utf8');
const fill = (page, slots) => Object.entries(slots).reduce((s, [k, v]) => {
  const mark = `<!-- build:${k} -->`;
  if (!s.includes(mark)) throw Error(`src/index.html is missing ${mark}`);
  return s.replace(mark, () => v);
}, page);
const html = text('src/index.html');
const js = readdirSync(new URL('src/js', import.meta.url)).filter(f => f.endsWith('.js')).sort().map(f => text('src/js/' + f)).join('');
const css = `<style>\n${text('src/styles.css')}</style>`;
const safe = s => s.replaceAll('</script', '<\\/script');
const lib = p => `<script>${safe(text('node_modules/' + p))}</script>`;
const font = (subset, range) => {
  const b64 = read(new URL(`node_modules/@fontsource-variable/familjen-grotesk/files/familjen-grotesk-${subset}-wght-normal.woff2`, import.meta.url)).toString('base64');
  return `@font-face{font-family:'Familjen Grotesk';font-weight:400 700;src:url(data:font/woff2;base64,${b64}) format('woff2');unicode-range:${range}}`;
};
const app = `<script>\n${js}</script>`;
mkdirSync(new URL('dist', import.meta.url), {recursive: true});
const out = (name, s) => { writeFileSync(new URL('dist/' + name, import.meta.url), s); console.log(`dist/${name}  ${Math.round(s.length / 1024)} KB`); };
out('personal-media-tracker-local.html', fill(html, {css, js: app,
  font: `<style>${font('latin', 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122')}${font('latin-ext', 'U+0100-0130,U+0132-0151,U+0154-02BA,U+1E00-1EFF')}</style>`,
  libs: lib('d3/dist/d3.min.js') + '\n' + lib('jszip/dist/jszip.min.js')}));
out('personal-media-tracker-hosted.html', fill(html, {css, js: app,
  font: '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Familjen+Grotesk:wght@400;500;600;700&display=swap">',
  libs: '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>\n<script src="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"></script>'}));
