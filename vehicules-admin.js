/* CIS Le Chesne — Gestion des véhicules (module isolé) */
(function(){
'use strict';
const el=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state={vehicles:[],zones:[],items:[],vehicle:null,zone:null};
const error=e=>{console.error('Gestion véhicules',e);alert(e?.message||'Opération impossible. Vérifie que le SQL Supabase a été installé.');};
const check=(r)=>{if(r.error)throw r.error;return r.data||[]};
const safeId=id=>String(id||'').replace(/[^a-f0-9-]/gi,'');
function status(t){el('veh-status').textContent=t;}
async function anomalies(){let box=el('veh-anomalies');if(!box){box=document.createElement('section');box.id='veh-anomalies';el('veh-list').before(box);}box.textContent='Chargement des anomalies…';const {data,error}=await sb.rpc('inventaires_anomalies',{p_vehicule:null});if(error){box.textContent='Anomalies indisponibles : '+error.message;return;}box.innerHTML='<h3>Matériels à surveiller / HS</h3>'+((data||[]).map(a=>`<div style="padding:12px;margin:8px 0;border:2px solid ${a.etat==='hs'?'#b22':'#a77b00'};background:${a.etat==='hs'?'#ffe1e1':'#fff0b3'};color:#222"><strong>${esc(a.vehicule_nom)} — ${esc(a.zone_nom)} — ${esc(a.nom)} : ${a.etat==='hs'?'HS':'À surveiller'}</strong><p>${esc(a.observation||'')}</p><small>${esc(new Date(a.date).toLocaleString('fr-FR'))}</small></div>`).join('')||'<p>Aucun signalement en cours.</p>');}
async function load(){
 try{
  state.vehicles=check(await sb.from('cis_vehicules').select('*').order('nom'));
  renderVehicles();
  if(state.vehicle && !state.vehicles.some(v=>v.id===state.vehicle))state.vehicle=null;
  if(!state.vehicle && state.vehicles.length)state.vehicle=state.vehicles[0].id;
  await loadZones();await anomalies();status(state.vehicles.length+' véhicule(s) configuré(s).');
 }catch(e){status('Tables indisponibles : exécute d’abord le fichier SQL fourni dans Supabase.');error(e)}
}
function renderVehicles(){
 el('veh-list').innerHTML=state.vehicles.map(v=>`<button class="retro" style="margin:3px;${v.id===state.vehicle?'font-weight:bold;':''}" onclick="vehSelect('${v.id}')">${esc(v.nom)}${v.code?' ('+esc(v.code)+')':''}</button>`).join('')||'<p>Aucun véhicule.</p>';
 el('veh-editor').style.display=state.vehicle?'block':'none';
 const v=state.vehicles.find(x=>x.id===state.vehicle);
 if(v){el('veh-name').value=v.nom;el('veh-code').value=v.code||'';el('veh-active').checked=v.actif!==false;}
}
async function select(id){state.vehicle=safeId(id);state.zone=null;renderVehicles();await loadZones();}
async function loadZones(){
 state.zones=[];state.items=[];
 if(state.vehicle)state.zones=check(await sb.from('cis_vehicule_zones').select('*').eq('vehicule_id',state.vehicle).order('ordre').order('nom'));
 if(state.zone&&!state.zones.some(z=>z.id===state.zone))state.zone=null;
 renderZones();await loadItems();
}
function renderZones(){
 const roots=state.zones.filter(z=>!z.parent_id);
 const card=z=>`<div class="veh-zone-card" style="${z.parent_id?'margin-left:24px;border-left:3px solid #888;padding-left:10px;':''}"><button class="retro" style="margin:3px;${z.id===state.zone?'font-weight:bold;':''}" onclick="vehZoneSelect('${z.id}')">${esc(z.nom)} ${z.actif===false?'(masquée)':''}</button>${!z.parent_id?` <button class="retro" onclick="vehZoneNewChild('${z.id}')">Ajouter une sous-catégorie</button>`:''}</div>`;
 el('veh-zones').innerHTML=roots.map(z=>card(z)+state.zones.filter(c=>c.parent_id===z.id).map(card).join('')).join('')||'<p>Aucun coffre configuré.</p>';
 const previous=el('veh-new-parent').value;
 const options=excluded=>'<option value="">Aucun — coffre principal</option>'+roots.filter(z=>z.id!==excluded).map(z=>`<option value="${z.id}">${esc(z.nom)}</option>`).join('');
 el('veh-new-parent').innerHTML=options();el('veh-new-parent').value=roots.some(z=>z.id===previous)?previous:'';
 const z=state.zones.find(x=>x.id===state.zone);
 el('veh-zone-editor').style.display=z?'block':'none';
 if(z){el('veh-zone-name').value=z.nom;el('veh-zone-side').value=z.cote;el('veh-zone-order').value=z.ordre;el('veh-zone-active').checked=z.actif!==false;
  const children=state.zones.some(c=>c.parent_id===z.id);
  el('veh-zone-parent').innerHTML=options(z.id);el('veh-zone-parent').value=z.parent_id||'';el('veh-zone-parent').disabled=children;
  el('veh-zone-parent-note').textContent=children?'Ce coffre contient des sous-catégories. Rattache-les ailleurs avant de le déplacer.':'';
 }
}
function newChild(id){el('veh-new-parent').value=safeId(id);el('veh-new-zone').focus();}
function parentValue(id){const value=el(id).value;if(!value)return null;if(!state.zones.some(z=>z.id===value&&!z.parent_id&&z.id!== (id==='veh-zone-parent'?state.zone:null)))throw Error('Choisis un coffre principal de ce véhicule.');return value;}
async function zoneSelect(id){state.zone=safeId(id);renderZones();await loadItems();}
async function loadItems(){
 state.items=[];
 if(state.zone)state.items=check(await sb.from('cis_vehicule_materiels').select('*').eq('zone_id',state.zone).order('ordre').order('nom'));
 el('veh-items-wrap').style.display=state.zone?'block':'none';
 el('veh-items').innerHTML=state.items.map(m=>`<div class="card" style="margin:8px 0"><div class="gridform"><label>Matériel</label><input class="retro" id="vm-name-${m.id}" value="${esc(m.nom)}"><label>Quantité attendue</label><input class="retro" type="number" min="1" id="vm-qty-${m.id}" value="${m.quantite}" oninput="vehDatesQuantite('${m.id}')"><label>Ordre</label><input class="retro" type="number" id="vm-order-${m.id}" value="${m.ordre}"><label>État de référence</label><select class="retro" id="vm-condition-${m.id}"><option value="bon" ${m.etat_reference==='bon'?'selected':''}>Bon</option><option value="a_surveiller" ${m.etat_reference==='a_surveiller'?'selected':''}>À surveiller</option><option value="hs" ${m.etat_reference==='hs'?'selected':''}>HS</option></select><label>Notes</label><input class="retro" id="vm-notes-${m.id}" value="${esc(m.notes||'')}"></div><label><input type="checkbox" id="vm-suivi-${m.id}" ${m.suivi_peremption?'checked':''}> Contrôle obligatoire des péremptions</label>${expirationBlock(m.id,m.quantite,Array.isArray(m.dates_peremption)?m.dates_peremption:[])}<p><button class="retro" onclick="vehItemSave('${m.id}')">Enregistrer</button> <button class="retro danger" onclick="vehItemDelete('${m.id}')">Supprimer</button></p></div>`).join('')||'<p>Pas encore de matériel dans cette zone.</p>';
}
async function createVehicle(){const nom=el('veh-new-name').value.trim(),code=el('veh-new-code').value.trim();if(!nom)return alert('Indique un nom.');try{const d=check(await sb.from('cis_vehicules').insert({nom,code}).select());el('veh-new-name').value='';el('veh-new-code').value='';state.vehicle=d[0].id;state.zone=null;await load()}catch(e){error(e)}}
async function saveVehicle(){const v=state.vehicle;if(!v)return;try{check(await sb.from('cis_vehicules').update({nom:el('veh-name').value.trim(),code:el('veh-code').value.trim(),actif:el('veh-active').checked}).eq('id',v).select());await load()}catch(e){error(e)}}
async function createZone(){if(!state.vehicle)return alert('Choisis un véhicule.');const nom=el('veh-new-zone').value.trim();if(!nom)return alert('Indique le nom du coffre ou de la sous-catégorie.');try{const parent_id=parentValue('veh-new-parent'),parent=state.zones.find(z=>z.id===parent_id);const d=check(await sb.from('cis_vehicule_zones').insert({vehicule_id:state.vehicle,parent_id,nom,cote:parent?.cote||el('veh-new-side').value,ordre:state.zones.length}).select());el('veh-new-zone').value='';state.zone=d[0].id;await loadZones()}catch(e){error(e)}}
async function saveZone(){if(!state.zone)return;try{const nom=el('veh-zone-name').value.trim();if(!nom)throw Error('Indique un nom.');check(await sb.from('cis_vehicule_zones').update({nom,parent_id:parentValue('veh-zone-parent'),cote:el('veh-zone-side').value,ordre:Number(el('veh-zone-order').value)||0,actif:el('veh-zone-active').checked}).eq('id',state.zone).select());await loadZones()}catch(e){error(e)}}
function quantityValue(value){
 const n=Number(value);if(!Number.isSafeInteger(n)||n<1)throw Error('Indique une quantité entière supérieure à zéro.');return n;
}
function expirationInputs(id,quantity,dates=[]){
 return Array.from({length:quantity},(_,i)=>`<label class="veh-expiration-ligne"><span>Unité ${i+1}</span><input class="retro" type="date" data-veh-expiration="${i}" aria-label="Péremption unité ${i+1}" value="${esc(dates[i]||'')}"><button type="button" class="retro" onclick="vehScannerDate('${id}',${i})">Scanner</button></label>`).join('');
}
function expirationBlock(id,quantity,dates=[]){
 const n=dates.filter(Boolean).length;
 return `<details class="veh-expirations" ${n?'open':''}><summary>Dates de péremption — facultatif (${n}/${quantity})</summary><p>Une date par unité. Tu peux laisser les champs vides.</p><div id="vm-exp-${id}">${expirationInputs(id,quantity,dates)}</div></details>`;
}
function scannerDate(id,unit){
 if(!window.CISScanPeremption)return alert('Scanner indisponible. Recharge la page.');
 CISScanPeremption.open(result=>{const input=el('vm-exp-'+id)?.querySelector('[data-veh-expiration="'+unit+'"]');if(!input)return alert('Le matériel n’est plus affiché.');input.value=result.date;input.dispatchEvent(new Event('change',{bubbles:true}));});
}
function updateExpirationFields(id='new'){
 const input=el(id==='new'?'veh-new-qty':'vm-qty-'+id),box=el('vm-exp-'+id);
 if(!input||!box)return false;
 const quantity=Number(input.value);if(!Number.isSafeInteger(quantity)||quantity<1)return false;
 const old=[...box.querySelectorAll('[data-veh-expiration]')].map(x=>x.value||null);
 if(quantity===old.length)return true;
 if(quantity<old.length&&old.slice(quantity).some(Boolean)&&!confirm('La quantité diminue. Supprimer les dates des unités retirées ?')){input.value=String(old.length);return false;}
 box.innerHTML=expirationInputs(id,quantity,old);
 const summary=box.closest('details')?.querySelector('summary');
 if(summary)summary.textContent=`Dates de péremption — facultatif (${old.slice(0,quantity).filter(Boolean).length}/${quantity})`;
 return true;
}
function readExpirationDates(id,quantity){
 const box=el('vm-exp-'+id);if(!box)throw Error('Recharge la liste du matériel avant de sauvegarder.');
 const inputs=[...box.querySelectorAll('[data-veh-expiration]')];
 if(inputs.length!==quantity)throw Error('Vérifie les dates après la modification de quantité.');
 const dates=inputs.map(x=>{
  const value=x.value.trim();if(!value)return null;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T00:00:00Z'))||new Date(value+'T00:00:00Z').toISOString().slice(0,10)!==value)throw Error('Date de péremption invalide.');
  return value;
 });
 return dates.some(Boolean)?dates:[];
}
async function createItem(){
 if(!state.zone)return alert('Choisis un coffre.');
 const nom=el('veh-new-item').value.trim();if(!nom)return alert('Indique le matériel.');
 try{
  const quantite=quantityValue(el('veh-new-qty').value);if(!updateExpirationFields('new'))return;
  const dates_peremption=readExpirationDates('new',quantite);
  check(await sb.from('cis_vehicule_materiels').insert({zone_id:state.zone,nom,quantite,dates_peremption,suivi_peremption:!!el('vm-suivi-new')?.checked||dates_peremption.some(Boolean),ordre:state.items.length}).select());
  el('veh-new-item').value='';el('veh-new-qty').value='1';el('vm-exp-new').innerHTML=expirationInputs('new',1);
  await loadItems();
 }catch(e){error(e)}
}
async function saveItem(id){
 id=safeId(id);
 try{
  const quantite=quantityValue(el('vm-qty-'+id).value);if(!updateExpirationFields(id))return;
  const dates_peremption=readExpirationDates(id,quantite);
  check(await sb.from('cis_vehicule_materiels').update({nom:el('vm-name-'+id).value.trim(),quantite,dates_peremption,suivi_peremption:!!el('vm-suivi-'+id)?.checked||dates_peremption.some(Boolean),ordre:Number(el('vm-order-'+id).value)||0,etat_reference:el('vm-condition-'+id).value,notes:el('vm-notes-'+id).value.trim()}).eq('id',id).select());
  await loadItems();
 }catch(e){error(e)}
}
async function deleteItem(id){if(!confirm('Supprimer ce matériel de la configuration ? Les historiques passés resteront conservés.'))return;try{check(await sb.from('cis_vehicule_materiels').delete().eq('id',safeId(id)).select());await loadItems()}catch(e){error(e)}}
// Historique immuable : numéro permanent, identité et PDF couleur.
let vehHistoryRecords=[];let vehHistoryControles=[];let vehHistoryAbort;
window.vehHistoryCancelExport=()=>vehHistoryAbort?.abort();
const vehNum=r=>r.numero_inventaire!=null?'INV-'+String(r.numero_inventaire).padStart(6,'0'):'ID '+String(r.id||'').slice(0,8).toUpperCase();
const vehDate=d=>{const x=new Date(d);return Number.isNaN(x.getTime())?'Date inconnue':x.toLocaleString('fr-FR');};
const vehPerson=r=>r.controleur_nom||'Identité indisponible (ID : '+String(r.controle_par||'inconnu').slice(0,8)+')';
const vehParticipants=r=>{const snaps=Array.isArray(r.participants_noms)?r.participants_noms:[];if(!snaps.length)return vehPerson(r);return snaps.map(p=>[p.prenom,p.nom].filter(Boolean).join(' ')).join(', ');};
async function vehHistoryLoad(){
 vehHistoryAbort?.abort();const controller=new AbortController();vehHistoryAbort=controller;window.vehHistoryLastError=null;
 const st=el('veh-history-status'),list=el('veh-history-list');
 st.textContent='Chargement de l’historique…';list.innerHTML='';
 try{
  let res=await sb.from('cis_inventaires_vehicules').select('id,numero_inventaire,vehicule_nom,controle_par,personnes_presentes,participants_noms,created_at,details').order('created_at',{ascending:false}).limit(200).abortSignal(controller.signal);
  if(res.error && /numero_inventaire/i.test(res.error.message||'')){
   res=await sb.from('cis_inventaires_vehicules').select('id,vehicule_nom,controle_par,personnes_presentes,participants_noms,created_at,details').order('created_at',{ascending:false}).limit(200).abortSignal(controller.signal);
   if(!res.error)st.textContent='Installe le SQL v40 pour activer les numéros permanents.';
  }
  if(controller!==vehHistoryAbort)return;
  if(res.error)throw res.error;
  vehHistoryRecords=res.data||[];
  // Contrôles techniques stockés séparément : aucun impact sur les inventaires classiques.
  const ctResult=await sb.from('cis_controles_techniques_vlhr').select('id,vehicule_id,vehicule_nom,utilisateur_id,date_controle,sis_appartenance,immatriculation,controles,observations,verificateur_nom,verificateur_grade,date_creation').order('date_controle',{ascending:false}).limit(200).abortSignal(controller.signal);
  if(ctResult.error)throw Error('Lecture des contrôles techniques VLHR : '+ctResult.error.message);
  vehHistoryControles=ctResult.data||[];
  const ids=[...new Set(vehHistoryRecords.map(r=>r.controle_par).filter(Boolean))];
  if(ids.length){
   // La fonction SQL n'expose que les noms des auteurs d'inventaires à un administrateur autorisé.
   const names=await sb.rpc('cis_veh_inventaire_auteurs').abortSignal(controller.signal);
   if(!names.error && Array.isArray(names.data)){
    const byId=new Map(names.data.map(u=>[String(u.id),[u.prenom,u.nom].filter(Boolean).join(' ').trim()]));
    vehHistoryRecords.forEach(r=>{r.controleur_nom=byId.get(String(r.controle_par))||'';});
   }
  }
  if(controller!==vehHistoryAbort||controller.signal.aborted)return;
  st.textContent=vehHistoryRecords.length+' inventaire(s) et '+vehHistoryControles.length+' contrôle(s) technique(s) visibles — 200 plus récents maximum par catégorie.'+(vehHistoryRecords.some(r=>r.numero_inventaire==null)?' Installe le SQL v40 pour activer les numéros permanents.':'');
  const htmlControles=vehHistoryControles.map((r,i)=>`<div class="card" style="margin:10px 0;padding:16px"><strong>CTECH-${esc(String(r.id).replace(/-/g,'').slice(0,8).toUpperCase())} · VLHR — ${esc(vehDate(r.date_controle))}</strong><p>Document officiel Annexe 21</p><button class="retro" onclick="vehHistoryControlePDF(${i})">Télécharger le document complété</button></div>`).join('');
  list.innerHTML=htmlControles+vehHistoryRecords.map((r,i)=>{
   const zones=Array.isArray(r.details)?r.details:[];
   const items=zones.flatMap(z=>Array.isArray(z.materiels)?z.materiels:[]);
   const ok=items.filter(m=>m.etat==='bon').length,watch=items.filter(m=>m.etat==='a_surveiller').length,hs=items.filter(m=>m.etat==='hs').length;
   if(window.CISControleVLHR?.estControle(r))return `<div class="card" style="margin:10px 0;padding:16px"><strong>Contrôle technique VLHR — ${esc(vehDate(r.created_at))}</strong><p>Document officiel Annexe 21</p><button class="retro" onclick="vehHistoryPDF(${i})">Télécharger le document complété</button></div>`;
   return `<div class="card" style="margin:10px 0;padding:16px"><strong>${esc(vehNum(r))} · ${esc(r.vehicule_nom)}</strong><p>${esc(vehDate(r.created_at))}<br>Enregistré par : <strong>${esc(vehPerson(r))}</strong><br>Réalisé par : <strong>${esc(vehParticipants(r))}</strong><br>${zones.length} coffre(s) / zone(s)</p><p><span style="color:#187a3a;font-weight:bold">● ${ok} Bon</span> &nbsp; <span style="color:#a17b00;font-weight:bold">● ${watch} À surveiller</span> &nbsp; <span style="color:#bf2525;font-weight:bold">● ${hs} HS</span></p><button class="retro" onclick="vehHistoryPDF(${i})">Enregistrer le PDF sous…</button></div>`;
  }).join('');
  if(!vehHistoryControles.length&&!vehHistoryRecords.length)list.innerHTML='<p>Aucun inventaire ni contrôle technique enregistré pour le moment.</p>';
  window.actualiserChoixExportsVehicules?.();
 }catch(e){if(controller!==vehHistoryAbort)return;window.vehHistoryLastError=e?.message||'Erreur de lecture';st.textContent='Historique indisponible : '+window.vehHistoryLastError;console.error('Historique véhicules',e)}
}
window.vehHistoryControlePDF=async function(i){
 try{const r=vehHistoryControles[i];if(!r)throw Error('Contrôle introuvable.');const d=window.CISControleVLHR.depuisTable(r);(await window.CISControleVLHR.pdf(d)).save('CTECH-'+String(r.id).replace(/-/g,'').slice(0,8).toUpperCase()+'-VLHR.pdf');}
 catch(e){error(e);}
};
function vehUnitePDF(doc,u,x,y,width){const valide=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;const lignes=[`Unité ${u.unite} - ${u.code?'QR '+u.code:'saisie manuelle'}`,u.absente?'ABSENTE':[u.date?'Péremption : '+u.date.split('-').reverse().join('/'):'',valide(u.niveau_pct)?'Niveau : '+u.niveau_pct+' %':''].filter(Boolean).join(' | ')];doc.setFillColor(242,246,249);doc.roundedRect(x,y,width,25,1.5,1.5,'F');doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(35,52,65);lignes.forEach((t,i)=>doc.text(t,x+5,y+7+i*5));if(!u.absente&&valide(u.niveau_pct)){const cx=x+width-24,cy=y+18,r=13;doc.setDrawColor(93,113,126);doc.setLineWidth(.5);let prev;for(let n=0;n<=100;n+=5){const a=Math.PI*(1-n/100),p=[cx+Math.cos(a)*r,cy-Math.sin(a)*r];if(prev)doc.line(...prev,...p);prev=p;}const a=Math.PI*(1-u.niveau_pct/100);doc.setDrawColor(190,48,48);doc.setLineWidth(1);doc.line(cx,cy,cx+Math.cos(a)*(r-2),cy-Math.sin(a)*(r-2));doc.setFontSize(6);doc.text('0',cx-r-2,cy+3);doc.text('100',cx+r-3,cy+3);}return 28;}
async function vehHistoryPDF(i){
 try{
 const r=vehHistoryRecords[i];if(!r)return;
 if(window.CISControleVLHR?.estControle(r)){(await window.CISControleVLHR.pdf(r)).save('controle-technique-VLHR-'+String(r.created_at).slice(0,10)+'.pdf');return;}
 const PDF=window.jspdf?.jsPDF;if(!PDF)return alert('Le générateur PDF est indisponible. Recharge la page.');
 const doc=new PDF({unit:'mm',format:'a4'});
 const W=210,H=297,margin=14;let y=0,page=0;
 const palette={bon:[28,134,75],a_surveiller:[189,140,20],hs:[190,43,43],autre:[111,119,130]};
 const label={bon:'BON',a_surveiller:'À SURVEILLER',hs:'HS'};
 const clean=v=>String(v??'').replace(/[\u0000-\u001f]/g,' ').trim();
 const text=(value,x,yy,size=10,bold=false,color=[35,45,58])=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);doc.text(clean(value),x,yy);};
 const footer=()=>{doc.setDrawColor(221,226,232);doc.line(margin,282,W-margin,282);text('CIS LE CHESNE  |  DOCUMENT DE TRAÇABILITÉ',margin,288,7,false,[110,119,130]);doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(110,119,130);doc.text('Page '+page,W-margin,288,{align:'right'});};
 const newPage=()=>{if(page){footer();doc.addPage();}page++;y=19;text('CIS LE CHESNE',margin,y,11,true,[29,52,72]);doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(29,52,72);doc.text(vehNum(r),W-margin,y,{align:'right'});doc.setDrawColor(220,226,232);doc.line(margin,24,W-margin,24);y=31;};
 const ensure=h=>{if(y+h>276)newPage();};
 const wrapped=(value,x,width,size=9,color=[47,56,67],bold=false)=>{
  doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);
  const lines=doc.splitTextToSize(clean(value),width);
  const lineHeight=size*.48+1.3;ensure(lines.length*lineHeight+2);
  doc.setTextColor(...color);lines.forEach(t=>{doc.text(t,x,y);y+=lineHeight;});
 };
 const items=(Array.isArray(r.details)?r.details:[]).filter(z=>z.type!=='technique').flatMap(z=>Array.isArray(z.materiels)?z.materiels:[]);
 const counts={bon:items.filter(m=>m.etat==='bon').length,a_surveiller:items.filter(m=>m.etat==='a_surveiller').length,hs:items.filter(m=>m.etat==='hs').length};
 // jsPDF démarre avec une page vide : on la remplace par une page maîtrisée.
 newPage();
 text('RAPPORT D’INVENTAIRE VÉHICULE',margin,y,14,true,[25,49,72]);y+=7;
 doc.setFillColor(242,246,249);doc.roundedRect(margin,y,W-2*margin,24,2,2,'F');
 text('VÉHICULE',margin+5,y+5.5,7,true,[102,113,125]);text(r.vehicule_nom,margin+5,y+12,11,true);
 doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(25,49,72);doc.text('N° '+vehNum(r),W-margin-5,y+8,{align:'right'});
 text('Date : '+vehDate(r.created_at),margin+5,y+19,8);
 y+=28;
 doc.setFont('helvetica','bold');doc.setFontSize(9);for(const ligneParticipant of doc.splitTextToSize(clean('Contrôle réalisé par : '+vehParticipants(r)),W-2*margin)){ensure(6);text(ligneParticipant,margin,y,9,true);y+=5.6;}y+=1;
 const cardW=(W-2*margin-8)/3;
 [['bon','BON'],['a_surveiller','À SURVEILLER'],['hs','HS']].forEach(([key,t],idx)=>{
  const x=margin+idx*(cardW+4),c=palette[key];doc.setFillColor(...c);doc.roundedRect(x,y,cardW,14,2,2,'F');
  text(String(counts[key]),x+5,y+7,11,true,[255,255,255]);text(t,x+5,y+11.5,6.5,true,[255,255,255]);
 });y+=19;
 for(const z of (Array.isArray(r.details)?r.details:[])){
  if(z.type==='annexe'){ensure(22);for(const phrase of CISTechnique.annexeTextes(z)){doc.setFont('helvetica','normal');doc.setFontSize(9);for(const ligneAnnexe of doc.splitTextToSize(clean(phrase),W-2*margin)){ensure(6);text(ligneAnnexe,margin,y,9);y+=5.6;}y+=3;}continue;}
  if(z.type==='technique'){ensure(62);y+=CISTechnique.pdf(doc,z,margin,y,W-2*margin);if(z.observation){doc.setFont('helvetica','normal');doc.setFontSize(9);for(const ligneTechnique of doc.splitTextToSize(clean('Observation technique : '+z.observation),W-2*margin)){ensure(6);text(ligneTechnique,margin,y,9);y+=5.6;}y+=4;}continue;}
  ensure(13);doc.setFillColor(36,61,83);doc.roundedRect(margin,y,W-2*margin,8,1.5,1.5,'F');
  text((z.zone_nom||'Zone').toUpperCase(),margin+4,y+5.5,9,true,[255,255,255]);y+=11;
  const zoneItems=Array.isArray(z.materiels)?z.materiels:[];
  if(!zoneItems.length){wrapped('Aucun matériel enregistré',margin+3,W-2*margin-6,9);y+=3;}
  for(const m of zoneItems){
   const key=palette[m.etat]?m.etat:'autre',c=palette[key];
   doc.setFont('helvetica','normal');doc.setFontSize(9);
   const ecartQuantite=m.quantite_constatee!=null&&Number(m.quantite_constatee)!==Number(m.quantite);
    const name=clean(m.nom||'Matériel')+'  × '+(m.quantite||1);
    const ligneQuantite=ecartQuantite?'QUANTITÉ NON CONFORME : '+m.quantite_constatee+' constaté(s) / '+m.quantite+' prévu(s)':'';
   const nameLines=doc.splitTextToSize(name,125);
   const obs=m.observation?doc.splitTextToSize('Observation : '+clean(m.observation),W-2*margin-12):[];
   const height=Math.max(9,3.5+nameLines.length*3.7+obs.length*3.6+(ecartQuantite?5:0));
   ensure(height+2+(m.controle_unites?.length?28:0));
   doc.setFillColor(247,249,251);doc.roundedRect(margin,y,W-2*margin,height,1.5,1.5,'F');
   doc.setFillColor(...c);doc.roundedRect(margin+2,y+1.5,2.5,height-3,1,1,'F');
   doc.setTextColor(42,53,65);doc.setFontSize(8.5);doc.setFont('helvetica','bold');doc.text(nameLines,margin+8,y+5.8);
   const badge=label[key]||'NON RENSEIGNÉ';doc.setFontSize(7.5);doc.setTextColor(...c);doc.text(badge,W-margin-5,y+5.8,{align:'right'});
   if(obs.length){doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(88,97,107);doc.text(obs,margin+8,y+5.8+nameLines.length*3.7);}
    if(ecartQuantite){doc.setFont('helvetica','bold');doc.setFontSize(8);doc.setTextColor(190,35,35);doc.text(ligneQuantite,margin+8,y+5.8+nameLines.length*3.7+obs.length*3.6);}
   y+=height+2;
   for(const unite of (m.controle_unites||[])){if(y+28>276){newPage();wrapped((m.nom||'Matériel')+' (suite)',margin+6,W-2*margin-12,9,[35,45,58],true);y+=2;}ensure(28);y+=vehUnitePDF(doc,unite,margin+6,y,W-2*margin-6);}
  }
  y+=2;
 }
 ensure(13);y+=2;wrapped('Référence permanente : '+r.id,margin,W-2*margin,7,[107,117,128]);
 footer();
 const filename='inventaire-'+String(r.numero_inventaire??r.id).replace(/[^a-z0-9-]/gi,'-')+'-'+String(r.vehicule_nom||'vehicule').replace(/[^a-z0-9-]/gi,'-')+'.pdf';
 await window.enregistrerDocumentAdmin(doc.output('blob'),filename);
 }catch(e){alert('Export impossible : '+(e?.message||String(e)));}
}
window.vehHistoryLoad=vehHistoryLoad;
window.vehHistoryPDF=vehHistoryPDF;

Object.assign(window,{vehDatesQuantite:updateExpirationFields,vehScannerDate:scannerDate,vehLoad:load,vehSelect:select,vehZoneSelect:zoneSelect,vehZoneNewChild:newChild,vehCreate:createVehicle,vehSave:saveVehicle,vehZoneCreate:createZone,vehZoneSave:saveZone,vehItemCreate:createItem,vehItemSave:saveItem,vehItemDelete:deleteItem});
window.vehHistoryExportRecords=()=>[
 ...vehHistoryRecords.map((r,index)=>({id:String(r.id),index,vehicle:r.vehicule_nom||"Véhicule non renseigné",label:vehNum(r)+" — "+vehDate(r.created_at)})),
 ...vehHistoryControles.map((r,index)=>({id:String(r.id),index,ctech:true,vehicle:r.vehicule_nom||'VLHR',label:'CTECH-'+String(r.id).replace(/-/g,'').slice(0,8).toUpperCase()+' — '+vehDate(r.date_controle)}))
];
})();




