import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument,PDFPage} from '../vendor/pdf-lib/pdf-lib.esm.min.js';
import {rules,fontBytes} from './helpers/pdf-fixture.mjs';
import {createNetArchitecture,validateNetArchitecture,netArchitectureIssues,addNetFloor,removeNetFloor,randomNetArchitecture,NET_STORAGE_KEY} from '../js/net-architecture.js';
import {claimNetDefenses,hostileControl,hostileNetrunnerCards,netActions,hostileDraftError} from '../js/net-hostile-runner.js';
import {netReferenceCards,netFloorExplanation} from '../js/net-architecture-reference.js';
import {renderNetArchitecture} from '../js/ui-net-architecture.js';
import {bindNetArchitecture,loadNetPlan} from '../js/net-architecture-controller.js';
import {generateNetArchitecturePdf} from '../js/pdf-net-architecture.js';

function mission(){
 const a=createNetArchitecture();a.name='Besetzte Verteidigung';a.access='Terminal an der Eingangsschleuse';a.objective='Verteidigung zurückerobern und die Crew einlassen.';
 a.floors[0].type='password';a.floors[0].dv=8;
 a.floors[1].type='control';a.floors[1].label='Geschütz im Hof';a.floors[1].device='turret';a.floors[1].dv=8;a.floors[1].content='Das Geschütz deckt den einzigen Weg zur Schleuse ab.';a.floors[1].demon='imp';
 a.floors[2].type='control';a.floors[2].label='Schleuse';a.floors[2].device='door';a.floors[2].content='Verriegelt oder öffnet den Eingang.';
 a.hostile.enabled=true;a.hostile.location='Im Wartungsraum an einem zweiten Terminal dieser Architektur.';claimNetDefenses(a);return a;
}
function mount(a=mission(),options={}){
 const listeners={},root={innerHTML:'',listeners,addEventListener:(type,fn)=>listeners[type]=fn,querySelector:()=>null,querySelectorAll:()=>[]};
 const data=new Map([[NET_STORAGE_KEY,JSON.stringify(a)]]),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const controller=bindNetArchitecture(root,rules,{storage,events:null,downloadPdf:async()=>{},...options});
 const change=(scope,name,value,checked)=>listeners.change({target:{dataset:{netScope:scope},name,value,checked,tagName:checked===undefined?'SELECT':'INPUT',type:checked===undefined?'select-one':'checkbox'}});
 const input=(scope,name,value)=>listeners.input({target:{dataset:{netScope:scope},name,value,tagName:'INPUT',type:'number'}});
 const click=(attribute,dataset={})=>listeners.click({target:{closest:()=>({dataset,hasAttribute:name=>name===attribute})}});
 return {root,storage,...controller,change,input,click};
}
const plain=x=>JSON.stringify(x).replaceAll('**','');

test('Alte NET-Pläne bleiben lesbar, Gegner und gespeicherte Kontrollwürfe überstehen JSON-Rundreise',()=>{
 const old=createNetArchitecture();delete old.hostile;assert.equal(validateNetArchitecture(old,rules).hostile.enabled,false);
 const a=mission();a.hostile.controls[0].roll=17;const copy=validateNetArchitecture(JSON.parse(JSON.stringify(a)),rules);
 assert.deepEqual(copy,a);assert.equal(hostileControl(copy,'floor-2').roll,17);assert.deepEqual(netArchitectureIssues(copy).errors,[]);
});

test('Import verhindert doppelte/fremde Knoten, falsche Gegnerwerte und verwaiste Startpunkte',()=>{
 for(const mutate of [a=>a.hostile.controls.push(a.hostile.controls[0]),a=>a.hostile.controls[0].floorId='floor-1',a=>a.hostile.controls[0].roll=NaN,a=>a.hostile.interface=11,a=>a.hostile.hp=0,a=>a.hostile.ref=9,a=>a.hostile.weaponBase=-1,a=>a.hostile.startFloorId='floor-99',a=>a.hostile.goal='__proto__',a=>a.hostile.enabled='true']){
  const a=mission();mutate(a);assert.throws(()=>validateNetArchitecture(a,rules));
 }
 const a=mission();a.hostile.controls[0].roll=8;assert.match(netArchitectureIssues(a).errors.join(' '),/über SG 8/);
 a.hostile.controls=[];assert.match(netArchitectureIssues(a).errors.join(' '),/mindestens einen übernommenen/);
});

test('Besetzte Verteidigung verwendet den Kontrollwurf und erzeugt keinen zweiten Zug des ausgeschalteten Dämons',()=>{
 const a=mission();a.hostile.controls[0].roll=17;
 const before=structuredClone(a),text=plain(netFloorExplanation(a,a.floors[1],rules)),cards=plain(netReferenceCards(a,rules));
 assert.match(text,/Kontrollwurf 17/);assert.match(text,/gegen 17/);assert.match(text,/Gleichstand reicht nicht/);assert.match(text,/bereits ausgeschaltet/);
 assert.doesNotMatch(text,/Imp im NET bekämpfen/);assert.equal(netArchitectureIssues(a).demons,0);assert.doesNotMatch(cards,/DÄMON Imp/);
 assert.match(cards,/Crew aussperren/);assert.match(cards,/REF|Initiative/);assert.match(cards,/6 \+ 1W10/);assert.match(cards,/Rückeroberung/);assert.match(cards,/1W6 von den TP/);assert.match(cards,/keine Programm-Integrität/);assert.match(cards,/verliert seine Kontrollknoten/);assert.match(cards,/nicht automatisch zurück/);
 assert.deepEqual(a,before);
 assert.match(cards,/20 oder weniger TP: -2/);assert.match(cards,/Erst bei Erfolg/);assert.match(cards,/zuerst wieder erreichen/);
 a.hostile.controls=a.hostile.controls.filter(c=>c.floorId!=='floor-2');assert.equal(netArchitectureIssues(a).demons,1);assert.match(plain(netFloorExplanation(a,a.floors[1],rules)),/Imp im NET bekämpfen/);
 assert.deepEqual([1,3,4,6,7,9,10].map(netActions),[2,2,3,3,4,4,5]);
});

test('Aktivieren übernimmt bestehende Knoten; Änderungen werden gespeichert und sind im Plan sichtbar',async()=>{
 const a=mission();a.hostile.enabled=false;a.hostile.controls=[];const m=mount(a);
 await m.change('hostile','enabled','',true);assert.equal(m.state.architecture.hostile.controls.length,2);
 m.input('hostile-roll','floor-2','18');assert.equal(m.state.architecture.hostile.controls[0].roll,18);
 assert.equal(JSON.parse(m.storage.getItem(NET_STORAGE_KEY)).hostile.controls[0].roll,18);
 await m.change('hostile','startFloorId','floor-2');
 const html=renderNetArchitecture(m.state,rules);assert.match(html,/Feindlicher Netrunner: Start/);assert.match(html,/Gegner hält: 18/);
 m.state.architecture.hostile.name='<img src=x onerror=alert(1)>';m.state.architecture.hostile.location='<script>bad()</script>';
 assert.doesNotMatch(renderNetArchitecture(m.state,rules),/<img|<script>/);assert.match(renderNetArchitecture(m.state,rules),/&lt;img/);
 assert.equal(loadNetPlan(m.storage,rules).architecture.hostile.startFloorId,'floor-2');
});

test('Leere oder falsche Zahleneingaben blockieren Export, ohne den gespeicherten gültigen Plan zu beschädigen',async()=>{
 let pdf=0,json=0;const m=mount(mission(),{downloadPdf:async()=>pdf++,downloadJson:()=>json++});
 m.input('hostile','hp','');assert.equal(m.state.architecture.hostile.hp,40);assert.ok(hostileDraftError(m.state));
 await m.click('data-net-pdf');await m.click('data-net-json');assert.equal(pdf+json,0);assert.equal(JSON.parse(m.storage.getItem(NET_STORAGE_KEY)).hostile.hp,40);
 m.input('hostile','hp','35');m.input('hostile-roll','floor-2','0');await m.click('data-net-pdf');assert.equal(pdf,0);
 m.input('hostile-roll','floor-2','19');await m.click('data-net-pdf');await m.click('data-net-json');assert.equal(pdf,1);assert.equal(json,1);
});

test('Umwandeln, Entfernen, Zufall und Rückgängig hinterlassen keine fremden Knotenreferenzen',async()=>{
 const m=mount();await m.click('',{netSelect:'floor-2'});await m.change('floor','type','file');assert.ok(!m.state.architecture.hostile.controls.some(c=>c.floorId==='floor-2'));
 const a=mission(),f=addNetFloor(a,'floor-3');f.type='control';claimNetDefenses(a);a.hostile.startFloorId=f.id;removeNetFloor(a,f.id);
 assert.equal(a.hostile.startFloorId,'floor-3');assert.doesNotThrow(()=>validateNetArchitecture(a,rules));
 const before=structuredClone(m.state.architecture);m.state.randomDifficulty='hard';await m.click('data-net-random');
 assert.equal(m.state.architecture.hostile.enabled,true);assert.equal(m.state.architecture.hostile.controls.length,m.state.architecture.floors.filter(f=>f.type==='control').length);assert.doesNotThrow(()=>validateNetArchitecture(m.state.architecture,rules));
 await m.click('data-net-undo');assert.deepEqual(m.state.architecture,before);
});

test('PDF enthält Startposition, Kontrollschwellen, konkrete Gegenwehr und alle Stockwerke ohne Überlauf',async()=>{
 const a=mission(),before=structuredClone(a),draws=[],original=PDFPage.prototype.drawText;
 PDFPage.prototype.drawText=function(value,options){draws.push({value,page:this,options});return original.call(this,value,options);};
 let result;try{result=await generateNetArchitecturePdf(a,rules,{fontBytes});}finally{PDFPage.prototype.drawText=original;}
 assert.deepEqual(a,before);const text=draws.map(d=>d.value).join(' ').replace(/\s+/g,' ');
 for(const expected of ['Aktiver Gegner: Sperrfeuer','NETRUNNER HIER','Gegner hält: 10','Crew aussperren','1W6 von den TP','verliert seine Kontrollknoten','Wartungsraum'])assert.ok(text.includes(expected),expected);
 const front=draws.find(d=>d.value==='NET-ARCHITEKTUR').page;assert.ok(draws.some(d=>d.page===front&&d.value.includes('NETRUNNER HIER')));
 for(const d of draws){assert.ok(d.options.y>=14,d.value);assert.ok(d.options.x+d.options.font.widthOfTextAtSize(d.value,d.options.size)<=d.page.getWidth()+.1,d.value);}
 for(const layout of result.referenceLayouts)for(const bound of layout.bounds)assert.ok(bound.bottom>=44);
 assert.equal(result.diagram.length,3);assert.ok((await PDFDocument.load(result.bytes)).getPageCount()>=3);
});

test('Auch große Zufallsarchitekturen lassen Raum für den aktiven Gegner auf der Übersicht',async()=>{
 const a=randomNetArchitecture('extreme',()=>.99999,false);a.hostile.enabled=true;claimNetDefenses(a);
 const result=await generateNetArchitecturePdf(a,rules,{fontBytes});assert.equal(result.diagram.length,18);for(const row of result.diagram)assert.ok(row.top-row.height>75);
 assert.equal(hostileNetrunnerCards(a).length,2);
});
