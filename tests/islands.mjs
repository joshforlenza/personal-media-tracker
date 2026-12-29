// Checks Islands, the other way to lay out the map: who stands on an island, who between them, and that both layouts are kept apart.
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

const at = k => run(k => { const n = nodes.find(n => n.key === k); return n && {home: n.home, main: n.main, shores: n.shores, also: n.also, x: n.x, y: n.y}; }, k);
const bands = () => run(() => [...document.querySelectorAll('#shores path')].map(p => p.__data__.id.replace('p:', '').replace('\n', ' ')).sort());
const isle = t => page.click(`#isle >> text=${t}`);
const same = (a, b) => { assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort()); for (const k in a) assert.ok(Math.hypot(a[k][0] - b[k][0], a[k][1] - b[k][1]) < 2, `${k}: ${a[k]} and ${b[k]}`); }; // places are saved rounded
const pressed = () => page.locator('#isle [aria-pressed=true]').textContent();

await step('the choice shows only on the map, once there are scenes', async () => {
  await run(() => { put('entries', 'x', {title: 'x', creator: 'Someone', medium: 'film', status: 'done', scenes: [], files: []}); refresh(); setView('map'); }); assert.equal(await page.locator('#isle').isVisible(), false);
  await run(() => {
    drop('entries', 'x'); const scene = (id, name, color, parent) => put('scenes', id, {name, color, notes: '', ...(parent ? {parent} : {})}), e = (creator, scenes, i = 0) => put('entries', creator + i, {title: 'Work by ' + creator, creator, medium: 'film', status: 'done', scenes, files: []});
    scene('art', 'Art', 1); scene('flu', 'Fluxus', 5, 'art'); scene('dad', 'Dada', 2, 'art'); scene('mus', 'Music', 0); scene('con', 'Concrete', 3, 'mus'); scene('amb', 'Ambient', 4, 'mus'); scene('dro', 'Drone', 6); scene('un', 'Unused', 7);
    e('Ono', ['flu']); e('Brecht', ['flu']); e('Hoch', ['dad']); e('Ball', ['dad']); e('Schaeffer', ['con']); e('Ferrari', ['con']); e('Eno', ['amb']); e('Budd', ['amb']); e('Nobody', []); e('Nemo', []);
    e('Cage', ['flu']); e('Cage', ['con'], 1); // as many in both
    for (let i = 0; i < 5; i++) e('Paik', ['flu'], i); e('Paik', ['amb'], 5); // mostly one
    e('Young', ['dro']); e('Young', ['amb'], 1); // the only one in Drone
    put('links', pair('Ono0', 'Hoch0'), {a: 'Ono0', b: 'Hoch0', note: ''}); refresh(); setView('map'); fit(0);
  });
  assert.equal(await page.locator('#isle').isVisible(), true); assert.equal(await pressed(), 'Areas'); await page.click('#vHome'); assert.equal(await page.locator('#isle').isVisible(), false); await page.click('#vMap');
});
let areas;
await step('every scene with persons of its own is one island, and larger scenes are not drawn around them', async () => {
  areas = await places(); assert.equal(await run(() => hubs.some(h => h.scene === 'art' && h.zone)), true); assert.deepEqual(await bands(), []);
  await isle('Islands'); assert.equal(await pressed(), 'Islands');
  assert.deepEqual((await check()).map(x => x[0]).sort(), ['amb', 'con', 'dad', 'dro', 'flu']); await clean(); assert.equal(await page.locator('#names text', {hasText: 'Art'}).count(), 0);
});
await step('someone who belongs to two scenes stands between them, with a band to each', async () => {
  const c = await at('cage'); assert.deepEqual([c.home, c.shores.sort(), c.also], ['', ['con', 'flu'], []]); assert.deepEqual((await bands()).filter(b => b.startsWith('cage')), ['cage con', 'cage flu']);
  assert.match(await page.locator('#folk .pers[aria-label^="Cage,"]').getAttribute('aria-label'), /between (Fluxus and Concrete|Concrete and Fluxus)/);
  assert.ok(await run(() => { const n = nodes.find(n => n.key === 'cage'), [a, b] = ['flu', 'con'].map(s => { const m = nodes.filter(n => n.home === s); return [d3.mean(m, n => n.x), d3.mean(m, n => n.y)]; }), d = p => Math.hypot(p[0] - n.x, p[1] - n.y); return Math.max(d(a), d(b)) < Math.hypot(a[0] - b[0], a[1] - b[1]); }));
});
await step('someone mostly in one scene stays there with a dot, unless put in the other by hand', async () => {
  let p = await at('paik'); assert.deepEqual([p.home, p.shores, p.also], ['flu', null, ['amb']]);
  await run(() => { recFor('paik'); const [id, r] = [...S.people].find(([, r]) => r.name === 'Paik'); put('people', id, {...r, scenes: ['flu', 'amb']}); refresh(); });
  p = await at('paik'); assert.deepEqual([p.home, p.shores.sort(), p.also], ['', ['amb', 'flu'], []]); await clean();
  await run(() => { const [id, r] = [...S.people].find(([, r]) => r.name === 'Paik'); put('people', id, {...r, scenes: []}); refresh(); }); p = await at('paik'); assert.equal(p.home, 'flu'); await clean();
});
await step('a scene whose persons all belong elsewhere too still gets an island', async () => {
  const y = await at('young'); assert.deepEqual([y.home, y.shores], ['dro', ['amb']]); assert.deepEqual((await bands()).filter(b => b.startsWith('young')), ['young amb']);
});
await step('persons without a scene are lined up below', async () => {
  assert.ok(await run(() => { tidy(); return Math.min(...nodes.filter(n => !n.home && !n.shores).map(n => n.y)) > Math.max(...nodes.filter(n => n.home || n.shores).map(n => n.y)); })); await undo();
});
await step('each layout is kept, also through a reload', async () => {
  const isl = await places(); await isle('Areas'); same(await places(), areas); assert.deepEqual(await bands(), []); await isle('Islands'); same(await places(), isl);
  await page.waitForTimeout(400); await page.reload(); await page.waitForFunction(() => ready && S.entries.size); await run(() => setView('map')); assert.equal(await pressed(), 'Islands');
  same(await places(), isl);
});
await step('an island is moved by its name, and those between follow part of the way', async () => {
  await run(() => fit(0)); const was = await places(), go = await run(() => { const m = nodes.filter(n => n.home === 'flu'), x = d3.mean(m, n => n.x), y = d3.mean(m, n => n.y), o = nodes.filter(n => n.home !== 'flu' && Math.abs(n.x - x) < 150); return Math.min(...o.map(n => n.y)) - y < y - Math.max(...o.map(n => n.y)) ? 1 : -1; }), b = await name('Fluxus').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 40 * go, {steps: 3}); await page.mouse.move(x, y + 100 * go, {steps: 3}); await page.mouse.up(); const now = await places(), d = k => (now[k][1] - was[k][1]) * go;
  assert.ok(d('ono') > 35 && d('brecht') > 35, d('ono') + ' ' + d('brecht')); assert.ok(d('cage') > 8 && d('cage') < d('ono'), d('cage') + ' ' + d('ono')); assert.ok(Math.abs(d('eno')) < 30); await clean();
});
await step('someone new joins their island, and the others stay', async () => {
  const was = await places(); await run(() => { put('entries', 'n', {title: 'New', creator: 'Newcomer', medium: 'art', status: 'done', scenes: ['dad'], files: []}); refresh(); }); assert.equal((await at('newcomer')).home, 'dad'); await clean();
  const now = await places(); for (const k in was) assert.ok(Math.hypot(now[k][0] - was[k][0], now[k][1] - was[k][1]) < 60, k); await run(() => { drop('entries', 'n'); refresh(); });
});
for (const on of ['Areas', 'Islands']) await step(`opening someone moves other scenes aside without changing their shape (${on})`, async () => {
  await isle(on);
  const bent = await run(() => { // for everyone: do the other scenes that move keep the distances between their persons?
    const bad = []; let moved = 0; for (const who of ['cage', 'ono', 'eno', 'young']) { select('person', who); for (const [s] of fan.moved) { const m = nodes.filter(n => n.up.at(-1) === s); moved++; if (m.some(n => Math.abs((n.px - n.x) - (m[0].px - m[0].x)) > .01 || Math.abs((n.py - n.y) - (m[0].py - m[0].y)) > .01)) bad.push(who + ' ' + s); } select(null); } return {bad, moved};
  }); assert.deepEqual(bent.bad, []); assert.ok(bent.moved > 0); assert.ok(await run(() => nodes.every(n => n.px === n.x && n.py === n.y)));
});
await step('paths, Focus and filters work on the islands', async () => {
  await run(() => startRoute('p:ono', 'p:hoch')); assert.ok(await page.locator('#folk .via').count() >= 2); await isle('Areas'); assert.ok(await page.locator('#folk .via').count() >= 2); await isle('Islands'); await run(() => endRoute());
  await run(() => { select('scene', 'flu'); }); assert.ok((await run(() => nodes.filter(d => !/dim/.test(look.who(d))).map(d => d.name))).includes('Cage')); await run(() => select(null));
  await run(() => setFocus('p:cage')); assert.equal((await at('cage')).shores.length, 1); /* alone here, so they get one of the two islands */ const before = await run(() => JSON.stringify(layouts)); await isle('Areas'); await isle('Islands'); assert.ok(await run(() => !!focus)); await run(() => endFocus()); assert.equal(await run(() => JSON.stringify(layouts)), before);
});
await step('Tidy map rearranges only the islands, and undo puts them back', async () => {
  await run(() => { const n = nodes.find(n => n.key === 'ono'); n.x += 5; draw(); savePos(); }); const was = await places(); await page.click('#tidyBtn'); await clean(); assert.notDeepEqual(await places(), was); await undo(); same(await places(), was);
  await isle('Areas'); same(await places(), areas); await isle('Islands');
});
await step('a saved view has islands of its own, which go and come back with it', async () => {
  await run(() => { put('views', 'v', {name: 'V', mediums: ['film'], filters: {}, q: ''}); setLens('v'); savePos(); }); assert.ok(await run(() => layouts['v~'] && !layouts.v));
  await run(() => delView('v')); assert.equal(await run(() => 'v~' in layouts), false); await undo(); assert.equal(await run(() => 'v~' in layouts), true); await run(() => setLens('mine'));
});
await step('both layouts survive a backup', async () => {
  await run(() => savePos()); const back = await run(() => JSON.parse(JSON.stringify(asData()))); assert.ok(back.viewLayouts['mine~']['p:cage']); assert.ok(back.viewLayouts.mine['p:cage']);
  const other = await (await browser.newContext({offline: true, viewport: {width: 1440, height: 860}})).newPage(); await other.goto(url); await other.waitForFunction(() => ready); await other.evaluate(() => select('backup', 'all'));
  await other.setInputFiles('#panel input[type=file]', {name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(back))}); await other.click('text=Replace everything'); await other.waitForFunction(() => S.entries.size); assert.deepEqual(await other.evaluate(() => layouts['mine~']['p:cage']), back.viewLayouts['mine~']['p:cage']); await other.context().close();
});
await step('crowded maps keep every island whole and apart, however many stand between', async () => {
  for (const [n, scenes] of [[150, 8], [500, 12], [1600, 24], [6000, 60]]) {
    await run(([n, scenes]) => {
      for (const m of Object.values(S)) m.clear(); const r = d3.randomLcg(n), any = m => Math.floor(r() * m); for (let i = 0; i < scenes; i++) S.scenes.set('s' + i, {name: 'Scene ' + i, color: i % 8, ...(i > scenes / 2 ? {parent: 's' + any(scenes / 2)} : {})});
      for (let i = 0; i < n; i++) S.entries.set('e' + i, {title: 'e' + i, creator: 'P' + any(n / 2) + (i % 9 ? '' : '; P' + any(n / 2)), medium: 'film', status: 'done', scenes: i % 6 ? ['s' + any(scenes)] : [], files: []});
      for (let i = 0; i < n / 4; i++) { const a = 'e' + any(n), b = 'e' + any(n); if (a !== b) S.links.set(pair(a, b), {a, b, note: ''}); }
      relink(); layouts = {all: {}}; loadPos(); wipe(); graph(); fit(0);
    }, [n, scenes]); await clean(); assert.ok(await run(() => nodes.every(n => Number.isFinite(n.x + n.y)) && nodes.some(n => n.shores)));
  }
});
assert.deepEqual(errors, []);
await browser.close();
console.log('\nAll island checks passed');
