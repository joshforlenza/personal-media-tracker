// Checks Up next, where Calendar and Timeline live, and how started and unstarted things are told apart.
import {chosen, engine} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
// The clock is fixed so that "today" is Tuesday 14 March 2028
const start = async (options = {}) => {
  const p = await (await browser.newContext({offline: true, reducedMotion: 'reduce', locale: 'en-GB', viewport: {width: 1280, height: 860}, ...options})).newPage();
  p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); await p.clock.setFixedTime(new Date(2028, 2, 14, 12));
  await p.goto(url); await p.waitForFunction(() => ready); return p;
};
const page = await start(), run = (f, a) => page.evaluate(f, a), next = page.locator('#next'), panel = page.locator('#panel'), toast = page.locator('#toast');
const undo = () => page.click('#toast >> text=Undo'), got = id => run(id => { const e = S.entries.get(id); return e && [e.status, e.planned || '', e.finished || '']; }, id);
const rows = () => next.locator('.hrow').evaluateAll(l => l.map(r => r.querySelector('.go').textContent + '|' + r.querySelector('.nwhen').textContent)), covers = () => next.locator('.ncard .cov b').allTextContents();
const at = () => run(() => document.activeElement.getAttribute('aria-label') || document.activeElement.textContent);

await run(() => {
  const add = (id, x) => put('entries', id, {title: id, creator: '', medium: 'film', status: 'want', scenes: [], files: [], createdAt: 1, ...x});
  add('Alpha', {createdAt: 3, year: '1990', creator: 'Maker'}); add('Beta', {createdAt: 5, medium: 'book'}); add('Gamma', {createdAt: 4, year: '1950'}); add('Bare', {status: undefined, createdAt: 2});
  add('Soon', {planned: '2028-03-16'}); add('Now', {planned: '2028-03-14'}); add('Late', {planned: '2028-03-01'}); add('Summer', {planned: '2028-07'});
  add('Again', {status: 'done', finished: '2020', planned: '2028-03-15'}); add('Going', {status: 'progress', creator: 'Maker'}); add('Seen', {status: 'done', finished: '2027', creator: 'Maker'});
  put('tray', 't', {items: [{id: 'tw', title: 'Waiting', medium: 'film', status: 'want'}, {id: 'td', title: 'Done one', medium: 'film', status: 'done'}]}); refresh();
});
await page.click('#vNext');

await step('it holds what isn’t started and what’s planned, whatever the open view', async () => {
  assert.equal(await run(() => lens), 'mine'); assert.equal(await page.isVisible('#lens'), false);
  assert.deepEqual(await rows(), ['Late|Planned for 1 Mar 2028', 'Now|Today', 'Again|Wednesday', 'Soon|Thursday', 'Summer|Sometime in July 2028']); assert.deepEqual(await covers(), ['Beta', 'Gamma', 'Alpha', 'Bare']);
  assert.match(await next.locator('.hrow', {hasText: 'Again'}).textContent(), /Finished/); assert.equal(await next.getByLabel('Start Again').count(), 0); assert.match(await next.textContent(), /1 more in your tray/);
});
await step('it can be ordered, filtered and searched, and counts only its own', async () => {
  await next.getByLabel('Order').selectOption('title'); assert.deepEqual(await covers(), ['Alpha', 'Bare', 'Beta', 'Gamma']); await next.getByLabel('Order').selectOption('year'); assert.deepEqual(await covers(), ['Gamma', 'Alpha', 'Bare', 'Beta']); await next.getByLabel('Order').selectOption('added');
  await page.click('#key [data-m=book]'); assert.deepEqual([await covers(), await rows()], [['Beta'], []]); await page.click('#key [data-m=book]'); await page.fill('#search', 'maker'); assert.deepEqual(await covers(), ['Alpha']); assert.equal(await page.textContent('#fCount'), '1 of 9');
  await page.click('#vList'.replace('List', 'Map')); assert.equal(await page.textContent('#fCount'), '2 of 3'); await page.click('#vNext'); await page.fill('#search', 'zzz'); assert.match(await next.textContent(), /Nothing matches your search and filters/); await page.fill('#search', '');
  await page.click('#fBtn'); assert.match(await panel.textContent(), /Showing all 9 entries/); await page.click('#vDiary'); assert.match(await panel.textContent(), /Showing all 3 entries/); await page.click('#vNext'); assert.match(await panel.textContent(), /Showing all 9 entries/); await run(() => select(null));
});
await step('Plan asks for a date in place, and closes on Escape or a click elsewhere', async () => {
  const plan = next.getByLabel('Plan Beta'); await plan.focus(); await page.keyboard.press('Enter'); assert.equal(await at(), 'Planned date'); await page.keyboard.press('Escape'); assert.equal(await next.locator('.npop').count(), 0); assert.equal(await at(), 'Plan Beta');
  await plan.click(); await next.locator('h2').click(); assert.equal(await next.locator('.npop').count(), 0); assert.equal(await plan.getAttribute('aria-expanded'), 'false');
  await plan.click(); await next.getByLabel('Planned date').fill('soon'); await next.getByText('Set date').click(); assert.match(await next.textContent(), /Use a year, 2026-12/); await next.getByText('Tomorrow', {exact: true}).click(); assert.deepEqual(await got('Beta'), ['want', '2028-03-15', '']); assert.ok((await rows()).includes('Beta|Wednesday')); await undo(); assert.deepEqual(await got('Beta'), ['want', '', '']); assert.equal((await covers())[0], 'Beta');
  await next.getByLabel('Move Late').click(); await next.getByLabel('Planned date').fill('2029'); await page.keyboard.press('Enter'); assert.equal((await rows()).at(-1), 'Late|Sometime in 2029'); await next.getByLabel('Remove the plan for Late').click(); assert.ok((await covers()).includes('Late')); await undo(); assert.equal((await got('Late'))[1], '2029');
});
await step('Start and Finished move things on, with undo', async () => {
  await next.getByLabel('Start Now').click(); assert.deepEqual(await got('Now'), ['progress', '', '']); assert.equal((await rows()).some(r => /^Now/.test(r)), false); assert.match(await toast.textContent(), /Started “Now”\. It’s on Home now\./); await undo(); assert.deepEqual(await got('Now'), ['want', '2028-03-14', '']);
  await next.getByLabel('Finished Alpha').focus(); await page.keyboard.press('Enter'); assert.match(await page.textContent('#logBox'), /Alpha/); await page.locator('#logBox').getByText('Log it').click(); assert.deepEqual(await got('Alpha'), ['done', '', '2028-03-14']); assert.equal((await toast.textContent()).includes('isn’t'), false); assert.equal((await covers()).includes('Alpha'), false); await undo(); assert.equal((await got('Alpha'))[0], 'want');
});
await step('Pick one opens something unstarted, and not the same twice', async () => {
  const seen = []; for (let i = 0; i < 12; i++) { await next.getByText('Pick one for me').click(); seen.push(await run(() => sel.id)); }
  assert.ok(seen.every((x, i) => x !== seen[i - 1])); assert.ok(await run(l => l.every(i => !started(S.entries.get(i))), seen)); await run(() => select(null));
});
await step('adding here lands here, and it says so when something started doesn’t', async () => {
  await next.getByText('Add something').click(); await page.fill('#addIn', 'Fresh'); await page.click('#addGo'); assert.equal((await covers())[0], 'Fresh'); assert.equal(await toast.textContent().then(t => /Up next/.test(t)), false);
  await next.getByText('Add something').click(); await page.fill('#addIn', 'Begun'); await page.locator('#addStatus').getByText('In progress').click(); await page.click('#addGo'); assert.match(await toast.textContent(), /already started, so it isn’t in Up next/); await run(() => { drop('entries', S.entries.keys().toArray?.().at(-1) ?? [...S.entries.keys()].at(-1)); select(null); refresh(); });
});
await step('Home shows only the coming week, and says where the rest is', async () => {
  await page.click('#vHome'); const home = page.locator('#home'), text = await home.textContent(); assert.match(text, /Now/); assert.match(text, /Soon/); assert.doesNotMatch(text, /Summer/); await home.getByLabel('Plan something').fill('Gamma'); await page.keyboard.press('Enter'); await home.getByLabel('Planned date').fill('2028-09'); await page.keyboard.press('Enter'); assert.match(await toast.textContent(), /Planned “Gamma”\. It’s in Up next\./); await undo();
  await home.getByText(/^See all \d+ in Up next$/).click(); assert.equal(await run(() => view), 'next');
});
await step('Calendar is under Library and Timeline under Stats, each remembered', async () => {
  await page.click('#vLib'); await page.click('#vCal'); assert.deepEqual(await run(() => [view, $('#vLib').getAttribute('aria-pressed'), $('#vCal').getAttribute('aria-pressed'), $('#slib').hidden]), ['cal', 'true', 'true', true]); assert.equal(await page.locator('#cal .day').count(), 31);
  await page.locator('#cal').getByText('finished').count(); await page.click('#vStats'); assert.deepEqual(await run(() => [view, $('#lib').hidden]), ['stats', true]); await page.click('#vTime'); assert.deepEqual(await run(() => [view, $('#vStats').getAttribute('aria-pressed'), $('#vTime').getAttribute('aria-pressed'), $('#timeWrap').hidden]), ['time', 'true', 'true', false]);
  await page.click('#vHome'); await page.click('#vStats'); assert.equal(await run(() => view), 'time'); await page.click('#vOver'); assert.equal(await run(() => view), 'stats'); await page.click('#vLib'); assert.equal(await run(() => view), 'cal');
  await run(() => { localStorage.setItem('timeline', '{"by":"month"}'); localStorage.setItem('library', 'time'); }); await page.waitForFunction(() => !queue.size && !running.size && !timers.size); await page.reload(); await page.waitForFunction(() => ready); assert.equal(await run(() => tby), 'release'); await page.click('#vLib'); assert.equal(await run(() => view), 'list'); // saved before the calendar moved
});
await step('a shape is hollow until started, half full in progress, and full when finished', async () => {
  const level = (id, full) => run(([id, full]) => { const s = art(S.entries.get(id), full), r = [...s.querySelectorAll('.fill rect')]; return r.slice(1).map(x => Math.round(x.getAttribute('y'))); }, [id, full]);
  const [want, going, seen] = [await level('Alpha'), await level('Going'), await level('Seen')]; assert.notDeepEqual(want, going); assert.notDeepEqual(going, seen); assert.deepEqual(await level('Alpha', true), seen);
  await run(() => openPerson('maker')); const p = page.locator('#people'); assert.deepEqual(await p.locator('.sblock', {hasText: 'Not started yet'}).locator('.cov b').allTextContents(), ['Alpha']); assert.deepEqual((await p.locator('.sblock').first().locator('.cov b').allTextContents()).sort(), ['Going', 'Seen']);
});
await step('boards and lists mark them too, also when they have an image', async () => {
  await run(async () => { put('scenes', 's', {name: 'S', color: 1}); for (const i of ['Alpha', 'Seen', 'Beta', 'Going']) S.entries.set(i, {...S.entries.get(i), scenes: ['s']}); const c = document.createElement('canvas'); c.width = c.height = 40; const b = await new Promise(r => c.toBlob(r)); refresh(); await attach('Beta', [new File([b], 'a.png', {type: 'image/png'})]); newList('L', ['Alpha', 'Beta', 'Seen']); openBoard('s'); });
  await page.waitForFunction(() => coverOf(S.entries.get('Beta'))); await run(() => boardsView(true)); const b = page.locator('#boards'); assert.deepEqual(await b.locator('.words.todo b').allTextContents(), ['Alpha']); assert.deepEqual(await b.locator('.wtag').allTextContents(), ['Want to get to']); assert.match(await b.locator('.blk', {has: page.locator('.wtag')}).textContent(), /Beta/);
  await run(() => { const id = [...S.lists.keys()].at(-1); S.lists.set(id, {...S.lists.get(id), look: 'covers'}); openList(id); }); assert.match(await page.locator('#lists').textContent(), /Want to get to/);
});
await step('thousands wait without slowing the page', async () => {
  await run(() => { for (let i = 0; i < 5000; i++) S.entries.set('w' + i, {title: 'w' + String(i).padStart(4, '0'), medium: 'film', status: 'want', scenes: [], files: [], createdAt: 1e6 - i, ...(i < 30 ? {planned: '2028-05-01'} : {})}); refresh(); }); await page.click('#vNext');
  assert.ok(await next.locator('.ncard').count() < 200); assert.equal(await next.locator('.hrow').count(), 12); await next.getByText(/^Show all \d+$/).click(); assert.ok(await next.locator('.hrow').count() >= 34); const n = await next.locator('.ncard').count(); await next.evaluate(d => { d.scrollTop = 1e7; }); await page.waitForFunction(n => document.querySelectorAll('#next .ncard').length > n, n);
  const top = await next.evaluate(d => d.scrollTop); await run(() => refresh()); assert.ok(Math.abs(await next.evaluate(d => d.scrollTop) - top) < 3);
});
await step('it fits a phone', async () => {
  const p = await start({viewport: {width: 375, height: 740}, isMobile: engine !== 'firefox', hasTouch: true}); await p.click('#demoBtn');
  for (const v of ['next', 'cal', 'time', 'stats']) { await p.evaluate(v => setView(v), v); assert.equal(await p.evaluate(v => [document.documentElement, $('.seg'), ...(v === 'next' ? [$('#next')] : [])].every(e => e.scrollWidth <= e.clientWidth + 1), v), true, v); }
});
assert.deepEqual(errors, []);
await browser.close();
console.log('\nAll Up next checks passed');
