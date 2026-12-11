import test from 'node:test';
import assert from 'node:assert/strict';
import {completeCharacter,rules} from './helpers/pdf-fixture.mjs';
import {equipmentSolutions,applyEquipmentSolution} from '../js/equipment-solutions.js';
import {equipmentWarnings} from '../js/equipment-warnings.js';
import {renderEquipmentWarnings} from '../js/ui-equipment-warnings.js';
import {evaluateCharacter} from '../js/rules.js';
import {buyEquipment} from '../js/economy.js';
import {equipArmor} from '../js/armor.js';
import {characterSheetReadiness} from '../js/pdf-character-data.js';
import {quickAddCyberware} from '../js/cyberware-quick-add.js';
import {commitCyberwareDraft} from '../js/cyberware-draft.js';
const options=(c,id,state={})=>equipmentSolutions(c,rules,id,evaluateCharacter(c,rules),state);
const warningIds=c=>equipmentWarnings(c,rules,evaluateCharacter(c,rules)).map(w=>w.id);
const buy=(c,id)=>assert.ok(buyEquipment(c,rules,id).ok,id);

test('Passende Munitionssorten zeigen Menge und Wirkung; ein Kauf ergänzt nur eine Packung, keine zweite Waffe',()=>{
  const c=completeCharacter();buy(c,'heavy-pistol');
  const before=structuredClone(c),choices=options(c,'ammunition');
  assert.ok(choices.length>1);assert.deepEqual(c,before);
  for(const choice of choices){
    assert.ok(rules.equipmentRules.items.find(i=>i.id==='heavy-pistol').ammoIds.includes(choice.id.slice(4)));
    assert.match(choice.description,/10 Stück pro Kauf/);assert.match(choice.description,/Schwere Pistole/);
  }
  assert.ok(!choices.some(o=>o.id==='buy:ammo-medium-pistol'));
  const result=applyEquipmentSolution(c,rules,'ammunition','buy:ammo-heavy-pistol');
  assert.ok(result.ok,result.error);assert.deepEqual(c,before);
  assert.deepEqual(result.character.equipment.items,[{catalogId:'heavy-pistol',quantity:1},{catalogId:'ammo-heavy-pistol',quantity:1}]);
  assert.equal(evaluateCharacter(result.character,rules).funds.remaining,evaluateCharacter(c,rules).funds.remaining-10);
  assert.ok(!warningIds(result.character).includes('ammunition'));
  const duplicate=applyEquipmentSolution(result.character,rules,'ammunition','buy:ammo-heavy-pistol');
  assert.equal(duplicate.ok,false);
});

test('Mehrere Waffen teilen sich kompatible Optionen; unpassende oder veraltete Auswahlen kaufen nichts',()=>{
  const c=completeCharacter();buy(c,'heavy-pistol');buy(c,'smg');
  const before=structuredClone(c),choices=options(c,'ammunition');
  assert.equal(new Set(choices.map(o=>o.id)).size,choices.length);
  assert.equal(applyEquipmentSolution(c,rules,'ammunition','buy:ammo-rifle').ok,false);
  assert.equal(applyEquipmentSolution(c,rules,'net-deck','buy:cyberdeck-poor').ok,false);
  assert.deepEqual(c,before);
  const result=applyEquipmentSolution(c,rules,'ammunition','buy:ammo-heavy-pistol');
  assert.ok(result.ok);assert.ok(warningIds(result.character).includes('ammunition'));
  assert.ok(!options(result.character,'ammunition').some(o=>o.id==='buy:ammo-heavy-pistol'));
});

test('Vorhandene Rüstung wird kostenlos und getrennt je Bereich angelegt; Schutz und Abzüge folgen sofort',()=>{
  const c=completeCharacter();buy(c,'armor-leathers-head');buy(c,'armor-medium-jack-body');
  const before=structuredClone(c),choices=options(c,'armor');
  assert.equal(choices.length,2);assert.ok(choices.every(o=>o.cost===0&&o.id.startsWith('equip:')));
  const result=applyEquipmentSolution(c,rules,'armor','equip:armor-medium-jack-body');
  assert.ok(result.ok,result.error);assert.deepEqual(c,before);
  const after=evaluateCharacter(result.character,rules),previous=evaluateCharacter(c,rules);
  assert.equal(after.funds.remaining,previous.funds.remaining);assert.equal(after.armor.bodySP,12);assert.equal(after.armor.headSP,0);
  assert.equal(after.attributes.REF.effective,previous.attributes.REF.effective-2);
  assert.deepEqual(options(result.character,'armor').map(o=>o.id),['equip:armor-leathers-head']);
});

test('Rüstungskauf legt nur die explizit gewählte Rüstung an und rechnet den Preis einmal ab',()=>{
  const c=completeCharacter(),before=structuredClone(c);
  const choice=options(c,'armor').find(o=>o.id==='armor:armor-light-jack-body');
  assert.match(choice.description,/SP 11/);assert.equal(choice.cost,100);
  const result=applyEquipmentSolution(c,rules,'armor',choice.id);
  assert.ok(result.ok,result.error);assert.deepEqual(c,before);
  assert.equal(result.character.equipment.armor.body,'armor-light-jack-body');assert.equal(result.character.equipment.armor.head,null);
  assert.equal(evaluateCharacter(result.character,rules).funds.remaining,2450);
});

test('Fehlendes Geld deaktiviert die Auswahl mit Begründung; gescheiterte Käufe und Einbauten ändern nichts',()=>{
  for(const [role,issue,id] of [['solo','ammunition','buy:ammo-heavy-pistol'],['netrunner','net-cyberware','cyber:interface-plugs']]){
    const c=completeCharacter(role);if(role==='solo')buy(c,'heavy-pistol');
    c.equipment.custom=[{id:'custom-1',name:'Verplant',cost:evaluateCharacter(c,rules).funds.remaining,quantity:1,notes:''}];
    const before=structuredClone(c),choice=options(c,issue).find(o=>o.id===id);
    assert.ok(choice.reason);assert.equal(applyEquipmentSolution(c,rules,issue,id).ok,false);assert.deepEqual(c,before);
    const html=renderEquipmentWarnings(c,rules,evaluateCharacter(c,rules));
    assert.match(html,new RegExp(`data-equipment-solution="${id}"[^>]*disabled`));
  }
});

test('Netrunner-Verbindung zeigt Gesamtpreis und Menschlichkeit; vorhandene Basis wird wiederverwendet',()=>{
  const c=completeCharacter('netrunner'),before=structuredClone(c),choice=options(c,'net-cyberware')[0];
  assert.equal(choice.cost,1000);assert.match(choice.description,/Inklusive Neural Link/);assert.match(choice.description,/Menschlichkeit 60 → 46/);
  const result=applyEquipmentSolution(c,rules,'net-cyberware',choice.id);
  assert.ok(result.ok,result.error);assert.deepEqual(c,before);assert.equal(result.character.cyberware.items.length,2);
  assert.ok(!warningIds(result.character).includes('net-cyberware'));assert.equal(evaluateCharacter(result.character,rules).funds.remaining,1550);
  const existing=completeCharacter('netrunner'),offer=quickAddCyberware(existing,rules,[],'neural-link');
  assert.ok(commitCyberwareDraft(existing,rules,offer.additions).ok);
  const next=options(existing,'net-cyberware')[0];assert.equal(next.cost,500);assert.match(next.description,/Vorhandenes Basisimplantat/);
  const added=applyEquipmentSolution(existing,rules,'net-cyberware',next.id);assert.ok(added.ok);
  assert.equal(added.character.cyberware.items.filter(i=>i.catalogId==='neural-link').length,1);
});

test('Rollenbezogene Einzelkäufe lösen den zugehörigen Hinweis ohne Rollenpunkte oder Fertigkeiten zu verändern',()=>{
  for(const [role,issue,id] of [
    ['tech','tech-tools','buy:techtool'],['nomad','nomad-tools','buy:tech-bag'],['medtech','medical-tools','buy:medtech-bag'],
    ['media','media-recording','buy:camera'],['fixer','role-communication','buy:disposable-phone'],
    ['netrunner','net-deck','buy:cyberdeck-poor'],['netrunner','net-weapon','buy:net-program-sword'],['netrunner','net-vision','buy:virtuality-goggles']
  ]){
    const c=completeCharacter(role),before=structuredClone(c),result=applyEquipmentSolution(c,rules,issue,id);
    assert.ok(options(c,issue).some(o=>o.id===id));assert.ok(result.ok,result.error);assert.deepEqual(c,before);
    assert.ok(!warningIds(result.character).includes(issue),issue);
    assert.deepEqual(result.character.skills,c.skills);assert.deepEqual(result.character.rolePoints,c.rolePoints);
  }
});

test('Kampagne, Speicherkonflikt, laufender Export und Cyberware-Entwurf verhindern direkte Änderungen',()=>{
  for(const state of [{storageBlocked:true},{pdfExportBusy:true},{cyberDraft:[{id:'implant-1'}]},{removingCyberware:'implant-1'}]){
    const c=completeCharacter('netrunner'),before=structuredClone(c),choice=options(c,'net-cyberware',state)[0];
    assert.ok(choice.reason);assert.equal(applyEquipmentSolution(c,rules,'net-cyberware',choice.id,state).ok,false);assert.deepEqual(c,before);
  }
  const c=completeCharacter('tech');c.campaign.active=true;
  const before=structuredClone(c);assert.ok(options(c,'tech-tools')[0].reason);
  assert.equal(applyEquipmentSolution(c,rules,'tech-tools','buy:techtool').ok,false);assert.deepEqual(c,before);
});

test('Lösungslisten bleiben optional, zunächst geschlossen und geben Produkttexte sicher aus',()=>{
  const c=completeCharacter('tech'),before=structuredClone(c),modified=structuredClone(rules);
  modified.equipmentRules.items.find(i=>i.id==='techtool').name='<img src=x onerror=alert(1)>';
  const html=renderEquipmentWarnings(c,modified,evaluateCharacter(c,modified));
  assert.match(html,/data-equipment-solution="buy:techtool"/);assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img|<details[^>]*\bopen\b/);
  assert.match(html,/erst dein Klick/);assert.equal(characterSheetReadiness(c,rules).ready,true);assert.deepEqual(c,before);
  const finished=completeCharacter();buy(finished,'light-melee');buy(finished,'armor-leathers-head');buy(finished,'armor-leathers-body');
  equipArmor(finished,rules,'head','armor-leathers-head');equipArmor(finished,rules,'body','armor-leathers-body');
  const status=renderEquipmentWarnings(finished,rules,evaluateCharacter(finished,rules),{equipmentSolutionMessage:'Rüstung angelegt.'});
  assert.match(status,/role="status"/);assert.doesNotMatch(status,/data-equipment-warning=/);
});
