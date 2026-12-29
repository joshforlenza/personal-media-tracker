// Checks keyboard use: focus is never lost when something opens, closes or redraws, and every control has a name.
import {chosen} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const page = await (await browser.newContext({offline: true, reducedMotion: 'reduce', viewport: {width: 1200, height: 850}})).newPage();
page.setDefaultTimeout(8000);
page.on('pageerror', e => errors.push(e.message));
await page.goto(url); await page.waitForFunction(() => ready);
await page.click('#demoBtn'); await page.evaluate(() => note());
const run = f => page.evaluate(f);
const press = async (sel, key = 'Enter') => { await page.locator(sel).first().focus(); await page.keyboard.press(key); await page.waitForTimeout(40); };
const at = () => run(() => { const e = document.activeElement; return e === document.body ? 'nowhere' : e.id ? '#' + e.id : e.getAttribute('aria-label') || e.textContent || e.placeholder; });

await step('opening from the map moves into the panel, and Escape goes back to the same point', async () => {
  await run(() => setView('map')); await press('#folk .pers[aria-label^="Jean-Luc Godard"]');
  assert.equal(await at(), '#panel'); assert.equal(await page.getAttribute('#panel', 'aria-label'), 'Jean-Luc Godard');
  await page.keyboard.press('Escape'); assert.match(await at(), /^Jean-Luc Godard/);
});
await step('changes in the panel keep focus there', async () => {
  await press('#folk .pers[aria-label^="Jean-Luc Godard"]'); await press('#fan .node[aria-label^="Breathless"]'); assert.equal(await page.getAttribute('#panel', 'aria-label'), 'Breathless');
  await press('#panel >> text=Finished today'); assert.equal(await at(), 'Finished today');
  await press('#panel .chip button[aria-label^="Remove"]'); assert.equal(await run(() => $('#panel').contains(document.activeElement)), true);
  await run(() => select(null));
});
await step('Close goes back to the row, bar or button that opened the panel', async () => {
  await run(() => setView('list')); await press('#list tbody button'); assert.equal(await at(), '#panel');
  await press('#panel >> text="Close"'); assert.equal(await at(), await page.locator('#list tbody button').first().textContent());
  await run(() => setView('stats')); await press('#stats .srow'); assert.equal(await at(), '#panel');
  await page.keyboard.press('Escape'); assert.equal(await run(() => document.activeElement.className), 'srow');
});
await step('moving between pages lands on the new page', async () => {
  await run(() => { curBoard = null; setView('scenes'); }); await press('#boards .lcard'); assert.equal(await at(), '#boards');
  await press('#boards .back'); assert.equal(await at(), '#boards');
  await run(() => openPerson(null)); await press('#people .prow'); assert.equal(await at(), '#people');
  await run(() => setView('lists')); await press('#lists .lcard'); assert.equal(await at(), '#lists');
});
await step('sorting keeps the button, and renaming someone leaves the field so the page can refresh', async () => {
  await run(() => openPerson(null)); await press('#people >> text=Most entries'); assert.equal(await at(), 'Most entries');
  await run(() => openPerson('john cage')); await page.fill('#people textarea.ltitle', 'J. Cage'); await page.keyboard.press('Enter'); await page.waitForTimeout(40);
  assert.equal(await at(), '#people');
});
await step('several notes can be typed in a row, and adding an entry moves to it', async () => {
  await run(() => openBoard('flu')); const box = page.getByLabel('Write a note or paste a link');
  await box.fill('One'); await box.press('Enter'); await page.waitForTimeout(40);
  assert.equal(await run(() => document.activeElement.getAttribute('aria-label')), 'Write a note or paste a link');
  await run(() => setView('map')); await page.click('#addBtn'); await page.fill('#addIn', 'Test'); await page.keyboard.press('Enter'); await page.waitForTimeout(40); assert.equal(await at(), '#panel');
});
await step('deleting and undoing never lose the place, and a click on empty space is left alone', async () => {
  await press('#panel .del'); assert.notEqual(await at(), 'nowhere');
  await press('#toast button:last-child'); assert.notEqual(await at(), 'nowhere');
  await run(() => { select(null); setView('home'); }); await page.locator('#home button').first().focus(); await run(() => document.activeElement.blur()); await page.waitForTimeout(20);
  await run(() => homeView(true)); await page.waitForTimeout(40); assert.equal(await at(), 'nowhere');
});
await step('a message stays while focus is on it', async () => {
  await run(() => toast('Deleted.', () => {})); await page.focus('#toast button:last-child');
  await page.waitForTimeout(8600); assert.equal(await page.isVisible('#toast'), true);
});
await step('every control has a name on every page', async () => {
  for (const f of [() => setView('home'), () => { setView('map'); select('entry', 'jet'); }, () => select('scene', 'flu'), () => select('filter', 'all'), () => select('backup', 'all'), () => select('tray', 'all'), () => { select(null); openBoard('flu'); }, () => setView('list'), () => setView('stats'), () => showMonth(), () => openPerson('jean-luc godard')]) {
    await page.evaluate(f);
    assert.deepEqual(await run(() => [...document.querySelectorAll('button,input,select,textarea,[role=button]')].filter(e => e.getClientRects().length && !(e.getAttribute('aria-label') || e.labels?.length || e.textContent.trim())).map(e => e.outerHTML.slice(0, 120))), [], f.toString());
  }
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All keyboard checks passed.');
