import {copyFileSync, lstatSync, mkdirSync, readFileSync,
  realpathSync, renameSync, writeFileSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {checksums, files} from './runtime.mjs';
import {restorePlugin,owned, withTransaction, marker, isManaged, snapshot, inventory, hasExtras, archivePrevious} from './transaction.mjs';
const legacy = 'https://github.com/zgmfx10azxcv/session-note.git';
const json = file => JSON.parse(readFileSync(file, 'utf8'));
const conflict = () => { throw new Error('Another source owns local-thread-notes. Its registration was left unchanged. See README.'); };

export const missingSource = 'SN-01: Registered Session Note folder missing. Follow README SN-01 to unregister the dedicated source and reinstall. Keep ThreadNotes.';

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
  mkdirSync(base, {recursive:true, mode:0o700});
  if (!lstatSync(base).isDirectory() || !owned(lstatSync(base))) conflict();
  return withTransaction({base,dest,client,identity}, ({work,save,retain,preserve}) => {
    const present = lstatSync(dest,{throwIfNoEntry:false});
    if (present && !isManaged(dest)) conflict();
    const local = present ? inventory(dest) : null;
    let installedVersion;
    if (present) {
      try { installedVersion = identity(dest); }
      catch { throw new Error('SN-02: Cannot identify the managed installation. Check plugin.json and marketplace.json. Back up the marketplace folder and follow README SN-02. Keep ThreadNotes.'); }
    }
    const previous = client.source();
    if (!present && previous?.marketplaceSource.sourceType === 'local' && previous.root === dest)
      throw new Error(missingSource);
    const migration = previous?.marketplaceSource.sourceType === 'git';
    if (migration) {
      if (previous.marketplaceSource.source !== legacy || present) conflict();
    } else if (previous && (previous.marketplaceSource.sourceType !== 'local' ||
        !present || realpathSync(previous.root) !== realpathSync(dest))) conflict();
    const prior = migration ? previous.root : present ? dest : null;
    if (migration) installedVersion = identity(prior);
    if (installedVersion && installedVersion.localeCompare(version,'en',{numeric:true}) > 0)
      throw new Error('A newer version is already installed. Refusing to downgrade.');
    const expected = json(join(root,'scripts/runtime-sha256.json'));
    const priorPlugin = previous && client.installed();
    const state = {registered:!!previous,installed:!!priorPlugin && priorPlugin.installed!==false,
      enabled:!!priorPlugin?.enabled};
    const before = migration ? snapshot(prior) : local;
    const repair = !!local && files.some(file=>!local[file]);
    const next = join(work,'next'), backup = join(work,'previous');
    let removed = false, moved = false, added = false, activated = false;
    try {
      stage(root, next, expected);
      if (migration) stage(prior,backup,before,Object.keys(before));
      save({before,after:expected,...state,git:migration,repair});
      if (migration) {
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
      client.checkLaunch?.();
      const active = client.source();
      if (active?.marketplaceSource.sourceType !== 'local' ||
          realpathSync(active.root) !== realpathSync(dest) ||
          !isDeepStrictEqual(checksums(dest), expected))
        throw new Error('Cannot verify the installed marketplace.');
      // Commit before archiving the previous copy. A crash after the archive
      // rename must not make recovery look for a rollback that no longer exists.
      save({committed:moved});
    } catch (error) {
      try {
        // A CLI can persist a registration and then exit with an error.
        if (activated && !previous && !added) {
          const current = client.source();
          if (current?.marketplaceSource.sourceType === 'local' && current.root === dest) added = true;
        }
        if (added && !removed) {
          client.uninstall?.();
          client.removeSource();
        }
        if (activated) renameSync(dest,next);
        if (removed || moved) {
          renameSync(backup,dest);
          if (removed && !added) client.addSource(dest);
          if (state.registered) restorePlugin(client,{...state,repair},identity(dest));
        }
      } catch (rollback) {
        retain();
        throw new Error(error.message + ' Recovery failed: ' + rollback.message + ' Retained ' + work);
      }
      throw error;
    }
    // Only discard a byte-identical, complete copy with no extra entries.
    // A backup failure must never remove user files or undo a verified install.
    if (moved) {
      try {
        if (!isDeepStrictEqual(inventory(backup),expected) || hasExtras(backup)) {
          archivePrevious(work);
        }
      } catch {
        preserve();
        console.error('Session Note: Keep the previous files in ' + backup);
      }
    }
  });
}
