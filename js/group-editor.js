import {groupRequest} from './group-client.js?v=group1';
import {switchCharacter} from './character-library.js?v=group1';

export async function openGroupCharacter(current,id,rules,{request=groupRequest,storage}={}){
 try{
  if(!/^[a-f0-9-]{36}$/i.test(id))throw Error('Ungültige Charakter-ID.');
  const data=await request(),entry=data.entries.find(entry=>entry.id===id);
  if(!entry)throw Error('Dieser Gruppencharakter ist nicht mehr verfügbar. Aktualisiere die Spielleiterseite.');
  return switchCharacter(current,entry.character,rules,storage,{importAsCopy:true});
 }catch(error){return {ok:false,error:'Gruppencharakter konnte nicht geöffnet werden: '+error.message};}
}
