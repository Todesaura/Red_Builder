import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument,rgb} from '../vendor/pdf-lib/pdf-lib.esm.min.js';
import fontkit from '../vendor/fontkit/fontkit.es.min.js';
import {completeCharacter,rules,fontBytes,templateBytes} from './helpers/pdf-fixture.mjs';
import {addSpecialty,assignSkill} from '../js/skills.js';
import {characterSheetData,characterSheetReadiness} from '../js/pdf-character-data.js';
import {generateCharacterSheet} from '../js/pdf-character.js';
import {meleeAttackRows,meleeReferenceColumns} from '../js/pdf-combat-reference.js';
import {martialArtsReference,pharmaceuticalReference} from '../js/pdf-special-moves.js';
import {cheatsheetColumns,drawCheatsheet,drawCombatCheatsheet} from '../js/pdf-cheatsheet.js';
import {drawReferencePages} from '../js/pdf-reference-pages.js';
const plain=value=>JSON.stringify(value).replaceAll('**','');
function fighter(){
  const c=completeCharacter();let remaining=8;
  for(const skill of rules.skillRules.skills.filter(s=>!s.specialized&&s.cost===1)){
    const freed=Math.min(remaining,c.skills.ranks[skill.id]-skill.min);
    if(freed){assert.ok(assignSkill(c,rules,skill.id,c.skills.ranks[skill.id]-freed).ok);remaining-=freed;}
    if(!remaining)break;
  }
  for(const name of ['Aikido','Karate','Judo','Taekwondo']){
    assert.ok(addSpecialty(c,rules,'martial-arts').ok);
    const entry=c.skills.specialties.at(-1);entry.name=name;assert.ok(assignSkill(c,rules,entry.id,1).ok);
  }
  return c;
}
async function canvas(){
  const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);const font=await pdf.embedFont(fontBytes);
  const drawn=[],add=pdf.addPage.bind(pdf);
  pdf.addPage=(...args)=>{const page=add(...args),draw=page.drawText.bind(page);page.drawText=(value,options)=>{drawn.push({value,...options,width:page.getWidth()});draw(value,options);};return page;};
  return {pdf,font,drawn};
}

test('Liegend sperrt Bewegung statt Aktionsproben; Würgen erklärt beide Wege zur einminütigen Bewusstlosigkeit',()=>{
  const d=characterSheetData(completeCharacter(),rules),text=plain(meleeReferenceColumns(d));
  assert.match(text,/Liegend: keine Bewegungsaktion/);assert.doesNotMatch(text,/Liegend: -2|Recovery/);
  assert.match(text,/Aufstehen kostet 1 Aktion/);assert.match(text,/mehr als 1 Trefferpunkt.*unter 0.*1 Trefferpunkt und bewusstlos/);
  assert.match(text,/Drei aufeinanderfolgende Runden/);assert.match(text,/Bewusstlosigkeit dauert 1 Minute/);assert.match(text,/kein Rüstungsabtrag/);
});

test('Sandevistan nennt Aktivierungsaktion und zeitlich begrenzte Initiativewürfe; Virus hat einen echten Ablauf',()=>{
  const c=completeCharacter();c.cyberware.items=[{id:'implant-1',catalogId:'neural-link',location:'neural',parent:null},{id:'implant-2',catalogId:'sandevistan',location:'neural',parent:'implant-1'}];
  const before=structuredClone(c),text=plain(cheatsheetColumns(characterSheetData(c,rules)));
  assert.match(text,/Aktivieren: 1 Aktion/);assert.match(text,/Initiative \d+ \+ 1W10 bei Würfen in der nächsten Minute/);
  assert.match(text,/1 Stunde Abklingzeit/);assert.match(text,/nicht nachträglich/);assert.deepEqual(c,before);
  const net=plain(cheatsheetColumns(characterSheetData(completeCharacter('netrunner'),rules)));
  assert.match(net,/Virus:.*untersten Stockwerk.*Spielleitung.*4 \+ 1W10/);assert.doesNotMatch(net,/Virus: unten/);
});

test('Vier gültige Stile erzeugen nur die höchste normale Kampfkunstbasis, ohne Ränge zu addieren',()=>{
  const c=fighter();assert.equal(characterSheetReadiness(c,rules).ready,true);
  const d=characterSheetData(c,rules),styles=d.skills.filter(s=>s.specialty==='martial-arts');styles[1].base+=2;
  d.attackBonus=1;const rows=meleeAttackRows(d);
  assert.equal(rows.length,4);assert.equal(rows.find(r=>r.id===styles[1].id).base,styles[1].base+1);
  assert.equal(rows.find(r=>r.id===styles[1].id+'.aimed').base,styles[1].base+1-8);
  assert.match(rows.find(r=>r.id===styles[1].id).name,/Karate/);
});

test('Stilmanöver umfassen alle acht Manöver und Recovery, mit eigenen Werten und sichtbaren Voraussetzungen',()=>{
  const d=characterSheetData(fighter(),rules),before=structuredClone(d),cards=martialArtsReference(d),text=plain(cards);
  for(const name of ['Recovery','Entwaffnungskombination','Eiserner Griff','Rüstungsbrechende Kombination','Knochenbrecher','Konterwurf','Griffbefreiung','Druckpunktschlag','Sprungtritt'])assert.ok(text.includes(name),name);
  assert.match(text,/gegen 13/);assert.match(text,/gegen 15/);assert.match(text,/aktuell nicht erfüllt/);
  assert.match(text,/keine weitere Aktion/);assert.match(text,/5 Direktschaden/);assert.deepEqual(d,before);
  const karate=d.skills.find(s=>s.specialtyName==='Karate');karate.base=11;
  const card=plain(martialArtsReference(d).find(([title])=>title.endsWith('/ Karate')));
  assert.match(card,/11 \+ 1W10/);assert.match(card,/3 \+ 1W10, Kopfschaden/);
  d.attributes.WILL.effective=8;assert.match(plain(martialArtsReference(d)),/Willenskraft 8\+ \(8; erfüllt\)/);
});

test('Nur gelernte Stile erscheinen; eigene Stilnamen erhalten keine erfundenen Standardmanöver',()=>{
  const d=characterSheetData(fighter(),rules);d.skills=d.skills.filter(s=>s.specialty!=='martial-arts'||s.specialtyName==='Judo');
  const text=plain(martialArtsReference(d));assert.match(text,/Konterwurf/);assert.doesNotMatch(text,/Knochenbrecher|Druckpunktschlag|Eiserner Griff/);
  d.skills.find(s=>s.specialty==='martial-arts').specialtyName='Eigener Stil';
  assert.match(plain(martialArtsReference(d)),/Spielleitung festlegen/);assert.doesNotMatch(plain(martialArtsReference(d)),/Konterwurf/);
});

test('Pharmazeutika erklären nur bekannte Rezepte, vorhandene Dosen, Anwendung und wirkliche Herstellungsmenge',()=>{
  const c=completeCharacter('medtech'),before=structuredClone(c),d=characterSheetData(c,rules),text=plain(pharmaceuticalReference(d));
  assert.match(text,/10 \+ 1W10 gegen 13/);assert.match(text,/200 eb Material für 2 Dosen/);
  assert.match(text,/1 Aktion \+ Airhypo \+ vorhandene Dosis/);assert.match(text,/Rezepte sind kein Dosenbestand/);
  assert.match(text,/Körperkraft \+ Willenskraft DES ZIELS/);assert.match(text,/nicht sterbend/);assert.match(text,/Einmal pro Person und Tag/);
  assert.doesNotMatch(text,/PRÄPARAT \/ Stimulans|PRÄPARAT \/ Antibiotikum/);assert.deepEqual(c,before);
  const expected={antibiotic:/2 Trefferpunkte pro Ruhetag.*Woche.*eine Anwendung/,rapidetox:/Beendet sofort.*Gifts/,stim:/eine Stunde.*keine Trefferpunkte.*Sterbend nicht/,surge:/24 Stunden.*Woche/};
  for(const [id,pattern] of Object.entries(expected)){d.roleState.pharmaceuticals=[id];assert.match(plain(pharmaceuticalReference(d)),pattern,id);}
});

test('Gültiger Vier-Stile-Charakter exportiert vollständig mit Referenz nach den zwei Cheatsheets',async()=>{
  const c=fighter(),before=structuredClone(c);assert.equal(characterSheetReadiness(c,rules).ready,true);
  const {bytes}=await generateCharacterSheet(c,rules,{fontBytes,templateBytes}),pdf=await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(),6);assert.ok(pdf.getPage(3).getWidth()>pdf.getPage(3).getHeight());assert.ok(pdf.getPage(4).getWidth()>pdf.getPage(4).getHeight());
  assert.deepEqual([pdf.getPage(5).getWidth(),pdf.getPage(5).getHeight()],[595.28,841.89]);
  assert.equal(pdf.getForm().getTextField('identity.name').getText(),c.name);assert.deepEqual(c,before);
});

test('Nahkampf und Referenz bleiben lesbar und enthalten jede Manöverkarte genau einmal',async()=>{
  const d=characterSheetData(fighter(),rules),{pdf,font,drawn}=await canvas(),referenceCards=[];
  const melee=drawCombatCheatsheet(pdf,d,{font,rgb,text:String,referenceCards});
  assert.equal(pdf.getPageCount(),1);assert.ok(melee.layout.fontSize>=8.5);
  const reference=drawReferencePages(pdf,d,referenceCards,{font,rgb,text:String});
  assert.equal(reference.pages.length,1);
  for(const layout of reference.layouts)for(const bound of layout.bounds){assert.ok(bound.bottom>=44);assert.ok(bound.top>bound.bottom);}
  for(const title of martialArtsReference(d).map(([title])=>title))assert.equal(reference.layouts.flatMap(p=>p.bounds).filter(b=>b.title===title).length,1,title);
  for(const row of drawn)assert.ok(row.x+row.font.widthOfTextAtSize(row.value,row.size)<=row.width-20+0.1,row.value);
});

test('Überlange Referenzblöcke werden über Spalten und Seiten fortgesetzt, ohne Text oder Quellen zu verlieren',async()=>{
  const d=characterSheetData(completeCharacter(),rules),{pdf,font,drawn}=await canvas();
  const tokens=Array.from({length:1600},(_,i)=>'Wort'+String(i).padStart(4,'0'));
  const result=drawReferencePages(pdf,d,[['LANGE REFERENZ',[tokens.join(' ')]]],{font,rgb,text:String});
  assert.ok(result.pages.length>1);const text=drawn.map(r=>r.value).join('');
  for(const token of tokens)assert.equal(text.split(token).length-1,1,token);
  for(const layout of result.layouts)assert.ok(layout.bounds.every(b=>b.bottom>=44));
});

test('Überfüllte Fernkampf-Regelblöcke wandern vollständig in eine Referenz statt den Export abzubrechen',async()=>{
  const d=characterSheetData(completeCharacter(),rules),{pdf,font,drawn}=await canvas();
  const columns=Array.from({length:3},(_,col)=>Array.from({length:7},(_,i)=>[`Regelblock ${col}-${i}`,['Vollständiger Regeltext mit Einzelheiten. '.repeat(15)]]));
  const result=drawCheatsheet(pdf,d,{font,rgb,text:String,columnsOverride:columns});
  assert.ok(result.references.pages.length);assert.ok(result.layout.fontSize>=8.6);
  const text=drawn.map(r=>r.value).join('');for(const [title] of columns.flat())assert.equal(text.toLowerCase().split(title.toLowerCase()).length-1,1,title);
});
