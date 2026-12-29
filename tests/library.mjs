// Checks the filters on Scenes and Lists: the overviews, an open board, an open list, and what's added while they're on.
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
const page = await start(), run = (f, a) => page.evaluate(f, a), boards = page.locator('#boards'), lists = page.locator('#lists'), panel = page.locator('#panel'), toast = page.locator('#toast');
const film = () => page.click('#key [data-m=film]'), book = () => page.click('#key [data-m=book]'), count = () => page.textContent('#fCount'), clear = () => page.click('#fClear');
const cards = box => box.locator('.lcard').evaluateAll(l => l.map(c => c.querySelector('b').textContent + '|' + c.querySelector('small').textContent + '|' + (c.querySelector('.strip')?.children.length || 0)));
const on = () => boards.locator('.blk .open').evaluateAll(l => l.map(b => b.getAttribute('aria-label')).sort()), covers = () => lists.locator('.cov b').allTextContents();

await run(() => {
  put('scenes', 'big', {name: 'Big', color: 1, clips: [{id: 'c1', kind: 'note', text: 'A thought', createdAt: 1}, {id: 'c2', kind: 'link', url: 'https://example.com', createdAt: 2}]}); put('scenes', 'in', {name: 'Inner', color: 2, parent: 'big'}); put('scenes', 'sm', {name: 'Small', color: 3}); put('scenes', 'no', {name: 'Bare', color: 4});
  const add = (id, medium, scenes, x = {}) => put('entries', id, {title: id, creator: '', medium, status: 'done', scenes, files: [], createdAt: 1, ...x});
  add('F1', 'film', ['big'], {creator: 'Ann'}); add('F2', 'film', ['in'], {status: 'want'}); add('B1', 'book', ['big']); add('B2', 'book', ['sm'], {status: 'want', tags: ['slow']}); add('M1', 'music', ['sm']); add('Loose', 'film', []);
  put('people', 'ann', {name: 'Ann', scenes: ['big'], added: true}); put('people', 'bob', {name: 'Bob', scenes: ['big'], added: true});
  put('lists', 'l1', {name: 'Mixed', ranked: true, look: 'covers', items: ['B1', 'F1', 'M1', 'F2'].map(id => ({id, note: id === 'M1' ? 'loud' : ''})), createdAt: 2}); put('lists', 'l2', {name: 'Books', look: 'covers', items: [{id: 'B2', note: ''}], createdAt: 1}); refresh();
});
await page.click('#vLib'); await page.click('#vScenes');

await step('Scenes has the filters, but no view to choose', async () => {
  assert.equal(await page.isVisible('#fBtn'), true); assert.equal(await page.isVisible('#lens'), false); assert.equal(await page.isVisible('#fCount'), false);
  assert.deepEqual(await cards(boards), ['Bare|0 blocks|0', 'Big|7 blocks|2', 'Inner|1 block|1', 'Small|2 blocks|2']); assert.ok(await run(() => $('#key').getBoundingClientRect().bottom <= $('#boards').getBoundingClientRect().top + 1));
});
await step('the overview keeps scenes with something that matches, also inside inner ones', async () => {
  await film(); assert.deepEqual(await cards(boards), ['Big|7 blocks, 2 entries match|1', 'Inner|1 block, 1 entry matches|1']); assert.equal(await count(), '2 of 4 scenes');
  await page.fill('#search', 'inn'); assert.deepEqual((await cards(boards)).map(x => x.split('|')[0]), ['Inner']); assert.equal(await count(), '1 of 4 scenes'); await page.fill('#search', ''); await book(); assert.equal((await cards(boards)).length, 3); await clear(); assert.equal((await cards(boards)).length, 4);
  await page.click('#key [data-m=art]'); assert.match(await boards.textContent(), /No scenes match/); await clear();
});
await step('a board keeps what matches, with inner scenes and persons it belongs to, whatever the open view', async () => {
  await boards.getByText('Big').click(); assert.equal((await on()).length, 7); await film(); assert.deepEqual(await on(), ['Ann', 'F1', 'Inner']); assert.equal(await count(), '3 of 7 blocks'); assert.match(await boards.textContent(), /2 clippings are hidden while filters are on/);
  await film(); await run(() => setLens('want')); assert.equal((await on()).length, 7); await run(() => setLens('mine')); await page.click('#key [data-m=music]'); assert.match(await boards.textContent(), /Nothing on this board matches/); await clear(); assert.equal((await on()).length, 7);
});
await step('the panel counts what’s on the open page, and follows it', async () => {
  await page.click('#fBtn'); assert.match(await panel.textContent(), /Showing all 3 entries/); assert.equal(await panel.getByText('Save as a view').count(), 0); await panel.getByRole('group', {name: 'Status'}).getByText('Want to get to').click(); assert.match(await panel.textContent(), /Showing 1 of 3 entries/); assert.deepEqual(await on(), ['Inner']);
  await page.click('#vScenes'); assert.match(await panel.textContent(), /Showing 2 of 5 entries/); await page.click('#vLists'); assert.match(await panel.textContent(), /Showing 2 of 5 entries/); await lists.getByText('Mixed').click(); assert.match(await panel.textContent(), /Showing 1 of 4 entries/);
  await panel.getByText('Edit all of these').click(); assert.deepEqual(await run(() => [...bsel]), ['F2']); await run(() => { bsel.clear(); select(null); }); await page.click('#vList'); assert.equal(await page.isVisible('#lens'), true); await clear();
});
await step('nothing can be reordered while part of it is hidden', async () => {
  await run(() => openBoard('big')); const b = boards.locator('.blk').first(); assert.equal(await b.getAttribute('draggable'), 'true'); await film(); assert.deepEqual(await boards.locator('.blk').evaluateAll(l => l.map(x => x.draggable)), [false, false, false]); assert.equal(await boards.locator('.nudge').first().evaluate(n => getComputedStyle(n).display), 'none'); await clear(); assert.equal(await boards.locator('.blk').first().getAttribute('draggable'), 'true');
});
await step('it says so when something just added is hidden', async () => {
  await run(() => openBoard('big')); await film(); const t = boards.getByLabel('Write a note or paste a link'); await t.fill('Hidden thought'); await page.keyboard.press('Enter'); assert.match(await toast.textContent(), /your filters or search hide it/); await page.click('#toast >> text=Show everything'); assert.equal(await run(() => nFilters()), 0); assert.ok((await on()).includes('Hidden thought'));
  await film(); await boards.getByLabel('Add an entry').fill('M1'); await page.keyboard.press('Enter'); assert.match(await toast.textContent(), /hide it/); await run(() => toast('x')); await boards.getByLabel('Add an entry').fill('Loose'); await page.keyboard.press('Enter'); assert.ok((await on()).includes('Loose')); assert.equal((await toast.textContent()).includes('hide it'), false);
  await page.click('#addBtn'); await page.fill('#addIn', 'New book'); await page.locator('#addMedium').getByText('Book').click(); await page.click('#addGo'); assert.match(await toast.textContent(), /hide it/); await run(() => { select(null); clearFilters(); applyFilters(); });
});
await step('Lists can be filtered and searched by name', async () => {
  await page.click('#vLists'); await film(); assert.deepEqual(await cards(lists), ['Mixed|4 entries, 2 match, ranked|2']); assert.equal(await count(), '1 of 2 lists'); await page.click('#key [data-m=art]'); await film(); assert.match(await lists.textContent(), /No lists match/); await clear();
  await page.fill('#search', 'boo'); assert.deepEqual((await cards(lists)).map(x => x.split('|')[0]), ['Books']); await page.fill('#search', '');
});
await step('a filtered list keeps its numbers, and takes off the right one', async () => {
  await lists.getByText('Mixed').click(); await film(); assert.deepEqual(await covers(), ['2. F1', '4. F2']); assert.equal(await count(), '2 of 4 entries'); assert.equal(await lists.locator('.cov').first().getAttribute('draggable'), 'false');
  await lists.getByText('Rows and notes').click(); assert.deepEqual(await lists.locator('.rank').allTextContents(), ['2', '4']); assert.equal(await lists.getByLabel('Move F2 up').count(), 0); await lists.getByLabel('Note for F2').fill('kept'); await page.waitForFunction(() => S.lists.get('l1').items[3].note === 'kept');
  await lists.getByLabel('Take F2 off the list').click(); assert.deepEqual(await run(() => S.lists.get('l1').items.map(x => x.id)), ['B1', 'F1', 'M1']); await page.click('#toast >> text=Undo'); assert.equal(await run(() => S.lists.get('l1').items.length), 4); await clear(); assert.equal(await lists.getByLabel('Move F2 up').count(), 1);
  await page.fill('#search', 'loud'); assert.deepEqual(await lists.locator('.lrow .go').allTextContents(), ['M1']); await page.fill('#search', 'zzz'); assert.match(await lists.textContent(), /Nothing on this list matches/); await page.fill('#search', '');
  await film(); await lists.getByLabel('Find an entry to add').fill('B2'); await page.keyboard.press('Enter'); assert.match(await toast.textContent(), /hide it/); assert.equal(await run(() => S.lists.get('l1').items.length), 5); await clear();
});
await step('it fits a phone', async () => {
  const p = await start({viewport: {width: 375, height: 740}, isMobile: engine !== 'firefox', hasTouch: true}); await p.click('#demoBtn');
  for (const f of [() => { curBoard = null; setView('scenes'); }, () => openBoard('flu'), () => { curList = null; setView('lists'); }]) { await p.evaluate(f); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [$('#boards'), $('#lists')].every(e => e.scrollWidth <= e.clientWidth)), true); }
});
assert.deepEqual(errors, []);
await browser.close();
console.log('\nAll library filter checks passed');
