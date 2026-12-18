import {pdfTheme,drawPdfHeader,numberPdfPages} from './pdf-theme.js?v=pdftheme1';
import {drawPawn, PAWN_HEIGHT_MM} from './pdf-pawn.js?v=pdftheme1';
import {loadPdfAsset, FONT_URL, wrapPdfText} from './pdf-character.js?v=pdftheme1';
import {drawEnemyStatSheets,ENEMY_STAT_CARDS_PER_PAGE} from './pdf-enemy-stats.js?v=enemygroups1';
import {ENEMY_PROFILES} from './enemy-profiles.js?v=enemies5';
export {ENEMY_STAT_CARDS_PER_PAGE};

export const ENEMY_TYPES = [
  {id:'boostganger', name:'Boostganger', weapon:'Pistole'},
  {id:'street-ganger', name:'Straßenganger', weapon:'Maschinenpistole'},
  {id:'gang-veteran', name:'Gang-Veteran', weapon:'Sturmgewehr'},
  {id:'sniper', name:'Scharfschütze', weapon:'Scharfschützengewehr'},
  {id:'scavenger',name:'Plünderer',weapon:'Mittlere Pistole'},
  {id:'knife-mugger',name:'Messerstecher',weapon:'Kampfmesser'},
  {id:'scrapyard-bruiser',name:'Schrottplatz-Schläger',weapon:'Brecheisen'},
  {id:'security-guard',name:'Wachposten',weapon:'Schwere Pistole'},
  {id:'gang-breacher',name:'Gang-Stürmer',weapon:'Schrotflinte'},
  {id:'gang-enforcer',name:'Gang-Vollstrecker',weapon:'Schwert'},
  {id:'corporate-trooper',name:'Konzernsoldat',weapon:'Sturmgewehr'},
  {id:'elite-sniper',name:'Elite-Scharfschütze',weapon:'Scharfschützengewehr'},
  {id:'assault-specialist',name:'Sturmtruppen-Spezialist',weapon:'Schwere MP'},
  {id:'mercenary-commander',name:'Söldner-Kommandant',weapon:'Sturmgewehr'},
  {id:'cyberpsycho-berserker',name:'Cyberpsycho-Berserker',weapon:'Mantisklingen'},
  {id:'cyberpsycho-gunner',name:'Cyberpsycho-Schütze',weapon:'Schwere MP'},
  {id:'cyberpsycho-stalker',name:'Cyberpsycho-Jäger',weapon:'Monodraht'},
  {id:'police-officer',name:'Polizeistreife',weapon:'Dienstpistole'},
  {id:'maxtac-operator',name:'MaxTac-Operator',weapon:'Sturmgewehr'},
  {id:'vip',name:'VIP',weapon:'Notfallpistole'},
  {id:'bodyguard',name:'Bodyguard',weapon:'Pistole & Schlagstock'},
  {id:'doorman',name:'Türsteher',weapon:'Schlagstock & Handgemenge'},
  {id:'ceiling-autogun',name:'Decken-Autogun',weapon:'Sturmgewehr',machine:true},
  {id:'floor-autogun',name:'Standgeschütz',weapon:'Schwere MP',machine:true},
  {id:'ground-drone',name:'Bodendrohne',weapon:'Schwere MP',machine:true},
  {id:'mini-air-drone',name:'Bewaffnete Flugdrohne',weapon:'Sehr schwere Pistole',machine:true},
  {id:'air-swarm',name:'Drohnenschwarm',weapon:'Nanodraht-Schneidflächen',machine:true}
].map(type => ({...type, portraits:[`data/enemies/${type.id}-portrait.jpg`,
  ...(['boostganger','street-ganger','gang-veteran','sniper'].includes(type.id)?Array.from({length:6}, (_, index) => `data/enemies/${type.id}-${index+1}.jpg`):Array.from({length:4},(_,index)=>`data/enemies/${type.id}-portrait-${index+2}.jpg`))]}));
const columns = 8;
const rows = Math.floor((297 - 20 - 5) / (PAWN_HEIGHT_MM + 4));
export const PAWNS_PER_PAGE = columns * rows;
const mm = value => value * 72 / 25.4;

export function selectedEnemyPawns(quantities) {
  const pawns = [];
  for (const type of ENEMY_TYPES) {
    const count = Number(quantities[type.id] ?? 0);
    if (!Number.isInteger(count) || count < 0 || count > 50) throw new Error('Bitte je Gegnertyp 0 bis 50 Figuren auswählen.');
    for (let number = 1; number <= count; number++) {
      pawns.push({...type, number, portrait:type.portraits[(number-1) % type.portraits.length]});
    }
  }
  if (!pawns.length) throw new Error('Wähle mindestens eine Figur aus.');
  if (pawns.length > 200) throw new Error('Bitte höchstens 200 Figuren pro PDF auswählen.');
  return pawns;
}

export async function generateEnemyPawns(quantities, options = {}) {
  const pawns = selectedEnemyPawns(quantities);
  const includeStats=options.includeStats!==false;
  const json=async name=>JSON.parse(new TextDecoder().decode(await loadPdfAsset(new URL('../data/'+name+'.json',import.meta.url))));
  const needsCyberware=includeStats&&pawns.some(pawn=>ENEMY_PROFILES[pawn.id].cyberWeapon);
  const [pdfLib, {default:fontkit}, fontBytes, equipmentRules, skillRules, cyberwareRules] = await Promise.all([
    import('../vendor/pdf-lib/pdf-lib.esm.min.js'), import('../vendor/fontkit/fontkit.es.min.js'),
    options.fontBytes ?? loadPdfAsset(FONT_URL),
    includeStats?(options.equipmentRules??json('equipment')):null,
    includeStats?(options.skillRules??json('skills')):null,
    needsCyberware?(options.cyberwareRules??json('cyberware')):null
  ]);
  const pdf = await pdfLib.PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, {subset:true});
  const {bold}=pdfTheme(pdf,pdfLib.rgb);
  const images = new Map();
  await Promise.all([...new Set(pawns.map(pawn => pawn.portrait))].map(async portrait => {
    const bytes = options.portraitBytes?.[portrait] ?? await loadPdfAsset(new URL('../'+portrait, import.meta.url));
    images.set(portrait, await (portrait.endsWith('.png')?pdf.embedPng(bytes):pdf.embedJpg(bytes)));
  }));
  const pageCount = Math.ceil(pawns.length / PAWNS_PER_PAGE);
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
    const page = pdf.addPage([mm(210), mm(297)]);
    drawPdfHeader(page,'GEGNERFIGUREN',{font,bold,rgb:pdfLib.rgb,margin:mm(5),compact:true});
    page.drawText('100 % / tatsächliche Größe drucken | Ausschneiden, mittig falten', {x:mm(5), y:mm(285), size:8, font});
    pawns.slice(pageIndex * PAWNS_PER_PAGE, (pageIndex+1) * PAWNS_PER_PAGE).forEach((pawn, index) => {
      drawPawn(page, images.get(pawn.portrait), pawn.name+' '+pawn.number, {
        ...pdfLib, font, wrap:wrapPdfText, heading:false,
        left:mm(5 + (index % columns) * 25),
        bottom:mm(297 - 20 - PAWN_HEIGHT_MM - Math.floor(index/columns) * (PAWN_HEIGHT_MM + 4))
      });
    });
  }
  const statLayouts=includeStats?drawEnemyStatSheets(pdf,pawns,images,{equipmentRules,skillRules,cyberwareRules},{font,rgb:pdfLib.rgb}):[];
  pdf.setTitle(includeStats?'Gegnerfiguren und Werteblätter - RED//BUILDER':'Gegnerfiguren - RED//BUILDER');
  pdf.setAuthor('RED//BUILDER');
  numberPdfPages(pdf,{font,rgb:pdfLib.rgb});
  return {bytes:await pdf.save(), filename:includeStats?'RED-BUILDER-Gegner-und-Werteblaetter.pdf':'RED-BUILDER-Gegnerfiguren.pdf',statLayouts};
}
