// Checks thoughts and quotes: writing them from Home, Add and entries, where they show, the Notes page, search, projects, pins, moving project notes over, deleting and backups.
import {chosen} from './browser.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch(), errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const open = async () => {
  const page = await (await browser.newContext({offline: true, acceptDownloads: true, reducedMotion: 'reduce', viewport: {width: 1280, height: 800}})).newPage();
  page.setDefaultTimeout(8000); page.on('pageerror', e => errors.push(e.message));
  await page.goto(url); await page.waitForFunction(() => ready); return page;
};
const page = await open(), box = page.locator('#jotBox'), panel = page.locator('#panel'), home = page.locator('#home'), jots = page.locator('#jots'), run = (f, x) => page.evaluate(f, x), undo = () => page.click('#toast >> text=Undo');
await run(() => {
  const e = (id, creator, scenes = []) => put('entries', id, {title: id, creator, medium: 'film', status: 'done', scenes, files: [], createdAt: 1});
  put('scenes', 'noir', {name: 'Noir', color: 1, notes: ''}); e('Laura', 'Preminger', ['noir']); e('Gilda', 'Vidor'); e('Alphaville', 'Godard');
  put('projects', 'p1', {name: 'After dark', aim: '', state: 'active', sections: [{id: 's', name: '', items: [{ref: 'e:Alphaville', note: ''}]}], todo: [], no: [], createdAt: 1, touched: 1, thoughts: [{id: 'old', text: 'An old project note', ref: 'e:Alphaville', at: 1000}, {id: 'old2', text: 'Another', ref: '', at: 2000}]});
  refresh(); homeView(true);
});
const all = () => run(() => [...S.jots.values()].sort((a, b) => b.at - a.at)), last = async () => (await all())[0];
const pick = async (label, text) => { await box.getByLabel(label).fill(text); await box.locator('.opts button').first().click(); }, save = () => box.getByRole('button', {name: 'Save'}).click();

await step('notes inside projects become thoughts, with their dates', async () => {
  assert.deepEqual(await run(() => [S.projects.get('p1').thoughts, S.projects.get('p1').touched, S.jots.get('old'), S.jots.get('old2')]), [undefined, 1, {text: 'An old project note', about: ['j:p1', 'e:Alphaville'], at: 1000}, {text: 'Another', about: ['j:p1'], at: 2000}]);
  await run(() => { flush(); }); await page.waitForTimeout(400); await page.reload(); await page.waitForFunction(() => ready && S.jots.size === 2);
});
await step('a thought is typed on Home, and can be said to be about something', async () => {
  const i = home.getByLabel('What’s on your mind?'); await i.fill('Half a thought'); await run(() => { document.activeElement.blur(); homeView(true); }); assert.equal(await i.inputValue(), 'Half a thought');
  await i.fill('Cities feel like suspects'); await i.press('Enter'); assert.equal((await last()).text, 'Cities feel like suspects'); assert.equal(await i.inputValue(), ''); await undo(); assert.equal((await all()).length, 2);
  await i.fill('Cities feel like suspects'); await i.press('Enter'); await page.click('#toast >> text=Say what it’s about');
  await pick('Add what it’s about', 'alpha'); await pick('Add what it’s about', 'preminger'); await pick('Add what it’s about', 'noir'); await box.getByLabel('Not about Noir').click(); await save();
  const n = await last(); assert.equal(n.about[0], 'e:Alphaville'); assert.equal(await run(i => S.people.get(i).name, n.about[1].slice(2)), 'Preminger'); assert.equal(n.about.length, 2);
});
await step('a quote is added from its entry, with where it’s from and a comment', async () => {
  await run(() => select('entry', 'Laura')); await panel.getByText('+ Quote').click(); await save(); assert.match(await box.locator('.bad').textContent(), /Write the quote/);
  await box.getByLabel('The passage, line or lyric').fill('I shall never forget the weekend'); await box.getByLabel('Page, time or track').fill('0:01'); await box.getByLabel('What strikes you about it?').fill('It starts with the voice'); await save();
  const n = await last(); assert.deepEqual([n.from, n.where, n.say, n.about], ['Laura', '0:01', 'It starts with the voice', undefined]);
  assert.match(await panel.locator('.jot.quote small').textContent(), /^0:01, Today$/i); await panel.getByLabel('Your comment').fill('The voice comes first'); assert.equal((await last()).say, 'The voice comes first');
});
await step('they show on the page of everything they’re about', async () => {
  const has = async (t, id) => { await run(([t, id]) => select(t, id), [t, id]); return (await panel.locator('.jot .jtext').evaluateAll(l => l.map(x => x.value))); };
  assert.deepEqual(await has('entry', 'Alphaville'), ['Cities feel like suspects', 'An old project note']); assert.deepEqual(await has('person', 'preminger'), ['I shall never forget the weekend', 'Cities feel like suspects']); assert.deepEqual(await has('entry', 'Gilda'), []);
  await run(() => select('scene', 'noir')); await panel.getByText('+ Thought').click(); assert.match(await box.textContent(), /Noir/); await box.getByLabel('What’s on your mind?').fill('About the scene'); await page.keyboard.press('Control+Enter'); assert.deepEqual((await last()).about, ['s:noir']);
  await run(() => { select(null); openBoard('noir'); }); assert.equal(await page.locator('#boards .jot').count(), 1); await run(() => openPerson('preminger')); assert.equal(await page.locator('#people .jot').count(), 2);
});
await step('Add writes them too, starting from what’s open', async () => {
  await run(() => { setView('home'); select('entry', 'Gilda'); }); await page.click('#addBtn'); await page.fill('#addIn', 'Put the blame on Mame'); await page.locator('#addMedium').getByText('Quote').click();
  assert.equal(await box.getByLabel('The passage, line or lyric').inputValue(), 'Put the blame on Mame'); assert.match(await box.locator('.lwhat').textContent(), /Gilda/); await save(); assert.equal((await last()).from, 'Gilda');
  await run(() => select(null)); await page.click('#addBtn'); await page.locator('#addMedium').getByText('Quote').click(); await box.getByLabel('The passage, line or lyric').fill('From something new'); await save(); assert.match(await box.locator('.bad').textContent(), /Choose the entry/);
  await pick('Which entry is it from?', 'A new book'); await save(); assert.equal(await run(i => S.entries.get(i).title, (await last()).from), 'A new book');
});
await step('closing by accident keeps what was written', async () => {
  const n = (await all()).length; await run(() => openJot({about: []})); await box.getByLabel('What’s on your mind?').fill('Do not lose me'); await page.keyboard.press('Escape'); await page.click('#toast >> text=Keep writing');
  assert.equal(await box.getByLabel('What’s on your mind?').inputValue(), 'Do not lose me'); await page.keyboard.press('Escape'); await page.click('#toast >> text=Keep writing'); await save(); assert.equal((await all()).length, n + 1);
});
await step('a click outside closes a window, a press that slips off does not', async () => {
  for (const [open, id] of [['openJot({about: []})', '#jotBox'], ['openAdd()', '#addBox'], ['openLog()', '#logBox']]) {
    const shown = () => run(i => $(i).open, id); await run(`(() => { ${open} })()`); const r = await page.locator(id).boundingBox(); await page.mouse.move(r.x + 60, r.y + 10); await page.mouse.down(); await page.mouse.move(5, 700); await page.mouse.up(); assert.equal(await shown(), true, id);
    await page.mouse.click(5, 700); assert.equal(await shown(), false, id);
  }
});
await step('the Notes page shows all, by kind, and search narrows it', async () => {
  await page.click('#vLib'); await page.click('#vJots'); const count = () => jots.locator('.jot').count(); assert.equal(await count(), 8); assert.equal(await page.locator('#key').isVisible(), false);
  await jots.getByRole('button', {name: 'Quotes'}).click(); assert.equal(await count(), 3); await jots.getByRole('button', {name: 'Thoughts'}).click(); assert.equal(await count(), 5); await jots.getByRole('button', {name: 'Not about anything'}).click(); assert.equal(await count(), 1);
  await jots.getByRole('button', {name: 'All'}).click(); await page.fill('#search', 'gilda'); await page.waitForFunction(() => document.querySelectorAll('#jots .jot').length === 1); await page.click('#vHome'); assert.match(await home.textContent(), /Thoughts and quotes/); assert.equal(await home.locator('.jot').count(), 1); await page.fill('#search', '');
});
await step('they go into projects, suggestions and pins', async () => {
  const P = page.locator('#projects'); await run(() => { put('jots', 'q1', {text: 'Sometimes reality is too complex', from: 'Alphaville', where: '', say: '', at: 5}); refresh(); openProject('p1'); }); assert.equal(await P.locator('.jot').count(), 2);
  assert.match(await P.locator('.idea', {hasText: 'Sometimes reality'}).textContent(), /From Alphaville/); await P.getByLabel(/^Add “Sometimes/).click(); assert.ok(await run(() => projHas(S.projects.get('p1'), 'n:q1'))); assert.match(await P.locator('.prj', {hasText: 'Sometimes'}).textContent(), /Quote\. Alphaville/);
  await P.getByLabel('Write a note').fill('Half written'); await P.getByLabel('Add a question or a task').fill('Tick me'); await P.getByLabel('Add a question or a task').press('Enter'); assert.equal(await P.getByLabel('Write a note').inputValue(), 'Half written'); await P.getByText('Add note').click(); assert.deepEqual((await last()).about, ['j:p1']); assert.equal(await P.getByLabel('Write a note').inputValue(), '');
  await P.locator('.jot').first().getByLabel('Pin this thought').click(); await page.click('#vHome'); assert.match(await home.locator('.pinc').textContent(), /Half written.*Thought\. After dark/); await home.locator('.pinc .go').click(); assert.equal(await box.getByLabel('What’s on your mind?').inputValue(), 'Half written'); await page.keyboard.press('Escape');
});
await step('merging persons moves thoughts along', async () => {
  const at = () => run(() => jotsOf(whoHas('vidor')).length); assert.equal(await at(), 0); await run(() => changePerson('preminger', 'Vidor')); assert.equal(await at(), 1); await undo(); assert.equal(await at(), 0); assert.equal(await run(() => jotsOf(whoHas('preminger')).length), 1);
});
await step('deleting an entry takes its quotes, not thoughts about it, and undo brings them back', async () => {
  const n = (await all()).length; await run(() => delEntry('Alphaville')); assert.equal((await all()).length, n - 1); assert.ok(await run(() => S.jots.has('old'))); await undo(); assert.equal((await all()).length, n); assert.equal(await run(() => jotsOf('e:Alphaville').length), 3);
  await run(() => { bsel.clear(); ['Laura', 'Gilda'].forEach(i => bsel.add(i)); select('bulk', 'all'); }); const del = panel.getByRole('button', {name: /^Delete/}).last(); await del.click(); if (await del.isVisible().catch(() => false)) await del.click(); assert.equal((await all()).length, n - 2); await undo(); assert.equal((await all()).length, n);
  await run(() => setView('jots')); await jots.getByLabel('Delete this quote').first().click(); assert.equal((await all()).length, n - 1); await undo(); assert.equal((await all()).length, n);
  assert.doesNotMatch(await run(() => JSON.stringify([...S.activity.values()])), /Half written|Put the blame/);
});
await step('backups carry them, and one with notes inside projects still loads', async () => {
  const same = () => JSON.stringify([...S.jots].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([i, n]) => [i, n.text, n.about, n.from, n.where, n.say, n.at])), want = await run(same);
  assert.match(await run(() => asText()), /THOUGHTS AND QUOTES[\s\S]*from Laura, 0:01\n {2}“I shall never forget the weekend”\n {4}The voice comes first/);
  const d = await run(() => JSON.parse(JSON.stringify(asData()))), old = structuredClone(d); delete old.jots; old.projects[0].thoughts = [{id: 'z', text: 'From an old backup', ref: 'e:Laura', at: 7}];
  const other = await open(); await other.evaluate(async d => { res = {d, zip: null}; await restore(true); }, d); assert.equal(await other.evaluate(same), want);
  await other.evaluate(async d => { res = {d, zip: null}; await restore(true); }, old); assert.deepEqual(await other.evaluate(() => [...S.jots]), [['z', {text: 'From an old backup', about: ['j:p1', 'e:Laura'], at: 7}]]);
  await other.evaluate(async d => { await startOver(); put('people', 'mine', {name: 'Preminger', notes: 'x', added: true}); refresh(); res = {d, zip: null}; await restore(false); }, d); assert.equal(await other.evaluate(() => jotsOf('p:mine').length), 1); await other.context().close();
});
await step('10,000 of them stay quick', async () => {
  const ms = await run(() => { for (let i = 0; i < 10000; i++) S.jots.set('m' + i, {text: 'Thought number ' + i, about: i % 2 ? ['e:Laura'] : [], at: i}); jotMemo = null; const T = f => { const t = performance.now(); f(); return Math.round(performance.now() - t); }; return {page: T(() => { setView('jots'); jotsView(true); }), entry: T(() => select('entry', 'Laura')), refresh: T(() => refresh()), project: T(() => openProject('p1'))}; });
  console.log('    ' + Object.entries(ms).map(([k, v]) => `${k} ${v} ms`).join(', ')); assert.ok(Object.values(ms).every(x => x < 500));
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All note checks passed.');
