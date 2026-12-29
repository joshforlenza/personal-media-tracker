// Checks the map: persons as circles, how large they are, what ties them, opening someone, ties, names, Tidy map and the overview of a large map.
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
await run(() => {
  const e = (id, title, creator, scenes = [], status = 'done', year = '') => put('entries', id, {title, creator, year, medium: 'music', status, scenes, files: []});
  put('scenes', 'am', {name: 'Ambient', color: 0}); put('scenes', 'kr', {name: 'Krautrock', color: 3});
  ['Another Green World', 'Discreet Music', 'Music for Airports', 'On Land', 'Apollo'].forEach((t, i) => e('eno' + i, t, 'Brian Eno', ['am'], 'done', String(1975 + i)));
  e('even', 'Evening Star', 'Brian Eno; Robert Fripp', ['am'], 'done', '1974'); e('later', 'Thursday Afternoon', 'Brian Eno', ['am'], 'want', '1985');
  e('zuc', 'Zuckerzeit', 'Cluster', ['kr']); e('aut', 'Autobahn', 'Kraftwerk', ['kr']); e('can', 'Tago Mago', 'Can', ['kr']); e('anon', 'Field recordings', '', ['am']); e('low', 'Low', 'David Bowie');
  put('links', pair('zuc', 'eno2'), {a: 'zuc', b: 'eno2', note: 'Recorded nearby'}); refresh(); setView('map'); fit(0);
});
const panel = page.locator('#panel'), undo = () => page.click('#toast >> text=Undo');
const who = name => page.locator(`#folk .pers[aria-label^="${name},"]`), work = title => page.locator(`#fan .node[aria-label^="${title},"]`);
const settled = (p = page) => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const places = () => run(() => Object.fromEntries(nodes.map(n => [n.id, [Math.round(n.x), Math.round(n.y)]])));
const size = name => run(name => nodes.find(n => n.name === name).r, name), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// The letters only: Firefox counts the outline around them in getBoundingClientRect
const clashes = p => p.evaluate(() => {
  const letters = t => { const b = t.getBBox(), m = t.getScreenCTM(); return {left: m.a * b.x + m.e, right: m.a * (b.x + b.width) + m.e, top: m.d * b.y + m.f, bottom: m.d * (b.y + b.height) + m.f, height: m.d * b.height}; };
  const b = [...document.querySelectorAll('#labels text')].map(t => ({t: t.textContent, r: letters(t)})), out = [];
  b.forEach((x, i) => b.slice(i + 1).forEach(y => { const w = Math.min(x.r.right, y.r.right) - Math.max(x.r.left, y.r.left), h = Math.min(x.r.bottom, y.r.bottom) - Math.max(x.r.top, y.r.top); if (w > 2 && h > x.r.height * .4) out.push(x.t + ' / ' + y.t); }));
  return out;
});

await step('every person in the view is a named circle, and entries are not on the map', async () => {
  assert.deepEqual((await page.locator('#labels text').allTextContents()).sort(), ['Brian Eno', 'Can', 'Cluster', 'David Bowie', 'Kraftwerk', 'Robert Fripp']);
  assert.equal(await page.locator('#map .node').count(), 0); assert.deepEqual(await page.locator('#names text').allTextContents().then(x => x.sort()), ['Ambient', 'Krautrock']);
});
await step('circles grow with entries and with connections', async () => {
  assert.ok(await size('Brian Eno') > await size('Cluster')); assert.ok(await size('Cluster') > await size('Kraftwerk')); // one entry each, but Cluster is connected
  const was = await size('Can'); await run(() => { put('entries', 'can2', {title: 'Future Days', creator: 'Can', medium: 'music', status: 'done', scenes: ['kr'], files: []}); refresh(); }); const two = await size('Can'); assert.ok(two > was);
  await run(() => { connect('p:can', 'p:kraftwerk'); }); assert.ok(await size('Can') > two); assert.equal(+await who('Can').locator('.who').getAttribute('r'), await size('Can'));
  await run(() => { drop('entries', 'can2'); [...S.links].filter(([, l]) => S.people.has(l.a)).forEach(([i]) => drop('links', i)); refresh(); }); assert.equal(await size('Can'), was);
});
await step('something made together is a thicker line than a connection', async () => {
  assert.deepEqual(await run(() => edges.map(e => [e.source.name, e.target.name, e.works.length, e.links.length]).sort()), [['Brian Eno', 'Cluster', 0, 1], ['Brian Eno', 'Robert Fripp', 1, 0]]);
  const w = s => run(s => parseFloat(getComputedStyle(document.querySelector(s)).strokeWidth), s); assert.ok(await w('#edges .joint') > 1.8 * await w('#edges .edge:not(.joint)'));
});
await step('clicking someone fans out everything by them, in order of year, and clicking again closes it', async () => {
  const was = await places(); await who('Brian Eno').click();
  assert.deepEqual(await run(() => sel), {t: 'person', id: 'brian eno'});
  assert.deepEqual(await page.locator('#fan .node text').allTextContents().then(x => x.sort()), ['Another Green World', 'Apollo', 'Discreet Music', 'Evening Star', 'Music for Airports', 'On Land', 'Thursday Afternoon']);
  assert.equal(await run(() => fan.items[0].e.title), 'Evening Star'); assert.match(await work('Thursday Afternoon').getAttribute('class'), /faint/); // not in My map
  assert.deepEqual(await run(() => nodes.filter(d => !/faint|dim/.test(look.who(d))).map(d => d.name).sort()), ['Brian Eno', 'Cluster', 'Robert Fripp']);
  await who('Brian Eno').click(); assert.equal(await run(() => sel), null); assert.equal(await page.locator('#fan .node').count(), 0); assert.deepEqual(await places(), was);
});
await step('others make room for the fan, without losing their own place', async () => {
  await run(() => { const b = nodes.find(n => n.name === 'Brian Eno'), f = nodes.find(n => n.name === 'Robert Fripp'); f.x = b.x + b.r + f.r + 6; f.y = b.y; draw(); }); const was = await places();
  await run(() => select('person', 'brian eno')); assert.ok(await run(() => { const f = nodes.find(n => n.name === 'Robert Fripp'); return Math.abs(f.px - fan.d.x) - f.r > fan.W; })); assert.deepEqual(await places(), was);
  assert.ok(await run(() => [...document.querySelectorAll('#fan .node text')].every(t => { const r = t.getBoundingClientRect(); return r.left > 0 && r.right < innerWidth - $('#panel').offsetWidth && r.top > 50 && r.bottom < innerHeight; })));
});
await step('opening an entry from the fan keeps it, and brings out whom that entry leads to', async () => {
  await work('Music for Airports').click(); assert.deepEqual(await run(() => sel), {t: 'entry', id: 'eno2'}); assert.match(await work('Music for Airports').getAttribute('class'), /sel/);
  assert.deepEqual(await run(() => nodes.filter(d => !/faint|dim/.test(look.who(d))).map(d => d.name).sort()), ['Brian Eno', 'Cluster']);
  await run(() => select('entry', 'even')); assert.equal(await run(() => fan.d.name), 'Brian Eno'); await run(() => select('entry', 'zuc')); assert.equal(await run(() => fan.d.name), 'Cluster'); await run(() => select(null)); assert.equal(await run(() => fan), null);
});
await step('someone with very many entries shows the first ones and says how many more', async () => {
  await run(() => { for (let i = 0; i < 60; i++) S.entries.set('m' + i, {title: 'Tape ' + i, creator: 'Can', medium: 'music', status: 'done', scenes: ['kr'], files: []}); refresh(); select('person', 'can'); });
  assert.equal(await page.locator('#fan .node').count(), 26); assert.equal(await page.locator('#fan .node text', {hasText: 'more'}).textContent(), 'and 36 more');
  await run(() => { select('entry', 'm59'); }); assert.equal(await work('Tape 59').count(), 1);
  await run(() => { select(null); for (let i = 0; i < 60; i++) S.entries.delete('m' + i); refresh(); fit(0); });
});
await step('a line opens what ties two persons, where it can be changed', async () => {
  const id = await run(() => edges.find(e => e.links.length).id); await page.locator('#hits line').nth(await run(() => edges.filter(() => true).findIndex(e => e.links.length))).dispatchEvent('click');
  assert.deepEqual(await run(() => [sel.t, sel.id]), ['tie', id]); assert.match(await panel.textContent(), /Brian EnoandCluster/); assert.match(await panel.textContent(), /Music for Airports/);
  await run(() => { select(null); svg.call(zoom.transform, d3.zoomIdentity.translate(3000, 0)); }); await run(id => select('tie', id), id); // brings both beside the panel
  assert.ok(await run(id => { const t = d3.zoomTransform(svg.node()); return nodes.filter(n => id.split('\n').includes(n.id)).every(n => t.applyX(n.x) > n.r * t.k && t.applyX(n.x) + n.r * t.k < room().w); }, id));
  await panel.getByLabel('How are they related?').fill('Same studio'); assert.equal(await run(() => [...S.links.values()][0].note), 'Same studio');
  await panel.getByLabel('Remove connection').click(); assert.equal(await run(() => sel), null); assert.equal(await run(() => edges.length), 1); await undo(); assert.equal(await run(() => sel.t), 'tie'); assert.equal(await run(() => edges.length), 2);
  await panel.getByText('+ Connect them directly').click(); assert.equal(await panel.locator('.conns .conn').count(), 2); await panel.getByLabel('Remove connection').last().click(); assert.equal(await run(() => S.links.size), 1);
  await run(() => select('person', 'robert fripp')); assert.match(await panel.textContent(), /Tied through entriesBrian EnoMade Evening Star together/); await panel.locator('.why').click(); assert.match(await panel.textContent(), /Made togetherEvening Star/); await run(() => select(null));
});
await step('entries without a person are counted, and lead to the table to fill in', async () => {
  assert.equal(await page.textContent('#noneBtn'), '1 without a person'); await page.click('#noneBtn'); assert.equal(await page.locator('#list tbody tr').count(), 1);
  await run(() => { clearFilters(); setView('map'); }); await page.click('#addBtn'); await page.fill('#addIn', 'Unsigned'); await page.locator('#addStatus').getByText('Finished').click(); await page.click('#addGo');
  assert.match(await page.textContent('#toast'), /once you say who made it/); await panel.getByLabel('Add a person').fill('New Name'); await panel.getByLabel('Add a person').press('Enter');
  assert.equal(await who('New Name').count(), 1); assert.equal(await run(() => fan.d.name), 'New Name'); await run(() => { drop('entries', sel.id); select(null); refresh(); });
});
await step('names keep their size on screen and never cover each other', async () => {
  for (const z of [.4, .8, 1.3]) {
    await run(z => { svg.call(zoom.scaleTo, z); paint(); }, z); assert.deepEqual(await clashes(page), [], 'at ' + z);
    for (const s of await run(() => [...document.querySelectorAll('#labels text')].map(t => parseFloat(t.style.fontSize) * k))) assert.ok(s > 11.9 && s < 19.1, String(s));
  }
  await run(() => fit(0));
});
await step('pointing at someone previews whom they are tied to, and leaving ends it', async () => {
  await who('Robert Fripp').hover(); await page.waitForFunction(() => hov && document.querySelectorAll('#folk .faint').length > 0); assert.equal(await panel.isVisible(), false);
  await page.mouse.move(5, 5); await page.waitForFunction(() => !hov && !document.querySelectorAll('#folk .faint').length);
});
await step('opening a scene brings out its persons', async () => {
  await page.locator('#names text', {hasText: 'Krautrock'}).click(); assert.deepEqual(await run(() => [sel.t, nodes.filter(d => !/dim/.test(look.who(d))).map(d => d.name).sort()]), ['scene', ['Can', 'Cluster', 'Kraftwerk']]); await run(() => select(null));
});
await step('dragging moves only that person, and is kept through a reload', async () => {
  const was = await places(), b = await who('Kraftwerk').locator('.who').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 40, y + 30, {steps: 3}); await page.mouse.move(x + 90, y + 60, {steps: 3}); await page.mouse.up(); const now = await places();
  assert.ok(far(was['p:kraftwerk'], now['p:kraftwerk']) > 40); for (const i in was) if (i !== 'p:kraftwerk') assert.ok(far(was[i], now[i]) < 3, i);
  await page.waitForFunction(i => new Promise(y => { const q = indexedDB.open('media-index'); q.onsuccess = () => { const g = q.result.transaction('docs').objectStore('docs').get('layouts/' + lens); g.onsuccess = () => { q.result.close(); y(JSON.stringify(g.result?.[i]) === JSON.stringify(layouts[lens][i])); }; }; }), 'p:kraftwerk'); await page.reload(); await page.waitForFunction(() => ready); await page.click('#vMap'); const again = await places(); for (const i in now) assert.ok(far(now[i], again[i]) < 12, i + ' ' + now[i] + ' ' + again[i]);
});
await step('adding something leaves the others about where they were', async () => {
  const was = await places(); await run(() => { put('entries', 'extra', {title: 'Extra', creator: 'Someone New', medium: 'book', status: 'done', scenes: ['am'], files: []}); refresh(); });
  const now = await places(); assert.deepEqual(Object.keys(was).filter(i => far(was[i], now[i]) > 60), []); assert.ok(now['p:someone new']);
});
await step('Tidy map rearranges, and undo puts everything back', async () => {
  await run(() => { const n = nodes.find(n => n.name === 'Cluster'); n.x = n.y = 2500; draw(); savePos(); fit(0); });
  const was = await places(); await page.click('#tidyBtn'); const tidied = await places(); assert.ok(Math.hypot(...tidied['p:cluster']) < 2000); await undo(); assert.deepEqual(await places(), was);
  await run(() => startRoute('p:cluster', 'p:robert fripp')); assert.equal(await page.locator('#tidyBtn').isVisible(), false); await run(() => { endRoute(); select(null); });
});
await step('holding Shift selects everything by someone for editing together', async () => {
  await who('Brian Eno').click({modifiers: ['Shift']}); assert.equal(await run(() => bsel.size), 6); assert.match(await page.textContent('#bulk'), /6 selected/); await who('Brian Eno').click({modifiers: ['Shift']}); assert.equal(await run(() => bsel.size), 0);
});
await step('an entry takes several persons one at a time, in the panel, in Add and for many at once', async () => {
  await run(() => select('entry', 'aut')); const add = panel.getByLabel('Add a person'), by = i => run(i => S.entries.get(i).creator, i);
  await add.fill('robert'); await add.press('Enter'); await add.fill('Conny Plank; KRAFTWERK'); await add.press('Enter'); assert.equal(await by('aut'), 'Kraftwerk; Robert Fripp; Conny Plank'); assert.equal(await run(() => edges.filter(e => e.works.includes('aut')).length), 3);
  await panel.getByLabel('Take off Robert Fripp').click(); await panel.getByLabel('Take off Conny Plank').click(); assert.equal(await by('aut'), 'Kraftwerk');
  await run(() => select('person', 'cluster')); await page.click('#addBtn'); await page.fill('#addIn', 'Cluster & Eno'); await page.fill('#addWho input', 'Brian Eno'); await page.locator('#addStatus').getByText('Finished').click(); await page.click('#addGo'); assert.equal(await run(() => S.entries.get(sel.id).creator), 'Cluster; Brian Eno');
  await run(() => { ['zuc', 'aut', 'anon'].forEach(i => bsel.add(i)); select('bulk', 'all'); }); await panel.getByLabel('Add a person').fill('Conny Plank'); await panel.getByLabel('Add a person').press('Enter'); await panel.locator('section', {hasText: 'Take off persons'}).getByText('Kraftwerk').click(); await panel.getByText('Apply changes').click();
  assert.deepEqual([await by('zuc'), await by('aut'), await by('anon')], ['Cluster; Conny Plank', 'Conny Plank', 'Conny Plank']); await undo(); assert.deepEqual([await by('zuc'), await by('aut'), await by('anon')], ['Cluster', 'Kraftwerk', '']);
});

const big = await start();
await step('a large map opens as an overview with scenes and the main persons named', async () => {
  await big.evaluate(() => {
    const r = d3.randomLcg(3); for (let i = 0; i < 40; i++) S.scenes.set('s' + i, {name: 'Scene ' + i, color: i % 8});
    for (let i = 0; i < 9000; i++) S.entries.set('e' + i, {title: 'Work ' + i, creator: `Person ${i % 40}-${i % 7 ? i % 71 : i % 3}` + (i % 20 ? '' : `; Person ${(i + 1) % 40}-1`), medium: 'film', status: 'done', scenes: ['s' + i % 40], files: []});
    refresh(); setView('map'); fit(0); });
  await settled(big); const [over, all, drawn, dots] = await big.evaluate(() => [overview, nodes.length, document.querySelectorAll('#folk .pers').length, [...document.querySelectorAll('#dots path')].reduce((s, x) => s + x.getAttribute('d').split('M').length - 1, 0)]);
  assert.equal(over, true); assert.equal(dots, all); assert.equal(drawn, 150); assert.ok(await big.locator('#labels text').count() > 15); assert.ok(await big.locator('#names text').count() > 30); assert.deepEqual(await clashes(big), []);
  assert.ok(await big.evaluate(() => nodes.every(n => Number.isFinite(n.x) && Number.isFinite(n.y))));
});
await step('there, anyone can be clicked, and is brought close enough to read', async () => {
  const [x, y, key] = await big.evaluate(() => { const top = new Set([...document.querySelectorAll('#folk .pers')].map(g => g.__data__)), t = d3.zoomTransform(svg.node()), b = svg.node().getBoundingClientRect(), at = n => [t.applyX(n.x) + b.x, t.applyY(n.y) + b.y], n = nodes.find(n => !top.has(n) && document.elementFromPoint(...at(n))?.matches('#map, .zone')); return [...at(n), n.key]; });
  await big.mouse.click(x, y); assert.equal(await big.evaluate(() => sel.id), key); assert.deepEqual(await big.evaluate(() => [overview, k > .5, document.querySelectorAll('#fan .node').length > 0]), [false, true, true]);
});
await step('opening a scene goes to its persons, and only what is on screen is drawn', async () => {
  await big.evaluate(() => { select(null); fit(0); openScene(hubs.find(h => h.scene === 's9')); }); await settled(big);
  const [over, drawn, mine] = await big.evaluate(() => [overview, document.querySelectorAll('#folk .pers').length, [...document.querySelectorAll('#folk .pers')].filter(g => g.__data__.home === 's9').length]); assert.equal(over, false); assert.ok(mine > 40, String(mine)); assert.ok(drawn < 1201); assert.deepEqual(await clashes(big), []);
});
assert.deepEqual(errors, []);
await browser.close();
console.log('\nAll map checks passed');
