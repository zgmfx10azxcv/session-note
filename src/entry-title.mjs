import {execFileSync} from 'node:child_process';
import {uiLocale} from './languages.mjs';
import {messages} from './messages.mjs';

// The launcher is rendered before the panel can provide its host context.
// A terminal's LANG can be English even on a Traditional Chinese Mac.
export function desktopLocale(){
  if(process.platform==='darwin'){
    for(const domain of ['com.openai.codex','-g']){
      try{
        const list=execFileSync('/usr/bin/defaults',['read',domain,'AppleLanguages'],
          {encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:500,maxBuffer:8192});
        const tag=list.match(/^\s*\(\s*"?([a-zA-Z0-9_-]+)/)?.[1];
        if(tag)return uiLocale(tag);
      }catch{} // An app-specific language is optional.
    }
  }
  return uiLocale(Intl.DateTimeFormat().resolvedOptions().locale);
}
export function entryTitle(preference,automatic){
  return messages[preference==='auto'?automatic:preference].appName;
}
