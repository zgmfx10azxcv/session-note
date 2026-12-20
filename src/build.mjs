import {checksums} from '../scripts/runtime.mjs';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'), dest=join(root,'plugins/thread-notes');
const deps=resolve(process.env.THREAD_BUILD_DEPS||root,'node_modules');
const require=createRequire(join(deps,'loader.cjs'));
const {build}=require('esbuild');
const read=path=>readFileSync(path,'utf8');
const packages=new Set();
async function compile(file,platform,format){
 const result=await build({absWorkingDir:root,entryPoints:['src/'+file],nodePaths:[deps],platform,format,minify:true,
  target:platform==='browser'?'es2022':'node24',bundle:true,write:false,metafile:true,legalComments:'inline'});
 for(const path of Object.keys(result.metafile.inputs)){
   if(!path.includes('node_modules/'))continue;
   let dir=dirname(resolve(root,path));
   while(dir!==deps&&dir!=='/'&&!existsSync(join(dir,'package.json')))dir=dirname(dir);
   while(dir!==deps&&dir!=='/'&&!JSON.parse(read(join(dir,'package.json'))).name){
     dir=dirname(dir);while(dir!=='/'&&!existsSync(join(dir,'package.json')))dir=dirname(dir);
   }
   if(dir!=='/'&&dir!==deps)packages.add(dir);
 }
 return result.outputFiles[0].text;
}
const js=await compile('panel.mjs','browser','iife');
const server=await compile('server.mjs','node','cjs');
const styles=join(deps,'@openai/mcp-extensions');packages.add(styles);
const css=read(join(styles,'styles.css'))+'\n'+read(join(root,'src/panel.css'));
const html=read(join(root,'src/panel.html')).replace('/* THEME */',()=>css).replace('/* APP */',()=>js.replace(/<\/script/gi,'<\\/script'));
writeFileSync(join(dest,'panel.html'),html);
writeFileSync(join(dest,'server.cjs'),server);
let licenses='';
for(const dir of [...packages].sort()){
 const p=JSON.parse(read(join(dir,'package.json')));
 licenses+=p.name+' '+p.version+' ('+p.license+')\n';
 const file=['LICENSE','LICENSE.md','LICENSE.txt','LICENSE-MIT','License','COPYING','license'].find(f=>existsSync(join(dir,f)));
 if(file)licenses+=read(join(dir,file)).replace(/[ \t]+$/gm,'')+'\n';
 else console.warn('Check license',p.name);
 licenses+='\n';
}
writeFileSync(join(dest,'THIRD-PARTY.txt'),licenses);
console.log('Built server and panel:',server.length,html.length,'bytes (approx)');
writeFileSync(join(root,'scripts/runtime-sha256.json'),JSON.stringify(checksums(root),null,2)+'\n');

// Pin all executable inputs loaded before the runtime manifest is verified.
const bootstrap=join(root,'install.sh');
const version=JSON.parse(read(join(root,'package.json'))).version;
const inputs=checksums(root,[
  'package.json','plugins/thread-notes/run.sh','scripts/runtime-sha256.json',
  ...['install.sh','install.mjs','disable.mjs','managed.mjs','transaction.mjs','check.mjs','runtime.mjs'].map(n=>'scripts/'+n)
]);
const hashes=Object.entries(inputs).map(([name,sum])=>sum+'  '+name).join('\n');
const script=read(bootstrap).replace(/^  release=v[\d.]+$/m,'  release=v'+version)
  .replace(/(<<'HASHES'\n)[\s\S]*?^HASHES$/m,(_,start)=>start+hashes+'\nHASHES');
if(!script.includes(hashes))throw new Error('Missing installer hash block');
writeFileSync(bootstrap,script);

// The Windows installer materializes the same layout with a native launcher.
const windowsInputs = hashesForWindows();
function hashesForWindows(){
  const common = JSON.parse(read(join(root,'scripts/runtime-sha256.json')));
  delete common['plugins/thread-notes/run.sh'];
  const result = {};
  const pin = (dest,source=dest) => {
    const digest = checksums(root,[source])[source];
    result[dest] = {source,digest};
    return digest;
  };
  for(const name of Object.keys(common)) {
    common[name]=pin(name,name==='plugins/thread-notes/mcp.json'?'scripts/windows/mcp.json':name);
  }
  common['plugins/thread-notes/run.ps1']=pin('plugins/thread-notes/run.ps1','scripts/windows/run.ps1');
  writeFileSync(join(root,'scripts/windows/runtime-sha256.json'),JSON.stringify(common,null,2)+'\n');
  pin('scripts/runtime-sha256.json','scripts/windows/runtime-sha256.json');
  for(const name of Object.keys(inputs).filter(n=>n.endsWith('.mjs')||n==='package.json'))pin(name);
  return result;
}
const powershell = join(root,'install.ps1');
const pins = Object.entries(windowsInputs).map(([dest,{source,digest}])=>
  "        '"+dest+"' = @('"+source+"', '"+digest+"')").join('\n');
const windowsScript=read(powershell)
  .replace(/\$release = 'v[\d.]+'/,"$release = 'v"+version+"'")
  .replace(/(\$files = \[ordered\]@\{\n)[\s\S]*?^    }/m,(_,start)=>start+pins+'\n    }');
if(!windowsScript.includes(pins))throw new Error('Missing PowerShell hash block');
writeFileSync(powershell,windowsScript);
