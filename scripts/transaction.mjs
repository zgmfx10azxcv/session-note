// A separate SQLite file provides a process-scoped OS lock. Its transaction
// always ends on close or process exit, even after SIGKILL. It contains no notes.
import {DatabaseSync} from 'node:sqlite';
import {lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync,
  rmSync, rmdirSync, unlinkSync, writeFileSync} from 'node:fs';
import {basename, join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {checksums, files} from './runtime.mjs';

export const marker = '.session-note-managed';
const stat = path => lstatSync(path,{throwIfNoEntry:false});
const owned = info => info?.uid === process.getuid();
const directory = path => owned(stat(path)) && stat(path).isDirectory();
const busy = 'Another Session Note installation is running. Wait for it to finish and retry.';
const manual = 'Cannot safely restore this installation. Keep the Session Note folder and see README troubleshooting.';

export function isManaged(dir) {
  const file = join(dir,marker);
  return directory(dir) && stat(file)?.isFile() && readFileSync(file,'utf8') === 'thread-notes\n';
}

export function snapshot(dir) {
  // Up to 0.6.12 the manifest launched Node directly.
  return checksums(dir,files.filter(name => name !== 'plugins/thread-notes/run.sh' || stat(join(dir,name))));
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
  const record = JSON.parse(readFileSync(state,'utf8'));
  if (!/^\.update-[a-zA-Z0-9]{6}$/.test(record.work)) throw new Error(manual);
  const work = join(base,record.work);
  if (!directory(work)) throw new Error(manual);
  const backup = join(work,'previous');
  if (record.before && stat(backup)) {
    if (!isManaged(backup) || !isDeepStrictEqual(snapshot(backup),record.before)) throw new Error(manual);
    const reg = client.source();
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
    if (!isManaged(dest) || !isDeepStrictEqual(snapshot(dest),record.before)) throw new Error(manual);
    if (!reg) client.addSource(dest);
    if (record.enabled) client.enable(identity(dest));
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
    mkdirSync(lock,{mode:0o700});
    const work = mkdtempSync(join(base,'.update-'));
    const state = join(lock,'state.json');
    let keep = false;
    const save = record => {
      const temp = join(work,'journal.tmp');
      writeFileSync(temp,JSON.stringify({...record,work:basename(work)}),{mode:0o600,flag:'wx'});
      renameSync(temp,state);
    };
    try {
      save({});
      return run({work,save,retain:()=>{keep=true;}});
    } finally {
      if (!keep) {
        rmSync(state,{force:true});
        rmdirSync(lock);
        rmSync(work,{recursive:true,force:true});
      }
    }
  } finally { db.close(); }
}
