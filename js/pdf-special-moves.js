// Own German summaries: RED core pp. 178-180; use the individual form for moves
// (RTG Core Book FAQ 1.3, p. 10), never combine ranks from different forms.
const roll=value=>`**${value} + 1W10**`;
export function martialArtsReference(data){
  const styles=data.skills.filter(s=>s.specialty==='martial-arts'&&s.level>0);
  if(!styles.length)return [];
  const best=styles.reduce((a,b)=>a.base>=b.base?a:b);
  const cards=[['KAMPFKUNST / GEMEINSAME REGELN',[
    'Pro Stil mindestens Rang 1. Normale Angriffe: höchste gelernte Basis verwenden; Stilränge nicht addieren. Spezialmanöver: jeweiliger Stil. Bei Manövern gegen Ausweichen sind deine Angriffsboni enthalten; Proben gegen feste Schwierigkeit erhalten keinen pauschalen Angriffsbonus. Situative Abzüge zusätzlich beachten.',
    `**Wieder auf die Beine / Recovery:** Beim Aufstehen ${roll(best.base)} gegen **13** (${best.specialtyName}). Erfolg: Aufstehen verbraucht keine Aktion; sonst kostet es die normale Aktion.`,
    'Spezialmanöver sind nur gezielt möglich, wenn ausdrücklich genannt. Erzeugte kritische Verletzungen verursachen zusätzlich **5 Direktschaden**; gleiche vorhandene Verletzung nicht erneut zufügen. Zwei Sechsen im Schadenswurf können eine weitere Verletzung erzeugen.'
  ]]];
  for(const style of styles){
    const base=style.base,strike=base+(data.attackBonus??0),will=data.attributes.WILL.effective,move=data.attributes.MOVE.effective;
    const readiness=(label,actual)=>`${label} 8+ (${actual}; ${actual>=8?'erfüllt':'aktuell nicht erfüllt'})`;
    let rows;
    switch(style.specialtyName?.trim().toLocaleLowerCase('de')){
      case 'aikido': rows=[
        `**Entwaffnungskombination:** Dasselbe Ziel in diesem Zug mit Handgemenge UND Aikido getroffen: einmal/Zug zusätzlich ${roll(base)} gegen **15**, keine weitere Aktion. Erfolg: einen gehaltenen Gegenstand übernehmen (freie Hand nötig) oder zu Boden schlagen.`,
        `**Eiserner Griff:** Ziel bereits gegriffen, noch kein Eiserner Griff: **1 Aktion**, einmal/Zug ${roll(base-2)} gegen **15** (eigener Griffabzug -2 enthalten). Erfolg: Ziel hat beim Befreien weitere -2 und kann bis Griffende keine Fernangriffe ausführen.`
      ];break;
      case 'karate': rows=[
        `**Rüstungsbrechende Kombination:** Dasselbe Ziel in diesem Zug mit Nahkampfwaffe UND Karate getroffen: einmal/Zug zusätzlich ${roll(base)} gegen **15**, keine weitere Aktion. Erfolg: gesamte getragene Rüstung zusätzlich **-2 Schutzwert**.`,
        `**Knochenbrecher:** ${readiness('Willenskraft',will)}. **1 Aktion statt 2 Angriffen**; ${roll(strike)} gegen Ausweichen: normaler Kampfkunstschaden plus Gebrochene Rippen. Vorher gezielt Kopf ansagen: ${roll(strike-8)}, Kopfschaden und stattdessen Schädelbruch.`
      ];break;
      case 'judo': rows=[
        `**Konterwurf:** Seit deinem letzten Zug allen gegen dich gerichteten Nahkampfangriffen ausgewichen: **1 Aktion**, einmal/Zug ${roll(base)} gegen **15**. Erfolg: einen dieser Angreifer in 2 m werfen, ohne vorherigen Griff; kein Gegenwurf. **${data.attributes.BODY.effective} Direktschaden**, Ziel liegt.`,
        `**Griffbefreiung:** Den Festhaltenden in diesem Zug mit zwei Nahkampfangriffen getroffen: einmal/Zug zusätzlich ${roll(base-2)} gegen **15** (Griffabzug enthalten), keine weitere Aktion. Erfolg: Griff endet; ein gewählter Arm des Gegners wird gebrochen, sofern diese Verletzung noch nicht besteht.`
      ];break;
      case 'taekwondo': rows=[
        `**Druckpunktschlag:** ${readiness('Willenskraft',will)}. **1 Aktion statt 2 Angriffen**; ${roll(strike)} gegen Ausweichen: normaler Kampfkunstschaden plus Wirbelsäulenverletzung. Vorher gezielt Kopf ansagen: ${roll(strike-8)}, Kopfschaden und stattdessen Hirnverletzung.`,
        `**Sprungtritt:** ${readiness('Bewegung',move)} und bereits mindestens 4 m in diesem Zug bewegt. **1 Aktion statt 2 Angriffen + restliche Bewegung**: geradlinig zu einem Ziel bis 4 m; ${roll(strike)} gegen Ausweichen. Erfolg: normaler Körperschaden, Ziel liegt und fällt von Motorrad/offenem Fahrzeug.`
      ];break;
      default: rows=['Eigener Stil: Seine Spezialmanöver und Voraussetzungen mit der Spielleitung festlegen. Es werden keine Manöver eines anderen Stils angenommen.'];
    }
    cards.push([`KAMPFKUNST / ${style.specialtyName}`,rows]);
  }
  return cards;
}

// RED core pp. 149-150; licensed Roll20 Medicine reference. Effects refer to
// the recipient, not the Medtech's own BODY/WILL. Knowing a recipe grants no doses.
export function pharmaceuticalReference(data){
  if(data.roleId!=='medtech'||!data.roleState?.pharmaceuticals?.length)return [];
  const level=data.roleState.medtech.pharma+data.roleState.medtech.cryo;
  const effects={
    antibiotic:'Nach Beginn der natürlichen Heilung: zusätzlich 2 Trefferpunkte pro Ruhetag, eine Woche lang. Nur eine Anwendung gleichzeitig wirksam.',
    rapidetox:'Beendet sofort die Wirkung eines Rauschmittels, Gifts oder einer berauschenden Substanz beim Ziel; keine Behandlung einer Abhängigkeit.',
    speedheal:'Ziel darf nicht sterbend sein: heilt sofort Körperkraft + Willenskraft DES ZIELS, höchstens bis zu seinen maximalen Trefferpunkten. Einmal pro Person und Tag.',
    stim:'Ignoriert eine Stunde die Abzüge für schwer verwundet. Einmal pro Person und Tag; heilt keine Trefferpunkte und hebt Sterbend nicht auf.',
    surge:'24 Stunden ohne Schlaf leistungsfähig bleiben. Einmal pro Person und Woche.'
  };
  const names={antibiotic:'Antibiotikum',rapidetox:'Schnellentgiftung',speedheal:'Schnellheilung',stim:'Stimulans',surge:'Wachmacher'};
  return [['PHARMAZEUTIKA / HERSTELLUNG & ANWENDUNG',[
    `Bekannte Präparate herstellen: Medizintechnik ${roll(data.attributes.TECH.effective+level)} gegen **13**; **1 Stunde**, **200 eb Material** für **${level} Dosen** (Medizintechnik-Rang). Fehlschlag verbraucht das Material. Keine Straßendrogen herstellen.`,
    '**Verabreichen: 1 Aktion + Airhypo + vorhandene Dosis**; nur Medtechs können diese Präparate korrekt anwenden. Unwilliges Ziel: ein Nahkampfwaffen-Angriff mit Airhypo, Dosis statt Waffenschaden. Bekannte Rezepte sind kein Dosenbestand.'
  ]],...data.roleState.pharmaceuticals.filter(id=>effects[id]).map(id=>[`PRÄPARAT / ${names[id]}`,[effects[id]]])];
}
