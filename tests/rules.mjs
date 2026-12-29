// Checks that status, dates and plans agree with each other, the tray's Add everything, and sorting the table.
import {chosen} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const context = await browser.newContext({offline: true, reducedMotion: 'reduce', viewport: {width: 1440, height: 860}});
const page = await context.newPage();
page.setDefaultTimeout(8000);
page.on('pageerror', e => errors.push(e.message));
await page.goto(url);
await page.waitForFunction(() => ready);
const panel = page.locator('#panel'), run = (f, a) => page.evaluate(f, a);
/* starts again with only these entries, and opens the first */
const only = list => run(list => { select(null); setView('home'); setLens('mine'); for (const i of [...S.entries.keys()]) drop('entries', i); justFin = null; for (const [id, x] of list) put('entries', id, {title: id, medium: 'film', status: 'want', scenes: [], files: [], createdAt: 1, ...x}); refresh(); if (list.length) select('entry', list[0][0]); }, list);
const get = (id, ...k) => run(([id, k]) => { flush(); return k.map(k => S.entries.get(id)[k] || ''); }, [id, k]);
const diary = () => run(() => { setView('diary'); return [...document.querySelectorAll('#diary .go')].map(x => x.textContent); });
const pressed = () => panel.locator('.three [aria-pressed=true]').textContent();
const past = {status: 'done', finished: '2024-05-01', log: [{date: '2024-05-01', rating: '4'}]};

await step('a first finished date finishes the entry', async () => {
  await only([['A', {planned: '2090'}]]);
  await panel.getByRole('button', {name: '+ Date finished'}).click();
  const date = panel.getByLabel('Date finished');
  await date.fill('2025-03-01'); assert.equal(await pressed(), 'Finished'); assert.equal(await panel.locator('[data-bit=plan]').isVisible(), false);
  await date.fill(''); assert.equal(await pressed(), 'Want to get to'); assert.deepEqual(await get('A', 'status', 'planned'), ['want', '2090']);
  await date.fill('2025-03-01'); assert.deepEqual(await get('A', 'status', 'planned', 'finished'), ['done', '', '2025-03-01']);
  assert.equal(await run(() => isNext(S.entries.get('A'))), false); assert.deepEqual(await diary(), ['A']);
});
await step('so does one added to many, unless a status is chosen too', async () => {
  const bulk = async status => { await run(() => { bsel.clear(); bsel.add('A').add('B'); select('bulk', 'all'); }); await panel.getByLabel('Add to diary, finished on').fill('2025'); if (status) await panel.getByLabel('Status').selectOption(status); await panel.getByRole('button', {name: 'Apply changes'}).click(); };
  await only([['A', {planned: '2090'}], ['B', {...past, status: 'progress'}]]); await bulk();
  assert.deepEqual(await get('A', 'status', 'planned'), ['done', '']); assert.deepEqual(await get('B', 'status'), ['progress']); // on its way to another time
  await page.click('#toast >> text=Undo'); assert.deepEqual(await get('A', 'status', 'planned', 'finished'), ['want', '2090', '']);
  await bulk('progress'); assert.deepEqual(await get('A', 'status', 'finished'), ['progress', '2025']);
  await run(() => { bsel.clear(); select(null); });
});
await step('wanting something again keeps its diary', async () => {
  await only([['Seen', past], ['New', {}]]);
  await panel.getByRole('button', {name: 'Want to get to'}).click();
  assert.deepEqual(await diary(), ['Seen']);
  assert.deepEqual(await run(() => [isNext(S.entries.get('Seen')), leftOut(['Seen', 'New'])]), [true, ['New']]);
  await run(() => setLens('want')); await run(() => setView('list')); assert.equal(await page.locator('#list tbody tr').count(), 2);
});
await step('starting something clears its plan', async () => {
  await only([['A', {planned: '2090'}]]);
  await panel.getByRole('button', {name: 'In progress'}).click(); assert.deepEqual(await get('A', 'status', 'planned'), ['progress', '']);
  await run(() => { put('entries', 'A', {...S.entries.get('A'), planned: '2090'}); refresh(); renderPanel(); }); // a plan made after that stays
  await panel.getByRole('button', {name: 'In progress'}).click(); assert.deepEqual(await get('A', 'planned'), ['2090']);
});
await step('Finished today counts once a day, and can be logged again on purpose', async () => {
  await only([['A', {status: 'progress'}]]);
  const button = panel.getByRole('button', {name: 'Finished today'}), times = () => run(() => logOf(S.entries.get('A')).length);
  await button.dblclick(); assert.equal(await times(), 1); assert.match(await page.textContent('#toast'), /Finished “A”/); // still offers Undo
  await run(() => { justFin = null; }); await button.click(); assert.equal(await times(), 1); assert.match(await page.textContent('#toast'), /already in your diary/);
  await page.click('#toast >> text=Log it again'); await page.locator('#logBox .solid').click(); assert.equal(await times(), 2);
  await only([['A', {status: 'progress'}]]); await button.click(); await page.click('#toast >> text=Undo'); assert.deepEqual(await get('A', 'status', 'finished'), ['progress', '']);
  await button.click(); assert.equal(await times(), 1);
});
await step('a date still to come is not a finished date', async () => {
  await only([['A', past]]); const next = String(new Date().getFullYear() + 2);
  const date = panel.getByLabel('Date finished');
  await date.fill(next); assert.match(await panel.locator('.dia .bad').textContent(), /still to come/); assert.deepEqual(await get('A', 'finished'), ['']);
  assert.deepEqual(await diary(), []); assert.match(await page.textContent('#diary'), /1 finished entry without a date/);
  await run(() => { bsel.add('A'); select('bulk', 'all'); }); await panel.getByLabel('Add to diary, finished on').fill(next); await panel.getByRole('button', {name: 'Apply changes'}).click();
  assert.match(await page.textContent('#toast'), /still to come/); await run(() => { bsel.clear(); select(null); });
  await only([['A', past]]); await panel.getByLabel('Date finished').fill(String(new Date().getFullYear())); assert.equal(await panel.locator('.dia .bad').textContent(), ''); // this year is fine
});
await step('Persons has no filters, and leaves the panel for them', async () => {
  await only([['A', {creator: 'Ann', status: 'done'}]]);
  await run(() => { setView('list'); select('filter', 'all'); }); assert.equal(await page.locator('#key').isVisible(), true);
  await page.click('#vPeople'); assert.equal(await page.locator('#key').isVisible(), false); assert.equal(await panel.isVisible(), false);
  await page.click('#vList'); assert.equal(await page.locator('#key').isVisible(), true);
});
await step('everything in the tray can be added at once', async () => {
  await only([]);
  await run(() => { addTray([['Alien', 'done', 'film'], ['Aliens', 'want', 'film'], ['Low', 'done', 'music']].map(([title, status, medium], i) => ({id: 't' + i, title, status, medium, source: 'Letterboxd', ...(i ? {} : {log: [{date: '2024-01-01'}], finished: '2024-01-01'})}))); refresh(); setView('list'); select('tray', 'all'); });
  await panel.getByLabel('Search the tray').fill('alien'); await panel.getByRole('button', {name: 'Add these 2'}).click();
  assert.match(await page.textContent('#toast'), /Added 2 entries\. One isn’t in “My map”/); assert.deepEqual(await run(() => trayItems().map(x => x.title)), ['Low']);
  await page.click('#toast >> text=Undo'); assert.deepEqual(await run(() => [S.entries.size, trayItems().length]), [0, 3]);
  await panel.getByRole('button', {name: 'Add everything'}).click(); assert.deepEqual(await run(() => [S.entries.size, trayItems().length]), [3, 0]);
  assert.deepEqual(await diary(), ['Alien']);
});
const titles = () => page.locator('#list tbody td:nth-child(2) button').allTextContents(), head = n => page.locator('#list th').getByRole('button', {name: n, exact: true});
await step('the table says how many are not started', async () => {
  await run(() => setView('list')); assert.equal(await page.textContent('#wantBtn'), '1 not started');
  await page.click('#wantBtn'); assert.deepEqual(await titles(), ['Aliens']);
});
await step('the table sorts by any column, with blanks last', async () => {
  await only([['b', {status: 'done', rating: '3.5', year: '1999', creator: 'Zed', finished: '2024-02'}], ['a', {status: 'progress', rating: '5', year: '2001'}], ['c', {status: 'done', creator: 'Ann', finished: '2023'}]]);
  await run(() => { select(null); setView('list'); });
  assert.deepEqual(await titles(), ['a', 'b', 'c']); assert.equal(await page.locator('#list .drate').first().getAttribute('aria-label'), '5 of 5');
  await head('Rating').click(); assert.deepEqual(await titles(), ['a', 'b', 'c']); assert.equal(await page.locator('th[aria-sort]').getAttribute('aria-sort'), 'descending');
  await head('Rating').click(); assert.deepEqual(await titles(), ['b', 'a', 'c']);
  await head('Year').click(); assert.deepEqual(await titles(), ['a', 'b', 'c']);
  await head('By').click(); assert.deepEqual(await titles(), ['c', 'b', 'a']);
  await head('Status').click(); assert.deepEqual(await titles(), ['a', 'b', 'c']);
  await head('Finished').focus(); await page.keyboard.press('Enter'); assert.deepEqual(await titles(), ['b', 'c', 'a']);
  assert.equal(await run(() => document.activeElement.textContent), 'Finished'); // focus stays on the heading
  await run(() => Promise.all([...timers.values()].map(v => v.run()))); await page.waitForFunction(() => !queue.size && !running.size);
  await page.reload(); await page.waitForFunction(() => ready && S.entries.size === 3); await run(() => setView('list')); assert.deepEqual(await titles(), ['b', 'c', 'a']);
});
await step('a long table sorts quickly and starts from the top', async () => {
  const ms = await run(() => { for (let i = 0; i < 12000; i++) S.entries.set('n' + i, {title: 'Film ' + i, medium: 'film', status: 'done', rating: String(i % 5 + 1), year: 1950 + i % 70, scenes: [], files: []}); refresh(); $('#list').scrollTop = 90000; const t = performance.now(); sortBy('year'); return performance.now() - t; });
  assert.ok(ms < 700, ms + ' ms');
  assert.deepEqual(await run(() => [$('#list').scrollTop, document.querySelector('#list tr[aria-rowindex="2"]').cells[3].textContent]), [0, '2019']);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All rules checks passed.');
