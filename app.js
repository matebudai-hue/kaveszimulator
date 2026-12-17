import {api, code, validCode, read, save} from './room/client.js';
import { roles, categoryNames, drinks, menuExtras, fieldNames, sugarTypes, fields, sweetLine } from './catalog.js?v=kavebab3';
import { Counter } from './counter.js?v=terem1';

const byId = id => document.getElementById(id);
const home = byId('home');
const bar = byId('bar');
const choices = byId('choices');
const next = byId('next');
const question = byId('question');
const error = byId('save-error');
const guide = byId('guide');
const counter = new Counter();
const orderTitles = ['Így kérem a kávém', 'Ezt készítem a vendégnek', 'Ezt adnám a vendégnek'];
const receiptTitles = ['Ezt kértem', 'Ezt adtam', 'Ezt adtam volna'];

let session = null;
let step = 'drink';
let finished = false;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
}

function button(label, attr, value, selected, className = 'opt', key = '') {
  return '<button type="button" class="'+className+'" data-'+attr+'="'+escapeHtml(value)+'"'
    +(key ? ' data-key="'+key+'"' : '')+' aria-pressed="'+selected+'">'+escapeHtml(label)+'</button>';
}

function group(legend, buttons) {
  return '<fieldset><legend>'+escapeHtml(legend)+'</legend><div class="opts">'+buttons.join('')+'</div></fieldset>';
}

function ingredientGroup(key, options, legend = fieldNames[key]) {
  const order = session.order;
  return group(legend, options.map(value => button(value, 'value', value, order[key]===value, 'opt', key)));
}

// Resolve dependent defaults in catalog order (milk before temperature, serving before lid).
function completeOrder(selection) {
  const order = {drink:selection.drink};
  for (const key of Object.keys(fieldNames)) {
    if (key === 'drink') continue;
    const options = fields(order)[key];
    if (options) order[key] = options.includes(selection[key]) ? selection[key] : options[0];
  }
  return order;
}

function orderOptions(order) {
  const controls = Object.entries(fields(order))
    .filter(([key]) => key !== 'drink')
    .map(([key, values]) => ingredientGroup(key, values));
  return '<section class="menu-foot"><h2>'+orderTitles[session.role]+'</h2><div class="guest-options">'+controls.join('')+'</div></section>';
}

function orderMenu() {
  const groups = categoryNames.map((name, categoryIndex) => {
    const coffees = Object.entries(drinks)
      .filter(([, drink]) => drink.category === categoryIndex)
      .map(([id, drink]) => button(drink.name, 'value', id, session.order.drink === id, 'menu-name', 'drink'));
    return '<section><h2>'+escapeHtml(name)+'</h2><div class="menu-names">'+coffees.join('')+'</div></section>';
  });
  const list = '<div class="menu-columns">'+groups.join('')+'</div>';
  return session.order.drink ? list + orderOptions(session.order) : list;
}

function openGuide(section) {
  if (!byId('guide-body').hasChildNodes()) {
    const groups = categoryNames.map((name,index) => {
      const entries = Object.values(drinks).filter(d => d.category === index)
        .map(d => '<dt>'+escapeHtml(d.name)+'</dt><dd>'+escapeHtml(d.description)+'</dd>');
      return '<h3>'+escapeHtml(name)+'</h3><dl>'+entries.join('')+'</dl>';
    });
    const extras = menuExtras.map(([name,desc]) => '<dt>'+escapeHtml(name)+'</dt><dd>'+escapeHtml(desc)+'</dd>');
    byId('guide-body').innerHTML = '<div id="guide-drinks">'+groups.join('')+'</div><div id="guide-extras"><h3>Extrák</h3><dl>'+extras.join('')+'</dl></div>';
  }
  guide.showModal();
  guide.scrollTop = section === 'extras' ? byId('guide-extras').offsetTop - guide.querySelector('.guide-head').offsetHeight - 8 : 0;
}

guide.querySelector('.guide-jumps').addEventListener('click', e => {
  const link = e.target.closest('a[href^="#"]');
  if (!link) return;
  e.preventDefault();
  guide.querySelector(link.hash)?.scrollIntoView({block:'start'});
});
guide.addEventListener('click', event => { if (event.target === guide) {
  const r = guide.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) guide.close();
} });

function detailBlock(order) {
  const items = Object.entries(fieldNames).filter(([key]) => key !== 'drink' && Object.hasOwn(order,key)).map(([key,label]) => {
    let value = order[key];
    if (key==='qty') value = parseInt(value,10)+' kocka';
    return '<div><dt>'+escapeHtml(label)+'</dt><dd>'+escapeHtml(value)+'</dd></div>';
  });
  return '<section class="detail" aria-label="A rendelés részletei"><dl>'+items.join('')+'</dl></section>';
}

function showStep(focus = false, effect = '') {
  const order = session.order;
  const role = roles[session.role];
  const briefing = step === 'brief';
  bar.classList.toggle('guest', !briefing);
  bar.dataset.view = briefing ? 'brief' : 'drink';
  bar.dataset.preview = String(Boolean(order.drink));
  question.textContent = briefing ? (session.role === 1 ? 'A pultnál' : 'A beszélgetés') : 'Itallap';
  byId('role-label').textContent = role.action;
  byId('back').hidden = session.role===0 || briefing;
  byId('back').textContent = 'Vissza';
  error.hidden = true;
  if (briefing) {
    const instructions = session.role===1
      ? 'Beszélgess a vendéggel. Ha jól jön, ott a kezed ügyében a nyomtatott itallap.'
      : 'Hallgasd meg a beszélgetést. Ugyanazt az itallapot használhatod, amit a barista.';
    const action = session.role===1 ? 'A beszélgetés végén állítsd össze, mit adnál a vendégnek.' : 'Utána önállóan állítsd össze, milyen kávét adnál a hallottak alapján.';
    choices.innerHTML = '<p class="brief-copy">'+instructions+'</p><button class="guide-trigger" type="button" data-guide>Megnyitom az itallapot</button><a class="pdf-link" href="itallap/nyomtathato.pdf?v=kavebab3" target="_blank" rel="noopener">Nyomtatható itallap (A4)</a><p class="brief-after">'+action+'</p>';
  } else {
    choices.innerHTML = orderMenu();
  }
  next.textContent = briefing ? 'Kávé összeállítása' : ['Rendelés rögzítése', 'Ezt adom', 'Ezt adnám'][session.role];
  next.disabled = !briefing && !order.drink;
  if (!briefing && order.drink) counter.update(order, effect);
  else counter.stop();
  if (focus) {
    window.scrollTo(0,0);
    question.focus({preventScroll:true});
  }
}

function showReceipt(focus) {
  finished = true;
  bar.dataset.view = 'receipt';
  const order = session.order;
  byId('back').hidden = true;
  question.textContent = receiptTitles[session.role];
  const name = drinks[order.drink].name;
  choices.innerHTML = '<h2 class="served">'+escapeHtml(name)+'</h2>'+detailBlock(order);
  counter.update(order);
  counter.serve();
  next.textContent = 'Beküldve · '+identity.table+'. asztal';
  next.disabled = true;
  window.scrollTo(0,0);
  if (focus) question.focus({preventScroll:true});
}

const slot='player.'+code;
let identity, revision=0, syncTimer, busy=false;
const draftSlot=()=>slot+'.draft.'+identity.id;
function persistDraft(){
  const data={revision:++revision,order:{...session.order},step};
  save(draftSlot(),data);clearTimeout(syncTimer);
  syncTimer=setTimeout(()=>sendDraft(data),400);
}
async function sendDraft(data){
  if(!session || finished || !data.order.drink)return;
  try {const saved=await api(code,'draft',identity.key,data);
    if (saved.role!==session.role || saved.table!==identity.table) {applyPlayer(saved);showStep(false)}}
  catch(e){if(!finished && revision===data.revision){byId('announcement').textContent=e.message;syncTimer=setTimeout(()=>sendDraft(data),4000)}}
}
async function saveOrder(){
  if(busy)return;
  busy=true; next.disabled=true;clearTimeout(syncTimer);
  try{
    const result=await api(code,'submit',identity.key,{order:session.order,revision:++revision});
    applyPlayer(result);showReceipt(true);
  }catch(e){error.textContent=e.message;error.hidden=false;next.disabled=false}
  finally{busy=false}
}
function applyPlayer(p){
  identity.id=p.id;identity.role=p.role;identity.table=p.table;identity.joined=true;save(slot,identity);
  session={id:p.id,role:p.role,order:p.order||{}};revision=Math.max(revision,p.revision||0);
}
function resume(p){
  applyPlayer(p);home.hidden=true;bar.hidden=false;
  const draft=read(draftSlot());
  step=p.role===0?'drink':'brief';
  if(draft?.order?.drink || p.order?.drink || draft?.step==='drink')step='drink';
  if(!p.submitted && draft?.revision>=(p.revision||0)){revision=draft.revision;session.order=draft.order;if(draft.order?.drink)sendDraft(draft)}
  finished=false;bar.classList.add('guest');bar.dataset.preview=String(!!session.order.drink);
  if(p.submitted){byId('role-label').textContent=roles[p.role].action;showReceipt(true)}else showStep(true);
}
let occupied=[];
function displaySeats(){
  const table=+byId('table-number').value;
  document.querySelectorAll('button[data-role]').forEach(btn=>{
    const taken=occupied.some(x=>x.table===table && x.role===+btn.dataset.role);
    btn.disabled=taken;btn.querySelector('span').textContent=roles[+btn.dataset.role].action+(taken?' · foglalt':'');
  });
}
async function seats(){
  occupied=(await api(code,'seats')).seats;
  const select=byId('table-number'),old=+select.value||1;
  const count=Math.min(40,Math.max(6,old,...occupied.map(s=>s.table+1)));
  select.replaceChildren(...Array.from({length:count},(_,i)=>new Option((i+1)+'. asztal',i+1)));select.value=old;displaySeats();
}
async function enter(role,recovery){
  if(busy)return;
  if(!recovery&&!byId('seat-form').reportValidity())return;
  busy=true;
  try{
    identity=read(slot)||{id:crypto.randomUUID(),key:crypto.randomUUID()};save(slot,identity);
    const p=await api(code,recovery?'recover':'join',identity.key,recovery?{recovery}:{id:identity.id,role,table:+byId('table-number').value,name:byId('person-name').value.trim()});resume(p);
  }catch(e){byId('entry-error').textContent=e.message;await seats().catch(()=>{})}finally{busy=false}
}
byId('table-number').onchange=displaySeats;
byId('seat-form').onsubmit=e=>e.preventDefault();
byId('recover').onsubmit=e=>{e.preventDefault();enter(null,byId('recover-code').value.trim())};
home.addEventListener('click',e=>{const btn=e.target.closest('button[data-role]');if(btn)enter(+btn.dataset.role)});
async function start(){
  if(!validCode(code)){location.replace('./');return}
  identity=read(slot);
  try{
    if(identity?.key){
      try{resume(await api(code,'state',identity.key));return}catch(e){if(e.status!==403)throw e;if(identity.joined){identity={id:crypto.randomUUID(),key:crypto.randomUUID()};save(slot,identity)}}
    }
    await seats();byId('entry-info').textContent='Szobakód · '+code;
  }catch(e){byId('entry-error').textContent=e.message+' Az újrapróbáláshoz frissítsd az oldalt.'}
  home.hidden=false;
}
const art = byId('poster-art');
function fallbackPoster() { art.parentElement.classList.add('fallback'); }
art.addEventListener('error', fallbackPoster);
if (art.complete && !art.naturalWidth) fallbackPoster();

choices.addEventListener('click', event => {
  const btn = event.target.closest('button');
  if (!btn || busy || finished || !session) return;
  const data = btn.dataset;
  if (data.guide !== undefined) { openGuide('all'); return; }
  const order = session.order;
  const allowed = fields(order);
  let effect = '';
  if (data.key && allowed[data.key]?.includes(data.value)) {
    const {key,value} = data;
    order[key] = value;
    if (key==='sweet' && sugarTypes.includes(value)) {
      if (!order.qty) order.qty='1 adag';
      effect='sugar';
    } else if (key==='milk' && value!=='Tej nélkül') effect='milk';
    else if (key==='sweet' && value==='Méz') effect='honey';
    else if (key==='syrup' && value!=='Szirup nélkül') effect='syrup';
    else if ((key==='ice' && value==='Jéggel') || (key==='sweet' && value==='Pötyi')) effect='ripple';
    else effect='reset';
  } else return;
  session.order = completeOrder(order);
  persistDraft();
  if (effect==='reset') { counter.stop(); effect=''; }
  showStep(false, effect);
  // Keep keyboard and screen-reader focus on the same option after dependent controls change.
  const key = Array.from(choices.querySelectorAll('button')).find(other =>
    Object.keys(data).every(name=>other.dataset[name]===data[name]));
  key?.focus({preventScroll:true});
  if (effect==='sugar') byId('announcement').textContent = sweetLine(session.order);
});

byId('back').onclick=()=>{step='brief';showStep(true)};
next.onclick=()=>{
  if (!session || finished || next.disabled || busy) return;
  if(step==='brief'){step='drink';persistDraft();showStep(true);return}
  saveOrder();
};
window.addEventListener('online',()=>{if(session&&!finished && session.order.drink)sendDraft(read(draftSlot())||{order:session.order,revision})});
start();
setInterval(()=>{if(!document.hidden && !home.hidden && validCode(code) && !busy) seats().catch(()=>{})},5000);
