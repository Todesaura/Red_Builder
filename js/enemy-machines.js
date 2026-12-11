import {weaponOptions,weaponProfile} from './weapon-options.js';

// Core defense chassis and loadouts; mobile defenses use an explicitly chosen Imp controller.
export const MACHINE_PROFILES={
 'ceiling-autogun':{
  machine:true,difficulty:'Stationäres Geschütz · Gefährlich',description:'Von der Decke hängende Autogun mit Sturmgewehr.',
  structure:25,sp:0,move:0,combatNumber:14,controller:'emplaced',weapon:'assault-rifle',spareMagazines:0,
  equipment:['Deckenhalterung','Zielsensor','25 Standardpatronen'],
  weakness:'Stationär, ungepanzert und nur ein geladenes Magazin; braucht Wartungspersonal zum Nachladen.',
  tactics:'Überwacht einen festgelegten Bereich. Deckung und tote Winkel ermöglichen das Vorbeikommen.',
  source:'Grundregelwerk S. 214–215: Automated Turret; Sturmgewehr-Bestückung.'
 },
 'floor-autogun':{
  machine:true,difficulty:'Stationäres Geschütz · Standard',description:'Standgeschütz mit schwerer MP auf einer Bodenlafette.',
  structure:25,sp:0,move:0,combatNumber:14,controller:'emplaced',weapon:'heavy-smg',spareMagazines:0,
  equipment:['Bodenlafette','Zielsensor','40 Standardpatronen'],
  weakness:'Kann nicht verfolgen. Außerhalb seines Schussfelds ist die Lafette verwundbar.',
  tactics:'Sichert Engstellen und Zugänge mit kurzen Feuerstößen; keine unbegrenzte Munition.',
  source:'Grundregelwerk S. 214–215: Automated Turret; Heavy-SMG-Bestückung.'
 },
 'ground-drone':{
  machine:true,difficulty:'Bodendrohne · Gefährlich',description:'Bewaffnete Kettendrohne für Patrouillen und Gebäudesicherung.',
  structure:20,sp:0,move:6,combatNumber:14,controller:'imp',weapon:'heavy-smg',spareMagazines:0,
  equipment:['Kettenfahrwerk','Kamerasensor','40 Standardpatronen'],
  weakness:'Ungepanzert; Treppen und Hindernisse können die Bewegung erschweren. Kein automatisches Nachladen.',
  tactics:'Patrouilliert im geschützten Bereich und nutzt die Aktionen des steuernden Dämons.',
  source:'Grundregelwerk S. 213–215: Ground Drone, Heavy SMG; Imp-Kampfwert als Beispielsteuerung.'
 },
 'mini-air-drone':{
  machine:true,difficulty:'Flugdrohne · Standard',description:'Kompakte bewaffnete Flugdrohne mit panzerbrechender Pistolenmunition.',
  structure:15,sp:0,move:6,combatNumber:14,controller:'imp',weapon:'very-heavy-pistol',ammo:'ammo-very-heavy-pistol-ap',spareMagazines:0,
  equipment:['Rotorantrieb','Kamerasensor','8 panzerbrechende Patronen'],
  weakness:'Nur acht Schuss, keine Panzerung. Nachladen erfordert Personal; Flug ist kein Schutz vor Beschuss.',
  tactics:'Fliegt über niedrige Hindernisse und beobachtet Ziele im gesicherten Bereich.',
  source:'Grundregelwerk S. 213–215: Mini Air Drone mit Very Heavy Pistol; Imp-Beispielsteuerung.'
 },
 'air-swarm':{
  machine:true,difficulty:'Drohnenschwarm · Nahkampfgefahr',description:'Ein Schwarm winziger Flugdrohnen mit schneidenden Drahtflächen.',
  structure:15,sp:0,move:8,combatNumber:14,controller:'imp',weapon:'very-heavy-melee',weaponName:'Nanodraht-Schneidflächen',spareMagazines:0,
  equipment:['Schwarm als eine Einheit','Nanodraht-Schneidflächen'],
  weakness:'Muss auf Nahkampfdistanz heran. Der gesamte Schwarm hat nur einen gemeinsamen Strukturvorrat.',
  tactics:'Als eine Einheit mit sehr schwerer Nahkampfwaffe abhandeln; keine Einzelangriffe pro Minidrohne.',
  source:'Grundregelwerk S. 213–215: Air Swarm Drone Cloud; Imp-Beispielsteuerung.'
 }
};

export function machineProfileData(profile,rules){
 const definition=rules.equipmentRules.items.find(item=>item.id===profile.weapon);
 if(!definition)throw new Error('Fehlende Maschinenwaffe: '+profile.weapon);
 const weapon=profile.weaponName?{...definition,name:profile.weaponName,shortName:profile.weaponName}:definition;
 const melee=weaponProfile(weapon)==='melee';
 const skills=[...new Set([weapon.skill,'autofire'])].map(id=>({id,base:profile.combatNumber}));
 const modes=weaponOptions(weapon,{skills,roleAbilities:{bonuses:{}}});
 const ammo=melee?null:rules.equipmentRules.items.find(item=>item.id===(profile.ammo??weapon.ammoIds[0]));
 if(!melee&&(!ammo||!weapon.ammoIds.includes(ammo.id)))throw new Error('Unpassende Maschinenmunition.');
 const primary={weapon,modes,attack:profile.combatNumber,melee,primary:true,
  loadedAmmo:ammo?{item:ammo,rounds:weapon.magazine}:null,reserve:ammo?{item:ammo,rounds:0}:null,reserveAmmo:0};
 return {...profile,...primary,backup:null,weapons:[primary],skills,attributes:{},
  armor:{headSP:profile.sp,bodySP:profile.sp,penalty:0},derived:{hp:profile.structure},
  noBackup:'Keine Ersatzwaffe; keine humanoiden Handgemenge-Angriffe.'};
}
