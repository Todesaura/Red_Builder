import {groupRequest} from './group-client.js?v=group1';
import {bindDm} from './dm-controller.js?v=dmfix1';
import {downloadCharacterSheet} from './pdf-character.js?v=pdftheme1';
import {escapeHtml} from './html.js';

export async function startDm(root,fetchRules=fetch){
 root.innerHTML='<h1>Spielleitung</h1><p>Gruppenstand wird geladen …</p>';
 try{
  const [rules,skillRules,cyberwareRules,equipmentRules]=await Promise.all(['rules','skills','cyberware','equipment'].map(async name=>{
   const response=await fetchRules(new URL('../data/'+name+'.json',import.meta.url));
   if(!response.ok)throw Error('Die Regeldaten konnten nicht geladen werden ('+response.status+').');
   return response.json();
  }));
  Object.assign(rules,{skillRules,cyberwareRules,equipmentRules});
  const controller=bindDm(root,rules,{request:groupRequest,downloadPdf:downloadCharacterSheet});await controller.load();return controller;
 }catch(error){
  root.innerHTML='<h1>Spielleitung</h1><p class="notice" role="alert">'+escapeHtml(error.message)+' Bitte prüfe die Verbindung und versuche es erneut.</p><button class="primary" data-dm-retry>Erneut versuchen</button>';
  root.querySelector('[data-dm-retry]').addEventListener('click',()=>void startDm(root,fetchRules));
 }
}
if(typeof document!=='undefined')void startDm(document.getElementById('dm-app'));
