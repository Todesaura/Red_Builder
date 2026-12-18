import {enemyProfileData} from './enemy-profiles.js?v=enemies5';
import {wrapPdfText} from './pdf-character.js?v=pdftheme1';
import {pdfColors} from './pdf-theme.js?v=pdftheme1';

export function groupEnemyPawns(pawns){
 const groups=new Map();
 for(const pawn of pawns){if(!groups.has(pawn.id))groups.set(pawn.id,[]);groups.get(pawn.id).push(pawn);}
 return [...groups.values()];
}

function trackerRows(pawns,data,font,width){
 const guns=data.weapons.filter(entry=>!entry.melee);
 const ammo=data.machine||!guns.length?'':guns.map(entry=>`${entry.primary?'Hauptwaffe':'Ersatzwaffe'}: Magazin ____ / ${entry.loadedAmmo.rounds}, Reserve ____ / ${entry.reserve.rounds}`).join(' | ');
 const ammoLines=ammo?wrapPdfText(ammo,font,7.5,width-26):[];
 return pawns.map(pawn=>({number:pawn.number,portrait:pawn.portrait,
  text:data.machine
   ?`${pawn.number}: Struktur-TP: ____ / ${data.structure}    Panzerung: ____ / ${data.sp}    ${data.melee?'':'Munition: ____ / '+data.weapon.magazine+'    '}Initiative: ____`
   :`${pawn.number}: TP: ____ / ${data.derived.hp}    Kopf-SP: ____ / ${data.armor.headSP}    Körper-SP: ____ / ${data.armor.bodySP}    Initiative: ____`,
  ammoLines,height:ammoLines.length?11*(1+ammoLines.length):18
 }));
}

// A profile is printed once. Overflow consists solely of further numbered status rows.
export function planEnemyStatSheets(pawns,rules,font){
 const sections=[],width=547.28,pageTop=812,pageBottom=24,gap=12;
 let pageIndex=0,top=pageTop;
 const nextPage=()=>{pageIndex++;top=pageTop;};
 for(const group of groupEnemyPawns(pawns)){
  const first=group[0],pawn={...first,count:group.length,lastNumber:group.at(-1).number},data=enemyProfileData(first.id,rules);
  const rows=trackerRows(group,data,font,width),rowHeight=rows[0].height,baseHeight=382+Math.max(0,rowHeight-22);
  const fullHeight=baseHeight+(rows.length-1)*rowHeight;
  if(top<pageTop&&top-fullHeight<pageBottom)nextPage();
  const count=Math.min(rows.length,1+Math.floor((top-pageBottom-baseHeight)/rowHeight));
  if(count<1)throw Error('Das Gegnerprofil passt nicht auf eine A4-Seite.');
  const height=baseHeight+(count-1)*rowHeight,profilePageIndex=pageIndex;
  sections.push({kind:'profile',pawn,data,numbers:group.map(p=>p.number),rows:rows.slice(0,count),pageIndex,profilePageIndex,x:24,top,width,bottom:top-height});
  top-=height+gap;
  let offset=count;
  while(offset<rows.length){
   nextPage();
   const amount=Math.min(rows.length-offset,Math.floor((top-pageBottom-68)/rowHeight));
   if(amount<1)throw Error('Die Statuszeilen passen nicht auf eine A4-Seite.');
   const height=68+amount*rowHeight;
   sections.push({kind:'continuation',pawn,data,rows:rows.slice(offset,offset+amount),pageIndex,profilePageIndex,x:24,top,width,bottom:top-height});
   offset+=amount;top-=height+gap;
  }
 }
 return sections;
}

export function drawEnemyTrackers(page,rows,{x,y,width,font,bold,rgb}){
 const {ink,pale}=pdfColors(rgb),bounds=[];
 for(const [index,row] of rows.entries()){
  const top=y+10,bottom=y-row.height+10;
  if(index%2===0)page.drawRectangle({x:x+8,y:bottom,width:width-16,height:row.height,color:pale});
  page.drawText(row.text,{x:x+13,y,font:bold,size:9,color:ink});
  row.ammoLines.forEach((line,i)=>page.drawText(line,{x:x+13,y:y-11*(i+1),font,size:7.5,color:ink}));
  bounds.push({number:row.number,portrait:row.portrait,top,bottom});y-=row.height;
 }
 return bounds;
}

export function drawEnemyTrackerContinuation(page,section,profilePage,{font,bold,rgb}){
 const {pawn,rows,x,top,width,bottom}=section,{ink,red}=pdfColors(rgb);
 page.drawRectangle({x,y:bottom,width,height:top-bottom,borderColor:rgb(.72,.76,.78),borderWidth:.6});
 page.drawText(pawn.name+' - weitere Statuszeilen',{x:x+13,y:top-23,font:bold,size:14,color:red});
 page.drawText(`Gemeinsames Werteprofil auf Seite ${profilePage}. Nummern wie auf den Gegnerfiguren.`,{x:x+13,y:top-40,font,size:9,color:ink});
 return drawEnemyTrackers(page,rows,{x,y:top-60,width,font,bold,rgb});
}
