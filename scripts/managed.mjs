import {copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  realpathSync, renameSync, rmSync, rmdirSync, writeFileSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {checksums, files} from './runtime.mjs';

const marker = '.session-note-managed';
const legacy = 'https://github.com/zgmfx10azxcv/session-note.git';
const json = file => JSON.parse(readFileSync(file, 'utf8'));
const conflict = () => { throw new Error('Another source owns local-thread-notes. Its registration was left unchanged. See README.'); };

function identity(dir) {
  const item = json(join(dir,'.agents/plugins/marketplace.json'));
  const plugin = json(join(dir,'plugins/thread-notes/plugin.json'));
  if (item.name !== 'local-thread-notes' || item.plugins.length !== 1 ||
      item.plugins[0].name !== 'thread-notes' || plugin.name !== 'thread-notes' ||
      !/^\d+\.\d+\.\d+$/.test(plugin.version)) conflict();
  return plugin.version;
}

function stage(src, dest, expected, names = files) {
  for (const name of names) {
    const to = join(dest, name);
    mkdirSync(dirname(to), {recursive:true, mode:0o700});
    copyFileSync(join(src, name), to);
  }
  if (!isDeepStrictEqual(checksums(dest, names), expected)) throw new Error('Staged files failed verification.');
  writeFileSync(join(dest,marker), 'thread-notes\n', {flag:'wx'});
}

// The CLI source always points to one stable path, never to a temporary download.
// Preserve a legacy Git installation locally before unregistering it, so recovery
// needs neither the network nor Git. Never touch the separate ThreadNotes database.
export function installManaged({root, base, version, client}) {
  const dest = join(base,'marketplace');
  const lock = join(base,'.install-lock');
  mkdirSync(base, {recursive:true, mode:0o700});
  if (!lstatSync(base).isDirectory() || lstatSync(base).uid !== process.getuid()) conflict();
  mkdirSync(lock, {mode:0o700});
  try {
    const previous = client.source();
    const migration = previous?.marketplaceSource.sourceType === 'git';
    const present = lstatSync(dest,{throwIfNoEntry:false});
    if (present && (!present.isDirectory() ||
        !lstatSync(join(dest,marker), {throwIfNoEntry:false})?.isFile() ||
        readFileSync(join(dest,marker),'utf8') !== 'thread-notes\n')) conflict();
    if (migration) {
      if (previous.marketplaceSource.source !== legacy || present) conflict();
    } else if (previous && (previous.marketplaceSource.sourceType !== 'local' ||
        !present || realpathSync(previous.root) !== realpathSync(dest))) conflict();
    const prior = migration ? previous.root : present ? dest : null;
    if (prior && identity(prior).localeCompare(version,'en',{numeric:true}) > 0)
      throw new Error('A newer version is already installed. Refusing to downgrade.');
    const expected = json(join(root,'scripts/runtime-sha256.json'));
    const wasEnabled = previous && client.installed()?.enabled;
    const work = mkdtempSync(join(base,'.update-'));
    const next = join(work,'next'), backup = join(work,'previous');
    let removed = false, moved = false, added = false, activated = false, keep = false;
    try {
      stage(root, next, expected);
      if (migration) {
        // Releases up to 0.6.12 launched the server directly.
        const names = files.filter(name => name !== 'plugins/thread-notes/run.sh' ||
          lstatSync(join(prior,name), {throwIfNoEntry:false}));
        stage(prior, backup, checksums(prior,names), names);
        client.removeSource();
        removed = true;
      } else if (present) {
        renameSync(dest,backup);
        moved = true;
      }
      renameSync(next,dest);
      activated = true;
      if (!previous || migration) {
        client.addSource(dest);
        added = true;
      }
      client.enable(version);
      const active = client.source();
      if (active?.marketplaceSource.sourceType !== 'local' ||
          realpathSync(active.root) !== realpathSync(dest) ||
          !isDeepStrictEqual(checksums(dest), expected))
        throw new Error('Cannot verify the installed marketplace.');
    } catch (error) {
      try {
        if (added && !removed) client.removeSource();
        if (activated) renameSync(dest,next);
        if (removed || moved) {
          renameSync(backup,dest);
          if (removed && !added) client.addSource(dest);
          if (wasEnabled) client.enable(identity(dest));
        }
      } catch (rollback) {
        keep = true;
        throw new Error(error.message + ' Recovery failed: ' + rollback.message + ' Retained ' + work);
      }
      throw error;
    } finally {
      if (!keep) rmSync(work,{recursive:true,force:true});
    }
  } finally {
    rmdirSync(lock);
  }
}
