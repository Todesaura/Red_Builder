import {pdfTheme,drawPdfHeader} from './pdf-theme.js?v=pdftheme1';
import {drawMachineStatCard} from './pdf-enemy-machines.js?v=enemygroups1';
import {planEnemyStatSheets,drawEnemyTrackers,drawEnemyTrackerContinuation} from './pdf-enemy-tracking.js?v=enemygroups1';
import {attributeLabel} from './attribute-labels.js';
import {SINGLE_SHOT_DVS,AUTOFIRE_DVS,RANGE_BANDS} from './pdf-cheatsheet.js?v=pdftheme1';
import {weaponProfile} from './weapon-options.js';
import {wrapPdfText} from './pdf-character.js?v=pdftheme1';

// Maximum for small groups; further status rows expand the profile's space.
export const ENEMY_STAT_CARDS_PER_PAGE=2;
export const enemyAmmoLabel=item=>item.ammoType==='ap'?'Panzerbrechend':item.ammoType==='incendiary'?'Brand':item.ammoType==='rubber'?'Gummi':item.id==='ammo-shell'?'Schrot':'Standard';
const rangeKey=weapon=>weapon.id==='sniper-rifle'?'sniper':weaponProfile(weapon)==='single'?'pistol':weaponProfile(weapon);

export function drawEnemyStatSheets(pdf,pawns,images,rules,{font,rgb}) {
  const {bold,ink,red,pale,white}=pdfTheme(pdf,rgb);
  const layouts=[],byId=new Map(),firstPage=pdf.getPageCount();let page,pageIndex=-1;
  for(const section of planEnemyStatSheets(pawns,rules,font)){
    if(section.pageIndex!==pageIndex){page=pdf.addPage([595.28,841.89]);pageIndex=section.pageIndex;drawPdfHeader(page,'GEGNERWERTE',{font,bold,rgb,margin:24,compact:true});}
    const {pawn,data,x,top,width,bottom}=section;
    if(section.kind==='continuation'){
      const trackers=drawEnemyTrackerContinuation(page,section,firstPage+section.profilePageIndex+1,{font,bold,rgb});
      byId.get(pawn.id).trackers.push(...trackers.map(row=>({...row,page:pdf.getPageCount()-1})));continue;
    }
    if(data.machine){
      const layout=drawMachineStatCard(page,pawn,data,images.get(pawn.portrait),{font,bold,rgb,x,top,width,bottom,trackerRows:section.rows});
      const record={...layout,numbers:section.numbers,page:pdf.getPageCount()-1,trackers:layout.trackers.map(row=>({...row,page:pdf.getPageCount()-1}))};
      layouts.push(record);byId.set(pawn.id,record);continue;
    }
    const text=(value,dx,y,size=8,f=font,color=ink)=>page.drawText(String(value),{x:x+dx,y,font:f,size,color});
    const fitted=(value,dx,y,w,size=8,f=font,color=ink)=>{
      const fittedSize=Math.min(size,w/f.widthOfTextAtSize(String(value),1));
      if(fittedSize<7)throw new Error('Gegnertext ist zu breit: '+value);
      text(value,dx,y,fittedSize,f,color);
    };
    const paragraph=(value,dx,y,w,size=8,f=font)=>{
      for(const line of wrapPdfText(value,f,size,w)){text(line,dx,y,size,f);y-=size*1.15;}
      return y;
    };
    const bar=(value,y)=>{page.drawRectangle({x:x+8,y:y-3,width:width-16,height:13,color:ink});text(value,13,y,8,bold,white);};
    page.drawRectangle({x,y:bottom,width,height:top-bottom,borderColor:rgb(.72,.76,.78),borderWidth:.6});
    page.drawImage(images.get(pawn.portrait),{x:x+8,y:top-59,width:32,height:48});
    fitted(pawn.name,50,top-20,width-62,15,bold,red);
    text(`${data.difficulty} · Projektprofil · ${pawn.count} ${pawn.count===1?'Figur':'Figuren'} (Nr. ${pawn.number}${pawn.count>1?'-'+pawn.lastNumber:''})`,50,top-33,9,bold);
    paragraph(data.description,50,top-46,width-63,8);
    text(`TP ${data.derived.hp} · Schwer verwundet ab ${data.derived.wound} · Initiative ${data.derived.initiative}+1W10 · Bewegung ${data.attributes.MOVE.effective*2} m`,9,top-72,9,bold);
    text(`Kopf SP ${data.armor.headSP} / Körper SP ${data.armor.bodySP} · Ausweichen ${data.skills.find(s=>s.id==='evasion').base}+1W10 · ${data.attributes.REF.effective>=8?'Auch gegen Beschuss':'Keine Schussabwehr (REF < 8)'}`,9,top-85,8.5);
    const stats=Object.entries(data.attributes),cell=(width-16)/stats.length;
    stats.forEach(([id,value],i)=>{page.drawRectangle({x:x+8+i*cell,y:top-107,width:cell,height:17,color:pale});text(`${attributeLabel(id)} ${id==='LUCK'?'–':value.effective}`,12+i*cell,top-102,9,bold);});
    bar('ANGRIFFE · Werte +1W10 · Gezielt: 1 Angriff, -8 enthalten',top-122);
    const wx=[13,218,292,388,430];
    ['Waffe / Modus','Normal / gezielt','Schaden','Angriffe','Mag. / Schuss'].forEach((head,i)=>text(head,wx[i],top-136,7.5,bold));
    const shots=data.weapons.map(entry=>({name:(entry.primary?'':'Ersatz: ')+(entry.weapon.shortName??entry.weapon.name)+(entry.melee?` (${entry.weapon.reach??2} m, ½ SP)`:''),normal:entry.attack,aimed:entry.modes.find(mode=>mode.id==='aimed').base,damage:entry.weapon.damage,rof:entry.weapon.rof,ammo:entry.melee?'–':`${entry.weapon.magazine} / 1`}));
    const auto=data.modes.find(mode=>mode.id==='autofire'),suppress=data.modes.find(mode=>mode.id==='suppressive');
    if(auto)shots.push({name:'Dauerfeuer · max. ×'+auto.maximum,normal:auto.base,damage:'2W6 × Überschuss',rof:1,ammo:`${data.weapon.magazine} / 10`});
    if(suppress)shots.push({name:'Unterdrücken · 25 m, kein Schaden',normal:suppress.base,damage:'–',rof:1,ammo:`${data.weapon.magazine} / 10`});
    shots.push({name:'Faust / Fuß (2 m, voller SP)',normal:data.skills.find(s=>s.id==='brawling').base,aimed:data.skills.find(s=>s.id==='brawling').base-8,damage:data.unarmedDamage,rof:2,ammo:'–'});
    let y=top-149;
    for(const shot of shots){
      const values=[shot.name,`${shot.normal}${shot.aimed===undefined?' / –':' / '+shot.aimed}`,shot.damage,shot.rof,shot.ammo];
      values.forEach((value,i)=>fitted(value,wx[i],y,([201,70,92,38,width-443])[i],i===2?7.8:8,i===1?bold:font));y-=11;
    }
    const guns=data.weapons.filter(entry=>!entry.melee),rangeWidth=(width-116)/8;
    if(guns.length){
      text('Entfernung / SG',13,y-1,7.5,bold);RANGE_BANDS.forEach((range,i)=>text(range.replace(' m',''),112+i*rangeWidth,y-1,7));y-=11;
      for(const entry of guns){
        text(entry.primary?'Hauptwaffe':'Ersatzwaffe',13,y,7.5);
        SINGLE_SHOT_DVS[rangeKey(entry.weapon)].forEach((dv,i)=>text(dv??'–',112+i*rangeWidth,y,8,bold));y-=11;
      }
      if(auto){text('Dauerfeuer',13,y,7.5);AUTOFIRE_DVS[rangeKey(data.weapon)].forEach((dv,i)=>text(dv??'–',112+i*rangeWidth,y,8,bold));y-=11;}
      for(const entry of guns){
        y=paragraph(`${entry.primary?'Hauptwaffe':'Ersatz'}: Startmagazin ${entry.loadedAmmo.rounds} ${enemyAmmoLabel(entry.loadedAmmo.item)} · Reserve ${entry.reserve.rounds} ${enemyAmmoLabel(entry.reserve.item)} Schuss je Figur`,13,y-1,width-26,7.8);
      }
      const specials=[...new Map(guns.flatMap(entry=>[entry.loadedAmmo.item,entry.reserve.item]).filter(item=>item.ammoType&&item.ammoType!=='basic').map(item=>[item.ammoType,item])).values()];
      for(const ammo of specials)y=paragraph(`${enemyAmmoLabel(ammo)}: ${ammo.description}`,13,y-1,width-26,7.5);
    }else{y=paragraph('Nahkampf gegen GES + Ausweichen +1W10; Gleichstand verteidigt. Halben SP aufrunden.',13,y-1,width-26,7.8);}
    const skills=data.skills.filter(skill=>!['handgun','shoulder-arms','autofire','brawling','melee-weapon','evasion'].includes(skill.id)).map(skill=>`${skill.name} ${skill.base}`);
    y=paragraph('Fertigkeiten (+1W10): '+skills.join(' · '),13,y-2,width-26,7.5);
    y=paragraph('Ausrüstung: '+data.equipment.join(' · '),13,y-2,width-26,7.5);
    y=paragraph('Taktik: '+data.tactics,13,y-2,width-26,7.5);
    if(!data.backup)y=paragraph(data.noBackup,13,y-1,width-26,7.5);
    const trackers=drawEnemyTrackers(page,section.rows,{x,y:top-333,width,font,bold,rgb});
    text(guns.length?'Nachladen / Sorte wechseln: 1 Aktion · Nahkampfwaffen: halben SP aufrunden.':'Keine Fernkampfwaffe · Faust/Fuß nutzt vollen SP; Nahkampfwaffen halben SP.',13,bottom+27,7.5);
    text(`Schwer: -2 auf Aktionsproben. Bei 0 TP: Todesrettung 1W10 + Abzüge < ${data.derived.death}; natürliche 10 misslingt.`,13,bottom+16,7.5);
    text('Projektprofil · Cyberpunk RED · Munition: Grundregelwerk S. 344-347 · Nummern wie auf den Figuren.',13,bottom+6,6.5,font,rgb(.35,.4,.43));
    if(y<top-321)throw new Error('Das Gegnerwerteblatt ist zu umfangreich: '+pawn.name+' ('+(y-top+333).toFixed(1)+' frei)');
    const record={id:pawn.id,numbers:section.numbers,portrait:pawn.portrait,page:pdf.getPageCount()-1,contentBottom:y,trackerTop:top-321,bottom,trackers:trackers.map(row=>({...row,page:pdf.getPageCount()-1}))};
    layouts.push(record);byId.set(pawn.id,record);
  }
  return layouts;
}
