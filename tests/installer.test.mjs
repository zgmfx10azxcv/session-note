import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {readdirSync, renameSync, utimesSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {installManaged} from '../scripts/managed.mjs';
import {files, checksums} from '../scripts/runtime.mjs';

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
      if (file.endsWith('/run.sh')) continue;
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
  assert(!existsSync(join(dest,'plugins/thread-notes/run.sh')));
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
    const [base,version,phase] = process.argv.slice(1);
    const client = {
      source() {
        if (phase==='start') process.exit(71);
        return {root:join(base,'marketplace'),marketplaceSource:{sourceType:'local'}};
      },
      installed:()=>({enabled:true}),
      enable(){process.exit(71)}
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

// Exercise the exact README pipelines offline. Only the final installer is
// replaced with a marker so CI never modifies a developer's ChatGPT profile.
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
  "-qfsSu github $raw"|"-qfsSL $raw")
    if [[ "$MODE" == public ]]; then test "$1" = -qfsSL; else test "$1" = -qfsSu; fi
    if [[ "$FAIL" == raw ]]; then exit 22; fi
    if [[ "$FAIL" == partial ]]; then head -n 10 "$HOME/raw"; exit 18; fi
    cat "$HOME/raw" ;;
  "-qfsSL --proto =https -u github https://api.github.com/repos/zgmfx10azxcv/session-note/tarball/v${version} -o "*)
    test "$MODE" = private
    cp "$ARCHIVE" "$8" ;;
  "-qfsSL --proto =https https://github.com/zgmfx10azxcv/session-note/archive/refs/tags/v${version}.tar.gz -o "*)
    test "$MODE" = public
    cp "$ARCHIVE" "$6" ;;
  *) exit 40 ;;
esac
if [[ "$FAIL" == archive && "$*" != *"$raw" ]]; then exit 18; fi
`,{mode:0o700});
  const readme = readFileSync(join(root,'README.md'),'utf8');
  const commands = [...readme.matchAll(/^```sh\n([^\n]+)/gm)].map(m=>m[1]);
  return (shell,mode,fail='') => {
    const result = spawnSync(shell,['-f','-c',commands[mode==='private'?0:1]],{
      cwd:root,encoding:'utf8',
      env:{PATH:temp+':/usr/bin:/bin',HOME:temp,TMPDIR:work,MODE:mode,FAIL:fail,MARKER:marker,
        ARCHIVE:join(temp,fail==='mismatch'?'mismatch.tar.gz':fail==='corrupt'?'raw':'fixture.tar.gz')}
    });
    assert.ifError(result.error);
    assert.deepEqual(readdirSync(work),[]);
    assert.equal(existsSync(marker),!fail,result.stderr);
    if (fail) assert.notEqual(result.status,0);
    else assert.equal(result.status,0,result.stderr);
  };
}

for (const shell of ['zsh','bash']) {
  for (const mode of ['private','public']) {
    test(mode+' GitHub Raw command checks both downloads in '+shell,t=>{
      const run=bootstrap(t);
      for (const reason of ['raw','partial','archive','corrupt','mismatch']) run(shell,mode,reason);
      run(shell,mode);
    });
  }
}
