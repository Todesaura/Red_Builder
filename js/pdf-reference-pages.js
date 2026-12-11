import {pdfTheme,drawPdfHeader} from './pdf-theme.js?v=pdftheme1';
// Shared wrapping and overflow pages. Rule text is never discarded to fit a page.
const characterSets=new WeakMap();
const supports=(font,value)=>{
  if(!characterSets.has(font))characterSets.set(font,new Set(font.getCharacterSet()));
  const set=characterSets.get(font);
  return [...value].every(char=>/\s/.test(char)||set.has(char.codePointAt(0)));
};
export function richLines(value,font,bold,size,width,text){
  const runs=[];
  String(value).split(/(\*\*.*?\*\*)/g).forEach(part=>{
    const strong=part.startsWith('**'),label=text(strong?part.slice(2,-2):part);
    const runFont=strong&&supports(bold,label)?bold:font;
    for(const word of label.match(/-?\d+ \+ 1W10\s*|\S+\s*|\s+/g)??[]){
      if(/^[.,;:!?)]/.test(word)&&runs.length&&!/\s$/.test(runs.at(-1).text))runs.at(-1).text+=word;
      else runs.push({text:word,font:runFont});
    }
  });
  const lines=[];let line=[],used=0;
  for(const run of runs){
    const parts=[];
    if(run.font.widthOfTextAtSize(run.text,size)<=width)parts.push(run.text);
    else{
      let part='';
      for(const char of run.text){
        if(part&&run.font.widthOfTextAtSize(part+char,size)>width){parts.push(part);part='';}
        part+=char;
      }
      if(part)parts.push(part);
    }
    for(let i=0;i<parts.length;i++){
      let value=parts[i];
      if(used+run.font.widthOfTextAtSize(value,size)>width&&line.length){lines.push(line);line=[];used=0;value=value.trimStart();}
      line.push({text:value,font:run.font});used+=run.font.widthOfTextAtSize(value,size);
      if(i<parts.length-1){lines.push(line);line=[];used=0;}
    }
  }
  if(line.length)lines.push(line);
  return lines;
}

export function drawReferencePages(pdf,data,cards,{font,rgb,text,titlePrefix='Referenz',subtitle,paragraphGap=12,keepParagraphs=false,fillGaps=false,source='Regeln: Cyberpunk RED S. 149-150, 178-180; weitere Quellen auf den Cheatsheets.'}){
  if(!cards.length)return {pages:[],layouts:[]};
  const width=595.28,height=841.89,margin=26,gap=18,bottom=44,top=height-86;
  const colWidth=(width-2*margin-gap)/2,size=9.5,lineHeight=12;
  const {bold,ink,red,pale}=pdfTheme(pdf,rgb);
  const pages=[],layouts=[];let page,column=0,y=top,bounds;
  function nextPage(){
    page=pdf.addPage([width,height]);pages.push(page);bounds=[];layouts.push({fontSize:size,bounds,width,height});column=0;y=top;
    drawPdfHeader(page,text(`${titlePrefix} ${pages.length}`),{font,bold,rgb,margin});
    const heading=richLines(subtitle??`${data.name} / ${data.role} / Rang ${data.rank}`,font,font,10,width-2*margin,text).slice(0,2);
    heading.forEach((runs,i)=>page.drawText(runs.map(r=>r.text).join(''),{x:margin,y:height-53-i*12,font,size:10,color:ink}));
    page.drawText(source,{x:margin,y:20,font,size:6.7,color:ink});
  }
  function advance(){if(column===0){column=1;y=top;}else nextPage();}
  nextPage();
  const queue=cards.map(([title,paragraphs])=>{
    const lines=[],paragraphLengths=new Map();
    paragraphs.forEach((p,index)=>{if(index)lines.push(null);const wrapped=richLines(p,font,bold,size,colWidth-12,text);paragraphLengths.set(lines.length,wrapped.length);lines.push(...wrapped);});
    const titleLines=richLines('**'+title+'**',font,bold,9,colWidth-12,text);
    const titleHeight=titleLines.length*11+8,totalHeight=titleHeight+6+lines.reduce((height,line)=>height+(line===null?paragraphGap:lineHeight),0)+10;
    return {title,lines,paragraphLengths,titleLines,totalHeight};
  });
  while(queue.length){
    let index=0;
    if(fillGaps&&queue[0].totalHeight<=top-bottom&&y-queue[0].totalHeight<bottom){
      const fitting=queue.findIndex((card,i)=>i>0&&y-card.totalHeight>=bottom);
      if(fitting>0)index=fitting;
    }
    const {title,lines,paragraphLengths,titleLines,totalHeight}=queue.splice(index,1)[0];
    if(totalHeight<=top-bottom&&y-totalHeight<bottom)advance();
    let offset=0,continued=false;
    do{
      const heading=continued?richLines('**'+title+' (Forts.)**',font,bold,9,colWidth-12,text):titleLines;
      const headingHeight=heading.length*11+8;
      if(y-headingHeight-6-lineHeight-10<bottom)advance();
      const x=margin+column*(colWidth+gap),cardTop=y;
      page.drawRectangle({x,y:y-headingHeight+4,width:colWidth,height:headingHeight,color:pale});
      heading.forEach((runs,i)=>{
        let cursor=x+6;
        for(const run of runs){page.drawText(run.text,{x:cursor,y:y-10-i*11,font:run.font,size:9,color:red});cursor+=run.font.widthOfTextAtSize(run.text,9);}
      });
      y-=headingHeight+6;
      while(offset<lines.length&&y-(lines[offset]===null?paragraphGap:lineHeight)-10>=bottom){
        const paragraphHeight=(paragraphLengths.get(offset)??0)*lineHeight;
        if(keepParagraphs&&paragraphHeight<=top-bottom-headingHeight-16&&y-paragraphHeight-10<bottom)break;
        const runs=lines[offset++];let cursor=x+6;
        for(const run of runs??[]){page.drawText(run.text,{x:cursor,y,font:run.font,size,color:ink});cursor+=run.font.widthOfTextAtSize(run.text,size);}
        y-=runs===null?paragraphGap:lineHeight;
      }
      y-=10;bounds.push({title,column,top:cardTop,bottom:y});
      if(offset<lines.length){advance();continued=true;}
    }while(offset<lines.length);
  }
  return {pages,layouts};
}
