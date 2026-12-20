import {isAbsolute} from 'node:path';
import {spawn} from 'node:child_process';
import {accessSync,constants} from 'node:fs';
import {createInterface} from 'node:readline';
import {setTimeout as later} from 'node:timers';

const windows=process.platform==='win32';
export const engineDirectory=windows?process.env.SESSION_NOTE_DATA:'/';
const desktop='/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex';
export const failure=code=>Object.assign(new Error(code),{code});

function classify(error,otherwise){
  const detail=String(error?.message??'')+' '+JSON.stringify(error?.codexErrorInfo||{});
  if(/usage.limit|rate.limit|quota|\b429\b/i.test(detail))return 'quota';
  if(/not logged in|unauthori[sz]ed|sign in|\b401\b/i.test(detail))return 'account';
  if(/model.{0,55}(not (available|supported|found|allowed)|unavailable|does not exist)|unsupported model|\b403\b/i.test(detail))return 'model';
  if(/offline|connection|network|dns/i.test(detail))return 'network';
  return otherwise;
}

// Private stdio, with no API keys, parent thread IDs, or shell evaluation.
export async function withEngine(signal,timeout,run){
  if(signal?.aborted)throw failure('cancelled');
  const env={};
  const keys=windows
    ? ['USERPROFILE','LOCALAPPDATA','APPDATA','TEMP','TMP','SystemRoot','WINDIR','PATH','PATHEXT','ComSpec','CODEX_HOME','LANG']
    : ['HOME','CODEX_HOME','PATH','LANG','LC_ALL','USER','LOGNAME','TMPDIR','SHELL'];
  for(const key of keys){
    if(process.env[key])env[key]=process.env[key];
  }
  const cli=windows?process.env.SESSION_NOTE_CODEX:[desktop,'/opt/homebrew/bin/codex','/usr/local/bin/codex'].find(file=>{
    try{accessSync(file,constants.X_OK);return true}catch{return false}
  })||'codex';
  if(windows&&(!cli||!isAbsolute(cli)||!engineDirectory))throw failure('engine');
  const args=['app-server','--stdio','-c','analytics.enabled=false','-c','web_search="disabled"'];
  for(const feature of ['apps','plugins','hooks','memories','shell_tool','multi_agent_v2'])args.push('--disable',feature);
  const child=spawn(cli,args,{env,stdio:['pipe','pipe','ignore'],cwd:engineDirectory,windowsHide:true});
  const lines=createInterface({input:child.stdout});
  const pending=new Map();
  let seq=0,closed=false,stop,watch=null;
  const interrupted=new Promise((_,reject)=>{stop=reject});
  function send(o){if(!closed)child.stdin.write(JSON.stringify(o)+'\n')}
  function abort(code){
    if(closed)return;
    stop(failure(code));close();
  }
  function close(){
    if(closed)return;
    if(watch?.turnId&&!watch.done)send({method:'turn/interrupt',id:++seq,params:{threadId:watch.threadId,turnId:watch.turnId}});
    closed=true;
    clearTimeout(timer);signal?.removeEventListener('abort',cancel);
    pending.clear();lines.close();child.stdin.end();
    if(child.exitCode==null){
      const force=later(()=>child.kill(),900);force.unref();child.once('exit',()=>clearTimeout(force));
    }
  }
  const cancel=()=>abort('cancelled');
  const timer=later(()=>abort('timeout'),timeout);
  signal?.addEventListener('abort',cancel,{once:true});
  child.once('error',()=>abort('engine'));child.once('exit',()=>abort('engine'));
  child.stdin.on('error',()=>abort('engine'));
  function call(method,params,code='engine'){
    if(closed)return Promise.reject(failure('cancelled'));
    return new Promise((resolve,reject)=>{
      pending.set(++seq,{resolve,reject,code});send({id:seq,method,params});
    });
  }
  lines.on('line',line=>{
    try{
      const msg=JSON.parse(line);
      if(msg.method){
        // Do not approve file access, interactive prompts, or tool requests.
        if(msg.id!=null){send({id:msg.id,error:{code:-32601,message:'No actions allowed'}});return abort('unsafe')}
        if(!watch||msg.params?.threadId!==watch.threadId)return;
        const {item,turn}=msg.params;
        if(msg.method==='turn/started')watch.turnId=turn.id;
        if(msg.method==='item/started'&&/toolcall|commandexecution|filechange|websearch|imagegen|collab/i.test(item?.type||''))return abort('unsafe');
        if(msg.method==='item/completed'&&item?.type==='agentMessage'&&item.phase!=='commentary')watch.text=item.text;
        if(msg.method==='turn/completed'){
          watch.done=true;
          if(turn.status!=='completed')return abort(classify(turn.error,'generation'));
          watch.finish({id:turn.id,text:watch.text});
        }
        return;
      }
      const p=pending.get(msg.id);if(!p)return;pending.delete(msg.id);
      if(msg.error)p.reject(failure(classify(msg.error,p.code)));else p.resolve(msg.result);
    }catch{abort('engine')}
  });
  async function complete(params){
    if(watch)throw failure('unsafe');
    const result=new Promise(finish=>{watch={threadId:params.threadId,finish}});
    const reply=await call('turn/start',params,'generation');
    watch.turnId=reply.turn.id;
    const message=await result;
    if(message.id!==watch.turnId||!message.text)throw failure('generation');
    return message.text;
  }
  try{
    return await Promise.race([interrupted,(async()=>{
      await call('initialize',{clientInfo:{name:'local_thread_notes',version:'0.7.1'},capabilities:{experimentalApi:true}});
      send({method:'initialized'});
      return run({call,complete});
    })()]);
  }finally{close()}
}
