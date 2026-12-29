// Checks mentions: typing @ to name something, the links, Mentioned in, and what happens when things are renamed, merged, deleted, backed up.
import {chosen} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch(), errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const open = async () => {
  const page = await (await browser.newContext({offline: true, acceptDownloads: true, reducedMotion: 'reduce', viewport: {width: 1280, height: 800}})).newPage();
  page.setDefaultTimeout(8000); page.on('pageerror', e => errors.push(e.message));
  await page.goto(url); await page.waitForFunction(() => ready); return page;
};
const page = await open(), panel = page.locator('#panel'), run = (f, x) => page.evaluate(f, x), undo = () => page.click('#toast >> text=Undo'), key = k => page.keyboard.press(k);
await run(() => {
  const e = (id, title, creator, x = {}) => put('entries', id, {title, creator, medium: 'film', status: 'done', scenes: [], files: [], createdAt: 1, ...x});
  put('scenes', 'noir', {name: 'Noir', color: 1, notes: ''}); e('laura', 'Laura', 'Otto Preminger'); e('gilda', 'Gilda', 'Charles Vidor'); e('her', 'Her', 'Spike Jonze'); e('alp', 'Alphaville', 'Jean-Luc Godard', {log: [{date: '2024-05-01'}], finished: '2024-05-01'});
  put('projects', 'p1', {name: 'After dark', aim: '', state: 'active', sections: [{id: 's', name: '', items: []}], todo: [], no: [], createdAt: 1, touched: 1}); refresh();
});
const notes = panel.locator('.notes'), links = l => l.locator('.mlink').allTextContents(), menu = page.locator('.mopts:visible');
const type = async (l, t) => { await l.focus(); await key('ControlOrMeta+a'); await key('Delete'); await l.pressSequentially(t); };

await step('@ and a name writes the name, which becomes a link', async () => {
  await run(() => select('entry', 'laura')); await type(notes, 'mail me@gil'); assert.equal(await menu.count(), 0); await type(notes, 'Like @gil'); assert.match(await menu.textContent(), /Gilda.*Film, Charles Vidor/);
  await key('Enter'); assert.equal(await notes.inputValue(), 'Like Gilda '); await notes.pressSequentially('and @pre'); await key('ArrowDown'); await key('Tab'); assert.equal(await notes.inputValue(), 'Like Gilda and Otto Preminger '); await notes.pressSequentially('in @noi'); await menu.getByText('Noir').click(); await notes.pressSequentially('for @after'); await key('Enter');
  assert.deepEqual(await run(() => S.entries.get('laura').ment.map(m => [m.t, m.r[0]])), [['Gilda', 'e'], ['Otto Preminger', 'p'], ['Noir', 's'], ['After dark', 'j']]);
  await notes.blur(); assert.deepEqual(await links(panel), ['Gilda', 'Otto Preminger', 'Noir', 'After dark']); await panel.locator('.mlink').first().click(); assert.equal(await run(() => sel.id), 'gilda');
});
await step('Escape only closes the list, and typing on ignores it', async () => {
  await type(notes, 'See @her'); await key('Escape'); assert.equal(await menu.count(), 0); assert.equal(await run(() => sel?.id), 'gilda'); await notes.pressSequentially('e'); assert.equal(await menu.count(), 0); await type(notes, 'At @her majesty'); assert.equal(await menu.count(), 0); assert.equal(await run(() => S.entries.get('gilda').ment), undefined);
});
await step('the right name stays linked while the text around it changes', async () => {
  await type(notes, 'Her voice, as in @her'); await key('Enter'); await run(() => { const n = $('#panel .notes'); n.setSelectionRange(0, 0); }); await notes.pressSequentially('Her face. '); await notes.blur();
  const at = () => run(() => { const e = S.entries.get('gilda'); return mentAt(e.notes, e.ment, 'notes').map(x => x.at); }); assert.deepEqual(await at(), [27]); assert.equal(await run(() => S.entries.get('gilda').notes.slice(27)), 'Her ');
  await run(() => { const e = S.entries.get('gilda'); put('entries', 'gilda', {...e, notes: 'X. ' + e.notes}); }); assert.deepEqual(await at(), [30]);
  await run(() => { renderPanel(); }); await notes.focus(); await key('ControlOrMeta+End'); await key('Backspace'); await key('Backspace'); assert.equal(await run(() => S.entries.get('gilda').ment), undefined); await notes.pressSequentially('r'); assert.equal(await run(() => S.entries.get('gilda').ment.length), 1);
});
await step('a click beside a link edits there, with the browser’s undo intact', async () => {
  await type(notes, '@laura'); await key('Enter'); await notes.pressSequentially('is where it starts'); await notes.blur(); const b = await panel.locator('.mview').boundingBox(), l = await panel.locator('.mlink').boundingBox();
  await page.mouse.click(l.x + l.width + 30, l.y + l.height / 2); const at = await run(() => [document.activeElement.className, document.activeElement.selectionStart]); assert.match(at[0], /notes/); assert.ok(at[1] > 5 && at[1] < 15, String(at[1])); assert.equal(await panel.locator('.mview').isVisible(), false);
  assert.ok(b.height > 0); await type(notes, 'So @gil'); await key('Enter'); await key('ControlOrMeta+z'); assert.doesNotMatch(await notes.inputValue(), /Gilda/);
});
await step('Mentioned in shows the sentence, and can connect the two', async () => {
  await run(() => { const n = 'First one. It rhymes with Gilda all the way! Then more.'; put('entries', 'laura', {...S.entries.get('laura'), notes: n, ment: [{f: 'notes', t: 'Gilda', r: 'e:gilda', i: 26}]}); refresh(); select('entry', 'gilda'); });
  const row = panel.locator('.mrow'); assert.equal(await row.locator('p').textContent(), 'It rhymes with Gilda all the way!'); assert.match(await row.locator('small').textContent(), /Laura, Notes/);
  await row.getByText('Connect').click(); assert.equal(await run(() => endLinks('gilda').length), 1); assert.equal(await row.getByText('Connect').count(), 0); await undo(); assert.equal(await run(() => endLinks('gilda').length), 0); assert.equal(await row.getByText('Connect').count(), 1);
  await run(() => { put('entries', 'laura', {...S.entries.get('laura'), notes: 'By Otto Preminger', ment: [{f: 'notes', t: 'Otto Preminger', r: whoRef('otto preminger'), i: 3}]}); refresh(); openPerson('otto preminger'); }); assert.equal(await page.locator('#people .mrow').count(), 1); assert.equal(await page.locator('#people .mrow').getByText('Connect').count(), 0);
});
await step('it works in thoughts, Diary notes, to-dos, scenes and persons', async () => {
  await page.click('#vHome'); const q = page.locator('#home .quick input'); await q.pressSequentially('Try @alph'); await key('Enter'); assert.equal(await run(() => S.jots.size), 0); await key('Enter'); assert.deepEqual(await run(() => [...S.jots.values()][0].ment), [{f: 'text', t: 'Alphaville', r: 'e:alp', i: 4}]);
  await q.fill('Alphaville again'); await key('Enter'); assert.equal(await run(() => [...S.jots.values()].filter(n => n.ment).length), 1);
  await run(() => openLog('alp', 0)); const box = page.locator('#logBox'); await box.getByLabel('Notes about this time').pressSequentially('Like @laura'); await key('Escape'); assert.equal(await run(() => logBox.open), true); await box.getByLabel('Notes about this time').fill(''); await box.getByLabel('Notes about this time').pressSequentially('Like @laura'); await key('Enter'); await box.getByRole('button', {name: 'Save'}).click();
  assert.equal(await run(() => S.entries.get('alp').log[0].ment[0].r), 'e:laura'); await page.click('#vDiary'); await page.locator('#diary .mlink').click(); assert.equal(await run(() => sel.id), 'laura'); assert.match(await panel.locator('.ments').textContent(), /Alphaville, Diary, May 1, 2024/);
  await run(() => select('entry', 'alp')); assert.deepEqual(await links(panel.locator('.dia')), ['Laura']); await panel.getByLabel('Rating that time').selectOption('4'); assert.equal(await run(() => S.entries.get('alp').log[0].ment.length), 1);
  await run(() => { select(null); openProject('p1'); }); const P = page.locator('#projects'), t = P.getByLabel('Add a question or a task'); await t.pressSequentially('Rewatch @gild'); await key('Enter'); await key('Enter'); assert.deepEqual(await links(P.locator('.ptodo')), ['Gilda']);
  await P.locator('.nadd').pressSequentially('Ask @vidor'); await key('Enter'); await P.getByText('Add note').click(); assert.deepEqual(await links(P.locator('.jot')), ['Charles Vidor']);
  await run(() => select('scene', 'noir')); await type(notes, 'Starts with @laura'); await key('Enter'); await run(() => { flush(); select(null); openBoard('noir'); }); assert.deepEqual(await links(page.locator('#boards')), ['Laura']);
  await run(() => { setView('map'); select('person', 'spike jonze'); }); await type(panel.locator('.pnotes'), 'Made @her'); await key('Enter'); assert.equal(await run(() => S.people.get(whoHas('spike jonze').slice(2)).ment[0].r), 'e:her');
});
await step('renaming keeps links, merging moves them, deleting leaves the name', async () => {
  await run(() => { flush(); select(null); }); const who = () => run(() => { const n = [...S.jots.values()].find(n => /^Ask/.test(n.text)); return mentText(n.text, n.ment, 'text').filter(x => x.title).map(x => [x.textContent, x.title]); });
  await run(() => changePerson('charles vidor', 'King Vidor')); assert.deepEqual(await who(), [['Charles Vidor', 'King Vidor']]);
  await run(() => { put('entries', 'her', {...S.entries.get('her'), notes: 'Not Vidor', ment: [{f: 'notes', t: 'Vidor', r: whoRef('king vidor'), i: 4}]}); refresh(); whoRef('otto preminger'); changePerson('king vidor', 'Otto Preminger'); });
  assert.deepEqual(await who(), [['Charles Vidor', 'Otto Preminger']]); assert.equal(await run(() => refThing(S.entries.get('her').ment[0].r).name), 'Otto Preminger'); await undo(); assert.deepEqual(await who(), [['Charles Vidor', 'King Vidor']]); assert.equal(await run(() => S.entries.get('gilda').creator), 'King Vidor'); assert.equal(await run(() => refThing(S.entries.get('her').ment[0].r).name), 'King Vidor');
  await run(() => delEntry('gilda')); await run(() => openProject('p1')); assert.deepEqual(await links(page.locator('#projects .ptodo')), []); assert.equal(await page.locator('#projects .ptodo .asis').first().inputValue(), 'Rewatch Gilda'); await undo(); await run(() => projectsView(true)); assert.deepEqual(await links(page.locator('#projects .ptodo')), ['Gilda']);
});
await step('someone mentioned keeps their record when their notes are emptied', async () => {
  await run(() => { select('person', 'king vidor'); }); await type(panel.locator('.pnotes'), 'x'); await key('Backspace'); await panel.locator('.pnotes').blur(); assert.ok(await run(() => whoHas('king vidor')));
});
await step('saved, backed up and restored', async () => {
  const all = () => JSON.stringify([...mentIndex()].map(([r, l]) => [refThing(r).name, l.map(x => x.src[0] + x.text.slice(x.at, x.at + x.n)).sort()]).sort()), want = await run(all); assert.equal(JSON.parse(want).flatMap(x => x[1]).length, 8, want);
  await run(() => flush()); await page.waitForFunction(() => !queue.size && !running.size && !timers.size); await page.reload(); await page.waitForFunction(() => ready); assert.equal(await run(all), want);
  const d = await run(() => JSON.parse(JSON.stringify(asData()))), other = await open(); await other.evaluate(async d => { res = {d, zip: null}; await restore(true); }, d); assert.equal(await other.evaluate(all), want);
  await other.evaluate(async d => { await startOver(); put('people', 'mine', {name: 'King Vidor', notes: 'x', added: true}); refresh(); res = {d, zip: null}; await restore(false); }, d); assert.equal(await other.evaluate(all), want); assert.equal(await other.evaluate(() => S.entries.get('her').ment[0].r), 'p:mine'); await other.context().close();
});
await step('30,000 entries stay quick', async () => {
  const ms = await run(() => { for (let i = 0; i < 30000; i++) S.entries.set('m' + i, {title: 'Film number ' + i, creator: 'Maker ' + i % 9000, medium: 'film', status: 'done', scenes: [], files: [], notes: 'Seen after Laura', ment: [{f: 'notes', t: 'Laura', r: 'e:laura', i: 11}], createdAt: i}); refresh(); const T = f => { const t = performance.now(); f(); return Math.round(performance.now() - t); }; return {open: T(() => { mentMemo = null; select('entry', 'laura'); }), ...(select('entry', 'her'), {}), first: (() => { const n2 = $('#panel .notes'); n2.focus(); return T(() => { n2.value = '@fi'; n2.setSelectionRange(3, 3); n2.dispatchEvent(new Event('input')); }); })()}; });
  console.log('    ' + Object.entries(ms).map(([k, v]) => `${k} ${v} ms`).join(', ')); assert.ok(Object.values(ms).every(x => x < 800));
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All mention checks passed.');
