const themes=new WeakMap();
export const pdfColors=rgb=>({ink:rgb(.08,.12,.16),red:rgb(.7,.08,.12),pale:rgb(.94,.96,.96),muted:rgb(.32,.38,.42),white:rgb(1,1,1)});

export function pdfTheme(pdf,rgb){
 if(!themes.has(pdf))themes.set(pdf,{
  bold:pdf.embedStandardFont('Helvetica-Bold'),
  ...pdfColors(rgb)
 });
 return themes.get(pdf);
}

export function drawPdfHeader(page,title,{font,bold,rgb,margin=22,compact=false}){
 const height=page.getHeight(),{red}=pdfColors(rgb);
 page.drawRectangle({x:0,y:height-5,width:page.getWidth(),height:5,color:red});
 page.drawText(title,{x:margin,y:height-(compact?20:32),size:compact?11:23,font:bold??font,color:red});
}

export function numberPdfPages(pdf,{font,rgb}){
 const pages=pdf.getPages(),size=6.5,color=pdfColors(rgb).muted;
 pages.forEach((page,index)=>{
  const label=`${index+1} / ${pages.length} - RED//BUILDER`;
  page.drawText(label,{x:page.getWidth()-22-font.widthOfTextAtSize(label,size),y:16,size,font,color});
 });
}
