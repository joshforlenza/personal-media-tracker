// Checks the frame: Library, the Add window, the More menu, and an entry in the panel and as a full page.
import {chosen} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const page = await (await browser.newContext({offline: true, reducedMotion: 'reduce', viewport: {width: 1440, height: 860}})).newPage();
page.setDefaultTimeout(8000);
page.on('pageerror', e => errors.push(e.message));
const load = async () => { await page.goto(url); await page.waitForFunction(() => ready); };
await load();
const run = (f, x) => page.evaluate(f, x), panel = page.locator('#panel'), add = page.locator('#addBox');
const got = title => run(t => { const e = [...S.entries.values()].find(e => e.title === t); return e && {medium: e.medium, status: e.status, scenes: e.scenes.map(s => S.scenes.get(s).name), url: e.url || '', by: e.creator || ''}; }, title);
const press = name => add.getByRole('button', {name, exact: true}).click();

await step('the first entry can be added from the welcome screen', async () => {
  await page.click('#vMap'); await page.click('#firstBtn');
  await page.fill('#addIn', 'Stalker'); await press('Film'); await press('Finished');
  await add.getByLabel('Add to a scene, or name a new one').fill('Zone'); await add.getByLabel('Add to a scene, or name a new one').press('Enter');
  assert.equal(await run(() => S.scenes.size), 0); // nothing is made until you add
  await press('Add');
  assert.deepEqual(await got('Stalker'), {medium: 'film', status: 'done', scenes: ['Zone'], url: '', by: ''});
  assert.equal(await add.isVisible(), false); assert.equal(await panel.locator('.title').inputValue(), 'Stalker');
});
await step('Add goes where you are, takes links, and can add several', async () => {
  await run(() => { select(null); openBoard([...S.scenes.keys()][0]); });
  await page.click('#addBtn'); await page.fill('#addIn', 'https://example.com/deep-dive'); await page.keyboard.press('Enter');
  assert.deepEqual(await got('Deep dive'), {medium: 'article', status: 'want', scenes: ['Zone'], url: 'https://example.com/deep-dive', by: ''});
  await run(() => { select(null); setView('home'); }); await page.click('#addBtn');
  await press('Music'); await page.fill('#addIn', 'One'); await press('Add another');
  assert.match(await page.textContent('#addSaid'), /Added “One”/); assert.equal(await run(() => document.activeElement.id), 'addIn');
  await page.fill('#addIn', 'Two'); await press('Add another');
  assert.deepEqual([(await got('One')).medium, (await got('Two')).medium], ['music', 'music']);
  await page.keyboard.press('Escape'); assert.equal(await add.isVisible(), false); assert.equal(await panel.isVisible(), false);
  assert.equal(await run(() => document.activeElement.id), 'addBtn');
});
await step('an image dropped or pasted in the window goes to the new entry, not the open one', async () => {
  await run(() => select('entry', [...S.entries].find(([, e]) => e.title === 'One')[0]));
  for (const kind of ['drop', 'paste']) {
    await page.click('#addBtn'); await page.fill('#addIn', 'By ' + kind);
    await run(async kind => {
      const c = document.createElement('canvas'); c.width = c.height = 9;
      const file = new File([await new Promise(r => c.toBlob(r))], 'pic.png', {type: 'image/png'});
      // Scripted events can't carry files in every browser, so the files are put on by hand
      const ev = new Event(kind, {bubbles: true, cancelable: true}); Object.defineProperty(ev, kind === 'drop' ? 'dataTransfer' : 'clipboardData', {value: {files: [file], types: ['Files']}});
      $('#addIn').dispatchEvent(ev);
    }, kind);
    await page.waitForFunction(t => [...S.entries.values()].find(e => e.title === t)?.files.length === 1, 'By ' + kind);
    assert.equal(await add.isVisible(), false); assert.equal((await got('By ' + kind)).medium, 'art');
  }
  assert.equal(await run(() => [...S.entries.values()].find(e => e.title === 'One').files.length), 0);
});
await step('Library opens on the page used last, also after a reload', async () => {
  await page.click('#vLib'); await page.click('#vLists'); await page.click('#vHome'); assert.equal(await page.isVisible('#lib'), false);
  await page.click('#vLib'); assert.equal(await run(() => view), 'lists');
  await load(); await page.click('#vLib'); assert.equal(await run(() => view), 'lists');
  assert.deepEqual([await page.getAttribute('#vLib', 'aria-pressed'), await page.getAttribute('#vLists', 'aria-pressed')], ['true', 'true']);
});
await step('the More menu holds Import and Backup, and closes by itself', async () => {
  await page.click('#moreBtn'); await page.click('#vImp'); assert.match(await panel.textContent(), /Import/); assert.equal(await page.isVisible('#more'), false);
  await page.click('#moreBtn'); await page.keyboard.press('Escape'); assert.equal(await page.isVisible('#more'), false); assert.equal(await panel.isVisible(), true); // the panel stays
  await page.click('#moreBtn'); await page.mouse.click(300, 500); assert.equal(await page.isVisible('#more'), false);
});
const id = () => run(() => sel.id), rating = () => run(() => S.entries.get(sel.id).rating);
await step('stars take halves by mouse and keyboard, and can be cleared', async () => {
  await run(() => { setView('list'); select('entry', [...S.entries].find(([, e]) => e.title === 'Stalker')[0]); });
  const b = await panel.locator('.stars').boundingBox();
  await page.mouse.click(b.x + b.width * .97, b.y + 10); assert.equal(await rating(), '5');
  await page.mouse.click(b.x + b.width * .65, b.y + 10); assert.equal(await rating(), '3.5');
  await panel.getByLabel('Rating', {exact: true}).press('ArrowRight'); assert.equal(await rating(), '4');
  await panel.getByLabel('Clear the rating').click(); assert.equal(await rating(), '');
});
await step('empty parts wait in one row and open ready to fill in', async () => {
  assert.equal(await panel.getByLabel('Planned date').count(), 0);
  await panel.getByText('+ Plan').click(); assert.equal(await run(() => document.activeElement.getAttribute('aria-label')), 'Planned date');
  await panel.getByText('+ Link').click(); await page.keyboard.type('https://example.com'); await run(() => { flush(); renderPanel(); });
  assert.equal(await panel.getByText('Open link').count(), 1);
  await panel.getByLabel('By', {exact: true}).fill('Andrei Tarkovsky'); await panel.getByLabel('By', {exact: true}).blur(); await run(() => { flush(); bits.clear(); renderPanel(); });
  await panel.getByLabel('Edit who it’s by').click(); await page.keyboard.press('End'); await page.keyboard.type('; Eduard Artemyev'); await page.keyboard.press('Enter');
  assert.equal(await panel.locator('.whos .plink').count(), 2); assert.equal(await run(() => document.activeElement.className), 'edit');
});
await step('the full page holds the same entry, follows connections and keeps what’s behind out of reach', async () => {
  const first = await id();
  await run(() => { const o = [...S.entries].find(([, e]) => e.title === 'One')[0]; connect(sel.id, o); });
  await panel.getByText('Open as page').click();
  const box = await panel.boundingBox(); assert.ok(box.width >= 1430);
  assert.equal(await run(() => $('#list').inert && $('#key').inert && !$('#toast').inert), true);
  await panel.getByLabel('Notes', {exact: true}).fill('Slow and green'); assert.equal(await run(() => S.entries.get(sel.id).notes), 'Slow and green');
  await panel.locator('.conn .go').click(); assert.equal(await panel.locator('.title').inputValue(), 'One'); assert.equal(await run(() => wide), true);
  await panel.getByText('← Library').click(); assert.equal(await panel.isVisible(), false); assert.equal(await run(() => $('#list').inert), false);
  await run(i => { select('entry', i); openWide(true); }, first); await panel.getByText('Show on map').click();
  assert.deepEqual(await run(() => [view, wide, $('#map').inert, nodes.some(n => n.id === sel.id)]), ['map', false, false, true]);
  await run(() => openWide(true)); await page.keyboard.press('Escape'); assert.equal(await panel.isVisible(), false);
  await run(i => select('entry', i), first); assert.equal(await run(() => $('#panel').classList.contains('full')), false);
});
await step('an entry without an image offers one on its full page', async () => {
  await run(() => openWide(true));
  assert.equal(await panel.locator('.ecov.bare svg').count(), 1);
  const picking = page.waitForEvent('filechooser'); await panel.getByText('Add an image').click(); const chooser = await picking;
  await chooser.setFiles({name: 'dot.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')});
  await panel.locator('.ecov img').waitFor(); assert.equal(await panel.getByText('Add an image').count(), 0);
  await run(() => openWide(false));
});
await step('a full page fits every window width', async () => {
  await run(() => openWide(true));
  for (const width of [1920, 1440, 1100, 1000, 800, 721]) { await page.setViewportSize({width, height: 800}); assert.equal(await run(() => $('#panel').scrollWidth <= $('#panel').clientWidth && [...document.querySelectorAll('#panel .three button')].every(b => b.scrollWidth <= b.clientWidth) && document.documentElement.scrollWidth <= innerWidth), true, 'at ' + width); }
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All frame checks passed.');
