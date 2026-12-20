import { choices } from './languages.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, lstatSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { createHash } from 'node:crypto';

export const fields = ['goal', 'thought'];
export const limits = {goal:4000, thought:16000};
const blank = () => ({goal:'',thought:''});
const hash = s => createHash('sha256').update(s).digest('hex');
export function threadFrom(meta = {}) {
  // Never accept a caller-supplied tool argument, process-level id, title or cwd.
  const candidates = [meta.threadId, meta.thread_id, meta['x-codex-turn-metadata']?.thread_id]
    .filter(v => v != null);
  if (new Set(candidates).size !== 1 || typeof candidates[0] !== 'string' ||
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(candidates[0])) return null;
  return candidates[0].toLowerCase();
}
export function scopeFrom(meta = {}) {
  const id = threadFrom(meta);
  return id ? hash('thread-notes/v1/' + id) : null;
}

const defaultFolder=()=>process.env.THREAD_NOTES_TEST_DIR ||
  (process.platform==='win32' ? process.env.SESSION_NOTE_DATA || join(process.env.LOCALAPPDATA,'ThreadNotes') :
    join(homedir(),'Library','Application Support','ThreadNotes'));
function checkedFile(folder){
  const file = join(folder,'notes.sqlite3');
  for (const p of [folder,file]) {
    if (existsSync(p) && (lstatSync(p).isSymbolicLink() || (process.platform!=='win32' && lstatSync(p).uid !== process.getuid())))
      throw new Error('Unsafe notes location');
  }
  return file;
}

// Discovery must not create a database, load a note, or require a chat ID.
export function savedUI(){
  let db;
  try{
    const file=checkedFile(defaultFolder());
    if(!existsSync(file))return 'auto';
    db=new DatabaseSync(file,{readOnly:true});
    const ui=db.prepare("SELECT locale FROM language_preferences WHERE kind='ui'").get()?.locale;
    return choices.includes(ui)?ui:'auto';
  }catch{return 'auto'}
  finally{db?.close()}
}

export function openStore(folder = defaultFolder()) {
  if(process.platform!=='win32')process.umask(0o077);
  mkdirSync(folder,{recursive:true,mode:0o700});
  const db = new DatabaseSync(checkedFile(folder));
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS notes (
      scope TEXT NOT NULL, rev INTEGER NOT NULL, updated INTEGER NOT NULL,
      author TEXT NOT NULL, entry TEXT NOT NULL, PRIMARY KEY(scope,rev)
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS checked_notes (
      scope TEXT PRIMARY KEY
    ) WITHOUT ROWID;`);
  // A checkmark belongs to the chat, independently of text edits and restores.
  const isChecked = scope => !!db.prepare('SELECT 1 FROM checked_notes WHERE scope=?').get(scope);
  function setChecked(scope,checked){
    db.prepare(checked?'INSERT OR IGNORE INTO checked_notes VALUES(?)':'DELETE FROM checked_notes WHERE scope=?').run(scope);
  }
  const find = db.prepare('SELECT rev,updated,author,entry FROM notes WHERE scope=? AND rev<=? ORDER BY rev DESC LIMIT 1');
  const put = db.prepare('INSERT INTO notes(scope,rev,updated,author,entry) VALUES(?,?,?,?,?)');
  const prune = db.prepare('DELETE FROM notes WHERE scope=? AND rev<=?');
  function snapshot(scope, rev=Number.MAX_SAFE_INTEGER) {
    if (!scope) throw new Error('Missing scope');
    const row = find.get(scope,rev);
    const revision = row?.rev ?? 0;
    // Keep legacy data in storage only, including when another field changes.
    const data = row ? JSON.parse(row.entry) : blank();
    const visible = Object.fromEntries(fields.map(key => [key,data[key] ?? '']));
    const note = { ...visible, revision, updated:row?.updated ?? null, author:row?.author ?? null,
      binding:scope.slice(0,20),token:hash(scope+'/'+revision+'/'+(row?.updated??0)).slice(0,32) };
    return {data, note};
  }
  const read = (scope, rev) => snapshot(scope,rev).note;
  function save(scope, token, edits, author) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const {note:previous, data} = snapshot(scope);
      if (previous.token !== token) {
        db.exec('ROLLBACK');
        return {ok:false, code:'conflict', note:previous};
      }
      if (!fields.some(key => edits[key] != null)) throw new Error('No fields');
      for (const key of fields) {
        data[key] = edits[key] ?? previous[key];
        if (typeof data[key] !== 'string' || data[key].length > limits[key]) throw new Error('Invalid field');
      }
      if (fields.some(key => data[key] !== previous[key])) {
        const rev = previous.revision+1;
        put.run(scope,rev,Date.now(),author,JSON.stringify(data));
        prune.run(scope,rev-80);
      }
      const note = read(scope);
      db.exec('COMMIT');
      return {ok:true,note};
    } catch(e) { if(db.isTransaction) db.exec('ROLLBACK'); throw e; }
  }
  // Preferences belong to this OS user, not a chat revision. Create the table only on first edit.
  const hasPrefs=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='language_preferences'");
  function preferences(){
    const result={ui:'auto',summary:'auto'};
    if(hasPrefs.get())for(const {kind,locale} of db.prepare('SELECT kind,locale FROM language_preferences').all()){
      if(Object.hasOwn(result,kind)&&choices.includes(locale))result[kind]=locale;
    }
    return result;
  }
  function setLanguage(kind,locale){
    if(!['ui','summary'].includes(kind)||!choices.includes(locale))throw new Error('Invalid preference');
    db.exec('CREATE TABLE IF NOT EXISTS language_preferences (kind TEXT PRIMARY KEY, locale TEXT NOT NULL) WITHOUT ROWID');
    db.prepare('INSERT OR REPLACE INTO language_preferences (kind,locale) VALUES (?,?)').run(kind,locale);
    return preferences();
  }
  return {read, save, isChecked, setChecked, preferences, setLanguage, close:()=>db.close()};
}
