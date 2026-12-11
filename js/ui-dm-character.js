import {escapeHtml as e} from './html.js';
import {evaluateCharacter} from './rules.js?v=group1';
import {ROLE_ABILITIES,roleAbilityExamples} from './role-abilities.js?v=shopping1';
import {characterSheetReadiness} from './pdf-character-data.js?v=group1';
import {ownedWeaponOptions} from './weapon-options.js?v=shopping1';
import {magazineState,ammunitionTotal} from './play-magazines.js?v=magazines1';

const option=(id,label,current)=>`<option value="${id}" ${String(current)===String(id)?'selected':''}>${label}</option>`;
const field=(id,label,value='',attrs='')=>`<label>${label}<input type="number" name="${id}" value="${e(String(value))}" ${attrs}></label>`;
export const editorLink=id=>`./index.html?group=${encodeURIComponent(id)}#review`;

export function recoveryForm(entry,state){
 const draft=state.recoveryDrafts?.get(entry.id),i=draft?.input??entry.recoveryInput??{},stale=draft&&draft.revision!==entry.revision;
 return `<details data-dm-key="recovery-${e(entry.id)}"><summary>Erholung und Behandlung planen</summary>
 <form data-dm-recovery="${e(entry.id)}" data-dm-revision="${draft?.revision??entry.revision}">
 <p data-dm-draft-notice role="status">${draft?'Ungespeicherte Änderungen. Die Übersicht verwendet weiterhin den gespeicherten Plan.':''}</p>
 ${stale?'<p class="notice" role="alert">Charakter oder Plan inzwischen geändert. Deine Eingaben bleiben erhalten. Lade den gespeicherten Plan, bevor du erneut speicherst.</p>':''}
 <label>Welche Versorgung ist nötig?<select name="care"><option value="">Bitte auswählen …</option>${[['none','Keine Verletzungsbehandlung nötig'],['stabilize','Nur Stabilisierung nötig'],['treatment','Behandlung nötig'],['surgery','Operation nötig'],['treated','Bereits dauerhaft behandelt']].map(([id,label])=>option(id,label,i.care)).join('')}</select></label>
 <label>Bereits erfolgreich stabilisiert?<select name="stabilized">${option('no','Nein / noch offen',i.stabilized??'no')}${option('yes','Ja',i.stabilized)}</select></label>
 ${field('procedures','Behandlungen / Operationen',i.procedures??1,'min="1" max="20"')}
 <label>Höchster Behandlungs-SG (laut SL / Verletzung)<select name="dv"><option value="">Bei Behandlung auswählen …</option>${[10,13,15,17,21,24,29].map(n=>option(n,n,i.dv)).join('')}</select></label>
 ${field('extraCost','Weitere Behandlungskosten (eb)',i.extraCost??0,'min="0" max="1000000"')}${field('extraDays','Weitere Ausfalltage',i.extraDays??0,'min="0" max="365"')}
 <label>Erholungsort<select name="stay">${option('home','Eigene Unterkunft',i.stay??'home')}${option('hospital','Krankenhaus',i.stay)}</select></label>
 ${field('nights','Krankenhausnächte (leer = Erholungstage)',i.nights??'','min="0" max="365"')}
 <div class="play-tracker-actions"><button type="submit" class="secondary" ${stale||state.savingRecovery?.has(entry.id)?'disabled':''}>Plan speichern</button>${draft?`<button type="button" class="secondary" data-dm-reset-recovery="${e(entry.id)}">Gespeicherten Plan laden</button>`:''}</div>
 <small>Nur Schätzung. Heilt keine TP, behandelt keine Verletzung und bucht keine Kosten ab.</small></form></details>`;
}

export function sheet(entry,rules,state){
 const c=entry.character,v=evaluateCharacter(c,rules),ready=characterSheetReadiness(c,rules).ready;
 const weapons=ownedWeaponOptions(c,rules,v),magazines=c.campaign.active?magazineState(c,rules):[];
 const ammo=rules.equipmentRules.items.filter(item=>item.kind==='ammo'&&c.equipment.items.some(i=>i.catalogId===item.id));
 return `<details data-dm-key="sheet-${e(entry.id)}"><summary>Charakterblatt ansehen</summary>
 <p>${e(rules.roles.find(r=>r.id===c.role)?.name??'Rolle offen')} · ${v.funds.remaining.toLocaleString('de-DE')} eb · EMP ${v.attributes.EMP.effective??'-'}</p>
 <div class="play-skills">${rules.attributes.map(a=>`<div><span>${e(a.name)}</span><strong>${v.attributes[a.id].effective??'-'}</strong></div>`).join('')}</div>
 <h4>Kampfwerte und getragene Rüstung</h4>
 <p>TP ${v.health.current}/${v.health.maximum} · Initiative ${v.derived.find(d=>d.id==='initiative')?.value??0} + 1W10 · Bewegung ${v.attributes.MOVE.effective*2} m · Ausweichen ${v.skills.find(s=>s.id==='evasion')?.base??0} + 1W10</p>
 <ul>${['head','body'].map(slot=>`<li>${slot==='head'?'Kopf':'Körper'}: ${e(v.armor[slot]?.armorName??'Keine getragene Rüstung')} · Effektiver SP ${slot==='head'?v.armor.headSP:v.armor.bodySP}</li>`).join('')}</ul>
 <p>Rüstungsabzug ${v.armor.penalty?'-'+v.armor.penalty:'0'} auf REF, GES und BEW ist enthalten. Situative Abzüge zusätzlich berücksichtigen.</p>
 <h4>Eigene Waffen</h4><ul>${weapons.map(({item,options})=>{
  const attack=options.find(o=>o.id==='aimed'),normal=attack?attack.base+8:options.find(o=>Number.isFinite(o.base))?.base;
  return `<li>${e(item.name)}${Number.isFinite(normal)?` · ${normal} + 1W10`:''} · ${e(item.damage??'Sonderwirkung')} · ${item.rof??1} Angriff(e) pro Aktion</li>`;
 }).join('')||'<li>Keine Waffen eingetragen.</li>'}</ul>
 ${magazines.length?`<h4>Geladene Magazine</h4><ul>${magazines.map(m=>`<li>${e(m.item.name)} #${e(m.key.split('#').at(-1))}: ${m.rounds}/${m.capacity} Schuss · ${e(rules.equipmentRules.items.find(i=>i.id===m.ammoId)?.name??'Nicht geladen')}</li>`).join('')}</ul>`:''}
 ${ammo.length?`<h4>Munition gesamt (einschließlich Magazine)</h4><ul>${ammo.map(a=>`<li>${e(a.name)}: ${ammunitionTotal(c,a)} Schuss</li>`).join('')}</ul>`:''}
 ${c.role?`<h4>${e(ROLE_ABILITIES[c.role].name)} · Rang ${v.roleAbilities.rank}</h4>${roleAbilityExamples(c,v).map(text=>`<p>${e(text)}</p>`).join('')}`:''}
 <h4>Gelernte Fertigkeiten</h4><div class="play-skills">${v.skills.filter(s=>s.level>0).map(s=>`<div><span>${e(s.name)}</span><strong>${s.base??'-'} + 1W10</strong></div>`).join('')}</div>
 <h4>Ausstattung</h4><ul>${c.equipment.items.map(i=>`<li>${i.quantity} × ${e(rules.equipmentRules.items.find(d=>d.id===i.catalogId)?.name??i.catalogId)}${Object.values(c.equipment.armor).includes(i.catalogId)?' · Getragen':''}</li>`).join('')}${c.equipment.custom.map(i=>`<li>${i.quantity} × ${e(i.name)} · Eigene Ausrüstung${i.notes?' · '+e(i.notes):''}</li>`).join('')}${v.cyberware.entries.map(i=>`<li>${e(i.definition.name)}</li>`).join('')}</ul>
 <details data-dm-key="lifepath-${e(entry.id)}"><summary>Lebensweg</summary><ul>${v.lifepath.entries.filter(i=>i.answer).map(i=>`<li>${e(i.answer)}</li>`).join('')}</ul></details>
 <div class="play-tracker-actions"><button type="button" class="secondary" data-dm-download="${e(entry.id)}">Charakter-JSON speichern</button><button type="button" class="secondary" data-dm-pdf="${e(entry.id)}" ${!ready||state.pdfBusy?'disabled':''}>${state.pdfBusy===entry.id?'PDF wird erstellt …':'Charakter-PDF erstellen'}</button><a class="secondary" href="${editorLink(entry.id)}" target="_blank" rel="noopener">Im Editor öffnen</a></div>
 ${!ready?'<small>Der PDF-Export wird nach dem Ergänzen der offenen Angaben verfügbar.</small>':''}</details>`;
}
