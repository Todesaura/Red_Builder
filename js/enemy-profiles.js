import {MACHINE_PROFILES,machineProfileData} from './enemy-machines.js?v=enemies5';
import {deriveValues} from './derived.js';
import {evaluateArmor} from './armor.js';
import {weaponOptions,weaponProfile} from './weapon-options.js';

// Original encounter profiles, not reproductions of official NPC stat blocks.
export const ENEMY_PROFILES = {
  boostganger:{
    difficulty:'Einfach',description:'Unberechenbarer Straßenkämpfer mit Pistole.',
    stats:{INT:4,REF:6,DEX:5,TECH:3,COOL:4,WILL:4,LUCK:0,MOVE:5,BODY:4,EMP:4},
    ranks:{'melee-weapon':3,handgun:4,brawling:4,evasion:3,athletics:3,perception:3,concentration:3,stealth:2,'first-aid':2},
    weapon:'heavy-pistol',armor:'leathers',spareMagazines:2,
    backup:{weapon:'light-melee',name:'Kampfmesser',spareMagazines:0},
    equipment:["Gangfarben"],
    weakness:"Billige Ausrüstung; flieht bei schwerer Verwundung.",
    tactics:'Sucht kurze Distanz und einfache Deckung. Zieht sich zurück, sobald er schwer verwundet ist.'
  },
  'street-ganger':{
    difficulty:'Standard',description:'Gangmitglied mit MP und Feuerunterstützung.',
    stats:{INT:4,REF:6,DEX:6,TECH:3,COOL:5,WILL:5,LUCK:0,MOVE:5,BODY:5,EMP:4},
    ranks:{'melee-weapon':4,handgun:6,autofire:5,brawling:4,evasion:4,athletics:4,perception:4,concentration:4,stealth:3,'first-aid':2},
    weapon:'smg',armor:'kevlar',spareMagazines:2,
    backup:{weapon:'light-melee',name:'Kampfmesser',spareMagazines:0},
    equipment:["Funkgerät"],
    weakness:"Einzelschüsse der MP sind gegen Panzerjacken schwach; braucht kurze Distanz und Deckung.",
    tactics:'Bleibt bei der Gang. Nutzt Unterdrückungsfeuer, um Gegner aus offenen Bereichen zu vertreiben.'
  },
  'gang-veteran':{
    difficulty:'Gefährlich',description:'Erfahrener Gangkämpfer mit Sturmgewehr.',
    stats:{INT:5,REF:7,DEX:6,TECH:4,COOL:6,WILL:6,LUCK:0,MOVE:5,BODY:7,EMP:4},
    ranks:{handgun:4,'shoulder-arms':6,autofire:4,brawling:5,evasion:5,athletics:4,perception:5,concentration:5,stealth:4,'first-aid':3},
    weapon:'assault-rifle',armor:'light-jack',spareMagazines:2,
    backup:{weapon:'heavy-pistol',name:'Schwere Pistole',spareMagazines:1}, ammo:'ammo-rifle-ap',reserveAmmoType:'ammo-rifle',
    equipment:["Funkgerät", "Erste-Hilfe-Set"],
    weakness:"Panzerbrechend ist nur das erste Gewehrmagazin; bleibt auf Deckung angewiesen.",
    tactics:'Kämpft aus Deckung auf mittlere Distanz. Dauerfeuer gegen erreichbare Ziele; hält Fluchtwege offen.'
  },
  sniper:{
    difficulty:'Gefährlich auf Distanz',description:'Verdeckter Schütze mit Scharfschützengewehr.',
    stats:{INT:6,REF:7,DEX:5,TECH:5,COOL:6,WILL:6,LUCK:0,MOVE:5,BODY:5,EMP:4},
    ranks:{handgun:4,'shoulder-arms':7,brawling:2,evasion:4,athletics:3,perception:6,concentration:5,stealth:6,'first-aid':3},
    weapon:'sniper-rifle',armor:'light-jack',spareMagazines:3,
    backup:{weapon:'medium-pistol',name:'Mittlere Pistole',spareMagazines:1},
    equipment:["Fernglas", "Funkgerät"],
    weakness:"Gewehr auf kurze Distanz unzuverlässig; dann Pistole oder Rückzug.",
    tactics:'Beginnt versteckt auf große Distanz. Wechselt nach einem Schuss die Position; meidet Nahkampf.'
  },
  scavenger:{
    difficulty:'Sehr einfach',description:'Verzweifelter Plünderer mit billiger Pistole.',
    stats:{INT:3,REF:4,DEX:4,TECH:3,COOL:3,WILL:3,LUCK:0,MOVE:4,BODY:3,EMP:4},
    ranks:{handgun:3,brawling:2,evasion:2,athletics:2,perception:2,concentration:2,stealth:3,'first-aid':1},
    weapon:'medium-pistol',armor:'leathers',spareMagazines:1,
    noBackup:'Keine Ersatzwaffe; bei Waffenverlust fliehen oder Handgemenge.',
    equipment:["Taschenlampe"],
    weakness:"Schlecht geschützt und kaum ausgebildet; kämpft nur in Überzahl.",
    tactics:'Greift nur bei klarer Überzahl an. Flieht nach dem ersten ernsthaften Treffer.'
  },
  'knife-mugger':{
    difficulty:'Einfach',description:'Messerstecher mit großem Kampfmesser aus engen Gassen.',
    stats:{INT:3,REF:5,DEX:5,TECH:2,COOL:4,WILL:3,LUCK:0,MOVE:6,BODY:4,EMP:3},
    ranks:{'melee-weapon':4,brawling:3,evasion:3,athletics:3,perception:3,concentration:2,stealth:4,'first-aid':1},
    weapon:'medium-melee-one-handed',name:'Großes Kampfmesser',armor:'leathers',spareMagazines:0,
    noBackup:'Keine Fernkampfwaffe; nur Messer und Handgemenge.',
    equipment:["Verbrauchte Straßenkleidung"],
    weakness:"Muss bis auf 2 m heran; außerhalb des Hinterhalts leicht abzuwehren.",
    tactics:'Nutzt Hinterhalte und kurze Wege zum Ziel. Zieht sich zurück, wenn die Überraschung misslingt.'
  },
  'scrapyard-bruiser':{
    difficulty:'Einfach, im Nahkampf robust',description:'Schrottplatz-Schläger mit zweihändigem Brecheisen.',
    stats:{INT:3,REF:4,DEX:5,TECH:4,COOL:4,WILL:4,LUCK:0,MOVE:4,BODY:6,EMP:3},
    ranks:{'melee-weapon':5,brawling:4,evasion:2,athletics:4,perception:2,concentration:3,stealth:1,'first-aid':2},
    weapon:'medium-melee',armor:'kevlar',spareMagazines:0,
    noBackup:'Keine Fernkampfwaffe; Brecheisen und Fäuste.',
    equipment:["Arbeitshandschuhe", "Werkzeuggürtel"],
    weakness:"Langsam; kann offene Schussfelder nicht sicher überqueren.",
    tactics:'Blockiert Engstellen. Langsam und ungeschickt auf Distanz; versucht einzelne Ziele festzunageln.'
  },
  'security-guard':{
    difficulty:'Standard',description:'Wachposten mit Pistole und Funkverbindung.',
    stats:{INT:5,REF:6,DEX:5,TECH:4,COOL:5,WILL:5,LUCK:0,MOVE:5,BODY:5,EMP:4},
    ranks:{'melee-weapon':3,handgun:5,brawling:3,evasion:4,athletics:3,perception:5,concentration:4,stealth:2,'first-aid':3},
    weapon:'heavy-pistol',armor:'kevlar',spareMagazines:2,
    backup:{weapon:'medium-melee-one-handed',name:'Schlagstock',spareMagazines:0},
    equipment:["Funkgerät", "Handschellen"],
    weakness:"Durchschnittlicher Kämpfer; wartet lieber auf Verstärkung.",
    tactics:'Sichert Zugänge aus Deckung. Meldet Eindringlinge und hält sie hin, statt allein nachzusetzen.'
  },
  'gang-breacher':{
    difficulty:'Standard, auf kurze Distanz gefährlich',description:'Gang-Stürmer mit Schrotflinte und Flintenlaufgeschossen.',
    stats:{INT:4,REF:6,DEX:5,TECH:3,COOL:5,WILL:5,LUCK:0,MOVE:6,BODY:6,EMP:3},
    ranks:{handgun:3,'shoulder-arms':6,brawling:4,evasion:4,athletics:4,perception:3,concentration:4,stealth:2,'first-aid':2},
    weapon:'shotgun',armor:'kevlar',spareMagazines:2,
    backup:{weapon:'heavy-pistol',name:'Schwere Pistole',spareMagazines:1}, ammo:'ammo-slug-incendiary',reserveAmmoType:'ammo-slug',
    equipment:["Gangfunk"],
    weakness:"Nur vier Brandgeschosse geladen; Standardreserve. Nachladen braucht Deckung.",
    tactics:'Stürmt zusammen mit Verbündeten in Räume. Nutzt kurze Distanzen und zieht sich zum Nachladen zurück.'
  },
  'gang-enforcer':{
    difficulty:'Gefährlich, schwer gepanzert',description:'Gang-Vollstrecker mit Schwert und schwerer Panzerjacke.',
    stats:{INT:4,REF:7,DEX:7,TECH:3,COOL:6,WILL:7,LUCK:0,MOVE:6,BODY:8,EMP:3},
    ranks:{handgun:4,'melee-weapon':7,brawling:6,evasion:5,athletics:5,perception:4,concentration:5,stealth:2,'first-aid':2},
    weapon:'heavy-melee-one-handed',armor:'heavy-jack',spareMagazines:0,
    backup:{weapon:'heavy-pistol',name:'Schwere Pistole',spareMagazines:1},
    equipment:["Gangfunk"],
    weakness:"Schwere Panzerung senkt REF auf 5; kann Beschuss nicht ausweichen.",
    tactics:'Bedrängt einzelne Ziele im Nahkampf. Seine schwere Rüstung bremst Reflexe, Ausweichen und Bewegung.'
  },
  'corporate-trooper':{
    difficulty:'Gefährlich',description:'Konzernsoldat mit Sturmgewehr und disziplinierter Feuerführung.',
    stats:{INT:6,REF:7,DEX:7,TECH:5,COOL:6,WILL:6,LUCK:0,MOVE:6,BODY:7,EMP:4},
    ranks:{handgun:5,'shoulder-arms':7,autofire:5,brawling:4,evasion:5,athletics:5,perception:5,concentration:5,stealth:4,'first-aid':3},
    weapon:'assault-rifle',armor:'light-jack',spareMagazines:3,
    backup:{weapon:'heavy-pistol',name:'Schwere Pistole',spareMagazines:1}, ammo:'ammo-rifle-ap',reserveAmmoType:'ammo-rifle',
    equipment:["Funkgerät", "Erste-Hilfe-Set"],
    weakness:"Nur erstes Gewehrmagazin panzerbrechend; sucht Feuerüberlegenheit im Team.",
    tactics:'Deckt Verbündete und wechselt zwischen Einzelschuss und Unterdrückungsfeuer. Bleibt in Deckung.'
  },
  'elite-sniper':{
    difficulty:'Elite auf Distanz',description:'Elite-Scharfschütze mit schnellen Reflexen und präzisem Gewehr.',
    stats:{INT:7,REF:8,DEX:7,TECH:5,COOL:7,WILL:7,LUCK:0,MOVE:6,BODY:6,EMP:4},
    ranks:{handgun:6,'shoulder-arms':8,brawling:3,evasion:7,athletics:4,perception:7,concentration:6,stealth:7,'first-aid':3},
    weapon:'sniper-rifle',armor:'light-jack',spareMagazines:4,
    backup:{weapon:'very-heavy-pistol',name:'Sehr schwere Pistole',spareMagazines:1}, ammo:'ammo-rifle-ap',reserveAmmoType:'ammo-rifle',
    equipment:["Fernglas", "Funkgerät"],
    weakness:"Nur vier panzerbrechende Gewehrschüsse; keine Dauerfeuerfähigkeit.",
    tactics:'Wählt erhöhte Feuerstellungen und gezielte Schüsse. Verlegt nach Entdeckung die Stellung.'
  },
  'assault-specialist':{
    difficulty:'Elite',description:'Sturmtruppen-Spezialist mit schwerer MP und hoher Beweglichkeit.',
    stats:{INT:6,REF:8,DEX:8,TECH:5,COOL:7,WILL:7,LUCK:0,MOVE:7,BODY:8,EMP:4},
    ranks:{'melee-weapon':5,handgun:7,autofire:6,brawling:5,evasion:7,athletics:6,perception:5,concentration:6,stealth:4,'first-aid':3},
    weapon:'heavy-smg',armor:'light-jack',spareMagazines:3,
    backup:{weapon:'light-melee',name:'Kampfmesser',spareMagazines:0}, ammo:'ammo-heavy-pistol-ap',reserveAmmoType:'ammo-heavy-pistol',
    equipment:["Funkgerät"],
    weakness:"MP-Einzelschüsse haben nur 3W6; wirksam vor allem durch Dauerfeuer auf kurze Distanz.",
    tactics:'Flankiert gedeckt und kämpft auf kurze bis mittlere Distanz. Dauerfeuer gegen offene Ziele.'
  },
  'mercenary-commander':{
    difficulty:'Boss',description:'Söldner-Kommandant mit Sturmgewehr und überragenden Kampfwerten.',
    stats:{INT:7,REF:8,DEX:8,TECH:6,COOL:8,WILL:8,LUCK:0,MOVE:7,BODY:8,EMP:4},
    ranks:{handgun:7,'shoulder-arms':8,autofire:7,brawling:7,evasion:8,athletics:6,perception:7,concentration:7,stealth:5,'first-aid':4},
    weapon:'assault-rifle',armor:'light-jack',spareMagazines:4,
    backup:{weapon:'very-heavy-pistol',name:'Sehr schwere Pistole',spareMagazines:1}, ammo:'ammo-rifle-ap',reserveAmmoType:'ammo-rifle',
    equipment:["Funkgerät", "Erste-Hilfe-Set"],
    weakness:"Gefährlich im Team, aber ohne zusätzliche Aktionen oder freie Befehlsboni.",
    tactics:'Koordiniert Flanken und konzentriertes Feuer. Nutzt Deckung und Verbündete statt allein vorzustürmen.'
  },
  'cyberpsycho-berserker':{
    difficulty:'Cyberpsycho · Boss',description:'Berserker mit Mantisklingen und massiv verstärktem Körper.',
    stats:{INT:4,REF:8,DEX:8,TECH:4,COOL:5,WILL:8,LUCK:0,MOVE:7,BODY:12,EMP:0},
    ranks:{'melee-weapon':9,brawling:8,evasion:8,athletics:7,perception:5,concentration:7,stealth:3,'first-aid':2},
    cyberWeapon:'mantis-blade',armor:'light-jack',spareMagazines:0,
    noBackup:'Keine Fernkampfwaffe; Mantisklingen und verstärkte Fäuste.',
    equipment:["Linearer Rahmen (BODY bereits enthalten)", "Zwei Cyberarme mit Mantisklingen"],
    weakness:"Muss an sein Ziel heran; keine Schusswaffe. BODY 12 enthält bereits den linearen Rahmen.",
    tactics:'Schließt sofort zum Nahkampf auf. Mantisklingen ausgefahren: Hände halten keine andere Waffe. Qualitätsbonus eingerechnet.'
  },
  'cyberpsycho-gunner':{
    difficulty:'Cyberpsycho · Schwerer Boss',description:'Schwer gepanzerter Cyberpsycho mit schwerer MP.',
    stats:{INT:4,REF:8,DEX:8,TECH:5,COOL:5,WILL:8,LUCK:0,MOVE:6,BODY:14,EMP:0},
    ranks:{'melee-weapon':7,handgun:9,autofire:8,brawling:7,evasion:7,athletics:6,perception:5,concentration:8,stealth:1,'first-aid':2},
    weapon:'heavy-smg',armor:'heavy-jack',spareMagazines:5,
    backup:{weapon:'heavy-melee-one-handed',name:'Schweres Bleirohr',spareMagazines:0}, ammo:'ammo-heavy-pistol-incendiary',reserveAmmoType:'ammo-heavy-pistol',
    equipment:["Linearer Rahmen (BODY 14 bereits enthalten)"],
    weakness:"Rüstungsabzug: REF 6, keine Schussabwehr. Nur erstes MP-Magazin Brandmunition.",
    tactics:'Hält Engstellen mit Dauerfeuer. Seine schwere Panzerjacke bremst ihn; der verstärkte Körper liefert viele Trefferpunkte.'
  },
  'cyberpsycho-stalker':{
    difficulty:'Cyberpsycho · Schneller Boss',description:'Schneller Jäger mit verborgenem Monodraht und Cybergliedmaßen.',
    stats:{INT:6,REF:8,DEX:8,TECH:5,COOL:6,WILL:8,LUCK:0,MOVE:8,BODY:8,EMP:0},
    ranks:{'melee-weapon':9,brawling:6,evasion:9,athletics:8,perception:7,concentration:7,stealth:8,'first-aid':2},
    cyberWeapon:'monowire',armor:'light-jack',spareMagazines:0,
    noBackup:'Keine Fernkampfwaffe; integrierter Monodraht und Fäuste.',
    equipment:["Monodraht im Cyberarm", "Cybergliedmaßen (Profilwerte bereits enthalten)"],
    weakness:"Monodraht reicht 6 m; offene Flächen und größere Distanzen bleiben gefährlich.",
    tactics:'Greift aus dem Verborgenen an. Monodraht: 6 m; bei kritischer Verletzung zweimal würfeln, ein Ergebnis wählen, Zusatzschaden nur einmal.'
  },
  'police-officer':{
    difficulty:'Polizei · Standard',description:'Polizeistreifenbeamter mit Dienstpistole und Schutzweste.',
    stats:{INT:5,REF:6,DEX:6,TECH:4,COOL:5,WILL:6,LUCK:0,MOVE:5,BODY:6,EMP:5},
    ranks:{'melee-weapon':4,handgun:6,brawling:4,evasion:4,athletics:4,perception:5,concentration:5,stealth:2,'first-aid':4},
    weapon:'heavy-pistol',armor:'light-jack',spareMagazines:3,
    backup:{weapon:'medium-melee-one-handed',name:'Einsatzstock',spareMagazines:0}, ammo:'ammo-heavy-pistol-rubber',reserveAmmoType:'ammo-heavy-pistol',
    equipment:["Funkgerät", "Handschellen"],
    weakness:"Startet nicht tödlich. Wechsel auf scharfe Reservemunition kostet eine Nachladeaktion.",
    tactics:'Fordert zum Aufgeben auf und nutzt Deckung. Ruft Verstärkung per Funk; keine automatisch eintreffende Rollenfähigkeit.'
  },
  'maxtac-operator':{
    difficulty:'MaxTac · Extrem gefährlich',description:'Cyberpsycho-Abwehrspezialist mit Sturmgewehr und Kampfimplantaten.',
    stats:{INT:7,REF:8,DEX:8,TECH:6,COOL:8,WILL:8,LUCK:0,MOVE:7,BODY:12,EMP:3},
    ranks:{handgun:8,'shoulder-arms':10,autofire:9,brawling:8,evasion:10,athletics:7,perception:8,concentration:8,stealth:6,'first-aid':5},
    weapon:'assault-rifle',armor:'light-jack',spareMagazines:5,
    backup:{weapon:'very-heavy-pistol',name:'Sehr schwere Pistole',spareMagazines:2}, ammo:'ammo-rifle-ap',reserveAmmoType:'ammo-rifle',
    equipment:["Funkgerät", "Linearer Rahmen (BODY 12 bereits enthalten)", "Kampfimplantate (Profilwerte bereits enthalten)"],
    weakness:"Extremes Bossprofil; Teamunterstützung macht es noch gefährlicher. Keine Zusatzaktionen.",
    tactics:'Arbeitet im Team mit konzentriertem Feuer und Flanken. Implantatverbesserungen sind bereits in den Profilwerten berücksichtigt.'
  },
  vip:{
    difficulty:'Zivilperson · Schutzziel',description:'Einflussreiche Zielperson mit diskretem Schutz und Notfallpistole.',
    stats:{INT:7,REF:4,DEX:4,TECH:4,COOL:8,WILL:6,LUCK:0,MOVE:4,BODY:4,EMP:6},
    ranks:{handgun:2,brawling:1,evasion:2,athletics:2,perception:4,concentration:4,stealth:2,'first-aid':1,persuasion:6,'human-perception':5},
    weapon:'medium-pistol',armor:'kevlar',headArmor:null,spareMagazines:1,
    noBackup:'Keine weitere Waffe. Die Pistole ist eine Notlösung.',
    equipment:['Agent','Diskrete Kevlar-Unterziehweste'],
    weakness:'Ungeschützter Kopf und geringe Kampfwerte; verlässt sich auf die Leibwache.',
    tactics:'Sucht Deckung und lässt sich evakuieren. Kämpft nur, wenn der Fluchtweg abgeschnitten ist.'
  },
  bodyguard:{
    difficulty:'Leibwache · Gefährlich',description:'Professionelle Leibwache mit Pistole und Schlagstock.',
    stats:{INT:6,REF:8,DEX:7,TECH:4,COOL:7,WILL:7,LUCK:0,MOVE:6,BODY:7,EMP:5},
    ranks:{handgun:7,'melee-weapon':5,brawling:6,evasion:6,athletics:5,perception:6,concentration:6,stealth:3,'first-aid':4},
    weapon:'very-heavy-pistol',armor:'light-jack',headArmor:null,spareMagazines:2,
    backup:{weapon:'medium-melee-one-handed',name:'Schlagstock',spareMagazines:0},
    equipment:['Funkgerät','Erste-Hilfe-Set'],
    weakness:'Muss zwischen Verfolgen und Schutz der Zielperson wählen; kein automatisches Abfangen von Treffern.',
    tactics:'Sichert den Fluchtweg der VIP, nutzt Deckung und hält Gegner mit vorbereiteten Angriffen auf Abstand.'
  },
  doorman:{
    difficulty:'Türsteher · Robuster Nahkämpfer',description:'Club-Türsteher mit Schlagstock, Funk und diskreter Schutzweste.',
    stats:{INT:4,REF:5,DEX:6,TECH:3,COOL:6,WILL:6,LUCK:0,MOVE:5,BODY:8,EMP:4},
    ranks:{'melee-weapon':5,brawling:6,evasion:4,athletics:5,perception:5,concentration:4,stealth:1,'first-aid':2,persuasion:3},
    weapon:'medium-melee-one-handed',name:'Einsatzstock',armor:'kevlar',headArmor:null,spareMagazines:0,
    noBackup:'Keine Schusswaffe; bei Waffenverlust greift er zu Handgemenge.',
    equipment:['Funkgerät','Handschellen','Kevlar-Unterziehweste'],
    weakness:'Ungeschützter Kopf, kein Fernkampf und keine Schussabwehr; stark vor allem im Haltegriff.',
    tactics:'Versucht zuerst zu deeskalieren. Packt Störenfriede und ruft weitere Türsteher statt blind nachzusetzen.'
  },
  ...MACHINE_PROFILES

};

export function enemyProfileData(id,rules) {
  const profile=ENEMY_PROFILES[id];
  if(!profile)throw new Error('Unbekanntes Gegnerprofil.');
  if(profile.machine)return machineProfileData(profile,rules);
  const ids=['head','body'].map(slot=>slot==='head'&&profile.headArmor===null?null:`armor-${profile.armor}-${slot}`);
  const armor=evaluateArmor({equipment:{items:ids.filter(Boolean).map(catalogId=>({catalogId,quantity:1})),armor:{head:ids[0],body:ids[1]}}},rules);
  if(armor.errors.length)throw new Error(armor.errors.join(' '));
  const attributes=Object.fromEntries(Object.entries(profile.stats).map(([key,base])=>[key,{base,effective:Math.max(0,base-(['REF','DEX','MOVE'].includes(key)?armor.penalty:0))}]));
  const skills=Object.entries(profile.ranks).map(([key,rank])=>{
    const definition=rules.skillRules.skills.find(skill=>skill.id===key);
    if(!definition)throw new Error('Fehlende Gegnerfertigkeit: '+key);
    return {id:key,name:definition.name,rank,base:attributes[definition.attribute].effective+rank};
  });
  const context={attributes,skills,roleAbilities:{bonuses:{}}};
  const loadWeapon=(choice,primary=false)=>{
    const cyber=choice.cyberWeapon?rules.cyberwareRules?.items.find(item=>item.id===choice.cyberWeapon):null;
    const raw=choice.cyberWeapon?(cyber?.cyberWeapon?{id:'enemy-'+choice.cyberWeapon,name:cyber.name,shortName:cyber.name,kind:'weapon',fireProfile:'melee',magazine:null,hands:1,...cyber.cyberWeapon}:null)
      :rules.equipmentRules.items.find(item=>item.id===choice.weapon);
    if(!raw)throw new Error('Fehlende Gegnerwaffe: '+(choice.weapon??choice.cyberWeapon));
    const weapon=choice.name?{...raw,name:choice.name,shortName:choice.name}:raw;
    if(!skills.some(skill=>skill.id===weapon.skill))throw new Error('Fehlende Waffenfertigkeit: '+weapon.skill);
    const modes=weaponOptions(weapon,context),melee=weaponProfile(weapon)==='melee';
    const attack=modes.find(mode=>mode.id==='aimed').base+8;
    const resolveAmmo=id=>{
      const item=rules.equipmentRules.items.find(item=>item.id===id&&item.kind==='ammo');
      if(!item||!weapon.ammoIds?.includes(id))throw new Error('Unpassende Gegnermunition: '+id);
      return item;
    };
    const loaded=melee?null:resolveAmmo(choice.ammo??weapon.ammoIds?.[0]);
    const reserve=melee?null:resolveAmmo(choice.reserveAmmoType??loaded.id);
    return {weapon,modes,attack,melee,primary,
      loadedAmmo:loaded?{item:loaded,rounds:weapon.magazine}:null,
      reserve:reserve?{item:reserve,rounds:weapon.magazine*choice.spareMagazines}:null,
      reserveAmmo:(weapon.magazine??0)*choice.spareMagazines};
  };
  const primary=loadWeapon(profile,true),backup=profile.backup?loadWeapon(profile.backup):null;
  const derived=Object.fromEntries(deriveValues(attributes,null).map(value=>[value.id,value.value]));
  const body=attributes.BODY.effective;
  return {...profile,attributes,skills,armor,derived,...primary,backup,weapons:[primary,...(backup?[backup]:[])],
    unarmedDamage:(body<=4?1:body<=6?2:body<=10?3:4)+'W6'};
}
