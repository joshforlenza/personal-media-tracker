// Checks the zones of scenes on the map: who is inside, scenes within scenes, dots for other scenes, and moving a scene by its name.
import {chosen, engine} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const page = await (await browser.newContext({offline: true, reducedMotion: 'reduce', viewport: {width: 1440, height: 860}})).newPage();
page.setDefaultTimeout(8000); page.on('pageerror', e => errors.push(e.message));
await page.goto(url); await page.waitForFunction(() => ready);
const run = (f, a) => page.evaluate(f, a);
// For every zone: persons inside it who don't belong, persons who belong but are outside, and how many pieces it's in
const check = () => run(() => hubs.filter(h => h.zone).map(h => { const inside = n => h.zone.some(r => d3.polygonContains(r, [n.x, n.y])); return [h.scene, nodes.filter(n => inside(n) && !n.up.includes(h.scene)).length, nodes.filter(n => !inside(n) && n.up.includes(h.scene)).length, h.zone.length]; }));
const clean = async () => { for (const [s, strangers, out, pieces] of await check()) assert.deepEqual([strangers, out, pieces], [0, 0, 1], s); };
const places = () => run(() => Object.fromEntries(nodes.map(n => [n.key, [n.x, n.y]])));
const name = t => page.locator('#names text', {hasText: t});
const undo = () => page.click('#toast >> text=Undo');

await run(() => {
  const scene = (id, name, color, parent) => put('scenes', id, {name, color, notes: '', ...(parent ? {parent} : {})}), e = (creator, scenes, i = 0) => put('entries', creator + i, {title: 'Work by ' + creator, creator, medium: 'film', status: 'done', scenes, files: []});
  scene('sf', 'Science fiction', 1); scene('cy', 'Cyberpunk', 5, 'sf'); scene('bio', 'Biopunk', 2, 'cy'); scene('no', 'Noir', 3); scene('am', 'Ambient', 0); scene('un', 'Unused', 4);
  e('Gilliam', ['sf']); e('Marker', ['sf']); e('Gibson', ['cy']); e('Otomo', ['cy']); e('Oshii', ['cy']); e('Bear', ['bio']); e('Sterling', ['bio']); e('Wilder', ['no']); e('Tourneur', ['no']); e('Eno', ['am']); e('Nobody', []);
  e('Scott', ['cy']); e('Scott', ['cy', 'no'], 1); e('Scott', ['sf', 'am'], 2);
  put('links', pair('Gibson0', 'Wilder0'), {a: 'Gibson0', b: 'Wilder0', note: ''}); refresh(); setView('map'); fit(0);
});

await step('each scene has one zone around its own persons and nobody else', async () => {
  assert.deepEqual((await check()).map(x => x[0]).sort(), ['am', 'bio', 'cy', 'no', 'sf']); await clean();
  assert.equal(await page.locator('#zones .zone').count(), 5);
});
await step('a scene inside another has its zone inside the other’s, however deep', async () => {
  assert.deepEqual(await run(() => [['bio', 'cy'], ['cy', 'sf'], ['bio', 'sf'], ['no', 'sf']].map(([a, b]) => { const z = s => hubs.find(h => h.scene === s).zone; return z(a)[0].every(p => z(b).some(r => d3.polygonContains(r, p))); })), [true, true, true, false]);
  const order = await run(() => [...document.querySelectorAll('#zones .zone')].map(p => p.__data__.scene)); assert.ok(order.indexOf('sf') < order.indexOf('cy') && order.indexOf('cy') < order.indexOf('bio')); // inner ones on top
});
await step('someone in several scenes stands in the main one, with a dot for each other', async () => {
  const dots = n => page.locator(`#folk .pers[aria-label^="${n},"] .also`).count();
  assert.deepEqual(await run(() => { const n = nodes.find(n => n.key === 'scott'); return [n.home, n.also]; }), ['cy', ['no', 'am']]); // Science fiction is already around Cyberpunk
  assert.deepEqual([await dots('Scott'), await dots('Gibson'), await dots('Nobody')], [2, 0, 0]);
  assert.match(await page.locator('#folk .pers[aria-label^="Scott,"]').getAttribute('aria-label'), /also in Noir, Ambient/);
  const color = () => run(() => document.querySelector('#folk .also').style.getPropertyValue('--c')); const was = await color();
  await run(() => { put('scenes', 'no', {...S.scenes.get('no'), color: 6}); refresh(); }); assert.notEqual(await color(), was);
  await run(() => select('scene', 'no')); assert.deepEqual(await run(() => nodes.filter(d => !/dim/.test(look.who(d))).map(d => d.name).sort()), ['Scott', 'Tourneur', 'Wilder']); await run(() => select(null));
});
await step('names sit on the edge of their zone', async () => {
  assert.equal(await page.locator('#names text').count(), 5);
  assert.ok(await run(() => hubs.filter(h => h.shown).every(h => { const e = edgeAt(h, h.lx); return e && Math.min(...e.map(y => Math.abs(y - h.ly))) < h.fs; })));
});
await step('dragging a name moves everyone in the scene and the scenes inside, and nobody else jumps', async () => {
  const was = await places(), b = await name('Science fiction').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  const go = await run(() => { const n = nodes.filter(n => n.up.includes('sf')), o = nodes.filter(n => !n.up.includes('sf')); return d3.mean(n, n => n.x) > d3.mean(o, n => n.x) ? 1 : -1; }); // away from the others
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60 * go, y, {steps: 3}); await page.mouse.move(x + 150 * go, y, {steps: 3}); await page.mouse.up(); const now = await places();
  for (const n of ['gilliam', 'gibson', 'bear', 'scott']) assert.ok((now[n][0] - was[n][0]) * go > 60, n); for (const n of ['wilder', 'tourneur', 'eno']) assert.ok(Math.hypot(now[n][0] - was[n][0], now[n][1] - was[n][1]) < 30, n);
  assert.equal(await run(() => sel), null); await clean();
  assert.ok(await run(() => Math.abs(layouts[lens]['p:gibson'][0] - nodes.find(n => n.key === 'gibson').x) < 1)); // kept
});
await step('a click on a name or a zone opens the scene, and on a zone closes an open person', async () => {
  await name('Noir').click(); assert.deepEqual(await run(() => sel), {t: 'scene', id: 'no'}); await run(() => { select(null); fit(0); });
  const spot = s => run(s => { const h = hubs.find(h => h.scene === s), t = d3.zoomTransform(svg.node()), b = svg.node().getBoundingClientRect(); for (let y = b.top; y < b.bottom; y += 6) for (let x = b.left; x < b.right; x += 6) { const el = document.elementFromPoint(x, y); if (el?.__data__ === h && el.closest('#zones')) return [x, y]; } }, s);
  await page.mouse.click(...await spot('am')); assert.deepEqual(await run(() => sel), {t: 'scene', id: 'am'}); await run(() => select(null));
  await run(() => select('person', 'eno')); await page.mouse.click(...await spot('am')); assert.equal(await run(() => sel), null);
});
await step('opening someone stretches their zone around their entries, and closing puts it back', async () => {
  const path = () => run(() => document.querySelector('#zones').innerHTML); await run(() => fit(0)); const was = await path(); await run(() => select('person', 'scott')); assert.notEqual(await path(), was);
  assert.ok(await run(() => { const h = hubs.find(h => h.scene === 'cy'); return fan.items.every(i => h.rings.some(r => d3.polygonContains(r, [fan.d.x + i.x, fan.d.y + i.y]))); })); await run(() => { select(null); }); assert.equal((await path()).match(/ d="[^"]*"/g).join(), was.match(/ d="[^"]*"/g).join());
  await run(() => select('person', 'nobody')); assert.ok(await run(() => fan.W > fan.L)); await run(() => select(null)); // one entry needs room on one side only
});
await step('changing or deleting a scene changes the zones', async () => {
  await run(() => { put('scenes', 'cy', {...S.scenes.get('cy'), parent: undefined}); refresh(); }); await run(() => tidy()); await clean(); assert.equal(await run(() => nodes.find(n => n.key === 'gibson').up.length), 1);
  await undo(); await run(() => { put('scenes', 'cy', {...S.scenes.get('cy'), parent: 'sf'}); drop('entries', 'Eno0'); refresh(); }); assert.equal(await run(() => hubs.some(h => h.scene === 'am' && h.zone)), false);
});
await step('a layout from before there were zones is started afresh, and one from now is kept', async () => {
  assert.deepEqual(await run(() => { const keep = layouts, was = lens, out = []; layouts = {all: {'p:gibson': [5, 5]}, mine: {'#': [1, 0], 'p:gibson': [7, 7]}}; lens = 'all'; loadPos(); out.push(pos['p:gibson'] ?? null); lens = 'mine'; loadPos(); out.push(pos['p:gibson']); layouts = keep; lens = was; loadPos(); return out; }), [null, [7, 7]]);
});
await step('crowded maps keep every zone whole and apart', async () => {
  for (const [n, scenes] of [[150, 8], [500, 12], [1600, 24]]) {
    await run(([n, scenes]) => {
      for (const m of Object.values(S)) m.clear(); const r = d3.randomLcg(n), any = m => Math.floor(r() * m); for (let i = 0; i < scenes; i++) S.scenes.set('s' + i, {name: 'Scene ' + i, color: i % 8, ...(i > scenes / 2 ? {parent: 's' + any(scenes / 2)} : {})});
      for (let i = 0; i < n; i++) S.entries.set('e' + i, {title: 'e' + i, creator: 'P' + any(n / 2) + (i % 9 ? '' : '; P' + any(n / 2)), medium: 'film', status: 'done', scenes: i % 6 ? ['s' + any(scenes)] : [], files: []});
      for (let i = 0; i < n / 4; i++) { const a = 'e' + any(n), b = 'e' + any(n); if (a !== b) S.links.set(pair(a, b), {a, b, note: ''}); }
      relink(); layouts = {all: {}}; loadPos(); wipe(); graph(); fit(0);
    }, [n, scenes]); await clean();
  }
});
assert.deepEqual(errors, []);
await browser.close();
console.log('\nAll zone checks passed');
