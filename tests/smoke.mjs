// End-to-end check of the offline build, in a throwaway browser profile.
import {chosen, engine} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const open = async () => {
  const page = await (await browser.newContext({offline: true, acceptDownloads: true})).newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => ready);
  return page;
};
const upload = (page, name, body) => page.setInputFiles('#panel input[type=file]', {name, mimeType: 'text/plain', buffer: Buffer.from(body)});
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const page = await open();
const entries = p => p.evaluate(() => [...S.entries.values()].map(e => ({title: e.title, status: e.status, times: logOf(e).length, scenes: e.scenes.length})));

await step('example opens in every view', async () => {
  await page.click('#demoBtn');
  for (const v of ['#vHome', '#vNext', '#vDiary', '#vMap', '#vLib', '#vScenes', '#vPeople', '#vList', '#vCal', '#vLists', '#vStats', '#vTime', '#vOver']) await page.click(v);
  await page.click('text=Start my own');
  await page.click('#vMap');
});
await step('add an entry with a scene and a diary date', async () => {
  await page.click('#addBtn'); await page.fill('#addIn', 'Akira'); await page.keyboard.press('Enter');
  const scene = page.getByLabel('Add to a scene, or name a new one');
  await scene.fill('Cyberpunk'); await scene.press('Enter');
  await page.click('#panel >> text=Finished today');
  assert.deepEqual(await entries(page), [{title: 'Akira', status: 'done', times: 1, scenes: 1}]);
  await page.click('#panel >> text="Close"');
});
await step('Letterboxd import combines rewatches', async () => {
  await page.click('#vLib'); await page.click('#vTray'); await page.locator('#panel .solid').click();
  await upload(page, 'diary.csv', 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2023-01-02,Heat,1995,x,4,,,2023-01-01\n2025-05-02,Heat,1995,y,5,Yes,,2025-05-01\n');
  await page.click('text=Add 1 entry to tray');
  const tray = await page.evaluate(() => trayItems());
  assert.equal(tray.length, 1); assert.equal(tray[0].log.length, 2);
  await page.evaluate(() => { place(trayItems().map(x => ({id: x.id, scenes: ['Crime']}))); refresh(); });
  await page.click('#panel >> text="Close"');
});
await step('everything survives a reload', async () => {
  await page.waitForFunction(() => !queue.size && !running.size && !timers.size);
  await page.reload(); await page.waitForFunction(() => ready);
  assert.equal((await entries(page)).length, 2);
});
await step('a full backup restores into an empty browser', async () => {
  await page.click('#moreBtn'); await page.click('#vBack');
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('text=Save full backup')]);
  const other = await open();
  await other.click('#moreBtn'); await other.click('#vBack');
  await other.setInputFiles('#panel input[type=file]', {name: 'b.zip', mimeType: 'application/zip', buffer: await import('node:fs').then(async fs => fs.readFileSync(await file.path()))});
  await other.click('text=Replace everything');
  await other.waitForFunction(() => S.entries.size === 2 && S.scenes.size === 2);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All checks passed.');
