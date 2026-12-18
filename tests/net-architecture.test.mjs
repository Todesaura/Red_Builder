import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument,PDFPage} from '../vendor/pdf-lib/pdf-lib.esm.min.js';
import {rules,fontBytes} from './helpers/pdf-fixture.mjs';
import {NET_STORAGE_KEY,NET_DIFFICULTIES,createNetArchitecture,validateNetArchitecture,netTraversal,netArchitectureIssues,addNetFloor,removeNetFloor,reparentNetFloor,randomNetArchitecture,architectureDiagram,netFilename} from '../js/net-architecture.js';
import {netFloorExplanation,netReferenceCards} from '../js/net-architecture-reference.js';
import {bindNetArchitecture,loadNetPlan} from '../js/net-architecture-controller.js';
import {renderNetArchitecture} from '../js/ui-net-architecture.js';
import {generateNetArchitecturePdf} from '../js/pdf-net-architecture.js';
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const storage=()=>{const data=new Map();return {data,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};};
function surface(){const listeners={};return {listeners,innerHTML:'',addEventListener:(type,fn)=>listeners[type]=fn,querySelector:()=>null,querySelectorAll:()=>[]};}
const button=(attribute,dataset={})=>({target:{closest:()=>({dataset,hasAttribute:name=>name===attribute})}});
function mount(options={}){const root=surface(),store=storage(),controller=bindNetArchitecture(root,rules,{storage:store,events:null,downloadPdf:async()=>{},...options});return {root,store,...controller};}

test('Leerer NET-Plan beginnt ohne vorausgewählte Aufgaben und bleibt getrennt vom Charakter',()=>{
 const a=createNetArchitecture();assert.equal(a.floors.length,3);assert.ok(a.floors.every(f=>f.type==='empty'));assert.equal(a.virus.enabled,false);
 assert.deepEqual(validateNetArchitecture(a,rules),a);assert.equal(netTraversal(a).length,3);assert.deepEqual(netArchitectureIssues(a).errors,[]);
 const {store,persist}=mount();persist();assert.deepEqual([...store.data.keys()],[NET_STORAGE_KEY]);
});

test('400 Zufallsnetze halten Größen, Schwellen, Ziele, ICE-Stärke, Verbindungen und Grenzen ein',()=>{
 for(const [difficulty,preset] of Object.entries(NET_DIFFICULTIES))for(let seed=1;seed<=100;seed++){
  const a=validateNetArchitecture(randomNetArchitecture(difficulty,rng(seed)),rules),issues=netArchitectureIssues(a);
  assert.ok(a.floors.length>=preset.min&&a.floors.length<=preset.max);assert.deepEqual(issues.errors,[]);
  assert.ok(a.floors.filter(f=>f.type==='file').some(f=>f.label==='Zieldaten'));assert.ok(a.floors.some(f=>f.type==='control'));
  if(a.floors.length>3)assert.ok(issues.bottom.some(r=>r.floor.type==='file'&&r.floor.label==='Zieldaten'));
  assert.equal(issues.rows.length,a.floors.length);assert.ok(issues.rows.every(r=>r.children.length<=2));
  assert.ok(a.floors.every(f=>preset.dvs.includes(f.dv)&&f.ice.length<=preset.stack));
  assert.ok(a.floors.filter(f=>f.type==='ice').every(f=>f.ice.every(id=>preset.ice.includes(id.slice(8)))));
  if(difficulty==='hard')assert.ok(a.floors.filter(f=>f.type==='ice').length>=2);
  if(difficulty==='extreme')assert.ok(a.floors.filter(f=>f.type==='ice').length>=3);
 }
});

test('Extreme Zufallswerte liefern weiterhin brauchbare Ziele und einen klaren Schwierigkeitsunterschied',()=>{
 for(const value of [0,.999999])for(const difficulty of Object.keys(NET_DIFFICULTIES)){
  const a=validateNetArchitecture(randomNetArchitecture(difficulty,()=>value,false),rules);
  assert.deepEqual(netArchitectureIssues(a).errors,[]);assert.ok(netTraversal(a).every(r=>r.children.length<=1));
  assert.ok(a.floors.some(f=>f.type==='file'&&f.label==='Zieldaten'));
 }
 assert.throws(()=>randomNetArchitecture('__proto__'));assert.throws(()=>randomNetArchitecture('easy',()=>1));
});

test('Hinzufügen, Verzweigen und Entfernen ändern nur zulässige Wege; Kreise werden atomar abgewiesen',()=>{
 const a=createNetArchitecture(),added=addNetFloor(a,'floor-1');assert.equal(added.parentId,'floor-1');
 const before=structuredClone(a);assert.throws(()=>addNetFloor(a,'floor-1'));assert.deepEqual(a,before);
 assert.throws(()=>reparentNetFloor(a,'floor-2','floor-3'));assert.deepEqual(a,before);
 reparentNetFloor(a,'floor-3',added.id);assert.equal(netTraversal(a).length,4);
 assert.throws(()=>removeNetFloor(a,added.id));removeNetFloor(a,'floor-3');assert.equal(a.floors.length,3);
 assert.throws(()=>removeNetFloor(a,added.id));
});

test('Import weist unerreichbare Ebenen, doppelte IDs, fremde ICE und falsche Werte zurück',()=>{
 for(const mutate of [a=>a.version=2,a=>a.floors[1].id=a.floors[0].id,a=>a.floors[1].parentId='floor-999',a=>a.floors[0].parentId='floor-3',a=>a.floors[0].type='__proto__',a=>a.floors[0].dv=17,a=>a.floors[0].ice=['missing'],a=>a.floors[0].ice=Array(4).fill('net-ice-wisp'),a=>a.virus.actions=0,a=>a.difficulty='__proto__',a=>a.name='x'.repeat(121)]){
  const a=createNetArchitecture();mutate(a);assert.throws(()=>validateNetArchitecture(a,rules));
 }
 const a=createNetArchitecture();a.nextId=1;assert.equal(validateNetArchitecture(a,rules).nextId,4);
});

test('Kontrollknoten und Dämonen besitzen größenabhängige Grenzen statt stiller automatischer Korrekturen',()=>{
 const a=createNetArchitecture();a.floors.forEach(f=>{f.type='control';f.demon='imp';});
 const before=structuredClone(a),issues=netArchitectureIssues(a);assert.equal(issues.errors.length,2);assert.deepEqual(a,before);
});

test('Ein kurzer Ast ist kein Virus-Endpunkt; der echte tiefste Punkt und die SL-Vorgaben sind erforderlich',()=>{
 const a=createNetArchitecture(),side=addNetFloor(a,'floor-1');a.virus={enabled:true,targetId:side.id,dv:10,actions:3,effect:'Alarm dauerhaft deaktivieren'};
 assert.match(netArchitectureIssues(a).errors.join(' '),/unterstes Stockwerk/);
 a.virus.targetId='floor-3';assert.deepEqual(netArchitectureIssues(a).errors,[]);
 const text=JSON.stringify(netFloorExplanation(a,a.floors[2],rules));assert.match(text,/SG 10/);assert.match(text,/3 NET-Aktion/);assert.match(text,/Alarm dauerhaft deaktivieren/);
});

test('Stockwerkhilfen unterscheiden Datei, Passwort, Kontrolle, ICE-Ziele und Dämonen',()=>{
 const a=createNetArchitecture(),f=a.floors[1];f.type='file';let text=JSON.stringify(netFloorExplanation(a,f,rules));assert.match(text,/Eye-Dee/);assert.match(text,/keine NET-Aktion/);
 f.type='password';text=JSON.stringify(netFloorExplanation(a,f,rules));assert.match(text,/Backdoor/);assert.match(text,/blockiert/);
 f.type='control';f.demon='imp';text=JSON.stringify(netFloorExplanation(a,f,rules));assert.match(text,/15/);assert.match(text,/jeder Kontrollknoten/);assert.match(text,/gemeinsame Initiative/);assert.match(text,/sofort/);
 f.type='ice';f.ice=['net-ice-wisp','net-ice-dragon'];text=JSON.stringify(netFloorExplanation(a,f,rules));assert.match(text,/Irrlicht/);assert.match(text,/Drache/);assert.match(text,/Ohne solche Ziele greift es den Netrunner nicht an/);assert.match(text,/Integrität für jedes ICE getrennt/);
});

test('UI zeigt auswählbare Stockwerke, Erklärungen und sicheren Text ohne HTML aus Notizen',()=>{
 const {state}=mount();state.architecture.name='<script>bad()</script>';state.architecture.floors[0].notes='<img src=x onerror=alert(1)>';
 const html=renderNetArchitecture(state,rules);assert.match(html,/data-net-random/);assert.match(html,/data-net-select="floor-1"/);assert.match(html,/So leitest du dieses Stockwerk/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>|<img/);
});

test('Lich ist im ICE-Auswahlfeld und im PDF-Text unter seinem Namen auffindbar; alte IDs behalten ihre Werte',()=>{
 const {state}=mount(),a=state.architecture;a.floors[0].type='ice';a.floors[0].ice=['net-ice-liche'];
 const old=validateNetArchitecture(JSON.parse(JSON.stringify(a)),rules),ice=rules.equipmentRules.items.find(i=>i.id==='net-ice-liche');
 assert.equal(ice.name,'Lich');assert.equal(ice.originalName,'Liche');assert.equal(ice.netrunner.rez,25);
 const html=renderNetArchitecture(state,rules);assert.match(html,/<option value="net-ice-liche" selected>Lich/);assert.doesNotMatch(html,/Leichnam/);
 assert.match(JSON.stringify(netReferenceCards(old,rules)),/Lich/);assert.equal(old.floors[0].ice[0],'net-ice-liche');
});

test('Änderungen bleiben bei Auswahlwechsel erhalten; Zufall ist rückgängig und respektiert den Auftrag',async()=>{
 const {root,state,store}=mount({rng:rng(42)});
 const input=(scope,name,value)=>root.listeners.input({target:{dataset:{netScope:scope},name,value,tagName:'INPUT',type:'text'}});
 input('architecture','objective','Kopiere den Beweis');input('floor','notes','Wache steht vor dem Terminal');
 await root.listeners.click(button('',{netSelect:'floor-2'}));assert.equal(state.architecture.floors[0].notes,'Wache steht vor dem Terminal');
 const before=structuredClone(state.architecture);state.randomDifficulty='hard';await root.listeners.click(button('data-net-random'));
 assert.equal(state.architecture.objective,'Kopiere den Beweis');assert.ok(state.architecture.floors.length>=9);
 await root.listeners.click(button('data-net-undo'));assert.deepEqual(state.architecture,before);assert.equal(JSON.parse(store.getItem(NET_STORAGE_KEY)).objective,'Kopiere den Beweis');
});

test('Defekter oder gesperrter Speicher bleibt unangetastet; ein neuer Stand wird nur ausdrücklich gespeichert',()=>{
 const store=storage();store.setItem(NET_STORAGE_KEY,'broken');const loaded=loadNetPlan(store,rules);assert.ok(loaded.blocked);
 const {state,persist}=mount({storage:store});state.architecture.name='Neuer Plan';persist();assert.equal(store.getItem(NET_STORAGE_KEY),'broken');persist(true);assert.equal(JSON.parse(store.getItem(NET_STORAGE_KEY)).name,'Neuer Plan');
 const failure=mount({storage:{getItem(){throw Error('denied');},setItem(){throw Error('quota');}}});assert.ok(failure.state.storageBlocked);assert.doesNotThrow(()=>failure.persist());
});

test('PDF läuft mit unveränderlichem Stand, verhindert Doppelklicks und entsperrt nach Fehlern',async()=>{
 let finish,captured,calls=0;const {root,state}=mount({downloadPdf:async a=>{calls++;captured=a;await new Promise(resolve=>finish=resolve);throw Error('Dateifehler');}});
 const task=root.listeners.click(button('data-net-pdf'));assert.ok(state.busy);await root.listeners.click(button('data-net-pdf'));assert.equal(calls,1);
 assert.notEqual(captured,state.architecture);finish();await task;assert.equal(state.busy,false);assert.match(state.error,/Dateifehler/);
});

test('Fremde Tab-Änderungen stoppen automatisches Überschreiben des NET-Plans',()=>{
 let listener;const {state,store,persist}=mount({events:{addEventListener:(type,fn)=>listener=fn,removeEventListener(){}}});
 persist();const before=store.getItem(NET_STORAGE_KEY);listener({key:NET_STORAGE_KEY});state.architecture.name='Mein ungespeicherter Stand';persist();assert.equal(store.getItem(NET_STORAGE_KEY),before);assert.ok(state.storageBlocked);
});

test('JSON-Import sperrt parallele Änderungen, bleibt rückgängig und erhält bei Dateifehlern den bisherigen Plan',async()=>{
 const {root,state}=mount();state.architecture.name='Bisheriger Plan';const before=structuredClone(state.architecture),incoming=randomNetArchitecture('standard',rng(43));let finish;
 const loading=root.listeners.change({target:{id:'net-json-import',files:[{size:200,text:()=>new Promise(resolve=>finish=resolve)}],value:'plan.json'}});
 assert.ok(state.busy);await root.listeners.click(button('',{netAdd:'floor-3'}));assert.deepEqual(state.architecture,before);
 finish(JSON.stringify(incoming));await loading;assert.equal(state.busy,false);assert.deepEqual(state.architecture,incoming);
 await root.listeners.click(button('data-net-undo'));assert.deepEqual(state.architecture,before);
 await root.listeners.change({target:{id:'net-json-import',files:[{size:6,text:async()=>'{bad'}],value:'broken.json'}});
 assert.match(state.error,/nicht geladen/);assert.deepEqual(state.architecture,before);assert.equal(state.busy,false);
});

test('PDF enthält jeden Plan-Knoten und vollständige Erklärungen in einheitlichem A4-Layout',async()=>{
 const a=randomNetArchitecture('extreme',rng(100));a.name='Testnetz Ω';a.floors[0].notes='NOTIZMARKER '+('LangerTextOhneLeerzeichen'.repeat(45));
 const before=structuredClone(a),drawn=[],original=PDFPage.prototype.drawText;
 PDFPage.prototype.drawText=function(value,options){drawn.push({value,options,width:this.getWidth(),height:this.getHeight()});return original.call(this,value,options);};
 let result;try{result=await generateNetArchitecturePdf(a,rules,{fontBytes});}finally{PDFPage.prototype.drawText=original;}
 assert.deepEqual(a,before);const pdf=await PDFDocument.load(result.bytes);assert.ok(pdf.getPageCount()>=3);
 for(const page of pdf.getPages()){assert.ok(Math.abs(page.getWidth()-595.28)<.01);assert.ok(Math.abs(page.getHeight()-841.89)<.01);}
 assert.equal(result.diagram.length,a.floors.length);
 for(const r of architectureDiagram(a)){assert.ok(r.x>=26&&r.x+r.width<575);assert.ok(841.89-110-r.y-r.height>75);}
 for(const layout of result.referenceLayouts)for(const bound of layout.bounds)assert.ok(bound.bottom>=44);
 const content=drawn.map(d=>d.value).join(' ').replace(/\s+/g,' ');assert.match(content,/NOTIZMARKER/);assert.match(content,/NET-ARCHITEKTUR/);assert.match(content,/NET-ABLAUF/);
 for(let i=1;i<=a.floors.length;i++)assert.ok(content.includes('STOCKWERK '+i+' /'));
 const footers=drawn.filter(d=>/^\d+ \/ \d+ - RED\/\/BUILDER$/.test(d.value));assert.equal(footers.length,pdf.getPageCount());
 for(const d of drawn){assert.ok(d.options.x>=0);assert.ok(d.options.x+d.options.font.widthOfTextAtSize(d.value,d.options.size)<d.width+.1,d.value);assert.ok(d.options.y>=14,d.value);}
});

test('Ungültige Pläne werden vor PDF-Erzeugung blockiert; Dateinamen sind lokal verwendbar',async()=>{
 const a=createNetArchitecture();a.floors.forEach(f=>f.type='control');await assert.rejects(generateNetArchitecturePdf(a,rules,{fontBytes}),/Kontrollknoten/);
 assert.doesNotMatch(netFilename('Test:/\\<>?*'),/[<>:"/\\|?*]/);assert.ok(netReferenceCards(createNetArchitecture(),rules).some(([title])=>title.startsWith('STOCKWERK 1 /')));
});
