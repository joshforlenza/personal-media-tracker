// Checks project export: what goes into the web page and the Markdown, what's left out, images, and that nothing in a title or note is read as code.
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
const page = await open(), run = (f, x) => page.evaluate(f, x), box = page.locator('#expBox');
await run(async () => {
  const c = document.createElement('canvas'); c.width = 1600; c.height = 900; c.getContext('2d').fillRect(0, 0, 1600, 900); const blob = await new Promise(y => c.toBlob(y, 'image/png')), f = await assets.upload(new File([blob], 'laura.png', {type: 'image/png'}));
  const e = (id, title, creator, x = {}) => put('entries', id, {title, creator, medium: 'film', status: 'done', scenes: [], files: [], createdAt: 1, ...x});
  put('scenes', 'noir', {name: 'Noir', color: 1, notes: 'secret scene notes'}); e('laura', 'Laura', 'Otto Preminger', {year: 1944, url: 'https://example.com/a b', notes: 'secret entry notes', files: [{id: f.id, name: 'laura.png', type: 'image/png'}]}); e('evil', '<img src=x onerror=alert(1)> *star*', 'Nobody', {url: 'javascript:alert(1)'}); e('gone', 'Gone', '');
  put('links', pair('laura', 'evil'), {a: 'laura', b: 'evil', note: 'Same lamp'}); put('jots', 'q1', {text: 'A quote in place', from: 'laura', where: 'p. 3', say: 'My comment', at: 5}); put('jots', 'q2', {text: 'A quote elsewhere', from: 'laura', where: '', say: '', at: 6}); put('jots', 't1', {text: 'A thought\n1. not a list\n# not a heading', about: ['j:p1', 'e:laura'], at: 7});
  put('projects', 'p1', {name: 'After/dark', aim: 'Who lit it?', state: 'active', sections: [{id: 's', name: 'Start', items: [['e:laura', 'The portrait'], ['n:q1', ''], ['e:evil', ''], ['e:gone', 'x'], ['c:' + pair('laura', 'evil'), ''], ['s:noir', '']].map(([ref, note]) => ({ref, note}))}, {id: 'z', name: 'Empty one', items: []}], todo: [{id: 'a', text: 'Find the lamp', done: true, note: 'Found it'}], no: [], createdAt: 1, touched: 1});
  drop('entries', 'gone'); refresh(); openProject('p1');
});
const save = async () => { const [d] = await Promise.all([page.waitForEvent('download'), box.getByRole('button', {name: 'Export'}).click()]); return {name: d.suggestedFilename(), text: readFileSync(await d.path(), 'utf8')}; }, ask = () => page.locator('#projects').getByRole('button', {name: 'Export'}).click();

await step('a web page with everything, its image made smaller', async () => {
  await ask(); const f = await save(); assert.equal(f.name, 'After dark.html'); const p = await (await browser.newContext({offline: true})).newPage(), said = []; p.on('dialog', d => { said.push(d.message()); d.dismiss(); }); p.on('pageerror', e => errors.push(e.message)); await p.setContent(f.text); const t = await p.locator('body').innerText();
  assert.match(t, /After\/dark\s+Who lit it\?\s+Start\s+Laura\s+Film, Otto Preminger, 1944\s+The portrait\s+A quote in place\s+Laura, Otto Preminger, p\. 3\s+My comment\s+<img src=x/); assert.match(t, /Same lamp[\s\S]*Noir\s+Scene[\s\S]*Notes\s+A thought[\s\S]*about Laura[\s\S]*Quotes\s+A quote elsewhere[\s\S]*To-do\s+☑ Find the lamp\s+Found it[\s\S]*Works[\s\S]*Otto Preminger, Laura \(film, 1944\)/);
  assert.doesNotMatch(t, /secret|Gone|Empty one/); assert.equal((t.match(/A quote in place/g)).length, 1); assert.equal(await p.locator('img').count(), 1); assert.deepEqual(await p.evaluate(() => [document.images[0].naturalWidth, document.images[0].naturalHeight, document.scripts.length, document.title]), [480, 270, 0, 'After/dark']);
  assert.deepEqual(await p.locator('a').evaluateAll(l => l.map(a => a.protocol)), ['https:', 'https:']); assert.deepEqual(said, []); assert.doesNotMatch(f.text.replace(/data:image[^"]+/g, ''), /src="?http/); await p.context().close();
});
await step('what you untick is left out, and the choice is remembered', async () => {
  await ask(); await box.getByLabel(/Thoughts and quotes/).uncheck(); await box.getByLabel(/To-do/).uncheck(); await box.getByLabel(/Images/).uncheck(); const {text} = await save(); assert.doesNotMatch(text, /A quote|A thought|My comment|Find the lamp|data:image/); assert.match(text, /The portrait/);
  await ask(); assert.equal(await box.getByLabel(/To-do/).isChecked(), false); await box.getByLabel(/Thoughts and quotes/).check(); await box.getByLabel(/To-do/).check();
});
await step('Markdown keeps text as text', async () => {
  await box.getByText('Markdown', {exact: true}).click(); assert.equal(await box.getByLabel(/Images/).isVisible(), false); const {name, text} = await save(); assert.equal(name, 'After dark.md');
  assert.match(text, /^# After\/dark\n\n\*Who lit it\?\*\n\n## Start\n\n### \[Laura\]\(<https:\/\/example\.com\/a%20b>\)\n\nFilm, Otto Preminger, 1944\n\nThe portrait\n\n> A quote in place\n>\n> Laura, Otto Preminger, p\. 3\n\nMy comment\n/);
  assert.ok(text.includes('### \\<img src=x onerror=alert(1)\\> \\*star\\*')); assert.ok(text.includes('A thought  \n1\\. not a list  \n\\# not a heading')); assert.ok(text.includes('- [x] Find the lamp  \n  Found it')); assert.doesNotMatch(text, /javascript|secret/);
});
await step('Escape closes only the window, and a project with nothing in it has no Export', async () => {
  await ask(); await page.keyboard.press('Escape'); assert.equal(await run(() => expBox.open), false); assert.equal(await run(() => curProj), 'p1'); await run(() => openProject(newProject('Blank'))); assert.equal(await page.locator('#projects').getByRole('button', {name: 'Export'}).count(), 0);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All export checks passed.');
