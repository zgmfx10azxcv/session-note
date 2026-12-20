// Verify the folder layout and release identity without invoking a plugin.
import {checksums, windows, launcher} from './runtime.mjs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {readFileSync,lstatSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const read=path=>{
  const file=new URL(path,root);
  assert(lstatSync(file).isFile(),path);
  return readFileSync(file,'utf8');
};
const json=path=>JSON.parse(read(path));
assert.deepEqual(checksums(fileURLToPath(root)),json('scripts/runtime-sha256.json'),'Runtime checksum mismatch');
const marketplace=json('.agents/plugins/marketplace.json');
assert.equal(marketplace.name,'local-thread-notes');
assert.equal(marketplace.plugins.length,1);
const [item]=marketplace.plugins;
assert.equal(item.name,'thread-notes');
assert.deepEqual(item.source,{source:'local',path:'./plugins/thread-notes'});
const dir=item.source.path+'/';
const plugin=json(dir+'plugin.json');
assert.equal(plugin.name,item.name);
assert.equal(plugin.version,json('package.json').version);
assert(read(dir+'panel.html').includes(plugin.version));
assert(read(dir+'server.cjs').includes(plugin.version));
assert.equal(plugin.extensions['com.openai'].interface.displayName,'Session Note');
assert.deepEqual(json(dir+'mcp.json').mcpServers,{
  'thread-notes':{type:'stdio',command:windows?'powershell':'bash',
    args:windows?['-NoLogo','-NoProfile','-NonInteractive','-File','${PLUGIN_ROOT}/run.ps1']:['${PLUGIN_ROOT}/run.sh'],cwd:'${PLUGIN_ROOT}'}
});
assert.match(read(dir+launcher),/server\.cjs/);
assert.match(read(dir+'skills/thread-notes/SKILL.md'),/^name: thread-notes$/m);
assert.match(read(dir+'assets/icon.svg'),/<svg/);
assert.match(read(dir+'panel.html'),/<title>Session Note<\/title>/);
assert(read(dir+'server.cjs').includes('open_thread_notes'));
assert.match(read(dir+'THIRD-PARTY.txt'),/Apache License/);
assert.match(read('LICENSE'),/^MIT License/);
console.log('Verified Session Note '+plugin.version+' package layout.');
