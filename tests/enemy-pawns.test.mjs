import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {PDFDocument,rgb} from '../vendor/pdf-lib/pdf-lib.esm.min.js';
import {ENEMY_TYPES, PAWNS_PER_PAGE, selectedEnemyPawns, generateEnemyPawns} from '../js/enemy-pawns.js';
import {ENEMY_PROFILES,enemyProfileData} from '../js/enemy-profiles.js';
import {rules} from './helpers/pdf-fixture.mjs';

test('Gegnerauswahl zählt und nummeriert Typen unabhängig und weist ungültige Mengen zurück', () => {
  assert.equal(ENEMY_TYPES.length, 27);
  assert.deepEqual(selectedEnemyPawns({boostganger:2,sniper:1}).map(p => [p.id,p.number]), [['boostganger',1],['boostganger',2],['sniper',1]]);
  for (const type of ENEMY_TYPES) {
    const variants=type.portraits.length;
    const pawns = selectedEnemyPawns({[type.id]:variants+1});
    assert.equal(new Set(pawns.slice(0,variants).map(pawn => pawn.portrait)).size,variants);
    assert.equal(pawns[variants].portrait, pawns[0].portrait);
  }
  for (const quantities of [{},{sniper:-1},{sniper:1.5},{sniper:'abc'},{sniper:51},{boostganger:50,'street-ganger':50,'gang-veteran':50,sniper:50,scavenger:50}]) {
    assert.throws(() => selectedEnemyPawns(quantities));
  }
});

test('Mehrseitiger Gegnerdruck lädt alle Porträts und erzeugt A4 mit korrekter Seitenzahl', async () => {
  const fontBytes = await readFile(new URL('../vendor/fonts/Ubuntu-R.ttf', import.meta.url));
  const portraitBytes = Object.fromEntries(await Promise.all(ENEMY_TYPES.flatMap(type => type.portraits).map(async portrait => [portrait, await readFile(new URL('../'+portrait, import.meta.url))])));
  const result = await generateEnemyPawns({boostganger:14,'street-ganger':1,'gang-veteran':1,sniper:1}, {fontBytes,portraitBytes,includeStats:false});
  const pdf = await PDFDocument.load(result.bytes);
  assert.equal(pdf.getPageCount(), 2);
  for (const page of pdf.getPages()) {
    assert.ok(Math.abs(page.getWidth()-210*72/25.4)<0.01);
    assert.ok(Math.abs(page.getHeight()-297*72/25.4)<0.01);
  }
});

test('Alle vier Gegnerprofile berechnen TP, Würfelwerte und Modi aus Attributen und Katalog',()=>{
  assert.deepEqual(Object.keys(ENEMY_PROFILES),ENEMY_TYPES.map(type=>type.id));
  const expected={boostganger:[30,15,10,4,8],'street-ganger':[35,18,12,7,30],'gang-veteran':[45,23,13,11,25],sniper:[40,20,14,11,4]};
  for(const id of Object.keys(expected)){
    const data=enemyProfileData(id,rules),[hp,wound,attack,sp,mag]=expected[id];
    assert.equal(data.derived.hp,hp);assert.equal(data.derived.wound,wound);
    assert.equal(data.attack,attack);assert.equal(data.modes.find(mode=>mode.id==='aimed').base,attack-8);
    assert.equal(data.armor.headSP,sp);assert.equal(data.armor.bodySP,sp);
    assert.equal(data.weapon.magazine,mag);assert.equal(data.reserveAmmo,mag*data.spareMagazines);
    assert.equal(data.modes.some(mode=>mode.id==='autofire'),['street-ganger','gang-veteran'].includes(id));
    assert.equal(data.modes.some(mode=>mode.id==='suppressive'),['street-ganger','gang-veteran'].includes(id));
  }
  assert.throws(()=>enemyProfileData('missing',rules));
});

test('Zehn zusätzliche Gegnertypen decken schwache, schwere, Nahkampf- und Elitegegner ab',()=>{
  assert.equal(Object.keys(ENEMY_PROFILES).length,27);
  const data=Object.keys(ENEMY_PROFILES).map(id=>enemyProfileData(id,rules));
  assert.equal(data.filter(profile=>profile.melee&&!profile.machine).length,6);
  assert.ok(new Set(data.map(profile=>profile.weapon.id)).size>=9);
  assert.equal(enemyProfileData('scavenger',rules).derived.hp,25);
  assert.equal(enemyProfileData('scavenger',rules).attack,7);
  const boss=enemyProfileData('mercenary-commander',rules);
  assert.equal(boss.derived.hp,50);assert.equal(boss.attack,16);
  assert.equal(boss.attributes.REF.effective,8);
  const enforcer=enemyProfileData('gang-enforcer',rules);
  assert.equal(enforcer.armor.penalty,2);assert.equal(enforcer.armor.bodySP,13);
  assert.equal(enforcer.attributes.REF.effective,5);assert.equal(enforcer.attack,12);
  for(const profile of data){
    assert.ok(Number.isFinite(profile.attack));assert.ok(Number.isFinite(profile.reserveAmmo));
    assert.ok(profile.tactics.length>20);
    assert.equal(profile.modes.find(mode=>mode.id==='aimed').base,profile.attack-8);
    if(profile.melee){assert.equal(profile.reserveAmmo,0);assert.equal(profile.weapon.magazine,null);}
  }
});

test('Alle 27 Figuren- und Systemtypen lassen sich gemeinsam mit passenden Bildern und lesbaren Wertekarten drucken',async()=>{
  const fontBytes=await readFile(new URL('../vendor/fonts/Ubuntu-R.ttf',import.meta.url));
  const portraitBytes=Object.fromEntries(await Promise.all([...new Set(ENEMY_TYPES.flatMap(type=>type.portraits))].map(async portrait=>[portrait,await readFile(new URL('../'+portrait,import.meta.url))])));
  const quantities=Object.fromEntries(ENEMY_TYPES.map(type=>[type.id,1]));
  const result=await generateEnemyPawns(quantities,{fontBytes,portraitBytes,equipmentRules:rules.equipmentRules,skillRules:rules.skillRules,cyberwareRules:rules.cyberwareRules});
  const pdf=await PDFDocument.load(result.bytes);
  assert.equal(pdf.getPageCount(),Math.ceil(ENEMY_TYPES.length/PAWNS_PER_PAGE)+Math.ceil(ENEMY_TYPES.length/2));
  assert.equal(result.statLayouts.length,27);
  assert.deepEqual(result.statLayouts.map(layout=>layout.id),ENEMY_TYPES.map(type=>type.id));
  for(const layout of result.statLayouts)assert.ok(layout.contentBottom>=layout.trackerTop,layout.id);
});

test('Jeder Typ besitzt ein eigenes neues Motiv; vorhandene Varianten bleiben erhalten',async()=>{
  const hashes=new Set();
  const pdf=await PDFDocument.create();
  for(const type of ENEMY_TYPES){
    assert.equal(type.portraits[0],`data/enemies/${type.id}-portrait.jpg`);
    const bytes=await readFile(new URL('../'+type.portraits[0],import.meta.url));
    const image=await pdf.embedJpg(bytes);
    assert.ok(image.width>=400);assert.ok(image.height>=600);
    hashes.add(createHash('sha256').update(bytes).digest('hex'));
    if(['boostganger','street-ganger','gang-veteran','sniper'].includes(type.id))assert.equal(type.portraits.length,7);
  }
  assert.equal(hashes.size,27);
});

test('Drei unterschiedliche Cyberpsychos, Polizeistreife und MaxTac haben funktionsfähige eigene Werte',()=>{
  assert.equal(ENEMY_TYPES.filter(type=>type.id.startsWith('cyberpsycho-')).length,3);
  const berserker=enemyProfileData('cyberpsycho-berserker',rules),gunner=enemyProfileData('cyberpsycho-gunner',rules),stalker=enemyProfileData('cyberpsycho-stalker',rules);
  assert.equal(berserker.attack,18);assert.equal(berserker.weapon.qualityBonus,1);assert.equal(berserker.derived.hp,60);
  assert.equal(berserker.weapon.damage,rules.cyberwareRules.items.find(item=>item.id==='mantis-blade').cyberWeapon.damage);
  assert.equal(gunner.melee,false);assert.equal(gunner.derived.hp,65);assert.equal(gunner.attributes.REF.effective,6);
  assert.equal(stalker.weapon.reach,6);assert.equal(stalker.attack,17);assert.equal(stalker.attributes.REF.effective,8);
  for(const data of [berserker,gunner,stalker])assert.equal(data.attributes.EMP.effective,0);
  assert.equal(enemyProfileData('police-officer',rules).attack,12);
  const maxtac=enemyProfileData('maxtac-operator',rules);assert.equal(maxtac.attack,18);assert.equal(maxtac.derived.hp,60);
});

test('Gegnerwerte verwenden geänderte Katalogwerte und berücksichtigen Rüstungsabzüge einmal',()=>{
  const changed=structuredClone(rules),before=structuredClone(ENEMY_PROFILES);
  const armor=changed.equipmentRules.items.find(item=>item.id==='armor-light-jack-body');armor.penalty=2;
  const weapon=changed.equipmentRules.items.find(item=>item.id==='assault-rifle');weapon.magazine=30;weapon.damage='6W6';
  const data=enemyProfileData('gang-veteran',changed);
  assert.equal(data.attack,11);assert.equal(data.derived.initiative,5);assert.equal(data.attributes.MOVE.effective,3);
  assert.equal(data.skills.find(skill=>skill.id==='evasion').base,9);assert.equal(data.derived.hp,45);
  assert.equal(data.reserveAmmo,60);assert.equal(data.weapon.damage,'6W6');
  assert.deepEqual(ENEMY_PROFILES,before);
});

test('Standarddruck druckt jeden Typ einmal mit Statuszeilen für alle Figuren; reiner Figurendruck bleibt möglich',async()=>{
  const fontBytes=await readFile(new URL('../vendor/fonts/Ubuntu-R.ttf',import.meta.url));
  const portraitBytes=Object.fromEntries(await Promise.all(ENEMY_TYPES.flatMap(type=>type.portraits).map(async portrait=>[portrait,await readFile(new URL('../'+portrait,import.meta.url))])));
  const quantities={boostganger:7,'street-ganger':1,'gang-veteran':1,sniper:1},before=structuredClone(quantities);
  const result=await generateEnemyPawns(quantities,{fontBytes,portraitBytes,equipmentRules:rules.equipmentRules,skillRules:rules.skillRules});
  const pdf=await PDFDocument.load(result.bytes),pawns=selectedEnemyPawns(quantities);
  assert.equal(pdf.getPageCount(),4);assert.equal(result.statLayouts.length,4);
  assert.deepEqual(result.statLayouts.flatMap(layout=>layout.trackers.map(row=>({id:layout.id,number:row.number,portrait:row.portrait}))),pawns.map(({id,number,portrait})=>({id,number,portrait})));
  for(const layout of result.statLayouts){
    assert.ok(layout.contentBottom>=layout.trackerTop,layout.id);
    assert.ok(layout.bottom>=24);assert.ok(layout.page>=1);
  }
  for(const page of pdf.getPages()){
    assert.ok(Math.abs(page.getWidth()-210*72/25.4)<.01);
    assert.ok(Math.abs(page.getHeight()-297*72/25.4)<.01);
  }
  assert.match(result.filename,/Werteblaetter/);assert.deepEqual(quantities,before);
});

async function groupedStatFixture(quantities){
 const {drawEnemyStatSheets}=await import('../js/pdf-enemy-stats.js');
 const {default:fontkit}=await import('../vendor/fontkit/fontkit.es.min.js');
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const font=await pdf.embedFont(await readFile(new URL('../vendor/fonts/Ubuntu-R.ttf',import.meta.url)));
 const image=await pdf.embedJpg(await readFile(new URL('../data/enemies/bodyguard-portrait.jpg',import.meta.url)));
 const pawns=selectedEnemyPawns(quantities),images=new Map(pawns.map(p=>[p.portrait,image])),texts=[],add=pdf.addPage.bind(pdf);
 pdf.addPage=(...args)=>{const page=add(...args),draw=page.drawText.bind(page);page.drawText=(value,options)=>{
  texts.push(String(value));assert.ok(options.x+options.font.widthOfTextAtSize(String(value),options.size)<page.getWidth()-20,String(value));
  assert.ok(options.y>=24,String(value));draw(value,options);
 };return page;};
 return {pdf,pawns,texts,layouts:drawEnemyStatSheets(pdf,pawns,images,rules,{font,rgb})};
}

test('Fünf Bodyguards bekommen ein gemeinsames Profil und fünf eigene TP-, SP-, Initiative- und Munitionszeilen',async()=>{
 const {pdf,layouts,texts}=await groupedStatFixture({bodyguard:5});
 assert.equal(pdf.getPageCount(),1);assert.equal(layouts.length,1);assert.equal(texts.filter(text=>text==='Bodyguard').length,1);
 assert.deepEqual(layouts[0].numbers,[1,2,3,4,5]);assert.deepEqual(layouts[0].trackers.map(row=>row.number),[1,2,3,4,5]);
 for(let number=1;number<=5;number++)assert.ok(texts.includes(`${number}: TP: ____ / 45    Kopf-SP: ____ / 0    Körper-SP: ____ / 11    Initiative: ____`));
 assert.equal(texts.filter(text=>text.startsWith('Hauptwaffe: Magazin ____')).length,5);
 assert.ok(layouts[0].trackers.every(row=>row.bottom>layouts[0].bottom+30));
});

test('Große Menschen- und Maschinengruppen behalten alle Nummern auf Fortsetzungsseiten ohne wiederholte Werteprofile',async()=>{
 const {pdf,layouts,texts,pawns}=await groupedStatFixture({'maxtac-operator':50,'mini-air-drone':50});
 assert.equal(layouts.length,2);assert.ok(pdf.getPageCount()>2);assert.equal(layouts.flatMap(l=>l.trackers).length,pawns.length);
 for(const layout of layouts){
  assert.deepEqual(layout.trackers.map(row=>row.number),Array.from({length:50},(_,i)=>i+1));
  assert.ok(layout.trackers.some(row=>row.page!==layout.page));assert.ok(layout.trackers.every(row=>row.bottom>=24));
  const name=ENEMY_TYPES.find(t=>t.id===layout.id).name;assert.equal(texts.filter(text=>text===name).length,1);
 }
 assert.equal(texts.filter(text=>/^\d+: TP:/.test(text)).length,50);
 assert.equal(texts.filter(text=>/^\d+: Struktur-TP:/.test(text)).length,50);
 assert.ok(texts.some(text=>text.includes('Gemeinsames Werteprofil auf Seite')));
});

test('Ersatzwaffen sind vollständig aus Katalog und tatsächlichen Fertigkeiten berechnet',()=>{
 for(const id of Object.keys(ENEMY_PROFILES)){
  const data=enemyProfileData(id,rules),profile=ENEMY_PROFILES[id];
  assert.ok(data.weakness.length>20,id);assert.ok(data.equipment.length,id);
  assert.equal(data.weapons.length,profile.backup?2:1,id);
  if(!profile.backup){assert.ok(data.noBackup.length>10,id);continue;}
  const backup=data.backup,definition=rules.equipmentRules.items.find(item=>item.id===profile.backup.weapon);
  assert.equal(backup.weapon.damage,definition.damage,id);assert.equal(backup.weapon.hands,definition.hands,id);
  const skill=data.skills.find(skill=>skill.id===definition.skill);assert.ok(skill,id);
  assert.equal(backup.attack,skill.base+(definition.qualityBonus??0),id);
  assert.equal(backup.modes.find(mode=>mode.id==='aimed').base,backup.attack-8,id);
  if(!backup.melee){assert.ok(definition.ammoIds.includes(backup.loadedAmmo.item.id));assert.equal(backup.reserveAmmo,definition.magazine*profile.backup.spareMagazines);}
 }
 assert.equal(enemyProfileData('sniper',rules).backup.attack,11);
 assert.equal(enemyProfileData('gang-enforcer',rules).backup.attack,9);
 assert.equal(enemyProfileData('cyberpsycho-gunner',rules).backup.attack,13);
});

test('Spezialmunition ist kompatibel, begrenzt und von Standardreserve getrennt',()=>{
 for(const id of Object.keys(ENEMY_PROFILES))for(const entry of enemyProfileData(id,rules).weapons){
  if(entry.melee){assert.equal(entry.loadedAmmo,null);assert.equal(entry.reserveAmmo,0);continue;}
  assert.ok(entry.weapon.ammoIds.includes(entry.loadedAmmo.item.id),id);assert.ok(entry.weapon.ammoIds.includes(entry.reserve.item.id),id);
  assert.equal(entry.loadedAmmo.rounds,entry.weapon.magazine,id);assert.ok(Number.isInteger(entry.reserve.rounds));
 }
 const veteran=enemyProfileData('gang-veteran',rules);
 assert.equal(veteran.loadedAmmo.item.ammoType,'ap');assert.equal(veteran.loadedAmmo.rounds,25);assert.equal(veteran.reserve.item.id,'ammo-rifle');assert.equal(veteran.reserve.rounds,50);
 assert.equal(enemyProfileData('gang-breacher',rules).loadedAmmo.item.ammoType,'incendiary');
 const police=enemyProfileData('police-officer',rules);assert.equal(police.loadedAmmo.item.ammoType,'rubber');assert.equal(police.reserve.item.id,'ammo-heavy-pistol');
 assert.ok(!police.modes.some(mode=>mode.id==='autofire'));assert.equal(police.backup.weapon.shortName,'Einsatzstock');
 assert.equal(enemyProfileData('street-ganger',rules).modes.find(mode=>mode.id==='autofire').base,11);
});

test('Neue Varianten existieren für alle ehemals einzelnen Bilder und wechseln auch im Druck',async()=>{
 const hashes=new Set();const pdf=await PDFDocument.create();
 for(const type of ENEMY_TYPES){
  assert.ok(type.portraits.length>=5,type.id);
  const allPictures=await Promise.all(type.portraits.map(path=>readFile(new URL('../'+path,import.meta.url))));
  assert.equal(new Set(allPictures.map(bytes=>createHash('sha256').update(bytes).digest('hex'))).size,type.portraits.length,type.id);
  const original=await readFile(new URL('../'+type.portraits[0],import.meta.url));
  const variant=await readFile(new URL('../'+type.portraits[1],import.meta.url));
  assert.notDeepEqual(variant,original,type.id);
  const image=await pdf.embedJpg(variant);assert.ok(image.width>=400&&image.height>=600,type.id);
  hashes.add(createHash('sha256').update(variant).digest('hex'));
  const pawns=selectedEnemyPawns({[type.id]:2});assert.equal(pawns[1].portrait,type.portraits[1]);
 }
 assert.equal(hashes.size,27);
});

test('VIP, Bodyguard und Türsteher haben nachvollziehbare Stärken, Bewaffnung und Kopfschutz',()=>{
 const vip=enemyProfileData('vip',rules),guard=enemyProfileData('bodyguard',rules),door=enemyProfileData('doorman',rules);
 assert.equal(vip.armor.headSP,0);assert.equal(vip.armor.bodySP,7);assert.equal(vip.attack,6);assert.equal(vip.backup,null);
 assert.equal(guard.armor.headSP,0);assert.equal(guard.attack,15);assert.equal(guard.backup.weapon.shortName,'Schlagstock');assert.equal(guard.armor.bodySP,11);
 assert.equal(door.armor.headSP,0);assert.equal(door.armor.bodySP,7);assert.equal(door.melee,true);assert.equal(door.backup,null);
 assert.equal(door.skills.find(s=>s.id==='brawling').base,12);
});

test('Fünf Systeme verwenden Struktur und Steuerungswert statt menschlicher Stat- und Verletzungswerte',()=>{
 const machines=ENEMY_TYPES.filter(t=>t.machine);assert.equal(machines.length,5);
 const expected={'ceiling-autogun':[25,0],'floor-autogun':[25,0],'ground-drone':[20,6],'mini-air-drone':[15,6],'air-swarm':[15,8]};
 for(const type of machines){
  const data=enemyProfileData(type.id,rules),[hp,move]=expected[type.id];
  assert.equal(data.machine,true);assert.equal(data.derived.hp,hp);assert.equal(data.move,move);assert.equal(data.sp,0);
  assert.equal(data.attack,14);assert.deepEqual(data.attributes,{});assert.equal(data.derived.death,undefined);assert.equal(data.derived.wound,undefined);
  assert.equal(data.unarmedDamage,undefined);assert.equal(data.reserveAmmo,0);assert.equal(data.backup,null);
 }
 assert.equal(enemyProfileData('mini-air-drone',rules).loadedAmmo.rounds,8);
 assert.equal(enemyProfileData('mini-air-drone',rules).loadedAmmo.item.ammoType,'ap');
 assert.equal(enemyProfileData('air-swarm',rules).weapon.damage,'4W6');
});

test('Fünf Motive je Typ lassen sich zusammen auswählen; Drucklimit 200 bleibt geschützt',()=>{
 assert.equal(selectedEnemyPawns(Object.fromEntries(ENEMY_TYPES.map(t=>[t.id,5]))).length,135);
 assert.throws(()=>selectedEnemyPawns(Object.fromEntries(ENEMY_TYPES.slice(0,5).map(t=>[t.id,50]))));
});

test('Maschinen-PDF zeichnet echte Karten ohne menschliche Verletzungsfelder oder Textüberläufe',async()=>{
 const {drawEnemyStatSheets}=await import('../js/pdf-enemy-stats.js');
 const {default:fontkit}=await import('../vendor/fontkit/fontkit.es.min.js');
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const font=await pdf.embedFont(await readFile(new URL('../vendor/fonts/Ubuntu-R.ttf',import.meta.url)));
 const image=await pdf.embedJpg(await readFile(new URL('../data/enemies/scavenger-portrait.jpg',import.meta.url)));
 const {rgb}=await import('../vendor/pdf-lib/pdf-lib.esm.min.js');
 const pawns=selectedEnemyPawns(Object.fromEntries(ENEMY_TYPES.filter(t=>t.machine).map(t=>[t.id,1])));
 const images=new Map(pawns.map(p=>[p.portrait,image])),texts=[],add=pdf.addPage.bind(pdf);
 pdf.addPage=(...args)=>{const page=add(...args),draw=page.drawText.bind(page);page.drawText=(value,options)=>{
  texts.push(String(value));assert.ok(options.x+options.font.widthOfTextAtSize(String(value),options.size)<page.getWidth()-20,String(value));
  draw(value,options);
 };return page;};
 const layouts=drawEnemyStatSheets(pdf,pawns,images,rules,{font,rgb});
 assert.equal(layouts.length,5);assert.equal(pdf.getPageCount(),3);
 for(const layout of layouts){assert.ok(layout.machine);assert.ok(layout.contentBottom>=layout.trackerTop);}
 assert.ok(texts.some(t=>t.includes('Struktur 25')));assert.ok(texts.some(t=>t.includes('Keine kritischen Verletzungen')));
 assert.ok(texts.some(t=>t.includes('Nanodraht-Schneidflächen')));
 assert.ok(!texts.some(t=>/undefined|NaN|Faust \/ Fuß|Schwer verwundet ab|Todesrettung 1W10/.test(t)));
});
