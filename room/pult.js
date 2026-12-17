import {api, code, validCode, esc, read, save, roleNames, url} from './client.js';
import {ready, scene, compare, paint, value} from './compare.js';
import {fieldNames} from '../catalog.js?v=kavebab3';
const app=document.querySelector('#app'),dialog=document.querySelector('#dialog'),notice=document.querySelector('#notice');
let room=read('trainer'),state,selected=null,last='',timer,busy=false;
const screenKey=new URLSearchParams(location.hash.slice(1)).get('vetito');
const projector=!!screenKey,roomCode=projector?code:room?.code;
const tableName=n=>n+'. asztal';
const btn=(action,label,cls='outline',disabled=false)=>'<button type="button" class="'+cls+'" data-action="'+action+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const viewerUrl=()=>url('index.html',room.code)+'#vetito='+encodeURIComponent(room.screen);
let messageTimer;
function message(s){notice.textContent=s;clearTimeout(messageTimer);messageTimer=setTimeout(()=>{notice.textContent=''},7000)}
function qrBox(c){
 const qr=window.qrcode(0,'M');qr.addData(url('resztvevo.html',c));qr.make();
 return '<div class="qr">'+qr.createSvgTag({cellSize:6,margin:24,scalable:true})+'</div><p class="roomcode">'+esc(c)+'</p>';
}
function modal(markup){
 dialog.innerHTML=markup+'<button type="button" class="outline" data-action="close">Bezárás</button>';
 if(!dialog.open)dialog.showModal();
}
function header(right='',name='Tréneri pult'){
 return '<header><div class="brand">Kávézószimulátor<i>'+name+'</i></div><div class="topright">'+right+'</div></header>';
}
function memberList(){
 const tables=new Map();
 for(const p of state.players){if(!tables.has(p.table))tables.set(p.table,[]);tables.get(p.table).push(p)}
 return tables;
}
function roster(t,seats){
 const columns=seats.some(p=>p.role===2)?3:2;
 const cells=Array.from({length:columns},(_,role)=>{
   const p=seats.find(s=>s.role===role);
   return '<span>'+esc(p?.name||roleNames[role])+'<small>'+(!p?'Szabad hely':p.submitted?esc(value('drink',p.order.drink)):'Még választ')+'</small></span>'
 }).join('');
 const done=ready(seats),sent=seats.filter(p=>p.submitted).length;
 return '<button class="roster '+(selected===t?'sel':'')+'" aria-pressed="'+(selected===t)+'" data-table="'+t+'"><div class="rowhead"><strong>'+tableName(t)+'</strong><span class="'+(done?'ready':'waiting')+'">'+(done?'✓ Kész':sent+' beküldve')+'</span></div><div class="rc" style="--n:'+columns+'">'+cells+'</div></button>';
}
// Measure the rendered slide again when the viewport, fonts or order details change.
const slideObserver = projector ? new ResizeObserver(fitSlide) : null;
function fitSlide(){
  const slide=app.querySelector('.screen');
  if(!slide)return;
  const scale=Math.min(1,app.clientHeight/Math.max(1,slide.offsetHeight),app.clientWidth/Math.max(1,slide.scrollWidth));
  slide.style.setProperty('--slide-scale',String(scale));
}
function draw(){
 if(projector){
   const proj=state.projection;
   app.innerHTML='<div class="screen">'+header(proj?'<b>'+tableName(proj.table)+'</b>':'','Kivetítő')+(proj?scene(proj.players,'big')+compare(proj.players):'<section class="qrstage"><h1>Foglalj helyet!</h1>'+qrBox(code)+'<p>Olvasd be a QR-kódot, majd válassz asztalt és szerepet.</p></section>')+'</div>';
   app.classList.add('projection-frame');
   if(proj)paint(proj.players);
   slideObserver.disconnect();
   slideObserver.observe(app);
   slideObserver.observe(app.firstElementChild);
   fitSlide();
   return;
 }
 const tables=memberList(),done=[...tables.values()].filter(ready).length;
 if(!tables.has(selected))selected=tables.keys().next().value??null;
 const seats=tables.get(selected)||[],complete=ready(seats);
 let detail='<div class="empty">A kiválasztott asztal rendelései itt jelennek meg.</div>';
 if(seats.length){
   const partial=seats.map(p=>'<div class="detailrow"><b>'+roleNames[p.role]+' · '+esc(p.name)+'</b><br>'+(p.submitted?Object.entries(fieldNames).filter(([k])=>k in p.order).map(([k])=>esc(value(k,p.order[k]))).join(' · '):'Még választ')+'</div>').join('');
   detail='<div class="ph"><h2>'+tableName(selected)+'</h2>'+btn('project','Kivetítem','act',!complete)+'</div>'+scene(seats,'mini')+(complete?compare(seats):'<div class="pending">'+partial+'</div>')+'<div class="foot">'+btn('manage','Ültetés és visszalépés','linkbtn')+'</div>';
 }
 const current='Vetítőn: <b>'+(state.projected?tableName(state.projected):'Belépési QR')+'</b>';
 app.innerHTML=header('<span>'+current+'</span>'+btn('qr','Belépési QR')+'<a href="'+esc(viewerUrl())+'" target="_blank" rel="noopener">Kivetítő megnyitása</a>')+
 '<main class="dash"><div class="title"><h1>Asztalok</h1><p><strong>'+tables.size+' asztalból '+done+' kész</strong> · '+state.players.length+' résztvevő</p></div><div class="panes"><div class="panel"><div class="ph"><h2>A terem</h2><span class="small">Beküldött rendelések</span></div>'+
 ([...tables].map(([t,seats])=>roster(t,seats)).join('')||'<div class="empty">Várjuk a résztvevőket. Nyisd meg a kivetítőt a közös belépési QR-kódhoz.</div>')+
 '<div class="foot"><span class="small">Szoba · '+room.code+'</span>'+btn('new','Új tréning','linkbtn')+'</div></div><section id="detail" class="panel">'+detail+'</section></div></main>';
 if(seats.length)paint(seats);
}
async function refresh(force=false){
 clearTimeout(timer);
 try{
   state=await api(projector?code:room.code,'state',projector?screenKey:room.key);
   const signature=JSON.stringify(state);if(force||signature!==last){last=signature;draw()}
 }catch(e){if(!state)app.innerHTML=header()+'<section class="start panel"><h2>'+esc(e.message)+'</h2>'+btn('retry','Újrapróbálom')+(!projector?btn('new','Új tréning'):'')+'</section>';else message(e.message)}
 finally{timer=setTimeout(()=>refresh(),document.hidden?6000:2500)}
}
function manage(){
 const seats=state.players.filter(p=>p.table===selected);
 modal('<h2>'+tableName(selected)+'</h2><label>Résztvevő<select id="who">'+seats.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' · '+roleNames[p.role]+'</option>').join('')+'</select></label><div class="actions"><label>Asztal<input id="where" type="number" min="1" max="40" value="'+selected+'"></label><label>Szerep<select id="what">'+roleNames.map((r,i)=>'<option value="'+i+'">'+r+'</option>').join('')+'</select></label></div><div class="actions">'+btn('move','Átültetem')+btn('restore','Visszalépési kód')+'</div><p id="management-result" role="status"></p>');
 const who=dialog.querySelector('#who'),what=dialog.querySelector('#what');who.onchange=()=>{what.value=seats.find(p=>p.id===who.value).role};who.onchange();
}
function welcome(){
 app.innerHTML=header()+'<main class="dash"><div class="title"><h1>Asztalok</h1></div><div class="panes"><div class="panel"><div class="ph"><h2>A terem</h2></div><div class="empty"><p>Nyiss egy tréninget. A résztvevők a szoba QR-kódjával ülhetnek asztalhoz.</p>'+btn('create','Új tréning indítása','act')+'</div></div><section class="panel"><div class="idle-scene" role="img" aria-label="Üres kávézóasztal budapesti utcára néző ablakkal"></div><div class="empty">Itt látod majd a kiválasztott asztal rendeléseit.</div></section></div></main>';
}
async function create(){
 let pending=read('pending');
 if(!pending){
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',bytes=crypto.getRandomValues(new Uint8Array(6));
  pending={code:Array.from(bytes,b=>alphabet[b%alphabet.length]).join(''),key:crypto.randomUUID(),screen:crypto.randomUUID()};save('pending',pending);
 }
 try{await api(pending.code,'create',pending.key,{screen:pending.screen})}catch(e){if(e.status===409)save('pending',null);throw e}
 room=pending;save('trainer',room);save('pending',null);selected=null;state=null;last='';dialog.close();await refresh(true);showQR();
}
function showQR(){modal('<h2>Belépés a tréningbe</h2>'+qrBox(room.code)+'<p><a href="'+esc(url('resztvevo.html',room.code))+'">Résztvevői belépő megnyitása</a></p>'+btn('projectqr','QR-kód a vászonra','act'))}
document.addEventListener('click',async e=>{
 const row=e.target.closest('[data-table]');if(row){selected=+row.dataset.table;draw();if(innerWidth<851)document.querySelector('#detail').scrollIntoView();return}
 const el=e.target.closest('[data-action]');if(!el||busy)return;
 busy=true;try{
  switch(el.dataset.action){
   case 'close':dialog.close();break;
   case 'retry':await refresh(true);break;
   case 'new':modal('<h2>Új tréninget indítasz?</h2><p>Új szobakódot kapsz. A jelenlegi tréneri pultot az új szoba váltja fel.</p>'+btn('create','Új szoba indítása','act'));break;
   case 'create':await create();break;
   case 'qr':showQR();break;
   case 'manage':manage();break;
   case 'project':case 'projectqr':{
    const t=el.dataset.action==='project'?selected:null;
    await api(room.code,'project',room.key,{table:t});dialog.close();await refresh(true);message(t?tableName(t)+' a vásznon.':'A belépési QR-kód a vásznon.');break;
   }
   case 'restore':{
    const data=await api(room.code,'restore',room.key,{id:dialog.querySelector('#who').value});dialog.querySelector('#management-result').textContent='Visszalépési kód (10 perc): '+data.recovery;break;
   }
   case 'move':{
    await api(room.code,'move',room.key,{id:dialog.querySelector('#who').value,table:+dialog.querySelector('#where').value,role:+dialog.querySelector('#what').value});dialog.close();await refresh(true);break;
   }
  }
 }catch(err){const target=dialog.querySelector('#management-result');if(dialog.open&&target)target.textContent=err.message;else message(err.message)}
 finally{busy=false}
});
if(projector&&!validCode(code))app.textContent='Érvénytelen kivetítőlink.';
else if(projector||room)refresh(true);
else welcome();
