// A separate SQLite file provides a process-scoped OS lock. Its transaction
// always ends on close or process exit, even after SIGKILL. It contains no notes.
import {DatabaseSync} from 'node:sqlite';
import {lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync,
  rmSync, rmdirSync, unlinkSync, writeFileSync} from 'node:fs';
import {basename, join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {checksums, files, windows, launcher} from './runtime.mjs';

export const marker = '.session-note-managed';
const stat = path => lstatSync(path,{throwIfNoEntry:false});
// Windows validates directory ownership in PowerShell before starting Node.
export const owned = info => !!info && (windows || info.uid === process.getuid());
const directory = path => owned(stat(path)) && stat(path).isDirectory();
const busy = 'Another Session Note installation is running. Wait for it to finish and retry.';
const manual = 'Cannot safely restore this installation. Keep the Session Note folder and see README troubleshooting.';

export function isManaged(dir) {
  const file = join(dir,marker);
  return directory(dir) && stat(file)?.isFile() && readFileSync(file,'utf8') === 'thread-notes\n';
}

// For a marked local installation, hash every surviving runtime file. Missing
// entries are part of the journal, never accepted in a new or legacy package.
export function inventory(dir) {
  const hashes = {};
  for (const file of files) {
    try { Object.assign(hashes,checksums(dir,[file])); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return hashes;
}

export function hasExtras(dir, prefix='') {
  for (const name of readdirSync(dir)) {
    const path = prefix + name;
    if (path === marker || files.includes(path)) continue;
    // Only descend through known paths checked by inventory. Never follow links.
    const child = join(dir,name);
    if (!files.some(file=>file.startsWith(path+'/')) || !stat(child)?.isDirectory() ||
        hasExtras(child,path+'/')) return true;
  }
  return false;
}

export function snapshot(dir) {
  // Up to 0.6.12 the manifest launched Node directly.
  return checksums(dir,files.filter(name => name !== 'plugins/thread-notes/'+launcher || stat(join(dir,name))));
}

// The destination is derived solely from the validated journal directory.
// Never replace an existing backup, even when it is empty.
function archivePath(work) {
  return join(work,'..','backup-'+basename(work).slice(-6));
}

export function archivePrevious(work) {
  const previous = join(work,'previous');
  const saved = archivePath(work);
  if (stat(saved)) throw new Error('Backup exists');
  renameSync(previous,saved);
  console.error('Session Note: Previous files saved in ' + saved);
}

// Older journals recorded only the enabled flag. Do not infer an uninstall
// from an absent field. Never activate an incomplete backup.
export function restorePlugin(client,record,version) {
  if (record.installed===false) return client.uninstall();
  if (record.repair) {
    if (record.installed && !record.enabled && client.installed()?.enabled)
      client.disable(client.installed().version);
    return;
  }
  if (record.enabled || record.installed) {
    client.enable(version);
    if (!record.enabled) client.disable(version);
  }
}

function recover({base,lock,dest,client,identity}) {
  const info = stat(lock);
  if (!info) return;
  if (!directory(lock)) throw new Error(manual);
  const state = join(lock,'state.json');
  if (!stat(state)) {
    // A v0.6.14/15 process has no OS lock or ownership file. Never take a
    // recent lock, follow symlinks, or guess between multiple old backups.
    if (readdirSync(lock).length) throw new Error(manual);
    if (Date.now()-info.mtimeMs < 15*60*1000)
      throw new Error(busy+' For a stopped older installer, retry after 15 minutes.');
    if (!stat(dest)) {
      const candidates = readdirSync(base).filter(n=>/^\.update-[a-zA-Z0-9]{6}$/.test(n))
        .map(n=>join(base,n)).filter(directory).map(d=>join(d,'previous')).filter(p=>stat(p));
      if (candidates.length>1) throw new Error(manual);
      if (candidates.length) {
        const old = candidates[0];
        if (!isManaged(old)) throw new Error(manual);
        identity(old);
        snapshot(old);
        renameSync(old,dest);
      }
    }
    rmdirSync(lock);
    return;
  }
  if (!stat(state).isFile() || readdirSync(lock).length !== 1) throw new Error(manual);
  let record;
  try { record = JSON.parse(readFileSync(state,'utf8')); }
  catch { throw new Error(manual); }
  if (!record || typeof record.work !== 'string') throw new Error(manual);
  if (!/^\.update-[a-zA-Z0-9]{6}$/.test(record.work)) throw new Error(manual);
  const work = join(base,record.work);
  if (!directory(work)) throw new Error(manual);
  const backup = join(work,'previous');
  // Do not consume an unknown or truncated journal as an empty transaction.
  const keys = Object.keys(record);
  const hashes = value => value && typeof value === 'object' &&
    !Array.isArray(value) && Object.keys(value).length > 0 &&
    Object.entries(value).every(([name,sum])=>files.includes(name) &&
      typeof sum === 'string' && /^[a-f0-9]{64}$/.test(sum));
  if ('committed' in record) {
    if (keys.length !== 2 || typeof record.committed !== 'boolean') throw new Error(manual);
  } else if (keys.length !== 1) {
    if (!hashes(record.after) || (record.before !== null && !hashes(record.before)) ||
        typeof record.registered !== 'boolean' || typeof record.enabled !== 'boolean' ||
        keys.some(key=>!['work','before','after','registered','installed','enabled','git','repair'].includes(key)) ||
        ['installed','git','repair'].some(key=>key in record && typeof record[key] !== 'boolean'))
      throw new Error(manual);
  }
  // 0.6.17 wrote only {work} at commit. A marked previous directory
  // distinguishes this case from the initial empty journal. Never search
  // unrelated staging folders or roll back a completed installation.
  const legacyCommit = Object.keys(record).length === 1 && stat(backup);
  if (record.committed === true || legacyCommit) {
    if (record.before || !isManaged(dest)) throw new Error(manual);
    if (stat(backup)) {
      if (!isManaged(backup)) throw new Error(manual);
      try { archivePrevious(work); }
      catch { console.error('Session Note: Keep the previous files in ' + backup); }
    } else if (isManaged(archivePath(work))) {
      console.error('Session Note: Previous files saved in ' + archivePath(work));
    }
  }
  if (record.before && stat(backup)) {
    if (!isManaged(backup) || !isDeepStrictEqual(inventory(backup),record.before)) throw new Error(manual);
    // The CLI loads all registered manifests even for "list". Between the two
    // renames the local source is absent. Restore only the journaled, verified
    // copy first, then check registration below before invoking the plugin.
    const reg = record.git || stat(dest) ? client.source() : null;
    // A Git source still present means unregistering it never completed.
    if (!(record.git && reg?.marketplaceSource.sourceType === 'git')) {
      if (reg && (reg.marketplaceSource.sourceType !== 'local' || reg.root !== dest)) throw new Error(manual);
      if (stat(dest)) {
        if (!isManaged(dest) || !isDeepStrictEqual(snapshot(dest),record.after)) throw new Error(manual);
        renameSync(dest,join(work,'interrupted'));
      }
      renameSync(backup,dest);
    }
  }
  // Also covers interruption immediately after the backup was moved back.
  if (record.before && record.registered && !stat(backup)) {
    const reg = client.source();
    if (reg && (reg.marketplaceSource.sourceType !== 'local' || reg.root !== dest)) throw new Error(manual);
    if (!isManaged(dest) || !isDeepStrictEqual(inventory(dest),record.before)) throw new Error(manual);
    if (!reg) client.addSource(dest);
    restorePlugin(client,record,identity(dest));
  }
  // Leave any interrupted staging files intact for inspection. Only the
  // installer-owned journal is consumed. The normal retry verifies the result.
  unlinkSync(state);
  rmdirSync(lock);
  console.error('Session Note: Recovered an interrupted installation. Retrying.');
}

export function withTransaction({base,dest,client,identity},run) {
  const file = join(base,'.installer.sqlite3');
  const lock = join(base,'.install-lock');
  const info = stat(file);
  if (info && (!owned(info) || !info.isFile())) throw new Error(manual);
  const db = new DatabaseSync(file);
  try {
    try { db.exec('BEGIN IMMEDIATE'); }
    catch (error) {
      if (error.errcode===5 || error.errcode===6) throw new Error(busy);
      throw error;
    }
    recover({base,lock,dest,client,identity});
    const work = mkdtempSync(join(base,'.update-'));
    mkdirSync(lock,{mode:0o700});
    const state = join(lock,'state.json');
    let keep = false, keepWork = false;
    const save = record => {
      const temp = join(work,'journal.tmp');
      writeFileSync(temp,JSON.stringify({...record,work:basename(work)}),{mode:0o600,flag:'wx'});
      renameSync(temp,state);
    };
    try {
      save({});
      return run({work,save,retain:()=>{keep=true;},preserve:()=>{keepWork=true;}});
    } finally {
      if (!keep) {
        rmSync(state,{force:true});
        rmdirSync(lock);
        if (!keepWork) rmSync(work,{recursive:true,force:true});
      }
    }
  } finally { db.close(); }
}
