import {attachmentLoadoutError} from './loadout-limits.js?v=shopping1';
import {ATTACHMENTS,attachmentList,canAttach,weaponConfiguration,attachmentConflict,attachmentRuleText,COMMUNITY_SOURCE} from './weapon-attachments.js?v=shopping1';
import {escapeHtml as e} from './html.js';
export function renderWeaponAttachments(character,item,rules,evaluated,state={},weaponIndex=0) {
  if(item.kind!=='weapon'||item.skill==='melee-weapon')return '';
  const owned=attachmentList(character,item.id,weaponIndex),slots=owned.reduce((n,a)=>n+a.slots,0),config=weaponConfiguration(character,item,weaponIndex,evaluated.cyberware.functionalEntries);
  const sectionId=weaponIndex?`${item.id}~${weaponIndex+1}`:item.id;
  return `<details class="weapon-attachments" data-weapon-section="attach-${sectionId}" ${state.weaponSections?.includes('attach-'+sectionId)?'open':''}><summary>Waffe erweitern · ${slots}/3 Montageplätze</summary><p>Aufsätze für dieses Exemplar. Entfernen erstattet den Kaufpreis.</p>${owned.map(a=>`<div class="attachment-row"><div><strong>${e(a.name)}</strong><small>${e(attachmentRuleText(a,config,evaluated))}</small></div><button class="text-button" data-detach-weapon="${item.id}" data-attachment="${a.id}" data-weapon-index="${weaponIndex}" ${attachmentLoadoutError(character,rules,item.id,a.id,true,weaponIndex)?`disabled title="${e(attachmentLoadoutError(character,rules,item.id,a.id,true,weaponIndex))}"`:""}>Entfernen −</button></div>`).join('')}<p class="inline-note">Der erweiterte Katalog übernimmt angepasste <a href="${COMMUNITY_SOURCE}" target="_blank" rel="noopener noreferrer">Community-Ideen</a>. Feste Änderungen gelten in den Waffenwerten; bedingte Boni stehen beim Aufsatz. Situative Aufsatz-Zielboni nicht addieren; Waffenpräzision aus Smartgun/Griff/Anschlagschaft höchstens +1.</p>${Object.entries({standard:'Standardaufsätze',barrel:'Läufe & Feueroptionen',optics:'Visiere & Bildübertragung',handling:'Griffe, Schäfte & Tragesysteme',security:'Sicherung, Injektor & Tarnung',loading:'Magazine & Schnellladen',style:'Finish & Licht'}).map(([section,label])=>{
    const choices=ATTACHMENTS.filter(a=>(a.section??'standard')===section&&canAttach(item,a)&&!owned.some(o=>o.id===a.id));
    if(!choices.length)return '';
    const key='attach-'+sectionId+'-'+section;
    return `<details class="attachment-group" data-weapon-section="${key}" ${state.weaponSections?.includes(key)?'open':''}><summary>${label} · ${choices.length}</summary><div class="attachment-choices">${choices.map(a=>{
      const limitError=attachmentLoadoutError(character,rules,item.id,a.id,false,weaponIndex);
      const reason=attachmentConflict(owned,a)||(limitError?'Tragegrenze erreicht':'')||(evaluated.funds.remaining<a.cost?'Zu wenig Geld':'');
      return `<article><strong>${e(a.name)}</strong>${a.use?`<span class="attachment-use">${e(a.use)}</span>`:''}<small>${(a.cost).toLocaleString('de-DE')} eb · ${a.slots} ${a.slots===1?'Platz':'Plätze'} · ${e(a.description)}</small><button class="secondary" data-attach-weapon="${item.id}" data-attachment="${a.id}" data-weapon-index="${weaponIndex}" ${reason?'disabled':''} ${limitError?`title="${e(limitError)}"`:''}>${reason||`Hinzufügen · ${(a.cost).toLocaleString('de-DE')} eb`}</button></article>`;
    }).join('')}</div></details>`;
  }).join('')}</details>`;
}
