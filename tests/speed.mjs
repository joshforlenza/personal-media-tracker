// Checks that a very large index stays quick, and that what's drawn only when needed is really there when it's needed.
// The time limits are several times what a recent laptop needs, so only a real slowdown fails them.
import {chosen, engine} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { const said = await fn(); console.log('ok  ' + name + (said ? ' (' + said + ')' : '')); };
const start = async () => {
  const p = await (await browser.newContext({offline: true, viewport: {width: 1440, height: 860}})).newPage();
  p.setDefaultTimeout(30000); p.on('pageerror', e => errors.push(e.message));
  await p.goto(url); await p.waitForFunction(() => ready); return p;
};
// Writes made-up entries straight into the app's own database, then opens the app again
const fill = (p, n, scenes) => p.evaluate(async ([n, scenes]) => {
  const r = d3.randomLcg(7), any = a => a[Math.floor(r() * a.length)], words = ['Long', 'Blue', 'Night', 'City', 'Garden', 'Silent', 'Paper', 'River'], rows = [];
  for (let i = 0; i < scenes; i++) rows.push(['scenes/s' + i, {name: any(words) + ' ' + i, color: i % 8, notes: ''}]);
  for (let i = 0; i < n; i++) {
    const day = `${2005 + Math.floor(r() * 21)}-0${1 + Math.floor(r() * 9)}-1${Math.floor(r() * 9)}`;
    rows.push(['entries/e' + i, {title: `${any(words)} ${any(words)} ${String(i).padStart(5, '0')}`, creator: 'Person ' + Math.floor(r() * n / 6) + (i % 12 ? '' : '; Person ' + Math.floor(r() * n / 6)), year: String(1920 + Math.floor(r() * 106)), medium: any(['film', 'music', 'book', 'art']), status: 'done', rating: '4',
      scenes: r() < .75 ? ['s' + Math.floor(r() * r() * scenes)] : [], tags: [any(words)], notes: 'A short note.', files: [], finished: day, log: [{date: day}], createdAt: i}]);
    if (i % 3 === 1) rows.push([`links/${pair('e' + i, 'e' + (i - 1))}`, {a: 'e' + i, b: 'e' + (i - 1), note: ''}]);
  }
  const d = await new Promise(y => { const q = indexedDB.open('media-index'); q.onsuccess = () => y(q.result); });
  const t = d.transaction('docs', 'readwrite'), o = t.objectStore('docs'); for (const [k, v] of rows) o.put(v, k);
  await new Promise((y, no) => { t.oncomplete = y; t.onerror = no; }); d.close();
}, [n, scenes]);
// How long until the page has been drawn again
const time = (p, f) => p.evaluate(`(async () => { const t = performance.now(); (${f})(); document.body.offsetHeight; await new Promise(r => requestAnimationFrame(() => setTimeout(r))); return Math.round(performance.now() - t); })()`);
const quick = async (p, limit, f) => { const ms = await time(p, f); assert.ok(ms < limit, `${ms} ms, over ${limit}: ${f}`); return ms + ' ms'; };

const big = await start();
await fill(big, 30000, 500);
await step('30,000 entries open quickly', async () => {
  const t = Date.now(); await big.reload(); await big.waitForFunction(() => ready && S.entries.size === 30000 && $('#home .page')); const ms = Date.now() - t;
  assert.ok(ms < 9000, ms + ' ms'); assert.equal(await big.evaluate(() => nodes.length), 0); return ms + ' ms'; // the map waits until it's opened
});
await step('search and saved changes are quick on every page but the map', async () => {
  const slow = [];
  for (const v of ['home', 'next', 'diary', 'list', 'scenes', 'people', 'cal', 'time', 'stats']) {
    await quick(big, 3000, `() => setView('${v}')`);
    slow.push(await quick(big, 1500, `() => { const s = $('#search'); s.value = 'blue night 0'; s.dispatchEvent(new Event('input')); }`)); await quick(big, 1500, `() => { const s = $('#search'); s.value = ''; s.dispatchEvent(new Event('input')); }`);
    slow.push(await quick(big, 1500, `() => { put('entries', 'e5', {...S.entries.get('e5'), notes: '${v}'}); refresh(); }`));
  }
  return slow.join(', ');
});
const top = () => big.evaluate(() => { // the row at the top of the table, and whether rows fill the screen
  const b = $('#list').getBoundingClientRect(), rows = [...document.querySelectorAll('#list tbody tr[aria-rowindex]')].filter(r => { const x = r.getBoundingClientRect(); return x.bottom > b.top && x.top < b.bottom; });
  return {first: +rows[0]?.getAttribute('aria-rowindex'), title: rows[0]?.cells[1].textContent, filled: rows.reduce((a, r) => a + r.offsetHeight, 0) >= b.height - 120, drawn: document.querySelectorAll('#list tr').length};
});
const frames = () => big.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30)))));
await step('the table draws only the rows near the screen, wherever you scroll', async () => {
  await big.evaluate(() => { setView('list'); $('#list').scrollTop = 0; }); await frames();
  const titles = await big.evaluate(() => [...S.entries.values()].map(e => e.title).sort(new Intl.Collator().compare));
  for (const at of [0, .1, .5, .9, 1]) {
    await big.evaluate(at => { const l = $('#list'); l.scrollTop = at * l.scrollHeight; }, at); await frames();
    const x = await top(); assert.ok(x.filled && x.drawn < 1200, at + JSON.stringify(x)); assert.equal(x.title, titles[x.first - 2]);
  }
  assert.equal(await big.evaluate(() => [...document.querySelectorAll('#list tr[aria-rowindex]')].at(-1).cells[1].textContent), titles.at(-1));
  assert.equal(await big.getAttribute('#list table', 'aria-rowcount'), '30001');
});
await step('the table keeps its place when something changes, and Tab reaches rows not drawn yet', async () => {
  await big.evaluate(() => { $('#list').scrollTop = 300000; }); await frames(); const was = await top();
  await big.evaluate(() => { put('entries', 'e5', {...S.entries.get('e5'), notes: 'x'}); refresh(); }); await frames(); assert.equal((await top()).first, was.first);
  const at = () => big.evaluate(() => +document.activeElement.closest('tr')?.getAttribute('aria-rowindex'));
  await big.evaluate(i => document.querySelector(`#list tr[aria-rowindex="${i}"] td:nth-child(2) button`).focus(), was.first + 2); const from = await at();
  await big.evaluate(() => { window.steps = 0; });
  for (let i = 0; i < 120; i++) await big.keyboard.press(engine === 'webkit' ? 'Alt+Tab' : 'Tab'); await frames();
  assert.ok(await at() >= from + 30, `${from} to ${await at()}`);
});
await step('a crowded timeline draws what is near the screen, and connections of the open entry', async () => {
  await big.evaluate(() => { select(null); tby = 'release'; setView('time'); }); await frames();
  const n = () => big.locator('#time g.node').count();
  assert.ok(await n() > 5 && await n() < 4000, String(await n()));
  await big.evaluate(() => { $('#time').scrollTop = 4000; }); await frames();
  assert.ok(await big.evaluate(() => { const b = $('#time').getBoundingClientRect(); return [...document.querySelectorAll('#time g.node')].some(g => { const r = g.getBoundingClientRect(); return r.top > b.top && r.bottom < b.bottom; }); }));
  assert.equal(await big.locator('#time path.arc').count(), 0);
  await big.evaluate(() => select('entry', 'e1')); assert.equal(await big.locator('#time path.arc.on').count(), 1);
  await big.evaluate(() => select(null));
});
await step('the map opens, gives every person their own place and remembers it', async () => {
  const ms = await quick(big, 12000, `() => setView('map')`);
  const spots = () => big.evaluate(() => { const p = nodes.map(n => [Math.round(n.x), Math.round(n.y)]); return {n: p.length, own: new Set(p.map(String)).size, ok: p.every(x => x.every(Number.isFinite)), e7: p[7], all: allPeople().size}; });
  const a = await spots(); assert.equal(a.n, a.all); assert.ok(a.ok && a.n > 4500 && a.own === a.n, JSON.stringify(a));
  await big.waitForTimeout(500); await big.reload(); await big.waitForFunction(() => ready && S.entries.size); await big.evaluate(() => setView('map'));
  assert.deepEqual(await spots(), a);
  await big.evaluate(() => { put('entries', 'new', {title: 'New one', creator: 'Newcomer', medium: 'film', status: 'done', scenes: ['s1'], files: [], createdAt: 1}); refresh(); });
  assert.equal(await big.evaluate(() => { const n = nodes.find(n => n.name === 'Newcomer'), m = nodes.filter(d => d.home === 's1' && d !== n); return Math.min(...m.map(d => Math.hypot(n.x - d.x, n.y - d.y))) < 400; }), true);
  assert.deepEqual((await spots()).e7, a.e7); return ms;
});
await big.close();

const small = await start(), run = (f, x) => small.evaluate(f, x);
await step('the map catches up with changes made on other pages', async () => {
  await fill(small, 30, 3); await small.reload(); await small.waitForFunction(() => ready && S.entries.size);
  assert.equal(await run(() => nodes.length), 0);
  await small.click('#vMap'); assert.equal(await run(() => new Set(nodes.flatMap(n => n.own)).size), 30);
  await run(() => { setView('list'); drop('entries', 'e3'); put('entries', 'late', {title: 'Late', creator: 'Latecomer', medium: 'film', status: 'done', scenes: ['s1'], files: [], createdAt: 1}); refresh(); });
  await small.click('#vMap'); assert.deepEqual(await run(() => ['late', 'e3'].map(i => nodes.some(n => n.own.includes(i)))), [true, false]);
  await run(() => { setView('list'); const [a, b] = [...allPeople().keys()]; startRoute('p:' + a, 'p:' + b); }); assert.ok(await small.locator('#folk .via').count() >= 2); await run(() => endRoute());
});
await step('layouts saved by an earlier version move over', async () => {
  await run(async () => {
    sim.stop(); moving = false; await new Promise(r => setTimeout(r, 100));
    await new Promise(y => { const q = indexedDB.open('media-index'); q.onsuccess = () => { const t = q.result.transaction('docs', 'readwrite'); t.objectStore('docs').delete(IDBKeyRange.bound('layouts/', 'layouts0')); t.oncomplete = () => { q.result.close(); y(); }; }; });
    localStorage.setItem('positions', JSON.stringify({'p:person 1': [11, 22]})); localStorage.setItem('viewPositions', JSON.stringify({mine: {'p:person 1': [33, 44], e1: [5, 5]}}));
  });
  for (let i = 0; i < 2; i++) { // the second time they come from the new place
    await small.reload(); await small.waitForFunction(() => ready);
    assert.deepEqual(await run(() => [layouts.all['p:person 1'], layouts.mine['p:person 1'], localStorage.positions ?? null, localStorage.viewPositions ?? null]), [[11, 22], [33, 44], null, null]);
  }
  assert.deepEqual(await run(() => [layoutOf('all') !== null, layoutOf('mine')]), [false, null]); // from before there were zones, so both are started afresh
  assert.equal(await run(() => S.entries.size), 30); // layouts aren't mistaken for entries
});
await step('images are read when something shows them', async () => {
  await run(async () => { const c = document.createElement('canvas'); c.width = c.height = 9; const b = await new Promise(r => c.toBlob(r)); for (const id of ['e1', 'e2']) await attach(id, [new File([b], id + '.png', {type: 'image/png'})]); });
  await small.waitForFunction(() => !queue.size && !running.size); await small.reload(); await small.waitForFunction(() => ready && S.entries.size);
  // Home may already show one of them under Recently finished, so open the other
  await run(() => setView('list')); assert.ok(await run(() => stored.size === 2 && urls.size < 2));
  await run(() => { const id = ['e1', 'e2'].find(i => !urls.has(S.entries.get(i).files[0].id)); window.unread = S.entries.get(id).files[0].id; select('entry', id); }); await small.waitForFunction(() => document.querySelector('#panel .ecov img')?.naturalWidth === 9 && document.querySelector('#panel .file img')?.naturalWidth === 9);
  assert.equal(await run(() => urls.has(unread)), true);
  await run(() => { select(null); put('entries', 'e2', {...S.entries.get('e2'), creator: S.entries.get('e1').creator}); refresh(); setView('map'); select('entry', 'e1'); }); await small.waitForFunction(() => document.querySelectorAll('#fan image[href^="blob:"]').length === 2);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All speed checks passed.');
