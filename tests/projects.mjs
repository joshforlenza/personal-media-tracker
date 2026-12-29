// Checks projects and pins: sections, items and notes, to-dos, dated notes, suggestions, the project's own map, pins on Home, renaming, merging, deleting and backups.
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
const page = await open(), P = page.locator('#projects'), panel = page.locator('#panel'), home = page.locator('#home'), run = (f, x) => page.evaluate(f, x), undo = () => page.click('#toast >> text=Undo');
await run(() => {
  const e = (id, creator, scenes = [], x = {}) => put('entries', id.replace(' ', ''), {title: id, creator, medium: 'film', status: 'done', scenes, files: [], createdAt: 1, ...x});
  put('scenes', 'noir', {name: 'Noir', color: 1, notes: ''}); put('scenes', 'sf', {name: 'Futures', color: 2, notes: ''});
  e('Laura', 'Preminger', ['noir']); e('Gilda', 'Vidor', ['noir']); e('Alphaville', 'Godard'); e('Breathless', 'Godard'); e('Blade Runner', 'Scott', ['sf']); e('Alien', 'Scott', [], {status: 'want'}); e('Lonely', 'Nobody');
  put('links', pair('Alphaville', 'BladeRunner'), {a: 'Alphaville', b: 'BladeRunner', note: 'A detective in the future'}); refresh();
});
const J = f => run(`(() => { const j = [...S.projects.values()][0]; return ${f}; })()`), refs = () => J('j.sections.map(s => s.items.map(x => x.ref))');
const find = async (n, text, pick = text) => { await P.getByLabel('Add something from your library').nth(n).fill(text); await P.locator('.opts button', {hasText: pick}).first().click(); };

await step('a project is made, with its question and state', async () => {
  await page.click('#vProj'); await P.getByLabel('Name a new project').fill('After dark'); await P.getByLabel('Name a new project').press('Enter');
  await P.getByLabel('What you want to find out').fill('How did noir get to the future?'); await P.getByRole('button', {name: 'Paused'}).click();
  assert.deepEqual(await J('[j.name, j.aim, j.state]'), ['After dark', 'How did noir get to the future?', 'paused']); await P.getByRole('button', {name: 'Active'}).click();
  await P.getByText('All projects').click(); assert.match(await P.locator('.lcard').textContent(), /After dark.*How did noir.*0 items.*last worked on today/); await P.locator('.lcard').click();
});
await step('entries, persons, scenes and connections go into sections, with notes', async () => {
  await find(0, 'alphav', 'Alphaville, Godard'); await find(0, 'scott', 'Scott, person'); await P.getByText('+ Section').click(); await page.keyboard.type('The turn');
  await find(1, 'noir', 'Noir, scene'); await find(1, 'alphaville and', 'connection');
  const r = await refs(); assert.equal(r[0][0], 'e:Alphaville'); assert.equal(await run(i => S.people.get(i).name, r[0][1].slice(2)), 'Scott'); assert.deepEqual(r[1].map(x => x[0]), ['s', 'c']); assert.equal(await J('j.sections[1].name'), 'The turn');
  await P.getByLabel('Note for Alphaville', {exact: true}).fill('Dropped into the future'); assert.equal(await J('j.sections[0].items[0].note'), 'Dropped into the future'); assert.ok(!await run(() => S.entries.get('Alphaville').notes));
  await find(1, 'Brand new', 'Create “Brand new”'); assert.equal((await refs())[1].length, 3); await run(() => { const id = [...S.entries].find(([, e]) => e.title === 'Brand new')[0]; delEntry(id); }); assert.equal(await P.locator('.prj').count(), 4); await undo(); assert.equal(await P.locator('.prj').count(), 5);
});
await step('items and sections move, and come out again', async () => {
  await P.getByLabel('Move Scott up').click(); assert.equal((await refs())[0][1], 'e:Alphaville'); await P.getByLabel('Move Alphaville down', {exact: true}).click(); assert.equal((await refs())[1][0], 'e:Alphaville');
  assert.equal(await J('j.sections[1].items[0].note'), 'Dropped into the future'); await P.getByLabel('Move Alphaville up', {exact: true}).click(); assert.equal((await refs())[0][1], 'e:Alphaville');
  await P.getByLabel('Move The turn up').click(); assert.equal(await J('j.sections[0].name'), 'The turn'); await P.getByLabel('Move The turn down').click();
  await P.getByLabel('Take Noir out').click(); assert.equal((await refs())[1].length, 2); await undo(); assert.equal((await refs())[1].length, 3);
  await P.getByLabel('Delete The turn').click(); assert.equal((await refs()).length, 1); await undo(); assert.equal((await refs()).length, 2);
  await P.locator('.prj', {hasText: 'Brand new'}).dragTo(P.locator('.prj').first()); assert.equal((await refs())[0].length, 3);
});
await step('to-dos are ticked off, with room for an answer', async () => {
  const add = P.getByLabel('Add a question or a task'); await add.fill('Did he read the novels?'); await add.press('Enter'); await page.keyboard.type('Find the script'); await page.keyboard.press('Enter');
  assert.deepEqual(await J('j.todo.map(t => t.text)'), ['Did he read the novels?', 'Find the script']); await P.getByLabel('Did he read the novels?, done').click(); assert.equal(await J('j.todo[0].done'), true);
  const row = P.locator('.ptodo').last(); assert.match(await row.getAttribute('class'), /done/); await row.locator('textarea').first().focus(); await P.getByLabel('Answer or note for Did he').fill('All of them'); assert.equal(await J('j.todo[0].note'), 'All of them');
  await P.getByLabel('Delete Find the script').click(); assert.equal(await J('j.todo.length'), 1); await undo(); assert.equal(await J('j.todo.length'), 2);
});
await step('notes are dated and can be about something', async () => {
  await P.getByLabel('Write a note').fill('The city is the suspect'); await P.getByLabel('What the note is about').selectOption('e:Alphaville'); await P.getByText('Add note').click();
  assert.match(await P.locator('.jot').textContent(), /Today, about Alphaville/); await P.locator('.jot .plink').click(); assert.deepEqual(await run(() => [sel.t, sel.id]), ['entry', 'Alphaville']); await run(() => select(null));
});
await step('suggestions give their reason and can be turned down', async () => {
  const box = P.locator('.sblock', {hasText: 'Might belong here'}); await box.getByText('Show more').click().catch(() => {});
  const text = (await box.locator('.idea').allTextContents()).join('|'); assert.match(text, /Blade Runner[^|]*Connected to Alphaville/); assert.match(text, /Breathless[^|]*By Godard/); assert.match(text, /Alien[^|]*By Scott/); assert.match(text, /Laura[^|]*In Noir/); assert.doesNotMatch(text, /Lonely/);
  await box.getByLabel('Don’t suggest Laura').click(); assert.doesNotMatch(await box.textContent(), /Laura/); await box.getByLabel('Add Breathless').click(); assert.ok((await refs())[1].includes('e:Breathless')); assert.ok(!(await box.locator('.idea .go').allTextContents()).includes('Breathless'));
});
await step('search looks through a project, and holds its order', async () => {
  await page.fill('#search', 'dropped'); await page.waitForFunction(() => document.querySelectorAll('.prj').length === 1); assert.equal(await P.getByLabel('Move Alphaville up', {exact: true}).count(), 0); await page.fill('#search', ''); await page.waitForFunction(() => document.querySelectorAll('.prj').length === 6);
});
await step('the project has its own map and place among the views', async () => {
  await P.getByText('Show on map').click(); assert.deepEqual(await run(() => [view, lensName(), nodes.map(n => n.key).sort()]), ['map', 'After dark', ['godard', 'preminger', 'scott', 'vidor']]);
  await page.click('#vLib'); await page.click('#vList'); assert.doesNotMatch(await page.textContent('#list'), /Lonely/); assert.match(await page.textContent('#list'), /Laura/);
  await run(() => { setLens('all'); setView('map'); }); assert.equal(await run(() => nodes.length), 5);
});
await step('an entry or person is added from its own page', async () => {
  await run(() => select('entry', 'Lonely')); await panel.getByLabel('Add to a project, or name a new one').fill('after'); await panel.locator('.projs .opts button').first().click(); assert.match(await panel.locator('.projs').textContent(), /After dark/); assert.ok((await refs())[0].includes('e:Lonely'));
  await panel.getByLabel('Take out of After dark').click(); assert.ok(!(await refs())[0].includes('e:Lonely'));
  await run(() => { select(null); openProject([...S.projects.keys()][0]); }); await page.click('#addBtn'); assert.match(await page.textContent('#addWhere'), /After dark/); await page.fill('#addIn', 'Fresh one'); await page.click('#addGo'); assert.ok(await J('projItems(j).some(x => refThing(x.ref).name === "Fresh one")'));
});
await step('pins sit on Home with a line on why, until unpinned', async () => {
  await run(() => { select('entry', 'Alphaville'); }); await panel.getByRole('button', {name: 'Pin', exact: true}).click(); await run(() => select('person', 'godard')); await panel.getByRole('button', {name: 'Pin', exact: true}).click();
  await run(() => select('scene', 'noir')); await panel.getByRole('button', {name: 'Pin', exact: true}).click(); await run(() => { const t = [...S.links.keys()][0]; setPin('c:' + t, true); select(null); }); await P.getByRole('button', {name: 'Pin', exact: true}).click(); await page.click('#vHome');
  assert.equal(await home.locator('h2:visible').first().textContent(), 'Pinned'); assert.equal(await home.locator('.pinc').count(), 5);
  await home.getByLabel('Why Alphaville is pinned', {exact: true}).fill('Rewatch it'); await run(() => refresh()); assert.equal(await run(() => S.pins.get('e.Alphaville').note), 'Rewatch it');
  await home.getByLabel('Unpin Alphaville', {exact: true}).click(); assert.equal(await home.locator('.pinc').count(), 4); await undo(); assert.equal(await home.getByLabel('Why Alphaville is pinned', {exact: true}).inputValue(), 'Rewatch it');
  await home.locator('.pinc .go', {hasText: 'After dark'}).click(); assert.equal(await run(() => view), 'projects');
});
await step('renaming and merging a person keeps their pins and places', async () => {
  const names = () => run(() => pins().filter(x => x.x.t === 'p').map(x => x.x.name)); await run(() => changePerson('godard', 'Jean-Luc Godard')); assert.deepEqual(await names(), ['Jean-Luc Godard']);
  await run(() => { const p = [...S.projects.keys()][0]; toProject(p, [whoRef('jean-luc godard'), whoRef('vidor')]); changePerson('jean-luc godard', 'Vidor'); }); assert.deepEqual(await names(), ['Vidor']); const n = () => J('projItems(j).filter(x => refThing(x.ref)?.t === "p").map(x => refThing(x.ref).name).sort()'); assert.deepEqual(await n(), ['Scott', 'Vidor']);
  await undo(); assert.deepEqual(await names(), ['Jean-Luc Godard']); assert.deepEqual(await n(), ['Jean-Luc Godard', 'Scott', 'Vidor']);
});
await step('deleting a project leaves its things, and undo brings it back', async () => {
  const n = await run(() => S.entries.size); await run(() => { setLens('j.' + [...S.projects.keys()][0]); openProject([...S.projects.keys()][0]); }); await P.getByText('Delete project').click();
  assert.deepEqual(await run(() => [S.projects.size, S.entries.size, lens]), [0, n, 'mine']); await undo(); assert.equal(await run(() => S.projects.size), 1); 
  await run(() => setView('act')); assert.match(await page.locator('#act').textContent(), /Added.*After dark/); await page.locator('#act').getByRole('button', {name: 'After dark'}).first().click(); assert.equal(await run(() => view), 'projects');
});
await step('backups carry projects and pins', async () => {
  const want = await run(() => JSON.stringify([[...S.projects.values()].map(j => [j.name, j.aim, projItems(j).map(x => [x.ref, x.note]), j.todo, jotsOf('j:' + [...S.projects.keys()][0])]), pins().map(x => x.x.ref).sort()]));
  assert.match(await run(() => asText()), /PROJECTS[\s\S]*After dark \(active\)[\s\S]*Dropped into the future[\s\S]*\[x\] Did he read[\s\S]*PINNED/);
  const [file] = await Promise.all([page.waitForEvent('download'), run(() => fullBackup())]), buffer = readFileSync(await file.path());
  for (const replace of [true, false]) {
    const other = await open(); if (!replace) await other.evaluate(() => { put('people', 'mine', {name: 'Scott', notes: 'here already', added: true}); refresh(); });
    await other.evaluate(() => select('backup', 'all')); await other.locator('#panel input[type=file]').first().setInputFiles({name: 'b.zip', mimeType: 'application/zip', buffer});
    await other.getByRole('button', {name: replace ? /Replace/ : /Add what/}).first().click(); if (replace) await other.locator('#panel button', {hasText: /replace/i}).first().click().catch(() => {});
    await other.waitForFunction(() => S.projects.size === 1 && !$('#panel').inert);
    if (replace) assert.equal(await other.evaluate(() => JSON.stringify([[...S.projects.values()].map(j => [j.name, j.aim, projItems(j).map(x => [x.ref, x.note]), j.todo, jotsOf('j:' + [...S.projects.keys()][0])]), pins().map(x => x.x.ref).sort()])), want);
    else assert.ok(await other.evaluate(() => projHas([...S.projects.values()][0], 'p:mine')));
    await other.evaluate(() => flush()); await other.waitForTimeout(400); await other.reload(); await other.waitForFunction(() => ready && S.projects.size === 1); await other.context().close();
  }
});
await step('a deleted person comes back to their project and pin with undo', async () => {
  const at = () => run(() => [pins().some(x => x.x.name === 'Jean-Luc Godard'), projItems([...S.projects.values()][0]).filter(x => refThing(x.ref)?.name === 'Jean-Luc Godard').length]);
  assert.deepEqual(await at(), [true, 1]); await run(() => delPerson('jean-luc godard')); assert.deepEqual(await at(), [false, 0]); await undo(); assert.deepEqual(await at(), [true, 1]);
});
await step('a backup from before projects still loads', async () => {
  const d = await run(() => { const d = JSON.parse(JSON.stringify(asData())); delete d.projects; delete d.pins; return d; }), other = await open();
  await other.evaluate(async d => { res = {d, zip: null}; await restore(true); }, d); assert.deepEqual(await other.evaluate(() => [S.entries.size > 5, S.projects.size, S.pins.size]), [true, 0, 0]); await other.context().close();
});
await step('with a large library a project stays quick', async () => {
  const ms = await run(() => { hush(); for (let i = 0; i < 20000; i++) S.entries.set('y' + i, {title: 'E' + i, creator: 'Person ' + i % 9000, medium: 'film', status: 'done', scenes: ['noir'], files: []}); peopleCache = inScene = null; relink();
    const id = [...S.projects.keys()][0], T = f => { const t = performance.now(); f(); return Math.round(performance.now() - t); }; toProject(id, d3.range(300).map(i => 'e:y' + i)); return {open: T(() => openProject(id)), again: T(() => projectsView(true)), finder: T(() => allRefs()), home: T(() => { setView('home'); homeView(true); })}; });
  console.log('    ' + Object.entries(ms).map(([k, v]) => `${k} ${v} ms`).join(', ')); assert.ok(ms.open < 900 && ms.again < 600 && ms.finder < 600);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All project checks passed.');
