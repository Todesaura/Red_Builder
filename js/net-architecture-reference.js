import {NET_TYPES,NET_DEMONS,NET_DEVICES,floorNumber,netTraversal,netIceCatalog} from './net-architecture.js?v=nethostile1';
import {hostileControl,activeNetDemon,hostileNetrunnerCards} from './net-hostile-runner.js?v=nethostile1';

export const NET_QUICK_GUIDE=[
 ['Der Wert auf dem Charakterbogen',[
  '**Schnittstelle (Interface) ist der Rang der Rollenfähigkeit Netrunner**, z. B. 4. Diesen Rang verwenden die folgenden Spielerwürfe. INT, TECH und Computerfertigkeiten werden nicht addiert; passende Programm-Boni und situative Abzüge schon.',
  '**Backdoor, Eye-Dee, Control, Slide und Zap kann jeder mit Schnittstelle benutzen.** Das sind keine zu kaufenden Programme. Ohne Schnittstelle kann ein Charakter keine NET-Aktionen ausführen; nur ein Cyberdeck zu besitzen reicht nicht.'
 ]],
 ['Zug und Würfe',[
  '**Im Zug des Netrunners:** NET-Aktionen statt einer körperlichen Aktion; körperliche Bewegung bleibt. Schnittstelle 1-3: 2 NET-Aktionen; 4-6: 3; 7-9: 4; 10: 5. Freie digitale Wege kosten keine Aktion, Passwörter sperren sie.',
  '**Würfe:** Vergleiche den W10-Wurf samt Rang, Boni und Abzügen. Wenn das Würfelergebnis den SG übertrifft, gelingt die Probe. Bei Gegenwürfen gewinnt das höhere Ergebnis; bei Gleichstand gewinnt der Verteidiger. Weitere NET-Aktionen erlauben weitere Angriffe. Fehlgeschlagene Hintertür-/Dateiproben darfst du bei verbesserten Chancen wiederholen.'
 ]]
];

export const NET_DEVICE_TRIGGERS={
 camera:'Wenn der Kamerasensor eine Person ohne Freigabe meldet: Bild auf diese Person richten und an die Wache weitergeben.',
 door:'Wenn jemand ohne Freigabe den Türleser benutzt: die Schleuse verriegeln.',
 turret:'Wenn Sensor oder Kamera ein unberechtigtes Ziel im Schussfeld meldet: das Geschütz auf dieses Ziel feuern lassen.',
 drone:'Wenn Sensor oder Kamera einen Eindringling meldet: die Drohne zu ihm schicken und angreifen lassen.',
 alarm:'Wenn ein angeschlossener Sensor einen Eindringling meldet: Alarm oder Warnbeleuchtung einschalten.',
 custom:'Wenn der vorher festgelegte Sensor ein bestimmtes Ereignis meldet: die benannte Gerätefunktion auslösen.'
};
const deviceHelp={
 camera:'Der Spieler kann die angeschlossenen Kamerabilder ansehen oder die Kamera bedienen.',
 door:'Der Spieler kann die benannte Tür öffnen, schließen oder verriegeln. Ein besiegter Dämon öffnet sie nicht von selbst.',
 turret:'Zum Schuss: Steuernder Netrunner würfelt REF + Waffenfertigkeit + 1W10 gegen den Entfernungs-SG; ein steuernder Dämon seinen Kampfwert + 1W10. Danach normaler Waffenschaden gegen körperliche Rüstung. Bei zulässigem Ausweichen ersetzt der Gegenwurf den Entfernungs-SG. Waffenwerte stehen auf dem Geschütz-Werteblatt.',
 drone:'Zum Angriff: Steuernder Netrunner verwendet seine passenden Waffenwerte; ein steuernder Dämon Kampfwert + 1W10. Dann normaler körperlicher Kampf mit der Drohnenwaffe. Die Drohne braucht einen Controller und erhält keine zusätzlichen kostenlosen Angriffe.',
 alarm:'Der Spieler kann die angeschlossene Alarm- oder Lichtanlage schalten. Welche Wache darauf reagiert, ergibt sich aus dem Auftrag.',
 custom:'Der Spieler kann die hier beschriebene angeschlossene Gerätefunktion bedienen.'
};

export function netFloorSummary(f,rules,a){
 if(f.type==='ice')return f.ice.map(id=>netIceCatalog(rules).find(i=>i.id===id)?.name??id).join(' + ');
 if(f.type==='control'){
  const held=a&&hostileControl(a,f.id);
  return `${NET_DEVICES[f.device]} · ${held?'Gegner hält: '+held.roll:'SG '+f.dv}${f.demon&&!held?' · '+NET_DEMONS[f.demon].name:''}`;
 }
 return ['password','file'].includes(f.type)?`SG ${f.dv}`:'Frei passierbar';
}

function demonInstructions(a,f){
 const d=NET_DEMONS[f.demon],others=a.floors.filter(n=>n.type==='control'&&n.id!==f.id),paragraphs=[];
 paragraphs.push(`**${d.name} im NET bekämpfen — aktuelle Integrität: ____ / ${d.rez}.** Er bemerkt den Netrunner sofort beim Einloggen und kommt oben in die gemeinsame Initiative der Crew. Zum Zappen zieht er vorher frei auf dessen Stockwerk; Passwörter halten ihn nicht auf. Es gibt keine getrennte NET-Kampfrunde.`);
 paragraphs.push(`**Sein Zug: ${d.actions} NET-Aktionen.** Zuerst fällige Gerätebefehle abarbeiten. Der Auslöser ist eine „Wenn … dann …“-Bedingung ohne eigenen Würfelwert; ein anschließender Waffenangriff wird normal gewürfelt. Beispiel: ${NET_DEVICE_TRIGGERS[f.device]} Das Bedienen kostet 1 NET-Aktion; jeder Kontrollknoten darf nur einmal pro Zug aktiviert werden.${others.length?' Auch die anderen angeschlossenen Kontrollknoten können Aktionen beanspruchen.':''}`);
 paragraphs.push(`**Falls der Knoten nicht mehr ihm gehört:** Erst 1 NET-Aktion für Control: SL **${d.interface} + 1W10** gegen den notierten Kontrollwurf des bisherigen Besitzers (bei freiem Knoten gegen dessen SG). Wenn das Würfelergebnis der Spielleitung höher ist, übernimmt der Dämon den Knoten. Notiere dann den neuen Kontrollwurf. Das anschließende Bedienen kostet eine weitere NET-Aktion; diese Aktionen fehlen dann für Zap.`);
 paragraphs.push(`**Übrige Aktionen = Zap-Angriffe.** Für jeden einzelnen: SL **${d.interface} + 1W10**, Spieler **Schnittstelle + 1W10**. Wenn das Würfelergebnis der Spielleitung höher ist, ziehst du **1W6 von den TP des Netrunners ab**. Normale Rüstung schützt nicht. Keine Gerätebefehle fällig? Dann sind bis zu ${d.actions} Zap-Angriffe möglich. Ein Gerätebefehl fällig? Dann bleiben bis zu ${d.actions-1} ${d.actions-1===1?'Zap-Angriff':'Zap-Angriffe'}.`);
 paragraphs.push(`**Der Spieler greift zurück**, sobald er mit dem Dämon auf demselben Stockwerk ist: Zap kostet 1 NET-Aktion und braucht kein Angriffsprogramm. Spieler **Schnittstelle + 1W10**, SL **${d.interface} + 1W10**. Wenn das Würfelergebnis des Spielers höher ist, ziehst du **1W6 von den ${d.rez} Integrität des ${d.name} ab**. Weitere freie NET-Aktionen dürfen weitere Zaps sein. Mit Angriffsprogramm stattdessen Schnittstelle + dessen Angriffswert + 1W10; Schaden laut Programm.`);
 paragraphs.push(`**Die Zahlen nicht verwechseln:** ${d.interface} ist seine Schnittstelle für Zap, NET-Verteidigung und Kontrollwürfe; ${d.combat} ist sein Kampfwert für gesteuerte körperliche Waffen. Gegen den ${d.name} gibt es keinen ICE-Geschwindigkeitswurf und kein Entkommen per Slide.`);
 paragraphs.push('**Bei 0 Integrität ist der Dämon ausgeschaltet.** Sperren und Gerätezustände bleiben bestehen. Aktive Drohnen verlieren ohne anderen Controller ihre Steuerung; Geschütze mit eigenem automatischen Auslöser können weiter reagieren.');
 return paragraphs;
}

function iceInstructions(f,rules){
 const paragraphs=[];
 if(f.ice.length>1)paragraphs.push(`**Hier warten ${f.ice.length} einzelne ICE.** Notiere die Integrität für jedes ICE getrennt in den Feldern unten. Schaden an ICE 1 ziehst du nur bei ICE 1 ab. Ist es ausgeschaltet, bleiben die anderen ICE aktiv.`);
 paragraphs.push(`**Beim Betreten der Ebene:** ${f.ice.length>1?'Würfle zuerst für jedes ausgelöste ICE eine eigene Kontaktprobe mit den Werten unten. Jedes ICE, das diese Probe gewinnt, löst seine Wirkung sofort aus.':'Würfle die Kontaktprobe mit den Werten unten. Gewinnt das ICE, löst es seine Wirkung sofort aus.'} Diese Proben verbrauchen keine NET-Aktion des Spielers.`);
 paragraphs.push('**Danach ist der Spieler weiter am Zug.** Er nutzt seine übrigen NET-Aktionen, etwa zum Angreifen oder Entkommen. Beispiel: Von 3 NET-Aktionen hat er schon 1 verbraucht; jetzt bleiben 2. Die ICE greifen nicht nach jeder Spieleraktion erneut an.');
 paragraphs.push(`**Reihenfolge vormerken:** Trage ${f.ice.length>1?'jedes noch aktive ICE einzeln':'das noch aktive ICE'} jetzt vor der Crew und den übrigen Gegnern in die bestehende Initiative ein. **Ab der nächsten Runde** ${f.ice.length>1?'hat jedes ICE dort einen eigenen Zug mit genau einem Angriff.':'greift es in seinem Zug genau einmal an.'} Danach folgen die anderen Beteiligten wie bisher. Ausgeschaltete ICE entfallen; ohne gültiges Ziel gibt es keinen Angriff.`);
 for(const [index,id] of f.ice.entries()){
  const item=netIceCatalog(rules).find(i=>i.id===id),n=item.netrunner,antiProgram=n.className==='Anti-Programm';
  paragraphs.push(`**ICE ${index+1}: ${item.name} — Integrität: ____ / ${n.rez}.** ${antiProgram?'Ziel sind feindliche aktive Programme. Ohne solche Ziele greift es den Netrunner nicht an; zunächst passiert nichts.':'Ziel ist der Netrunner selbst.'}`);
  paragraphs.push(`**Erster Kontakt:** Spieler **Schnittstelle + Geschwindigkeitsbonus + 1W10**, SL **${n.speed} + 1W10**. Wenn das Würfelergebnis der Spielleitung höher ist, tritt **sofort diese Wirkung** ein, ohne weiteren Angriffswurf: ${item.description} Bei Gleichstand oder höherem Spielerergebnis tritt keine Sofortwirkung ein.`);
  paragraphs.push(`**Angriff im ICE-Zug:** SL **${n.atk} + 1W10**, ${antiProgram?'Spieler **Verteidigung des angegriffenen Programms + 1W10**':'Spieler **Schnittstelle + 1W10**'}. Wenn das Würfelergebnis der Spielleitung höher ist, tritt die oben beschriebene Wirkung ein.${antiProgram?' Integritätsschaden trifft das Zielprogramm, nicht die TP des Netrunners.':' Ziehe den Schaden am Gehirn von den TP des Netrunners ab; normale Rüstung schützt nicht.'}`);
  paragraphs.push(`**Der Spieler greift dieses ICE an:** Zap, 1 NET-Aktion, ohne Programm möglich. Spieler **Schnittstelle + 1W10**, SL **${n.defense} + 1W10**. Wenn das Würfelergebnis des Spielers höher ist, ziehst du **1W6 von der aktuellen Integrität dieses ICE ab** und notierst den Rest oben. Bei 0 ist nur dieses ICE ausgeschaltet. Weitere freie NET-Aktionen dürfen weitere Zaps sein.`);
  paragraphs.push(`**Entkommen (Slide):** 1 NET-Aktion. Spieler **Schnittstelle + 1W10**, SL **${n.per} + 1W10**. Wenn das Würfelergebnis des Spielers höher ist, darf er auf ein freies angrenzendes Stockwerk wechseln. Dieses ICE bleibt zurück. Er darf pro Zug höchstens einen Slide-Versuch machen. Bloßes Weitergehen reicht nicht.`);
 }
 paragraphs.push('**Mit Angriffsprogramm statt Zap:** Schnittstelle + Programm-Angriff + 1W10 gegen den oben genannten SL-Gegenwurf des Gegenangriffs. Schaden laut Programm. Jede Programmkopie einmal pro Zug; Zap auch mehrfach.');
 paragraphs.push('**Sicher abbrechen:** 1 NET-Aktion zum Ausloggen, solange die Verbindung besteht. Wird sie abgerissen (normalerweise über 6 m Entfernung oder durch eine Wand), wendet jedes noch aktive, bereits angetroffene feindliche ICE seine Wirkung einmal an.');
 return paragraphs;
}

export function netFloorExplanation(a,f,rules){
 const number=floorNumber(a,f.id),paragraphs=[];
 if(f.content.trim())paragraphs.push('**Hier liegt / passiert:** '+f.content);
 if(f.type==='empty')paragraphs.push('Frei passierbar. Kein Wurf und keine NET-Aktion für diese Ebene.');
 if(f.type==='password'){
  paragraphs.push(`**Öffnen: Backdoor (Hintertür), 1 NET-Aktion.** Das kann jeder mit Schnittstelle, auch ohne gekauftes Programm. Spieler würfelt **Schnittstellen-Rang + 1W10** plus passende Boni gegen **SG ${f.dv}**. Bei höherem Ergebnis ist die Sperre offen. Kennt er das gültige Passwort, kann er es regulär benutzen.`);
  paragraphs.push('**Fehlschlag:** Aktion verbraucht, Weg bleibt blockiert. Ein neuer Versuch braucht verbesserte Chancen, z. B. Wurm aktivieren (+2) oder mehr Glück einsetzen. Einfach wieder denselben Wurf verlangen hilft nicht.');
 }
 if(f.type==='file'){
  paragraphs.push(`**Erkennen: Eye-Dee, 1 NET-Aktion.** Gehört zu Schnittstelle, kein eigenes Programm nötig. Spieler **Schnittstellen-Rang + 1W10** plus passende Boni gegen **SG ${f.dv}**. Höher: Du verrätst Bedeutung und Wert der Daten. Fehlschlag: Bedeutung bleibt unklar; neuer Versuch erst bei verbesserten Chancen.`);
  paragraphs.push('**Mitnehmen:** Eine gefundene Datei zu kopieren kostet keine NET-Aktion, auch ohne erfolgreiche Identifikation. Die Datei sperrt den Weg nicht.');
 }
 if(f.type==='control'){
  const held=hostileControl(a,f.id);
  paragraphs.push(held?`**Bereits vom feindlichen Netrunner übernommen: Kontrollwurf ${held.roll}.** Spieler **Schnittstellen-Rang + 1W10** gegen **${held.roll}**, 1 NET-Aktion Control. Wenn sein Würfelergebnis höher ist, übernimmt er den Knoten; Gleichstand reicht nicht. Den neuen Kontrollwurf für Rückeroberungen notieren. Der normale SG ${f.dv} gilt erst wieder, wenn kein anderer Controller den Knoten hält.`:`**Übernehmen: Control, 1 NET-Aktion.** Spieler **Schnittstellen-Rang + 1W10** gegen **SG ${f.dv}**. Wenn sein Würfelergebnis höher als der SG ist, übernimmt er den Knoten. Hält bereits ein anderer Netrunner oder Dämon den Knoten, muss stattdessen dessen bisheriger Kontrollwurf übertroffen werden.`);
  paragraphs.push(`**Danach bedienen: weitere 1 NET-Aktion.** Jeder Kontrollknoten darf nur einmal pro Zug aktiviert werden. ${deviceHelp[f.device]}`);
  if(activeNetDemon(a,f))paragraphs.push(...demonInstructions(a,f));
  else if(held&&f.demon)paragraphs.push('**Missionsstart:** Der hier eingetragene Dämon ist bereits ausgeschaltet. Er erhält keinen zusätzlichen Zug; der menschliche Netrunner steuert die Anlage.');
 }
 if(f.type==='ice')paragraphs.push(...iceInstructions(f,rules));
 if(a.virus.enabled&&a.virus.targetId===f.id)paragraphs.push(`**Virus-Auftrag:** ${a.virus.effect} Hier am untersten Stockwerk darf der Spieler die vereinbarten **${a.virus.actions} NET-Aktion(en)** investieren und **Schnittstellen-Rang + 1W10 gegen SG ${a.virus.dv}** würfeln. Erfolg: vereinbarte bleibende Änderung; nach Fehlschlag erst bei verbesserten Chancen erneut versuchen.`);
 if(f.notes.trim())paragraphs.push('**Eigene Befehle / SL-Notizen:** '+f.notes);
 return [`STOCKWERK ${number} / ${NET_TYPES[f.type]}${f.label.trim()?' / '+f.label:''}`,paragraphs];
}

export function netReferenceCards(a,rules){
 const cards=[...NET_QUICK_GUIDE,...hostileNetrunnerCards(a)];
 for(const {floor:f} of netTraversal(a)){
  const [title,paragraphs]=netFloorExplanation(a,f,rules);
  if(f.type==='ice'){
   let group=[],iceIndex=0,groupTitle=title;
   for(const p of paragraphs){
    if(p.startsWith('**ICE ')){
     if(iceIndex)cards.push([groupTitle,group]);
     groupTitle=title+' / '+netIceCatalog(rules).find(i=>i.id===f.ice[iceIndex]).name;iceIndex++;
     group=iceIndex===1?group:[];
    }
    group.push(p);
   }
   cards.push([groupTitle,group]);
  }else if(activeNetDemon(a,f)){
   const split=paragraphs.findIndex(p=>p.startsWith(`**${NET_DEMONS[f.demon].name} im NET`));
   cards.push([title,paragraphs.slice(0,split)],[`STOCKWERK ${floorNumber(a,f.id)} / DÄMON ${NET_DEMONS[f.demon].name}`,paragraphs.slice(split)]);
  }else cards.push([title,paragraphs]);
 }
 if(a.notes.trim())cards.push(['DEINE ALLGEMEINEN SL-NOTIZEN',[a.notes]]);
 return cards;
}
