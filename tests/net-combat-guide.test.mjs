import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument,PDFPage} from '../vendor/pdf-lib/pdf-lib.esm.min.js';
import {rules,fontBytes} from './helpers/pdf-fixture.mjs';
import {createNetArchitecture,addNetFloor,randomNetArchitecture} from '../js/net-architecture.js';
import {NET_QUICK_GUIDE,netFloorExplanation,netReferenceCards} from '../js/net-architecture-reference.js';
import {generateNetArchitecturePdf} from '../js/pdf-net-architecture.js';
const plain=value=>JSON.stringify(value).replaceAll('**','');
function example(){
 const a=createNetArchitecture();a.name='Lagerhalle';a.access='ZUGANGSMARKER: Wartungsterminal';a.objective='AUFTRAGSMARKER: Lieferdaten kopieren';
 a.floors[0].type='password';a.floors[0].dv=8;
 a.floors[1].type='ice';a.floors[1].ice=['net-ice-hellhound','net-ice-wisp'];
 a.floors[2].type='control';a.floors[2].demon='imp';a.floors[2].device='door';a.floors[2].content='Schleuse zur Lagerhalle';
 const f=addNetFloor(a,'floor-1');f.type='file';return a;
}
test('Grundlage benennt den Rollenrang und die eingebauten Fähigkeiten statt eines fehlenden Programmkaufs',()=>{
 const content=plain(NET_QUICK_GUIDE);assert.match(content,/Rang der Rollenfähigkeit Netrunner/);assert.match(content,/INT, TECH/);
 for(const name of ['Backdoor','Eye-Dee','Zap'])assert.ok(content.includes(name));
 assert.match(content,/keine zu kaufenden Programme/);assert.match(content,/Ohne Schnittstelle/);assert.doesNotMatch(content,/SG bedeutet|Ein Stockwerk ist eine digitale/);
});
test('Passwort und Datei unterscheiden Erfolg, verbesserte Wiederholung und kostenloses Kopieren',()=>{
 const a=example(),password=plain(netFloorExplanation(a,a.floors[0],rules)),file=plain(netFloorExplanation(a,a.floors[3],rules));
 assert.match(password,/Schnittstellen-Rang \+ 1W10/);assert.match(password,/SG 8/);assert.match(password,/ohne gekauftes Programm/);assert.match(password,/verbesserte Chancen/);
 assert.match(file,/Eye-Dee/);assert.match(file,/kein eigenes Programm/);assert.match(file,/keine NET-Aktion, auch ohne erfolgreiche Identifikation/);
 assert.doesNotMatch(password+file,/Weg:/);
});
test('Imp-Kampf unterscheidet Gerätebedingungen, Aktionsbudget, NET-Gegenwürfe und TP von Integrität',()=>{
 const a=example(),content=plain(netFloorExplanation(a,a.floors[2],rules));
 assert.match(content,/2 NET-Aktionen/);assert.match(content,/Wenn/);assert.match(content,/Türleser/);assert.match(content,/verriegeln/);
 assert.match(content,/SL 3 \+ 1W10/);assert.match(content,/Spieler Schnittstelle \+ 1W10/);
 assert.match(content,/1W6 von den TP/);assert.match(content,/1W6 von den 15 Integrität/);assert.match(content,/14 ist sein Kampfwert/);
 assert.match(content,/auf dessen Stockwerk/);assert.match(content,/keine getrennte NET-Kampfrunde/);assert.match(content,/Falls der Knoten nicht mehr ihm gehört/);
 assert.match(content,/bis zu 2 Zap-Angriffe/);assert.match(content,/bis zu 1 Zap-Angriff/);assert.match(content,/kein Angriffsprogramm/);
});
test('ICE-Kampf enthält beide Würfe für Kontakt, Runde, eigenen Zap und Slide mit den wirklichen Gegnerwerten',()=>{
 const a=example(),content=plain(netFloorExplanation(a,a.floors[1],rules));
 assert.match(content,/Höllenhund/);assert.match(content,/____ \/ 20/);assert.match(content,/SL 6 \+ 1W10/);assert.match(content,/SL 2 \+ 1W10/);
 assert.match(content,/ohne weiteren Angriffswurf/);assert.match(content,/Ab der nächsten Runde/);assert.match(content,/übrigen NET-Aktionen/);
 assert.match(content,/ohne Programm/);assert.match(content,/1W6 von der aktuellen Integrität dieses ICE/);assert.match(content,/Zap auch mehrfach/);assert.match(content,/höchstens einen Slide-Versuch/);
 assert.match(content,/Integrität für jedes ICE getrennt/);assert.match(content,/Schaden an ICE 1 ziehst du nur bei ICE 1 ab/);
 assert.match(content,/zuerst für jedes ausgelöste ICE/);assert.match(content,/Danach ist der Spieler weiter am Zug/);
 assert.match(content,/Die ICE greifen nicht nach jeder Spieleraktion erneut an/);assert.match(content,/eigenen Zug mit genau einem Angriff/);
 a.floors[1].ice=['net-ice-dragon'];const antiProgram=plain(netFloorExplanation(a,a.floors[1],rules));
 assert.match(antiProgram,/Ohne solche Ziele greift es den Netrunner nicht an/);assert.match(antiProgram,/Verteidigung des angegriffenen Programms/);assert.match(antiProgram,/nicht (?:von den|die) TP/);
});
test('Auftrag/Zugang bleiben ausschließlich auf der Übersicht; Detailseiten beginnen mit relevanten Werten und Kämpfen',async()=>{
 const a=example();a.notes='ALLGEMEINENOTIZMARKER';a.floors[1].notes='STOCKWERKNOTIZMARKER';const draws=[],original=PDFPage.prototype.drawText;
 PDFPage.prototype.drawText=function(value,options){draws.push({value,page:this,options,width:this.getWidth()});return original.call(this,value,options);};
 let result;try{result=await generateNetArchitecturePdf(a,rules,{fontBytes});}finally{PDFPage.prototype.drawText=original;}
 const first=draws.find(d=>d.value==='NET-ARCHITEKTUR').page;
 for(const marker of ['ZUGANGSMARKER','AUFTRAGSMARKER']){const matching=draws.filter(d=>d.value.includes(marker));assert.ok(matching.length);assert.ok(matching.every(d=>d.page===first));}
 const content=draws.map(d=>d.value).join(' ').replace(/\s+/g,' ');assert.match(content,/STOCKWERKNOTIZMARKER/);assert.match(content,/ALLGEMEINENOTIZMARKER/);
 assert.doesNotMatch(content,/AUFTRAG UND ZUGANG|Vor dem Einloggen|SG bedeutet|Weg:|REGELQUELLEN/);
 for(const row of result.diagram)assert.ok(row.top-row.height>75);
 for(const draw of draws)assert.ok(draw.options.x+draw.options.font.widthOfTextAtSize(draw.value,draw.options.size)<=draw.width+.1,draw.value);
 assert.equal((await PDFDocument.load(result.bytes)).getPageCount(),3,'Das Vier-Stockwerke-Beispiel bleibt bei Übersicht plus zwei Detailseiten.');
 assert.ok(!netReferenceCards(a,rules).some(([title])=>title==='AUFTRAG UND ZUGANG'));
});
test('Große Architektur behält lesbare Stockwerke; überlange Übersichtsangaben werden nicht still abgeschnitten',async()=>{
 const a=randomNetArchitecture('extreme',()=>.99999,false),result=await generateNetArchitecturePdf(a,rules,{fontBytes});
 assert.equal(result.diagram.length,18);for(const row of result.diagram){assert.ok(row.height>=23);assert.ok(row.top-row.height>75);}
 a.access='W'.repeat(600);a.objective='W'.repeat(600);await assert.rejects(generateNetArchitecturePdf(a,rules,{fontBytes}),/Zugang und Auftrag.*kürzen/);
});
