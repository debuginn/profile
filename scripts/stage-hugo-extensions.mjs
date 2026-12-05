import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';

const [flyBay, plural, output] = process.argv.slice(2).map(p => resolve(p));
if (!output || !plural || !flyBay || new Set([flyBay, plural, output]).size !== 3) {
  throw new Error('Usage: node scripts/stage-hugo-extensions.mjs <flyBay checkout> <Plural checkout> <new output directory>');
}
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
const run = (cwd, command, ...args) => execFileSync(command, args, { cwd, stdio: 'inherit' });
for (const cwd of [flyBay, plural]) {
  if (git(cwd, 'status', '--porcelain', '--', '.')) throw new Error(`Extension source is dirty: ${cwd}`);
}
const revisions = { flybay: git(flyBay, 'rev-parse', 'HEAD'), plural: git(plural, 'rev-parse', 'HEAD') };
mkdirSync(output);
const flyBayMount = join(output, 'themes/hugo-theme-debuginn/extensions/flybay');
const pluralMount = join(output, 'extensions/plural');
// Dependencies must already be installed from each checkout's lockfile.
run(flyBay, 'npm', 'run', 'build:flybay');
const destinations = ['config/config.json', 'hugo/static/flybay/flybay.js', 'public'];
for (const path of destinations) {
  const destination = join(flyBayMount, path);
  mkdirSync(resolve(destination, '..'), { recursive: true });
  cpSync(join(flyBay, path), destination, { recursive: true });
}
// Keep Profile's pinned FlyBay partial/CSS. Its legacy Hugo filter does not
// recognize an explicit show:false or an implicit Hong Kong month-end.
const configPath = join(flyBayMount, 'config/config.json');
const data = JSON.parse(readFileSync(configPath, 'utf8'));
data.home.announcements = (data.home.announcements ?? []).filter(item => item.show !== false).map(item => {
  if (item.endTime) return item;
  const date = item.date || item.startTime;
  const month = /^(\d{4})-(\d{2})/.exec(date || '');
  if (!month) return item;
  const last = new Date(Date.UTC(Number(month[1]), Number(month[2]), 0)).getUTCDate();
  return { ...item, endTime: `${month[1]}-${month[2]}-${last}T23:59:59.999+08:00` };
});
writeFileSync(configPath, JSON.stringify(data));
run(plural, 'npm', 'run', 'export:profile', '--', '--destination', pluralMount);
const manifest = JSON.parse(readFileSync(join(pluralMount, 'manifest.json'), 'utf8'));
if (manifest.sourceRevision !== revisions.plural || git(plural, 'status', '--porcelain', '--', '.', ':(exclude)hugo')) {
  throw new Error('Plural export changed files outside the generated hugo/ directory or used the wrong source revision');
}
mkdirSync(join(output, 'public/static'), { recursive: true });
writeFileSync(join(output, 'public/static/extensions-revisions.json'), JSON.stringify(revisions, null, 2) + '\n');
console.log('Staged Hugo extensions:', revisions);
