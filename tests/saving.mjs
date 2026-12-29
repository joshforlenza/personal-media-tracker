// Checks that entries survive trouble: a save that fails, a dropped connection, and a browser that won't store files as they are.
import {chosen} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const context = await browser.newContext({offline: true, reducedMotion: 'reduce'});
const page = await context.newPage();
page.setDefaultTimeout(8000);
page.on('pageerror', e => errors.push(e.message));
const load = async () => { await page.goto(url); await page.waitForFunction(() => ready); };
const settled = () => page.waitForFunction(() => !queue.size && !running.size && !timers.size && !lost.size);
const add = (id, title) => page.evaluate(([id, title]) => { put('entries', id, {title, medium: 'film', status: 'done', scenes: [], files: []}); refresh(); }, [id, title]);
const title = id => page.evaluate(id => S.entries.get(id)?.title, id);
const breakSaving = () => page.evaluate(() => { window.realDoc = db.doc; db.doc = () => ({set: () => Promise.reject(Error('No space')), delete: () => Promise.reject(Error('No space'))}); });
const mend = () => page.evaluate(() => { db.doc = window.realDoc; });
await load();
await add('a', 'First'); await add('b', 'Gone soon'); await settled();

await step('a change that fails to save is said, kept through a refresh, and saved when tried again', async () => {
  await breakSaving();
  await add('a', 'Changed'); await page.evaluate(() => { drop('entries', 'b'); refresh(); });
  await page.waitForFunction(() => [...lost.keys()].filter(k => !k.startsWith('activity/')).length === 2);
  assert.match(await page.textContent('#note'), /2 changes aren’t saved yet/);
  await page.evaluate(() => { window.shots = 0; db.collection('entries').onSnapshot(() => shots++); new BroadcastChannel('media-index').postMessage(1); }); // as if another tab had saved
  await page.waitForTimeout(500);
  assert.deepEqual([await title('a'), await title('b')], ['Changed', undefined]);
  await mend(); await page.click('#note >> text=Try again'); await settled();
  assert.equal(await page.isHidden('#note'), true);
  await load(); assert.deepEqual([await title('a'), await title('b')], ['Changed', undefined]);
});
await step('a click isn’t lost when a save comes back while the mouse is down', async () => {
  await page.evaluate(() => setView('home')); const b = await page.locator('#home').getByText('See the month').boundingBox(); await page.mouse.move(b.x + 5, b.y + 5); await page.mouse.down();
  await page.evaluate(() => { const e = S.entries.get('a'); put('entries', 'a', {...e, year: '1999'}); }); await page.waitForTimeout(500); await page.mouse.up(); assert.equal(await page.evaluate(() => view), 'cal'); await page.evaluate(() => setView('home')); await settled();
});
await step('the next save that works brings the failed ones with it', async () => {
  await breakSaving(); await add('a', 'Again'); await page.waitForFunction(() => lost.has('entries/a'));
  await mend(); await add('c', 'Third'); await settled();
  assert.equal(await page.isHidden('#note'), true);
  await load(); assert.deepEqual([await title('a'), await title('c')], ['Again', 'Third']);
});
await step('a dropped connection is opened again', async () => {
  await page.evaluate(() => { const p = IDBDatabase.prototype, real = p.transaction; p.transaction = function () { p.transaction = real; throw new DOMException('closing', 'InvalidStateError'); }; });
  await add('a', 'After a drop'); await settled();
  await load(); assert.equal(await title('a'), 'After a drop');
});
const attach = () => page.evaluate(async () => { const r = await assets.upload(new File(['hello'], 'a.txt', {type: 'text/plain'})); put('entries', 'a', {...S.entries.get('a'), files: [{id: r.id, name: 'a.txt', type: 'text/plain'}]}); });
const readBack = () => page.evaluate(async () => { // what is stored, and what a backup would hold
  const f = S.entries.get('a').files[0], b = await getBlob(f); let saved; const real = saveFile; saveFile = async (n, blob) => { saved = blob; return true; }; await fullBackup(); saveFile = real;
  const zip = await JSZip.loadAsync(saved), z = Object.values(zip.files).find(x => x.name.includes(f.id) && !x.dir);
  return [await b.text(), b.type, await z.async('string')];
});
await step('a file comes back as it was, here and in a backup', async () => {
  await attach(); await settled(); await load();
  assert.deepEqual(await readBack(), ['hello', 'text/plain', 'hello']);
});
await step('files are kept when the browser refuses to store them as they are', async () => {
  const refuse = () => { const p = IDBObjectStore.prototype, real = p.put; p.put = function (v, k) { if (v instanceof Blob) throw new DOMException('no', 'DataCloneError'); return real.call(this, v, k); }; };
  await page.evaluate(refuse);
  await attach(); await settled(); await load();
  assert.deepEqual(await readBack(), ['hello', 'text/plain', 'hello']);
});
await step('Backup says so when the browser may clear the index', async () => {
  await page.evaluate(() => { kept = false; select('backup', 'all'); });
  assert.match(await page.textContent('#panel'), /may also clear it if this device runs low on space/);
  await page.evaluate(() => { kept = true; renderPanel(); });
  assert.doesNotMatch(await page.textContent('#panel'), /may also clear it/);
});
await step('Delete everything asks first, then leaves nothing behind', async () => {
  const fresh = await (await browser.newContext({offline: true, reducedMotion: 'reduce', viewport: {width: 1440, height: 860}})).newPage(); fresh.setDefaultTimeout(8000); fresh.on('pageerror', e => errors.push(e.message));
  const idle = () => fresh.waitForFunction(() => !queue.size && !running.size && !timers.size), open = async () => { await fresh.goto(url); await fresh.waitForFunction(() => ready); };
  const left = () => fresh.evaluate(async () => { const d = await new Promise(y => { const r = indexedDB.open('media-index'); r.onsuccess = () => y(r.result); }), keys = s => new Promise(y => { const q = d.transaction(s).objectStore(s).getAllKeys(); q.onsuccess = () => y(q.result); }); const o = [(await keys('docs')).filter(k => !k.startsWith('layouts/')).length, (await keys('files')).length, Object.values(S).reduce((n, m) => n + m.size, 0)]; d.close(); return o; });
  await open(); await fresh.evaluate(() => select('backup', 'all')); const button = fresh.locator('#panel .del');
  assert.equal(await button.count(), 0); // nothing to delete yet
  await fresh.evaluate(async () => {
    put('scenes', 's', {name: 'S', color: 1}); put('entries', 'a', {title: 'A', creator: 'Ann', status: 'done', scenes: ['s'], files: [], log: [{date: '2024'}], finished: '2024'}); put('entries', 'b', {title: 'B', status: 'want', scenes: [], files: []});
    put('links', 'a|b', {a: 'a', b: 'b', note: ''}); put('views', 'v', {name: 'V', mediums: ['film'], filters: {}}); newList('L', ['a']); addPersons('Cy'); addTray([{id: 't', title: 'T', medium: 'film', status: 'want'}]); refresh();
    await attach('a', [new File(['x'], 'i.png', {type: 'image/png'})]); localStorage.setItem('backedUp', Date.now()); setLens('v'); openPerson('ann'); select('backup', 'all');
  });
  await idle(); const was = await left(); assert.equal(was[1], 1);
  await button.dblclick(); assert.match(await button.textContent(), /Delete all 2 entries and everything else for good/); await fresh.waitForTimeout(1100); assert.deepEqual(await left(), was); // a double click only asks
  await button.click(); await fresh.waitForFunction(() => !S.entries.size && /You can start fresh/.test($('#toast').textContent)); await idle();
  assert.deepEqual(await left(), [0, 0, 0]); assert.equal(await fresh.locator('#firstBtn').isVisible(), true);
  await open(); await idle(); assert.deepEqual(await left(), [0, 0, 0]); assert.deepEqual(await fresh.evaluate(() => [lens, lastBackup()]), ['mine', 0]);
  await fresh.click('#firstBtn'); await fresh.fill('#addIn', 'New'); await fresh.click('#addGo'); await idle(); assert.equal(await fresh.evaluate(() => S.entries.size), 1);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All saving checks passed.');
