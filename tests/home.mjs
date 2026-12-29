// Checks the Home page and planned dates.
import {chosen, engine} from './browser.mjs';
import JSZip from 'jszip';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const open = async (options = {}) => {
  const page = await (await browser.newContext({offline: true, acceptDownloads: true, viewport: {width: 1280, height: 800}, ...options})).newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => ready);
  return page;
};
const page = await open();
const home = page.locator('#home');
const seed = p => p.evaluate(() => {
  const add = (id, x) => put('entries', id, {title: id, medium: 'film', status: 'want', scenes: [], files: [], createdAt: 1, ...x});
  const month = (() => { const d = new Date; return new Date(d.getFullYear(), d.getMonth() + 2, 1).toLocaleDateString('en-CA').slice(0, 7); })();
  add('Late', {planned: dayAfter(-3)}); add('Now', {planned: dayAfter(0)}); add('Soon', {planned: dayAfter(6)}); add('Far', {planned: dayAfter(7)});
  add('Month', {planned: month}); add('Year', {planned: String(new Date().getFullYear() + 2)}); add('Old year', {planned: '2001'}); add('Broken', {planned: 'someday'});
  add('Reading', {status: 'progress'}); add('Seen', {status: 'done', log: [{date: '2020-05-01'}], finished: '2020-05-01'}); add('Seen later', {status: 'done', log: [{date: '2021-05-01'}], finished: '2021-05-01'});
  addTray([{id: 'tr', title: 'Tray Film', year: '1970', medium: 'film', status: 'want', source: 'Letterboxd'}]);
  refresh();
});
const group = name => page.evaluate(n => { const out = []; for (let e = [...document.querySelectorAll('#home h3')].find(h => h.textContent === n)?.nextElementSibling; e?.classList.contains('hrow'); e = e.nextElementSibling) out.push(e.querySelector('.go').textContent); return out; }, name);
const settled = p => p.waitForFunction(() => !queue.size && !running.size && !timers.size);

await step('an empty index opens on the welcome, with a way to restore', async () => {
  assert.equal(await page.evaluate(() => view), 'home');
  assert.equal(await home.isVisible(), false);
  assert.equal(await page.locator('#demoBtn').isVisible(), true);
  await page.click('#resBtn');
  assert.match(await page.textContent('#panel'), /Restore/);
  await page.click('#panel >> text="Close"');
});
await step('plans fall into the right groups', async () => {
  await seed(page);
  assert.deepEqual(await group('Earlier'), ['Old year', 'Late']);
  assert.deepEqual(await group('Today'), ['Now']);
  assert.deepEqual(await group('In the next week'), ['Soon']);
  assert.deepEqual(await group('Later'), []); assert.match(await home.textContent(), /See all \d+ in Up next/); // the rest waits there
  assert.deepEqual(await page.locator('#home .cov b').allTextContents(), ['Seen later', 'Seen']);
  assert.equal(await page.locator('#key').isVisible(), false);
});
await step('finishing adds the date and clears the plan, with undo', async () => {
  await page.getByLabel('Finished today: Now').click();
  assert.deepEqual(await page.evaluate(() => { const e = S.entries.get('Now'); return [e.status, e.planned, e.finished === today(), logOf(e).length]; }), ['done', '', true, 1]);
  await page.click('#toast >> text=Undo');
  assert.deepEqual(await page.evaluate(() => { const e = S.entries.get('Now'); return [e.status, e.planned === today(), logOf(e).length]; }), ['want', true, 0]);
  assert.deepEqual(await group('Today'), ['Now']);
});
await step('moving, a bad date, and removing', async () => {
  await page.getByLabel('Move Late').click();
  const box = home.getByLabel('Planned date');
  await box.fill('soon'); await box.press('Enter');
  assert.match(await home.textContent(), /Use a year/);
  await box.fill('2090-04'); await home.getByText('Set date').click();
  assert.equal(await page.evaluate(() => S.entries.get('Late').planned), '2090-04');
  assert.deepEqual(await group('Earlier'), ['Old year']); await page.click('#vNext'); // too far off for Home
  await page.locator('#next').getByLabel('Remove the plan for Late').click();
  assert.equal(await page.evaluate(() => S.entries.get('Late').planned), '');
  await page.click('#toast >> text=Undo');
  assert.equal(await page.evaluate(() => S.entries.get('Late').planned), '2090-04');
  await page.click('#vHome');
});
await step('planning from the tray, a new title, and cancelling', async () => {
  const find = home.getByLabel('Plan something');
  await find.fill('your tray');
  assert.deepEqual(await home.locator('.opts button').allTextContents(), ['Create “your tray”']);
  await find.fill('s');
  assert.match((await home.locator('.opts button').allTextContents())[0], /^S/);
  await find.fill('tray film'); await find.press('Enter');
  await home.getByLabel('Planned date').fill('2090');
  await home.getByText('Cancel').click();
  assert.equal(await page.evaluate(() => trayItems().length), 1);
  await find.fill('tray film'); await find.press('Enter');
  await home.locator('.plan >> text="Tomorrow"').click();
  assert.deepEqual(await page.evaluate(() => [trayItems().length, S.entries.get('tr').planned === dayAfter(1)]), [0, true]);
  await page.click('#toast >> text=Undo');
  assert.deepEqual(await page.evaluate(() => [trayItems().length, S.entries.has('tr')]), [1, false]);
  await find.fill('Brand new'); await find.press('Enter');
  await home.getByLabel('Planned date').fill('2090-01-02'); await home.getByLabel('Planned date').press('Enter');
  assert.equal(await page.evaluate(() => [...S.entries.values()].filter(e => e.title === 'Brand new' && e.planned === '2090-01-02').length), 1);
});
await step('something finished can be planned again', async () => {
  const find = home.getByLabel('Plan something');
  await find.fill('Seen later'); await find.press('Enter');
  await home.locator('.plan >> text="Today"').click();
  assert.ok((await group('Today')).includes('Seen later'));
  assert.equal(await page.evaluate(() => S.entries.get('Seen later').status), 'done');
});
await step('search looks in the index and the tray, whatever the filters', async () => {
  await page.evaluate(() => { mediums.add('book'); applyFilters(); });
  await page.fill('#search', 'l');
  assert.match(await home.textContent(), /In your index[\s\S]*Late[\s\S]*In your tray[\s\S]*Tray Film/);
  await page.evaluate(() => { clearFilters(); applyFilters(); });
  await page.fill('#search', '');
  assert.match(await home.textContent(), /Coming up/);
});
await step('the entry panel and bulk edit set plans, and Finished clears them', async () => {
  await page.evaluate(() => select('entry', 'Reading'));
  await page.locator('#panel').getByText('+ Plan').click();
  const box = page.locator('#panel').getByLabel('Planned date');
  await box.fill('2091'); await box.blur();
  assert.equal(await page.evaluate(() => S.entries.get('Reading').planned), '2091');
  await page.locator('#panel').getByRole('button', {name: 'Finished', exact: true}).click();
  assert.equal(await page.evaluate(() => S.entries.get('Reading').planned), '');
  await page.evaluate(() => { select(null); toggleSel('Far'); toggleSel('Month'); select('bulk', 'all'); });
  await page.locator('#panel').getByLabel('Planned for').fill('2092-02');
  await page.click('text=Apply changes');
  assert.deepEqual(await page.evaluate(() => ['Far', 'Month'].map(i => S.entries.get(i).planned)), ['2092-02', '2092-02']);
  await page.evaluate(() => { bsel.clear(); select(null); });
});
await step('backup reminder, then plans survive a backup and restore', async () => {
  const foot = page.locator('.hfoot');
  assert.match(await foot.textContent(), /haven’t saved a full backup/);
  await foot.getByText('Back up').click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('text=Save full backup')]);
  await page.waitForFunction(() => /Backed up today/.test(document.querySelector('.hfoot').textContent));
  assert.equal(await page.locator('.hfoot .late').count(), 0);
  await page.evaluate(() => { localStorage.setItem('backedUp', Date.now() - 40 * 864e5); homeView(true); });
  assert.match(await page.textContent('.hfoot .late'), /40 days ago/);
  const buffer = readFileSync(await file.path());
  const data = JSON.parse(await (await JSZip.loadAsync(buffer)).file('media-index.json').async('string'));
  const other = await open();
  const restore = async (body) => {
    await other.evaluate(() => { select('backup', 'all'); });
    await other.setInputFiles('#panel input[type=file]', body);
    await other.click('text=Replace everything');
  };
  await restore({name: 'b.zip', mimeType: 'application/zip', buffer});
  await other.waitForFunction(() => S.entries.get('Late')?.planned === '2090-04');
  await settled(other); await other.reload(); await other.waitForFunction(() => ready);
  assert.equal(await other.evaluate(() => S.entries.get('Late').planned), '2090-04');
  for (const e of data.entries) delete e.planned;
  await other.evaluate(() => select('backup', 'all'));
  await other.setInputFiles('#panel input[type=file]', {name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data))});
  await other.click('text=Replace everything'); await other.click('text=Delete what’s here and replace it?');
  await other.waitForFunction(() => S.entries.size && !planOf(S.entries.get('Late')));
  assert.match(await other.textContent('#home'), /Nothing is planned yet/);
});
await step('text and spreadsheet exports include plans', async () => {
  assert.match(await page.evaluate(() => asText()), /planned for/);
  assert.match(await page.evaluate(() => asTable()), /Finished,Planned,Scenes[\s\S]*2090-04/);
});
await step('two columns where there is room, one where there is not', async () => {
  const wide = await open({viewport: {width: 1440, height: 860}, reducedMotion: 'reduce'}), cols = () => wide.evaluate(() => [...document.querySelectorAll('#home .hcol')].map(c => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }));
  await wide.evaluate(() => { put('entries', 'a', {title: 'Planned', medium: 'film', status: 'want', scenes: [], files: [], planned: today(), createdAt: 1}); hush(); refresh(); });
  await wide.evaluate(() => { put('entries', 'b', {title: 'Seen', medium: 'film', status: 'done', scenes: [], files: [], finished: '2020', log: [{date: '2020'}], createdAt: 1}); refresh(); });
  const heads = i => wide.locator('#home .hcol').nth(i).locator('h2').allTextContents();
  assert.deepEqual(await heads(0), ['Coming up']); assert.equal((await heads(1))[0], 'Recently finished');
  let [a, b] = await cols(); assert.ok(b[0] > a[0] && a[1] === b[1], 'side by side');
  assert.equal(await wide.evaluate(() => getComputedStyle(document.querySelector('#home .hrow .go')).fontWeight), '600');
  await wide.evaluate(() => select('entry', 'b')); // the panel takes some of the room
  [a, b] = await cols(); assert.ok(b[0] > a[0], 'still side by side');
  await wide.evaluate(() => select(null)); await wide.setViewportSize({width: 800, height: 860});
  [a, b] = await cols(); assert.ok(b[0] === a[0] && b[1] > a[1], 'one above the other');
  assert.equal(await wide.evaluate(() => { const h = document.querySelector('#home'); return h.scrollWidth <= h.clientWidth; }), true);
});
await step('the two columns end level, whichever side has more', async () => {
  const p = await open({viewport: {width: 1440, height: 860}, reducedMotion: 'reduce'});
  await p.click('#demoBtn');
  const ends = () => p.evaluate(() => [...document.querySelectorAll('#home .hcol')].map(c => Math.round(c.lastElementChild.getBoundingClientRect().bottom)));
  const below = () => p.locator('#home .hwide h2').allTextContents();
  const level = async () => { const [a, b] = await ends(); assert.ok(Math.abs(a - b) <= 1, a + ' and ' + b); };
  await p.evaluate(() => setView('home'));
  await level(); assert.deepEqual(await below(), ['Recent activity']);
  assert.deepEqual(await p.locator('#home h2').allTextContents(), ['Pinned', 'In progress', 'Coming up', 'Recently finished', 'Favorites', 'Recent activity']);
  await p.evaluate(() => { for (let i = 0; i < 6; i++) put('entries', 'q' + i, {title: 'Plan ' + i, medium: 'film', status: 'want', scenes: [], files: [], planned: today(), createdAt: 1}); refresh(); });
  assert.deepEqual(await below(), []); await level(); // a long left side takes it back
  await p.locator('#home [data-k=act]').focus();
  await p.evaluate(() => { for (let i = 0; i < 6; i++) S.entries.delete('q' + i); homeLow = 0; evenHome(); homeView(true); });
  assert.deepEqual(await below(), ['Recent activity']); await level();
  assert.equal(await p.evaluate(() => document.activeElement.dataset.k), 'act'); // moving it keeps the keyboard's place
  await p.setViewportSize({width: 800, height: 860});
  await p.waitForFunction(() => { const [a, b] = [...document.querySelectorAll('#home .hcol')].map(c => c.getBoundingClientRect()); return b.top >= a.bottom - 1; });
  await p.setViewportSize({width: 1440, height: 860});
  await p.waitForFunction(() => { const [a, b] = [...document.querySelectorAll('#home .hcol')].map(c => c.lastElementChild.getBoundingClientRect().bottom); return Math.abs(a - b) <= 1; });
});
await step('on a phone nothing spills over, and Backup is on Home', async () => {
  const phone = await open({viewport: {width: 375, height: 740}, isMobile: true, hasTouch: true});
  assert.equal(await phone.locator('#resBtn').isVisible(), true);
  await seed(phone);
  assert.equal(await phone.evaluate(() => [document.documentElement, document.querySelector('#home'), document.querySelector('.seg')].every(e => e.scrollWidth <= e.clientWidth)), true);
  assert.equal(await phone.locator('#vBack').isVisible(), false);
  await phone.locator('.hfoot').getByText('Back up').click();
  assert.match(await phone.textContent('#panel'), /Save full backup/);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All home checks passed.');
