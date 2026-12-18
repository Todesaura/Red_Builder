import {bindNetArchitecture} from './net-architecture-controller.js?v=nethostile1';
import {downloadNetArchitecturePdf} from './pdf-net-architecture.js?v=nethostile1';
import {escapeHtml} from './html.js';
const root=document.getElementById('net-app');
async function start(){
 root.innerHTML='<h1>NET-Architektur</h1><p>Generator wird geladen …</p>';
 try{
  const response=await fetch(new URL('../data/equipment.json',import.meta.url));if(!response.ok)throw Error('Der NET-Katalog konnte nicht geladen werden.');
  const equipmentRules=await response.json();let storage;try{storage=localStorage;}catch{storage={getItem(){throw Error('Speicher gesperrt');},setItem(){throw Error('Speicher gesperrt');}};}
  bindNetArchitecture(root,{equipmentRules},{storage,downloadPdf:downloadNetArchitecturePdf});
 }catch(error){root.innerHTML='<h1>NET-Architektur</h1><p class="notice" role="alert">'+escapeHtml(error.message)+'</p><button class="primary" id="net-retry">Erneut versuchen</button>';root.querySelector('#net-retry').addEventListener('click',()=>void start());}
}
void start();
