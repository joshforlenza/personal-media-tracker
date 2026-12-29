// Checks scene boards: blocks, clippings, order, covers, and that backups keep board images.
import {chosen, engine} from './browser.mjs';
import JSZip from 'jszip';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const image = name => ({name, mimeType: 'image/png', buffer: png});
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
const page = await open();
const board = page.locator('#boards'), panel = page.locator('#panel');
const seed = p => p.evaluate(() => {
  put('scenes', 'noir', {name: 'Noir', kind: 'genre', color: 1, notes: 'Rain and blinds'}); put('scenes', 'neo', {name: 'Neo-noir', kind: 'genre', color: 2, notes: '', parent: 'noir'});
  const add = (id, status, scenes, t) => put('entries', id, {title: id, medium: 'film', status, scenes, files: [], createdAt: t});
  add('Old', 'done', ['noir'], 1); add('New', 'want', ['noir'], 2); add('Inner', 'done', ['neo'], 3); add('Outside', 'done', [], 4);
  refresh();
});
const names = (p = page) => p.evaluate(() => [...document.querySelectorAll('#boards .blk .open')].map(b => b.getAttribute('aria-label')));
const files = p => p.evaluate(async () => { const d = await new Promise(y => { const r = indexedDB.open('media-index', 1); r.onsuccess = () => y(r.result); }); return new Promise(y => { const r = d.transaction('files').objectStore('files').getAllKeys(); r.onsuccess = () => { d.close(); y(r.result.length); }; }); });
const undo = () => page.click('#toast >> text=Undo');
const settled = p => p.waitForFunction(() => !queue.size && !running.size && !timers.size);
const clips = () => page.evaluate(() => clipsOf(S.scenes.get('noir')).map(c => [c.kind, c.text || c.url || c.file.name]));

await step('the Scenes tab lists every scene, and a board shows entries and inner scenes', async () => {
  await seed(page);
  await page.click('#vLib'); await page.click('#vScenes');
  assert.deepEqual(await page.locator('#boards .lcard b').allTextContents(), ['Noir', 'Neo-noir']);
  await page.locator('#boards .lcard').first().click();
  assert.deepEqual(await names(), ['Neo-noir', 'New', 'Old']);
  assert.match(await board.textContent(), /Rain and blinds[\s\S]*Want to get to/);
  await board.getByRole('button', {name: 'Neo-noir', exact: true}).click();
  assert.deepEqual(await names(), ['Inner']);
  await board.getByText('Back to Noir').click();
  assert.equal((await names()).length, 3);
});
await step('notes, links and images can be written, pasted and dropped', async () => {
  const box = board.getByLabel('Write a note or paste a link');
  await box.fill('One lamp'); await box.press('Enter');
  await board.getByLabel('Write a note or paste a link').fill('https://example.com/page'); await board.getByText('Add', {exact: true}).click();
  await board.getByLabel('Write a note or paste a link').fill('Half a thought');
  await board.locator('input[type=file]').setInputFiles([image('a.png'), image('b.png')]);
  await page.waitForFunction(() => clipsOf(S.scenes.get('noir')).length === 4);
  assert.equal(await board.getByLabel('Write a note or paste a link').inputValue(), 'Half a thought');
  await board.getByLabel('Write a note or paste a link').fill('');
  await page.evaluate(bytes => {
    const make = name => { const d = new DataTransfer; d.items.add(new File([new Uint8Array(bytes)], name, {type: 'image/png'})); return d; };
    // Firefox gives a scripted paste an empty clipboard, so it is set by hand
    const paste = d => { const e = new Event('paste', {bubbles: true, cancelable: true}); Object.defineProperty(e, 'clipboardData', {value: d}); return e; };
    document.activeElement.blur();
    dispatchEvent(paste(make('pasted.png')));
    document.querySelector('#boards .grid').dispatchEvent(new DragEvent('drop', {dataTransfer: make('dropped.png'), bubbles: true, cancelable: true}));
    const t = new DataTransfer; t.setData('text/plain', 'Pasted words'); document.body.dispatchEvent(paste(t));
  }, [...png]);
  await page.waitForFunction(() => clipsOf(S.scenes.get('noir')).length === 7);
  assert.deepEqual((await clips()).map(c => c[1]).sort(), ['One lamp', 'Pasted words', 'a.png', 'b.png', 'dropped.png', 'https://example.com/page', 'pasted.png']);
  assert.equal(await page.evaluate(() => S.entries.size), 4);
  await page.waitForFunction(() => [...document.querySelectorAll('#boards .pic img')].every(i => i.complete && i.naturalWidth));
  assert.equal(await page.locator('#boards .pic img').count(), 4);
});
await step('ordering by dragging and by buttons, with new blocks first', async () => {
  const before = await names();
  await board.locator('.blk').last().dragTo(board.locator('.blk').first());
  assert.deepEqual(await names(), [before.at(-1), ...before.slice(0, -1)]);
  await page.getByLabel(`Move ${before.at(-1)} later`).click();
  assert.deepEqual(await names(), [before[0], before.at(-1), ...before.slice(1, -1)]);
  await page.evaluate(() => { document.activeElement.blur(); addText('noir', 'Newest'); });
  assert.equal((await names())[0], 'Newest');
});
await step('a new entry joins the open board, and one can be added from elsewhere', async () => {
  await page.click('#addBtn'); await page.fill('#addIn', 'Made here'); await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(() => [...S.entries.values()].find(e => e.title === 'Made here').scenes), ['noir']);
  await page.click('#panel >> text="Close"');
  await board.getByLabel('Add an entry').fill('Outside'); await board.getByLabel('Add an entry').press('Enter');
  assert.deepEqual(await page.evaluate(() => S.entries.get('Outside').scenes), ['noir']);
  assert.ok((await names()).includes('Outside'));
});
await step('a clipping can be edited, removed and brought back', async () => {
  await board.getByRole('button', {name: 'One lamp', exact: true}).click();
  await panel.getByLabel('Note').fill('Two lamps');
  assert.ok((await names()).includes('Two lamps'));
  const order = await names();
  await panel.getByText('Remove from the board').click();
  assert.equal((await names()).includes('Two lamps'), false);
  await undo();
  assert.deepEqual(await names(), order);
});
await step('a clipping turns into an entry in the same place, with undo', async () => {
  const at = (await names()).indexOf('a.png'), count = await files(page);
  await board.getByRole('button', {name: 'a.png', exact: true}).click();
  await panel.getByText('Turn into an entry').click();
  const e = await page.evaluate(() => { const e = S.entries.get(sel.id); return {title: e.title, medium: e.medium, scenes: e.scenes, files: e.files.length}; });
  assert.deepEqual(e, {title: 'a', medium: 'art', scenes: ['noir'], files: 1});
  assert.equal((await names()).indexOf('a'), at);
  await undo();
  assert.equal((await names()).indexOf('a.png'), at);
  assert.equal(await files(page), count);
});
await step('choosing a cover', async () => {
  await page.evaluate(() => select('entry', 'Old'));
  await page.setInputFiles('#panel input[type=file]', [image('one.png'), image('two.png')]);
  await page.waitForFunction(() => S.entries.get('Old').files.length === 2);
  assert.equal(await panel.getByText('Use as cover').count(), 1);
  await panel.getByText('Use as cover').click();
  assert.deepEqual(await page.evaluate(() => S.entries.get('Old').files.map(f => f.name)), ['two.png', 'one.png']);
  assert.equal(await page.evaluate(() => document.querySelector('#boards .blk .cap').textContent), 'Old');
  await page.click('#panel >> text="Close"');
});
await step('search narrows the board', async () => {
  await page.fill('#search', 'lamps');
  assert.deepEqual(await names(), ['Two lamps']);
  await page.fill('#search', '');
});
await step('everything survives a reload', async () => {
  const before = await names(); await settled(page); await page.reload(); await page.waitForFunction(() => ready);
  await page.click('#vLib'); await page.click('#vScenes'); await page.locator('#boards .lcard').first().click();
  assert.deepEqual(await names(), before);
});
await step('a backup brings board images back, and older ones still load', async () => {
  const total = await files(page), before = await names();
  const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => fullBackup())]);
  const buffer = readFileSync(await file.path()), zip = await JSZip.loadAsync(buffer);
  assert.equal(Object.values(zip.files).filter(f => !f.dir && f.name.startsWith('files/')).length, total);
  assert.match(await page.evaluate(() => asText()), /- Two lamps/);
  const other = await open();
  const load = async body => { await other.evaluate(() => select('backup', 'all')); await other.setInputFiles('#panel input[type=file]', body); await other.click('text=Replace everything'); };
  const check = async () => {
    await other.evaluate(() => openBoard('noir'));
    assert.deepEqual(await names(other), before);
    await other.waitForFunction(() => { const all = [...document.querySelectorAll('#boards .pic img')]; return all.length === 5 && all.every(i => { i.loading = 'eager'; return i.complete && i.naturalWidth; }); });
    assert.equal(await files(other), total);
  };
  await load({name: 'b.zip', mimeType: 'application/zip', buffer});
  await other.waitForFunction(() => S.scenes.get('noir')?.clips?.length && !$('#panel').inert);
  await check();
  // Restoring over the same index must not clean the board's images away
  await load({name: 'b.zip', mimeType: 'application/zip', buffer});
  await other.click('text=Delete what’s here and replace it?');
  await other.waitForFunction(() => !$('#panel').inert && !res); await settled(other);
  await check();
  const old = JSON.parse(await zip.file('media-index.json').async('string'));
  for (const s of old.scenes) { delete s.clips; delete s.order; }
  await load({name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old))});
  await other.click('text=Delete what’s here and replace it?');
  await other.waitForFunction(() => S.scenes.size && !S.scenes.get('noir').clips);
  await other.evaluate(() => openBoard('noir'));
  assert.ok((await names(other)).includes('Outside'));
});
await step('deleting a scene keeps its entries, and undo restores its clippings', async () => {
  const before = await names(), n = await page.evaluate(() => S.entries.size), kept = await files(page);
  await page.evaluate(() => delScene('noir'));
  assert.match(await page.textContent('#toast'), /and its clippings/);
  assert.equal(await page.evaluate(() => S.entries.size), n);
  await undo();
  await page.evaluate(() => openBoard('noir'));
  assert.deepEqual(await names(), before);
  assert.equal(await files(page), kept);
  await page.evaluate(() => { delScene('noir'); toast('next'); });
  await page.waitForTimeout(300);
  assert.equal(await files(page), 2); // the two on the entry
});
await step('the example has clippings and refuses files', async () => {
  const demoPage = await open();
  await demoPage.click('#demoBtn'); await demoPage.evaluate(() => openBoard('cy'));
  assert.match(await demoPage.textContent('#boards'), /High tech, low life/);
  await demoPage.setInputFiles('#boards input[type=file]', [image('a.png')]);
  assert.match(await demoPage.textContent('#toast'), /can’t be added to the example/);
});
await step('phone width, with Tray and Import on Home', async () => {
  const phone = await open({viewport: {width: 375, height: 740}, isMobile: true, hasTouch: true});
  await seed(phone);
  assert.equal(await phone.locator('#vTray').isVisible(), false);
  await phone.locator('.hfoot').getByText('Import').click();
  assert.match(await phone.textContent('#panel h2'), /Import/);
  await phone.click('#panel >> text="Close"');
  await phone.click('#vLib'); await phone.click('#vScenes'); await phone.locator('#boards .lcard').first().click();
  assert.equal(await phone.evaluate(() => [document.documentElement, document.querySelector('#boards'), document.querySelector('.seg')].every(e => e.scrollWidth <= e.clientWidth)), true);
  await phone.getByLabel('Move New later').click();
  assert.deepEqual(await names(phone), ['Neo-noir', 'Old', 'New']);
});
await step('the menu fits a tablet', async () => {
  const tablet = await open({viewport: {width: 768, height: 900}});
  await seed(tablet);
  assert.equal(await tablet.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#search').getBoundingClientRect().right <= innerWidth), true);
});
await step('a board with 600 blocks', async () => {
  const fresh = await open();
  const ms = await fresh.evaluate(() => {
    S.scenes.set('big', {name: 'Big', color: 1}); for (let i = 0; i < 600; i++) S.entries.set('e' + i, {title: 'Entry ' + i, medium: 'film', status: 'done', scenes: ['big'], files: [], createdAt: i}); refresh();
    const T = f => { const t = performance.now(); f(); return Math.round(performance.now() - t); };
    return {open: T(() => openBoard('big')), again: T(() => boardsView())};
  });
  console.log(`    open ${ms.open} ms, redraw ${ms.again} ms`);
  assert.equal(await fresh.locator('#boards .blk').count(), 300);
  await fresh.click('text=Show all 600');
  assert.equal(await fresh.locator('#boards .blk').count(), 600);
  assert.ok(ms.open < 1000 && ms.again < 200);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All board checks passed.');
