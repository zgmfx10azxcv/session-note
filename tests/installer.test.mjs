import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readdirSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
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
  assert.throws(install,/EEXIST/);
  assert(existsSync(dest));
});

test('do not replace a newer version', t => {
  const {install,dest,client} = setup(t);
  install();
  assert.throws(() => install({version:'0.0.1'}),/downgrade/);
  assert.equal(client.enabled,version);
  assert.deepEqual(checksums(dest),checksums(root));
});

// Exercise both downloads without real credentials, network access or a Codex profile.
function bootstrap(t) {
  const {temp} = setup(t);
  const work = join(temp,'temp folder');
  mkdirSync(work);
  mkdirSync(join(temp,'snapshot/scripts'),{recursive:true});
  const marker = join(temp,'managed');
  writeFileSync(join(temp,'snapshot/scripts/install.sh'),[
    'set -eu',
    'test "$1" = --managed',
    'printf installed > "$MARKER"'
  ].join('\n'));
  const tar = spawnSync('tar',['-czf','fixture.tar.gz','snapshot'],{cwd:temp});
  assert.equal(tar.status,0);
  writeFileSync(join(temp,'curl'),`#!/bin/bash
set -eu
case "$*" in
  '-qfsSu github https://raw.githubusercontent.com/zgmfx10azxcv/session-note/main/install.sh')
    if [[ "$FAIL" == raw ]]; then exit 22; fi
    if [[ "$FAIL" == partial ]]; then head -n 10 install.sh; exit 18; fi
    cat install.sh ;;
  "-qfsSL --proto =https -u github https://api.github.com/repos/zgmfx10azxcv/session-note/tarball/main -o "*)
    test "$MODE" = private
    cp "$ARCHIVE" "$8"
    if [[ "$FAIL" == archive ]]; then exit 18; fi
    if [[ "$FAIL" == corrupt ]]; then echo bad > "$8"; fi ;;
  "-qfsSL --proto =https https://github.com/zgmfx10azxcv/session-note/archive/refs/heads/main.tar.gz -o "*)
    test "$MODE" = public
    cp "$ARCHIVE" "$6" ;;
  *) exit 40 ;;
esac
`,{mode:0o700});
  const readme = readFileSync(join(root,'README.md'),'utf8');
  const command = readme.match(/^```sh\n([^\n]+)/m)[1];
  return (shell,fail='',mode='private') => {
    const result = spawnSync(shell,['-f','-c',mode === 'private' ? command : 'bash install.sh'],{
      cwd:root,encoding:'utf8',
      env:{PATH:temp+':/usr/bin:/bin', HOME:temp, TMPDIR:work, MODE:mode, FAIL:fail,
        MARKER:marker,ARCHIVE:join(temp,'fixture.tar.gz')}
    });
    assert.ifError(result.error);
    assert.deepEqual(readdirSync(work),[]);
    assert.equal(existsSync(marker),!fail,result.stderr);
    if (fail) assert.notEqual(result.status,0);
    else assert.equal(result.status,0,result.stderr);
  };
}

for (const shell of ['zsh','bash']) {
  test('private GitHub Raw command runs the managed installer in '+shell,t => {
    bootstrap(t)(shell);
  });
}
test('raw or archive download failures never run the managed installer',t => {
  const run = bootstrap(t);
  for (const reason of ['raw','partial','archive','corrupt']) run('zsh',reason);
});
test('public bootstrap does not request authentication',t => {
  bootstrap(t)('bash','','public');
});
