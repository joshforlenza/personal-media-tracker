// Checks connections between scenes: details, boards, nesting, the map, paths, activity, deleting, exports and backups.
import {chosen} from './browser.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const open = async () => {
  const page = await (await browser.newContext({offline: true, acceptDownloads: true, reducedMotion: 'reduce', viewport: {width: 1280, height: 800}})).newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url); await page.waitForFunction(() => ready);
  return page;
};
const page = await open(), panel = page.locator('#panel'), run = (f, x) => page.evaluate(f, x);
await run(() => {
  const scene = (id, name, color, parent = '') => put('scenes', id, {name, color, parent, notes: ''}), e = (id, creator, scenes) => put('entries', id, {title: id, creator, medium: 'film', status: 'done', scenes, files: [], createdAt: 1});
  scene('noir', 'Noir', 1); scene('nw', 'New Wave', 2); scene('left', 'Left Bank', 3, 'nw'); scene('far', 'Far away', 4); scene('kr', 'Krautrock', 5);
  e('Laura', 'Preminger', ['noir']); e('Gilda', 'Vidor', ['noir']); e('Breathless', 'Godard', ['nw']); e('Jules', 'Truffaut', ['nw']); e('Cleo', 'Varda', ['left']); e('Solo', 'Loner', ['far']); e('Neu', 'Dinger', ['kr']); e('Can', 'Czukay', ['kr']);
  refresh(); setView('scenes'); select('scene', 'noir');
});
const ties = () => run(() => sceneTies().map(x => [x.a, x.b].sort().join('-')).sort()), undo = () => page.click('#toast >> text=Undo');
const add = async name => { const i = panel.getByLabel('Connect a scene, or name a new one'); await i.fill(name); await i.press('Enter'); };

await step('scenes are connected from their details, with a note', async () => {
  await panel.getByLabel('Connect a scene, or name a new one').fill('new w'); await panel.locator('.opts button', {hasText: 'New Wave'}).first().click();
  await panel.getByLabel('How are they related?').fill('Its antiheroes'); assert.deepEqual(await ties(), ['noir-nw']);
  await add('Proto-noir'); assert.equal((await ties()).length, 2); assert.equal(await run(() => S.scenes.size), 6);
  await panel.getByLabel('Remove the connection to Proto-noir').click(); assert.deepEqual(await ties(), ['noir-nw']); await undo(); assert.equal((await ties()).length, 2);
  await panel.getByLabel('Remove the connection to Proto-noir').click(); assert.deepEqual(await ties(), ['noir-nw']);
  await run(() => select('scene', 'nw')); assert.equal(await panel.getByLabel('How are they related?').inputValue(), 'Its antiheroes');
});
await step('nothing is connected twice, to itself or to a scene around it', async () => {
  await run(() => { joinScenes('noir', 'nw'); joinScenes('noir', 'noir'); joinScenes('left', 'nw'); }); assert.deepEqual(await ties(), ['noir-nw']);
  await panel.getByLabel('Connect a scene, or name a new one').fill('e'); assert.doesNotMatch(await panel.locator('.conns .opts').textContent(), /Left Bank|Noir/);
  await run(() => { document.activeElement.blur(); put('scenes', 'noir', {...S.scenes.get('noir'), parent: 'nw'}); refresh(); }); assert.deepEqual(await ties(), []);
  await run(() => { put('scenes', 'noir', {...S.scenes.get('noir'), parent: ''}); refresh(); }); assert.deepEqual(await ties(), ['noir-nw']);
});
await step('the board shows them and leads there', async () => {
  await run(() => { select(null); openBoard('noir'); }); const box = page.locator('.bties'); assert.equal(await box.locator('li').textContent(), 'New WaveIts antiheroes');
  await box.getByText('New Wave').click(); assert.equal(await run(() => curBoard), 'nw'); assert.match(await box.textContent(), /Noir/);
  await run(() => openBoard('far')); assert.equal(await box.count(), 0);
});
await step('the map draws them between the zones, and one opens its note', async () => {
  await run(() => { select(null); setLens('all'); setView('map'); tidy(); }); assert.equal(await page.locator('#sties .stie').count(), 1);
  const at = await run(() => { const t = tieLines.values().next().value, inside = (s, [x, y]) => hubs.find(h => h.scene === s).rings.some(r => d3.polygonContains(r, [x, y])), ab = [t.x.a, t.x.b], m = d3.zoomTransform(svg.node()), b = svg.node().getBoundingClientRect();
    return {in: [inside(ab[0], t.p), inside(ab[1], t.q)], xy: [m.applyX((t.p[0] + t.q[0]) / 2) + b.x, m.applyY((t.p[1] + t.q[1]) / 2) + b.y]}; });
  assert.deepEqual(at.in, [true, true]); await page.mouse.click(...at.xy); assert.equal(await run(() => sel?.t), 'stie');
  await panel.getByLabel('How are they related?').fill('Borrowed antiheroes'); assert.equal(await run(() => sceneTies()[0].l.note), 'Borrowed antiheroes');
  assert.match(await page.locator('#sties .stie').getAttribute('class'), / on/);
  assert.equal(await run(() => /dim|faint/.test(look.scene(hubs.find(h => h.scene === 'nw')))), false); assert.equal(await run(() => /dim|faint/.test(look.scene(hubs.find(h => h.scene === 'kr')))), true);
  await run(() => select('scene', 'noir')); assert.equal(await run(() => /dim|faint/.test(look.scene(hubs.find(h => h.scene === 'left')))), false); await run(() => select(null));
});
await step('tidying puts connected scenes closer together', async () => {
  const gap = () => run(() => { const at = s => { const m = nodes.filter(n => n.up.includes(s)); return [d3.mean(m, n => n.x), d3.mean(m, n => n.y)]; }, d = (a, b) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]); return d('far', 'kr') / d3.mean([['far', 'noir'], ['far', 'nw'], ['kr', 'noir'], ['kr', 'nw']], x => d(...x)); });
  await run(() => tidy()); const was = await gap(); await run(() => { joinScenes('far', 'kr'); tidy(); }); const now = await gap(); console.log(`    ${was.toFixed(2)} to ${now.toFixed(2)}`); assert.ok(now < was, `${was} to ${now}`);
  await run(() => { drop('links', pair('far', 'kr')); refresh(); });
});
await step('a path crosses connected scenes only when nothing is closer', async () => {
  const path = (a, b) => run(([a, b]) => findPath(['p:' + a], ['p:' + b])?.map(s => s.over || s.scene || 'tie') ?? null, [a, b]);
  assert.deepEqual(await path('preminger', 'godard'), [['noir', 'nw']]); assert.deepEqual(await path('preminger', 'varda'), [['noir', 'nw']]); assert.equal(await path('preminger', 'loner'), null);
  assert.deepEqual(await path('preminger', 'vidor'), ['noir']);
  await run(() => { put('entries', 'Bridge', {title: 'Bridge', creator: 'Vidor', medium: 'film', status: 'done', scenes: ['nw'], files: [], createdAt: 1}); refresh(); });
  assert.deepEqual(await path('preminger', 'godard'), ['noir', 'nw']); await run(() => { drop('entries', 'Bridge'); joinScenes('nw', 'far'); });
  assert.deepEqual(await path('preminger', 'loner'), [['noir', 'nw', 'far']]); await run(() => { drop('links', pair('nw', 'far')); refresh(); });
  await run(() => startRoute('p:preminger', 'p:godard')); assert.match(await panel.textContent(), /1 looser step.*scenes you connected.*Noir to New Wave: Borrowed antiheroes/);
  assert.match(await page.locator('#sties .stie').getAttribute('class'), / on/); await panel.locator('button.step').click(); assert.equal(await run(() => sel.t), 'stie');
  await panel.getByText('Remove connection').click(); assert.equal(await run(() => route.steps), null); await undo(); assert.equal(await run(() => route.steps.length), 1); await run(() => endRoute());
});
await step('activity and exports name both scenes', async () => {
  await run(() => setView('act')); assert.match(await page.textContent('#act'), /Connected (Noir to New Wave|New Wave to Noir)/);
  assert.match(await run(() => asText()), /Noir\n    Connected to: New Wave \(Borrowed antiheroes\)/);
});
await step('deleting a scene takes its connections, and undo brings them back', async () => {
  await run(() => delScene('nw')); assert.equal(await run(() => S.links.size), 0); await undo(); assert.deepEqual(await ties(), ['noir-nw']);
});
await step('a reload and both ways of restoring keep them', async () => {
  await page.waitForFunction(() => !queue.size && !running.size && !timers.size); await page.reload(); await page.waitForFunction(() => ready); assert.deepEqual(await ties(), ['noir-nw']);
  const [file] = await Promise.all([page.waitForEvent('download'), run(() => fullBackup())]), buffer = readFileSync(await file.path()), other = await open();
  for (const how of ['Replace everything', 'Add what’s missing']) {
    if (how !== 'Replace everything') await other.evaluate(() => { drop('links', pair('noir', 'nw')); refresh(); });
    await other.evaluate(() => select('backup', 'all')); await other.setInputFiles('#panel input[type=file]', {name: 'b.zip', mimeType: 'application/zip', buffer}); await other.click('text=' + how);
    await other.waitForFunction(() => S.links.size === 1 && !$('#panel').inert); assert.equal(await other.evaluate(() => sceneTies()[0].l.note), 'Borrowed antiheroes');
  }
});
await step('300 scenes with 300 connections stay quick', async () => {
  const ms = await run(() => { hush(); for (let i = 0; i < 300; i++) S.scenes.set('x' + i, {name: 'Scene ' + i, color: i % 8, notes: ''}); for (let i = 0; i < 3000; i++) S.entries.set('y' + i, {title: 'E' + i, creator: 'Person ' + i, medium: 'film', status: 'done', scenes: ['x' + i % 300], files: []});
    for (let i = 0; i < 300; i++) S.links.set('l' + i, {a: 'x' + i, b: 'x' + (i * 7 + 1) % 300, note: ''}); linkMemo = peopleCache = null; const T = f => { const t = performance.now(); f(); return Math.round(performance.now() - t); };
    setView('map'); return {open: T(() => { wipe(); refresh(); }), change: T(() => refresh()), pan: T(() => paint()), path: T(() => findPath(['p:person 0'], ['p:person 150']))}; });
  console.log('    ' + Object.entries(ms).map(([k, v]) => `${k} ${v} ms`).join(', ')); assert.ok(ms.change < 600 && ms.pan < 200 && ms.path < 600);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All scene connection checks passed.');
