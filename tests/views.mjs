// Checks views: named sets of filters, each with its own map.
import {chosen, engine} from './browser.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const open = async (options = {}) => {
  const page = await (await browser.newContext({offline: true, acceptDownloads: true, reducedMotion: 'reduce', viewport: {width: 1280, height: 800}, ...options})).newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => ready);
  return page;
};
const seed = p => p.evaluate(() => {
  const add = (id, status, x) => put('entries', id, {title: id, creator: 'By ' + id, medium: 'film', status, scenes: [], files: [], createdAt: 1, ...x});
  put('scenes', 'noir', {name: 'Noir', kind: 'genre', color: 1, notes: ''}); put('scenes', 'later', {name: 'Later', kind: 'genre', color: 2, notes: ''}); put('scenes', 'bare', {name: 'Bare', kind: 'genre', color: 3, notes: ''});
  add('Seen', 'done', {scenes: ['noir'], rating: '5', year: '1950', log: [{date: '2020-05-01'}], finished: '2020-05-01'}); add('Book', 'progress', {medium: 'book'}); add('Record', 'done', {medium: 'music'});
  add('Wanted', 'want', {scenes: ['later']}); add('Bridge', 'want'); add('Other-noir', 'done', {scenes: ['noir']});
  for (const [a, b] of [['Seen', 'Bridge'], ['Bridge', 'Record']]) put('links', pair(a, b), {a, b, note: ''});
  refresh(); setView('map');
});
const page = await open();
const panel = page.locator('#panel');
const shown = (p = page) => p.evaluate(() => nodes.flatMap(n => n.own).sort());
const scenes = () => page.evaluate(() => hubs.map(h => h.scene).sort());
const choose = (name, p = page) => p.getByLabel('View', {exact: true}).selectOption({label: name});
const toast = () => page.textContent('#toast span');

await step('My map is the default and leaves out what is not started', async () => {
  await seed(page);
  assert.equal(await page.evaluate(() => lens), 'mine');
  assert.deepEqual(await shown(), ['Book', 'Other-noir', 'Record', 'Seen']);
  assert.deepEqual(await scenes(), ['noir']);
  assert.equal(await page.textContent('#wantBtn'), '2 not started');
  await page.click('#wantBtn');
  assert.deepEqual(await shown(), ['Bridge', 'Wanted']);
  assert.deepEqual(await scenes(), ['later']);
  await choose('Everything');
  assert.equal((await shown()).length, 6);
  assert.deepEqual(await scenes(), ['later', 'noir']);
});
await step('table, timeline and stats follow the view', async () => {
  await choose('Want to get to');
  await page.click('#vLib'); await page.click('#vList'); assert.equal(await page.locator('#list tbody tr').count(), 2);
  await page.click('#vStats'); assert.match(await page.textContent('#stats'), /Nothing in this view has a date here yet/);
  await choose('My map');
  assert.match(await page.textContent('#stats'), /finished 1 film/);
  await page.click('#vStats'); await page.click('#vTime'); assert.equal(await page.locator('#time g.node').count(), 1);
  await page.click('#vMap');
});
await step('adding something the view leaves out says so', async () => {
  await page.click('#addBtn'); await page.fill('#addIn', 'Newcomer'); await page.fill('#addWho input', 'Somebody'); await page.focus('#addIn'); await page.keyboard.press('Enter');
  assert.match(await toast(), /not in “My map”/);
  assert.equal((await shown()).includes('Newcomer'), false);
  await page.click('#toast >> text="Show it"');
  assert.equal(await page.evaluate(() => lens), 'want');
  assert.equal(await page.evaluate(() => nodes.some(n => n.name === 'Somebody')), true);
  await page.evaluate(() => { delEntry(sel.id); });
  await choose('My map');
});
await step('saving filters as a view, which then fills itself', async () => {
  await page.click('#fBtn');
  await page.getByLabel('Name a new view').fill('Films'); await panel.getByText('Save view').click();
  assert.match(await toast(), /Choose some filters first/);
  await page.click('#key [data-m=film]');
  await panel.getByText('Save view').click();
  assert.deepEqual(await shown(), ['Other-noir', 'Seen']);
  assert.equal(await page.evaluate(() => nFilters()), 0);
  await page.evaluate(() => { put('entries', 'Bridge', {...S.entries.get('Bridge'), status: 'done'}); refresh(); });
  assert.deepEqual(await shown(), ['Bridge', 'Other-noir', 'Seen']);
  await page.evaluate(() => { put('entries', 'Bridge', {...S.entries.get('Bridge'), status: 'want'}); refresh(); });
});
await step('a view made inside another keeps both sets of filters', async () => {
  await page.evaluate(() => { flt.scene.add('noir'); flt.rating.add('5'); applyFilters(); });
  await page.getByLabel('Name a new view').fill('Best noir'); await panel.getByText('Save view').click();
  assert.deepEqual(await shown(), ['Seen']);
  await page.evaluate(() => { flt.scene.add('later'); applyFilters(); });
  await page.getByLabel('Name a new view').fill('Clash'); await panel.getByText('Save view').click();
  assert.match(await toast(), /already filters by scene/);
  await page.evaluate(() => { clearFilters(); mediums.add('book'); applyFilters(); });
  await panel.getByText('Save view').click();
  assert.match(await toast(), /Nothing in “Best noir” matches/);
  assert.equal(await page.evaluate(() => S.views.size), 2);
  await page.evaluate(() => { clearFilters(); applyFilters(); });
});
await step('editing, renaming, deleting and undo', async () => {
  await panel.getByText('Edit its filters').click();
  assert.equal((await shown()).length, 6);
  assert.deepEqual(await page.evaluate(() => [[...flt.scene], [...flt.rating], [...mediums]]), [['noir'], ['5'], ['film']]);
  await panel.getByText('Cancel').click();
  assert.deepEqual(await shown(), ['Seen']);
  await panel.getByText('Edit its filters').click();
  await page.evaluate(() => { flt.rating.clear(); applyFilters(); });
  await panel.getByText('Save changes').click();
  assert.deepEqual(await shown(), ['Other-noir', 'Seen']);
  await panel.getByText('Edit its filters').click(); await choose('My map');
  assert.deepEqual(await page.evaluate(() => [nFilters(), viewEdit]), [0, null]);
  await choose('Best noir');
  await page.getByLabel('View name').fill('All noir');
  assert.equal(await page.locator('#lens option', {hasText: 'All noir'}).count(), 1);
  await panel.getByText('Delete view').click();
  assert.equal(await page.evaluate(() => lens), 'mine');
  assert.equal(await page.evaluate(() => S.entries.size), 6);
  await page.click('#toast >> text=Undo');
  assert.deepEqual(await shown(), ['Other-noir', 'Seen']);
  await page.click('#panel >> text="Close"');
});
await step('each view keeps its own layout, and the choice, after a reload', async () => {
  const at = () => page.evaluate(() => nodes.filter(n => n.id === 'p:by seen').map(n => [Math.round(n.x), Math.round(n.y)])[0]);
  const move = (x, y) => page.evaluate(([x, y]) => { sim.stop(); const n = nodes.find(n => n.id === 'p:by seen'); n.x = x; n.y = y; savePos(); }, [x, y]);
  await choose('Everything'); await move(900, 900);
  await choose('All noir'); await move(-300, 40);
  assert.deepEqual(await page.evaluate(() => [layouts.all['p:by seen'], layouts[lens]['p:by seen']]), [[900, 900], [-300, 40]]);
  await page.waitForFunction(i => new Promise(y => { const q = indexedDB.open('media-index'); q.onsuccess = () => { const g = q.result.transaction('docs').objectStore('docs').get('layouts/' + lens); g.onsuccess = () => { q.result.close(); y(JSON.stringify(g.result?.[i]) === JSON.stringify(layouts[lens][i])); }; }; }), 'p:by seen');
  await page.reload(); await page.waitForFunction(() => ready); await page.click('#vMap'); await page.waitForFunction(() => nodes.length);
  assert.equal(await page.evaluate(() => lensName()), 'All noir');
  const [x, y] = await at(); assert.ok(Math.hypot(x + 300, y - 40) < 60, `${x},${y}`);
  assert.deepEqual(await page.evaluate(() => layouts.all['p:by seen']), [900, 900]);
  await page.click('#vMap');
});
await step('paths and focus bring in what the view leaves out', async () => {
  await choose('My map');
  await page.evaluate(() => startRoute('Seen', 'Record'));
  assert.ok(await page.evaluate(() => nodes.some(n => n.name === 'By Bridge')));
  assert.equal(await page.locator('#edges .edge.on').count(), 2);
  await page.evaluate(() => endRoute());
  assert.equal(await page.evaluate(() => nodes.some(n => n.name === 'By Bridge')), false);
  await page.evaluate(() => setFocus('p:by seen'));
  assert.deepEqual(await shown(), ['Bridge', 'Seen']);
  assert.equal(await page.locator('#folk .dim').count(), 0);
  await page.evaluate(() => endFocus());
  assert.deepEqual(await shown(), ['Book', 'Other-noir', 'Record', 'Seen']);
});
await step('a list shows on Everything', async () => {
  await page.evaluate(() => openList(newList('Mix', ['Wanted', 'Seen'])));
  await page.click('text=Show on map');
  assert.equal(await page.evaluate(() => lens), 'all');
  assert.equal(await page.locator('#folk .pers:not(.dim)').count(), 2);
  await page.evaluate(() => { clearFilters(); applyFilters(); });
});
await step('a view whose scene is gone is empty, not everything', async () => {
  await page.evaluate(() => { const s = S.scenes.get('noir'); window.keep = s; drop('scenes', 'noir'); refresh(); });
  await choose('All noir');
  assert.deepEqual(await shown(), []);
  assert.match(await page.textContent('#empty'), /Nothing in this view yet/);
  await page.evaluate(() => { put('scenes', 'noir', window.keep); refresh(); });
  assert.equal(await page.locator('#empty').isVisible(), false);
});
await step('views and layouts survive a backup, and older backups still load', async () => {
  const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => fullBackup())]);
  const buffer = readFileSync(await file.path());
  const data = await page.evaluate(() => asData());
  const other = await open();
  const load = async body => { await other.evaluate(() => select('backup', 'all')); await other.setInputFiles('#panel input[type=file]', body); await other.click('text=Replace everything'); };
  await load({name: 'b.zip', mimeType: 'application/zip', buffer});
  await other.waitForFunction(() => S.views.size === 2);
  await other.evaluate(() => setView('map'));
  await choose('All noir', other);
  assert.deepEqual(await shown(other), ['Other-noir', 'Seen']);
  assert.deepEqual(await other.evaluate(() => layouts.all['p:by seen']), data.layout['p:by seen']);
  delete data.views; delete data.viewLayouts;
  await load({name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data))});
  await other.click('text=Delete what’s here and replace it?');
  await other.waitForFunction(() => S.views.size === 0 && lens === 'mine');
  assert.deepEqual(await shown(other), ['Book', 'Other-noir', 'Record', 'Seen']);
});
await step('the first entry of a new index is not lost', async () => {
  const fresh = await open();
  await fresh.click('#vMap');
  await fresh.click('#addBtn'); await fresh.fill('#addIn', 'First'); await fresh.keyboard.press('Enter');
  assert.match(await fresh.textContent('#empty'), /Nothing started yet/);
  await fresh.click('#panel >> text="Close"');
  await fresh.click('#allBtn');
  assert.match(await fresh.textContent('#empty'), /No persons to show yet/);
  await fresh.evaluate(() => { const [i, e] = [...S.entries][0]; put('entries', i, {...e, creator: 'Someone'}); refresh(); });
  assert.equal(await fresh.evaluate(() => nodes.length), 1); assert.equal(await fresh.locator('#empty').isVisible(), false);
});
await step('the example has a view, and leaving it brings yours back', async () => {
  await choose('My map');
  await page.evaluate(() => swap(true));
  assert.equal(await page.evaluate(() => lens), 'all');
  await choose('Noir and cyberpunk');
  assert.ok((await shown()).length < 18);
  await page.evaluate(() => swap(false));
  assert.equal(await page.evaluate(() => lens), 'mine');
  assert.equal((await shown()).length, 4);
});
await step('phone width', async () => {
  const phone = await open({viewport: {width: 375, height: 740}, isMobile: true, hasTouch: true});
  await seed(phone);
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await choose('New view…', phone);
  assert.equal(await phone.getByLabel('Name a new view').isVisible(), true);
  assert.equal(await phone.evaluate(() => document.querySelector('#lens').value), 'mine');
});
await step('4,500 entries', async () => {
  const ms = await page.evaluate(() => {
    const keep = S; const T = f => { const t = performance.now(); f(); return Math.round(performance.now() - t); };
    S = {...keep, scenes: new Map(d3.range(20).map(i => ['s' + i, {name: 's' + i, color: i % 8}])), links: new Map, views: new Map([['v', {name: 'v', mediums: [], filters: {scene: ['s1', 's2']}, q: ''}]]), entries: new Map(d3.range(4500).map(i => ['e' + i, {title: 'e' + i, creator: 'c' + i, medium: 'film', status: i % 3 ? 'want' : 'done', scenes: ['s' + i % 20], files: []}]))};
    demo = true; saved = keep; layouts = {all: {}}; lens = 'all'; loadPos();
    const out = {mine: T(() => setLens('mine')), custom: T(() => setLens('v')), again: T(refresh)};
    S = keep; saved = null; demo = false; return out;
  });
  console.log('    switching: My map ' + ms.mine + ' ms, a scene view ' + ms.custom + ' ms; refresh ' + ms.again + ' ms');
  assert.ok(ms.mine < 4000 && ms.custom < 1500 && ms.again < 400);
});
await step('medium filters are Art, Music, Film, Book and Other, and Other finds the rest', async () => {
  const p = await open();
  await p.evaluate(() => {
    for (const m of ['film', 'series', 'game', 'article', 'other', 'art']) put('entries', m, {title: m, medium: m, status: 'done', scenes: [], files: [], createdAt: 1});
    put('views', 'old', {name: 'Old', mediums: ['series'], filters: {}, q: ''}); refresh(); setView('list');
  });
  const shown = () => p.evaluate(() => [...document.querySelectorAll('#key [data-m]')].filter(b => b.getClientRects().length).map(b => b.textContent));
  const found = () => p.evaluate(() => [...S.entries].filter(([i, e]) => hit(i, e)).map(x => x[0]).sort());
  assert.deepEqual(await shown(), ['Art', 'Music', 'Film', 'Book', 'Other']);
  await p.click('#key [data-m=other]'); assert.deepEqual(await found(), ['article', 'game', 'other', 'series']);
  assert.equal(await p.evaluate(() => { setLens('old'); return combined().mediums.join(); }), 'series');
  await p.evaluate(() => { clearFilters(); setLens('old'); }); assert.deepEqual(await found(), ['series']);
  await p.evaluate(() => { setLens('all'); loadFilters(S.views.get('old')); applyFilters(); });
  assert.deepEqual(await shown(), ['Art', 'Music', 'Film', 'Book', 'Series', 'Other']); // an older view's filter can be seen and turned off
  await p.click('#key [data-m=series]'); assert.equal((await shown()).length, 5);
  await p.evaluate(() => select('entry', 'game')); assert.equal(await p.locator('#panel').getByLabel('Medium').inputValue(), 'game');
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All view checks passed.');
