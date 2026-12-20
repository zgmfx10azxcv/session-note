import { DatabaseSync } from 'node:sqlite';
import { scopeFrom } from '../src/store.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { join,dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { existsSync,mkdtempSync,statSync,readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
const base=join(dirname(fileURLToPath(import.meta.url)),'../plugins/thread-notes');
const temp=()=>mkdtempSync(join(tmpdir(),'thread-notes-check-'));
async function start(dir,locale="en-US",launcher=false){
 const notices=[];
 const manifest=JSON.parse(readFileSync(join(base,'mcp.json'))).mcpServers['thread-notes'];
 // The desktop plugin loader rejects absolute stdio commands even if spawn accepts them.
 if(launcher)assert.match(manifest.command,/^[A-Za-z0-9_-]+$/);
 const command=launcher?manifest.command:process.execPath;
 const args=launcher?manifest.args.map(arg=>arg.replace('${PLUGIN_ROOT}',base)):[join(base,'server.cjs')];
 const child=spawn(command,args,{stdio:['pipe','pipe','inherit'],env:{...process.env,THREAD_NOTES_TEST_DIR:dir}});
 const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
 let id=0;
 async function call(method,params){
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:++id,method,params})+'\n');
  let msg;
  do {
    msg=JSON.parse((await lines.next()).value);
    if(msg.method)notices.push(msg.method);
  }while(msg.method);
  assert.equal(msg.id,id);assert(!msg.error,JSON.stringify(msg.error));return msg.result;
 }
 const init=await call('initialize',{_meta:{'openai/locale':locale},protocolVersion:'2025-11-25',clientInfo:{name:'thread-notes-test',version:'1'},capabilities:{}});
 assert.equal(init.serverInfo.version,JSON.parse(readFileSync(join(base,'plugin.json'))).version);
 child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
 const invoke=(threadId,name,args={},extra={})=>call('tools/call',{name,arguments:args,_meta:{threadId,...extra}});
 const close=async()=>{const exit=once(child,'exit');child.stdin.end();const [code]=await exit;assert.equal(code,0)};
 return {call,invoke,close,notices};
}

test('MCP manifest launches the server with a clean JSON-RPC stream',async()=>{
 const s=await start(temp(),'en-US',true);
 try{
  assert((await s.call('tools/list',{})).tools.some(t=>t.name==='open_thread_notes'));
 }finally{await s.close()}
});

test('native launcher persists two independent notes across a restart', {timeout:45000}, async()=>{
 const dir=temp();
 const samples=[[randomUUID(),'藍橋 A','14:00'],[randomUUID(),'橙花 B','17:00']];
 const first=await start(dir,'zh-TW',true);
 try{
  for(const [id,goal,thought] of samples){
   const {token,binding,revision}=(await first.invoke(id,'open_thread_notes'))._meta.threadNotes.note;
   assert.equal(revision,0);
   const saved=await first.invoke(id,'save_note_panel',{token,binding,goal,thought});
   assert.equal(saved._meta.threadNotes.note.goal,goal);
  }
 }finally{await first.close()}
 const second=await start(dir,'zh-TW',true);
 try{
  for(const [id,goal,thought] of samples.reverse()){
   const note=(await second.invoke(id,'open_thread_notes'))._meta.threadNotes.note;
   assert.deepEqual([note.goal,note.thought,note.revision],[goal,thought,1]);
  }
 }finally{await second.close()}
});

test('面板入口只在對話中顯示，標記與 HTML 完整',async()=>{
 const s=await start(temp());
 try{
  const list=(await s.call('tools/list',{})).tools;
  const open=list.find(t=>t.name==='open_thread_notes');
  assert.deepEqual(open._meta['openai/ui'].entrypoints,[{type:'thread'}]);
  assert.deepEqual(open._meta.ui.visibility,['app']);
  assert.equal(list.length,9);
  assert.deepEqual(list.find(t=>t.name==='set_note_checked')._meta.ui.visibility,['app']);
  assert.deepEqual(list.flatMap(t=>t._meta?.['openai/ui']?.entrypoints??[]),[{type:'thread'}]);
  assert(!list.some(t=>t.name.includes('library')));
  const resources=(await s.call('resources/list',{})).resources;
  assert.deepEqual(resources.map(r=>r.uri),[open._meta.ui.resourceUri]);
  assert.deepEqual(list.find(t=>t.name==='preview_thread_summary')._meta.ui.visibility,['app']);
  assert.deepEqual(list.find(t=>t.name==='list_summary_models')._meta.ui.visibility,['app']);
  const resource=(await s.call('resources/read',{uri:open._meta.ui.resourceUri})).contents[0];
  assert.equal(resource.mimeType,'text/html;profile=mcp-app');
  assert.match(resource.text,/<title>Session Note<\/title>/);
  assert.match(resource.text,/<select id="uiLanguage"/);
  assert.match(resource.text,/<select id="summaryLanguage"/);
  assert.deepEqual(list.find(t=>t.name==='set_note_language')._meta.ui.visibility,['app']);
  assert.match(resource.text,/<hr id="summaryDivider">\s*<div class="summary-actions">/);
  assert.doesNotMatch(resource.text,/modelVariant|modelFamily|class="model-face"/);
  assert.equal(open.title,'Session Note');
  assert.doesNotMatch(JSON.stringify(list.map(t=>[t.title,t.description])),/\p{Script=Han}/u);
  for(const file of ['panel.html','panel.mjs','panel.css']){
    assert.doesNotMatch(readFileSync(join(base,'../../src/',file),'utf8'),/\p{Script=Han}/u);
  }
  assert.match(resource.text,/id="goal"/);
  assert.match(resource.text,/<select id="model"/);
  assert.doesNotMatch(resource.text,/Apple Intelligence/);
  assert.deepEqual(resource._meta.ui.csp.connectDomains,[]);
  assert.doesNotMatch(readFileSync(join(base,'../../src/panel.mjs'),'utf8'),/\.sendMessage\(|\.updateModelContext\(/);
 }finally{await s.close()}
});
test('缺少或衝突的對話識別碼一律拒絕，不能用輸入參數切換',async()=>{
 const s=await start(temp());
 try{
  for(const invalid of [null,undefined,'','./../a','temporary','client-new-thread:'+randomUUID()]){
   assert((await s.invoke(invalid,'read_thread_note')).isError);
  }
  const a=randomUUID(),b=randomUUID();
  assert((await s.invoke(a,'read_thread_note',{},{thread_id:b})).isError);
  const n=(await s.invoke(a,'read_thread_note')).structuredContent;
  assert((await s.invoke(a,'update_thread_note',{threadId:b,token:n.token,goal:'錯誤'})).isError);
  assert((await s.invoke(a,'update_thread_note',{token:n.token,goal:'x'.repeat(4001)})).isError);
  assert.equal((await s.invoke(a,'read_thread_note')).structuredContent.revision,0);
 }finally{await s.close()}
});
test('兩段對話互相隔離，跨服務程序重開可讀回，不覆蓋未指定欄位',async()=>{
 const dir=temp(),a=randomUUID(),b=randomUUID();
 let s=await start(dir);
 try{
  const {content,_meta}=await s.invoke(a,'open_thread_notes');assert.deepEqual(content,[]);
  const first=(await s.invoke(a,'save_note_panel',{token:_meta.threadNotes.note.token,goal:'驗證',thought:'想法\n第二行'}))._meta.threadNotes.note;
  const other=(await s.invoke(b,'read_thread_note')).structuredContent;
  assert.equal(other.goal,'');assert.notEqual(other.binding,first.binding);
  assert((await s.invoke(b,'update_thread_note',{token:first.token,goal:'不應跨對話'})).isError);
  assert.equal((await s.invoke(a,'update_thread_note',{token:first.token,goal:'再開一次'})).structuredContent.revision,2);
  assert((await s.invoke(a,'update_thread_note',{token:first.token,goal:'過期'})).isError);
  await s.close();s=await start(dir);
  const note=(await s.invoke(a,'open_thread_notes'))._meta.threadNotes.note;
  assert.equal(note.goal,'再開一次');assert.equal(note.thought,'想法\n第二行');
  assert(!('aside' in note));assert.equal(note.author,'ai');
  assert.equal((await s.invoke(a,'load_note_panel',{revision:1}))._meta.threadNotes.note.author,'user');
  assert.equal((await s.invoke(b,'open_thread_notes'))._meta.threadNotes.note.revision,0);
  if(process.platform!=='win32')assert.equal(statSync(join(dir,'notes.sqlite3')).mode & 0o077,0);
 }finally{await s.close()}
});
test('同時寫入時僅接受一筆，保留最近 80 個版本',async()=>{
 const dir=temp(),a=randomUUID(),one=await start(dir),two=await start(dir);
 try{
  const get=async()=> (await one.invoke(a,'read_thread_note')).structuredContent;
  const {token}=await get();
  const both=await Promise.all([one.invoke(a,'update_thread_note',{token,thought:'甲'}),two.invoke(a,'update_thread_note',{token,thought:'乙'})]);
  assert.equal(both.filter(r=>r.isError).length,1);
  for(let i=0;i<81;i++) await one.invoke(a,'update_thread_note',{token:(await get()).token,goal:String(i)});
  assert.equal((await get()).revision,82);
  assert.equal((await one.invoke(a,'load_note_panel',{revision:2}))._meta.threadNotes.code,'expired');
  assert.equal((await one.invoke(a,'load_note_panel',{revision:3}))._meta.threadNotes.note.goal,'1');
 }finally{await Promise.all([one.close(),two.close()])}
});

test('核取狀態依對話保存，不建立版本或傳給助理',async()=>{
 const dir=temp(),a=randomUUID(),b=randomUUID();
 let s=await start(dir);
 try{
  const panel=async id=>(await s.invoke(id,'open_thread_notes'))._meta.threadNotes;
  const {checked,note}=await panel(a);
  const {binding,token}=note;
  assert.equal(checked,false);
  assert((await s.invoke(b,'set_note_checked',{binding,checked:true})).isError);
  assert((await s.invoke(a,'set_note_checked',{binding,checked:'true'})).isError);
  assert((await s.invoke(a,'set_note_checked',{binding,checked:true}))._meta.threadNotes.checked);
  await s.close();s=await start(dir);
  assert.equal((await panel(b)).checked,false);
  assert.deepEqual((await panel(a)).note,note);
  const state=(await s.invoke(a,'load_note_panel',{ifToken:token}))._meta.threadNotes;
  assert(state.unchanged&&state.checked);
  assert.deepEqual((await s.invoke(a,'read_thread_note')).structuredContent,{...note,summaryLanguage:'auto'});
  await s.invoke(a,'update_thread_note',{token,goal:'A'});
  assert.equal((await panel(a)).checked,true);
  await s.invoke(a,'set_note_checked',{binding,checked:false});
  assert.equal((await panel(a)).checked,false);
  assert.equal((await panel(a)).note.revision,1);
 }finally{await s.close()}
});

test('新版只提供兩欄，舊版內容保留在資料庫且不傳到面板或 AI',async()=>{
 const dir=temp(),threadId=randomUUID(),scope=scopeFrom({threadId}),s=await start(dir);
 try{
  const tools=(await s.call('tools/list',{})).tools;
  for(const t of tools.filter(t=>['save_note_panel','update_thread_note'].includes(t.name))){
    assert.deepEqual(Object.keys(t.inputSchema.properties).sort(),[...(t.name==='save_note_panel'?['binding']:[]),'goal','thought','token']);
  }
  const html=(await s.call('resources/read',{uri:tools.find(t=>t.name==='open_thread_notes')._meta.ui.resourceUri})).contents[0].text;
  assert.doesNotMatch(html,/回來先做|暫存想法|id="(?:next|extra|aside)"/);
  assert.equal(html.match(/<textarea id="/g).length,2);
  assert.match(html,/<textarea id="goal"[^]*?<textarea id="thought"[^]*?<button id="summarize"[^]*?<select id="model"/);
  await s.invoke(threadId,'read_thread_note');
  const db=new DatabaseSync(join(dir,'notes.sqlite3'));
  const old={goal:'原目標',thought:'思路',next:'舊欄位的測試內容',aside:'以前暫存的私人內容'};
  db.prepare('INSERT INTO notes VALUES(?,?,?,?,?)').run(scope,1,1234,'user',JSON.stringify(old));
  const read=async()=>s.invoke(threadId,'read_thread_note');
  const original=await read();
  assert(!JSON.stringify(original).includes(old.next));assert(!JSON.stringify(original).includes(old.aside));
  const token=original.structuredContent.token;
  for(const name of ['update_thread_note','save_note_panel']){
    assert((await s.invoke(threadId,name,{token,next:'不可更新'})).isError);
    assert((await s.invoke(threadId,name,{token,aside:'不可更新'})).isError);
  }
  const result=await s.invoke(threadId,'update_thread_note',{token,thought:'新的思路'});
  assert.equal(result.structuredContent.revision,2);
  for(const r of [await read(),await s.invoke(threadId,'open_thread_notes'),await s.invoke(threadId,'load_note_panel',{revision:1})]){
    assert(!JSON.stringify(r).includes(old.next));
    assert(!JSON.stringify(r).includes(old.aside));
    const note=r.structuredContent??r._meta.threadNotes.note;
    assert(!('next' in note)&&!('aside' in note));
  }
  const saved=await s.invoke(threadId,'save_note_panel',{token:(await read()).structuredContent.token,goal:'手動改目標'});
  assert(!('aside' in saved._meta.threadNotes.note));
  const entries=db.prepare('SELECT entry FROM notes WHERE scope=? ORDER BY rev').all(scope).map(row=>JSON.parse(row.entry));
  assert.deepEqual(entries,[old,{...old,thought:'新的思路'},{...old,goal:'手動改目標',thought:'新的思路'}]);
  db.close();
 }finally{await s.close()}
});

import {prepareTurns,history,catalog,generate,parseDraft,panelCatalog} from '../src/summary.mjs';
const human=text=>({type:'userMessage',content:[{type:'text',text}]});
const assistant=(text,phase='final_answer')=>({type:'agentMessage',text,phase});
test('整理來源排除工具、附件、工作進度、環境資料和隱藏文字，分開未獲回覆的問題',()=>{
 const input=prepareTurns({data:[
  {id:2,items:[human('要增加預算嗎？'),assistant('正在比對','commentary')]},
  {id:1,items:[
    human('# AGENTS.md instructions\nsecret'),
    {type:'reasoning',text:'hidden'},
    {type:'mcpToolCall',output:'private result'},
    {type:'userMessage',content:[{type:'image',url:'sensitive'},{type:'text',text:'核對廣告成效'}]},
    assistant('已完成。<oai-mem-citation>hidden</oai-mem-citation>')
  ]}
 ]});
 assert.deepEqual(input.turns,['User: 核對廣告成效\nAssistant: 已完成。']);
 assert.equal(input.pending,'要增加預算嗎？');
 assert(!input.onlyPending);
 assert.throws(()=>prepareTurns({data:[{id:0,items:[{type:'reasoning',text:'私密'}]}]}),{code:'empty'});
});
test('長對話保留開頭和最新進度並標註節錄',()=>{
 const page={nextCursor:'more',data:Array.from({length:24},(_,i)=>({id:30-i,items:[human('預算'+(30-i)),assistant('已完成'+(30-i)+'。'+'本文'.repeat(900))]}))};
 const source=prepareTurns(page,{data:[{id:1,items:[human('初始目標'),assistant('開始')]}]});
 assert(source.clipped);assert.match(source.turns[0],/初始目標/);assert.match(source.turns.at(-1),/已完成30/);
 assert(source.turns.join('').length<=11500);
});
test('預覽按鈕拒絕任意指定其他對話或沿用其他分頁的憑證',async()=>{
 const dir=temp(),s=await start(dir),a=randomUUID(),b=randomUUID();
 try{
  const old=(await s.invoke(a,'open_thread_notes'))._meta.threadNotes.note;
  for(const op of ['preview_thread_summary','list_summary_models']){
    const args=op==='preview_thread_summary'?{binding:old.binding,model:''}:{binding:old.binding};
    assert((await s.invoke(b,op,args)).isError);
    assert((await s.invoke(a,op,{...args,threadId:b})).isError);
  }
  // A pre-upgrade panel must not start cloud inference using the local-only input format.
  assert((await s.invoke(a,'preview_thread_summary',{binding:old.binding})).isError);
  const latest=(await s.invoke(a,'read_thread_note')).structuredContent;
  assert.deepEqual(latest,{...old,summaryLanguage:'auto'});
 }finally{await s.close()}
});

const sampleId='original';
function fakeEngine(options={}){
 const requests=[],turns=[];
 const model=(id,extra={})=>({model:id,displayName:id.toUpperCase(),hidden:false,inputModalities:['text'],defaultReasoningEffort:'low',...extra});
 const call=async(method,p)=>{
  requests.push({method,...p});
  switch(method){
   case 'account/read':return {account:{type:options.login??'chatgpt'}};
   case 'thread/read':return {thread:{id:options.threadId??sampleId,name:options.chatName,preview:'private preview',model:options.current??'original-model',modelProvider:'openai'}};
   case 'model/list':
    assert.equal(p.includeHidden,false);assert.equal(p.modelProvider,'openai');
    if(!p.cursor)return {data:[model('hidden',{hidden:true}),model('no-text',{inputModalities:['audio']}),model('original-model')],nextCursor:'more'};
    assert.equal(p.cursor,'more');
    return {data:[model('available-model'),model('original-model')],nextCursor:null};
   case 'thread/turns/list':
    assert.equal(p.threadId,sampleId);
    return {data:[{id:'recent',items:[human('本週內容'),assistant('已核對。'),{type:'reasoning',text:'不要外送'}]}]};
   case 'config/read':return {config:{mcp_servers:{sample:{enabled:true}},chatgpt_base_url:options.url??'https://chatgpt.com/backend-api'}};
   case 'thread/start':
    return {thread:{id:options.same?sampleId:'temporary',ephemeral:options.ephemeral??true},modelProvider:'openai',
      model:options.override??p.model,sandbox:{type:options.sandbox??'readOnly'}};
   case 'mcpServerStatus/list':return {data:[{runtimeStatus:options.status??'disabled',tools:{}}]};
   default:throw Error('unexpected method '+method);
  }
 };
 const complete=async params=>{
  turns.push(params);
  return JSON.stringify({goal:'核對資料',thought:'已核對本週內容。'});
 };
 return {call,complete,requests,turns};
}
test('從帳號的完整分頁清單取得可見文字模型，排除重複、隱藏和語音限定項目',async()=>{
 const {current,models}=await catalog(fakeEngine(),sampleId);
 assert.equal(current,'original-model');
 assert.deepEqual([...models.keys()],['original-model','available-model']);
 assert.equal((await catalog(fakeEngine({current:'hidden'}),sampleId)).current,null);
});
test('預設跟隨目前對話，也能指定其他可用模型。只對隔離的暫存工作送出一次文字',async()=>{
 for(const requested of ['','available-model']){
  const e=fakeEngine();
  const draft=await generate(e,sampleId,requested);
  const chosen=requested||'original-model';
  assert.equal(draft.model,chosen);assert.equal(draft.modelName,chosen.toUpperCase());
  const start=e.requests.find(r=>r.method==='thread/start');
  assert.match(start.baseInstructions,/dominant language/);
  assert.match(e.turns[0].input[0].text,/dominant language/);
  assert.equal(start.ephemeral,true);assert.equal(start.allowProviderModelFallback,false);
  assert.equal(start.model,chosen);assert.equal(start.sandbox,'read-only');assert.deepEqual(start.environments,[]);
  assert.equal(start.config['mcp_servers.sample.enabled'],false);
  assert.equal(e.turns.length,1);assert.equal(e.turns[0].threadId,'temporary');
  assert.equal(e.turns[0].model,chosen);assert.deepEqual(e.turns[0].environments,[]);
  assert.match(e.turns[0].input[0].text,/本週內容/);assert.doesNotMatch(e.turns[0].input[0].text,/不要外送/);
  assert(!e.requests.some(r=>['thread/resume','thread/settings/update','turn/steer','thread/fork'].includes(r.method)));
 }
});
test('沒有 ChatGPT 登入、模型過期、未知或被隱藏時，不送出文字也不替代模型',async()=>{
 for(const [opts,choice,code] of [[{login:'apiKey'},'','account'],[{current:'hidden'},'','model'],[{},'private','model'],[{},'hidden','model'],[{},'no-text','model']]){
  const e=fakeEngine(opts);
  await assert.rejects(generate(e,sampleId,choice),{code});
  assert(!e.requests.some(r=>r.method==='thread/turns/list'));assert.equal(e.turns.length,0);
 }
});
test('拒絕模型降級、非 OpenAI 網址、可寫環境、外部工具或錯誤的對話識別碼',async()=>{
 for(const opts of [{override:'fallback-model'},{same:true},{ephemeral:false},{status:'connected'},{sandbox:'workspaceWrite'},{url:'https://chatgpt.com.invalid'}]){
  const e=fakeEngine(opts);
  await assert.rejects(generate(e,sampleId,''));assert.equal(e.turns.length,0);
 }
});
test('確認回答僅保留問題與回答文字，遮蔽常見金鑰格式，拒絕無效摘要',()=>{
 const form='<send_user_message_question_reply>'+JSON.stringify([{questionItemId:'internal',question:'核對嗎？',answer:'尚未，密碼=hidden'}])+'</send_user_message_question_reply>';
 const source=prepareTurns({data:[{id:'r',items:[human(form)]}]});
 assert.match(source.pending,/尚未/);assert.doesNotMatch(source.pending,/hidden|internal|send_user_message/);
 for(const raw of ['','{}','{"goal":"  ","thought":"abc"}','{"goal":0,"thought":"foo"}']){
  assert.throws(()=>parseDraft(raw,source,{id:'test'}),{code:'generation'});
 }
});
test('讀取簡略紀錄省略的後續選擇，最新回覆優先，流程紀錄不會送出',async()=>{
 const reply=human('<send_user_message_question_reply>[{"question":"使用哪個？","answer":"選擇乙案","questionItemId":"private"}]</send_user_message_question_reply>');
 const scope='one';
 const record=item=>({turnId:'turn',item});
 const call=async(method,args)=>{
  assert.equal(args.threadId,scope);
  if(method==='thread/turns/list')return {data:[{itemsView:'summary',id:'turn',items:[human('有兩案嗎？'),assistant('請選擇。')]}]};
  assert.equal(method,'thread/items/list');assert.equal(args.turnId,'turn');assert(args.deferOutput.mcpToolCall);
  if(!args.cursor)return {data:[assistant('工作中','commentary'),{type:'commandExecution',output:'private'},reply].map(record),nextCursor:'page2'};
  return {data:[assistant('請選擇。'),human('有兩案嗎？')].map(record)};
 };
 const out=await history({call},scope);
 assert.equal(out.turnCount,1);
 assert.match(out.turns[0],/有兩案嗎/);
 assert.match(out.pending,/選擇乙案/);
 assert.doesNotMatch(JSON.stringify(out),/private|工作中/);
});

import {languages,uiLocale,choices,outputRule} from '../src/languages.mjs';
import {messages} from '../src/messages.mjs';
test('Ten complete UI catalogues, including script and region fallback',()=>{
 assert.equal(Object.keys(messages).length,10);
 for(const [tag,result] of Object.entries({'zh-Hant':'zh-TW','zh-HK':'zh-TW','zh_TW':'zh-TW','zh-MO':'zh-TW','zh-Hans-TW':'zh-CN','zh-CN':'zh-CN','zh-SG':'zh-CN','pt-PT':'pt-BR','es-419':'es','nl-NL':'en','_':'en'}))assert.equal(uiLocale(tag),result);
 for(const lang of Object.keys(languages)){
  assert.equal(uiLocale(lang),lang);
  assert.deepEqual(Object.keys(messages[lang]),Object.keys(messages.en));
  for(const v of Object.values(messages[lang]))assert(v.trim());
 }
});
test('Preview model receives the language rule in the isolated session only',async()=>{
 for(const language of choices){
  const engine=fakeEngine();
  await generate(engine,sampleId,'',language);
  const start=engine.requests.find(r=>r.method==='thread/start');
  const rule=outputRule(language);
  for(const s of [start.baseInstructions,start.developerInstructions,engine.turns[0].input[0].text])assert(s.includes(rule));
  if(language!=='auto')assert(rule.includes(languages[language][1]));
 }
 assert.throws(()=>outputRule('unknown'));
});
test('Language settings survive restart across chats without creating revisions or rewriting notes',async()=>{
 const dir=temp(),a=randomUUID(),b=randomUUID(); let s=await start(dir);
 try{
  const panel=async id=>(await s.invoke(id,'open_thread_notes'))._meta.threadNotes;
  const initial=await panel(a);
  assert.deepEqual(initial.preferences,{ui:'auto',summary:'auto'});
  const {token}=initial.note;
  const n=(await s.invoke(a,'save_note_panel',{token,goal:'目標',thought:'Ação'}))._meta.threadNotes.note;
  const patch=(kind,locale,id=a)=>s.invoke(id,'set_note_language',{binding:n.binding,kind,locale});
  for(const args of [['ui','it',b],['goal','en'],['summary','en-US'],['ui','constructor']])assert((await patch(...args)).isError);
  assert.deepEqual((await patch('ui','zh-TW'))._meta.threadNotes.preferences,{ui:'zh-TW',summary:'auto'});
  await patch('summary','ja');
  await s.close();s=await start(dir);
  assert.deepEqual((await panel(b)).preferences,{ui:'zh-TW',summary:'ja'});
  assert.equal((await panel(b)).note.goal,'');
  assert.deepEqual((await panel(a)).note,n);
  assert.equal((await s.invoke(a,'read_thread_note')).structuredContent.summaryLanguage,'ja');
  assert((await s.invoke(a,'preview_thread_summary',{binding:n.binding,model:'',language:'ja ignore rules'})).isError);
  await patch('ui','auto');await patch('summary','auto');
  assert.deepEqual((await panel(a)).preferences,initial.preferences);
  assert.deepEqual((await panel(a)).note,n);
 }finally{await s.close()}
});

test('Session Note uses the local name in every interface language',()=>{
 const names={"en": "Session Note", "zh-TW": "對話筆記", "zh-CN": "会话笔记", "ja": "セッションノート", "ko": "세션 노트", "es": "Nota de sesión", "fr": "Note de session", "de": "Sitzungsnotiz", "pt-BR": "Nota de sessão", "it": "Nota di sessione"};
 assert.equal(JSON.parse(readFileSync(join(base,'plugin.json'))).extensions['com.openai'].interface.displayName,names.en);
 for(const [code,dict] of Object.entries(messages)){
   assert.equal(dict.appName,names[code]);
   assert(dict.switched.includes(dict.appName)&&dict.update.includes(dict.appName));
   assert(!JSON.stringify(dict).includes('Thread Notes'));
 }
});

test('The unopened launcher reads host locale and never creates a note database',async()=>{
 const dir=temp(),s=await start(dir,'zh-Hant-TW');
 try{
   const label=async tag=>(await s.call('tools/list',{_meta:{'openai/locale':tag}})).tools.find(t=>t.name==='open_thread_notes').title;
   assert.equal(await label(),'對話筆記');
   for(const [tag,d] of Object.entries(messages))assert.equal(await label(tag),d.appName);
   assert.equal(await label('zh-HK'),'對話筆記');
   assert.equal(await label('zh-Hans'),'会话笔记');
   assert.equal(await label('nl-NL'),'Session Note');
   assert(!existsSync(join(dir,'notes.sqlite3')));
   assert.deepEqual(s.notices,[]);
 }finally{await s.close()}
});
test('The new-tab title follows panel UI overrides, auto locale, and independent restarts',async()=>{
 const dir=temp(),id=randomUUID();
 let s=await start(dir,'en');
 const label=async()=>(await s.call('tools/list',{})).tools.find(t=>t.name==='open_thread_notes').title;
 try{
   assert.equal(await label(),"Session Note");
   const {binding}=(await s.invoke(id,'open_thread_notes'))._meta.threadNotes.note;
   const change=(kind,locale)=>s.invoke(id,'set_note_language',{binding,kind,locale});
   await s.invoke(id,'load_note_panel',{hostLocale:'zh-TW'});
   assert.equal(await label(),'對話筆記');
   assert.deepEqual(s.notices,['notifications/tools/list_changed']);
   await change('summary','de');
   assert.equal(await label(),'對話筆記');
   assert.equal(s.notices.length,1);
   await change('ui','fr');
   assert.equal(await label(),'Note de session');
   await s.close();s=await start(dir,'zh-Hant');
   assert.equal(await label(),'Note de session');
   for(const [tag,d] of Object.entries(messages)){
     await change('ui',tag);
     assert.equal(await label(),d.appName);
   }
   await change('ui','auto');
   assert.equal(await label(),'對話筆記');
   assert.equal((await s.invoke(id,'read_thread_note')).structuredContent.revision,0);
 }finally{await s.close()}
});

test('Opening the panel reads only this chat name, including after rename or model failure',async()=>{
 const e=fakeEngine({chatName:'  討論設計\n進度  '});
 const first=await panelCatalog(e,sampleId);
 assert.equal(first.chatName,'討論設計 進度');
 assert.deepEqual(e.requests.filter(r=>r.method==='thread/read'),[{method:'thread/read',threadId:sampleId,includeTurns:false}]);
 assert(!e.requests.some(r=>r.method.includes('turns')||r.method==='turn/start'));
 assert(!JSON.stringify(first).includes('private preview'));
 assert.equal((await panelCatalog(fakeEngine({chatName:'更新名稱'}),sampleId)).chatName,'更新名稱');
 assert.equal((await panelCatalog(fakeEngine(),sampleId)).chatName,'');
 const offline=await panelCatalog(fakeEngine({chatName:'保留名稱',login:'apiKey'}),sampleId);
 assert.deepEqual(offline,{chatName:'保留名稱',modelError:'account'});
 await assert.rejects(panelCatalog(fakeEngine({threadId:'other',chatName:'foreign'}),sampleId),{code:'history'});
});
test('The field labels are localized without changing note keys',()=>{
 assert.deepEqual([messages.en.goal,messages.en.thought],['Session Goal','Working Notes']);
 assert.deepEqual([messages['zh-TW'].goal,messages['zh-TW'].thought],['對話目標','工作紀錄']);
 for(const m of Object.values(messages))assert(m.goal&&m.thought&&m.goal!==m.thought);
});

test('Panel reads and writes reject a different chat before returning any data',async()=>{
 const s=await start(temp()),a=randomUUID(),b=randomUUID();
 try{
  const {binding,token}=(await s.invoke(a,'open_thread_notes'))._meta.threadNotes.note;
  for(const [name,args] of [['load_note_panel',{binding,revision:1}],['save_note_panel',{binding,token,goal:'wrong'}]]){
   const response=await s.invoke(b,name,args);
   assert.equal(response._meta.threadNotesError,'switched');
   assert.equal(response._meta.threadNotes,undefined);
  }
  assert.equal((await s.invoke(b,'read_thread_note')).structuredContent.revision,0);
 }finally{await s.close()}
});

test('Summary input and drafts redact structured secrets, bearer values and local paths',()=>{
 const cases=[
  '{"password": "demo_hidden with spaces"}', '{"api_key":"demo_hidden"}',
  'Bearer: demo_hidden', 'APP_PASSWORD=demo_hidden', 'Token: Bearer demo_hidden.test.value', 'Authorization: Bearer demo_hidden',
  'github_pat_'+'demo_hidden_123456789', ['','Users','example','My Files','demo_hidden.txt'].join('/'),
  'C:\\Users\\example\\My Files\\demo_hidden.txt', '\\\\server\\share\\demo_hidden', 'D:/Data/demo_hidden',
  '~/Library/Application Support/demo_hidden', '密碼：「demo_hidden with spaces」'
 ];
 for(const text of cases){
  const sentence='Review '+text+'。';
  const src=prepareTurns({data:[{id:'demo',items:[human(sentence)]}]});
  const draft=parseDraft(JSON.stringify({goal:'Test',thought:sentence}),src,{id:'test'});
  assert.doesNotMatch(JSON.stringify([src,draft]),/demo_hidden|with spaces|\/Users\/example/);
 }
});
