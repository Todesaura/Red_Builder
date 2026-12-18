import {pdfColors} from './pdf-theme.js?v=pdftheme1';
import {weaponProfile} from './weapon-options.js';
import {RANGE_BANDS,SINGLE_SHOT_DVS,AUTOFIRE_DVS} from './pdf-cheatsheet.js?v=pdftheme1';
import {wrapPdfText} from './pdf-character.js?v=pdftheme1';
import {drawEnemyTrackers} from './pdf-enemy-tracking.js?v=enemygroups1';

export function drawMachineStatCard(page,pawn,data,image,{font,bold,rgb,x,top,width,bottom,trackerRows}){
 const {ink,red,pale}=pdfColors(rgb);
 const text=(value,dx,y,size=8,f=font,color=ink)=>page.drawText(String(value),{x:x+dx,y,size,font:f,color});
 const paragraph=(value,y,size=8,dx=13,w=width-26)=>{for(const line of wrapPdfText(value,font,size,w)){text(line,dx,y,size);y-=size*1.18;}return y;};
 const bar=(value,y)=>{page.drawRectangle({x:x+8,y:y-3,width:width-16,height:13,color:ink});text(value,13,y,8,bold,rgb(1,1,1));};
 page.drawRectangle({x,y:bottom,width,height:top-bottom,borderColor:rgb(.72,.76,.78),borderWidth:.6});
 page.drawImage(image,{x:x+8,y:top-59,width:32,height:48});
 const title=pawn.name,size=Math.min(15,(width-63)/bold.widthOfTextAtSize(title,1));text(title,50,top-20,size,bold,red);
 text(`${data.difficulty} · Maschinenprofil · ${pawn.count} ${pawn.count===1?'Figur':'Figuren'} (Nr. ${pawn.number}${pawn.count>1?'-'+pawn.lastNumber:''})`,50,top-33,9,bold);paragraph(data.description,top-48,8,50,width-63);
 text(`Struktur ${data.structure} TP · Panzerung ${data.sp} SP · Kampfwert ${data.combatNumber} · ${data.move?'Bewegung '+data.move*2+' m':'Stationär'}`,9,top-72,9,bold);
 text(data.controller==='imp'?'Steuerung: Imp-Beispiel (Kampfwert 14); Initiative des Dämons übernehmen.':'Steuerung: eigener Auslöser; Initiative am Auslösemoment einordnen.',9,top-85,8);
 page.drawRectangle({x:x+8,y:top-107,width:width-16,height:17,color:pale});text('Keine kritischen Verletzungen / Krit-Zusatzschäden, Verwundungsabzüge oder Todesrettungen.',13,top-102,8.5,bold);
 bar('ANGRIFFE · Alle Werte +1W10 · Gezielt: 1 Angriff, -8 enthalten',top-122);
 const columns=[13,218,292,388,430];['Waffe / Modus','Normal / gezielt','Schaden','Angriffe','Mag. / Schuss'].forEach((v,i)=>text(v,columns[i],top-136,7.5,bold));
 let y=top-149;
 const rows=[{name:data.weapon.shortName??data.weapon.name,normal:data.attack,aimed:data.attack-8,damage:data.weapon.damage,rof:data.weapon.rof,ammo:data.melee?'–':data.weapon.magazine+' / 1'}];
 const auto=data.modes.find(m=>m.id==='autofire'),suppress=data.modes.find(m=>m.id==='suppressive');
 if(auto)rows.push({name:'Dauerfeuer · max. ×'+auto.maximum,normal:auto.base,damage:'2W6 × Überschuss',rof:1,ammo:data.weapon.magazine+' / 10'});
 if(suppress)rows.push({name:'Unterdrücken · 25 m, kein Schaden',normal:suppress.base,damage:'–',rof:1,ammo:data.weapon.magazine+' / 10'});
 for(const row of rows){[row.name,row.normal+' / '+(row.aimed??'–'),row.damage,row.rof,row.ammo].forEach((v,i)=>text(v,columns[i],y,i===2?7.5:8,i===1?bold:font));y-=12;}
 if(!data.melee){
  const key=weaponProfile(data.weapon)==='single'?'pistol':weaponProfile(data.weapon),cell=(width-116)/8;
  text('Entfernung / SG',13,y,7.5,bold);RANGE_BANDS.forEach((v,i)=>text(v.replace(' m',''),112+i*cell,y,7));y-=11;
  text('Einzelschuss',13,y,7.5);SINGLE_SHOT_DVS[key].forEach((v,i)=>text(v??'–',112+i*cell,y,8,bold));y-=11;
  if(auto){text('Dauerfeuer',13,y,7.5);AUTOFIRE_DVS[key].forEach((v,i)=>text(v??'–',112+i*cell,y,8,bold));y-=11;}
  y=paragraph(`Startmagazin je Figur: ${data.loadedAmmo.rounds} ${data.loadedAmmo.item.ammoType==='ap'?'panzerbrechende ':'Standard-'}Patronen. Keine Reserve. Nachladen erfordert Personal.`,y-2,7.8);
  if(data.loadedAmmo.item.ammoType)y=paragraph(data.loadedAmmo.item.description,y-1,7.5);
 }else y=paragraph('Nahkampf: 2 m; gegen GES + Ausweichen +1W10. Halben SP aufrunden. Der Schwarm greift als eine Einheit an.',y-2,8);
 bar('STEUERUNG & GEGENMASSNAHMEN',y-5);y-=21;
 y=paragraph(data.controller==='imp'?'Beispiel: Imp steuert mit Kampfwert 14. Aktionen verbrauchen seine NET-Aktionen; denselben Kontrollknoten nur einmal pro Zug bedienen. Keine zusätzlichen freien Drohnenangriffe.':'Auslöser: unberechtigtes Betreten des Überwachungsbereichs. Bei Fremdsteuerung gelten deren Aktionen und Werte statt zusätzlicher freier Angriffe.',y,7.8);
 y=paragraph('Ausschalten: Elektronik/Sicherheitstechnik gegen SG 17, 5 Minuten. Alternativ den zugehörigen Kontrollknoten per Netrunning übernehmen; seine SG bestimmt die NET-Architektur.',y-2,7.8);
 y=paragraph(data.weakness,y-2,7.8);y=paragraph('Taktik: '+data.tactics,y-2,7.8);
 const trackers=drawEnemyTrackers(page,trackerRows,{x,y:top-333,width,font,bold,rgb});
 text('Bei 0 Struktur-TP zerstört. Reparatur statt Heilung; kein menschlicher Verletzungswurf.',13,bottom+27,7.8);
 text('Kampfwert enthält die benötigte Basis; keine zusätzlichen Attribute oder Fertigkeitsränge addieren.',13,bottom+16,7.5);
 text('Regelbasis: '+data.source,13,bottom+6,6.5,font,rgb(.35,.4,.43));
 if(y<top-321)throw new Error('Das Maschinenwerteblatt ist zu umfangreich: '+pawn.name);
 return {id:pawn.id,portrait:pawn.portrait,page:null,contentBottom:y,trackerTop:top-321,bottom,machine:true,trackers};
}
