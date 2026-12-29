// Checks likes and favorites: on entries and persons, as a filter and in views, on Home, in bulk, in backups, and from Letterboxd.
import {chosen, engine} from './browser.mjs';
import JSZip from 'jszip';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const start = async (options = {}) => {
  const p = await (await browser.newContext({offline: true, reducedMotion: 'reduce', viewport: {width: 1280, height: 860}, ...options})).newPage();
  p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); await p.goto(url); await p.waitForFunction(() => ready); return p;
};
const page = await start(), run = (f, a) => page.evaluate(f, a), panel = page.locator('#panel'), home = page.locator('#home'), toast = page.locator('#toast');
const titles = () => page.locator('#list tbody tr td:nth-child(2) button').allTextContents(), row = () => home.locator('.favs .cov b').allTextContents();
const settled = () => page.waitForFunction(() => !queue.size && !running.size && !timers.size);
const pick = async t => { await panel.getByRole('group', {name: 'Likes and favorites'}).getByRole('button', {name: t}).click(); };

await run(() => {
  const add = (id, creator, x = {}) => put('entries', id, {title: id, creator, medium: 'film', status: 'done', scenes: [], files: [], createdAt: 1, ...x});
  add('A', 'Ann'); add('B', 'Bob', {rating: '3', log: [{date: '2026-01-02'}], finished: '2026-01-02'}); add('C', 'Bob'); add('D', '', {status: 'want'}); put('lists', 'l1', {name: 'Mine', look: 'covers', items: [{id: 'B', note: ''}], createdAt: 1}); refresh();
});

await step('an entry can be liked and made a favorite, apart from its rating', async () => {
  await run(() => { setView('list'); select('filter', 'all'); }); assert.equal(await panel.getByRole('group', {name: 'Likes and favorites'}).count(), 0);
  await run(() => select('entry', 'B')); const like = panel.getByRole('button', {name: 'Like', exact: true}), fav = panel.getByRole('button', {name: 'Favorite', exact: true});
  assert.equal(await like.getAttribute('aria-pressed'), 'false'); await like.click(); await fav.click(); assert.deepEqual([await like.getAttribute('aria-pressed'), await fav.getAttribute('aria-pressed')], ['true', 'true']);
  assert.deepEqual(await run(() => { const e = S.entries.get('B'); return [e.liked, e.fav, e.rating]; }), [true, 1, '3']);
  await like.click(); assert.equal(await run(() => 'liked' in S.entries.get('B')), false); await like.click();
});
await step('the signs show in the table, the diary and lists', async () => {
  const has = async box => { assert.equal(await page.locator(box).getByRole('img', {name: 'Liked'}).count(), 1); assert.equal(await page.locator(box).getByRole('img', {name: 'Favorite'}).count(), 1); };
  await run(() => select(null)); await has('#list'); await page.click('#vDiary'); await has('#diary'); await run(() => openList('l1')); await has('#lists'); await lists(); await has('#lists');
});
async function lists() { await page.locator('#lists').getByText('Rows and notes').click(); }
await step('a person can be a favorite, and brings in all of their entries', async () => {
  await run(() => { put('entries', 'A', {...S.entries.get('A'), liked: true}); refresh(); openPerson('bob'); }); await page.locator('#people').getByRole('button', {name: 'Favorite', exact: true}).click(); assert.equal(await run(() => favPerson('bob')), true);
  await page.click('#vList'); await page.click('#fBtn'); await pick(/^Favorite/); assert.deepEqual(await titles(), ['B', 'C']); await pick(/^Favorite/); await pick(/^Liked/); assert.deepEqual(await titles(), ['A', 'B']); await pick(/^Liked/); await run(() => setLens('all')); await pick(/^Neither/); assert.deepEqual(await titles(), ['D']); await page.click('#fClear');
});
await step('a saved view keeps the filter and makes its own map', async () => {
  await run(() => { flt.love.add('fav'); saveView('Best'); setView('map'); }); assert.deepEqual(await run(() => nodes.map(n => n.id)), ['p:bob']); assert.deepEqual(await run(() => S.views.get(lens).filters), {love: ['fav']}); await run(() => setLens('mine'));
});
await step('a favorite person stays when nothing else keeps them', async () => {
  await run(() => { select(null); setFavPerson('ann', nextFav()); const e = S.entries.get('A'); drop('entries', 'A'); refresh(); window.kept = allPeople().has('ann'); put('entries', 'A', e); refresh(); }); assert.equal(await run(() => window.kept), true);
});
await step('Home shows favorites, and they can be put in order', async () => {
  await page.click('#vHome'); assert.deepEqual(await row(), ['B', 'Bob', 'Ann']);
  const b = home.getByLabel('Move Ann earlier'); await b.focus(); await page.keyboard.press('Enter'); assert.deepEqual(await row(), ['B', 'Ann', 'Bob']); assert.equal(await run(() => document.activeElement.getAttribute('aria-label')), 'Move Ann earlier'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); assert.deepEqual(await row(), ['Ann', 'B', 'Bob']);
  await home.locator('.fcard').nth(2).dragTo(home.locator('.fcard').nth(0)); assert.deepEqual(await row(), ['Bob', 'Ann', 'B']); await home.locator('.favs .cov').nth(2).click(); assert.equal(await run(() => sel.id), 'B'); await run(() => select(null)); await home.locator('.favs .cov').nth(0).click(); assert.equal(await run(() => curPerson), 'bob');
});
await step('renaming and merging keep a favorite, and deleting can be undone', async () => {
  await run(() => changePerson('bob', 'Robert')); assert.equal(await run(() => favPerson('robert')), true); await run(() => { addPersons('Rob'); refresh(); changePerson('robert', 'Rob'); }); assert.equal(await run(() => favPerson('rob')), true);
  await run(() => delPerson('rob')); assert.equal(await run(() => favs().length), 2); await page.click('#toast >> text=Undo'); assert.equal(await run(() => favPerson('rob')), true);
});
await step('several entries at once', async () => {
  await run(() => { setView('list'); setLens('all'); bsel.add('C').add('D'); select('bulk', 'all'); }); await panel.locator('label', {hasText: /^Like/}).locator('select').selectOption('1'); await panel.locator('label', {hasText: /^Favorite/}).locator('select').selectOption('1'); await panel.getByText('Apply changes').click();
  assert.deepEqual(await run(() => ['C', 'D'].map(i => S.entries.get(i).liked)), [true, true]); assert.equal(await run(() => new Set(favs().map(x => x.n)).size), 5); await panel.locator('label', {hasText: /^Favorite/}).locator('select').selectOption('0'); await panel.getByText('Apply changes').click(); assert.equal(await run(() => favs().length), 3); await page.click('#toast >> text=Undo'); assert.equal(await run(() => favs().length), 5); await run(() => { bsel.clear(); select(null); });
});
await step('they survive a reload, a backup and a restore', async () => {
  await settled(); await page.reload(); await page.waitForFunction(() => ready && S.entries.size === 4); const was = await run(() => [favs().map(x => x.key), S.entries.get('B').liked]); assert.equal(was[0].length, 5);
  const back = await run(() => [JSON.stringify(asData()), asText(), asTable()]); assert.match(back[1], /B\n.*liked, favorite/); assert.match(back[1], /Rob\n  Favorite/); assert.match(back[2].split('\r\n')[0], /Notes,Liked,Favorite$/); assert.match(back[2], /,Yes,Yes/);
  await run(async d => { res = {d: JSON.parse(d)}; await restore(true); }, back[0]); assert.deepEqual(await run(() => [favs().map(x => x.key), S.entries.get('B').liked]), was);
  await run(async d => { for (const [i] of [...S.people]) drop('people', i); refresh(); res = {d: JSON.parse(d)}; await restore(false); }, back[0]); assert.equal(await run(() => favPerson('rob')), true);
});
await step('Letterboxd likes come along, also for films already here', async () => {
  const head = 'Date,Name,Year,Letterboxd URI\n', send = async likes => { const z = new JSZip; z.file('watched.csv', head + '2024-01-01,Paper Harbour,1971,https://boxd.it/a1\n2024-01-01,Salt,2003,https://boxd.it/a2\n'); if (likes) z.file('likes/films.csv', head + '2024-01-01,Paper Harbour,1971,https://boxd.it/a1\n' + likes);
    await run(() => select('import', 'new')); await page.setInputFiles('#panel input[type=file]', {name: 'l.zip', mimeType: 'application/zip', buffer: await z.generateAsync({type: 'nodebuffer'})}); await page.waitForSelector('text=Check before adding'); };
  await send(''); await panel.getByText('Add 2 entries to tray').click(); await run(() => { place([{id: trayItems().find(x => x.title === 'Paper Harbour').id}]); refresh(); });
  await send('2024-01-01,Salt,2003,https://boxd.it/a2\n'); assert.match(await panel.textContent(), /2 likes will be added to ones you already have/); await panel.getByText('Add 2 likes').click(); assert.match(await toast.textContent(), /Likes added/);
  assert.deepEqual(await run(() => [[...S.entries.values()].find(e => e.title === 'Paper Harbour').liked, trayItems()[0].liked]), [true, true]); await run(() => { place([{id: trayItems()[0].id}]); refresh(); }); assert.equal(await run(() => [...S.entries.values()].find(e => e.title === 'Salt').liked), true);
});
await step('it fits a phone', async () => {
  const p = await start({viewport: {width: 375, height: 740}, isMobile: engine !== 'firefox', hasTouch: true}); await p.click('#demoBtn');
  for (const f of [() => setView('home'), () => select('entry', 'bla'), () => { select(null); openPerson('brian eno'); }]) { await p.evaluate(f); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [$('#home'), $('#panel'), $('#people')].every(e => e.scrollWidth <= e.clientWidth)), true); }
});
assert.deepEqual(errors, []);
await browser.close();
console.log('\nAll likes checks passed');
