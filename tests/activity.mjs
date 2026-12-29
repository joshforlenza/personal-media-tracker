// Checks Activity: what is noted, one line per action, undo, days, filters, clearing, backups and typing.
import {chosen, engine} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const start = async (options = {}) => {
  const p = await (await browser.newContext({offline: true, reducedMotion: 'reduce', viewport: {width: 1280, height: 860}, ...options})).newPage();
  p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); await p.goto(url); await p.waitForFunction(() => ready); return p;
};
const page = await start(), run = (f, a) => page.evaluate(f, a), act = page.locator('#act'), panel = page.locator('#panel'), toast = page.locator('#toast');
const lines = () => act.locator('.awhat').evaluateAll(l => l.map(x => x.textContent.trim())), undo = () => page.click('#toast >> text=Undo'), count = () => run(() => allLines().lines.length);
const settled = () => page.waitForFunction(() => !queue.size && !running.size && !timers.size), kind = t => act.getByRole('button', {name: t, exact: true}).click();
const latest = () => run(() => { const l = allLines().lines[0]; return lineRow(l, l.ids || [l.id]).querySelector('.awhat').textContent; });

await step('entries from before are listed by when they were added', async () => {
  await run(() => { restoring = true; const old = Date.now() - 40 * 864e5; for (const [i, t] of [['A', old], ['B', old + 1000], ['C', old - 5 * 864e5]]) put('entries', i, {title: i, creator: '', medium: i === 'C' ? 'book' : 'film', status: 'want', scenes: [], files: [], createdAt: t}); restoring = false; refresh(); });
  await page.click('#vStats'); await page.click('#vAct'); assert.deepEqual(await lines(), ['Added 2 entries', 'Added C']); assert.equal(await run(() => S.activity.size), 0); assert.equal(await page.isVisible('#lens'), false);
});
await step('each kind of change gets a line', async () => {
  const todo = [[() => setLove('A', {liked: true}), 'Liked A'], [() => setPlan('A', '2027-01-05'), /^Planned A for Jan 5, 2027/], [() => put('entries', 'A', {...S.entries.get('A'), status: 'progress'}), 'Started A'], [() => put('entries', 'A', {...S.entries.get('A'), rating: '4'}), 'Rated A ★★★★'], [() => connect('A', 'B'), 'Connected A to B'],
    [() => sceneNamed('Rain'), 'Made the scene Rain'], [() => put('entries', 'B', {...S.entries.get('B'), scenes: [[...S.scenes.keys()][0]]}), 'Put B in Rain'], [() => { newList('Best'); }, 'Made the list Best'], [() => { toList([...S.lists.keys()][0], ['C']); }, 'Put C on Best'], [() => { addPersons('Ann; Band'); }, 'Added 2 persons'], [() => setFavPerson('ann', 1), 'Made Ann a favorite'], [() => join('p:ann', 'p:band'), 'Made Ann a member of Band'], [() => { put('entries', 'D', {title: 'D', medium: 'film', status: 'want', scenes: [], files: [], createdAt: Date.now()}); }, 'Added D']];
  for (const [f, text] of todo) { await run(f); const got = await latest(); text instanceof RegExp ? assert.match(got, text) : assert.equal(got, text); }
  await run(() => refresh()); assert.equal((await lines()).length, todo.length + 2);
});
await step('changing something back the same day takes its line away, and changing it again keeps one', async () => {
  const n = await count(); await run(() => setLove('A', {liked: false})); assert.equal(await count(), n - 1); await run(() => put('entries', 'A', {...S.entries.get('A'), rating: '5'})); assert.equal(await count(), n - 1); assert.equal(await latest(), 'Rated A ★★★★★');
  await run(() => put('entries', 'A', {...S.entries.get('A'), notes: 'x', title: 'A', tags: ['t']})); assert.equal(await count(), n - 1);
});
await step('finishing with a rating is one line, and Undo takes it back', async () => {
  const n = await count(); await run(() => logTime({id: 'C', date: '2026-01-02', rate: '3', note: '', who: []})); assert.equal(await latest(), 'Finished C, dated Jan 2, 2026 ★★★'); assert.equal(await count(), n + 1); await undo(); assert.equal(await count(), n);
  await run(() => finishToday('C')); assert.equal(await latest(), 'Finished C'); await undo(); assert.equal(await count(), n);
});
await step('many at once is one line that opens', async () => {
  const n = await count(); await run(() => { ['A', 'B', 'C', 'D'].forEach(i => bsel.add(i)); select('bulk', 'all'); }); await panel.locator('label', {hasText: /^Like/}).locator('select').selectOption('1'); await panel.getByText('Apply changes').click(); assert.equal(await latest(), 'Liked 4 entries');
  const g = act.getByRole('button', {name: '4 entries'}); await g.click(); assert.deepEqual(await act.locator('.amany').first().locator('button').allTextContents(), ['A', 'B', 'C', 'D']); assert.equal(await g.getAttribute('aria-expanded'), 'true'); await g.click(); await run(() => setLove('B', {liked: false})); assert.equal(await latest(), 'Liked 3 entries');
  await run(() => { bsel.clear(); select(null); }); assert.equal(await count(), n + 1);
});
await step('deleting keeps the name, and Undo brings everything back as it was', async () => {
  const was = await run(() => allLines().lines.map(l => l.i).sort()); await run(() => delEntry('A')); assert.equal(await latest(), 'Deleted A'); assert.ok((await lines()).includes('Rated A ★★★★★')); assert.equal((await lines()).includes('Connected A to B'), false);
  await undo(); assert.deepEqual(await run(() => allLines().lines.map(l => l.i).sort()), was); await run(() => delPerson('ann')); assert.equal(await latest(), 'Deleted Ann'); await undo(); assert.deepEqual(await run(() => allLines().lines.map(l => l.i).sort()), was);
  await run(() => changePerson('ann', 'Anna')); await undo(); assert.deepEqual(await run(() => allLines().lines.map(l => l.i).sort()), was);
});
await step('dates typed in an entry are noted once', async () => {
  const n = await count(); await run(() => select('entry', 'D')); await panel.getByText('+ Date finished').click(); await panel.getByLabel('Date finished').pressSequentially('2026-02-03', {delay: 20}); await settled(); assert.equal(await latest(), 'Finished D, dated Feb 3, 2026'); assert.equal(await count(), n + 1);
  await panel.getByLabel('Date finished').fill('2026-02-04'); await settled(); assert.equal(await latest(), 'Finished D, dated Feb 4, 2026'); assert.equal(await count(), n + 1); await panel.getByLabel('Notes', {exact: true}).fill('Typing'); await settled(); assert.equal(await count(), n + 1); await run(() => select(null));
});
await step('it can be narrowed by kind, filters and search', async () => {
  await kind('Scenes and lists'); assert.deepEqual(await lines(), ['Put C on Best', 'Put B in Rain']); await page.click('#key [data-m=book]'); assert.deepEqual(await lines(), ['Put C on Best']); assert.match(await page.textContent('#fCount'), /^1 of \d+ lines$/); await kind('All'); assert.ok((await lines()).includes('Liked C')); assert.equal((await lines()).some(x => /Rain/.test(x)), false); await page.click('#fClear');
  await page.fill('#search', 'rain'); assert.deepEqual((await lines()).sort(), ['Added B', 'Connected A to B', 'Made the scene Rain', 'Put B in Rain']); await page.fill('#search', ''); await kind('Deleted'); assert.match(await act.textContent(), /Nothing of this kind yet/); await kind('All');
});
await step('Home shows the latest, and follows', async () => {
  await page.click('#vHome'); assert.equal(await page.locator('#home .hact .arow').count(), 5); await run(() => put('entries', 'B', {...S.entries.get('B'), rating: '2'})); assert.match(await page.locator('#home .hact .arow').first().textContent(), /TodayRated B/); await page.locator('#home').getByText('See all activity').click(); assert.equal(await run(() => view), 'act');
});
await step('it survives a reload, a backup and a restore, and merging adds nothing twice', async () => {
  await settled(); const was = await lines(); await page.reload(); await page.waitForFunction(() => ready && S.entries.size === 4); await run(() => setView('act')); assert.deepEqual(await lines(), was);
  const back = await run(() => JSON.stringify(asData())); await run(async d => { res = {d: JSON.parse(d)}; await restore(false); }, back); assert.deepEqual(await lines(), was);
  await run(async d => { put('entries', 'Z', {title: 'Z', scenes: [], files: []}); await 0; res = {d: JSON.parse(d)}; await restore(true); }, back); assert.deepEqual(await lines(), ['Restored 4 entries from a backup', ...was]);
  await run(async d => { d = JSON.parse(d); delete d.activity; res = {d}; await restore(true); }, back); assert.equal((await lines())[0], 'Restored 4 entries from a backup'); assert.equal((await lines()).length, 4); await run(async d => { res = {d: JSON.parse(d)}; await restore(true); }, back);
});
await step('an import of thousands is one line, with its own document once placed', async () => {
  await run(() => { const items = d3.range(3000).map(i => ({id: 't' + i, title: 'T' + i, medium: 'film', status: 'done'})); addTray(items); place(items); refresh(); }); assert.equal(await latest(), 'Added 3,000 entries'); assert.equal(await run(() => [...S.activity.keys()].filter(i => i.includes('.')).length), 1); await run(() => { select('import', 'new'); }); await panel.locator('textarea').fill('Films:\nOne thing\nAnother'); await panel.getByText('Read the list').click(); await panel.getByText('Add 2 entries to tray').click(); assert.equal(await latest(), 'Imported 2 entries to your tray'); await run(() => select(null));
});
await step('clearing the history empties it, and can be undone', async () => {
  const n = await count(); await act.getByText('Clear history').click(); assert.equal(await count(), 0); assert.match(await act.textContent(), /appears here/); await undo(); assert.equal(await count(), n); await act.getByText('Clear history').click(); await settled(); await page.reload(); await page.waitForFunction(() => ready && S.entries.size > 3000); assert.equal(await count(), 0); await run(() => setLove('C', {liked: false})); await run(() => setLove('C', {liked: true})); assert.equal(await count(), 1);
});
await step('the example has some, and it fits a phone', async () => {
  const p = await start({viewport: {width: 375, height: 740}, isMobile: engine !== 'firefox', hasTouch: true}); await p.click('#demoBtn'); await p.evaluate(() => setView('act')); assert.ok(await p.locator('#act .arow').count() >= 8); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && $('#act').scrollWidth <= $('#act').clientWidth), true); await p.evaluate(() => leaveDemo()); assert.equal(await p.evaluate(() => S.activity.size), 0);
});
assert.deepEqual(errors, []);
await browser.close();
console.log('\nAll activity checks passed');
