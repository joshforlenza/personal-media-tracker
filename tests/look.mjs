// Checks the look stays usable: readable text, scene names that don't collide, nothing hidden behind the panel.
import {chosen, engine} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const open = async (options = {}) => {
  const page = await (await browser.newContext({offline: true, reducedMotion: 'reduce', viewport: {width: 1280, height: 800}, ...options})).newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => ready);
  await page.click('#demoBtn');
  await page.evaluate(() => note());
  return page;
};
const collisions = page => page.evaluate(() => {
  const b = [...document.querySelectorAll('#names text')].map(t => ({t: t.textContent, r: t.getBoundingClientRect()})), out = [];
  b.forEach((x, i) => b.slice(i + 1).forEach(y => { const w = Math.min(x.r.right, y.r.right) - Math.max(x.r.left, y.r.left), h = Math.min(x.r.bottom, y.r.bottom) - Math.max(x.r.top, y.r.top); if (w > 1 && h > x.r.height * .35) out.push(x.t + ' / ' + y.t); }));
  return out;
});
for (const colorScheme of ['light', 'dark']) await step(`text is readable in ${colorScheme} mode`, async () => {
  const page = await open({colorScheme});
  const low = await page.evaluate(() => {
    const c = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
    const lum = v => { c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(v).trim(); c.fillRect(0, 0, 1, 1); const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
    const out = [];
    for (const t of ['--ink', '--soft']) for (const on of ['--ground', '--surface']) { const [a, b] = [lum(t), lum(on)].sort((x, y) => y - x), r = (a + .05) / (b + .05); if (r < 4.5) out.push([t, on, r]); }
    return out;
  });
  assert.deepEqual(low, []);
  assert.equal(await page.evaluate(() => { const e = document.querySelector('#search'); return getComputedStyle(e, '::placeholder').color === getComputedStyle(document.querySelector('#vStats')).color; }), true);
});
await step('both ways into the dark theme give the same colours', async () => {
  const vars = () => { const c = getComputedStyle(document.documentElement); return ['ground', 'surface', 'ink', 'soft', 'line', 'focus', 'loose', 's0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 'lift', 'lift1', 'tab', 'tabink', 'zone', 'disc'].map(v => v + ' ' + c.getPropertyValue('--' + v).trim()); };
  const dark = await open({colorScheme: 'dark'}), light = await open({colorScheme: 'light'});
  const own = await light.evaluate(vars);
  await light.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  const set = await light.evaluate(vars);
  assert.deepEqual(set, await dark.evaluate(vars)); assert.notDeepEqual(set, own);
  await dark.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  assert.deepEqual(await dark.evaluate(vars), own);
});
await step('twelve scene colours, each its own and easy to see, saved and restored', async () => {
  for (const colorScheme of ['light', 'dark']) {
    const p = await open({colorScheme}), [n, low, near] = await p.evaluate(() => {
      const c = document.createElement('canvas').getContext('2d', {willReadFrequently: true}), rgb = v => { c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(v).trim(); c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const lum = v => { const [r, g, b] = rgb(v).map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, all = d3.range(COLORS).map(i => '--s' + i);
      return [new Set(all.map(v => rgb(v).join())).size, all.filter(v => { const [a, b] = [lum(v), lum('--ground')].sort((x, y) => y - x); return (a + .05) / (b + .05) < 3; }), d3.cross(all, all).filter(([a, b]) => a < b && Math.hypot(...rgb(a).map((x, i) => x - rgb(b)[i])) < 35)];
    });
    assert.deepEqual([n, low, near], [12, [], []]);
  }
  const p = await open(); await p.evaluate(() => select('scene', 'flu')); const b = p.locator('#panel .swatches button'); assert.equal(await b.count(), 12); await b.nth(11).click(); assert.equal(await b.nth(11).getAttribute('aria-pressed'), 'true');
  assert.equal(await p.evaluate(async () => { res = {d: JSON.parse(JSON.stringify(asData())), zip: null}; S.scenes.get('flu').color = 0; swap(false); await restore(true); return S.scenes.get('flu').color; }), 11);
  assert.equal(await p.evaluate(() => { S.scenes.clear(); for (let i = 0; i < 12; i++) sceneNamed('New ' + i); return new Set([...S.scenes.values()].map(s => s.color)).size; }), 12);
});
const page = await open();
await step('scene names on the map do not cover each other', async () => {
  await page.click('#vMap');
  for (const scale of [.4, .7, 1, 2]) { await page.evaluate(s => svg.call(zoom.scaleTo, s), scale); assert.deepEqual(await collisions(page), [], 'at ' + scale); }
  const ms = await page.evaluate(() => {
    for (let i = 0; i < 40; i++) { S.scenes.set('x' + i, {name: 'Movement ' + i, color: i % 8}); S.entries.set('y' + i, {title: 'Work ' + i, medium: 'film', status: 'done', scenes: ['x' + i], files: []}); }
    refresh(); fit(0); const t = performance.now(); dirty = true; paint(); return Math.round(performance.now() - t);
  });
  assert.deepEqual(await collisions(page), []);
  assert.ok(ms < 30, ms + ' ms');
});
await step('messages stay clear of an open panel', async () => {
  for (const width of [1280, 1024, 768]) {
    await page.setViewportSize({width, height: 800});
    await page.evaluate(() => select('entry', 'jet'));
    await page.evaluate(() => toast('A message long enough to fill a good part of the window.'));
    const [bar, panel] = await Promise.all(['#toast', '#panel'].map(s => page.locator(s).boundingBox()));
    assert.ok(bar.x >= 0 && bar.x + bar.width <= panel.x, 'at ' + width);
  }
});
await step('keyboard focus is still outlined', async () => {
  await page.evaluate(() => select(null));
  await page.focus('#search'); await page.keyboard.press(engine === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab');
  const o = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return [s.outlineStyle, parseFloat(s.outlineWidth)]; });
  assert.deepEqual(o, ['solid', 2]);
});
await step('the top bar fits, with room to search, at every window width', async () => {
  const p = await open();
  for (const width of [1300, 1041, 1040, 900, 861, 860, 760, 721]) {
    await p.setViewportSize({width, height: 700});
    const [page, search] = await p.evaluate(() => [document.documentElement.scrollWidth, $('#search').getBoundingClientRect().width]);
    assert.ok(page <= width && search >= 100, `${width}: page ${page}, search ${search}`);
  }
});
await step('nothing spills over on a phone', async () => {
  const phone = await open({viewport: {width: 375, height: 740}, isMobile: true, hasTouch: true});
  for (const v of ['home', 'map', 'scenes', 'list', 'time', 'stats', 'lists', 'next', 'diary', 'cal']) {
    await phone.evaluate(v => setView(v), v);
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.seg').scrollWidth <= document.querySelector('.seg').clientWidth), true, v);
  }
  await phone.evaluate(() => { setView('map'); select('entry', 'jet'); });
  assert.equal(await phone.evaluate(() => { const p = document.querySelector('#panel'); return p.scrollWidth <= p.clientWidth; }), true);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All look checks passed.');
