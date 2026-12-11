import test from 'node:test';
import assert from 'node:assert/strict';
import {rules,completeCharacter,fontBytes,templateBytes} from './helpers/pdf-fixture.mjs';
import {evaluateCharacter} from '../js/rules.js';
import {evaluateCyberware,installationErrors,removeCyberware} from '../js/cyberware.js';
import {installedCyberWeapons} from '../js/cyberware-weapons.js';
import {deriveValues} from '../js/derived.js';
import {buyEquipment,buyWeaponWithAmmo,removeEquipment,addWeaponAttachment,removeWeaponAttachment,evaluateFunds,weaponAmmoBundle} from '../js/economy.js';
import {attachmentList,weaponConfiguration,validateAttachments} from '../js/weapon-attachments.js';
import {validateCharacter} from '../js/model.js';
import {evaluateLoadout} from '../js/loadout-limits.js';
import {ownedWeaponOptions} from '../js/weapon-options.js';
import {characterSheetData} from '../js/pdf-character-data.js';
import {characterSheetFields} from '../js/pdf-character-layout.js';
import {generateCharacterSheet} from '../js/pdf-character.js';
import {PDFDocument} from '../vendor/pdf-lib/pdf-lib.esm.min.js';
import {renderEquipment} from '../js/ui-equipment.js';
import {magazineState} from '../js/play-magazines.js';
const d=id=>rules.cyberwareRules.items.find(d=>d.id===id);
const weapon=id=>rules.equipmentRules.items.find(d=>d.id===id);
const add=(c,catalogId,location,parent=null)=>{const entry={id:`implant-${c.cyberware.items.length+1}`,catalogId,location,parent};c.cyberware.items.push(entry);return entry.id;};
const base=c=>Object.fromEntries(Object.entries(evaluateCharacter(c,rules).attributes).map(([id,v])=>[id,v.base]));
const cyber=c=>evaluateCyberware(c,rules,base(c));
const buy=(c,id)=>assert.ok(buyEquipment(c,rules,id).ok,id);
const twin=()=>{const c=completeCharacter();buy(c,'heavy-pistol');buy(c,'heavy-pistol');return c;};

test('Ein ungültiges Implantat lässt gültige Effekte, Menschlichkeit und Cyberwaffen bestehen',()=>{
 const c=completeCharacter();add(c,'chemskin','fashion');add(c,'techhair','fashion');
 const arm=add(c,'cyberarm','arm-left');add(c,'mantis-blade','arm-left',arm);
 const before=cyber(c);add(c,'neutongue','fashion');const after=cyber(c);
 assert.ok(after.errors.length);assert.equal(after.current,before.current);assert.equal(after.maximum,before.maximum);
 assert.deepEqual(after.effects,before.effects);assert.equal(after.functionalEntries.length,4);
 assert.equal(installedCyberWeapons(c,rules,evaluateCharacter(c,rules)).length,1);
});

test('Ungültige Basis schaltet nur ihre Optionen und katalogbasierte Abhängigkeiten ab',()=>{
 const c=completeCharacter();const wrong=add(c,'neural-link','fashion');add(c,'kerenzikov','neural',wrong);
 add(c,'mood-eye','external');add(c,'chemskin','fashion');add(c,'techhair','fashion');
 const result=cyber(c);assert.equal(result.effects.filter(e=>e.target==='initiative').length,0);
 assert.equal(result.effects.find(e=>e.target==='personal-grooming')?.value,2);
 assert.deepEqual(result.activeEntries.map(e=>e.catalogId),['chemskin','techhair']);
});

test('Light Tattoos und Chemskin/Techhair berücksichtigen nur funktionierende Installationen',()=>{
 const c=completeCharacter();const tattoos=Array.from({length:3},()=>add(c,'light-tattoo','fashion'));
 add(c,'chemskin','fashion');const hair=add(c,'techhair','fashion');
 assert.equal(cyber(c).effects.filter(e=>e.target==='wardrobe-style').length,1);
 assert.equal(cyber(c).effects.filter(e=>e.target==='personal-grooming').length,1);
 c.campaign.cyberDamaged=[tattoos[0],hair];const result=cyber(c);
 assert.equal(result.effects.length,0);assert.equal(result.current,cyber({...c,campaign:{...c.campaign,cyberDamaged:[]}}).current);
});

test('Überfüllte Augenoptionen deaktivieren weder anderes Auge noch unabhängige Cyberware',()=>{
 const c=completeCharacter(),left=add(c,'cybereye','eye-left'),right=add(c,'cybereye','eye-right');
 add(c,'micro-video','eye-left',left);add(c,'micro-video','eye-left',left);add(c,'chyron','eye-right',right);
 add(c,'chemskin','fashion');add(c,'techhair','fashion');
 const result=cyber(c);assert.ok(result.errors.some(e=>e.includes('Kapazität')));
 assert.ok(result.functionalEntries.some(e=>e.catalogId==='chyron'));assert.ok(!result.functionalEntries.some(e=>e.catalogId==='micro-video'));
 assert.equal(result.effects.find(e=>e.target==='personal-grooming').value,2);
});

for(const [foundation,option,location,capacity] of [['cybereye','chyron','eye',3],['cyberarm','grapple-hand','arm',4],['cyberleg','talon-foot','leg',3]])test(`${foundation}: Plätze und Voraussetzungen bleiben je linker/rechter Basis getrennt`,()=>{
 const c=completeCharacter(),left=add(c,foundation,`${location}-left`),right=add(c,foundation,`${location}-right`);
 for(let i=0;i<capacity;i++){add(c,option,`${location}-left`,left);add(c,option,`${location}-right`,right);}
 assert.deepEqual(installationErrors(c.cyberware,rules.cyberwareRules,base(c)),[]);
 c.cyberware.items.at(-1).parent=left;
 assert.ok(installationErrors(c.cyberware,rules.cyberwareRules,base(c)).some(e=>e.includes('selben Bereich')));
});

test('Identische Hörboni stapeln nicht; ausdrücklich stapelbare Muskel-/Knochenschnürung bleibt additiv',()=>{
 const c=completeCharacter(),audio=add(c,'cyberaudio-suite','audio');
 add(c,'amplified-hearing','audio',audio);add(c,'amplified-hearing','audio',audio);
 let result=cyber(c);assert.equal(result.effects.filter(e=>e.target==='perception').length,1);
 add(c,'muscle-bone-lace','internal');add(c,'muscle-bone-lace','internal');
 result=cyber(c);assert.equal(result.effects.filter(e=>e.target==='BODY').reduce((n,e)=>n+e.value,0),4);
 assert.equal(evaluateCharacter(c,rules).attributes.BODY.effective,Math.min(10,base(c).BODY+4));
});

test('Audio-Einbauorte entsprechen Mall, Audiorekorder bleibt Klinik',()=>{
 for(const id of ['amplified-hearing','voice-stress-analyzer','internal-agent','level-damper','radio-communicator'])assert.equal(d(id).install,'Mall',id);
 assert.equal(d('audio-recorder').install,'Klinik');
});

test('Borgware, Optionen, Mehrfachinstallationen und Entfernen rechnen HUM und EMP konsistent zurück',()=>{
 const c=completeCharacter(),start=base(c).EMP*10,initialMoney=evaluateFunds(c,rules).remaining;
 const eye=add(c,'bug-eye','eye-left');add(c,'chyron','eye-left',eye);
 add(c,'light-tattoo','fashion');add(c,'light-tattoo','fashion');
 const loss=d('bug-eye').humanity+d('chyron').humanity+2*d('light-tattoo').humanity;
 const maximum=start-d('bug-eye').maxHumanityLoss-d('chyron').maxHumanityLoss-2*d('light-tattoo').maxHumanityLoss;
 const result=cyber(c);assert.equal(result.loss,loss);assert.equal(result.maximum,maximum);
 assert.equal(result.current,Math.min(maximum,start-loss));assert.equal(result.empathy,Math.max(0,Math.floor(result.current/10)));
 assert.deepEqual(cyber(c),result);
 assert.ok(removeCyberware(c,rules,eye,base(c),0).ok);assert.equal(c.cyberware.items.length,2);assert.deepEqual(c.cyberware.removed,[]);
 for(const item of [...c.cyberware.items])assert.ok(removeCyberware(c,rules,item.id,base(c),0).ok);
 assert.equal(cyber(c).current,start);assert.equal(cyber(c).maximum,start);assert.equal(evaluateFunds(c,rules).remaining,initialMoney);
});

test('Zwei identische Pistolen haben unabhängige Aufsätze, Preise, Magazine und JSON-Daten',()=>{
 const c=twin();assert.ok(addWeaponAttachment(c,rules,'heavy-pistol','extended-mag',0).ok);
 assert.ok(addWeaponAttachment(c,rules,'heavy-pistol','silencer',1).ok);
 assert.equal(weaponConfiguration(c,weapon('heavy-pistol'),0).magazine,16);
 assert.equal(weaponConfiguration(c,weapon('heavy-pistol'),1).magazine,8);
 assert.deepEqual(attachmentList(c,'heavy-pistol',1).map(a=>a.id),['silencer']);
 assert.equal(evaluateFunds(c,rules).spent,400);assert.deepEqual(validateCharacter(JSON.parse(JSON.stringify(c)),rules),c);
 assert.deepEqual(magazineState(c,rules).map(m=>[m.key,m.capacity]),[['heavy-pistol#1',16],['heavy-pistol#2',8]]);
 assert.ok(addWeaponAttachment(c,rules,'heavy-pistol','extended-mag',1).ok);
 assert.equal(addWeaponAttachment(c,rules,'heavy-pistol','drum-mag',0).ok,false);
});

test('Entfernen einer bestimmten Waffe oder ihres Aufsatzes lässt das andere Exemplar unverändert',()=>{
 const c=twin();addWeaponAttachment(c,rules,'heavy-pistol','extended-mag',0);addWeaponAttachment(c,rules,'heavy-pistol','silencer',1);
 assert.ok(removeWeaponAttachment(c,rules,'heavy-pistol','extended-mag',0).ok);
 assert.equal(evaluateFunds(c,rules).spent,300);assert.deepEqual(attachmentList(c,'heavy-pistol',1).map(a=>a.id),['silencer']);
 removeEquipment(c,'heavy-pistol',0);assert.equal(evaluateFunds(c,rules).spent,200);
 assert.deepEqual(attachmentList(c,'heavy-pistol',0).map(a=>a.id),['silencer']);assert.deepEqual(validateCharacter(c,rules),c);
 removeEquipment(c,'heavy-pistol',0);assert.equal(evaluateFunds(c,rules).spent,0);assert.deepEqual(c.equipment.attachments,[]);
});

test('Legacy-Konfiguration wird verlustfrei auf vorhandene Exemplare verteilt; neue Käufe bleiben nackt',()=>{
 const c=twin();c.equipment.attachments=[{weaponId:'heavy-pistol',attachmentId:'extended-mag'}];
 const old=evaluateFunds(c,rules).spent;assert.equal(old,400);
 const migrated=validateCharacter(c,rules);assert.equal(migrated.equipment.attachments.length,2);assert.equal(evaluateFunds(migrated,rules).spent,old);
 assert.deepEqual(validateCharacter(migrated,rules),migrated);
 buy(c,'heavy-pistol');assert.equal(evaluateFunds(c,rules).spent,old+weapon('heavy-pistol').cost);
 assert.equal(weaponConfiguration(c,weapon('heavy-pistol'),2).magazine,8);
 assert.equal(validateCharacter(c,rules).equipment.attachments.length,2);
});

test('Unbekannte, fremde und außerhalb des Inventars liegende Aufsatzzuordnungen werden abgewiesen',()=>{
 const c=twin();
 for(const entry of [{weaponId:'heavy-pistol',attachmentId:'scope',weaponIndex:2},{weaponId:'heavy-pistol',attachmentId:'scope',weaponIndex:-1},{weaponId:'heavy-pistol',attachmentId:'scope',weaponIndex:0.5},{weaponId:'smg',attachmentId:'scope'},{weaponId:'made-up',attachmentId:'scope'},null])assert.throws(()=>validateAttachments([entry],c.equipment.items,rules));
});

test('Anschlagschaft belastet nur einen Zweihandplatz, weitere Käufe erhalten keine kopierten Aufsätze',()=>{
 const c=twin();addWeaponAttachment(c,rules,'heavy-pistol','pistol-stock',0);
 assert.deepEqual(evaluateLoadout(c,rules).counts,{grenades:0,oneHanded:1,twoHanded:1});
 buy(c,'light-melee');assert.deepEqual(evaluateLoadout(c,rules).errors,[]);
 assert.equal(buyEquipment(c,rules,'tomahawk').ok,false);
});

test('Kombikauf und Shop zeigen unmodifizierte Neuware; Inventar bietet getrennte Bedienelemente',()=>{
 const c=completeCharacter();buy(c,'heavy-pistol');addWeaponAttachment(c,rules,'heavy-pistol','extended-mag');
 const old=evaluateFunds(c,rules).spent,bundle=weaponAmmoBundle(rules,'heavy-pistol',c);
 assert.equal(bundle.units,20);assert.equal(bundle.cost,120);assert.ok(buyWeaponWithAmmo(c,rules,'heavy-pistol').ok);
 assert.equal(evaluateFunds(c,rules).spent-old,120);
 const html=renderEquipment(c,rules,evaluateCharacter(c,rules),'weapons');
 assert.match(html,/Exemplar 1/);assert.match(html,/Exemplar 2/);assert.match(html,/data-weapon-index="0"/);assert.match(html,/data-weapon-index="1"/);
 assert.ok(!html.includes('Konfiguration je Waffentyp'));
});

test('Ungültige oder beschädigte Basis-Cyberware aktiviert keine Smartgun-Boni',()=>{
 const c=completeCharacter();buy(c,'heavy-pistol');addWeaponAttachment(c,rules,'heavy-pistol','smartgun');
 const link=add(c,'neural-link','fashion');add(c,'interface-plugs','neural',link);
 assert.equal(ownedWeaponOptions(c,rules,evaluateCharacter(c,rules))[0].item.smartBonus,0);
 c.cyberware.items[0].location='neural';assert.equal(ownedWeaponOptions(c,rules,evaluateCharacter(c,rules))[0].item.smartBonus,1);
 c.campaign.cyberDamaged=[link];assert.equal(ownedWeaponOptions(c,rules,evaluateCharacter(c,rules))[0].item.smartBonus,0);
});

test('PDF und Cheatsheet behalten getrennte Waffen, Aufsätze, Würfel und Magazinwerte',async()=>{
 const c=twin();addWeaponAttachment(c,rules,'heavy-pistol','extended-mag',0);addWeaponAttachment(c,rules,'heavy-pistol','smart-grip',1);
 const data=characterSheetData(c,rules),fields=characterSheetFields(data);
 assert.equal(data.weapons.length,2);assert.deepEqual(data.weapons.map(e=>e.definition.magazine),[16,8]);
 assert.deepEqual(data.weaponAttachments.map(e=>e.attachments.map(a=>a.id)),[['extended-mag'],['smart-grip']]);
 assert.equal(data.attackOptions[1].item.combatBonus,1);assert.equal(data.attackOptions[0].item.combatBonus,0);
 const bytes=await generateCharacterSheet(c,rules,{fontBytes,templateBytes});
 const pdf=await PDFDocument.load(bytes.bytes);assert.equal(pdf.getPageCount(),5);
 const form=pdf.getForm();for(const f of fields)assert.equal(form.getTextField(f.name).getText()??'',f.value);
});

test('Offizielle Verwundungsgrenze bleibt aufgerundet: 25 TP → 13, 30 → 15, 35 → 18',()=>{
 for(const [body,will,hp,wound] of [[3,3,25,13],[4,4,30,15],[5,5,35,18]]){
  const a=Object.fromEntries(Object.entries({BODY:body,WILL:will,EMP:6,REF:6,LUCK:6}).map(([id,effective])=>[id,{effective}]));
  const result=deriveValues(a);assert.equal(result.find(e=>e.id==='hp').value,hp);assert.equal(result.find(e=>e.id==='wound').value,wound);
 }
});


test('Borgware-Basis wird im PDF am richtigen Auge markiert und separat als Borgware aufgeführt',()=>{
 const c=completeCharacter(),eye=add(c,'bug-eye','eye-left');add(c,'chyron','eye-left',eye);
 const fields=characterSheetFields(characterSheetData(c,rules));
 assert.equal(fields.find(f=>f.name==='cyberware.eye-left.foundation')?.value,'X');
 assert.equal(fields.find(f=>f.name==='cyberware.borg.0.name')?.value,d('bug-eye').name);
 assert.equal(fields.find(f=>f.name==='cyberware.eye-left.0.name')?.value,d('chyron').name);
});

test('Legacy-Kaufprüfung berechnet beim dritten Exemplar weder fremde Aufsatzkosten noch einen zweiten Zweihandplatz',()=>{
 const c=completeCharacter();buy(c,'heavy-pistol');
 c.equipment.attachments=[{weaponId:'heavy-pistol',attachmentId:'pistol-stock'}];
 const limited={...rules,equipmentRules:{...rules.equipmentRules,startingCash:evaluateFunds(c,rules).spent+weapon('heavy-pistol').cost}};
 const result=buyEquipment(c,limited,'heavy-pistol');assert.ok(result.ok,result.error);
 assert.equal(evaluateFunds(c,limited).remaining,0);
 assert.deepEqual(evaluateLoadout(c,rules).counts,{grenades:0,oneHanded:1,twoHanded:1});
});

test('Migration größerer Legacy-Inventare bleibt auch nach erneutem Speichern verlustfrei',()=>{
 const c=completeCharacter();c.equipment.items=[{catalogId:'heavy-pistol',quantity:99},{catalogId:'medium-pistol',quantity:99}];
 c.equipment.attachments=['heavy-pistol','medium-pistol'].flatMap(weaponId=>['scope','silencer','extended-mag'].map(attachmentId=>({weaponId,attachmentId})));
 const safe=validateCharacter(c,rules);assert.equal(safe.equipment.attachments.length,594);
 assert.equal(evaluateFunds(safe,rules).spent,evaluateFunds(c,rules).spent);assert.deepEqual(validateCharacter(safe,rules),safe);
});
