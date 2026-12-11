import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PDFDocument,PDFPage,rgb} from '../vendor/pdf-lib/pdf-lib.esm.min.js';
import fontkit from '../vendor/fontkit/fontkit.es.min.js';
import {fontBytes,templateBytes,rules,completeCharacter} from './helpers/pdf-fixture.mjs';
import {ENEMY_TYPES,generateEnemyPawns} from '../js/enemy-pawns.js';
import {generateCharacterSheet} from '../js/pdf-character.js';
import {drawReferencePages} from '../js/pdf-reference-pages.js';
import {pdfColors} from '../js/pdf-theme.js';

async function captureDraws(fn){
 const original=PDFPage.prototype.drawText,originalLine=PDFPage.prototype.drawLine,draws=[],lines=[];
 PDFPage.prototype.drawText=function(value,options){draws.push({value,options,width:this.getWidth(),page:this});return original.call(this,value,options);};
 PDFPage.prototype.drawLine=function(options){lines.push({options,page:this});return originalLine.call(this,options);};
 try{return {result:await fn(),draws,lines};}finally{PDFPage.prototype.drawText=original;PDFPage.prototype.drawLine=originalLine;}
}
const footers=draws=>draws.filter(d=>/^\d+ \/ \d+ - RED\/\/BUILDER$/.test(d.value));
function verifyFooters(draws,count){
 assert.deepEqual(footers(draws).map(d=>d.value),Array.from({length:count},(_,i)=>`${i+1} / ${count} - RED//BUILDER`));
 for(const {options:o,width,value} of footers(draws)){
  assert.equal(o.size,6.5);assert.ok(o.y>=5*72/25.4);assert.ok(Math.abs(o.x+o.font.widthOfTextAtSize(value,o.size)-(width-22))<.01);
  assert.deepEqual(o.color,pdfColors(rgb).muted);
 }
}

test('Alle 16 Seiten des Gegnerexports einschließlich Werteblättern tragen die wirkliche Gesamtseitenzahl',async()=>{
 const portraitBytes=Object.fromEntries(await Promise.all(ENEMY_TYPES.map(async type=>[type.portraits[0],await readFile(new URL('../'+type.portraits[0],import.meta.url))])));
 const options={fontBytes,portraitBytes,equipmentRules:rules.equipmentRules,skillRules:rules.skillRules,cyberwareRules:rules.cyberwareRules};
 const {result,draws}=await captureDraws(()=>generateEnemyPawns(Object.fromEntries(ENEMY_TYPES.map(t=>[t.id,1])),options));
 const pdf=await PDFDocument.load(result.bytes);assert.equal(pdf.getPageCount(),16);verifyFooters(draws,16);
 assert.equal(draws.filter(d=>d.value==='GEGNERWERTE').length,14);
 assert.equal(draws.filter(d=>d.value==='GEGNERFIGUREN').length,2);
 for(const d of draws.filter(d=>['GEGNERWERTE','GEGNERFIGUREN'].includes(d.value)))assert.deepEqual(d.options.color,pdfColors(rgb).red);
 assert.ok(draws.filter(d=>d.value.startsWith('100 %')).every(d=>!d.value.includes('1 / 2')&&!d.value.includes('2 / 2')));
 const pawnOnly=await captureDraws(()=>generateEnemyPawns({boostganger:1},{...options,includeStats:false}));verifyFooters(pawnOnly.draws,1);
});

test('Charakterbogen und Cheatsheets haben dieselbe Fußzeile wie der Gegnerexport',async()=>{
 const {result,draws,lines}=await captureDraws(()=>generateCharacterSheet(completeCharacter(),rules,{fontBytes,templateBytes}));
 const pdf=await PDFDocument.load(result.bytes);verifyFooters(draws,pdf.getPageCount());
 const headings=draws.filter(d=>['Cheatsheet 1','Cheatsheet 2','PAPIERFIGUR'].includes(d.value));assert.equal(headings.length,3);
 for(const d of headings)assert.deepEqual(d.options.color,pdfColors(rgb).red);
 const footer=footers(draws)[2],cutout=lines.filter(line=>line.page===footer.page);
 assert.ok(Math.min(...cutout.flatMap(line=>[line.options.start.y,line.options.end.y]))>footer.options.y+footer.options.size+4,'Figur und Fußzeile überlappen sich nicht.');
});

test('Referenzkarten nutzen fette Abschnittstitel; Sonderzeichen eigener Stilnamen bleiben exportierbar',async()=>{
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);const font=await pdf.embedFont(fontBytes);
 const {draws}=await captureDraws(async()=>drawReferencePages(pdf,{name:'Audit',role:'Solo',rank:4},[['KAMPFKUNST / Karate',['Regeltext']],['KAMPFKUNST / Ω',['Weiterer Regeltext']]],{font,rgb,text:x=>String(x)}));
 const title=draws.find(d=>d.value==='KAMPFKUNST '||d.value==='KAMPFKUNST / Karate'||d.value.startsWith('KAMPFKUNST'));
 assert.ok(title.options.font.name.includes('Bold'));
 assert.ok(draws.some(d=>d.value.includes('Ω')));
 const heading=draws.find(d=>d.value==='Referenz 1');assert.equal(heading.options.size,23);assert.deepEqual(heading.options.color,pdfColors(rgb).red);
 await pdf.save();
});
