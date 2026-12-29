// Checks the month view: which day things land on, loose dates, views, planning, dragging, keyboard and phone.
import {chosen, engine} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
// The clock is fixed so that "today" is Tuesday 14 March 2028, in a leap year
const open = async (options = {}) => {
  const page = await (await browser.newContext({offline: true, reducedMotion: 'reduce', locale: 'en-GB', viewport: {width: 1280, height: 900}, ...options})).newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  await page.clock.setFixedTime(new Date(2028, 2, 14, 12));
  await page.goto(url);
  await page.waitForFunction(() => ready);
  return page;
};
const seed = p => p.evaluate(() => {
  const add = (id, x) => put('entries', id, {title: id, medium: 'film', status: 'done', scenes: [], files: [], createdAt: 1, ...x});
  add('Twice', withLog({}, [{date: '2028-03-02'}, {date: '2028-3-9'}, {date: '2027-12-31'}]));
  add('Leap', {finished: '2028-02-29'}); add('Impossible', {finished: '2028-02-31'});
  add('Loose', {finished: '2028-03'}); add('Yearly', {finished: '2028'});
  for (let i = 0; i < 6; i++) add('Busy ' + i, {finished: '2028-03-05'});
  add('Plan', {status: 'want', planned: '2028-03-20'}); add('Someday', {status: 'want', planned: '2028-03'}); add('Idle', {status: 'want'});
  put('tray', 't', {items: [{id: 'tr', title: 'Trayed', medium: 'book', status: 'want'}]});
  refresh();
});
const page = await open();
await seed(page);
const time = page.locator('#time'), panel = page.locator('#panel');
const day = (d, p = page) => p.locator('#time .day', {has: p.locator(`[data-k="d${d}"]`)});
const on = async (d, p = page) => (await day(d, p).locator('.mi').evaluateAll(l => l.map(b => b.getAttribute('aria-label'))));
const planned = (id, p = page) => p.evaluate(id => S.entries.get(id).planned || '', id);
const undo = () => page.click('#toast >> text=Undo');
const go = m => page.evaluate(m => goMonth(m), m);

await step('Home links to this month, with each finish on its own day', async () => {
  await page.locator('#home').getByText('See the month').click();
  assert.equal(await page.getAttribute('#tMon', 'aria-pressed'), 'true');
  assert.equal(await page.locator('#tZoom').isVisible(), false);
  assert.deepEqual(await on('2028-03-02'), ['Twice, finished']);
  assert.deepEqual(await on('2028-03-09'), ['Twice, finished']);
  assert.match(await time.locator('.mhead').textContent(), /9 finished, 2 planned/);
  assert.equal(await time.locator('.day.now .num').textContent(), '14');
});
await step('loose dates sit above the grid, and year-only ones in a list', async () => {
  assert.deepEqual(await time.locator('.loose .mi').evaluateAll(l => l.map(b => b.getAttribute('aria-label'))), ['Loose, finished', 'Someday, planned']);
  await time.getByText('1 entry dated only 2028').click();
  assert.match(await panel.textContent(), /Yearly/);
  await panel.getByText('Close').click();
});
await step('weeks start on the right day, and February has its leap day', async () => {
  assert.equal(await time.locator('.wk').first().textContent(), 'Mon');
  const column = await page.evaluate(() => { const c = [...document.querySelectorAll('#time .days > *')]; return c.findIndex(x => x.querySelector?.('.num')) % 7; });
  assert.equal(column, 2); // 1 March 2028 is a Wednesday
  await time.getByLabel('Previous month').click();
  assert.equal(await time.locator('.day').count(), 29);
  assert.deepEqual(await on('2028-02-29'), ['Leap, finished']);
  assert.match(await time.locator('.loose').textContent(), /Impossible/);
  await go('2027-02'); assert.equal(await time.locator('.day').count(), 28);
  await time.getByText('Today', {exact: true}).click();
  const us = await open({locale: 'en-US'}); await seed(us); await us.evaluate(() => showMonth());
  assert.equal(await us.locator('#time .wk').first().textContent(), 'Sun');
});
await step('the month list jumps to months with something in them', async () => {
  const jump = time.getByLabel('Month', {exact: true});
  assert.deepEqual(await jump.locator('option').allTextContents(), ['March 2028 (11)', 'February 2028 (2)', 'December 2027 (1)']);
  await jump.selectOption('2027-12');
  assert.deepEqual(await on('2027-12-31'), ['Twice, finished']);
  await time.getByLabel('Next month').click();
  assert.match(await time.textContent(), /Nothing this month/);
  await go('2028-03');
});
await step('a busy day shows three and opens the rest', async () => {
  assert.equal((await on('2028-03-05')).length, 3);
  await day('2028-03-05').getByText('3 more').click();
  assert.equal(await panel.locator('.conn').count(), 6);
  assert.equal(await panel.getByLabel('Plan something').count(), 0); // the day has passed
});
await step('My map shows plans; other views and filters still apply', async () => {
  assert.equal(await page.evaluate(() => lens), 'mine');
  assert.deepEqual(await on('2028-03-20'), ['Plan, planned']);
  await page.fill('#search', 'twice');
  assert.deepEqual(await on('2028-03-20'), []);
  assert.deepEqual(await on('2028-03-02'), ['Twice, finished']);
  await page.fill('#search', '');
  await page.evaluate(() => setLens('want'));
  assert.deepEqual([await on('2028-03-02'), await on('2028-03-20')], [[], ['Plan, planned']]);
  await page.evaluate(() => setLens('mine'));
});
await step('planning for a day, from the index, the tray or a new title', async () => {
  await day('2028-03-22').click({position: {x: 60, y: 90}});
  assert.match(await panel.textContent(), /Wednesday,? 22 March 2028/);
  const plan = async t => { await panel.getByLabel('Plan something').fill(t); await panel.getByLabel('Plan something').press('Enter'); };
  await plan('Idle'); await plan('Trayed'); await plan('Brand new');
  assert.deepEqual(await on('2028-03-22'), ['Brand new, planned', 'Idle, planned', 'Trayed, planned']);
  assert.equal(await panel.locator('.conn').count(), 3);
  await undo();
  assert.deepEqual(await on('2028-03-22'), ['Idle, planned', 'Trayed, planned']);
  assert.equal(await panel.locator('.conn').count(), 2);
  assert.equal(await planned('Idle'), '2028-03-22');
  await panel.getByText('Close').click();
});
await step('a plan can be dragged forward but not into the past, and finished things stay put', async () => {
  await day('2028-03-20').locator('.mi').dragTo(day('2028-03-25'));
  assert.equal(await planned('Plan'), '2028-03-25');
  await undo();
  assert.equal(await planned('Plan'), '2028-03-20');
  await day('2028-03-20').locator('.mi').dragTo(day('2028-03-10'));
  assert.equal(await planned('Plan'), '2028-03-20');
  await day('2028-03-02').locator('.mi').dragTo(day('2028-03-25'));
  assert.deepEqual(await page.evaluate(() => dates(S.entries.get('Twice')).sort()), ['2027-12-31', '2028-03-02', '2028-3-9']);
  // The last week can be scrolled clear of the add bar
  assert.equal(await page.evaluate(() => { const b = $('#time'); b.scrollTop = 1e6; const c = document.querySelector('[data-k="d2028-03-30"]').closest('.day').getBoundingClientRect(), a = $('#add').getBoundingClientRect(); b.scrollTop = 0; return c.bottom <= a.top; }), true);
  await time.locator('.loose .planned').dragTo(day('2028-03-16'));
  assert.equal(await planned('Someday'), '2028-03-16');
  assert.equal(await page.evaluate(() => $('#main').classList.contains('planning')), false);
});
await step('the keyboard moves by day, week and month', async () => {
  const at = () => page.evaluate(() => document.activeElement.dataset.k);
  await page.focus('[data-k="d2028-03-14"]');
  await page.keyboard.press('ArrowRight'); assert.equal(await at(), 'd2028-03-15');
  await page.keyboard.press('ArrowDown'); assert.equal(await at(), 'd2028-03-22');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); assert.equal(await at(), 'd2028-04-05');
  await go('2028-01'); await page.focus('[data-k="d2028-01-01"]'); await page.keyboard.press('ArrowLeft'); assert.equal(await at(), 'd2027-12-31');
  await go('2028-01'); await page.focus('[data-k="d2028-01-01"]'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowDown'); assert.equal(await at(), 'd2028-01-01');
  await page.evaluate(() => goDay('2028-01-31')); await page.keyboard.press('PageDown'); assert.equal(await at(), 'd2028-02-29');
  await page.keyboard.press('Enter'); assert.match(await panel.textContent(), /29 February 2028/);
  await panel.getByText('Close').click();
});
await step('the choice is remembered, and the other two still work', async () => {
  await page.waitForFunction(() => !queue.size && !running.size); await page.reload(); await page.waitForFunction(() => ready);
  await page.click('#vTime');
  assert.equal(await time.locator('.cal').count(), 1);
  await page.click('#tFin');
  assert.equal(await time.locator('.cal').count(), 0); assert.ok(await time.locator('g.node').count() > 5); assert.equal(await page.locator('#tZoom').isVisible(), true);
});
await step('on a phone, a day opens under the grid', async () => {
  const phone = await open({viewport: {width: 375, height: 740}, isMobile: true, hasTouch: true});
  await seed(phone); await phone.evaluate(() => showMonth());
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth && $('#time').scrollWidth <= $('#time').clientWidth), true);
  assert.equal(await phone.locator('#time .day .mi').count(), 0);
  assert.match(await day('2028-03-05', phone).textContent(), /\+2/);
  await phone.locator('[data-k="d2028-03-20"]').click();
  assert.match(await phone.textContent('.dlist'), /Plan/);
  const [list, bar] = await Promise.all(['.dlist', '#add'].map(s => phone.locator(s).boundingBox()));
  assert.ok(list.y + list.height <= bar.y, 'the list is clear of the add bar');
  await phone.locator('.dlist').getByLabel('Plan something').fill('Idle'); await phone.locator('.dlist').getByLabel('Plan something').press('Enter');
  assert.equal(await planned('Idle', phone), '2028-03-20');
  assert.equal(await phone.locator('.dlist .conn').count(), 2);
  assert.equal(await phone.locator('#panel').isVisible(), false);
});
await step('5,000 entries', async () => {
  const fresh = await open();
  const ms = await fresh.evaluate(() => {
    for (let i = 0; i < 5000; i++) S.entries.set('e' + i, {title: 'Entry ' + i, medium: 'film', status: 'done', scenes: [], files: [], finished: `20${two(10 + i % 19)}-${two(1 + i % 12)}-${two(1 + i % 28)}`});
    setLens('all'); const t = performance.now(); showMonth(); return Math.round(performance.now() - t);
  });
  console.log(`    open ${ms} ms`);
  assert.ok(ms < 1000);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All month checks passed.');
