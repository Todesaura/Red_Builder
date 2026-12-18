// Original mission profile: an intruder already holding the selected Control Nodes.
export const createHostileNetrunner=()=>({enabled:false,name:'Sperrfeuer',goal:'lockout',interface:4,ref:6,hp:40,weaponBase:12,startFloorId:'',location:'',notes:'',controls:[]});
export const netActions=rank=>rank===10?5:rank>=7?4:rank>=4?3:2;
export const hostileControl=(a,id)=>a.hostile?.enabled?a.hostile.controls.find(c=>c.floorId===id):undefined;
export const activeNetDemon=(a,f)=>f.type==='control'&&!!f.demon&&!hostileControl(a,f.id);
export const hostileNumberLimits={hp:[1,200],weaponBase:[0,30],control:[1,99]};
export const validHostileNumber=(key,value)=>{
 const [min,max]=hostileNumberLimits[key.startsWith('control:')?'control':key]??[1,0];
 return String(value).trim()!==''&&Number.isInteger(Number(value))&&Number(value)>=min&&Number(value)<=max;
};
export function hostileDraftError(state){
 if(!state.architecture.hostile?.enabled)return '';
 for(const [key,value] of Object.entries(state.hostileDrafts??{}))if(!validHostileNumber(key,value)){
  if(key.startsWith('control:')&&!state.architecture.hostile.controls.some(c=>c.floorId===key.slice(8)))continue;
  return key==='hp'?'Gib 1 bis 200 Trefferpunkte für den Netrunner an.':key==='weaponBase'?'Gib eine Waffenbasis von 0 bis 30 an.':'Gib für jeden besetzten Knoten einen Kontrollwurf von 1 bis 99 an.';
 }
 return '';
}
export function validateHostileNetrunner(input,floors){
 if(input===undefined)return createHostileNetrunner(); // Existing v1 plans remain readable.
 if(!input||typeof input!=='object'||typeof input.enabled!=='boolean'||input.goal!=='lockout')throw Error('Ungültiger feindlicher Netrunner.');
 const h=createHostileNetrunner();h.enabled=input.enabled;
 for(const [key,max] of [['name',80],['location',600],['notes',1200],['startFloorId',32]]){
  if(typeof input[key]!=='string'||input[key].length>max)throw Error('Ungültige Netrunner-Angabe: '+key);h[key]=input[key];
 }
 for(const [key,min,max] of [['interface',1,10],['ref',1,8],['hp',1,200],['weaponBase',0,30]]){
  if(!Number.isInteger(input[key])||input[key]<min||input[key]>max)throw Error('Ungültiger Netrunner-Wert: '+key);h[key]=input[key];
 }
 if(h.startFloorId&&!floors.some(f=>f.id===h.startFloorId))throw Error('Das Startstockwerk des Netrunners fehlt.');
 if(!Array.isArray(input.controls)||input.controls.length>18)throw Error('Ungültige übernommene Kontrollknoten.');
 const seen=new Set();
 h.controls=input.controls.map(c=>{
  if(!c||seen.has(c.floorId)||!floors.some(f=>f.id===c.floorId&&f.type==='control')||!Number.isInteger(c.roll)||c.roll<1||c.roll>99)throw Error('Ungültiger besetzter Kontrollknoten.');
  seen.add(c.floorId);return {floorId:c.floorId,roll:c.roll};
 });
 return h;
}
export function pruneHostileNetrunner(a,fallback=''){
 if(!a.hostile)return;
 a.hostile.controls=a.hostile.controls.filter(c=>a.floors.some(f=>f.id===c.floorId&&f.type==='control'));
 if(a.hostile.startFloorId&&!a.floors.some(f=>f.id===a.hostile.startFloorId))a.hostile.startFloorId=a.floors.some(f=>f.id===fallback)?fallback:a.floors[0].id;
}
export function claimNetDefenses(a){
 const h=a.hostile??=createHostileNetrunner();
 h.controls=a.floors.filter(f=>f.type==='control').map(f=>({floorId:f.id,roll:Math.max(f.dv+1,h.interface+6)}));
 if(!h.startFloorId||!a.floors.some(f=>f.id===h.startFloorId))h.startFloorId=h.controls.at(-1)?.floorId??a.floors[0].id;
}
export function hostileNetrunnerIssues(a){
 const errors=[],warnings=[],h=a.hostile;
 if(!h?.enabled)return {errors,warnings};
 if(!h.startFloorId||!a.floors.some(f=>f.id===h.startFloorId))errors.push('Wähle ein Startstockwerk für den feindlichen Netrunner.');
 if(!h.controls.length)errors.push('Wähle mindestens einen übernommenen Kontrollknoten. Lege dafür ein Stockwerk als Kontrollknoten an.');
 for(const c of h.controls){const f=a.floors.find(f=>f.id===c.floorId);if(!f||f.type!=='control')errors.push('Ein besetzter Kontrollknoten fehlt.');else if(c.roll<=f.dv)errors.push(`Der bisherige Kontrollwurf für „${f.label||f.id}“ muss über SG ${f.dv} liegen.`);}
 if(!h.location.trim())warnings.push('Beschreibe, wo der Körper des feindlichen Netrunners und sein Zugangspunkt sind (Verbindung normalerweise innerhalb von 6 m, ohne Wand).');
 if(a.floors.some(f=>hostileControl(a,f.id)&&f.demon))warnings.push('Missionsannahme: Dämonen auf übernommenen Knoten sind bereits ausgeschaltet. Auf anderen Knoten bleiben sie aktiv.');
 return {errors,warnings};
}

export function hostileNetrunnerCards(a){
 const h=a.hostile;if(!h?.enabled)return [];
 const number=id=>a.floors.findIndex(f=>f.id===id)+1;
 const controls=h.controls.map(c=>{const f=a.floors.find(f=>f.id===c.floorId);return `Stockwerk ${number(c.floorId)} (${f.label||'Kontrollknoten'}): Kontrollwurf ${c.roll}`;}).join('; ');
 const setup=[
  `**Ziel: Crew aussperren.** ${h.name.trim()||'Der Netrunner'} ist bereits eingeloggt und hält ${controls}. Diese Kontrollwürfe sind vorbereitete Missionswerte, keine neuen Würfe bei jedem Spielerzug. Sie lassen sich im Generator anpassen.`,
  `**Start: Stockwerk ${number(h.startFloorId)}.** Schnittstelle ${h.interface}; **${netActions(h.interface)} NET-Aktionen pro Zug**. TP: ____ / ${h.hp}. Initiative: **${h.ref} + 1W10** in der normalen Reihenfolge, nicht automatisch oben wie ICE oder Dämonen.`,
  `**Körper und Zugang:** ${h.location.trim()||'Aufenthaltsort vor der Mission festlegen.'} Er muss normalerweise innerhalb von 6 m ohne trennende Wand zu einem Zugangspunkt derselben Architektur bleiben. Die Crew kann ihn auch körperlich stellen oder seine Verbindung unterbrechen.`,
  '**Vorbereitung:** Eigene NPC-Vorlage mit Cyberdeck, Schnittstellenanschluss und Netzsicht; für den beschriebenen NET-Kampf reicht das eingebaute Zap. Keine zusätzlichen Angriffs- oder Schutzprogramme angenommen. Für diesen Missionsstart kennt er die Zugangscodes auf seinem Weg; die Crew muss sie erst beschaffen oder knacken. Andere ICE-Instanzen sind dadurch nicht automatisch seine Verbündeten.',
  '**Bemerken:** Er reagiert auf die Crew über die von ihm kontrollierten Kameras/Sensoren oder bei einer Begegnung im NET. Er hat keine automatische Allwissenheit eines Dämons. Ein an einem besetzten Knoten eingetragener Dämon gilt für diesen Missionsstart als bereits ausgeschaltet.',
 ];
 if(h.notes.trim())setup.push('**SL-Notizen:** '+h.notes);
 return [[`AKTIVER NETRUNNER / ${h.name.trim()||'Gegner'}`,setup],['NETRUNNER / KONTROLLE UND KAMPF',[
  '**Kontrolle entreißen:** Am betreffenden Knoten 1 NET-Aktion Control: Spieler **Schnittstelle + 1W10** gegen den oben notierten Kontrollwurf. Wenn sein Würfelergebnis höher ist, übernimmt er den Knoten. Bei Gleichstand bleibt die bisherige Kontrolle bestehen. Den erfolgreichen Spielerwurf als neue Schwelle notieren. Es wird nicht zusätzlich gegen den normalen Knoten-SG gewürfelt.',
  `**Seine Priorität:** Türen verriegeln und Verteidigung gegen die Crew einsetzen. Verlorenen Knoten zuerst wieder erreichen und mit 1 NET-Aktion Control zurückholen: SL **${h.interface} + 1W10** gegen den letzten Kontrollwurf der Crew. Wenn dein Würfelergebnis höher ist, erobert er den Knoten zurück; notiere den neuen Wert. Erst bei Erfolg kann er mit einer weiteren NET-Aktion das Gerät bedienen. Bereits gehaltene Knoten bedient er von überall in der Architektur; jeden Kontrollknoten höchstens einmal pro Zug aktivieren.`,
  `**Geräteangriff:** 1 NET-Aktion für den Schuss der gesteuerten Anlage. SL **${h.weaponBase} + 1W10** gegen den Entfernungs-SG ihrer Waffe, bei zulässigem Ausweichen gegen den Spieler-Gegenwurf. ${h.weaponBase} ist seine vorbereitete Basis aus REF und passender Waffenfertigkeit, kein Dämon-Kampfwert. Schaden und Reichweite stehen auf dem Werteblatt der Anlage; normale körperliche Rüstung schützt. Eine Tür zu verriegeln verursacht keinen automatischen Schaden.`,
  `**Direkter NET-Kampf:** Beide auf demselben Stockwerk. Zap kostet 1 NET-Aktion: Angreifer **Schnittstelle + 1W10**, Verteidiger **Schnittstelle + 1W10**; der Gegner verwendet dafür **${h.interface} + 1W10**. Wenn das Würfelergebnis des Angreifers höher ist als das des Verteidigers, trifft der Angriff. Ziehe **1W6 von den TP** des getroffenen Menschen ab. Körperliche Rüstung schützt nicht; aktive Schutzprogramme des Spielers beachten. Der Gegner hat TP, keine Programm-Integrität.`,
  `**Verbleibende Aktionen:** Wenn Rückeroberung und Gerätebefehl je 1 Aktion kosten, bleiben ${Math.max(0,netActions(h.interface)-2)} für Zap. Ohne Geräteaufgaben sind bis zu ${netActions(h.interface)} Zaps möglich. Jeder benötigt einen eigenen Gegenwurf und dieselbe Ebene. Kein ICE-Kontaktwurf; Slide hilft gegen diesen Menschen nicht.`,
  `**Verwundung und Grenzen:** Bei **${Math.ceil(h.hp/2)} oder weniger TP: -2 auf seine Aktionen**, auch auf die oben angegebenen NET-Würfe. Bei 0 TP gelten die normalen Sterbend-Regeln, nicht die Löschung eines Programms. Er kann keinen Spieler allein wegen seines Ziels ausloggen oder Passwörter beliebig neu setzen.`,
  '**Wenn seine Verbindung endet:** Er verliert seine Kontrollknoten. Ohne anderen Controller wird zum Übernehmen wieder gegen den normalen Knoten-SG gewürfelt; Bedienen kostet eine weitere NET-Aktion. Türen öffnen sich dabei nicht von selbst. Solange noch jemand eingeloggt ist, setzt sich die Architektur nicht automatisch zurück.'
 ]]];
}
