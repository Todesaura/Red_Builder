import {renderDm} from './ui-dm.js?v=dmfix1';
import {splitGroupReward,playerKey} from './group-rules.js';
import {characterSheetReadiness} from './pdf-character-data.js?v=group1';
import {characterJson,characterJsonFilename} from './character-files.js?v=group1';

export function bindDm(root,rules,{request,downloadPdf,poll=setInterval,cancelPoll=clearInterval}={}){
 const state={entries:[],receipts:[],selected:new Map(),recoveryDrafts:new Map(),savingRecovery:new Set(),date:new Date().toLocaleDateString('en-CA'),reward:{name:'',gross:'',expenses:'0'},awardId:crypto.randomUUID(),preview:null,awarded:false,error:'',message:'',pdfBusy:null};
 const render=()=>{
  const open=new Set([...root.querySelectorAll('details[open]')].map(d=>d.dataset.dmKey));
  root.innerHTML=renderDm(state,rules);
  root.querySelectorAll('details[data-dm-key]').forEach(d=>{d.open=open.has(d.dataset.dmKey);});
 };
 let loading=null,reload=false,preserveError=false;
 async function load({keepError=false}={}){
  preserveError ||= keepError;
  if(loading){reload=true;return loading;}
  loading=(async()=>{
   do{
    reload=false;
    try{
     const data=await request();state.entries=data.entries;state.receipts=data.receipts;
     for(const [key,id] of state.selected){const entry=state.entries.find(e=>e.id===id);if(!entry||entry.dead||playerKey(entry.character.playerName)!==key||!characterSheetReadiness(entry.character,rules).ready)state.selected.delete(key);}
     if(!preserveError)state.error='';render();
    }catch(error){state.error=error.message;render();}
   }while(reload);
  })();
  try{await loading;}finally{loading=null;preserveError=false;}
 }
 async function post(path,body){state.error='';try{return await request(path,'POST',body);}catch(error){state.error=error.message;render();return null;}}
 function remember(form){
  const draft={input:Object.fromEntries(new FormData(form)),revision:Number(form.dataset.dmRevision)};
  state.recoveryDrafts.set(form.dataset.dmRecovery,draft);
  const notice=form.querySelector('[data-dm-draft-notice]');if(notice)notice.textContent='Ungespeicherte Änderungen. Die Übersicht verwendet weiterhin den gespeicherten Plan.';
  return draft;
 }
 root.addEventListener('change',event=>{
  const form=event.target.closest('form[data-dm-recovery]');if(form)remember(form);
  if(event.target.dataset.dmPlayer!==undefined){const key=event.target.dataset.dmPlayer;if(event.target.value)state.selected.set(key,event.target.value);else state.selected.delete(key);state.preview=null;render();}
  if(event.target.id==='dm-date'){state.date=event.target.value;state.preview=null;render();}
 });
 root.addEventListener('input',event=>{
  const form=event.target.closest('form[data-dm-recovery]');if(form)remember(form);
  if(event.target.closest('#dm-reward')){state.reward[event.target.name]=event.target.value;if(state.preview){state.preview=null;root.querySelector('[data-dm-reward-preview]')?.remove();}}
 });
 root.addEventListener('submit',async event=>{
  event.preventDefault();const form=event.target,data=new FormData(form);
  if(form.id==='dm-reward'){
   try{const req={id:state.awardId,name:String(data.get('name')),gross:Number(data.get('gross')),expenses:Number(data.get('expenses')),date:state.date,ids:[...state.selected.values()],revisions:Object.fromEntries(state.entries.map(e=>[e.id,e.revision]))};state.preview={request:req,shares:splitGroupReward(state.entries,{...req,rules})};state.error='';render();}catch(error){state.error=error.message;render();}
  }else if(form.dataset.dmRecovery){
   if(state.savingRecovery.has(form.dataset.dmRecovery))return;
   const draft=remember(form),input={...draft.input},id=form.dataset.dmRecovery;
   for(const key of ['procedures','dv','extraDays','extraCost','nights']){if(input[key]===''||input[key]==null)delete input[key];else input[key]=Number(input[key]);}
   if(['treatment','surgery'].includes(input.care)&&!input.dv){state.error='Wähle den höchsten Behandlungs-SG laut Verletzung / Spielleitung.';render();return;}
   if(state.entries.find(e=>e.id===id)?.revision!==draft.revision){state.error='Charakter oder Plan inzwischen geändert. Lade den gespeicherten Plan und prüfe deine Änderungen erneut.';render();return;}
   state.savingRecovery.add(id);const button=form.querySelector('[type=submit]');if(button)button.disabled=true;
   const result=await post('/recovery',{id,revision:draft.revision,input});
   if(result){
    const current=state.recoveryDrafts.get(id);
    if(current===draft)state.recoveryDrafts.delete(id);
    else if(current)current.revision=result.entry.revision;
    state.message='Erholungsplan gespeichert. Keine Kosten oder Heilung gebucht.';
   }
   state.savingRecovery.delete(id);await load({keepError:!result});
  }
 });
 root.addEventListener('click',async event=>{
  const b=event.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-dm-refresh')){state.preview=null;await load();}
  if(b.dataset.dmResetRecovery){state.recoveryDrafts.delete(b.dataset.dmResetRecovery);state.error='';render();}
  if(b.dataset.dmStatus){const entry=state.entries.find(e=>e.id===b.dataset.dmStatus);if(await post('/status',{id:entry.id,revision:entry.revision,dead:b.dataset.dead==='true'})){state.preview=null;const key=playerKey(entry.character.playerName);if(state.selected.get(key)===entry.id)state.selected.delete(key);await load();}}
  if(b.hasAttribute('data-dm-confirm-reward')&&state.preview){b.disabled=true;if(await post('/reward',state.preview.request)){state.awarded=true;state.preview=null;state.message='Verdienst verteilt.';await load();}}
  if(b.hasAttribute('data-dm-cancel-reward')){state.preview=null;render();}
  if(b.hasAttribute('data-dm-new-reward')){state.awardId=crypto.randomUUID();state.awarded=false;state.preview=null;state.reward={name:'',gross:'',expenses:'0'};state.message='';render();}
  if(b.dataset.dmPdf&&!state.pdfBusy){
   const entry=state.entries.find(e=>e.id===b.dataset.dmPdf);if(!entry)return;
   state.pdfBusy=entry.id;state.error='';render();
   try{await downloadPdf(structuredClone(entry.character),rules);state.message='Charakter-PDF erstellt.';}catch(error){state.error=error.message;}finally{state.pdfBusy=null;render();}
  }
  if(b.dataset.dmDownload){const c=state.entries.find(e=>e.id===b.dataset.dmDownload).character,url=URL.createObjectURL(new Blob([characterJson(c,rules)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=characterJsonFilename(c);a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 });
 const timer=poll(()=>{if(!state.preview&&!document.activeElement?.matches('textarea,select,input:not([type=radio]):not([type=checkbox])')&&!root.querySelector('details[open]')&&!state.recoveryDrafts.size)void load();},10000);
 return {state,render,load,stop:()=>cancelPoll(timer)};
}
