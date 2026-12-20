import {spawnSync} from 'node:child_process';
import {lstatSync, readFileSync, realpathSync} from 'node:fs';
import {join, dirname, resolve, relative} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {isManaged} from './transaction.mjs';
import {windows} from './runtime.mjs';
import {installManaged, missingSource} from './managed.mjs';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const market = 'local-thread-notes';
const plugin = 'thread-notes@' + market;
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const mode = process.argv[2];

function install() {
  const candidates = windows ? [resolve(dirname(process.execPath),'../../codex.exe')] : ['/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex'];
  if (!windows && mode !== '--managed') candidates.push('codex','/opt/homebrew/bin/codex','/usr/local/bin/codex');
  const cli = candidates.find(bin => spawnSync(bin, ['plugin','add','--help'], {stdio:'ignore'}).status === 0);
  if (!cli) throw new Error('Install or update the ChatGPT desktop app to get plugin support.');
  const base = windows ? join(process.env.LOCALAPPDATA,'Session Note') : join(homedir(),'Library','Application Support','Session Note');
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
    source() {
      const entry = JSON.parse(command('marketplace','list','--json')).marketplaces.find(m => m.name === market);
      if (windows && entry?.root) {
        // The Windows CLI may return an extended-length drive path.
        entry.root = entry.root.replace(/^\\\\\?\\(?=[A-Za-z]:\\)/,'');
        // Some Windows builds list only name and root. Only infer a local
        // source for our exact managed path, never for a checkout or Git cache.
        if (/^[a-z]:\\/i.test(entry.root) && relative(entry.root,dest) === '') {
          entry.root = dest;
          if (!entry.marketplaceSource && (isManaged(dest) || !lstatSync(dest,{throwIfNoEntry:false})))
            entry.marketplaceSource = {sourceType:'local',source:dest};
        }
      }
      if (entry && !entry.marketplaceSource?.sourceType)
        throw new Error('Cannot verify local-thread-notes source. Existing registration left unchanged.');
      return entry;
    },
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
  console.log('Session Note ' + version + ' installed and enabled. Restart ChatGPT and open the right sidebar in a local Codex chat.');
}
try { install(); }
catch (error) {
  const hint = {
    EACCES:'Check write access to your application data folder.',
    EPERM:'Close ChatGPT, check permissions and retry. Keep the installation and backup folders.',
    EBUSY:'Close ChatGPT and retry. Keep the installation and backup folders.',
    ENOSPC:'Free some disk space and run the same command again.',
    EROFS:'The destination is read-only. Choose a writable user profile.'
  }[error.code];
  console.error('Session Note: ' + error.message);
  if (hint) console.error(hint);
  process.exitCode = 1;
}
