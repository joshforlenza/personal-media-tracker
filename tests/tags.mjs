// Checks tags: adding, one tag per spelling, filtering, views, bulk edits, renaming, merging, deleting, exports and backups.
import {chosen, engine} from './browser.mjs';
import JSZip from 'jszip';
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
  put('scenes', 'noir', {name: 'Noir', kind: 'genre', color: 1, notes: ''});
  const add = (id, status, t, x = {}) => put('entries', id, {title: id, medium: 'film', status, scenes: ['noir'], files: [], createdAt: t, ...x});
  add('One', 'done', 1, {finished: '2026-01-02'}); add('Two', 'done', 2, {finished: '2026-02-02'}); add('Three', 'progress', 3); add('Four', 'want', 4);
  refresh();
});
const page = await open();
await seed(page);
const panel = page.locator('#panel');
const tags = (id, p = page) => p.evaluate(id => S.entries.get(id).tags || [], id);
const undo = () => page.click('#toast >> text=Undo');
const type = async v => { const i = panel.getByLabel('Add a tag'); await i.fill(v); await i.press('Enter'); };
const shown = () => page.evaluate(() => [...S.entries].filter(([i, e]) => hit(i, e)).map(x => x[0]));
const settled = p => p.waitForFunction(() => !queue.size && !running.size && !timers.size);

await step('tags are added by typing, several at a time, and keep the first spelling', async () => {
  await page.evaluate(() => { setView('map'); select('entry', 'One'); });
  await type('Slow burn'); await type('slow'); // must not pick “Slow burn”
  await type('Rainy,  late   night, RAINY');
  assert.deepEqual(await tags('One'), ['Slow burn', 'slow', 'Rainy', 'late night']);
  await page.evaluate(() => select('entry', 'Two'));
  await type('SLOW');
  assert.deepEqual(await tags('Two'), ['slow']);
  await panel.getByLabel('Add a tag').fill('rai'); await panel.locator('.tags .opts button', {hasText: 'Rainy'}).click();
  assert.deepEqual(await tags('Two'), ['slow', 'Rainy']);
  await panel.getByLabel('Remove tag Rainy').click();
  assert.deepEqual(await tags('Two'), ['slow']);
});
await step('a tag is shown as text, never as markup', async () => {
  await type('<img src=x onerror=window.bad=1>');
  assert.equal(await panel.locator('.tags img').count(), 0);
  assert.equal(await page.evaluate(() => window.bad), undefined);
  await panel.getByLabel(/Remove tag <img/).click();
});
await step('choosing a tag filters the open view, and Home hands over to the table', async () => {
  await panel.getByLabel('Show everything tagged slow').click();
  assert.deepEqual(await shown(), ['One', 'Two']);
  assert.equal(await page.textContent('#fBtn'), 'Filters (1)');
  await page.evaluate(() => { clearFilters(); applyFilters(); put('entries', 'Four', {...S.entries.get('Four'), tags: ['someday']}); refresh(); setView('home'); select('entry', 'Four'); });
  await panel.getByLabel('Show everything tagged someday').click();
  assert.deepEqual(await page.evaluate(() => [view, lens]), ['list', 'all']);
  assert.deepEqual(await page.locator('#list tbody td:nth-child(2)').allTextContents(), ['Four']);
  await page.evaluate(() => { clearFilters(); setLens('mine'); });
});
await step('filters offer tags and “No tags”, and search finds them', async () => {
  await page.evaluate(() => select('filter', 'all'));
  const group = panel.getByRole('group', {name: 'Tags'});
  await group.getByText('No tags').click();
  assert.deepEqual(await shown(), ['Three']);
  await group.getByText('No tags').click();
  await page.fill('#search', 'late night');
  assert.deepEqual(await shown(), ['One']);
  await page.fill('#search', '');
});
await step('a view of a tag fills itself and follows a rename', async () => {
  await panel.getByRole('group', {name: 'Tags'}).locator('button', {hasText: /^slow\d/}).click();
  await panel.getByLabel('Name a new view').fill('Slow things'); await panel.getByText('Save view').click();
  assert.deepEqual(await shown(), ['One', 'Two']);
  await page.evaluate(() => select('tags', 'all'));
  const i = panel.getByLabel('Rename slow', {exact: true}); await i.fill('Unhurried'); await i.press('Enter');
  assert.deepEqual(await tags('One'), ['Slow burn', 'Unhurried', 'Rainy', 'late night']);
  assert.deepEqual(await shown(), ['One', 'Two']);
  await undo();
  assert.deepEqual(await tags('Two'), ['slow']);
  assert.deepEqual(await shown(), ['One', 'Two']);
  const j = panel.getByLabel('Rename slow', {exact: true}); await j.fill('Slow'); await j.press('Enter'); // capitals only
  assert.deepEqual(await tags('Two'), ['Slow']);
  assert.deepEqual(await shown(), ['One', 'Two']);
});
await step('renaming to another tag merges them, with undo', async () => {
  const i = panel.getByLabel('Rename Slow burn'); await i.fill('slow'); await i.press('Enter');
  assert.match(await page.textContent('#toast'), /Merged “Slow burn” into “Slow”/);
  assert.deepEqual(await tags('One'), ['Slow', 'Rainy', 'late night']);
  await undo();
  assert.deepEqual(await tags('One'), ['Slow burn', 'Slow', 'Rainy', 'late night']);
});
await step('deleting a tag leaves its view empty, with undo', async () => {
  await panel.getByLabel('Delete tag Slow', {exact: true}).click();
  assert.deepEqual(await tags('Two'), []);
  assert.deepEqual(await shown(), []);
  assert.equal(await page.evaluate(() => S.entries.size), 4);
  await undo();
  assert.deepEqual(await shown(), ['One', 'Two']);
});
await step('tagging and untagging many at once, with undo', async () => {
  await page.evaluate(() => { setLens('all'); ['One', 'Two', 'Three'].forEach(i => bsel.add(i)); select('bulk', 'all'); });
  await panel.getByLabel('Add tags').fill('rewatch, rainy'); await panel.getByLabel('Add tags').press('Enter');
  await panel.locator('.opt button', {hasText: 'Slow2'}).click();
  await panel.getByText('Apply changes').click();
  assert.deepEqual([await tags('One'), await tags('Two'), await tags('Three')], [['Slow burn', 'Rainy', 'late night', 'rewatch'], ['rewatch', 'Rainy'], ['rewatch', 'Rainy']]);
  await undo();
  assert.deepEqual([await tags('Two'), await tags('Three')], [['Slow'], []]);
  await page.evaluate(() => { bsel.clear(); select(null); });
});
await step('stats count tags, and the exports carry them', async () => {
  await page.click('#vStats');
  assert.match(await page.locator('.sblock', {hasText: 'Tags'}).textContent(), /Slow2/);
  assert.match(await page.evaluate(() => asText()), /Tags: Slow burn, Slow, Rainy, late night/);
  assert.match(await page.evaluate(() => asTable()), /Slow burn; Slow; Rainy; late night/);
});
await step('tags survive a reload, a backup and an older backup', async () => {
  await settled(page); await page.reload(); await page.waitForFunction(() => ready);
  assert.deepEqual(await tags('Two'), ['Slow']);
  const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => fullBackup())]);
  const buffer = readFileSync(await file.path()), other = await open();
  const load = async body => { await other.evaluate(() => select('backup', 'all')); await other.setInputFiles('#panel input[type=file]', body); await other.click('text=Replace everything'); };
  await load({name: 'b.zip', mimeType: 'application/zip', buffer});
  await other.waitForFunction(() => S.entries.size === 4 && !$('#panel').inert);
  assert.deepEqual(await tags('One', other), ['Slow burn', 'Slow', 'Rainy', 'late night']);
  assert.deepEqual(await other.evaluate(() => [...S.views.values()][0].filters.tag), ['slow']);
  const old = JSON.parse(await (await JSZip.loadAsync(buffer)).file('media-index.json').async('string'));
  old.entries.forEach(e => delete e.tags); old.views = [];
  await load({name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old))});
  await other.click('text=Delete what’s here and replace it?');
  await other.waitForFunction(() => S.entries.size === 4 && !S.entries.get('One').tags);
  await other.evaluate(() => select('entry', 'One'));
  assert.equal(await other.locator('#panel .tags .chip').count(), 0);
});
await step('phone width', async () => {
  const phone = await open({viewport: {width: 375, height: 740}, isMobile: true, hasTouch: true});
  await seed(phone);
  await phone.evaluate(() => { put('entries', 'One', {...S.entries.get('One'), tags: ['a tag with quite a long name that goes on and on for a while', 'b']}); refresh(); setView('map'); });
  for (const s of [['entry', 'One'], ['tags', 'all'], ['filter', 'all']]) { await phone.evaluate(s => select(...s), s); assert.equal(await phone.evaluate(() => { const p = $('#panel'); return p.scrollWidth <= p.clientWidth; }), true, s[0]); }
});
await step('4,000 tagged entries', async () => {
  const fresh = await open();
  const ms = await fresh.evaluate(() => {
    for (let i = 0; i < 4000; i++) S.entries.set('e' + i, {title: 'Entry ' + i, medium: 'film', status: 'done', scenes: [], files: [], tags: ['tag ' + i % 300, 'Tag ' + i % 7]});
    S.views.set('v', {name: 'v', mediums: [], filters: {tag: ['tag 200']}, q: ''}); setLens('v'); setView('list');
    const T = f => { const t = performance.now(); f(); return Math.round(performance.now() - t); };
    return {filters: T(() => select('filter', 'all')), manage: T(() => select('tags', 'all')), refresh: T(() => refresh()), rename: T(() => changeTag('tag 200', 'renamed'))};
  });
  console.log('    ' + Object.entries(ms).map(([k, v]) => `${k} ${v} ms`).join(', '));
  assert.ok(ms.filters < 1000 && ms.manage < 500 && ms.refresh < 500);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All tag checks passed.');
