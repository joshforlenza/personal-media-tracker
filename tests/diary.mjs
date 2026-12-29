// Checks the Diary: what it lists, logging, editing and removing a time, ratings, long diaries, keyboard and phone.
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
const page = await start(), run = (f, a) => page.evaluate(f, a), diary = page.locator('#diary'), box = page.locator('#logBox'), panel = page.locator('#panel');
const undo = () => page.click('#toast >> text=Undo'), e = id => run(id => S.entries.get(id), id), log = id => run(id => logOf(S.entries.get(id)), id);
const row = t => diary.locator('.drow').filter({has: page.getByRole('button', {name: t, exact: true})});
const lines = () => diary.locator('.drow').evaluateAll(l => l.map(r => [r.querySelector('.dday b')?.textContent || '', r.querySelector('.go').textContent, r.querySelector('.dagain')?.textContent || '', r.querySelector('.drate')?.textContent || ''].join('|')));
const months = () => diary.locator('.dmonth h3').allTextContents(), year = y => diary.locator('.dyears button', {hasText: y}).click();
const rate = n => box.getByLabel('Rating this time').fill(String(n));

await run(() => {
  const add = (id, x) => put('entries', id, {title: id, creator: '', medium: 'film', status: 'done', scenes: [], files: [], createdAt: 1, ...x});
  add('Thrice', {creator: 'Someone', rating: '4', ...withLog({}, [{date: '2028-03-02', rating: '4', note: 'Best yet'}, {date: '2027-12-31', rating: '2.5'}, {date: '2028-3-02'}])});
  add('Old', {finished: '2028-03-02', rating: '3'}); add('Loose', {finished: '2028-03'}); add('Impossible', {finished: '2028-02-31'}); add('Yearly', {finished: '2028'}); add('Undated', {}); add('Broken', {log: [{date: 'soon'}]});
  add('Book', {medium: 'book', finished: '2027-06-01'}); add('Plan', {status: 'want', planned: '2028-03-20'}); add('Idle', {status: 'want'});
  put('tray', 't', {items: [{id: 'tr', title: 'Trayed', creator: 'Tray Person', medium: 'book', status: 'want'}]}); refresh();
});
await page.click('#vDiary');

await step('it lists every dated time, the newest first, by month and day', async () => {
  assert.deepEqual(await diary.locator('.dyears button').allTextContents(), ['2028 6', '2027 2']); assert.deepEqual(await months(), ['March 2028 4', 'February 2028 1', 'Sometime in 2028 1']);
  assert.deepEqual(await lines(), ['2|Thrice|3rd time|', '|Thrice|2nd time|★★★★', '|Old||★★★', '|Loose||', '|Impossible||', '|Yearly||']);
  await year('2027'); assert.deepEqual(await lines(), ['31|Thrice||★★½', '1|Book||']); assert.equal(await diary.locator('.dyears [aria-pressed=true]').textContent(), '2027 2');
});
await step('filters, search and views apply, and it says when nothing is left', async () => {
  await page.click('#key [data-m=book]'); assert.deepEqual(await lines(), ['1|Book||']); await page.click('#key [data-m=book]'); await page.fill('#search', 'someone'); assert.equal((await lines()).length, 1);
  await page.fill('#search', 'zzz'); assert.match(await diary.textContent(), /Nothing matches your search and filters/); await page.fill('#search', '');
  await run(() => setLens('want')); assert.match(await diary.textContent(), /Nothing in this view has a date/); await run(() => setLens('mine')); await year('2028');
});
await step('it finds finished entries that still need a date', async () => {
  await run(() => { tby = 'release'; }); await diary.getByText('2 finished entries without a date').click(); assert.match(await panel.textContent(), /Finished, but no date/); await panel.getByLabel('Date for Undated').fill('2026'); await page.waitForFunction(() => S.entries.get('Undated').finished === '2026');
  await panel.getByText('Close').click(); assert.match(await diary.textContent(), /1 finished entry without a date/); assert.ok((await diary.locator('.dyears').textContent()).includes('2026 1'));
});
await step('Calendar opens the month, at the year being read', async () => {
  await year('2027'); await diary.getByText('Calendar').click(); assert.deepEqual(await run(() => [view, tby, mAt]), ['time', 'month', '2027-12']); await page.click('#vDiary'); await year('2028'); await diary.getByText('Calendar').click(); assert.equal(await run(() => mAt), '2028-03'); await page.click('#vDiary');
});
await step('logging again keeps earlier times, marks it finished and clears the plan', async () => {
  await diary.getByText('Log something').click(); await box.getByLabel('What did you finish?').fill('Thri'); await box.locator('.opts button').first().click(); assert.match(await box.textContent(), /You finished this 3 times before, last on 2 Mar 2028\./);
  await rate(5); await box.getByLabel('Notes about this time').fill('Once more\nwith friends'); await box.getByText('Log it').click();
  assert.deepEqual((await log('Thrice')).at(-1), {date: '2028-03-14', rating: '5', note: 'Once more\nwith friends'}); assert.equal((await log('Thrice')).length, 4); assert.equal((await e('Thrice')).finished, '2028-03-14'); assert.equal((await e('Thrice')).rating, '5');
  assert.equal((await lines())[0], '14|Thrice|4th time|★★★★★'); await undo(); assert.equal((await log('Thrice')).length, 3); assert.equal((await e('Thrice')).rating, '4');
  await run(() => openLog('Plan')); await box.getByText('Yesterday').click(); await box.getByText('Log it').click(); assert.deepEqual(await run(() => { const p = S.entries.get('Plan'); return [p.status, p.planned, p.finished]; }), ['done', '', '2028-03-13']); await undo(); assert.deepEqual(await run(() => { const p = S.entries.get('Plan'); return [p.status, p.planned, p.finished || '']; }), ['want', '2028-03-20', '']);
});
await step('something new, or from the tray, is added and logged at once', async () => {
  const n = await run(() => S.entries.size); await diary.getByText('Log something').click(); await box.getByLabel('What did you finish?').fill('<b>New</b>'); await page.keyboard.press('Enter');
  await box.getByRole('group', {name: 'Medium'}).getByText('Music').click(); await box.getByLabel('Add a person').fill('Neu!; Someone'); await box.getByText('Log it').click();
  const made = await run(() => [...S.entries].at(-1)); assert.deepEqual([made[1].title, made[1].medium, made[1].creator, made[1].status, made[1].finished], ['<b>New</b>', 'music', 'Neu!; Someone', 'done', '2028-03-14']); assert.equal(await diary.locator('b b, .go b').count(), 0);
  await undo(); assert.equal(await run(() => S.entries.size), n);
  await diary.getByText('Log something').click(); await box.getByLabel('What did you finish?').fill('tray person'); await box.getByText('Trayed').click(); await box.getByText('Log it').click(); assert.equal((await e('tr')).finished, '2028-03-14'); assert.equal(await run(() => trayItems().length), 0);
  await undo(); assert.equal(await e('tr'), undefined); assert.deepEqual(await run(() => trayItems().map(x => [x.id, x.status, x.finished || '', (x.log || []).length])), [['tr', 'want', '', 0]]);
});
await step('it explains what’s missing or can’t be a date', async () => {
  await diary.getByText('Log something').click(); await box.getByText('Log it').click(); assert.match(await box.textContent(), /Choose something from the list/); await box.getByLabel('What did you finish?').fill('Idle'); await page.keyboard.press('Enter');
  const d = box.getByLabel('Date finished'); for (const [v, t] of [['soon', /Use a year/], ['', /Use a year/], ['2028-03-15', /still to come/], ['2029', /still to come/]]) { await d.fill(v); await box.getByText('Log it').click(); assert.match(await box.textContent(), t); }
  await d.fill('2019-05'); await box.getByText('Log it').click(); assert.equal((await e('Idle')).finished, '2019-05'); assert.deepEqual(await months(), ['May 2019 1']); await undo(); await year('2028'); // the page goes to the year just logged
});
await step('a line opens its own time to change or remove', async () => {
  await row('Thrice').nth(1).locator('.dmain p').click(); assert.equal(await box.locator('h2').textContent(), 'Edit this time'); assert.equal(await box.getByLabel('Notes about this time').inputValue(), 'Best yet'); assert.equal(await box.getByLabel('Rating this time').inputValue(), '4');
  await box.getByLabel('Notes about this time').fill('Still the best'); await box.getByLabel('Date finished').fill('2028-03-01'); await box.getByText('Save').click();
  assert.deepEqual(await log('Thrice'), [{date: '2028-03-01', rating: '4', note: 'Still the best'}, {date: '2027-12-31', rating: '2.5'}, {date: '2028-3-02'}]); await undo(); assert.equal((await log('Thrice'))[0].note, 'Best yet');
  await row('Old').getByLabel(/^Edit Old/).click(); await box.getByText('Remove this time').click(); assert.deepEqual([(await log('Old')).length, (await e('Old')).finished, await row('Old').count()], [0, '', 0]); await undo(); assert.equal(await row('Old').count(), 1); assert.equal((await e('Old')).finished, '2028-03-02');
  await run(() => openLog('Old', 0)); await run(() => put('entries', 'Old', withLog(S.entries.get('Old'), [{date: '2020'}]))); await box.getByText('Save').click(); assert.match(await page.textContent('#toast'), /changed somewhere else/); assert.equal((await e('Old')).finished, '2020'); await run(() => { put('entries', 'Old', withLog(S.entries.get('Old'), [{date: '2028-03-02'}])); refresh(); });
});
await step('the entry’s rating follows the latest time rated, unless it was set by hand since', async () => {
  const after = (entry, log, i) => run(([x, l, i]) => rateAfter(x, l, i), [entry, log, i]), d = (date, rating) => ({date, ...(rating ? {rating} : {})});
  assert.equal(await after({rating: '3', log: [d('2020', '3')]}, [d('2020', '3'), d('2021', '5')], 1), '5'); assert.equal(await after({rating: '5', log: [d('2021', '5')]}, [d('2021', '5'), d('2020', '1')], 1), '5'); // an earlier time added later
  assert.equal(await after({rating: '4', log: [d('2021')]}, [d('2021'), d('2020', '1')], 1), '4'); assert.equal(await after({log: [d('2021')]}, [d('2021'), d('2020', '1')], 1), '1'); assert.equal(await after({rating: '3', log: [d('2020', '3'), d('2021')]}, [d('2020', '4'), d('2021')], 0), '4'); assert.equal(await after({rating: '3', log: [d('2020', '3')]}, [d('2020')], 0), '3');
  await run(() => { put('entries', 'Thrice', {...S.entries.get('Thrice'), rating: '1'}); refresh(); openLog('Thrice', 0); }); await box.getByLabel('Notes about this time').fill('Only the note'); await box.getByText('Save').click(); assert.equal((await e('Thrice')).rating, '1'); await undo();
  await run(() => select('entry', 'Thrice')); await panel.getByLabel('Rating that time').nth(1).selectOption('3.5'); assert.equal((await e('Thrice')).rating, '3.5'); assert.equal(await panel.getByLabel('Rating', {exact: true}).inputValue(), '3.5'); await run(() => select(null));
});
await step('Finished today offers a note', async () => {
  await run(() => { setView('home'); finishToday('Idle'); }); await page.click('#toast >> text=Add a note'); assert.equal(await box.locator('h2').textContent(), 'Edit this time'); await box.getByLabel('Notes about this time').fill('At last'); await box.getByText('Save').click();
  assert.deepEqual(await log('Idle'), [{date: '2028-03-14', note: 'At last'}]); await run(() => toast('Other.', () => {})); assert.equal(await page.isVisible('#toastAlso'), false); await page.locator('#home').getByText('Open the diary').click(); assert.equal((await lines())[0], '14|Idle||');
});
await step('it works from the keyboard and gives focus back', async () => {
  await diary.getByText('Log something').focus(); await page.keyboard.press('Enter'); assert.equal(await run(() => document.activeElement.getAttribute('aria-label')), 'What did you finish?'); await run(() => select('entry', 'Old')); await page.keyboard.press('Escape'); assert.equal(await box.isVisible(), false); assert.equal(await panel.isVisible(), true); await run(() => select(null)); // Escape closes only the window
  await row('Idle').getByLabel(/^Edit Idle/).focus(); await page.keyboard.press('Enter'); await box.getByLabel('Rating this time').focus(); await page.keyboard.press('ArrowRight'); await box.getByText('Save').focus(); await page.keyboard.press('Enter');
  assert.equal((await log('Idle'))[0].rating, '0.5'); await page.waitForFunction(() => /^Edit Idle/.test(document.activeElement.getAttribute('aria-label') || ''));
});
await step('it’s all there after a reload, and in a backup', async () => {
  await page.waitForFunction(() => !queue.size && !running.size && !timers.size); await page.reload(); await page.waitForFunction(() => ready); assert.deepEqual(await log('Idle'), [{date: '2028-03-14', rating: '0.5', note: 'At last'}]); assert.equal(await run(() => asData().entries.find(x => x.title === 'Idle').log[0].note), 'At last');
});
await step('a year with thousands draws only what’s near, and the rest on the way', async () => {
  await run(() => { for (let i = 0; i < 4000; i++) S.entries.set('m' + i, {title: 'm' + String(i).padStart(4, '0'), medium: 'film', status: 'done', scenes: [], files: [], finished: i < 2000 ? '2024' : `2024-0${1 + i % 9}-1${i % 10}`}); refresh(); }); await page.click('#vDiary'); await year('2024');
  assert.ok(await diary.locator('.drow').count() < 400); await diary.evaluate(d => { d.scrollTop = 1e7; }); await page.waitForFunction(() => [...document.querySelectorAll('#diary .go')].at(-1)?.textContent === 'm1999'); assert.ok(await diary.locator('.drow').count() < 800);
  const top = await diary.evaluate(d => d.scrollTop); await run(() => refresh()); assert.ok(Math.abs(await diary.evaluate(d => d.scrollTop) - top) < 3); assert.equal(await diary.locator('.go').last().textContent(), 'm1999');
});
await step('it fits a phone', async () => {
  const p = await start({viewport: {width: 375, height: 740}, isMobile: engine !== 'firefox', hasTouch: true}); await p.click('#demoBtn'); await p.click('#vDiary');
  const fits = s => p.evaluate(s => [document.documentElement, ...s.map(s => document.querySelector(s))].every(e => e.scrollWidth <= e.clientWidth + 1), s); assert.equal(await fits(['.seg', '#diary']), true); await p.locator('#diary').getByText('Log something').click(); assert.equal(await fits(['#logBox']), true);
  assert.ok(await p.evaluate(() => document.querySelector('#logBox').getBoundingClientRect().bottom <= innerHeight));
});
assert.deepEqual(errors, []);
await browser.close();
console.log('\nAll diary checks passed');
