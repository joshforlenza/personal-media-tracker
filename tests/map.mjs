// Checks how the map is drawn: names, titles, regions, what stands out, Tidy map and the overview of a large map.
import {chosen} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const start = async () => {
  const p = await (await browser.newContext({offline: true, reducedMotion: 'reduce', viewport: {width: 1440, height: 860}})).newPage();
  p.setDefaultTimeout(10000); p.on('pageerror', e => errors.push(e.message));
  await p.goto(url); await p.waitForFunction(() => ready); return p;
};
const page = await start(), run = (f, a) => page.evaluate(f, a);
await page.click('#demoBtn'); await run(() => { note(); setView('map'); fit(0); });
const node = title => page.locator(`#nodes .node[aria-label^="${title},"]`);
const settle = (p = page) => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const places = () => run(() => Object.fromEntries(nodes.map(n => [n.id, [Math.round(n.x), Math.round(n.y)]])));
// The letters only: Firefox counts the outline around them in getBoundingClientRect
const clashes = p => p.evaluate(() => {
  const letters = t => { const b = t.getBBox(), m = t.getScreenCTM(); return {left: m.a * b.x + m.e, right: m.a * (b.x + b.width) + m.e, top: m.d * b.y + m.f, bottom: m.d * (b.y + b.height) + m.f, height: m.d * b.height}; };
  const b = [...document.querySelectorAll('#nodes .node text')].filter(t => t.style.display !== 'none').map(t => ({t: t.textContent, r: letters(t)})), out = [];
  b.forEach((x, i) => b.slice(i + 1).forEach(y => { const w = Math.min(x.r.right, y.r.right) - Math.max(x.r.left, y.r.left), h = Math.min(x.r.bottom, y.r.bottom) - Math.max(x.r.top, y.r.top); if (w > 2 && h > x.r.height * .4) out.push(x.t + ' / ' + y.t); }));
  return out;
});

await step('titles keep their size on screen and never cover each other', async () => {
  const sizes = [];
  for (const k of [.5, .8, 1.2]) {
    await run(k => { svg.call(zoom.scaleTo, k); paint(); }, k);
    assert.deepEqual(await clashes(page), [], 'at ' + k);
    sizes.push(await run(() => { const t = [...document.querySelectorAll('#nodes .node text')].find(t => t.style.display !== 'none'); return parseFloat(t.style.fontSize) * d3.zoomTransform(svg.node()).k; }));
  }
  for (const s of sizes) assert.ok(Math.abs(s - 12) < .1, String(sizes));
});
await step('zooming in brings more titles', async () => {
  const count = k => run(k => { svg.call(zoom.scaleTo, k); paint(); return nodes.filter(n => n.titled).length; }, k);
  assert.ok(await count(.2) < await count(1));
});
await step('a region covers its own entries', async () => {
  await run(() => fit(0));
  assert.deepEqual(await run(() => hubs.flatMap(d => { const [body, arm] = [...document.querySelectorAll('#hulls .hull')].find(g => g.__data__ === d).children; return members.get(d.id).filter(n => { const p = svg.node().createSVGPoint(); p.x = n.x; p.y = n.y; return ![body, arm].some(x => x.getAttribute('d') && (x.isPointInStroke(p) || x === body && x.isPointInFill(p))); }).map(n => n.id); })), []);
});
await step('a far-off entry gets a thin arm and does not widen the region', async () => {
  const [near, far] = await run(() => { const p = [[0, 0], [90, 0], [45, 80], [130, 80]].map(([x, y]) => ({x, y})); return [region(p), region([...p, {x: 1500, y: 40}])].map(r => ({arms: r.arms, main: r.main.length})); });
  assert.equal(near.arms, ''); assert.equal(near.main, 4); assert.notEqual(far.arms, ''); assert.equal(far.main, 4);
});
await step('opening an entry keeps its connections clear and fades the rest', async () => {
  await run(() => select('entry', 'bla')); await settle();
  assert.deepEqual(await run(() => { const c = new Set(['bla', ...edges.filter(e => [e.l.a, e.l.b].includes('bla')).flatMap(e => [e.l.a, e.l.b])]); return [...document.querySelectorAll('#nodes .node')].filter(n => c.has(n.__data__.id) === n.classList.contains('faint')).map(n => n.__data__.id); }), []);
  assert.ok(await page.locator('#enotes text').count() >= 3);
  await run(() => select(null)); assert.equal(await page.locator('#nodes .faint').count(), 0);
});
await step('pointing at an entry previews its connections, and leaving ends it', async () => {
  await run(() => fit(0)); await settle(); await node('Neuromancer').hover();
  await page.waitForFunction(() => hov && document.querySelectorAll('#nodes .faint').length > 0);
  assert.equal(await page.locator('#panel').isVisible(), false);
  await page.mouse.move(5, 5); await page.waitForFunction(() => !hov && !document.querySelectorAll('#nodes .faint').length);
});
await step('pointing shows a long title in full', async () => {
  const long = 'A very long title that goes on well past the point where the map would cut it off, and then some';
  await run(t => { put('entries', 'long', {title: t, medium: 'film', status: 'done', scenes: [], files: []}); refresh(); fit(0); }, long); await settle();
  assert.notEqual(await node(long).locator('text').textContent(), long);
  await node(long).hover(); await page.waitForFunction(() => hov === 'long'); assert.equal(await node(long).locator('text').textContent(), long);
  await page.mouse.move(5, 5); await page.waitForFunction(() => !hov); await run(() => { drop('entries', 'long'); refresh(); });
});
await step('adding an entry leaves the others about where they were', async () => {
  const was = await places(); await run(() => { put('entries', 'extra', {title: 'Extra', medium: 'book', status: 'done', scenes: [...S.scenes.keys()].slice(0, 1), files: []}); refresh(); });
  await page.waitForFunction(() => !moving || sim.alpha() < .01); const now = await places();
  const far = Object.keys(was).filter(i => Math.hypot(was[i][0] - now[i][0], was[i][1] - now[i][1]) > 60); assert.deepEqual(far, []);
});
await step('Tidy map rearranges, and undo puts everything back', async () => {
  await run(() => { sim.stop(); const n = nodes.find(n => n.id === 'bla'); n.x = 2500; n.y = 2500; draw(); savePos(); fit(0); });
  const was = await places(); await page.click('#tidyBtn'); const tidied = await places();
  assert.notDeepEqual(tidied, was); assert.ok(Math.hypot(...tidied.bla) < 2000);
  await page.locator('#toast button, .toast button').first().click(); assert.deepEqual(await places(), was);
});
await step('Tidy map is offered only where it applies', async () => {
  assert.equal(await page.locator('#tidyBtn').isVisible(), true);
  await run(() => startRoute('bre', 'deu')); assert.equal(await page.locator('#tidyBtn').isVisible(), false);
  await run(() => { endRoute(); select(null); setView('list'); }); assert.equal(await page.locator('#tidyBtn').isVisible(), false);
});

const big = await start();
await step('a large map opens as an overview with names and counts', async () => {
  await big.evaluate(() => {
    const r = d3.randomLcg(3); for (let i = 0; i < 60; i++) S.scenes.set('s' + i, {name: 'Scene ' + i, color: i % 8});
    for (let i = 0; i < 4000; i++) S.entries.set('e' + i, {title: 'Work ' + i, medium: 'film', status: 'done', scenes: r() < .8 ? ['s' + Math.floor(r() * r() * 60)] : [], files: []});
    refresh(); setView('map'); fit(0); });
  await settle(big);
  assert.deepEqual(await big.evaluate(() => [overview, document.querySelectorAll('#nodes .node').length]), [true, 0]);
  assert.match(await big.locator('#names text .count').first().textContent(), /^[\d,]+ entries$/);
  assert.equal(await big.evaluate(() => [...document.querySelectorAll('#names text')].every(t => t.querySelector('.count').textContent === plural(sceneCount(t.__data__), 'entry'))), true);
});
await step('in the overview the largest scenes have their names on their own region', async () => {
  assert.deepEqual(await big.evaluate(() => [...hubs].sort((a, b) => sceneCount(b) - sceneCount(a)).slice(0, 10).filter(d => { const m = d.shape.main; return !d.shown || d.lx < d3.min(m, n => n.x) || d.lx > d3.max(m, n => n.x) || d.ny < d3.min(m, n => n.y) - PAD || d.ny > d3.max(m, n => n.y) + PAD + d.fs; }).map(nameOf)), []);
});
await step('opening a scene there goes to its entries, and only what is on screen is drawn', async () => {
  await big.evaluate(() => openScene(hubs.find(h => h.id === 'h:s9'))); await settle(big);
  const [over, drawn, mine] = await big.evaluate(() => [overview, document.querySelectorAll('#nodes .node').length, [...document.querySelectorAll('#nodes .node')].filter(n => n.__data__.e.scenes[0] === 's9').length]);
  assert.equal(over, false); assert.ok(mine > 10); assert.ok(drawn < 1201);
  assert.deepEqual(await clashes(big), []);
});
await step('an entry opened from a list is brought close enough to read', async () => {
  await big.evaluate(() => { select(null); fit(0); }); await settle(big);
  await big.evaluate(() => { select('entry', 'e77'); reveal('e77'); }); await settle(big);
  assert.deepEqual(await big.evaluate(() => { const n = [...document.querySelectorAll('#nodes .node')].find(n => n.__data__.id === 'e77'), r = n.getBoundingClientRect(); return [overview, r.left > 0 && r.right < innerWidth - $('#panel').offsetWidth]; }), [false, true]);
});
assert.deepEqual(errors, []);
await browser.close();
console.log('\nAll map checks passed');
