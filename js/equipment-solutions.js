import {equipmentWarnings} from './equipment-warnings.js?v=shopping1';
import {evaluateCharacter} from './rules.js?v=group1';
import {buyEquipment} from './economy.js?v=creationfix1';
import {equipArmor,armorVisibilityLabel} from './armor.js?v=magazines1';
import {cyberwareQuickOffer,quickAddCyberware} from './cyberware-quick-add.js?v=shopping1';
import {commitCyberwareDraft,draftCharacter} from './cyberware-draft.js?v=shopping1';

const money=value=>`${value.toLocaleString('de-DE')} eb`;
function blocked(character,state,kind){
  if(character.campaign?.active)return 'Änderungen an einem Kampagnencharakter erfasst du im Session-Bericht.';
  if(state.storageBlocked)return 'Das Speichern ist pausiert. Löse zuerst den Speicherkonflikt.';
  if(state.pdfExportBusy)return 'Warte, bis der PDF-Export abgeschlossen ist.';
  if(kind==='cyber'&&(state.cyberDraft?.length||state.removingCyberware))return 'Schließe zuerst den offenen Cyberware-Entwurf oder Ausbau ab.';
  return '';
}

// Offer individual choices for the actual gap. Nothing is selected or purchased here.
function definitions(character,rules,warningId,evaluated){
  const catalog=rules.equipmentRules.items;
  const owned=id=>character.equipment.items.some(entry=>entry.catalogId===id&&entry.quantity>0);
  let items=[];
  switch(warningId){
    case 'ammunition': {
      const weapons=catalog.filter(item=>item.kind==='weapon'&&owned(item.id)&&item.ammoIds?.length&&!item.ammoIds.some(owned));
      const ids=new Set(weapons.flatMap(item=>item.ammoIds));
      items=catalog.filter(item=>item.kind==='ammo'&&ids.has(item.id));
      return items.map(item=>({kind:'buy',item,context:`${item.units} Stück pro Kauf · passend für ${weapons.filter(weapon=>weapon.ammoIds.includes(item.id)).map(weapon=>weapon.name).join(', ')}. ${item.description??''}`}));
    }
    case 'armor':
      return ['head','body'].filter(slot=>evaluated.armor[slot+'SP']===0).flatMap(slot=>{
        const available=catalog.filter(item=>item.category==='armor'&&item.slot===slot);
        const purchased=available.filter(item=>owned(item.id));
        return (purchased.length?purchased:available).filter(item=>character.equipment.armor[slot]!==item.id).map(item=>({kind:owned(item.id)?'equip':'armor',item}));
      });
    case 'net-cyberware': {
      const item=rules.cyberwareRules.items.find(item=>item.id==='interface-plugs');
      return item?[{kind:'cyber',item}]:[];
    }
    case 'net-deck': items=catalog.filter(item=>item.netrunner?.capacity);break;
    case 'net-weapon': items=catalog.filter(item=>item.netrunner?.group==='programs'&&['Anti-Programm','Anti-Person'].includes(item.netrunner.className));break;
    case 'net-vision': items=catalog.filter(item=>item.id==='virtuality-goggles');break;
    default: {
      const ids={
        'tech-tools':['techtool','tech-bag'], 'nomad-tools':['techtool','tech-bag'],
        'medical-tools':['medtech-bag'], 'performance-instrument':['instrument'],
        'media-recording':['agent','camera'], 'role-communication':['agent','radio','disposable-phone']
      }[warningId]??[];
      items=catalog.filter(item=>ids.includes(item.id));
    }
  }
  return items.filter(item=>!owned(item.id)).map(item=>({kind:'buy',item}));
}

function execute(character,rules,definition){
  const candidate=structuredClone(character),{kind,item}=definition;
  let result;
  if(kind==='cyber'){
    const offer=quickAddCyberware(candidate,rules,[],item.id);
    result=offer.ok?commitCyberwareDraft(candidate,rules,offer.additions):offer;
  }else if(kind==='equip')result=equipArmor(candidate,rules,item.slot,item.id);
  else{
    result=buyEquipment(candidate,rules,item.id);
    if(result.ok&&kind==='armor')result=equipArmor(candidate,rules,item.slot,item.id);
  }
  return result.ok?{ok:true,character:candidate}:result;
}

export function equipmentSolutions(character,rules,warningId,evaluated=evaluateCharacter(character,rules),state={}){
  if(!equipmentWarnings(character,rules,evaluated).some(warning=>warning.id===warningId))return [];
  return definitions(character,rules,warningId,evaluated).map(definition=>{
    const {kind,item}=definition,result=execute(character,rules,definition);
    let cost=kind==='equip'?0:item.cost;
    let description=definition.context??item.description??'';
    let label=kind==='equip'?'Anlegen':kind==='armor'?'Kaufen & anlegen':'Kaufen';
    if(kind==='armor'||kind==='equip'){
      const penalty=Math.max(evaluated.armor.penalty,item.penalty);
      description=`${item.slot==='head'?'Kopfschutz':'Körperschutz'} · SP ${item.sp} · ${kind==='equip'?'bereits gekauft · ':''}${penalty?`nach Anlegen insgesamt −${penalty} auf Reflexe, Geschicklichkeit und Bewegung`:'keine Attributabzüge'}`;
      if(armorVisibilityLabel(item))description+=' · '+armorVisibilityLabel(item);
    }
    if(kind==='cyber'){
      const offer=cyberwareQuickOffer(character,rules,[],item.id);
      cost=offer.cost??item.cost;label='Kaufen & einbauen';
      description=offer.bases?.length?`Inklusive ${offer.bases.map(base=>base.name).join(', ')}. `:'Vorhandenes Basisimplantat wird genutzt. ';
      if(offer.additions){
        const after=evaluateCharacter(draftCharacter(character,offer.additions),rules);
        description+=`Menschlichkeit ${evaluated.cyberware.current} → ${after.cyberware.current} · Empathie ${evaluated.attributes.EMP.effective} → ${after.attributes.EMP.effective}.`;
        if(after.cyberware.warnings.length)description+=' '+after.cyberware.warnings.join(' ');
      }
    }
    return {id:`${kind}:${item.id}`,name:item.name,description,cost,label,reason:blocked(character,state,kind)||(!result.ok?result.error:'')};
  });
}

// Recheck the warning and purchase against current data; stale clicks cannot buy twice.
// Apply on a copy so a failed operation leaves both budgets and inventory untouched.
export function applyEquipmentSolution(character,rules,warningId,solutionId,state={}){
  const evaluated=evaluateCharacter(character,rules);
  if(!equipmentWarnings(character,rules,evaluated).some(warning=>warning.id===warningId))return {ok:false,error:'Dieser Ausstattungshinweis ist bereits erledigt. Prüfe deinen aktuellen Stand.'};
  const definition=definitions(character,rules,warningId,evaluated).find(option=>`${option.kind}:${option.item.id}`===solutionId);
  if(!definition)return {ok:false,error:'Diese Auswahl passt nicht zum aktuellen Ausstattungshinweis.'};
  const reason=blocked(character,state,definition.kind);
  if(reason)return {ok:false,error:reason};
  const result=execute(character,rules,definition);
  if(!result.ok)return result;
  const after=evaluateCharacter(result.character,rules);
  const cost=evaluated.funds.remaining-after.funds.remaining;
  const verb=definition.kind==='equip'?'angelegt':definition.kind==='armor'?'gekauft und angelegt':definition.kind==='cyber'?'gekauft und eingebaut':'gekauft';
  return {...result,message:`${definition.item.name} ${verb} · ${money(cost)} · Guthaben: ${money(after.funds.remaining)}.`};
}
