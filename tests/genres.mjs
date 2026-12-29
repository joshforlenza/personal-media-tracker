// Checks genres: apart from tags and scenes, their filter, views, bulk edits, renaming, stats, exports and backups. Also that scenes have no kind.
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
  await page.goto(url);
  await page.waitForFunction(() => ready);
  return page;
};
const page = await open(), panel = page.locator('#panel');
await page.evaluate(() => {
  put('scenes', 'paris', {name: 'Paris', kind: 'genre', color: 1, notes: ''}); // from before kinds were removed
  const add = (id, status, t, x = {}) => put('entries', id, {title: id, creator: 'Maker ' + id, medium: 'film', status, scenes: [], files: [], createdAt: t, ...x});
  add('One', 'done', 1, {finished: '2026-01-02', scenes: ['paris']}); add('Two', 'done', 2, {finished: '2026-02-02', tags: ['drama']}); add('Three', 'progress', 3); add('Four', 'want', 4);
  refresh(); setView('list');
});
const genres = (id, p = page) => p.evaluate(id => S.entries.get(id).genres || [], id);
const undo = () => page.click('#toast >> text=Undo');
const type = async v => { const i = panel.getByLabel('Add a genre'); await i.fill(v); await i.press('Enter'); };
const shown = () => page.evaluate(() => [...S.entries].filter(([i, e]) => hit(i, e)).map(x => x[0]));

await step('genres are added on an entry, and suggested on the next', async () => {
  await page.evaluate(() => select('entry', 'One')); await type('Drama, Crime, DRAMA');
  assert.deepEqual(await genres('One'), ['Drama', 'Crime']);
  await page.evaluate(() => select('entry', 'Two')); await panel.getByLabel('Add a genre').fill('dra');
  await panel.locator('.genres .opts button', {hasText: 'Drama'}).click(); await type('Comedy');
  assert.deepEqual(await genres('Two'), ['Drama', 'Comedy']);
  await panel.getByLabel('Remove genre Comedy').click(); assert.deepEqual(await genres('Two'), ['Drama']);
});
await step('a genre and a tag of the same name are separate, and genres are no scenes', async () => {
  assert.deepEqual(await page.evaluate(() => S.entries.get('Two').tags), ['drama']);
  assert.deepEqual(await page.evaluate(() => [...allWords('tags').values(), ...allWords('genres').values()].map(x => [x.name, x.n])), [['drama', 1], ['Drama', 2], ['Crime', 1]]);
  assert.equal(await page.evaluate(() => S.scenes.size), 1);
});
await step('the filter, “No genre”, search and pressing a genre', async () => {
  await page.evaluate(() => select('filter', 'all'));
  const group = panel.getByRole('group', {name: 'Genre', exact: true});
  await group.locator('button', {hasText: /^Drama2/}).click(); assert.deepEqual(await shown(), ['One', 'Two']);
  await group.locator('button', {hasText: /^Drama/}).click(); await group.getByText('No genre').click(); assert.deepEqual(await shown(), ['Three']);
  await group.getByText('No genre').click(); await page.fill('#search', 'crime'); assert.deepEqual(await shown(), ['One']); await page.fill('#search', '');
  await page.evaluate(() => select('entry', 'One')); await panel.getByLabel('Show everything in the genre Crime').click();
  assert.deepEqual(await shown(), ['One']); assert.equal(await page.textContent('#fBtn'), 'Filters (1)');
  await page.evaluate(() => { clearFilters(); applyFilters(); });
  assert.equal(await page.evaluate(() => GROUPS.scene[0]), 'Scene');
});
await step('a view follows a renamed genre and leaves the tag alone, with undo', async () => {
  await page.evaluate(() => { flt.genre.add('drama'); select('filter', 'all'); });
  await panel.getByLabel('Name a new view').fill('Dramas'); await panel.getByText('Save view').click(); assert.deepEqual(await shown(), ['One', 'Two']);
  await page.getByText('Manage genres').click(); const i = panel.getByLabel('Rename Drama'); await i.fill('Melodrama'); await i.press('Enter');
  assert.deepEqual(await genres('One'), ['Melodrama', 'Crime']); assert.deepEqual(await shown(), ['One', 'Two']);
  assert.deepEqual(await page.evaluate(() => [S.entries.get('Two').tags, [...S.views.values()][0].filters.genre]), [['drama'], ['melodrama']]);
  await undo(); assert.deepEqual(await genres('Two'), ['Drama']); assert.deepEqual(await shown(), ['One', 'Two']);
  await panel.getByLabel('Rename Crime').fill('drama'); await panel.getByLabel('Rename Crime').press('Enter'); assert.deepEqual(await genres('One'), ['Drama']); await undo();
  await panel.getByLabel('Delete genre Drama').click(); assert.deepEqual(await shown(), []); await undo(); assert.deepEqual(await genres('One'), ['Drama', 'Crime']);
});
await step('many at once, genres and tags together, with undo', async () => {
  await page.evaluate(() => { setLens('all'); ['One', 'Two', 'Three'].forEach(i => bsel.add(i)); select('bulk', 'all'); });
  await panel.getByLabel('Add genres').fill('Noir'); await panel.getByLabel('Add genres').press('Enter');
  await panel.getByLabel('Add tags').fill('slow'); await panel.getByLabel('Add tags').press('Enter');
  await panel.locator('section', {hasText: 'Take off genres'}).locator('button', {hasText: 'Drama2'}).click(); await panel.getByText('Apply changes').click();
  assert.deepEqual([await genres('One'), await genres('Two'), await genres('Three')], [['Crime', 'Noir'], ['Noir'], ['Noir']]);
  assert.deepEqual(await page.evaluate(() => S.entries.get('Two').tags), ['drama', 'slow']);
  await undo(); assert.deepEqual([await genres('One'), await genres('Three')], [['Drama', 'Crime'], []]); await page.evaluate(() => { bsel.clear(); select(null); });
});
await step('stats and exports', async () => {
  await page.click('#vStats'); assert.match(await page.locator('.sblock', {has: page.getByRole('heading', {name: 'Genres', exact: true})}).textContent(), /Drama2.*Crime1/);
  assert.match(await page.evaluate(() => asText()), /Genres: Drama, Crime/); assert.match(await page.evaluate(() => asTable()), /Scenes,Genres,Tags[^]*Paris,Drama; Crime,/);
});
await step('a reload and a backup keep them', async () => {
  await page.waitForFunction(() => !queue.size && !running.size && !timers.size); await page.reload(); await page.waitForFunction(() => ready);
  assert.deepEqual(await genres('One'), ['Drama', 'Crime']);
  const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => fullBackup())]), other = await open();
  await other.evaluate(() => select('backup', 'all')); await other.setInputFiles('#panel input[type=file]', {name: 'b.zip', mimeType: 'application/zip', buffer: readFileSync(await file.path())});
  await other.click('text=Replace everything'); await other.waitForFunction(() => S.entries.size === 4 && !$('#panel').inert);
  assert.deepEqual(await genres('One', other), ['Drama', 'Crime']); assert.deepEqual(await other.evaluate(() => [...S.views.values()][0].filters.genre), ['drama']);
});
await step('scenes have no kind, also one saved with it', async () => {
  await page.evaluate(() => { setView('scenes'); select('scene', 'paris'); });
  assert.equal(await panel.getByLabel('Kind').count(), 0); await panel.getByText('Delete this scene').waitFor();
  assert.equal(await page.evaluate(() => 'kind' in S.scenes.get(sceneNamed('Somewhere'))), false);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All genre checks passed.');
