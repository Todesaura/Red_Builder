import {NET_STORAGE_KEY,createNetArchitecture,validateNetArchitecture,netArchitectureIssues,randomNetArchitecture,addNetFloor,removeNetFloor,reparentNetFloor,netFilename} from './net-architecture.js?v=nethostile1';
import {renderNetArchitecture,renderNetPreview,renderNetIssues} from './ui-net-architecture.js?v=nethostile1';
import {netFloorExplanation} from './net-architecture-reference.js?v=nethostile1';
import {claimNetDefenses,pruneHostileNetrunner,validHostileNumber,hostileDraftError} from './net-hostile-runner.js?v=nethostile1';
import {escapeHtml} from './html.js';

export function loadNetPlan(storage,rules){
 try{
  const raw=storage.getItem(NET_STORAGE_KEY);if(raw===null)return {architecture:createNetArchitecture(),blocked:false,message:''};
  if(raw.length>300000)throw Error('Gespeicherte Datei ist zu groß.');
  return {architecture:validateNetArchitecture(JSON.parse(raw),rules),blocked:false,message:'Lokaler NET-Plan geladen.'};
 }catch{return {architecture:createNetArchitecture(),blocked:true,message:'Der gespeicherte Plan konnte nicht gelesen werden. Er bleibt unverändert. Sichere deinen neuen Entwurf als JSON oder speichere ihn bewusst als neuen lokalen Stand.'};}
}
function saveJson(a){
 const url=URL.createObjectURL(new Blob([JSON.stringify(a,null,2)],{type:'application/json'})),link=document.createElement('a');
 link.href=url;link.download=netFilename(a.name,'json');document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function bindNetArchitecture(root,rules,{storage,downloadPdf,downloadJson=saveJson,rng=Math.random,events=globalThis.window}={}){
 const loaded=loadNetPlan(storage,rules),state={architecture:loaded.architecture,selectedId:loaded.architecture.floors[0].id,randomDifficulty:'easy',branching:true,undo:null,busy:false,error:'',message:'',storageBlocked:loaded.blocked,storageMessage:loaded.message,virusActionDraft:null,hostileDrafts:{}};
 function status(){
  const node=root.querySelector('[data-net-message]');if(node)node.textContent=state.error||state.message;
  const saved=root.querySelector('[data-net-storage]');if(saved)saved.textContent=state.storageMessage||'Entwurf wird in diesem Browser gespeichert.';
  const saveButton=root.querySelector('[data-net-save]');if(saveButton)saveButton.hidden=!state.storageBlocked;
 }
 function persist(force=false){
  if(state.storageBlocked&&!force){status();return;}
  try{storage.setItem(NET_STORAGE_KEY,JSON.stringify(state.architecture));state.storageBlocked=false;state.storageMessage='NET-Plan in diesem Browser gespeichert.';}
  catch{state.storageBlocked=true;state.storageMessage='Lokales Speichern nicht möglich. Dein Entwurf bleibt hier erhalten; sichere ihn als JSON.';}
  status();
 }
 function render(){
  const open=new Set([...root.querySelectorAll('details[open]')].map(d=>d.dataset.netOpen));
  root.innerHTML=renderNetArchitecture(state,rules);root.querySelectorAll('details[data-net-open]').forEach(d=>d.open=open.has(d.dataset.netOpen));
 }
 function refreshPreview(){
  const preview=root.querySelector('[data-net-preview]');if(preview)preview.innerHTML=renderNetPreview(state,rules);
  const issues=netArchitectureIssues(state.architecture),panel=root.querySelector('[data-net-issues]');
  const draftError=hostileDraftError(state);
  if(panel)panel.innerHTML=renderNetIssues(state.architecture,draftError);
  const summary=root.querySelector('[data-net-summary]');if(summary)summary.textContent=`${state.architecture.floors.length} Stockwerke · ${issues.controls} Kontrollknoten · ${issues.demons} Dämonen${state.architecture.hostile.enabled?' · 1 feindlicher Netrunner':''}`;
  const pdf=root.querySelector('[data-net-pdf]');if(pdf)pdf.disabled=state.busy||!!issues.errors.length||!!draftError;
  const help=root.querySelector('.net-floor-help'),f=state.architecture.floors.find(f=>f.id===state.selectedId);
  if(help&&f)help.innerHTML='<h3>So leitest du dieses Stockwerk</h3>'+netFloorExplanation(state.architecture,f,rules)[1].map(p=>'<p>'+escapeHtml(p).replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')+'</p>').join('');
  status();
 }
 const snapshot=()=>{state.undo=structuredClone(state.architecture);};
 const clearMessages=()=>{state.error='';state.message='';};
 function assign(target){
  const scope=target.dataset.netScope,name=target.name,a=state.architecture,f=a.floors.find(f=>f.id===state.selectedId);
  if(scope==='architecture'&&['name','access','objective','notes'].includes(name))a[name]=target.value;
  else if(scope==='hostile'){
   const h=a.hostile;
   if(name==='enabled'){snapshot();h.enabled=target.checked;if(h.enabled&&!h.controls.length)claimNetDefenses(a);}
   else if(['name','location','notes','startFloorId'].includes(name))h[name]=target.value;
   else if(['interface','ref'].includes(name))h[name]=Number(target.value);
   else if(['hp','weaponBase'].includes(name)){
    state.hostileDrafts[name]=target.value;
    if(validHostileNumber(name,target.value))h[name]=Number(target.value);
   }
  }else if(scope==='hostile-control'){
   const node=a.floors.find(f=>f.id===name&&f.type==='control');if(!node)return;snapshot();
   a.hostile.controls=a.hostile.controls.filter(c=>c.floorId!==name);
   if(target.checked)a.hostile.controls.push({floorId:name,roll:Math.max(node.dv+1,a.hostile.interface+6)});
   delete state.hostileDrafts['control:'+name];
  }else if(scope==='hostile-roll'){
   const c=a.hostile.controls.find(c=>c.floorId===name);if(!c)return;
   state.hostileDrafts['control:'+name]=target.value;
   if(validHostileNumber('control:'+name,target.value))c.roll=Number(target.value);
  }
  else if(scope==='floor'){
   if(name==='parentId'){snapshot();reparentNetFloor(a,f.id,target.value);}
   else if(['type','label','content','notes','device','demon','dv'].includes(name)){
    if(['type','device','demon','dv'].includes(name)){snapshot();a.difficulty='custom';}
    f[name]=name==='dv'?Number(target.value):target.value;
    if(name==='type')pruneHostileNetrunner(a);
   }
  }else if(scope==='ice'){
   const index=Number(name);if(Number.isInteger(index)&&index>=0&&index<f.ice.length){snapshot();f.ice[index]=target.value;a.difficulty='custom';}
  }else if(scope==='virus'&&['enabled','targetId','dv','actions','effect'].includes(name)){
   if(name==='actions'){
    state.virusActionDraft=target.value;const value=Number(target.value);
    if(target.value.trim()&&Number.isInteger(value)&&value>=1&&value<=20)a.virus.actions=value;
   }else a.virus[name]=name==='enabled'?target.checked:name==='dv'?Number(target.value):target.value;
  }
 }
 root.addEventListener('input',event=>{
  if(state.busy||!event.target.dataset.netScope||event.target.tagName==='SELECT'||event.target.type==='checkbox')return;
  clearMessages();try{assign(event.target);persist();refreshPreview();}catch(error){state.error=error.message;status();}
 });
 root.addEventListener('change',async event=>{
  if(state.busy)return;const target=event.target;
  if(target.id==='net-difficulty'){state.randomDifficulty=target.value;return;}
  if(target.id==='net-branching'){state.branching=target.checked;return;}
  if(target.id==='net-json-import'){
   const file=target.files?.[0];if(!file)return;
   state.busy=true;state.error='';state.message='JSON-Plan wird geladen …';render();
   try{if(file.size>300000)throw Error('Die JSON-Datei ist zu groß (maximal 300 kB).');const a=validateNetArchitecture(JSON.parse(await file.text()),rules);snapshot();state.architecture=a;state.selectedId=a.floors[0].id;state.virusActionDraft=null;state.hostileDrafts={};clearMessages();state.message='NET-Plan geladen. Der vorherige Aufbau lässt sich rückgängig machen.';persist();render();}
   catch(error){state.error='Plan konnte nicht geladen werden: '+error.message;state.message='';}finally{target.value='';state.busy=false;render();}
   return;
  }
  if(!target.dataset.netScope)return;clearMessages();
  // Text input is already captured without rebuilding the active editor.
  if(target.tagName!=='SELECT'&&target.type!=='checkbox')return;
  try{assign(target);persist();render();}catch(error){state.error=error.message;render();}
 });
 root.addEventListener('click',async event=>{
  const b=event.target.closest('button');if(!b||state.busy)return;
  clearMessages();const a=state.architecture;
  try{
   if(b.dataset.netSelect){state.selectedId=b.dataset.netSelect;render();root.querySelector('#net-floor-editor')?.focus();return;}
   if(b.hasAttribute('data-net-random')){
    snapshot();const next=randomNetArchitecture(state.randomDifficulty,rng,state.branching);
    for(const key of ['name','access','objective','notes'])if(a[key].trim())next[key]=a[key];
    next.hostile={...structuredClone(a.hostile),controls:[],startFloorId:''};
    if(next.hostile.enabled)claimNetDefenses(next);
    state.architecture=next;state.selectedId=next.floors[0].id;state.virusActionDraft=null;state.hostileDrafts={};state.message='Zufälligen Aufbau erstellt. Deine Angaben zum Auftrag bleiben erhalten.';
   }else if(b.hasAttribute('data-net-claim-defenses')){snapshot();claimNetDefenses(a);state.hostileDrafts={};state.message='Der feindliche Netrunner hält alle aktuellen Kontrollknoten. Kontrollwürfe bei Bedarf anpassen.';}
   else if(b.hasAttribute('data-net-blank')){snapshot();state.architecture=createNetArchitecture();state.selectedId=state.architecture.floors[0].id;state.virusActionDraft=null;state.hostileDrafts={};state.message='Leeren Plan begonnen. Der vorherige Aufbau lässt sich rückgängig machen.';}
   else if(b.hasAttribute('data-net-undo')){if(!state.undo)return;state.architecture=state.undo;state.undo=null;state.selectedId=state.architecture.floors[0].id;state.virusActionDraft=null;state.hostileDrafts={};state.message='Vorherigen Aufbau wiederhergestellt.';}
   else if(b.dataset.netAdd){snapshot();state.selectedId=addNetFloor(a,b.dataset.netAdd).id;}
   else if(b.dataset.netRemove){const parent=a.floors.find(f=>f.id===b.dataset.netRemove)?.parentId;snapshot();removeNetFloor(a,b.dataset.netRemove);state.selectedId=parent??a.floors[0].id;}
   else if(b.hasAttribute('data-net-ice-add')){const f=a.floors.find(f=>f.id===state.selectedId);if(f.ice.length>=3)return;snapshot();f.ice.push('net-ice-wisp');a.difficulty='custom';}
   else if(b.dataset.netIceRemove!==undefined){const f=a.floors.find(f=>f.id===state.selectedId),index=Number(b.dataset.netIceRemove);if(f.ice.length<=1||!Number.isInteger(index)||index<0||index>=f.ice.length)return;snapshot();f.ice.splice(index,1);a.difficulty='custom';}
   else if(b.hasAttribute('data-net-save')){persist(true);render();return;}
   else if(b.hasAttribute('data-net-json')){if(hostileDraftError(state))throw Error(hostileDraftError(state));downloadJson(structuredClone(a));state.message='Bearbeitbaren JSON-Plan gesichert.';status();return;}
   else if(b.hasAttribute('data-net-pdf')){
    if(hostileDraftError(state))throw Error(hostileDraftError(state));
    if(a.virus.enabled&&state.virusActionDraft!==null&&(!state.virusActionDraft.trim()||!Number.isInteger(Number(state.virusActionDraft))||Number(state.virusActionDraft)<1||Number(state.virusActionDraft)>20))throw Error('Gib für den Virus 1 bis 20 benötigte NET-Aktionen an.');
    const safe=validateNetArchitecture(a,rules),issues=netArchitectureIssues(safe);if(issues.errors.length)throw Error(issues.errors.join(' '));
    state.busy=true;state.message='PDF mit Struktur und Ablaufhilfen wird erstellt …';render();
    try{await downloadPdf(safe,rules);state.message='PDF erstellt. Es enthält den geheimen SL-Plan und die Erklärungen aller Stockwerke.';}
    finally{state.busy=false;}
    render();return;
   }else return;
   persist();render();
  }catch(error){state.busy=false;state.message='';state.error=error.message;render();}
 });
 const storageChanged=event=>{if(event.key===NET_STORAGE_KEY||event.key===null){state.storageBlocked=true;state.storageMessage='Ein anderer Tab hat den lokalen NET-Plan geändert. Dein Entwurf bleibt hier erhalten. Sichere ihn als JSON oder speichere diesen Stand bewusst lokal.';status();}};
 events?.addEventListener('storage',storageChanged);render();
 return {state,render,persist,stop:()=>events?.removeEventListener('storage',storageChanged)};
}
