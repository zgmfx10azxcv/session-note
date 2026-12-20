import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {symlinkSync, readdirSync, renameSync, utimesSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {installManaged} from '../scripts/managed.mjs';
import {files, checksums, windows, launcher} from '../scripts/runtime.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const manifest = 'plugins/thread-notes/plugin.json';
const version = JSON.parse(readFileSync(join(root,manifest))).version;

function setup(t) {
  const temp = mkdtempSync(join(tmpdir(),'session-note-'));
  t.after(() => rmSync(temp,{recursive:true,force:true}));
  const base = join(temp,'Session Note');
  const dest = join(base,'marketplace');
  const client = {
    source() { return this.registration; },
    installed() { return {enabled:!!this.enabled}; },
    addSource(dir) { this.registration = {root:dir,marketplaceSource:{sourceType:'local'}}; },
    removeSource() { this.registration = null; this.enabled = null; },
    enable(next) {
      assert.equal(JSON.parse(readFileSync(join(this.registration.root,manifest))).version,next);
      if (next === this.reject) throw new Error('Activation failed');
      this.enabled = next;
    }
  };
  const install = (overrides={}) => installManaged({base,root,version,client,...overrides});
  function legacy() {
    const dir = join(temp,'old');
    for (const file of files) {
      if (file.endsWith('/'+launcher)) continue;
      mkdirSync(dirname(join(dir,file)),{recursive:true});
      copyFileSync(join(root,file),join(dir,file));
    }
    writeFileSync(join(dir,manifest), JSON.stringify({name:'thread-notes',version:'0.6.12'}));
    client.registration = {root:dir,marketplaceSource:{
      sourceType:'git',source:'https://github.com/zgmfx10azxcv/session-note.git'
    }};
    client.enabled = '0.6.12';
  }
  return {base,dest,client,install,legacy,temp};
}

test('fresh install and repeat use the same persistent runtime files', t => {
  const {install,dest,client} = setup(t);
  install();
  install();
  assert.equal(client.source().root,dest);
  assert.equal(client.enabled,version);
  assert.deepEqual(checksums(dest),checksums(root));
  assert(!existsSync(join(dest,'scripts')));
});

test('the previous Git source can be migrated without Git', t => {
  const {install,dest,client,legacy} = setup(t);
  legacy();
  install();
  assert.equal(client.enabled,version);
  assert.equal(client.source().root,dest);
  assert.deepEqual(checksums(dest),checksums(root));
});

test('activation failure restores the legacy runtime as a local source', t => {
  const {install,dest,client,legacy} = setup(t);
  legacy();
  client.reject = version;
  assert.throws(install,/Activation failed/);
  assert.equal(client.enabled,'0.6.12');
  assert.equal(client.source().root,dest);
  assert(!existsSync(join(dest,'plugins/thread-notes/'+launcher)));
  client.reject = null;
  install();
  assert.equal(client.enabled,version);
});

test('a failed managed update restores the previous folder and re-enables it', t => {
  const {install,dest,client} = setup(t);
  install();
  writeFileSync(join(dest,manifest),JSON.stringify({name:'thread-notes',version:'0.6.13'}));
  const before = checksums(dest);
  client.reject = version;
  assert.throws(install,/Activation failed/);
  assert.equal(client.enabled,'0.6.13');
  assert.deepEqual(checksums(dest),before);
});

test('invalid staged checksums leave the active source untouched', t => {
  const {install,dest,client,temp} = setup(t);
  install();
  const damaged = join(temp,'damaged');
  mkdirSync(join(damaged,'scripts'),{recursive:true});
  for (const file of files) {
    mkdirSync(dirname(join(damaged,file)),{recursive:true});
    copyFileSync(join(root,file),join(damaged,file));
  }
  writeFileSync(join(damaged,'scripts/runtime-sha256.json'),'{}');
  assert.throws(() => install({root:damaged}),/failed verification/);
  assert.equal(client.enabled,version);
  assert.deepEqual(checksums(dest),checksums(root));
});

test('refuse unrelated sources, unmarked folders and concurrent installs', t => {
  const {install,base,dest,client} = setup(t);
  client.addSource(root);
  assert.throws(install,/Another source/);
  assert.equal(client.source().root,root);
  client.registration.marketplaceSource = {sourceType:'git', source:'https://example.com/other.git'};
  assert.throws(install,/Another source/);
  client.removeSource();
  mkdirSync(dest);
  assert.throws(install,/Another source/);
  mkdirSync(join(base,'.install-lock'));
  assert.throws(install,/retry after 15 minutes/);
  assert(existsSync(dest));
});

test('do not replace a newer version', t => {
  const {install,dest,client} = setup(t);
  install();
  assert.throws(() => install({version:'0.0.1'}),/downgrade/);
  assert.equal(client.enabled,version);
  assert.deepEqual(checksums(dest),checksums(root));
});

function interrupt(base,version,phase) {
  const result = spawnSync(process.execPath,['--input-type=module','-e',`
    import {join} from 'node:path';
    import {installManaged} from './scripts/managed.mjs';
    import fs from 'node:fs';
    import {syncBuiltinESMExports} from 'node:module';
    const [base,version,phase] = process.argv.slice(1);
    let journalWrites = 0;
    const rename = fs.renameSync;
    fs.renameSync = (source,target) => {
      rename(source,target);
      if (phase==='commit' && target===join(base,'.install-lock','state.json') && ++journalWrites===3) process.exit(71);
      if (phase==='gap' && source===join(base,'marketplace')) process.exit(71);
      if (phase==='archive' && target.startsWith(join(base,'backup-'))) process.exit(71);
    };
    syncBuiltinESMExports();
    const client = {
      source() {
        if (phase==='start') process.exit(71);
        return {root:join(base,'marketplace'),marketplaceSource:{sourceType:'local'}};
      },
      installed:()=>({enabled:true}),
      enable(){if (phase==='enable') process.exit(71)}
    };
    installManaged({root:process.cwd(),base,version,client});
  `,base,version,phase],{cwd:root,encoding:'utf8'});
  assert.equal(result.status,71,result.stderr);
}

test('an OS lock is released after abrupt exit and rejects concurrent writers', t => {
  const {base,client,install} = setup(t);
  interrupt(base,version,'start');
  const current = client.source;
  client.source = function() {
    client.source = current;
    assert.throws(install,/installation is running/);
    return current.call(this);
  };
  install();
  assert.equal(client.enabled,version);
  assert(!existsSync(join(base,'.install-lock')));
});

test('interrupted activation restores and re-enables the verified old copy before retrying',t=>{
  const {base,dest,client,install} = setup(t);
  install();
  writeFileSync(join(dest,manifest),JSON.stringify({name:'thread-notes',version:'0.6.15'}));
  const enabled = [];
  const original = client.enable;
  client.enable = function(v) { enabled.push(v); original.call(this,v); };
  interrupt(base,version,'enable');
  install();
  assert.deepEqual(enabled,['0.6.15',version]);
  assert.deepEqual(checksums(dest),checksums(root));
});

test('restore a missing marketplace before the CLI tries to load its manifest',t=>{
  const {base,dest,install,client}=setup(t);
  install();
  interrupt(base,version,'gap');
  assert(!existsSync(dest));
  const source=client.source.bind(client);
  client.source=()=>{
    if (!existsSync(join(dest,files[0]))) throw new Error('Missing registered manifest');
    return source();
  };
  install();
  assert.deepEqual(checksums(dest),checksums(root));
  assert(!existsSync(join(base,'.install-lock')));
});

for (const legacy of [false,true]) {
  test('archive and report previous files after a committed interruption, v0.6.17 journal='+legacy,t=>{
    const {base,dest,install}=setup(t);
    install();
    writeFileSync(join(dest,'extra'),'keep');
    interrupt(base,version,'commit');
    const state=join(base,'.install-lock/state.json');
    const {work}=JSON.parse(readFileSync(state));
    if (legacy) writeFileSync(state,JSON.stringify({work}));
    const messages=[];
    t.mock.method(console,'error',m=>messages.push(m));
    install();
    install();
    const saved=join(base,'backup-'+work.slice(-6));
    assert.equal(readFileSync(join(saved,'extra'),'utf8'),'keep');
    assert(messages.some(m=>m.includes(saved)));
    assert(!existsSync(join(base,work,'previous')));
    assert(!existsSync(state));
    assert.deepEqual(checksums(dest),checksums(root));
  });
}

test('backup name collision keeps both folders and reports the retained path',t=>{
  const {base,dest,install}=setup(t);
  install();
  writeFileSync(join(dest,'extra'),'keep');
  interrupt(base,version,'commit');
  const {work}=JSON.parse(readFileSync(join(base,'.install-lock/state.json')));
  const collision=join(base,'backup-'+work.slice(-6));
  mkdirSync(collision);
  writeFileSync(join(collision,'extra'),'unrelated');
  const messages=[];
  t.mock.method(console,'error',m=>messages.push(m));
  install();
  const original=join(base,work,'previous');
  assert.equal(readFileSync(join(original,'extra'),'utf8'),'keep');
  assert.equal(readFileSync(join(collision,'extra'),'utf8'),'unrelated');
  assert(messages.some(m=>m.includes(original)));
});

test('missing managed folder and identity errors point to separate repair steps',t=>{
  const {dest,client,install}=setup(t);
  install();
  rmSync(join(dest,manifest));
  assert.throws(install,/SN-02.*plugin.json.*ThreadNotes/);
  rmSync(dest,{recursive:true});
  assert.throws(install,/SN-01.*unregister/i);
  assert.equal(client.source().root,dest);
  assert(!existsSync(dest));
});

test('a crash after archiving old files leaves a committed installation',t=>{
  const {base,dest,install}=setup(t);
  install();
  writeFileSync(join(dest,'extra'),'saved');
  interrupt(base,version,'archive');
  install();
  const backup=readdirSync(base).find(n=>n.startsWith('backup-'));
  assert.equal(readFileSync(join(base,backup,'extra'),'utf8'),'saved');
  assert.deepEqual(checksums(dest),checksums(root));
});

test('stop on ambiguous identity without overwriting the original',t=>{
  const {dest,install}=setup(t);
  install();
  writeFileSync(join(dest,manifest),'{}');
  assert.throws(install,/Cannot identify/);
  assert.equal(readFileSync(join(dest,manifest),'utf8'),'{}');
});

for (const registered of [true,false]) {
  test('repair missing runtime and preserve original files, registered='+registered,t=>{
    const {base,dest,client,install}=setup(t);
    install();
    if(!registered) client.removeSource();
    rmSync(join(dest,'plugins/thread-notes/panel.html'));
    writeFileSync(join(dest,'plugins/thread-notes/server.cjs'),'damaged');
    install();
    assert.deepEqual(checksums(dest),checksums(root));
    const backup=readdirSync(base).find(n=>n.startsWith('backup-'));
    assert.equal(readFileSync(join(base,backup,'plugins/thread-notes/server.cjs'),'utf8'),'damaged');
    assert.equal(client.enabled,version);
  });
}

test('keep nested extras outside the active plugin, including symlinks',t=>{
  const {base,dest,install,temp}=setup(t);
  install();
  const extra='plugins/thread-notes/assets/user';
  mkdirSync(join(dest,extra));
  writeFileSync(join(dest,extra,'a'),'keep');
  symlinkSync(temp,join(dest,extra,'link'),windows?'junction':'dir');
  install();
  install();
  const copies=readdirSync(base).filter(n=>n.startsWith('backup-'));
  assert.equal(copies.length,1);
  assert.equal(readFileSync(join(base,copies[0],extra,'a'),'utf8'),'keep');
  assert(!existsSync(join(dest,extra)));
});

test('a symlink in a required path cannot trigger automatic repair',t=>{
  const {dest,install}=setup(t);
  install();
  const file='plugins/thread-notes/assets';
  rmSync(join(dest,file),{recursive:true});
  symlinkSync(join(root,file),join(dest,file),windows?'junction':'dir');
  assert.throws(install,/symlink/);
});

test('an interrupted repair never enables the damaged copy',t=>{
  const {dest,base,install,client}=setup(t);
  install();
  rmSync(join(dest,'plugins/thread-notes/panel.html'));
  interrupt(base,version,'enable');
  const enable=client.enable.bind(client);
  client.enable=v=>{assert.deepEqual(checksums(dest),checksums(root));enable(v);};
  install();
  assert.equal(client.enabled,version);
});

test('preserve the backup and journal if recovery cannot verify the files',t=>{
  const {base,dest,install} = setup(t);
  install();
  interrupt(base,version,'enable');
  const work = readdirSync(base).find(n=>n.startsWith('.update-'));
  const backup = join(base,work,'previous',manifest);
  writeFileSync(backup,'damaged');
  assert.throws(install,/Cannot safely restore/);
  assert(existsSync(backup));
  assert(existsSync(join(base,'.install-lock','state.json')));
  assert.deepEqual(checksums(dest),checksums(root));
});

test('an old empty lock with a single legacy backup recovers after the grace period',t=>{
  const {base,dest,install} = setup(t);
  install();
  const work=mkdtempSync(join(base,'.update-'));
  renameSync(dest,join(work,'previous'));
  const lock=join(base,'.install-lock');
  mkdirSync(lock);
  const past = new Date(Date.now()-16*60000);
  utimesSync(lock,past,past);
  install();
  assert(!existsSync(lock));
  assert.deepEqual(checksums(dest),checksums(root));
});

// Exercise the exact README commands offline. Only the final installer is
// replaced with a marker so tests never modify a developer's ChatGPT profile.
function bootstrap(t) {
  const {temp} = setup(t);
  const work = join(temp,'temp folder');
  mkdirSync(work);
  const marker = join(temp,'managed');
  const stub = 'set -eu\ntest "$1" = --managed\nprintf installed > "$MARKER"\n';
  const digest = createHash('sha256').update(stub).digest('hex');
  const raw = readFileSync(join(root,'install.sh'),'utf8')
    .replace(/^[0-9a-f]{64}  scripts\/install\.sh$/m,digest+'  scripts/install.sh');
  writeFileSync(join(temp,'raw'),raw);
  for (const [,name] of raw.matchAll(/^[0-9a-f]{64}  (.+)$/gm)) {
    const path = join(temp,'snapshot',name);
    mkdirSync(dirname(path),{recursive:true});
    if(name==='scripts/install.sh') writeFileSync(path,stub);
    else copyFileSync(join(root,name),path);
  }
  function archive(file) {
    const tar=spawnSync('tar',['-czf',file,'snapshot'],{cwd:temp});
    assert.equal(tar.status,0);
  }
  archive('fixture.tar.gz');
  writeFileSync(join(temp,'snapshot','package.json'),'{}');
  archive('mismatch.tar.gz');
  writeFileSync(join(temp,'curl'),`#!/bin/bash
set -eu
raw="https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh"
case "$*" in
  "-qfsSL $raw")
    if [[ "$FAIL" == raw ]]; then exit 22; fi
    if [[ "$FAIL" == partial ]]; then head -n 10 "$HOME/raw"; exit 18; fi
    cat "$HOME/raw"
    if [[ "$FAIL" == late ]]; then exit 18; fi ;;
  "-qfsSL --proto =https https://github.com/zgmfx10azxcv/session-note/archive/refs/tags/v${version}.tar.gz -o "*)
    cp "$ARCHIVE" "$6" ;;
  *) exit 40 ;;
esac
if [[ "$FAIL" == archive && "$*" != *"$raw" ]]; then exit 18; fi
`,{mode:0o700});
  return (shell,source,fail='') => {
    const text=readFileSync(join(root,source),'utf8');
    const entry=source.endsWith('.sh') ? text : text.split(/^## /m)[2].match(/^```sh\n([^\n]+)\n```/m)?.[1];
    assert.ok(entry,source);
    const args=['-c',entry];
    const result = spawnSync(shell,['-f',...args],{
      cwd:root,encoding:'utf8',
      env:{PATH:temp+':/usr/bin:/bin',HOME:temp,TMPDIR:work,FAIL:fail,MARKER:marker,
        ARCHIVE:join(temp,fail==='mismatch'?'mismatch.tar.gz':fail==='corrupt'?'raw':'fixture.tar.gz')}
    });
    assert.ifError(result.error);
    assert.deepEqual(readdirSync(work),[]);
    assert.equal(existsSync(marker),!fail,result.stderr);
    if (fail) assert.notEqual(result.status,0);
    else assert.equal(result.status,0,result.stderr);
  };
}

for (const shell of windows ? [] : ['zsh','bash']) {
  for (const source of ['README.md','README.zh-TW.md','scripts/github.sh']) {
    test(source+' GitHub Raw command checks both downloads in '+shell,t=>{
      const run=bootstrap(t);
      for (const reason of ['raw','partial','late','archive','corrupt','mismatch']) run(shell,source,reason);
      run(shell,source);
    });
  }
}

test('a failed first registration cannot leave a stale local source',t=>{
  const {client,install,dest}=setup(t);
  const register=client.addSource.bind(client);
  client.addSource=dir=>{ register(dir); throw new Error('Partial registration'); };
  assert.throws(install,/Partial registration/);
  assert.equal(client.source(),null);
  assert(!existsSync(dest));
  client.addSource=register;
  install();
  assert.equal(client.enabled,version);
});

test('unreadable recovery state preserves the active folder and journal',t=>{
  const {base,dest,install}=setup(t);
  install();
  const lock=join(base,'.install-lock');
  mkdirSync(lock);
  const path=join(lock,'state.json');
  writeFileSync(path,'{');
  assert.throws(install,/Cannot safely restore/);
  assert.equal(readFileSync(path,'utf8'),'{');
  assert.deepEqual(checksums(dest),checksums(root));
});

test('unknown recovery records cannot discard an interrupted backup',t=>{
  const {base,dest,install}=setup(t);
  install();
  interrupt(base,version,'gap');
  const state=join(base,'.install-lock','state.json');
  const record=JSON.parse(readFileSync(state));
  const backup=join(base,record.work,'previous');
  writeFileSync(state,JSON.stringify({work:record.work,unknown:true}));
  assert.throws(install,/Cannot safely restore/);
  assert(!existsSync(dest));
  assert.deepEqual(checksums(backup),checksums(root));
  assert(existsSync(state));
  writeFileSync(state,JSON.stringify(record));
  install();
  assert.deepEqual(checksums(dest),checksums(root));
});

test('SN-01 recognizes only the intended extended Windows path',async()=>{
  const {reportsMissingSource}=await import('../scripts/runtime.mjs');
  const dest='C:\\使用者\\Session Note\\marketplace';
  const prefix='- \x60local-thread-notes\x60 at \\\\?\\';
  assert(reportsMissingSource(prefix+dest.toLowerCase()+': missing',dest,true));
  assert(!reportsMissingSource(prefix+dest+'-other: missing',dest,true));
  assert(!reportsMissingSource(prefix.replace('local-thread','other')+dest+': missing',dest,true));
});

test('late health check failure restores the installed but disabled version',t=>{
  const {client,install,dest}=setup(t);
  install();
  writeFileSync(join(dest,manifest),JSON.stringify({name:'thread-notes',version:'0.7.0'}));
  client.enabled=null;
  client.installed=()=>({installed:true,enabled:!!client.enabled});
  client.disable=v=>{assert.equal(v,'0.7.0');assert.equal(client.enabled,v);client.enabled=null;};
  client.checkLaunch=()=>{throw new Error('SN-04');};
  assert.throws(install,/SN-04/);
  assert.equal(client.enabled,null);
  assert.equal(JSON.parse(readFileSync(join(dest,manifest))).version,'0.7.0');
  delete client.checkLaunch;
  install();
  assert.equal(client.enabled,version);
});

test('fresh failed activation removes the cached plugin before the source',t=>{
  const {client,install,dest}=setup(t);
  let removed=false;
  client.checkLaunch=()=>{throw new Error('SN-04');};
  client.uninstall=()=>{assert.equal(client.source().root,dest);removed=true;};
  assert.throws(install,/SN-04/);
  assert(removed);
  assert(!client.source());
  assert(!existsSync(dest));
});

test('interrupted activation restores disabled state before another attempt',t=>{
  const {base,dest,install,client}=setup(t);
  install();
  writeFileSync(join(dest,manifest),JSON.stringify({name:'thread-notes',version:'0.7.0'}));
  interrupt(base,version,'enable');
  const journal=join(base,'.install-lock/state.json');
  const state=JSON.parse(readFileSync(journal));
  writeFileSync(journal,JSON.stringify({...state,installed:true,enabled:false}));
  const restored=[];
  client.disable=v=>{restored.push(v);client.enabled=null;};
  install();
  assert.deepEqual(restored,['0.7.0']);
  assert.equal(client.enabled,version);
});
