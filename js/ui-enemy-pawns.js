import {escapeHtml as e} from './html.js';
import {ENEMY_TYPES, PAWNS_PER_PAGE, generateEnemyPawns, selectedEnemyPawns} from './enemy-pawns.js?v=enemygroups1';
import {ENEMY_PROFILES} from './enemy-profiles.js?v=enemies5';

const form = document.getElementById('enemy-pawns-form');
const button = document.getElementById('enemy-pawns-download');
const status = document.getElementById('enemy-pawns-status');
const ammoName=id=>id?.endsWith('-ap')?'Panzerbrechend':id?.endsWith('-incendiary')?'Brand':id?.endsWith('-rubber')?'Gummi':'Standard';
document.getElementById('enemy-pawn-options').innerHTML = ENEMY_TYPES.map((type,index) => `
  ${index===0?'<h2 class="enemy-type-heading">Menschen & Cyberpsychos</h2>':type.machine&&!ENEMY_TYPES[index-1].machine?'<h2 class="enemy-type-heading">Automatische Waffen & Drohnen</h2>':''}
  <section class="play-panel enemy-pawn-option">
    <h3>${type.name}</h3><p>${type.weapon} · ${ENEMY_PROFILES[type.id].difficulty}</p>
    <p>${ENEMY_PROFILES[type.id].description}</p>
    <p><strong>${type.machine?'Steuerung':'Ersatzwaffe'}:</strong> ${type.machine?(ENEMY_PROFILES[type.id].controller==='imp'?'Imp-Beispiel · Kampfwert 14':'Automatischer Auslöser'):e(ENEMY_PROFILES[type.id].backup?.name??'Keine')}</p>
    ${ENEMY_PROFILES[type.id].ammo?`<p><strong>Startmagazin:</strong> ${ammoName(ENEMY_PROFILES[type.id].ammo)} · Reserve: ${ammoName(ENEMY_PROFILES[type.id].reserveAmmoType)}</p>`:''}
    <details><summary>Ausrüstung & Einsatzhinweise</summary>
      <p>${e(ENEMY_PROFILES[type.id].equipment.join(' · '))}</p>
      <p>${e(ENEMY_PROFILES[type.id].weakness)}</p>
      ${ENEMY_PROFILES[type.id].noBackup?`<p>${e(ENEMY_PROFILES[type.id].noBackup)}</p>`:''}
    </details>
    <div class="enemy-pawn-previews">${type.portraits.map((portrait,index) => `<img src="./${portrait}" alt="${type.name} · Variante ${index+1}" width="96" height="144" loading="lazy">`).join('')}</div>
    <label for="enemy-${type.id}">Anzahl <input id="enemy-${type.id}" name="${type.id}" type="number" value="0" min="0" max="50" step="1" required></label>
  </section>`).join('');
const quantities = () => Object.fromEntries(new FormData(form));
function update(clearStatus=true) {
  try {
    const pawns=selectedEnemyPawns(quantities()),count=pawns.length;
    const profiles=document.getElementById('enemy-include-stats').checked?new Set(pawns.map(p=>p.id)).size:0;
    const pages=Math.ceil(count/PAWNS_PER_PAGE);
    document.getElementById('enemy-pawns-total').textContent = `${count} ${count===1?'Figur':'Figuren'} · ${pages} ${pages===1?'Figurenseite':'Figurenseiten'}${profiles?' + '+profiles+' '+(profiles===1?'gemeinsames Werteprofil':'gemeinsame Werteprofile')+' mit '+count+' '+(count===1?'Statuszeile':'Statuszeilen'):''}`;
    button.disabled = form.getAttribute('aria-busy') === 'true' || !form.checkValidity();
    if(clearStatus)status.textContent = '';
  } catch (error) {
    document.getElementById('enemy-pawns-total').textContent = error.message;
    button.disabled = true;
  }
}
form.addEventListener('input', update);
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (form.getAttribute('aria-busy') === 'true') return;
  if (!form.reportValidity()) return;
  const selection = quantities();
  button.disabled = true;
  form.setAttribute('aria-busy', 'true');
  status.textContent = 'Druck-PDF wird erstellt …';
  try {
    const result = await generateEnemyPawns(selection,{includeStats:document.getElementById('enemy-include-stats').checked});
    const url = URL.createObjectURL(new Blob([result.bytes], {type:'application/pdf'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = result.filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    update(false);
    status.textContent = 'Druck-PDF erstellt. Beim Drucken 100 % / tatsächliche Größe wählen.';
  } catch (error) {
    update(false);
    status.textContent = 'PDF konnte nicht erstellt werden. '+error.message;
  } finally {
    form.removeAttribute('aria-busy');
    update(false);
  }
});
update();
