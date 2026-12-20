import {spawnSync} from 'node:child_process';
import {lstatSync, readFileSync, realpathSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {installManaged, missingSource} from './managed.mjs';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const market = 'local-thread-notes';
const plugin = 'thread-notes@' + market;
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const mode = process.argv[2];

function install() {
  const candidates = ['/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex'];
  if (mode !== '--managed') candidates.push('codex','/opt/homebrew/bin/codex','/usr/local/bin/codex');
  const cli = candidates.find(bin => spawnSync(bin, ['plugin','add','--help'], {stdio:'ignore'}).status === 0);
  if (!cli) throw new Error('Install or update ChatGPT in /Applications to get plugin support.');
  const base = join(homedir(),'Library','Application Support','Session Note');
  const dest = join(base,'marketplace');
  function command(...args) {
    const listing = mode === '--managed' && args[0] === 'marketplace' && args[1] === 'list';
    const result = spawnSync(cli, ['plugin', ...args], {encoding:'utf8', stdio:['ignore','pipe',listing?'pipe':'inherit']});
    if (result.error) throw result.error;
    if (listing && result.stderr) {
      // An unrelated broken registration also makes list fail. Only offer
      // our recovery procedure for the exact name and managed path.
      if (result.status !== 0 && result.stderr.includes('`'+market+'` at '+dest+':') &&
          !lstatSync(dest,{throwIfNoEntry:false})) throw new Error(missingSource);
      process.stderr.write(result.stderr);
    }
    if (result.status !== 0) throw new Error('Failed: codex plugin ' + args.join(' '));
    return result.stdout;
  }
  const client = {
    source: () => JSON.parse(command('marketplace','list','--json')).marketplaces.find(m => m.name === market),
    installed: () => JSON.parse(command('list','--marketplace',market,'--json')).installed.find(p => p.pluginId === plugin),
    addSource: dir => command('marketplace','add',dir),
    removeSource: () => command('marketplace','remove',market),
    enable(expected) {
      command('add',plugin);
      const entry = this.installed();
      if (!entry?.installed || !entry.enabled || entry.version !== expected)
        throw new Error('Cannot verify installed version and enabled state.');
    }
  };
  if (mode === '--managed') {
    installManaged({root,base,version,client});
  } else {
    const previous = client.source();
    if (previous && (previous.marketplaceSource.sourceType !== 'local' || realpathSync(previous.root) !== root))
      throw new Error('Another source owns ' + market + '. Its registration was left unchanged.');
    console.log('Environment OK. Source: ' + root);
    if (mode === '--check') return;
    if (!previous) client.addSource(root);
    try { client.enable(version); }
    catch (error) {
      if (!previous) client.removeSource();
      throw error;
    }
  }
  console.log('Session Note ' + version + ' installed and enabled. Reopen the right sidebar in a local Codex chat.');
}
try { install(); }
catch (error) {
  const hint = {
    EACCES:'Check write access to your Library/Application Support folder. Do not use sudo.',
    EPERM:'macOS denied access. Check Terminal permissions and your workspace policy.',
    ENOSPC:'Free some disk space and run the same command again.',
    EROFS:'The destination is read-only. Choose a writable macOS user profile.'
  }[error.code];
  console.error('Session Note: ' + (hint || error.message));
  process.exitCode = 1;
}
