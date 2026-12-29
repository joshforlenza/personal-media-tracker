// Checks persons as things of their own: on the map, connected, in scenes, in paths and Focus, and through renaming, deleting and backup.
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
const saved = p => p.waitForFunction(() => !queue.size && !running.size && !timers.size && !lost.size);
const page = await start(), run = (f, a) => page.evaluate(f, a), panel = page.locator('#panel');
const undo = () => page.click('#toast >> text=Undo');
await run(() => {
  const e = (id, title, creator, scenes = [], status = 'done') => put('entries', id, {title, creator, medium: 'film', status, scenes, files: []});
  put('scenes', 'nw', {name: 'New Wave', color: 0}); put('scenes', 'noir', {name: 'Noir', color: 7});
  e('bre', 'Breathless', 'Jean-Luc Godard', ['nw']); e('alp', 'Alphaville', 'Jean-Luc Godard', ['noir']); e('cleo', 'Cleo', 'Agnes Varda', ['nw']); e('faces', 'Faces Places', 'Agnes Varda; JR', []);
  e('dou', 'Double Indemnity', 'Billy Wilder', ['noir']); e('late', 'Later', 'Chantal Akerman', [], 'want'); e('late2', 'Later Still', 'Chantal Akerman', [], 'want');
  refresh(); setView('map'); fit(0);
});
const folkNow = () => run(() => folk.map(d => d.name).sort());
const places = () => run(() => Object.fromEntries(everyPoint().map(n => [n.id, [Math.round(n.x), Math.round(n.y)]])));

await step('the map shows persons with two or more entries in the view', async () => {
  assert.deepEqual(await folkNow(), ['Agnes Varda', 'Jean-Luc Godard']);
  assert.equal(await page.locator('#folk .pers').count(), 2);
  assert.deepEqual(await run(() => nodes.map(n => n.id).sort()), ['alp', 'bre', 'cleo', 'dou', 'faces']);
});
await step('opening an entry brings out who made it, and closing it lets them go', async () => {
  const was = await places(); await run(() => select('entry', 'dou'));
  assert.equal(await page.locator('#folk .pers[aria-label="Billy Wilder, person"]').count(), 1);
  await run(() => select(null)); assert.equal(await page.locator('#folk .pers').count(), 2); assert.deepEqual(await places(), was);
});
await step('the menu shows every person or none, and is remembered', async () => {
  await page.selectOption('#folkSel', 'all'); assert.deepEqual(await folkNow(), ['Agnes Varda', 'Billy Wilder', 'JR', 'Jean-Luc Godard']);
  await page.selectOption('#folkSel', 'none'); assert.deepEqual(await folkNow(), []);
  await saved(page); await page.reload(); await page.waitForFunction(() => ready); await page.click('#vMap'); assert.equal(await page.inputValue('#folkSel'), 'none');
  await page.selectOption('#folkSel', 'some'); assert.equal((await folkNow()).length, 2);
});
await step('a person can be added without any entries', async () => {
  await page.click('#addBtn'); await page.click('#addMedium >> text="Person"');
  assert.equal(await page.locator('#addStatus').isVisible(), false);
  await page.fill('#addIn', 'Humphrey Bogart'); await page.keyboard.press('Enter');
  assert.equal(await panel.getByLabel('Name', {exact: true}).inputValue(), 'Humphrey Bogart');
  assert.ok((await folkNow()).includes('Humphrey Bogart')); assert.equal(await run(() => S.entries.size), 7);
  await page.click('#addBtn'); await page.click('#addMedium >> text="Person"'); await page.fill('#addIn', 'humphrey  bogart'); await page.keyboard.press('Enter');
  assert.equal(await run(() => S.people.size), 1); assert.match(await page.locator('#toast').textContent(), /already here/);
});
await step('connecting a person to an entry and to another person, with notes', async () => {
  const add = panel.getByLabel('Find an entry to connect');
  await add.fill('Breath'); await add.press('Enter'); await panel.getByLabel('How are they related?').fill('His poster is in it');
  await add.fill('Wilder'); await add.press('Enter');
  assert.deepEqual(await run(() => endLinks('p:humphrey bogart').map(x => [x.o, x.l.note]).sort()), [['bre', 'His poster is in it'], ['p:billy wilder', '']]);
  assert.ok((await folkNow()).includes('Billy Wilder')); assert.equal(await run(() => edges.length), 2);
  await run(() => connect('p:humphrey bogart', 'bre')); assert.equal(await run(() => S.links.size), 2);
  await run(() => select('entry', 'bre')); assert.match(await panel.locator('.conns').textContent(), /Humphrey BogartPerson/);
  await panel.locator('.conns .go').click(); assert.deepEqual(await run(() => sel), {t: 'person', id: 'humphrey bogart'});
});
await step('choosing a person on the map, and making a new one while connecting', async () => {
  await run(() => select('entry', 'cleo')); await panel.getByText('Choose on the map').first().click(); await run(() => pick('p:jean-luc godard'));
  assert.deepEqual(await run(() => endLinks('cleo').map(x => x.o)), ['p:jean-luc godard']);
  await panel.getByLabel('Find an entry to connect').fill('Corinne Marchand'); await panel.getByText('Create person “Corinne Marchand”').click();
  assert.deepEqual(await run(() => endLinks('cleo').map(x => x.o).sort()), ['p:corinne marchand', 'p:jean-luc godard']);
  await panel.getByLabel('Remove connection').last().click(); assert.equal(await run(() => endLinks('cleo').length), 1); await undo(); assert.equal(await run(() => endLinks('cleo').length), 2);
});
await step('a person can be in scenes, and shows on the board and in the scene', async () => {
  await run(() => select('person', 'humphrey bogart')); const box = panel.getByLabel('Add to a scene, or name a new one'); await box.fill('Noir'); await box.press('Enter');
  assert.deepEqual(await run(() => allPeople().get('humphrey bogart').scenes), ['noir']);
  await run(() => select('scene', 'noir')); assert.match(await panel.textContent(), /Persons in this sceneHumphrey Bogart/);
  await run(() => openBoard('noir')); await page.locator('#boards .blk .open[aria-label="Humphrey Bogart"]').click(); assert.equal(await run(() => sel.t), 'person');
  await run(() => { select(null); delScene('noir'); }); assert.deepEqual(await run(() => allPeople().get('humphrey bogart').scenes), []);
  await undo(); assert.deepEqual(await run(() => allPeople().get('humphrey bogart').scenes), ['noir']); await run(() => setView('map'));
});
await step('paths go through persons, and start and end at them', async () => {
  await run(() => startRoute('bre', 'alp')); assert.deepEqual(await panel.locator('.chain .go').allTextContents(), ['Breathless', 'Jean-Luc Godard', 'Alphaville']);
  assert.deepEqual(await panel.locator('.chain .step').allTextContents(), ['By', 'Also by them']); assert.equal(await page.locator('#credits .on').count(), 2);
  await run(() => startRoute('p:jr', 'cleo')); assert.deepEqual(await panel.locator('.chain .go').allTextContents(), ['JR', 'Faces Places', 'Agnes Varda', 'Cleo']);
  await run(() => { endRoute(); select('person', 'humphrey bogart'); }); await panel.getByText('+ Path from here').click(); await panel.getByLabel('Find a path to…').fill('Double'); await panel.getByLabel('Find a path to…').press('Enter');
  assert.deepEqual(await panel.locator('.chain .go').allTextContents(), ['Humphrey Bogart', 'Billy Wilder', 'Double Indemnity']);
  await run(() => endRoute());
});
await step('a shared scene links a person too, as a looser step', async () => {
  assert.deepEqual(await run(() => { const keep = [...S.links]; S.links.clear(); linkMemo = null; const p = findPath('p:humphrey bogart', 'alp'); keep.forEach(([i, l]) => S.links.set(i, l)); relink(); return p; }), [{from: 'p:humphrey bogart', to: 'alp', scene: 'noir'}]);
});
await step('Focus works around a person', async () => {
  await run(() => { select(null); setFocus('p:agnes varda'); }); assert.deepEqual(await run(() => nodes.map(n => n.id).sort()), ['cleo', 'faces']);
  await run(() => setFocus('p:agnes varda', 2)); assert.ok(await run(() => folk.some(d => d.key === 'jr'))); assert.match(await page.locator('#focus').textContent(), /Around Agnes Varda/);
  await run(() => endFocus());
});
await step('filters and search fade persons along with their entries', async () => {
  const faded = () => run(() => [...document.querySelectorAll('#folk .pers.dim')].map(g => g.__data__.name).sort());
  await run(() => { q = 'agnes'; applyFilters(); }); assert.ok(!(await faded()).includes('Agnes Varda')); assert.ok((await faded()).includes('Jean-Luc Godard'));
  await run(() => { q = ''; applyFilters(); }); assert.deepEqual(await faded(), []);
});
await step('renaming keeps connections, scenes and the place on the map', async () => {
  const was = await places(); await run(() => select('person', 'humphrey bogart')); await panel.getByLabel('Name', {exact: true}).fill('H. Bogart'); await panel.getByLabel('Name', {exact: true}).press('Enter');
  assert.deepEqual(await run(() => [sel.id, endLinks('p:h. bogart').length, allPeople().get('h. bogart').scenes]), ['h. bogart', 2, ['noir']]);
  const near = (a, b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 30, a + ' ' + b); // it settles a little
  near((await places())['p:h. bogart'], was['p:humphrey bogart']);
  await undo(); assert.equal(await run(() => endLinks('p:humphrey bogart').length), 2); near((await places())['p:humphrey bogart'], was['p:humphrey bogart']);
});
await step('merging moves connections over, and undo gives them back', async () => {
  const was = await run(() => JSON.stringify([[...S.links].sort(), [...S.people].sort()]));
  await run(() => { select(null); changePerson('humphrey bogart', 'Billy Wilder'); });
  assert.deepEqual(await run(() => [endLinks('p:billy wilder').map(x => x.o), allPeople().has('humphrey bogart'), allPeople().get('billy wilder').scenes]), [['bre'], false, ['noir']]);
  await undo(); assert.equal(await run(() => JSON.stringify([[...S.links].sort(), [...S.people].sort()])), was);
});
await step('deleting a person leaves their entries, and undo brings everything back', async () => {
  const was = await run(() => JSON.stringify([[...S.links].sort(), [...S.people].sort(), [...S.entries].sort()]));
  await run(() => select('person', 'jean-luc godard')); await panel.getByText('Delete person').click();
  assert.deepEqual(await run(() => [S.entries.size, S.entries.get('bre').creator, allPeople().has('jean-luc godard'), endLinks('cleo').length]), [7, '', false, 1]);
  await undo(); assert.equal(await run(() => JSON.stringify([[...S.links].sort(), [...S.people].sort(), [...S.entries].sort()])), was);
});
await step('clearing the notes of someone connected does not remove them', async () => {
  await run(() => select('person', 'humphrey bogart')); const n = panel.getByLabel('Notes about them'); await n.fill('Rick'); await n.fill(''); await page.keyboard.press('Tab');
  assert.equal(await run(() => endLinks('p:humphrey bogart').length), 2);
});
const load = async (p, data, how) => { await p.evaluate(() => select('backup', 'all')); await p.evaluate(d => { res = {d: JSON.parse(d), zip: null, name: 'x'}; renderPanel(); }, data); await p.click(`#panel >> text="${how}"`); await p.waitForFunction(() => !res); await saved(p); };
await step('a backup carries persons, their scenes and connections, and they survive a reload', async () => {
  await run(() => flush()); const data = await run(() => JSON.stringify(asData())), other = await start();
  const look = p => p.evaluate(() => [ends().map(x => [x.a, x.b].sort().join('+') + x.l.note).sort(), [...allPeople()].map(([k, x]) => [k, x.scenes, x.own]).sort()]);
  await load(other, data, 'Replace everything'); assert.deepEqual(await look(other), await look(page));
  await other.reload(); await other.waitForFunction(() => ready && S.people.size && S.links.size); assert.deepEqual(await look(other), await look(page));
  assert.match(await run(() => asText()), /Humphrey Bogart\n {2}Scenes: Noir\n {2}Connected to: Breathless \(His poster is in it\)/);
});
await step('adding a backup joins connections to someone already here under the same name', async () => {
  const data = await run(() => JSON.stringify(asData())), other = await start();
  await other.evaluate(() => { put('people', 'mine', {name: 'Humphrey Bogart', notes: 'My own note', added: true}); refresh(); });
  await other.evaluate(() => select('backup', 'all')); await other.evaluate(d => { res = {d: JSON.parse(d), zip: null, name: 'x'}; renderPanel(); return restore(false); }, data);
  assert.deepEqual(await other.evaluate(() => [[...S.people.values()].filter(p => p.name === 'Humphrey Bogart').map(p => p.notes), endLinks('p:humphrey bogart').length]), [['My own note'], 2]);
});
await step('the Persons page adds someone, and shows what they are connected to', async () => {
  await run(() => openPerson(null)); await page.fill('#people input[aria-label="Name someone new"]', 'Anna Karina'); await page.keyboard.press('Enter');
  assert.equal(await run(() => curPerson), 'anna karina'); const c = page.locator('#people').getByLabel('Find an entry to connect'); await c.fill('Alpha'); await c.press('Enter');
  assert.match(await page.locator('#people .conns').textContent(), /Alphaville/); await page.locator('#people').getByText('Show on map').click();
  assert.deepEqual(await run(() => [view, sel.id]), ['map', 'anna karina']);
});
await step('an index with only a person in it works', async () => {
  const p = await start(); await p.evaluate(() => { addPersons('Solo'); refresh(); setView('map'); fit(0); }); assert.equal(await p.locator('#folk .pers').count(), 1); assert.equal(await p.locator('#empty').isVisible(), false);
  await p.evaluate(() => delPerson('solo')); assert.equal(await p.locator('#empty').isVisible(), true);
});
assert.deepEqual(errors, []);
await browser.close();
console.log('\nAll person checks passed');
