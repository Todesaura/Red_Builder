import { localizeAttributeText } from './attribute-labels.js';
import {germanNetText} from './netrunner-german.js';
import {pdfTheme,drawPdfHeader} from './pdf-theme.js?v=pdftheme1';
import {meleeReferenceColumns,meleeAttackRows} from './pdf-combat-reference.js?v=referencefix1';
import {quickReferenceColumns} from './pdf-cheatsheet-content.js?v=referencefix1';
import {martialArtsReference} from './pdf-special-moves.js?v=referencefix1';
import {richLines,drawReferencePages} from './pdf-reference-pages.js?v=pdftheme1';
import { WEAPON_PROFILES,weaponProfile } from './weapon-options.js?v=shopping1';

// Cyberpunk RED core, p. 173: single-shot and Autofire are separate tables.
export const RANGE_BANDS = ['0-6 m','7-12 m','13-25 m','26-50 m','51-100 m','101-200 m','201-400 m','401-800 m'];
export const SINGLE_SHOT_DVS = Object.freeze({
  pistol:[13,15,20,25,30,30,null,null], smg:[15,13,15,20,25,25,30,null],
  shotgun:[13,15,20,25,30,35,null,null], assault:[17,16,15,13,15,20,25,30],
  sniper:[30,25,25,20,15,16,17,20], bow:[15,13,15,17,20,22,null,null],
  grenade:[16,15,15,17,20,22,25,null], rocket:[17,16,15,15,20,20,25,30]
});
export const AUTOFIRE_DVS = Object.freeze({smg:[20,17,20,25,30,null,null,null],assault:[22,20,17,20,25,null,null,null]});

// At least two sixes among the dice actually rolled; damage multipliers add no dice.
export function criticalInjuryChance(damage) {
  const match=String(damage??'').match(/^\s*(\d+)\s*[Wd]6\b/i);
  if(!match)return null;
  const dice=Number(match[1]);
  return dice<2?0:1-(5/6)**dice-dice/6*(5/6)**(dice-1);
}

const plainStats={INT:'Intelligenz',REF:'Reflexe',GES:'Geschicklichkeit',TCH:'Technik',COO:'Coolness',WIL:'Willenskraft',GLK:'Glück',BEW:'Bewegung',KRA:'Körperkraft',EMP:'Empathie',SP:'Schutzwert',TP:'Trefferpunkte',HUM:'Menschlichkeit',DV:'Schwierigkeitsgrad',ROF:'Angriffe',Interface:'Schnittstelle',Maker:'Erfinder',Teamwork:'Teamführung',Operator:'Vermittler',Moto:'Fahrzeugmeisterschaft',Speedheal:'Schnellheilung',Stim:'Stimulans',Surge:'Wachmacher',Rapidetox:'Schnellentgiftung',Antibiotic:'Antibiotikum'};
export const cheatsheetGerman = value => germanNetText(localizeAttributeText(String(value).replace(/EMP-Granate/g,'Impulsgranate'))).replace(/Neural Link/g,'Neuralimplantat').replace(/Interface Plugs/g,'Schnittstellenbuchsen').replace(/\b(INT|REF|GES|TCH|COO|WIL|GLK|BEW|KRA|EMP|SP|TP|HUM|DV|ROF|Interface|Maker|Teamwork|Operator|Moto|Speedheal|Stim|Surge|Rapidetox|Antibiotic)\b/g,key=>plainStats[key]).replace(/Cyberware/g,'Implantate').replace(/Slugs/g,'Flintenlaufgeschosse');
const armorProtection = data => `Kopf / Körper ${data.armor.headSP} / ${data.armor.bodySP} (ohne Rüstung ${data.armor.cyberHeadSP ?? 0} / ${data.armor.cyberBodySP ?? 0})`;

export function cheatsheetWeaponRows(data) {
  const physical=data.attackOptions.flatMap(({item,options})=>{
    const profile=item.kind==='grenade'?'thrown':weaponProfile(item);
    const label=item.shortName??item.name;
    const key=item.autofirePenalty?'pistol':(item.baseWeaponId??item.id)==='sniper-rifle'?'sniper':(item.baseWeaponId??item.id)==='grenade-launcher'?'grenade':(item.baseWeaponId??item.id)==='rocket-launcher'?'rocket':profile==='single'?'pistol':profile;
    const aimed=options.find(mode=>mode.id==='aimed');
    const normalBase=aimed?aimed.base+8:options.find(mode=>['explosive','thrown'].includes(mode.id))?.base;
    const normal={id:item.id,name:`${label} / Normal`,mode:'normal',damage:item.damage,rof:item.rof,magazine:item.magazine??'-',capacity:item.magazineCount===2?`${item.magazine}x2`:item.magazine??'-',rounds:profile==='melee'?'-':1,base:normalBase,aimed:aimed?.base??'-',dvs:profile==='thrown'?[16,15,15,null,null,null,null,null]:SINGLE_SHOT_DVS[key]??null,melee:profile==='melee',reach:item.reach??2};
    const rows=[normal];
    if(aimed)rows.push({...normal,id:item.id+'.aimed',name:`${label} / Gezielt`,mode:'aimed',rof:1,base:aimed.base,aimed:'-'});
    for(const id of ['compensated','laser']){
      const mode=options.find(m=>m.id===id);
      if(mode)rows.push({...normal,id:item.id+'.'+id,name:`${label} / ${id==='laser'?'Laser':'Kompensator'}`,mode:id,base:mode.base,rounds:mode.rounds,aimed:'-'});
    }
    const auto=options.find(mode=>mode.id==='autofire');
    if(auto)rows.push({id:item.id+'.auto',name:`${label} / Dauerfeuer x${auto.maximum}`,mode:'auto',damage:'2W6 x'+auto.maximum+' max.',rof:1,magazine:'10*',capacity:item.magazineCount===2?`${item.magazine}x2`:item.magazine,rounds:10,base:auto.base,dvs:AUTOFIRE_DVS[profile]});
    const suppress=options.find(mode=>mode.id==='suppressive');
    if(suppress)rows.push({id:item.id+'.suppressive',name:`${label} / Unterdrücken`,mode:'suppressive',damage:'-',rof:1,magazine:'10*',capacity:item.magazineCount===2?`${item.magazine}x2`:item.magazine,rounds:10,base:suppress.base,dvs:null,suppressive:true});
    if(profile==='shotgun')rows.push({id:item.id+'.shell',name:'Schrotflinte / Schrotpatrone',mode:'shell',damage:'3W6',rof:1,magazine:'1*',capacity:item.magazineCount===2?`${item.magazine}x2`:item.magazine,rounds:1,base:normalBase,dvs:null,shell:true,shellPattern:options.find(m=>m.id==='shell')?.pattern});
    return rows;
  });
  const digital=(data.netWeapons??[]).map(e=>({id:e.definition.id,name:'(Net) '+e.definition.name,net:true,automatic:e.automatic,
    damage:e.damage.ordinary===e.damage.blackIce?e.damage.ordinary:e.damage.ordinary.replace('W6','')+'/'+e.damage.blackIce,
    rof:'-',magazine:'-',base:e.attackBase??'-',dvs:null,
    netNote:e.damage.ordinary===e.damage.blackIce?`${e.damage.ordinary} Integrität gegen Programme${e.automatic?' / selbstständiger Angriff':''}`:`${e.damage.ordinary} gegen gewöhnliche Programme / ${e.damage.blackIce} gegen Schwarzes ICE`}));
  return [...digital,...physical].map(row=>({...row,criticalChance:row.net?null:criticalInjuryChance(row.damage)}));
}

export function cheatsheetColumns(data) {
  return quickReferenceColumns(data).map(column=>column.map(([title,rows])=>[cheatsheetGerman(title),rows.map(cheatsheetGerman)]));
}

export function drawCombatCheatsheet(pdf,data,{font,rgb,text,referenceCards=null}) {
  const width=841.89,height=595.28,margin=22,gap=14;
  const columnWidth=(width-2*margin-2*gap)/3;
  const {bold,red,ink,pale}=pdfTheme(pdf,rgb);
  const rows=meleeAttackRows(data,cheatsheetWeaponRows(data)).map(row=>({...row,criticalChance:criticalInjuryChance(row.damage)}));
  const columns=meleeReferenceColumns(data),deferred=martialArtsReference(data);
  const rowHeight=rows.length>6?11.5:15;
  const tableBottom=height-108-rows.length*rowHeight;
  const contentTop=tableBottom-24;
  const planColumns=()=>{
    for(const size of [10,9.5,9,8.5]) {
      const groups=columns.map(column=>column.map(([title,paragraphs])=>({title,paragraphs:paragraphs.map(value=>richLines(value,font,bold,size,columnWidth-12,text))})));
      const bottoms=groups.map(cards=>contentTop-cards.reduce((sum,card)=>sum+24+card.paragraphs.reduce((total,lines)=>total+lines.length*size*1.2+5,0),0));
      if(Math.min(...bottoms)>=40)return {size,groups,bottoms};
      // Reflow whole cards before creating an overflow page for a single long column.
      const height=card=>24+card.paragraphs.reduce((total,lines)=>total+lines.length*size*1.2+5,0);
      const balanced=groups.map(group=>group.slice(0,1)),heights=balanced.map(group=>group.reduce((sum,card)=>sum+height(card),0));
      const rest=groups.flatMap((group,column)=>group.slice(1).map((card,index)=>({...card,preferred:column,order:column*100+index}))).sort((a,b)=>height(b)-height(a));
      let fits=true;
      for(const card of rest){
        const targets=heights.map((used,index)=>({used,index})).filter(t=>t.used+height(card)<=contentTop-40)
          .sort((a,b)=>(a.index===card.preferred?-1:0)-(b.index===card.preferred?-1:0)||a.used-b.used);
        if(!targets.length){fits=false;break;}
        balanced[targets[0].index].push(card);heights[targets[0].index]+=height(card);
      }
      if(fits&&Math.max(...heights)<=contentTop-40){
        for(const group of balanced){const anchor=group.shift();group.sort((a,b)=>a.order-b.order);if(anchor)group.unshift(anchor);}
        return {size,groups:balanced,bottoms:heights.map(used=>contentTop-used)};
      }
    }
    return null;
  };
  let plan=planColumns();
  while(!plan){
    const candidates=columns.map((column,index)=>({index,weight:column.reduce((sum,card)=>sum+card[1].join(' ').length,0)})).filter(c=>columns[c.index].length);
    const largest=candidates.sort((a,b)=>b.weight-a.weight)[0];
    if(!largest)throw new Error('Die Nahkampf-Tabelle ist zu groß für eine A4-Seite.');
    deferred.push(columns[largest.index].pop());
    plan=planColumns();
  }
  const page=pdf.addPage([width,height]);
  drawPdfHeader(page,'Cheatsheet 2',{font,bold,rgb,margin});
  const label=(value,x,y,size=8,f=font,color=ink)=>page.drawText(text(String(value)),{x,y,font:f,size,color});
  const fitted=(value,x,y,width,size=8,f=font,color=ink)=>{
    let valueText=text(String(value));
    while(valueText&&f.widthOfTextAtSize(valueText,size)>width)size-=.2;
    label(valueText,x,y,size,f,color);
  };

  fitted(`${data.name} / ${data.role} / Rang ${data.rank}`,181,height-29,width-205,11,bold);
  page.drawRectangle({x:margin,y:height-71,width:width-2*margin,height:30,color:pale});
  fitted(`Initiative ${data.derived.initiative} + 1W10    Bewegung ${data.attributes.MOVE.effective*2} m    Trefferpunkte ${data.campaign?(data.health.current+'/'+data.derived.hp):data.derived.hp}    ${armorProtection(data)}    Ausweichen ${skillBase(data,'evasion')} + 1W10`,margin+7,height-55,width-2*margin-14,9,bold);
  label(`Menschlichkeit ${data.humanity.current}/${data.humanity.maximum} / Empathie ${data.attributes.EMP.effective}    Rüstungsabzug -${data.armor.penalty} bereits enthalten; situative Boni extra.`,margin+7,height-66,8,font,rgb(.32,.38,.42));
  label('NAHKAMPF / WÜRFEL / RÜSTUNG · Krit. % je Schadenswurf nach Treffer.',margin,height-86,8.5,bold,red);
  const widths=[190,50,45,52,75,55,width-2*margin-467];
  const heads=['Waffe / Modus','Schaden','Krit. %','Angriffe','Würfel','Reichweite','Rüstung / Verteidigung'];
  page.drawRectangle({x:margin,y:height-108,width:width-2*margin,height:16,color:ink});
  let tx=margin;
  heads.forEach((head,index)=>{label(head,tx+3,height-103,7.5,bold,rgb(1,1,1));tx+=widths[index];});
  rows.forEach((row,index)=>{
    const y=height-108-rowHeight-index*rowHeight;
    if(index%2===0)page.drawRectangle({x:margin,y:y-2,width:width-2*margin,height:rowHeight,color:pale});
    const values=[row.name,row.damage,(row.criticalChance*100).toFixed(1).replace('.',',')+'%',row.rof,`${row.base}+1W10`,`${row.reach} m`,`${row.armor==='halb'?'Halbe Rüstung (aufrunden)':'Volle Rüstung'} / gegen Ausweichen`];
    tx=margin;
    values.forEach((value,index)=>{fitted(value,tx+3,y+2,widths[index]-5,8,index===4?bold:font);tx+=widths[index];});
  });
  const bounds=[];
  plan.groups.forEach((cards,index)=>{
    const x=margin+index*(columnWidth+gap);let y=contentTop;
    for(const card of cards){
      const top=y;
      page.drawRectangle({x,y:y-3,width:columnWidth,height:15,color:pale});
      page.drawText(card.title,{x:x+6,y,font:bold,size:9,color:red});y-=19;
      for(const lines of card.paragraphs){
        for(const runs of lines){let cursor=x+6;for(const run of runs){page.drawText(run.text,{x:cursor,y,font:run.font,size:plan.size,color:ink});cursor+=run.font.widthOfTextAtSize(run.text,plan.size);}y-=plan.size*1.2;}
        y-=5;
      }
      y-=5;bounds.push({title:card.title,top,bottom:y,column:index});
    }
  });
  page.drawText('Cyberpunk RED S. 169-178, 184 (menschlicher Schutzschild); Edgerunner Folio S. 5; RTG-Regelklärungen 1.3 S. 4.',{x:margin,y:18,font,size:7,color:ink});
  if(deferred.length)label('Weitere Regeln und deine Spezialmanöver: siehe zusätzliche Referenzseite.',margin,29,7,font);
  const references=referenceCards?(referenceCards.push(...deferred),{pages:[],layouts:[]}):drawReferencePages(pdf,data,deferred,{font,rgb,text});
  return {page,rows,references,layout:{fontSize:plan.size,bounds,tableBottom}};
}

const skillBase=(data,id)=>data.skills.find(entry=>entry.id===id)?.base??0;

// Prefer one A4 page; complete excess rule cards go to the appended reference.
export function drawCheatsheet(pdf,data,{font,rgb,text,preferPortrait=false,compactOverride=false,referenceCards=null,columnsOverride=null,spilledCards=[]}) {
  const rows=cheatsheetWeaponRows(data).filter(row=>!row.melee),columns=columnsOverride??cheatsheetColumns(data);
  // Very large inventories retain aimed values in a column; suppressive rules stay below.
  const compactModes=compactOverride||rows.length>26;
  const tableRows=compactModes?rows.filter(row=>!['aimed','suppressive'].includes(row.mode)):rows;
  const portrait=preferPortrait||tableRows.length>10||(data.netPrograms?.length??0)>8;
  const width=portrait?595.28:841.89,height=portrait?841.89:595.28,columnCount=portrait?2:3;
  const margin=22,gap=12,colWidth=(width-2*margin-(columnCount-1)*gap)/columnCount;
  const {bold,ink,muted,red,pale}=pdfTheme(pdf,rgb);
  const rowHeight=tableRows.length>8?11.5:15;
  const tableBottom=height-108-Math.max(1,tableRows.length)*rowHeight;
  const top=tableBottom-19,available=top-44;
  let plan;
  for(const {size,overhead} of [9.2,9,8.8,8.6].flatMap(size=>[{size,overhead:19},{size,overhead:15}])) {
    const lineHeight=size*1.15,paragraphGap=1.5;
    const cards=columns.flatMap((column,originalColumn)=>column.map(([title,paras],index)=>{
      const equipmentCard=/SCHUTZPROGRAMME|DECK \/|DEIN SCHWARZES/.test(title);
      const preferred=(equipmentCard?2:originalColumn)%columnCount,isAnchor=index===0&&originalColumn<columnCount;
      const wrapped=paras.map(p=>richLines(p,font,bold,size,colWidth-12,text));
      return {title,wrapped,preferred,index,isAnchor,height:overhead+wrapped.reduce((sum,lines)=>sum+lines.length*lineHeight+paragraphGap,0),order:originalColumn*100+index};
    }));
    const groups=Array.from({length:columnCount},()=>[]),heights=Array(columnCount).fill(0);
    // Keep the main action, role and wound cards at the top of their usual columns.
    const anchors=cards.filter(c=>c.isAnchor);
    for(const card of anchors){groups[card.preferred].push(card);heights[card.preferred]+=card.height;}
    const rest=cards.filter(c=>!c.isAnchor).sort((a,b)=>b.height-a.height);
    if(cards.reduce((sum,c)=>sum+c.height,0)>available*columnCount)continue;
    let attempts=0;
    const assign=index=>{
      if(++attempts>20000)return false;
      if(index===rest.length)return true;
      const card=rest[index];
      const choices=groups.map((_,i)=>i).sort((a,b)=>(heights[a]+(a===card.preferred?0:1000))-(heights[b]+(b===card.preferred?0:1000)));
      for(const target of choices){
        if(heights[target]+card.height>available)continue;
        groups[target].push(card);heights[target]+=card.height;
        if(assign(index+1))return true;
        groups[target].pop();heights[target]-=card.height;
      }return false;
    };
    if(Math.max(...heights)<=available&&assign(0)){
      groups.forEach(group=>group.sort((a,b)=>a.isAnchor?-1:b.isAnchor?1:a.order-b.order));
      plan={groups,size,lineHeight,paragraphGap,heights,titleSpace:overhead===15?14:15,cardGap:overhead===15?1:4};break;
    }
  }
  if(!plan&&!portrait)return drawCheatsheet(pdf,data,{font,rgb,text,preferPortrait:true,compactOverride,referenceCards,columnsOverride,spilledCards});
  if(!plan&&!compactModes)return drawCheatsheet(pdf,data,{font,rgb,text,preferPortrait:true,compactOverride:true,referenceCards,columnsOverride,spilledCards});
  if(!plan){
    const next=columns.map(column=>[...column]);
    const choices=next.flatMap((column,c)=>column.map((card,index)=>({c,index,card,weight:card[1].join(' ').length})))
      .sort((a,b)=>(a.index===0)-(b.index===0)||b.weight-a.weight);
    const move=choices[0];
    if(!move)throw new Error('Die Fernkampf-Tabelle ist zu groß für eine A4-Seite.');
    next[move.c].splice(move.index,1);
    return drawCheatsheet(pdf,data,{font,rgb,text,preferPortrait:true,compactOverride:true,referenceCards,columnsOverride:next,spilledCards:[...spilledCards,move.card]});
  }
  const page=pdf.addPage([width,height]);
  const line=(value,x,y,size=9,color=ink,f=font)=>page.drawText(text(value),{x,y,size,font:f,color});
  const oneLine=(value,x,y,w,size=8,color=ink,f=font)=>{
    let label=text(value);if(f.widthOfTextAtSize(label,size)>w){while(label&&f.widthOfTextAtSize(label+'...',size)>w)label=label.slice(0,-1);label+='...';}
    line(label,x,y,size,color,f);
  };
  drawPdfHeader(page,'Cheatsheet 1',{font,bold,rgb,margin});
  oneLine(`${data.name} / ${data.role} / Rang ${data.rank}`,181,height-29,width-205,11,ink,bold);
  page.drawRectangle({x:margin,y:height-(portrait?77:71),width:width-2*margin,height:portrait?40:30,color:pale});
  const vitals=`Initiative ${data.derived.initiative} + 1W10    Bewegung ${data.attributes.MOVE.effective*2} m    Trefferpunkte ${data.campaign?(data.health.current+'/'+data.derived.hp):data.derived.hp}`;
  const defense=`${armorProtection(data)}    Ausweichen ${data.skills.find(s=>s.id==='evasion')?.base??0} + 1W10`;
  const humanity=`Menschlichkeit ${data.humanity.current}/${data.humanity.maximum} / Empathie ${data.attributes.EMP.effective}`;
  const header = portrait?vitals:vitals+'    '+defense;
  const headerSize=Math.min(9,(width-2*margin-14)/bold.widthOfTextAtSize(text(header),1));
  line(header,margin+7,height-(portrait?48:55),headerSize,ink,bold);
  if(portrait)line(defense,margin+7,height-59,8,muted);
  line(humanity+`    Rüstungsabzug -${data.armor.penalty} bereits enthalten${portrait?'.':'; situative Boni extra.'}`,margin+7,height-(portrait?70:66),8,muted);
  line('FERNKAMPF / WÜRFEL / DISTANZ (m) · Krit. % je Schadenswurf nach Treffer; NET: nicht anwendbar.',margin,height-86,8.5,red,bold);
  const factor=(width-2*margin)/794;
  const widths=portrait?[110,35,32,28,55,45,...Array(8).fill((width-2*margin-305)/8)]:[125,40,36,50,60,43,...Array(8).fill(55)].map(n=>n*factor);
  const heads=['Waffe / Modus','Schaden','Krit. %',portrait?'A/M':'Angr./Mag.','Würfel',compactModes?'Gezielt':'Schuss',...RANGE_BANDS.map(range=>portrait?range.replace(' m',''):range)];
  let x=margin;
  page.drawRectangle({x:margin,y:height-108,width:width-2*margin,height:16,color:ink});
  heads.forEach((head,i)=>{
    const size=Math.min(i<6?(portrait?6.8:7.5):7.1,(widths[i]-5)/bold.widthOfTextAtSize(text(head),1));
    oneLine(head,x+3,height-103,widths[i]-5,size,rgb(1,1,1),bold);x+=widths[i];
  });
  const actualRows=tableRows.length?tableRows:[{name:'Keine Fernkampfwaffe',damage:'-',rof:'-',magazine:'-',base:'-',dvs:null}];
  actualRows.forEach((row,index)=>{
    const y=height-108-rowHeight-index*rowHeight;
    if(index%2===0)page.drawRectangle({x:margin,y:y-2,width:width-2*margin,height:rowHeight,color:pale});
    let rowName=compactModes?row.name.replace(' / Normal',''):row.name;
    if(portrait)rowName=rowName.replace('Schwere Maschinenpistole','Schwere MP').replace('Maschinenpistole','MP').replace('/ Dauerfeuer','/ Dauer').replace('Schrotflinte / Schrotpatrone','Schrotflinte / Schrot');
    const magazine=compactModes?row.magazine:row.capacity??row.magazine;
    const damage=row.mode==='auto'?'2W6 x':row.damage;
    const chance=Number.isFinite(row.criticalChance)?(row.criticalChance*100).toFixed(1).replace('.',',')+'%':'-';
    const values=[rowName,damage,chance,`${row.rof}/${magazine}`,Number.isFinite(row.base)?`${row.base}+1W10`:'-',compactModes?(Number.isFinite(row.aimed)?`${row.aimed}+1W10`:'-'):row.rounds??'-',...(row.melee||row.shell||row.net||row.suppressive?Array(8).fill(''):(row.dvs??Array(8).fill(null)).map(v=>v??'-'))];
    x=margin;values.forEach((value,i)=>{oneLine(String(value),x+3,y+2,widths[i]-5,8,ink,i===4||i===5?bold:font);x+=widths[i];});
    const note=row.net?row.netNote:row.suppressive?'Bis 25 m / Willenskraft + Konzentration + 1W10; kein Schaden':row.melee?`Bis ${row.reach} m / Ziel: GES + Ausweichen + Mod. + 1W10`:row.shell?'Schwierigkeit 13 / '+(row.shellPattern??'6 x 6 m direkt vor dir'):null;
    if(note)oneLine(note,margin+widths.slice(0,6).reduce((a,b)=>a+b,0)+3,y+2,widths.slice(6).reduce((a,b)=>a+b,0)-5,8,muted);
  });
  const bounds=[];
  plan.groups.forEach((cards,index)=>{
    const cx=margin+index*(colWidth+gap);let y=top;
    for(const card of cards){
      const cardTop=y;
      page.drawRectangle({x:cx,y:y-3,width:colWidth,height:13,color:pale});
      oneLine(card.title.toUpperCase(),cx+6,y+1,colWidth-12,8.1,red,bold);y-=plan.titleSpace;
      for(const lines of card.wrapped){
        for(const runs of lines){let rx=cx+6;for(const run of runs){line(run.text,rx,y,plan.size,ink,run.font);rx+=run.font.widthOfTextAtSize(run.text,plan.size);}y-=plan.lineHeight;}
        y-=plan.paragraphGap;
      }
      y-=plan.cardGap;bounds.push({title:card.title,column:index,top:cardTop,bottom:y});
    }
  });
  line(compactModes?'Würfel vollständig; Gezielt enthält -8. A/M = Angriffe/Aktion / Magazin; * = Verbrauch. MP = Maschinenpistole.':'Würfel vollständig angegeben. Gezielt enthält -8. A/M = Angriffe/Aktion / Magazin; Schuss = Verbrauch je Angriff. MP = Maschinenpistole.',margin,29,portrait?6.6:7,muted);
  line(spilledCards.length?'Weitere Regelblöcke: siehe zusätzliche Referenzseite. Quellen: Cyberpunk RED S. 129, 144-188, 196-208, 222; RTG FAQ 1.3.':'Regeln: Cyberpunk RED S. 129, 144-188, 196-208, 222; RTG-Regelklärungen 1.3. Waffenvarianten: Projekt-Hausregeln.',margin,18,6.6,muted);
  const references=referenceCards?(referenceCards.push(...spilledCards),{pages:[],layouts:[]}):drawReferencePages(pdf,data,spilledCards,{font,rgb,text});
  return {rows,page,references,layout:{fontSize:plan.size,bounds,width,height,compactModes,tableRows:tableRows.length}};
}
