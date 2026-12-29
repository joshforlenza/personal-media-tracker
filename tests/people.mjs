// Checks person pages: names, shared credits, related people, notes, merging, views, backups and phone width.
import {chosen, engine} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const open = async (options = {}) => {
  const page = await (await browser.newContext({offline: true, reducedMotion: 'reduce', viewport: {width: 1280, height: 900}, ...options})).newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => ready);
  return page;
};
const seed = p => p.evaluate(() => {
  put('scenes', 'nw', {name: 'New Wave', kind: 'movement', color: 0, notes: ''});
  const add = (id, creator, x = {}) => put('entries', id, {title: id, medium: 'film', status: 'done', scenes: [], files: [], createdAt: 1, creator, ...x});
  add('Cleo', 'Agnès Varda', {year: 1962, rating: 5, finished: '2020-05-01', scenes: ['nw']}); add('Vagabond', 'Agnes  varda', {year: 1985, rating: 4, finished: '2019'}); add('Happiness', 'Agnès Varda', {year: 1965, status: 'want'});
  add('Faces', 'Agnès Varda; JR', {year: 2017}); add('Fargo', 'Joel Coen; Ethan Coen', {year: 1996}); add('September', 'Earth, Wind & Fire', {medium: 'music'}); add('Breathless', 'Jean-Luc Godard', {year: 1960}); add('Anon', '');
  put('links', pair('Cleo', 'Breathless'), {a: 'Cleo', b: 'Breathless', note: ''});
  put('views', 'v', {name: 'Varda films', mediums: ['film'], filters: {creator: ['Agnès Varda']}, q: '', createdAt: 1});
  refresh();
});
const page = await open();
await seed(page);
const people = page.locator('#people'), panel = page.locator('#panel');
const by = (id, p = page) => p.evaluate(id => S.entries.get(id).creator, id);
const undo = () => page.click('#toast >> text=Undo');
const who = (p = page) => p.evaluate(() => [...document.querySelectorAll('#people .plist .prow')].map(b => b.textContent));
const inViewNow = v => page.evaluate(v => [...S.entries].filter(([i, e]) => fits(i, e, S.views.get(v))).map(x => x[0]), v);
const go = k => page.evaluate(k => openPerson(k), k);
const settled = p => p.waitForFunction(() => !queue.size && !running.size && !timers.size);

await step('Persons lists each person once, whatever the spelling, and keeps names with commas whole', async () => {
  await page.locator('#home').getByText('All persons').click();
  assert.equal(await page.getAttribute('#vPeople', 'aria-pressed'), 'true');
  assert.deepEqual(await who(), ['Agnès Varda4 entries', 'Earth, Wind & Fire1 entry', 'Ethan Coen1 entry', 'Jean-Luc Godard1 entry', 'Joel Coen1 entry', 'JR1 entry']);
  await page.fill('#search', 'agnes'); assert.deepEqual(await who(), ['Agnès Varda4 entries']); await page.fill('#search', '');
  await people.getByText('1 entry without a name').click();
  assert.deepEqual(await page.locator('#list tbody td:nth-child(2)').allTextContents(), ['Anon']);
  await page.evaluate(() => { clearFilters(); applyFilters(); });
});
await step('a page shows their work in order, a summary, scenes and related people', async () => {
  await go('agnes varda');
  assert.deepEqual(await people.locator('.cov b').allTextContents(), ['Cleo', 'Vagabond', 'Faces', 'Happiness']);
  const text = await people.textContent();
  assert.match(text, /4 entries, 3 finished, 4.5 average rating, first finished in 2019\./);
  assert.match(text, /1965, Want to get to/); assert.match(text, /New Wave 1/);
  assert.deepEqual(await people.locator('.prow').allTextContents(), ['Jean-Luc GodardConnected', 'JRShared credit']);
  await people.getByText('Jean-Luc Godard').click();
  assert.equal(await people.getByLabel('Name', {exact: true}).inputValue(), 'Jean-Luc Godard');
});
await step('someone shows the scenes and projects of their entries, without being put in them', async () => {
  const chips = (box, sec) => page.evaluate(([box, sec]) => [...[...document.querySelectorAll(`${box} section`)].find(s => s.querySelector('h3')?.textContent === sec).querySelectorAll('.chip')].map(c => c.querySelector('button').textContent + (c.querySelector('.x') ? ' ×' : '')), [box, sec]);
  const saved = () => page.evaluate(() => JSON.stringify([[...S.people], [...S.projects.values()].map(j => projItems(j).map(x => x.ref))])); const start = await page.evaluate(() => JSON.stringify([...S.people]));
  await page.evaluate(() => { put('scenes', 'es', {name: 'Essay film', color: 3, notes: ''}); for (const i of ['Cleo', 'Vagabond']) put('entries', i, {...S.entries.get(i), scenes: ['nw', 'es']}); put('entries', 'Faces', {...S.entries.get('Faces'), scenes: ['es']}); window.pr = newProject('Walking'); toProject(pr, ['e:Cleo', 'e:Faces']); refresh(); });
  const was = await saved(); await page.evaluate(() => { setView('home'); select('person', 'agnes varda'); });
  assert.deepEqual([await chips('#panel', 'Scenes'), await chips('#panel', 'Projects')], [['Essay film 3 entries', 'New Wave 2 entries'], ['Walking 2 entries']]);
  await go('agnes varda'); assert.deepEqual([await chips('#people', 'Scenes'), await chips('#people', 'Projects')], [['Essay film 3 entries', 'New Wave 2 entries'], ['Walking 2 entries']]); assert.equal(await saved(), was); // only shown, not saved
  await page.evaluate(() => { setPerson('agnes varda', {scenes: ['nw']}); toProject(pr, [whoRef('agnes varda')]); refresh(); peopleView(true); }); // put in by hand, so it can be taken out
  assert.deepEqual([await chips('#people', 'Scenes'), await chips('#people', 'Projects')], [['New Wave ×', 'Essay film 3 entries'], ['Walking ×']]);
  await people.locator('[aria-label="Remove from New Wave"]').click(); assert.deepEqual(await chips('#people', 'Scenes'), ['Essay film 3 entries', 'New Wave 2 entries']);
  await page.evaluate(() => { put('entries', 'Faces', {...S.entries.get('Faces'), scenes: []}); refresh(); peopleView(true); }); assert.deepEqual(await chips('#people', 'Scenes'), ['Essay film 2 entries', 'New Wave 2 entries']); // follows the entries
  await people.locator('.via1 button', {hasText: 'Walking'}).or(people.locator('.chip button', {hasText: 'Walking'})).first().click(); assert.equal(await page.evaluate(() => view === 'projects' && curProj === pr), true);
  await page.evaluate(() => { drop('projects', pr); drop('scenes', 'es'); put('entries', 'Cleo', {...S.entries.get('Cleo'), scenes: ['nw']}); for (const i of ['Vagabond', 'Faces']) put('entries', i, {...S.entries.get(i), scenes: []}); for (const [i, p] of [...S.people]) if (personKey(p.name) === 'agnes varda') drop('people', i); refresh(); });
  assert.equal(await page.evaluate(() => JSON.stringify([...S.people])), start);
});
await step('names link to pages from the panel, boards, Stats and Home', async () => {
  const at = () => page.evaluate(() => [view, curPerson]);
  await page.evaluate(() => setLens('all')); await page.click('#vLib'); await page.click('#vList'); await page.locator('#list').getByLabel('Open the page for Joel Coen').click();
  assert.deepEqual(await at(), ['people', 'joel coen']);
  await page.click('#vLib'); await page.click('#vPeople'); assert.deepEqual(await at(), ['people', null]); await page.evaluate(() => setLens('mine'));
  await page.evaluate(() => { setView('map'); select('entry', 'Fargo'); }); await panel.getByLabel('Open Ethan Coen').click();
  assert.deepEqual(await page.evaluate(() => [view, sel]), ['map', {t: 'person', id: 'ethan coen'}]); await panel.getByText('Open page').click();
  assert.deepEqual(await at(), ['people', 'ethan coen']);
  await page.evaluate(() => openBoard('nw')); await page.locator('#boards').getByLabel('Open the page for Agnès Varda').click();
  assert.deepEqual(await at(), ['people', 'agnes varda']);
  await page.click('#vStats'); await page.locator('#stats .srow', {hasText: 'Agnès Varda'}).click(); await panel.getByText('Open their page').click();
  assert.deepEqual(await at(), ['people', 'agnes varda']);
  await page.click('#vHome'); await page.fill('#search', 'earth, w'); await page.locator('#home').getByRole('button', {name: 'Earth, Wind & Fire'}).click(); await page.fill('#search', '');
  assert.deepEqual(await at(), ['people', 'earth, wind & fire']);
});
await step('a view saved before person pages still works, and finds shared credits', async () => {
  assert.deepEqual(await inViewNow('v'), ['Cleo', 'Vagabond', 'Happiness', 'Faces']);
});
await step('adding something by them, new or already here, and showing them on the map', async () => {
  await go('jr');
  await page.click('#addBtn'); await page.fill('#addIn', 'Murals'); await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => [...S.entries.values()].find(e => e.title === 'Murals').creator), 'JR');
  await page.click('#panel >> text="Close"');
  await people.getByLabel('Add something by them').fill('Anon'); await people.getByLabel('Add something by them').press('Enter');
  assert.equal(await by('Anon'), 'JR'); await undo(); assert.equal(await by('Anon'), '');
  await people.getByText('Show on map').click();
  assert.deepEqual(await page.evaluate(() => [view, sel, nodes.filter(d => d.key === 'jr').flatMap(d => d.own.map(i => S.entries.get(i).title))]), ['map', {t: 'person', id: 'jr'}, ['Faces']]); // Murals isn't started
  await page.evaluate(() => select(null));
});
await step('notes are kept, and clearing them leaves nothing behind', async () => {
  await go('agnes varda'); await people.getByLabel('Notes about them').fill('Start with Cleo');
  await go('jean-luc godard'); await people.getByLabel('Notes about them').fill('x'); await people.getByLabel('Notes about them').fill(''); await page.click('#vHome');
  await settled(page); await page.reload(); await page.waitForFunction(() => ready);
  assert.deepEqual(await page.evaluate(() => [...S.people.values()]), [{name: 'Agnès Varda', notes: 'Start with Cleo'}]);
  await go('agnes varda'); assert.equal(await people.getByLabel('Notes about them').inputValue(), 'Start with Cleo');
});
await step('renaming updates shared credits, notes and views, with undo', async () => {
  const name = people.getByLabel('Name', {exact: true});
  await name.fill('A. Varda'); await name.press('Enter');
  assert.deepEqual([await by('Cleo'), await by('Faces'), await by('Vagabond')], ['A. Varda', 'A. Varda; JR', 'A. Varda']);
  assert.equal(await people.getByLabel('Notes about them').inputValue(), 'Start with Cleo');
  assert.deepEqual(await page.evaluate(() => S.views.get('v').filters.creator), ['A. Varda']);
  assert.equal((await inViewNow('v')).length, 4);
  await undo();
  assert.deepEqual([await by('Faces'), await by('Vagabond')], ['Agnès Varda; JR', 'Agnes  varda']);
  assert.equal(await people.getByLabel('Name', {exact: true}).inputValue(), 'Agnès Varda');
});
await step('merging joins work and notes, with undo', async () => {
  await page.evaluate(() => { put('entries', 'Gleaners', {title: 'Gleaners', medium: 'film', status: 'done', scenes: [], files: [], creator: 'Varda, Agnès'}); put('people', 'pp', {name: 'Varda, Agnès', notes: 'Second'}); refresh(); openPerson('agnes varda'); });
  const merge = people.getByLabel('Merge in the same person under another name'); await merge.fill('varda,'); await merge.press('Enter');
  assert.equal(await by('Gleaners'), 'Agnès Varda');
  assert.equal(await people.getByLabel('Notes about them').inputValue(), 'Start with Cleo\n\nSecond');
  assert.equal(await page.evaluate(() => S.people.size), 1);
  await undo();
  assert.equal(await by('Gleaners'), 'Varda, Agnès');
  assert.deepEqual(await page.evaluate(() => [...S.people.values()].map(p => p.notes)), ['Start with Cleo', 'Second']);
});
await step('one credit can be split into two people', async () => {
  await page.evaluate(() => { put('entries', 'Matrix', {title: 'Matrix', medium: 'film', status: 'done', scenes: [], files: [], creator: 'Lana & Lilly Wachowski'}); refresh(); openPerson('lana & lilly wachowski'); });
  const name = people.getByLabel('Name', {exact: true}); await name.fill('Lana Wachowski; Lilly Wachowski'); await name.press('Enter');
  assert.equal(await by('Matrix'), 'Lana Wachowski; Lilly Wachowski');
  assert.match(await people.textContent(), /Lilly WachowskiShared credit/);
});
await step('filters combine with a view, and a name is never markup', async () => {
  await page.evaluate(() => { setLens('v'); loadFilters({filters: {creator: ['JR']}}); });
  assert.equal(typeof await page.evaluate(() => combined()), 'string'); // Varda and JR can't be one set
  await page.evaluate(() => { loadFilters({}); setLens('mine'); put('entries', 'Bad', {title: 'Bad', medium: 'film', status: 'done', scenes: [], files: [], creator: '<img src=x onerror=window.bad=1>'}); refresh(); openPerson(personKey('<img src=x onerror=window.bad=1>')); });
  assert.equal(await people.locator('.page > img').count(), 0); assert.equal(await page.evaluate(() => window.bad), undefined);
  await page.evaluate(() => { drop('entries', 'Bad'); refresh(); });
  assert.match(await people.textContent(), /There is no one here by that name now/);
});
await step('notes survive a backup, are not doubled, and older backups still load', async () => {
  const data = JSON.parse(await page.evaluate(() => JSON.stringify(asData())));
  assert.match(await page.evaluate(() => asText()), /PERSONS[\s\S]*Agnès Varda\n  Start with Cleo/);
  const load = async (p, d, how) => { await p.evaluate(() => select('backup', 'all')); await p.setInputFiles('#panel input[type=file]', {name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d))}); await p.click('text=' + how); };
  const other = await open();
  await load(other, data, 'Replace everything'); await other.waitForFunction(() => S.people.size === 2);
  data.people.forEach((p, i) => { p.id = 'other' + i; });
  await load(other, data, 'Add what’s missing'); await other.waitForFunction(() => !$('#panel').inert && !res);
  assert.equal(await other.evaluate(() => S.people.size), 2);
  delete data.people;
  await load(other, data, 'Replace everything'); await other.click('text=Delete what’s here and replace it?'); await other.waitForFunction(() => S.people.size === 0 && !res);
  await other.evaluate(() => openPerson('agnes varda')); assert.equal(await other.locator('#people .cov').count(), 4);
});
await step('phone width, and the example', async () => {
  const phone = await open({viewport: {width: 375, height: 740}, isMobile: true, hasTouch: true});
  await phone.click('#demoBtn');
  for (const k of [null, 'jean-luc godard']) { await phone.evaluate(k => openPerson(k), k); assert.equal(await phone.evaluate(() => { const p = $('#people'); return p.scrollWidth <= p.clientWidth; }), true, String(k)); }
  assert.match(await phone.locator('#people').getByLabel('Notes about them').inputValue(), /Breathless/);
});
await step('5,000 entries by 2,000 people', async () => {
  const fresh = await open();
  const ms = await fresh.evaluate(() => {
    for (let i = 0; i < 5000; i++) S.entries.set('e' + i, {title: 'Entry ' + i, medium: 'film', status: 'done', scenes: [], files: [], creator: `Person ${i % 2000}; Côté ${i % 5}`});
    S.views.set('v', {name: 'v', mediums: [], filters: {creator: ['person 7']}, q: ''}); setLens('v');
    const T = f => { const t = performance.now(); f(); return Math.round(performance.now() - t); };
    return {refresh: T(() => refresh()), all: T(() => openPerson(null)), page: T(() => openPerson('person 7')), rename: T(() => changePerson('person 7', 'Seven'))};
  });
  console.log('    ' + Object.entries(ms).map(([k, v]) => `${k} ${v} ms`).join(', '));
  assert.ok(Object.values(ms).every(x => x < 1000));
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All people checks passed.');
