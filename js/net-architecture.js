import {createHostileNetrunner,validateHostileNetrunner,hostileNetrunnerIssues,pruneHostileNetrunner,activeNetDemon} from './net-hostile-runner.js?v=nethostile1';
export const NET_STORAGE_KEY='red-builder.net-architecture.v1';
export const NET_TYPES={empty:'Leere Ebene',password:'Passwort',file:'Datei',control:'Kontrollknoten',ice:'Schwarzes ICE'};
export const NET_DVS=[6,8,10,12];
export const NET_DIFFICULTIES={
 easy:{name:'Einstieg',min:3,max:5,dvs:[6],ice:['wisp','skunk'],stack:1,demon:'imp'},
 standard:{name:'Standard',min:6,max:8,dvs:[6,8],ice:['wisp','raven','skunk','scorpion','killer'],stack:1,demon:'imp'},
 hard:{name:'Schwer',min:9,max:12,dvs:[8,10],ice:['hellhound','raven','asp','killer','giant','kraken'],stack:2,demon:'efreet'},
 extreme:{name:'Extrem',min:13,max:18,dvs:[10,12],ice:['hellhound','liche','kraken','dragon','sabertooth','giant'],stack:3,demon:'balron'}
};
export const NET_DEMONS={
 imp:{name:'Imp',rez:15,interface:3,actions:2,combat:14},
 efreet:{name:'Efreet',rez:25,interface:4,actions:3,combat:14},
 balron:{name:'Balron',rez:30,interface:7,actions:4,combat:14}
};
export const NET_DEVICES={camera:'Kameras',door:'Tür / Schleuse',turret:'Geschütz',drone:'Drohne',alarm:'Alarm / Beleuchtung',custom:'Eigenes Gerät'};
export const NET_SOURCES=[
 ['Grundregelwerk','Cyberpunk RED: S. 196-217 (Netrunning), S. 372 (Architekturen).'],
 ['Offizielle FAQ 1.3','https://rtalsoriangames.com/wp-content/uploads/2021/07/RTG-CPR-CoreBookFAQv1.3.pdf'],
 ['Regelklärung: erneute NET-Proben','https://rtalsoriangames.com/2021/02/05/cyberpunk-from-the-mayors-desk-2-5-21/'],
 ['NET-Deck-Anleitung','https://rtalsoriangames.com/wp-content/uploads/2021/10/RTG-CPR-NetrunningDeck-Instructionsv1.1.pdf'],
 ['Offizielle Beispielarchitekturen','https://rtalsoriangames.com/wp-content/uploads/2021/02/RTG-CPRed-SingleShotPackv1.1.pdf']
];

export function newNetFloor(id,parentId=null,type='empty'){
 return {id,parentId,type,label:'',dv:6,content:'',notes:'',device:'camera',demon:'',ice:['net-ice-wisp']};
}
export function createNetArchitecture(){
 return {version:1,name:'',access:'',objective:'',notes:'',difficulty:'custom',nextId:4,
  virus:{enabled:false,targetId:'',dv:8,actions:2,effect:''},hostile:createHostileNetrunner(),
  floors:[newNetFloor('floor-1'),newNetFloor('floor-2','floor-1'),newNetFloor('floor-3','floor-2')]};
}
export const netIceCatalog=rules=>(rules.equipmentRules??rules).items.filter(item=>item.netrunner?.group==='ice');
export const floorNumber=(architecture,id)=>architecture.floors.findIndex(f=>f.id===id)+1;

// Every node has one parent, so branches never hide cycles or inaccessible floors.
export function netTraversal(architecture){
 const children=new Map(architecture.floors.map(f=>[f.id,[]]));
 for(const f of architecture.floors)if(f.parentId&&children.has(f.parentId))children.get(f.parentId).push(f);
 const rows=[],seen=new Set();
 function visit(f,depth){if(seen.has(f.id))throw Error('Die Struktur enthält einen Kreis.');seen.add(f.id);rows.push({floor:f,depth,number:floorNumber(architecture,f.id),children:children.get(f.id)??[]});for(const child of children.get(f.id)??[])visit(child,depth+1);}
 const roots=architecture.floors.filter(f=>f.parentId===null);
 if(roots.length!==1)throw Error('Die Struktur braucht genau einen Einstieg.');
 visit(roots[0],0);if(rows.length!==architecture.floors.length)throw Error('Nicht alle Stockwerke sind mit dem Einstieg verbunden.');return rows;
}

const text=(value,label,max)=>{if(typeof value!=='string'||value.length>max)throw Error(`${label}: höchstens ${max} Zeichen.`);return value;};
export function validateNetArchitecture(input,rules){
 if(!input||typeof input!=='object'||input.version!==1)throw Error('Unbekanntes NET-Dateiformat.');
 const a=createNetArchitecture();
 for(const [key,max] of [['name',120],['access',600],['objective',600],['notes',2000]])a[key]=text(input[key],key,max);
 if(input.difficulty!=='custom'&&!Object.hasOwn(NET_DIFFICULTIES,input.difficulty))throw Error('Unbekannte Schwierigkeit.');a.difficulty=input.difficulty;
 if(!Array.isArray(input.floors)||input.floors.length<3||input.floors.length>18)throw Error('Plane 3 bis 18 Stockwerke.');
 const ids=new Set(),iceIds=new Set(netIceCatalog(rules).map(i=>i.id));
 a.floors=input.floors.map(f=>{
  if(!f||typeof f.id!=='string'||!/^floor-[1-9]\d{0,6}$/.test(f.id)||ids.has(f.id))throw Error('Stockwerk-IDs fehlen oder sind doppelt.');ids.add(f.id);
  if(!Object.hasOwn(NET_TYPES,f.type))throw Error('Unbekannter Stockwerktyp.');
  if(f.parentId!==null&&(typeof f.parentId!=='string'||!/^floor-[1-9]\d{0,6}$/.test(f.parentId)))throw Error('Ungültige Stockwerk-Verbindung.');
  if(!NET_DVS.includes(f.dv))throw Error('Wähle SG 6, 8, 10 oder 12.');
  if(!Object.hasOwn(NET_DEVICES,f.device)||f.demon!==''&&!Object.hasOwn(NET_DEMONS,f.demon))throw Error('Unbekanntes Gerät oder unbekannter Dämon.');
  if(!Array.isArray(f.ice)||f.ice.length<1||f.ice.length>3||f.ice.some(id=>!iceIds.has(id)))throw Error('Wähle ein bis drei bekannte ICE-Instanzen.');
  return {...newNetFloor(f.id,f.parentId,f.type),dv:f.dv,label:text(f.label,'Stockwerkname',80),content:text(f.content,'Inhalt',800),notes:text(f.notes,'Stockwerknotizen',1600),device:f.device,demon:f.demon,ice:[...f.ice]};
 });
 for(const f of a.floors)if(f.parentId&&!ids.has(f.parentId))throw Error('Ein Vorgänger-Stockwerk fehlt.');
 const rows=netTraversal(a);if(rows.some(r=>r.children.length>2))throw Error('Pro Stockwerk sind höchstens zwei direkte Wege vorgesehen.');
 const maxId=Math.max(...a.floors.map(f=>Number(f.id.slice(6))));
 a.nextId=Number.isSafeInteger(input.nextId)&&input.nextId>maxId?input.nextId:maxId+1;
 if(a.nextId>10000000)throw Error('Die Stockwerk-IDs sind zu groß.');
 const v=input.virus;if(!v||typeof v.enabled!=='boolean'||typeof v.targetId!=='string'||!NET_DVS.includes(v.dv)||!Number.isInteger(v.actions)||v.actions<1||v.actions>20)throw Error('Ungültiger Virus-Plan.');
 a.virus={enabled:v.enabled,targetId:text(v.targetId,'Virus-Ziel',32),dv:v.dv,actions:v.actions,effect:text(v.effect,'Virus-Wirkung',800)};
 a.hostile=validateHostileNetrunner(input.hostile,a.floors);
 return a;
}

export function netArchitectureIssues(a){
 const errors=[],warnings=[],rows=netTraversal(a),count=a.floors.length;
 const controls=a.floors.filter(f=>f.type==='control'),maxControls=count<=6?2:count<=12?3:Infinity;
 if(controls.length>maxControls)errors.push(`Bei ${count} Stockwerken sind höchstens ${maxControls} Kontrollknoten vorgesehen. Wandle einen Knoten um oder ergänze Stockwerke.`);
 const demons=controls.filter(f=>activeNetDemon(a,f));
 if(demons.length>Math.ceil(count/6))errors.push(`Für ${count} Stockwerke sind höchstens ${Math.ceil(count/6)} Dämonen vorgesehen. Entferne einen Dämon.`);
 if(!a.name.trim())warnings.push('Gib der Architektur einen Namen, damit du das PDF später wiedererkennst.');
 if(!a.access.trim())warnings.push('Beschreibe noch einen erreichbaren Zugangspunkt in der Spielwelt.');
 if(!a.objective.trim())warnings.push('Lege fest, was die Crew hier erreichen soll.');
 if(a.floors.some(f=>f.type==='empty'))warnings.push('Leere Ebenen sind passierbar. Prüfe, ob die freien Stockwerke beabsichtigt sind.');
 if(controls.some(f=>!f.content.trim()))warnings.push('Ergänze bei Kontrollknoten, welche Geräte und Bereiche sie tatsächlich steuern.');
 if(a.floors.some(f=>f.type==='file'&&!f.content.trim()))warnings.push('Beschreibe, welche Information in den Dateien steckt.');
 const depth=Math.max(...rows.map(r=>r.depth)),bottom=rows.filter(r=>r.depth===depth&&r.children.length===0);
 if(a.virus.enabled){
  if(!bottom.some(r=>r.floor.id===a.virus.targetId))errors.push('Wähle für den Virus ein tatsächlich unterstes Stockwerk. Ein kurzer Seitenast reicht nicht.');
  if(!a.virus.effect.trim())errors.push('Beschreibe, was der Virus dauerhaft ändern soll.');
 }
 const hostile=hostileNetrunnerIssues(a);errors.push(...hostile.errors);warnings.push(...hostile.warnings);
 return {errors,warnings,rows,bottom,controls:controls.length,demons:demons.length};
}

export function addNetFloor(a,parentId){
 if(a.floors.length>=18)throw Error('Höchstens 18 Stockwerke.');
 if(!a.floors.some(f=>f.id===parentId))throw Error('Wähle zuerst ein vorhandenes Stockwerk.');
 if(a.floors.filter(f=>f.parentId===parentId).length>=2)throw Error('Hier gehen bereits zwei Wege ab. Wähle ein anderes Stockwerk.');
 const f=newNetFloor('floor-'+a.nextId++,parentId);a.floors.push(f);a.difficulty='custom';return f;
}
export function removeNetFloor(a,id){
 if(a.floors.length<=3)throw Error('Mindestens drei Stockwerke bleiben erhalten.');
 const f=a.floors.find(f=>f.id===id);if(!f||f.parentId===null)throw Error('Der Einstieg bleibt erhalten.');
 if(a.floors.some(f=>f.parentId===id))throw Error('Entferne oder verbinde zuerst die nachfolgenden Stockwerke neu.');
 a.floors=a.floors.filter(f=>f.id!==id);if(a.virus.targetId===id)a.virus.targetId='';pruneHostileNetrunner(a,f.parentId);a.difficulty='custom';
}
export function reparentNetFloor(a,id,parentId){
 const f=a.floors.find(f=>f.id===id);if(!f||f.parentId===null)throw Error('Der Einstieg hat keinen Vorgänger.');
 if(f.parentId===parentId)return;
 const copy=structuredClone(a);copy.floors.find(f=>f.id===id).parentId=parentId;
 if(!copy.floors.some(f=>f.id===parentId)||copy.floors.filter(f=>f.parentId===parentId).length>2)throw Error('Dieser Vorgänger ist nicht verfügbar.');
 netTraversal(copy);f.parentId=parentId;a.difficulty='custom';
}

export function randomNetArchitecture(difficulty,rng=Math.random,branching=true){
 if(!Object.hasOwn(NET_DIFFICULTIES,difficulty))throw Error('Wähle eine Schwierigkeit.');const preset=NET_DIFFICULTIES[difficulty];
 const pick=list=>{const value=rng();if(!Number.isFinite(value)||value<0||value>=1)throw Error('Ungültiger Zufallswert.');return list[Math.floor(value*list.length)];};
 const count=pick(Array.from({length:preset.max-preset.min+1},(_,i)=>preset.min+i));
 const a=createNetArchitecture();a.difficulty=difficulty;a.name=`${preset.name}: Sicherheitsnetz`;a.access='Wartungsterminal im gesicherten Gebäudebereich';a.objective='Zieldaten kopieren und den Zugang für die Crew öffnen.';a.floors=[];a.nextId=count+1;
 const chooseIce=()=>{const amount=difficulty==='extreme'?pick([1,2,2,3]):difficulty==='hard'?pick([1,1,2]):1;return Array.from({length:Math.min(amount,preset.stack)},()=>`net-ice-${pick(preset.ice)}`);};
 let controls=0,installedDemon=false;
 for(let i=0;i<count;i++){
  const candidates=a.floors.filter(f=>a.floors.filter(child=>child.parentId===f.id).length<2);
  let parent=i===0?null:branching&&i>3&&pick([false,false,true])?pick(candidates):a.floors.at(-1);
  if(i===count-1&&count>3){const rows=netTraversal(a),deepest=Math.max(...rows.map(r=>r.depth));parent=pick(rows.filter(r=>r.depth===deepest).map(r=>r.floor));}
  const type=i===0?'password':i===1?'file':i===2?'control':i===count-1?'file':pick(['password','file','ice','ice','control']);
  const f=newNetFloor('floor-'+(i+1),parent?.id??null,type);f.dv=pick(preset.dvs);
  if(f.type==='control'&&controls>=(count<=6?2:count<=12?3:5))f.type='ice';
  if(f.type==='password'){f.label=pick(['Personalzugang','Bereichssperre','Wartungssperre']);f.content='Sperrt den weiteren Weg dieses Astes. Berechtigtes Personal kennt den Zugangscode.';}
  if(f.type==='file'){f.label=i===count-1?'Zieldaten':pick(['Schichtplan','Wartungsprotokoll','Lieferliste']);f.content=i===count-1?'Die gesuchten Beweise und der Freigabecode für den Auftrag.':'Namen, Zeitfenster und Hinweise auf den gesicherten Bereich.';}
  if(f.type==='control'){
   controls++;f.device=controls===1?'door':pick(['camera','turret','drone','alarm']);f.label=NET_DEVICES[f.device];f.content=f.device==='door'?'Öffnet oder verriegelt die Schleuse zum Zielbereich.':`Steuert ${NET_DEVICES[f.device]} im gesicherten Bereich.`;
   if(difficulty!=='easy'&&!installedDemon){f.demon=preset.demon;installedDemon=true;}
  }
  if(f.type==='ice')f.ice=chooseIce();
  a.floors.push(f);
 }
 const minimumIce=difficulty==='extreme'?3:difficulty==='hard'?2:difficulty==='standard'||count>=5?1:0;
 let missingIce=minimumIce-a.floors.filter(f=>f.type==='ice').length;
 for(const f of a.floors.slice(3,-1))if(missingIce>0&&f.type!=='ice'&&f.type!=='control'){f.type='ice';f.label='';f.content='';f.ice=chooseIce();missingIce--;}
 const target=a.floors.filter(f=>f.type==='file').at(-1);target.label='Zieldaten';target.content='Die gesuchten Beweise und der Freigabecode für den Auftrag.';
 return a;
}

export function architectureDiagram(a){
 const rows=netTraversal(a),maxDepth=Math.max(...rows.map(r=>r.depth)),indent=Math.min(18,120/Math.max(1,maxDepth));
 return rows.map((r,index)=>({...r,x:26+r.depth*indent,y:40+index*34,width:543.28-r.depth*indent,height:27}));
}
export function netFilename(name,extension='pdf'){
 const label=name.normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'').trim().replace(/[. ]+$/g,'').slice(0,65)||'NET-Architektur';return `RED-NET-${label}.${extension}`;
}
