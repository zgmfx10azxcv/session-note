import {App} from '@modelcontextprotocol/ext-apps';
import manifest from '../plugins/thread-notes/plugin.json';

import {languages,choices,uiLocale} from './languages.mjs';
import {messages} from './messages.mjs';

const app=new App({name:'thread-notes',version:manifest.version},{},{autoResize:false});
const el=id=>document.getElementById(id);
const keys=['goal','thought'];
let hostLocale=document.documentElement.lang||navigator.language;
let prefs={ui:'auto',summary:'auto'},locale='',writingPrefs=false,prefsEpoch=0;
const t=key=>messages[locale]?.[key]??messages.en[key]??messages.en.readError;
function setLabel(id,key){
  const node=el(id);
  node.dataset.i=key;
  node.textContent=t(key);
}
function syncPrefs(p){
  if(!p||writingPrefs||!choices.includes(p.ui)||!choices.includes(p.summary))return;
  prefs=p; renderLanguage();
}
function renderLanguage(){
  const next=prefs.ui==='auto'?uiLocale(hostLocale):prefs.ui;
  for(const kind of ['ui','summary'])el(kind+'Language').value=prefs[kind];
  if(next===locale)return;
  locale=next;
  document.documentElement.lang=locale;
  document.title=t('appName');
  document.querySelectorAll('[data-i]').forEach(node=>node.textContent=t(node.dataset.i));
  for(const [id,key] of Object.entries({refresh:'refresh',history:'historyLabel',settings:'settings',hideSettings:'close'})){
    el(id).title=t(key);el(id).setAttribute('aria-label',t(key));
  }
  for(const k of keys)el(k).placeholder=t(k+'Hint');
  el('suggestion').setAttribute('aria-label',t('preview'));
  el('summarize').title=t('tip');
  picker.setAttribute('aria-label',t('modelLabel'));
  el('uiLanguage').options[0].text=t('autoUI');
  el('summaryLanguage').options[0].text=t('autoSummary');
  if(modelState==='initial')picker.options[0].text=t('loading');
  updatePicker();
  if(past)showPast();
  if(conflict)showConflict();
  if(current&&!past&&!failed&&!saving&&!changed().length)ready();
  resize();
}
function settings(open){
  el('languages').hidden=!open;
  el('settings').setAttribute('aria-expanded',String(open));
  if(open)el('uiLanguage').focus({preventScroll:true});else el('settings').focus({preventScroll:true});
}
el('settings').onclick=()=>settings(el('languages').hidden);
el('hideSettings').onclick=()=>settings(false);
for(const kind of ['ui','summary']){
  const select=el(kind+'Language');
  select.add(new Option('','auto'));
  for(const [code,[label]] of Object.entries(languages)){
    const opt=new Option(label,code);opt.lang=code;select.add(opt);
  }
  select.onchange=async()=>{
    if(writingPrefs||!current||ended)return;
    const {binding}=current, previous=prefs;
    writingPrefs=true;prefsEpoch++;el('prefError').hidden=true;
    prefs={...prefs,[kind]:select.value};renderLanguage();draftButtons();
    try{
      const result=await rpc('set_note_language',{binding,kind,locale:prefs[kind],hostLocale:uiLocale(hostLocale)});
      if(result.binding!==binding||result.preferences?.[kind]!==prefs[kind])throw Error();
      prefs=result.preferences;
    }catch{
      prefs=previous;el('prefError').hidden=false;
    }finally{
      writingPrefs=false;prefsEpoch++;renderLanguage();draftButtons();
    }
  };
}
const changed=()=>keys.filter(k=>el(k).value!==current[k]);
const pick=ks=>Object.fromEntries(ks.map(k=>[k,el(k).value]));
let current=null, conflict=null, past=null, composing=false, connected=false, saving=null,
  loading=false, readingHistory=false, failed=false, pending=null, lastWrite=0, ended=false;

const checkbox=el('checked');
let checking=null,checkEpoch=0;
checkbox.onchange=async()=>{
  if(!current||ended||checking)return;
  const {binding}=current,checked=checkbox.checked;
  checkbox.disabled=true;
  el('checkError').hidden=true;
  checkEpoch++;
  checking=rpc('set_note_checked',{binding,checked});
  try{
    const result=await checking;
    if(result.binding!==binding||result.checked!==checked)throw new PanelError('saveError');
  }catch{
    if(!ended){
      checkbox.checked=!checked;
      el('checkError').hidden=false;
    }
  }finally{
    checking=null;checkEpoch++;draftButtons();
  }
};

// The preview stays out of the editor until the user accepts it.
let generation=null, draft=null;
const draftPane=el('suggestion');
const picker=el('model');
let fetchingModels=false,modelState='initial',lastModelLoad=0,modelRetryDelay=0;
// Only display messages from our panel or our server, never raw transport errors.
class PanelError extends Error {}
const errorKey=(e,fallback)=>e instanceof PanelError?e.message:fallback;
function updatePicker(){
  const opt=picker.selectedOptions[0];
  const followsChat=opt?.value==='';
  if(opt?.dataset.i)opt.text=t(opt.dataset.i);
  const hint=t(followsChat?'follow':'only');
  picker.title=opt&&!opt.disabled&&modelState==='ready'?
    opt.textContent+' · '+hint:t('choose');
  picker.setAttribute('aria-description',hint);
  draftButtons();
}
function displayChatName(name){
  const node=el('chatName');
  const text=typeof name==='string'?name.trim():'';
  const label=text?'['+text+']':'';
  node.replaceChildren();
  if(text){
    const name=document.createElement('span');
    name.textContent=text;
    node.append('[',name,']');
  }
  node.title=label;
  node.hidden=!text;
  el('fallbackName').hidden=!!text;
  if(text)el('heading').setAttribute('aria-label',label);
  else el('heading').removeAttribute('aria-label');
}
async function loadModels(manual=false){
  if(!connected||!current||ended||fetchingModels||generation||draft||past)return;
  const binding=current.binding;
  const firstLookup=modelState==='initial'&&current.revision===0;
  const previous=modelState==='ready'?picker.value:'';
  fetchingModels=true;
  el('modelWarning').hidden=true;
  draftButtons();
  try{
    const r=await rpc('list_summary_models',{binding},{timeout:21000});
    if(ended||current.binding!==binding)return;
    if(r.binding!==binding)throw new PanelError('switched');
    displayChatName(r.chatName);
    if(!r.models?.length)throw new PanelError(r.code||'list');
    const follow=r.models.find(m=>m.id===r.current);
    const options=[];
    if(follow)options.push(new Option(follow.name,''));
    for(const m of r.models)if(m!==follow)options.push(new Option(m.name,m.id));
    const stale=previous&&previous!==follow?.id&&!r.models.some(m=>m.id===previous);
    if(stale||!follow){
      const prompt=new Option('','-');prompt.dataset.i=stale?'reselect':'choose';
      prompt.disabled=true;options.unshift(prompt);
    }
    picker.replaceChildren(...options);
    if(previous&&!stale)picker.value=previous===follow?.id?'':previous;
    else picker.selectedIndex=0;
    modelState='ready';
  }catch(e){
    if(ended)return;
    if(e.message==='switched')return stopPanel('switched');
    // The host can assign an ID before the first turn is readable on disk.
    const code=errorKey(e,'list');
    const waiting=!manual&&(firstLookup||modelState==='waiting')&&['history','empty'].includes(code);
    modelState=waiting?'waiting':'error';
    const label=waiting?'choose':'unavailable';
    picker.replaceChildren(new Option(t(label),'-'));picker.options[0].dataset.i=label;
    if(waiting){
      modelRetryDelay=Math.min(60000,modelRetryDelay*2||8000);
    }else{
      setLabel('modelMessage',code);
      el('modelWarning').hidden=false;
    }
  }finally{
    lastModelLoad=Date.now();fetchingModels=false;
    if(!ended)updatePicker();
  }
}
picker.onchange=()=>{if(!draftPane.hidden&&!generation&&!draft)closeDraft();updatePicker()};
el('reloadModels').onclick=()=>loadModels(true);
function draftButtons(){
  checkbox.disabled=!current||!!(ended||checking||past||readingHistory||failed);
  el('settings').disabled=!current||ended;
  el('uiLanguage').disabled=writingPrefs;
  el('summaryLanguage').disabled=writingPrefs||!!generation;
  picker.disabled=!connected||!current||modelState!=='ready'||!!(fetchingModels||readingHistory||past||failed||conflict||ended||generation||draft);
  el('summarize').disabled=writingPrefs||picker.disabled||!picker.selectedOptions[0]||picker.selectedOptions[0].disabled;
  el('summarize').setAttribute('aria-expanded',String(!draftPane.hidden));
  el('applyDraft').disabled=!draft||!!(saving||failed||conflict||past||composing);
  if(draft||generation)el('history').disabled=true;
}
function closeDraft(){
  const task=generation;
  generation=null;draft=null;
  task?.abort();draftPane.hidden=true;
  el('draftGoal').textContent=el('draftText').textContent='';
  if(current&&!failed&&!saving&&!changed().length)ready();
  draftButtons();
}
function revealDraft(){
  if(!draftPane.hidden&&!keys.some(k=>el(k)===document.activeElement)){
    draftPane.scrollIntoView({block:'nearest',inline:'nearest'});
  }
}
function draftNotice(title,description){
  draftPane.hidden=false;
  setLabel('draftTitle',title);
  setLabel('draftCaption',description);
  el('draftBody').hidden=el('applyDraft').hidden=true;
  setLabel('dismiss',generation?'cancel':'close');
  revealDraft();
}
function renderDraft(){
  if(!draft)return;
  const addGoal=!el('goal').value.trim();
  const before=el('thought').value;
  const exists=before.includes(draft.thought);
  const merged=exists?before:before+(before.trim()?'\n\n':'')+draft.thought;
  const tooLong=merged.length>el('thought').maxLength;
  el('draftGoalGroup').hidden=!addGoal;
  el('draftGoal').textContent=draft.goal;
  el('draftText').textContent=draft.thought;
  el('draftBody').hidden=false;
  setLabel('draftTitle','preview');setLabel('dismiss','discard');
  delete el('draftCaption').dataset.i;
  el('draftCaption').textContent=tooLong?t('tooLong'):
    exists&&!addGoal?t('duplicate'):
    [draft.modelName,draft.clipped?t('partial'):t('turns')+' '+draft.turns,t(addGoal?'addGoal':'append')].join(' · ');
  el('applyDraft').hidden=tooLong||(exists&&!addGoal);
  return {merged,addGoal};
}
el('summarize').onclick=async()=>{
  if(!current||conflict||past||generation||draft||failed||ended||el('summarize').disabled)return;
  const binding=current.binding;
  const model=picker.value;
  const run=new AbortController();
  generation=run;
  draftNotice('generating','wait');
  draftButtons();
  try{
    const r=await rpc('preview_thread_summary',{binding,model,language:prefs.summary},{timeout:62000,signal:run.signal});
    if(ended||generation!==run)return;
    if(r.binding!==binding||current.binding!==binding||!r.draft?.thought)throw new PanelError('switched');
    if(model&&model!==r.draft.model)throw new PanelError('model');
    draft=r.draft;
    renderDraft();revealDraft();
  }catch(e){
    if(generation!==run||ended)return;
    generation=null;
    const msg=errorKey(e,'generation');
    draftNotice('couldNot',msg);
    if(['model','account','list'].includes(msg))void loadModels();
  }finally{
    if(generation===run)generation=null;
    if(!ended)draftButtons();
  }
};
el('dismiss').onclick=closeDraft;
el('applyDraft').onclick=async()=>{
  if(!draft||failed||saving||past||composing||conflict||ended)return;
  const {merged,addGoal}=renderDraft();
  if(el('applyDraft').hidden)return;
  if(addGoal)el('goal').value=draft.goal;
  el('thought').value=merged;
  closeDraft();resize();await flush();
};

function stamp(message,state='ok'){
  document.body.dataset.state=state;
  const clock=el('savedTime'),line=clock.parentElement;
  clock.hidden=message!=='byline';
  if(!clock.hidden){
    const date=new Date(current.updated);
    setLabel('status',current.author==='ai'?'ai':'saved');
    clock.dateTime=date.toISOString();
    clock.textContent=localTime(date);
    line.title=el('status').textContent+' · '+date.toLocaleDateString(locale)+' · '+clock.textContent;
  }else{
    setLabel('status',message);
    clock.textContent='';
    clock.removeAttribute('datetime');
    line.title=t(message);
  }
  el('history').disabled=!current||current.revision<2||!!(past||conflict||saving||loading||failed||changed().length);
  el('refresh').disabled=!!(past||conflict||saving||loading||!connected);
  draftButtons();
}
function localTime(date){
  return date.toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
}
function byline(note){
  const date=new Date(note.updated);
  const time=localTime(date);
  const day=date.toDateString()===new Date().toDateString()?'':date.toLocaleDateString(locale,{month:'short',day:'numeric'})+' · ';
  return t(note.author==='ai'?'ai':'saved')+' · '+day+time;
}
function ready(){
  stamp(current?.updated?'byline':'blank');
}
function resize(){
  for(const key of keys){
    const field=el(key);
    if(!field.clientWidth)continue;
    field.style.height='auto';
    field.style.height=field.scrollHeight+'px';
  }
  if(draft)renderDraft();
}
// A reused panel must not keep any text from the previous chat, even if
// a pending save, model lookup, or history read completes after the switch.
function stopPanel(reason){
  if(ended)return;
  ended=true;connected=false;historyEpoch++;
  clearTimeout(pending);
  current=conflict=past=initialResult=null;
  closeDraft();displayChatName('');
  checkbox.checked=false;el('checkError').hidden=true;
  for(const key of keys)el(key).value='';
  for(const id of ['diff','olderText','when'])el(id).replaceChildren();
  for(const id of ['editor','past','languages','modelWarning'])el(id).hidden=true;
  el('editor').disabled=true;
  problem(reason);
  el('retry').hidden=true;
}
function display(note,skip=[]){
  if(ended)return;
  if(!note||!note.binding||!note.token)throw new PanelError('readError');
  if(current&&current.binding!==note.binding)return stopPanel('switched');
  current=note;
  for(const k of keys) if(!skip.includes(k)&&el(k).value!==note[k])el(k).value=note[k];
  el('editor').disabled=false;
  el('problem').hidden=true;
  failed=false;
  resize();ready();
  if(modelState==='initial')void loadModels();
}
function showText(box,note,fields){
  box.replaceChildren();
  for(const k of fields){
    const label=document.createElement('b'),p=document.createElement('p');
    label.textContent=t(k);p.textContent=note[k]||t('emptyField');
    box.append(label,p);
  }
}
function showConflict(){
  showText(el('diff'),conflict.note,[conflict.remaining[0]]);
}
function problem(message,remote){
  failed=true;
  conflict=remote||null;
  el('problem').hidden=false;
  setLabel('reason',message);
  el('retry').hidden=!!remote;
  el('keep').hidden=el('accept').hidden=el('diff').hidden=!remote;
  if(remote){el('editor').disabled=true;showConflict()}
  stamp(current&&changed().length?'unsaved':'paused','error');
}
const report=e=>{if(!ended)problem(errorKey(e,'localError'))};
function unpack(result){
  if(result?.isError)throw new PanelError(result._meta?.threadNotesError||'readError');
  const data=result?._meta?.threadNotes??result?.structuredContent?.threadNotes;
  if(!data)throw new PanelError('readError');
  return data;
}
async function rpc(name,args={},options={}){
  const epoch=prefsEpoch,checkedAt=checkEpoch;
  if(ended)throw new PanelError('switched');
  if(current&&(name==='load_note_panel'||name==='save_note_panel'))args.binding=current.binding;
  let result;
  try{
    result=unpack(await app.callServerTool({name,arguments:args},{timeout:10000,...options}));
    if(ended)throw new PanelError('switched');
    const binding=result.note?.binding??result.binding;
    if(current&&binding&&binding!==current.binding)throw new PanelError('switched');
  }catch(e){
    if(e instanceof PanelError&&(e.message==='switched'||(current&&e.message==='notSavedChat')))stopPanel('switched');
    throw e;
  }
  if(name==='load_note_panel'){
    if(prefsEpoch===epoch)syncPrefs(result.preferences);
    if(checkedAt===checkEpoch&&!checking)checkbox.checked=!!result.checked;
  }
  return result;
}
let refreshing=null;
function refresh(){
  if(!refreshing)refreshing=loadCurrent().finally(()=>{refreshing=null});
  return refreshing;
}
async function loadCurrent(){
  if(!connected||loading||saving||composing||ended)return;
  if(current&&(conflict||past||failed)){
    // Verify the binding even while the editor is paused, without replacing edits.
    try{await rpc('load_note_panel',{ifToken:current.token})}catch{/* A switch locks the panel in rpc. */}
    return;
  }
  if(current&&changed().length)return flush();
  loading=true;el('refresh').disabled=true;
  try{
    const r=await rpc('load_note_panel',{ifToken:current?.token,hostLocale:uiLocale(hostLocale)});
    if(ended||past||saving||composing||(current&&changed().length))return;
    if(!r.unchanged&&(!current||r.note.revision>=current.revision))display(r.note);
    else{failed=false;el('problem').hidden=true;}
  }catch(e){if(!current||!changed().length)report(e)}
  finally{loading=false;if(!failed&&current&&!saving&&!changed().length)ready()}
}
async function saveOnce(){
  const sent=pick(keys), base=current;
  lastWrite=Date.now();
  stamp('saving','busy');
  const r=await rpc('save_note_panel',{token:base.token,...pick(changed())});
  if(!r.note||r.note.binding!==base.binding)throw new PanelError('switched');
  if(r.code==='conflict'){
    const local=changed();
    const overlaps=local.filter(k=>base[k]!==r.note[k]&&el(k).value!==r.note[k]);
    if(overlaps.length)problem('conflict',{note:r.note,remaining:overlaps});
    else display(r.note,local);
  }else{
    if(!r.ok)throw new PanelError('saveError');
    display(r.note,keys.filter(k=>el(k).value!==sent[k]));
  }
}
// All callers, including teardown, await the entire queue, not just one RPC.
function flush(){
  clearTimeout(pending);
  if(saving)return saving;
  if(!current||ended||past||composing||failed)return;
  if(!changed().length){ready();return}
  saving=Promise.resolve().then(async()=>{
    while(current&&!ended&&!past&&!composing&&!failed&&changed().length)await saveOnce();
  }).catch(report).finally(()=>{
    saving=null;
    if(current&&!failed&&!ended&&!composing)ready();
  });
  return saving;
}
function edit(){
  resize();
  if(failed||composing||!current||past)return;
  clearTimeout(pending);
  if(!changed().length&&!saving){ready();return}
  stamp('saving','busy');
  if(Date.now()-lastWrite>800)void flush();
  else pending=setTimeout(flush,240);
}
for(const key of keys){
  el(key).addEventListener('input',edit);
  el(key).addEventListener('compositionstart',()=>{composing=true;clearTimeout(pending)});
  el(key).addEventListener('compositionend',()=>{composing=false;edit()});
  el(key).addEventListener('blur',flush);
}
window.addEventListener('resize',resize);
el('refresh').onclick=el('retry').onclick=async()=>{
  if(!connected){location.reload();return}
  failed=false;el('problem').hidden=true;
  if(past)exitHistory();
  await refresh();
  void loadModels(true);
};
function resolveField(useSaved){
  if(!conflict||ended)return;
  const {note,remaining}=conflict;
  const key=remaining.shift();
  if(useSaved)el(key).value=note[key];
  if(remaining.length){showConflict();resize();return}
  // Rebase only local changes on the latest snapshot. Untouched fields
  // follow the server, including changes made while our save was in flight.
  const local=changed();
  conflict=null;
  display(note,local);
  void flush();
}
el('accept').onclick=()=>resolveField(true);
el('keep').onclick=()=>resolveField(false);
let historyEpoch=0;
function showPast(){
  el('when').textContent=byline(past)+' · '+t('version')+' '+past.revision;
  showText(el('olderText'),past,keys.filter(k=>past[k]||current[k]));
}
async function preview(revision){
  if(refreshing)await refreshing;
  if(loading||!current||failed||saving||draft||generation||ended||changed().length)return;
  if(!draftPane.hidden)closeDraft();
  const epoch=++historyEpoch;
  readingHistory=loading=true;
  for(const id of ['older','newer','restore','history'])el(id).disabled=true;
  draftButtons();
  try{
    const r=await rpc('load_note_panel',{revision});
    if(epoch!==historyEpoch||ended||changed().length||saving||composing)return;
    if(!r.ok||r.note.binding!==current.binding)throw new PanelError('expired');
    past=r.note;
    el('past').hidden=false;el('editor').hidden=true;
    showPast();
    el('older').disabled=past.revision<=Math.max(current.revision-79,1);
    el('newer').disabled=past.revision>=current.revision-1;
    stamp('past');
  }catch(e){if(epoch===historyEpoch)report(e)}
  finally{
    if(epoch===historyEpoch){
      readingHistory=loading=false;
      el('restore').disabled=failed;
      if(!failed&&!past&&!saving&&!changed().length)ready();
      draftButtons();
    }
  }
}
function exitHistory(){
  historyEpoch++;readingHistory=loading=false;past=null;
  el('past').hidden=true;el('editor').hidden=false;resize();ready();
}
el('history').onclick=()=>preview(current.revision-1);
el('older').onclick=()=>preview(past.revision-1);
el('newer').onclick=()=>preview(past.revision+1);
el('back').onclick=()=>{exitHistory();void refresh()};
el('restore').onclick=()=>{
  if(loading||failed||!past)return;
  const snapshot=past;
  exitHistory();
  for(const k of keys)el(k).value=snapshot[k];
  resize();void flush();
};
function applyContext(ctx={}){
  if(ctx.locale)hostLocale=ctx.locale;
  renderLanguage();
  if(ctx.theme==='light'||ctx.theme==='dark')document.documentElement.dataset.theme=ctx.theme;
  const vars=ctx.styles?.variables||{};
  for(const k of ['--color-background-primary','--color-text-primary','--font-sans'])
    if(vars[k])document.documentElement.style.setProperty(k,vars[k]);
  for(const edge of ['left','right','top','bottom']){
    const n=ctx.safeAreaInsets?.[edge];
    if(Number.isFinite(n))document.documentElement.style.setProperty('--'+edge,Math.max(0,n)+'px');
  }
  const rects=ctx['openai/occludingRects'];
  if(Array.isArray(rects)){
    const h=Math.max(0,...rects.filter(r=>r.y+r.height>=innerHeight-12).map(r=>innerHeight-r.y+10));
    document.documentElement.style.setProperty('--occlusion',h+'px');
  }
  resize();
}
app.onhostcontextchanged=ctx=>{
  const before=hostLocale;
  applyContext(ctx);
  if(connected&&before!==hostLocale&&(!current||failed||!changed().length))void refresh();
};
let initialResult=null;
function receiveNote(result){
  if(ended)return;
  if(!connected){initialResult=result;return}
  try{
    const data=unpack(result);
    if(current&&data.note&&current.binding!==data.note.binding)return stopPanel('switched');
    if(!current){syncPrefs(data.preferences);checkbox.checked=!!data.checked;display(data.note)}
  }catch(e){if(current)stopPanel('switched');else report(e)}
}
app.ontoolresult=receiveNote;
app.onteardown=async()=>{
  if(ended)return {};
  closeDraft();composing=false;
  if(checking)await checking.catch(()=>{});
  await flush();
  if(current&&changed().length)throw new Error(t('unsaved'));
  ended=true;historyEpoch++;
  return {};
};
window.addEventListener('blur',flush);
window.addEventListener('pagehide',flush);
window.addEventListener('focus',()=>{setTimeout(()=>{if(!ended){
  void refresh();
  if(!failed&&Date.now()-lastModelLoad>60000)void loadModels();
}},180)});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)void flush();
  else{void refresh();if(!failed)void loadModels()}
});
document.addEventListener('keydown',ev=>{
  if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='s'){ev.preventDefault();void flush()}
  if(ev.key==='Escape'&&!el('languages').hidden){settings(false);return}
  if(ev.key==='Escape'&&!draftPane.hidden)closeDraft();
  if(ev.key==='Escape'&&past)exitHistory();
});
async function start(){
  await app.connect();
  applyContext(app.getHostContext());
  const parts=app.getHostVersion()?.version?.match(/^(\d+)\.(\d+)\.(\d+)/);
  if(parts){
    const [,major,minor,build]=parts.map(Number);
    if(major>=20&&(major<26||major===26&&(minor<928||minor===928&&build<20710)))return stopPanel('update');
  }
  connected=true;
  if(initialResult){const result=initialResult;initialResult=null;receiveNote(result)}
  setTimeout(()=>{if(!failed&&(!current||!changed().length))void refresh()},300);
  setInterval(()=>{
    if(ended||document.hidden||!current)return;
    if(failed||!changed().length)void refresh();
    if(!failed&&modelState==='waiting'&&Date.now()-lastModelLoad>=modelRetryDelay)void loadModels();
  },9000);
}
renderLanguage();
start().catch(report);
