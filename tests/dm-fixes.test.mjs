import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {unlink} from 'node:fs/promises';
import {rules,completeCharacter} from './helpers/pdf-fixture.mjs';
import {bindDm} from '../js/dm-controller.js';
import {startDm} from '../js/dm.js';
import {renderDm} from '../js/ui-dm.js';
import {createGroupService} from '../scripts/group-service.mjs';
import {openGroupCharacter} from '../js/group-editor.js';
import {buyEquipment} from '../js/economy.js';
import {equipArmor} from '../js/armor.js';
import {STORAGE_KEY} from '../js/storage.js';

const character=(name='Audit')=>({...completeCharacter(),name,playerName:name,groupId:randomUUID(),groupRevision:1});
const entry=c=>({id:c.groupId,character:c,revision:c.groupRevision,dead:false,updatedAt:'2026-01-01T00:00:00Z'});
function surface(){
 const listeners={};let html='',details=[];
 return {listeners,addEventListener:(type,fn)=>listeners[type]=fn,
  get innerHTML(){return html;},set innerHTML(value){html=value;details=[...value.matchAll(/<details[^>]*data-dm-key="([^"]+)"/g)].map(m=>({dataset:{dmKey:m[1]},open:false}));},
  querySelectorAll:selector=>selector==='details[open]'?details.filter(d=>d.open):details,
  querySelector:()=>null};
}
function formFor(en,input={}){
 return {dataset:{dmRecovery:en.id,dmRevision:String(en.revision)},fields:{care:'none',procedures:'1',dv:'',extraCost:'0',extraDays:'0',stay:'home',nights:'',stabilized:'yes',...input},querySelector:()=>null};
}
async function withForms(fn){
 const original=globalThis.FormData;
 globalThis.FormData=class {constructor(form){this.fields=form.fields;}get(key){return this.fields[key]??null;}[Symbol.iterator](){return Object.entries(this.fields)[Symbol.iterator]();}};
 try{await fn();}finally{globalThis.FormData=original;}
}
const inputEvent=form=>({target:{closest:selector=>selector==='form[data-dm-recovery]'?form:null}});
const submitEvent=form=>({target:form,preventDefault(){}});
const buttonEvent=(dataset={},attribute='')=>({target:{closest:()=>({dataset,hasAttribute:name=>name===attribute})}});
function setup(entries,options={}){
 const root=surface(),controller=bindDm(root,rules,{request:async()=>({entries:structuredClone(entries),receipts:[]}),poll:()=>0,cancelPoll:()=>{},...options});
 return {root,controller};
}

test('SL-Erholungsentwürfe überstehen Teilnehmerwechsel, Datum, Aktualisieren und Sortierung mit offenen Bereichen',()=>withForms(async()=>{
 const entries=[entry(character('A')),entry(character('B'))],{root,controller}=setup(entries);
 await controller.load();const en=entries[0],form=formFor(en,{extraCost:'876'});
 root.listeners.input(inputEvent(form));
 const key='recovery-'+en.id;root.querySelectorAll('details').find(d=>d.dataset.dmKey===key).open=true;
 root.listeners.change({target:{dataset:{dmPlayer:'a'},value:en.id,closest:()=>null}});
 root.listeners.change({target:{id:'dm-date',dataset:{},value:'2027-01-02',closest:()=>null}});
 entries[0].character.playerName='ZZZ';await controller.load();
 assert.match(root.innerHTML,/name="extraCost" value="876"/);
 assert.equal(controller.state.recoveryDrafts.get(en.id).revision,en.revision);
 assert.ok(root.querySelectorAll('details').find(d=>d.dataset.dmKey===key).open);
 assert.equal(controller.state.selected.size,0,'Umbenannte Spieler bleiben nicht unsichtbar für die Abrechnung ausgewählt.');
 assert.equal(entries[0].recoveryInput,undefined);
}));

test('Erholungsplan erhöht Version und Zeitstempel; ein veralteter Browser kann ihn nicht überschreiben',()=>withForms(async()=>{
 const file=new URL('../tmp/dm-conflict-'+randomUUID()+'.json',import.meta.url),api=createGroupService(file,rules);
 try{
  const c=character();c.groupRevision=0;const en=(await api('PUT','/character',c)).entry;
  const {root,controller}=setup([],{request:(path='',method='GET',body)=>api(method,path,body)});await controller.load();
  const form=formFor(en,{extraCost:'123'});root.listeners.input(inputEvent(form));
  const latest=(await api('POST','/recovery',{id:en.id,revision:en.revision,input:{care:'none',extraCost:987}})).entry;
  assert.equal(latest.revision,en.revision+1);assert.equal(latest.character.groupRevision,latest.revision);
  assert.ok(Date.parse(latest.updatedAt)>=Date.parse(en.updatedAt));
  await root.listeners.submit(submitEvent(form));
  assert.match(controller.state.error,/inzwischen geändert/);assert.match(root.innerHTML,/name="extraCost" value="123"/);
  assert.match(root.innerHTML,/Gespeicherten Plan laden/);
  assert.equal((await api('GET','')).entries[0].recoveryInput.extraCost,987);
  await root.listeners.click(buttonEvent({dmResetRecovery:en.id}));
  assert.equal(controller.state.recoveryDrafts.size,0);assert.match(root.innerHTML,/name="extraCost" value="987"/);
  assert.deepEqual(latest.character.campaign,en.character.campaign);
 }finally{await unlink(file).catch(()=>{});}
}));

test('Speichern schützt vor Doppelklicks und erhält andere Entwürfe sowie Eingaben während des Requests',()=>withForms(async()=>{
 const entries=[entry(character('A')),entry(character('B'))];let finish,posts=0;
 const {root,controller}=setup(entries,{request:async(path,method,body)=>{
  if(!path)return {entries:structuredClone(entries),receipts:[]};
  posts++;await new Promise(resolve=>finish=resolve);entries[0].revision++;entries[0].recoveryInput=body.input;return {entry:entries[0]};
 }});await controller.load();
 const first=formFor(entries[0],{extraCost:'10'}),other=formFor(entries[1],{extraCost:'20'});
 root.listeners.input(inputEvent(other));const saving=root.listeners.submit(submitEvent(first));
 const replacement=formFor(entries[0],{extraCost:'30'});root.listeners.input(inputEvent(replacement));
 await root.listeners.submit(submitEvent(replacement));assert.equal(posts,1);finish();await saving;
 assert.equal(controller.state.recoveryDrafts.get(entries[0].id).input.extraCost,'30');
 assert.equal(controller.state.recoveryDrafts.get(entries[0].id).revision,entries[0].revision);
 assert.equal(controller.state.recoveryDrafts.get(entries[1].id).input.extraCost,'20');
}));

test('Eine bearbeitete Abrechnung entfernt die alte Vorschau ohne das aktive Eingabefeld neu aufzubauen',async()=>{
 const {root,controller}=setup([]);await controller.load();controller.state.preview={};let removed=false;
 const before=root.innerHTML;root.querySelector=selector=>selector==='[data-dm-reward-preview]'?{remove:()=>removed=true}:null;
 root.listeners.input({target:{name:'gross',value:'1234',closest:selector=>selector==='#dm-reward'?{}:null}});
 assert.equal(controller.state.preview,null);assert.ok(removed);assert.equal(root.innerHTML,before);assert.equal(controller.state.reward.gross,'1234');
});

test('Speichern während einer laufenden Aktualisierung lädt danach den tatsächlich gespeicherten Plan',()=>withForms(async()=>{
 const entries=[entry(character())];let reads=0,release;
 const {root,controller}=setup(entries,{request:async(path,method,body)=>{
  if(!path){reads++;const snapshot=structuredClone(entries);if(reads===2)await new Promise(resolve=>release=resolve);return {entries:snapshot,receipts:[]};}
  entries[0].revision++;entries[0].recoveryInput=body.input;return {entry:entries[0]};
 }});
 await controller.load();const form=formFor(entries[0],{extraCost:'654'}),refreshing=controller.load();
 const saving=root.listeners.submit(submitEvent(form));await Promise.resolve();release();await Promise.all([saving,refreshing]);
 assert.equal(controller.state.entries[0].revision,entries[0].revision);assert.equal(controller.state.entries[0].recoveryInput.extraCost,654);
 assert.match(root.innerHTML,/name="extraCost" value="654"/);assert.equal(controller.state.recoveryDrafts.size,0);
}));

test('Defekte und nicht erreichbare Regeldaten zeigen einen sicheren Fehler mit erneutem Versuch',async()=>{
 for(const fail of [async()=>({ok:false,status:503}),async()=>{throw Error('<offline>');}]){
  const root=surface();let retry;root.querySelector=()=>({addEventListener:(type,fn)=>retry=fn});
  await startDm(root,fail);assert.match(root.innerHTML,/role="alert"/);assert.match(root.innerHTML,/Erneut versuchen/);assert.doesNotMatch(root.innerHTML,/<offline>/);assert.equal(typeof retry,'function');
 }
});

test('Entwürfe erklären fehlende Angaben und verlinken genau diesen Gruppencharakter',()=>{
 const c=character();c.name='';const en=entry(c);
 const html=renderDm({entries:[en],selected:new Map(),date:'2026-12-04',reward:{}},rules);
 assert.match(html,/Vor der Teilnahme ergänzen/);assert.match(html,/data-dm-pdf="[^"]+" disabled/);
 assert.ok(html.includes('index.html?group='+en.id+'#review'));assert.match(html,/Im Editor ergänzen/);
});

test('SL-Charakteransicht zeigt eigene Ausrüstung, getragene Rüstung, echte Waffenwerte und Munitionsstand',()=>{
 const c=character();for(const id of ['heavy-pistol','heavy-pistol','ammo-heavy-pistol','armor-light-jack-body'])assert.ok(buyEquipment(c,rules,id).ok);
 assert.ok(equipArmor(c,rules,'body','armor-light-jack-body').ok);
 c.equipment.custom=[{id:'custom-1',name:'<Talisman>',notes:'Persönlich',quantity:1,cost:0}];
 c.campaign.active=true;c.campaign.magazines={'heavy-pistol#2':{ammoId:'ammo-heavy-pistol',rounds:3}};
 const html=renderDm({entries:[entry(c)],selected:new Map(),date:'2026-12-04',reward:{}},rules);
 assert.match(html,/&lt;Talisman&gt; · Eigene Ausrüstung/);assert.match(html,/Effektiver SP 11/);assert.match(html,/· Getragen/);
 assert.match(html,/Eigene Waffen/);assert.match(html,/Munition gesamt/);assert.match(html,/10 Schuss/);assert.doesNotMatch(html,/<Talisman>/);
 assert.match(html,/#2: 3\/8 Schuss/);
});

test('PDF-Download verwendet den gewählten Charakter; Fehler bleiben sichtbar und entsperren den Export',async()=>{
 const en=entry(character());let captured;
 const {root,controller}=setup([en],{downloadPdf:async c=>{captured=c;throw Error('Export fehlgeschlagen');}});await controller.load();
 await root.listeners.click(buttonEvent({dmPdf:en.id}));assert.deepEqual(captured,en.character);assert.notEqual(captured,controller.state.entries[0].character);
 assert.equal(controller.state.pdfBusy,null);assert.match(controller.state.error,/Export fehlgeschlagen/);
});

test('Im Editor ergänzen öffnet den gewünschten Serverstand und sichert den bisherigen Charakter',async()=>{
 const data=new Map(),storage={get length(){return data.size;},key:i=>[...data.keys()][i],getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
 const current=character('Lokal'),remote=character('Remote');storage.setItem(STORAGE_KEY,JSON.stringify(current));
 const result=await openGroupCharacter(current,remote.groupId,rules,{storage,request:async()=>({entries:[entry(remote)]})});
 assert.ok(result.ok);assert.equal(result.character.name,'Remote');assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).name,'Remote');
 assert.ok([...data].some(([key,value])=>key.startsWith('red-builder.character.archive.')&&JSON.parse(value).name==='Lokal'));
 const before=[...data];const failure=await openGroupCharacter(remote,randomUUID(),rules,{storage,request:async()=>({entries:[]})});
 assert.equal(failure.ok,false);assert.deepEqual([...data],before);
});
