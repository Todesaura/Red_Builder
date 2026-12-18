import {validateNetArchitecture,netArchitectureIssues,architectureDiagram,NET_TYPES,NET_DIFFICULTIES,netFilename} from './net-architecture.js?v=nethostile1';
import {netReferenceCards,netFloorSummary} from './net-architecture-reference.js?v=nethostile1';
import {pdfTheme,drawPdfHeader,numberPdfPages} from './pdf-theme.js?v=pdftheme1';
import {drawReferencePages} from './pdf-reference-pages.js?v=nethostile1';
import {loadPdfAsset,FONT_URL,wrapPdfText} from './pdf-character.js?v=pdftheme1';
import {netActions} from './net-hostile-runner.js?v=nethostile1';

export async function generateNetArchitecturePdf(architecture,rules,options={}){
 const a=validateNetArchitecture(architecture,rules),issues=netArchitectureIssues(a);
 if(issues.errors.length)throw Error(issues.errors.join(' '));
 const [{PDFDocument,rgb},{default:fontkit},fontBytes]=await Promise.all([
  import('../vendor/pdf-lib/pdf-lib.esm.min.js'),import('../vendor/fontkit/fontkit.es.min.js'),options.fontBytes??loadPdfAsset(FONT_URL)
 ]);
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);const font=await pdf.embedFont(fontBytes,{subset:true});
 const {bold,ink,red,pale,muted,white}=pdfTheme(pdf,rgb),supported=new Set(font.getCharacterSet());
 const text=value=>String(value??'').normalize('NFC').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').replace(/./gu,char=>supported.has(char.codePointAt(0))?char:`[U+${char.codePointAt(0).toString(16).toUpperCase()}]`);
 const page=pdf.addPage([595.28,841.89]),height=page.getHeight(),margin=26;
 drawPdfHeader(page,'NET-ARCHITEKTUR',{font,bold,rgb,margin});
 const name=a.name.trim()||'Unbenannte Architektur';
 let cursor=height-54;
 for(const line of wrapPdfText(text(name),font,12,543)){page.drawText(line,{x:margin,y:cursor,font,size:12,color:ink});cursor-=14;}
 cursor-=4;
 page.drawText(`${a.floors.length} Stockwerke | ${NET_DIFFICULTIES[a.difficulty]?.name??'Eigener Aufbau'} | ${issues.controls} Kontrollknoten | ${issues.demons} ${issues.demons===1?'Dämon':'Dämonen'}`,{x:margin,y:cursor,font,size:9,color:muted});cursor-=17;
 for(const value of [`Zugang: ${a.access.trim()||'nicht festgelegt'}`,`Auftrag: ${a.objective.trim()||'nicht festgelegt'}`]){
  for(const line of wrapPdfText(text(value),font,9,543)){page.drawText(line,{x:margin,y:cursor,font,size:9,color:ink});cursor-=11;}
  cursor-=3;
 }
 if(a.hostile.enabled){
  const h=a.hostile,value=`Aktiver Gegner: ${h.name.trim()||'Netrunner'} | Start ${a.floors.findIndex(f=>f.id===h.startFloorId)+1} | Schnittstelle ${h.interface} / ${netActions(h.interface)} NET-Aktionen | ${h.controls.length} besetzte Knoten`;
  for(const line of wrapPdfText(text(value),font,9,543)){page.drawText(line,{x:margin,y:cursor,font,size:9,color:red});cursor-=11;}
  cursor-=3;
 }
 page.drawText('GEHEIMER SL-PLAN', {x:margin,y:cursor,font:bold,size:9,color:red});cursor-=16;
 const diagramRows=architectureDiagram(a),step=Math.min(34,(cursor-82)/diagramRows.length);
 if(step<27)throw Error('Bitte Zugang und Auftrag für die einseitige Übersicht kürzen.');
 const rowHeight=Math.min(27,step-4);
 const rows=diagramRows.map((row,index)=>({...row,height:rowHeight,top:cursor-index*step})),positions=new Map(rows.map(row=>[row.floor.id,row]));
 const bottomIds=new Set(issues.bottom.map(r=>r.floor.id));
 for(const row of positions.values())if(row.floor.parentId){
  const parent=positions.get(row.floor.parentId),x=parent.x+3,y=row.top-row.height/2;
  page.drawLine({start:{x,y:parent.top-parent.height},end:{x,y},thickness:1,color:muted});
  page.drawLine({start:{x,y},end:{x:row.x,y},thickness:1,color:muted});
 }
 function bounded(value,x,y,width,size=9,face=font,color=ink){
  const content=text(value);let display=content;
  while(display&&face.widthOfTextAtSize(display,size)>width)display=display.slice(0,-1);
  if(display!==content){while(display&&face.widthOfTextAtSize(display+'…',size)>width)display=display.slice(0,-1);display+='…';}
  page.drawText(display,{x,y,font:face,size,color});
 }
 for(const row of positions.values()){
  const f=row.floor,y=row.top-row.height;
  page.drawRectangle({x:row.x,y,width:row.width,height:row.height,color:pale});
  page.drawRectangle({x:row.x,y,width:24,height:row.height,color:f.type==='ice'?ink:red});
  page.drawText(String(row.number),{x:row.x+5,y:y+row.height/2-3,font:bold,size:10,color:white});
  bounded(`${NET_TYPES[f.type]}${f.label.trim()?' / '+f.label:''}`,row.x+31,y+row.height-11,row.width-40,9);
  const marker=(a.hostile.enabled&&a.hostile.startFloorId===f.id?'NETRUNNER HIER | ':'')+(a.virus.enabled&&a.virus.targetId===f.id?'VIRUS-ZIEL | ':bottomIds.has(f.id)?'Unterster Punkt | ':'');
  bounded(marker+netFloorSummary(f,rules,a),row.x+31,y+3,row.width-40,8,font,muted);
 }
 page.drawText('Kampf- und Stockwerk-Abläufe auf den Folgeseiten.',{x:margin,y:61,font,size:8,color:ink});
 page.drawText('Einrückung = digitale Tiefe; Nummer = Ablaufhilfe. Kurze Seitenäste sind nicht der tiefste Punkt.',{x:margin,y:46,font,size:8,color:muted});
 const references=drawReferencePages(pdf,{name},netReferenceCards(a,rules),{font,rgb,text,titlePrefix:'NET-ABLAUF',subtitle:name,paragraphGap:6,keepParagraphs:true,fillGaps:true,source:'Cyberpunk RED S. 196-217, 372; RTG FAQ 1.3 / Regelklärungen. Zufall: eigene Vorlagen.'});
 numberPdfPages(pdf,{font,rgb});pdf.setTitle(name+' - NET-Architektur');pdf.setAuthor('RED//BUILDER');pdf.setSubject('Geheimer Spielleiterplan mit Stockwerk-Erklärungen');
 return {bytes:await pdf.save(),filename:netFilename(name),diagram:rows,referenceLayouts:references.layouts};
}

export async function downloadNetArchitecturePdf(a,rules){
 const result=await generateNetArchitecturePdf(a,rules),url=URL.createObjectURL(new Blob([result.bytes],{type:'application/pdf'}));
 const link=document.createElement('a');link.href=url;link.download=result.filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);return result.filename;
}
