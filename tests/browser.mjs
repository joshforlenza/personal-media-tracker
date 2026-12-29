// The browser the tests use: Chromium, or the one named in BROWSER (firefox or webkit, which is Safari's engine).
import * as playwright from 'playwright';
import {mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
export const engine = process.env.BROWSER || 'chromium';
const options = {};
if (engine === 'firefox' && process.platform === 'darwin') { // on a Mac it may not start without a home folder of its own
  const home = join(tmpdir(), 'media-tracker-firefox-home'); // one folder, used again each time
  mkdirSync(home, {recursive: true});
  options.env = {...process.env, CFFIXED_USER_HOME: home};
}
export const chosen = {launch: () => playwright[engine].launch(options)};
