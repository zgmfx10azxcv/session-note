// Restore just this plugin's flag through Codex. Do not rewrite config.toml.
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';

const server=spawn(process.argv[2],['app-server','--stdio','-c','analytics.enabled=false'],
  {stdio:['pipe','pipe','ignore'],windowsHide:true});
const send=(method,id,params)=>server.stdin.write(JSON.stringify({method,id,params})+'\n');
process.exitCode=1;
const timer=setTimeout(()=>server.kill(),15000);
try {
  send('initialize',1,{clientInfo:{name:'session_note_restore',version:'1.0.0'}});
  for await (const line of createInterface({input:server.stdout})) {
    const msg=JSON.parse(line);
    if (msg.error) break;
    if (msg.id===1) {
      send('initialized');
      send('config/value/write',2,{keyPath:'plugins.thread-notes@local-thread-notes.enabled',
        value:false,mergeStrategy:'replace'});
    } else if (msg.id===2) {
      if (msg.result?.status==='ok') process.exitCode=0;
      break;
    }
  }
} finally {
  clearTimeout(timer);
  server.stdin.end();
  server.kill();
}
