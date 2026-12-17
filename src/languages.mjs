export const languages={
  'en':['English','English'],
  'zh-TW':['繁體中文','Traditional Chinese (Taiwan, 繁體中文)'],
  'zh-CN':['简体中文','Simplified Chinese (Mainland China, 简体中文)'],
  ja:['日本語','Japanese'],ko:['한국어','Korean'],es:['Español','Spanish'],
  fr:['Français','French'],de:['Deutsch','German'],
  'pt-BR':['Português (Brasil)','Brazilian Portuguese'],it:['Italiano','Italian']
};
export const choices=['auto',...Object.keys(languages)];
export function uiLocale(value){
  try{
    const l=new Intl.Locale(value.replaceAll('_','-'));
    if(l.language==='zh')return l.maximize().script==='Hant'?'zh-TW':'zh-CN';
    if(l.language==='pt')return 'pt-BR';
    if(Object.hasOwn(languages,l.language))return l.language;
  }catch{}
  return 'en';
}
export function outputRule(language){
  if(language==='auto')return 'Write both fields in the dominant language of the user’s own conversational messages. If mixed or tied, prioritize recent substantive user messages. Ignore quoted text, code, system text, UI language, and assistant language when identifying the language. Preserve Traditional vs Simplified Chinese script and use Taiwan vocabulary for Traditional Chinese. Use Brazilian Portuguese for Portuguese. Use English only as a fallback if unclear.';
  if(!Object.hasOwn(languages,language))throw new Error('Invalid language');
  return 'Write both fields in '+languages[language][1]+', regardless of the source language.';
}
