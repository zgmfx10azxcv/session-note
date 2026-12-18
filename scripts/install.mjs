import {spawnSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const repo = 'zgmfx10azxcv/session-note';
const url = 'https://github.com/' + repo + '.git';
const market = 'local-thread-notes';
const plugin = 'thread-notes@' + market;
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const tag = 'v' + version;
const mode = process.argv[2];
const github = mode === '--github';

function run(bin, ...args) {
  const result = spawnSync(bin, args, {encoding:'utf8', stdio:['inherit', 'pipe', 'inherit']});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Failed: ' + [bin, ...args].join(' '));
  return result.stdout.trim();
}
const git = (dir, ...args) => run('git', '-C', dir, ...args);
function install() {
  const cli = ['/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex',
    'codex', '/opt/homebrew/bin/codex', '/usr/local/bin/codex'].find(bin =>
    spawnSync(bin, ['plugin', 'add', '--help'], {stdio:'ignore'}).status === 0);
  if (!cli) throw new Error('Update ChatGPT in /Applications or install Codex CLI with plugin support.');
  const command = (...args) => run(cli, 'plugin', ...args);
  const source = () => JSON.parse(command('marketplace', 'list', '--json')).marketplaces.find(m => m.name === market);
  const installed = () => JSON.parse(command('list', '--marketplace', market, '--json')).installed.find(p => p.pluginId === plugin);
  const previous = source();
  let oldTag;
  if (github) {
    if (git(root, 'rev-parse', 'HEAD') !== git(root, 'rev-parse', tag + '^{commit}'))
      throw new Error('Run the command for the tagged version ' + tag + '.');
    if (previous) {
      const info = previous.marketplaceSource;
      if (info.sourceType !== 'git' || info.source !== url)
        throw new Error('Another source owns ' + market + '. Its registration was left unchanged. See README.');
      oldTag = git(previous.root, 'describe', '--tags', '--exact-match');
      if (!/^v\d+\.\d+\.\d+$/.test(oldTag))
        throw new Error('Unrecognized Git source. Existing registration left unchanged.');
      if (oldTag.localeCompare(tag, 'en', {numeric:true}) > 0)
        throw new Error('A newer version is registered. Use its README to avoid a downgrade.');
    }
  } else if (previous && (previous.marketplaceSource.sourceType !== 'local' || realpathSync(previous.root) !== root)) {
    throw new Error('Another source owns ' + market + '. Its registration was left unchanged.');
  }
  console.log('Environment OK. Source: ' + (github ? repo + '@' + tag : root));
  if (mode === '--check') return;

  const switching = github && previous && oldTag !== tag;
  const wasEnabled = switching && installed()?.enabled;
  if (switching) command('marketplace', 'remove', market);
  let added = false;
  try {
    if (!previous || switching) {
      command('marketplace', 'add', github ? repo + '@' + tag : root);
      added = true;
    }
    if (github) {
      const active = source();
      if (active?.marketplaceSource.source !== url || git(active.root,'rev-parse','HEAD') !== git(root,'rev-parse','HEAD'))
        throw new Error('Marketplace commit does not match the downloaded release.');
    }
    command('add', plugin);
    const entry = installed();
    if (!entry?.installed || !entry.enabled || entry.version !== version)
      throw new Error('Cannot verify installed version and enabled state.');
  } catch (error) {
    try {
      if (added) command('marketplace', 'remove', market);
      if (switching) {
        command('marketplace', 'add', repo + '@' + oldTag);
        if (wasEnabled) command('add', plugin);
        console.error('Restored the previous marketplace ' + oldTag + '.');
      }
    } catch (recovery) {
      console.error('Recovery failed. Check GitHub access and rerun the install command.', recovery.message);
    }
    throw error;
  }
  console.log('Session Note ' + version + ' installed and enabled. Reopen the right sidebar in a local Codex chat.');
}
try { install(); }
catch (error) {
  console.error('Session Note: ' + error.message);
  process.exitCode = 1;
}
