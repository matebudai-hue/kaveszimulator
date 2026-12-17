import { roles, categoryNames, drinks, menuExtras, fieldNames, sugarTypes, fields, cleanOrder, stepFields, stepsFor, readyFor, sweetLine } from './catalog.js?v=tolgy1';
import { Counter } from './counter.js?v=tolgy1';

const byId = id => document.getElementById(id);
const home = byId('home');
const bar = byId('bar');
const choices = byId('choices');
const next = byId('next');
const question = byId('question');
const error = byId('save-error');
const guide = byId('guide');
const quickExtras = byId('quick-extras');
const counter = new Counter();
const visit = crypto.randomUUID();
const titles = {
  brew: 'Milyen kávébabból?', milk: 'Milyen tejjel?', sweet: 'Hány cukorral?',
  extras: 'Mit tegyünk még hozzá?', serve: 'Helyben vagy elvitelre?'
};
let session = null;
let step = 'drink';
let category = 0;
let depth = 0;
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

function drinkMenu() {
  const tabs = categoryNames.map((name,i) => button(name,'category',i,i===category,'category'));
  const items = Object.entries(drinks).filter(([,d]) => d.category===category)
    .map(([id,drink]) => '<button class="drink" type="button" data-key="drink" data-value="'+id+'" aria-label="'+escapeHtml(drink.name)+'" aria-pressed="'+(session.order.drink===id)+'"><span><strong>'+escapeHtml(drink.name)+'</strong><small>'+escapeHtml(drink.description)+'</small></span><i aria-hidden="true"></i></button>');
  return '<div class="categories" role="group" aria-label="Italcsoport">'+tabs.join('')+'</div>'
    +'<div class="drinks" role="group" aria-label="Italok">'+items.join('')+'</div>';
}

// Resolve dependent defaults in catalog order (milk before temperature, serving before lid).
function guestOrder(selection) {
  const order = {drink:selection.drink};
  for (const key of Object.keys(fieldNames)) {
    if (key === 'drink') continue;
    const options = fields(order)[key];
    if (options) order[key] = options.includes(selection[key]) ? selection[key] : options[0];
  }
  return order;
}

function guestOptions(order) {
  const controls = Object.entries(fields(order)).filter(([key]) => key !== 'drink').map(([key, values]) => {
    const options = values.map(value => '<option value="'+escapeHtml(value)+'"'+
      (value === order[key] ? ' selected' : '')+'>'+escapeHtml(value)+'</option>');
    return '<label>'+escapeHtml(fieldNames[key])+'<select data-field="'+key+'">'+options.join('')+'</select></label>';
  });
  return '<section class="menu-foot"><h2>Így kérem a kávém</h2><div class="guest-options">'+controls.join('')+'</div></section>';
}

function guestMenu() {
  const groups = categoryNames.map((name, categoryIndex) => {
    const coffees = Object.entries(drinks)
      .filter(([, drink]) => drink.category === categoryIndex)
      .map(([id, drink]) => button(drink.name, 'value', id, session.order.drink === id, 'menu-name', 'drink'));
    return '<section><h2>'+escapeHtml(name)+'</h2><div class="menu-names">'+coffees.join('')+'</div></section>';
  });
  const list = '<div class="menu-columns">'+groups.join('')+'</div>';
  if (session.order.drink) return list + guestOptions(session.order);
  return list +
    '<section class="menu-foot"><h2>Extrák</h2><p><b>Szirup</b> Karamell · vanília · mogyoró</p>'+
    '<p><b>Tej</b> Tehéntej, laktózmentes tej, szója-, mandula-, rizs-, zab- vagy kókuszital</p>'+
    '<p><b>Édesítés</b> Fehér vagy barna cukor, méz, pötyi</p>'+
    '<p><b>Italtól függően</b> Fahéj, kakaó, tejszínhab, jég, vaníliafagyi</p></section>';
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

quickExtras.addEventListener('click', () => openGuide('extras'));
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

function sugarMenu() {
  const order = session.order;
  const count = sugarTypes.includes(order.sweet) ? parseInt(order.qty,10) : order.sweet==='Édesítés nélkül' ? 0 : null;
  let html = group('Cukorkocka', ['Nélküle','Egy','Kettő'].map((name,i) => button(name,'count',i,count===i)));
  if (sugarTypes.includes(order.sweet)) html += ingredientGroup('sweet',sugarTypes,'Milyen cukorból?');
  return html + ingredientGroup('sweet',['Méz','Pötyi'],'Más édesítés');
}

function detailBlock(order) {
  const items = Object.entries(fieldNames).filter(([key]) => Object.hasOwn(order,key)).map(([key,label]) => {
    let value = order[key];
    if (key==='drink') value = drinks[value].name;
    if (key==='qty') value = parseInt(value,10)+' kocka';
    return '<div><dt>'+escapeHtml(label)+'</dt><dd>'+escapeHtml(value)+'</dd></div>';
  });
  return '<details class="detail"><summary>A rendelés részletei</summary><dl>'+items.join('')+'</dl></details>';
}

function showHome(focus = true) {
  if (guide.open) guide.close();
  session = null;
  finished = false;
  depth = 0;
  step = 'drink';
  counter.stop();
  bar.hidden = true;
  home.hidden = false;
  byId('ticket').hidden = true;
  byId('announcement').textContent = '';
  error.hidden = true;
  window.scrollTo(0,0);
  if (focus) byId('home-title').focus({preventScroll:true});
}

function pushStep(id) {
  step = id;
  if (id === 'extras') {
    const available = fields(session.order);
    for (const key of stepFields.extras) {
      if (available[key] && session.order[key] === undefined) session.order[key] = available[key][0];
    }
  }
  depth++;
  history.pushState({ visit, id:session.id, step, depth }, '');
}

function newOrder(role) {
  session = { id:crypto.randomUUID(), role, order:{} };
  finished = false;
  category = 0;
  depth = 0;
  bar.classList.toggle('guest', role === 0);
  home.hidden = true;
  bar.hidden = false;
  byId('ticket').hidden = true;
  byId('announcement').textContent = '';
  error.hidden = true;
  pushStep(role === 0 ? 'drink' : 'brief');
  showStep(true);
  // These are reused by the two drop animations; warm the small textures before the sugar question.
  if (role === 0) return;
  counter.texture('pult');
  counter.texture('cukor');
  counter.texture('barna-cukor');
}

function showStep(focus = false, effect = '') {
  const order = session.order;
  const role = roles[session.role];
  const allowed = fields(order);
  const choosing = step === 'drink';
  const briefing = step === 'brief';
  bar.dataset.view = briefing ? 'brief' : choosing ? 'drink' : 'order';
  const title = briefing ? (session.role === 1 ? 'A pultnál' : 'A beszélgetés') : choosing ? 'Itallap' : titles[step];
  question.textContent = title;
  byId('role-label').textContent = role.action;
  byId('context').hidden = choosing || briefing;
  byId('context').textContent = order.drink ? drinks[order.drink].name : '';
  quickExtras.hidden = !choosing || session.role === 0;
  byId('selection').hidden = !choosing || session.role === 0 || !order.drink;
  byId('selection-drink').textContent = drinks[order.drink]?.name || '';
  byId('back').hidden = false;
  byId('back').textContent = depth===1 ? 'Szerepek' : 'Vissza';
  error.hidden = true;
  if (briefing) {
    const instructions = session.role===1
      ? 'Beszélgess a vendéggel. Ha jól jön, ott a kezed ügyében a nyomtatott itallap.'
      : 'Hallgasd meg a beszélgetést. Ugyanazt az itallapot használhatod, amit a barista.';
    const action = session.role===1 ? 'A beszélgetés végén állítsd össze, mit adnál a vendégnek.' : 'Utána önállóan állítsd össze, milyen kávét adnál a hallottak alapján.';
    choices.innerHTML = '<p class="brief-copy">'+instructions+'</p><button class="guide-trigger" type="button" data-guide>Megnyitom az itallapot</button><a class="pdf-link" href="itallap/nyomtathato.pdf" target="_blank" rel="noopener">Nyomtatható itallap (A4)</a><p class="brief-after">'+action+'</p>';
  } else if (choosing) choices.innerHTML = session.role === 0 ? guestMenu() : drinkMenu();
  else if (step==='sweet') choices.innerHTML = sugarMenu();
  else {
    const keys = stepFields[step].filter(key=>allowed[key]);
    choices.innerHTML = keys.map(key=>ingredientGroup(key,allowed[key])).join('');
    if (step==='extras' && keys.length>1) choices.insertAdjacentHTML('beforeend','<button class="without" type="button" data-plain>Mindegyik nélkül</button>');
  }
  next.textContent = briefing ? 'Kávé összeállítása' : choosing ? 'Tovább az extrákhoz' : step==='serve' ? ['Így kérem','Ezt adom','Ezt adnám'][session.role] : 'Tovább';
  if (session.role === 0) next.textContent = 'Rendelés rögzítése';
  next.disabled = !briefing && !readyFor(step,order);
  // A sip lid belongs on the serving screen; ingredients are added to an open cup.
  if (session.role === 0 || choosing || briefing) counter.stop();
  else counter.update(step==='serve' ? order : {...order, where:undefined, lid:undefined}, effect);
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
  byId('context').hidden = true;
  question.textContent = ['A választásod rögzítve','Ezt adom','Ezt adnám'][session.role];
  const name = drinks[order.drink].name;
  choices.innerHTML = '<p class="served">'+escapeHtml(name)+' · '+escapeHtml(sweetLine(order))+'</p>'+detailBlock(order);
  byId('ticket-drink').textContent = '1 × '+name;
  byId('ticket-sugar').textContent = sweetLine(order);
  const syrup = byId('ticket-syrup');
  syrup.hidden = !order.syrup || order.syrup === 'Szirup nélkül';
  syrup.textContent = syrup.hidden ? '' : order.syrup+'szirup';
  byId('ticket').hidden = session.role === 0;
  if (session.role !== 0) {
    counter.update(order);
    counter.serve();
  }
  next.textContent = 'Vissza a szerepekhez';
  next.disabled = false;
  window.scrollTo(0,0);
  if (focus) question.focus({preventScroll:true});
}

function saveOrder() {
  const available = fields(session.order);
  if (!Object.entries(available).every(([key,values])=>values.includes(session.order[key]))) return;
  const submission = {
    role:roles[session.role].id,
    order:{...session.order},
    createdAt:new Date().toISOString()
  };
  try {
    localStorage.setItem('kavezoszimulator.order.'+session.id, JSON.stringify(submission));
  } catch {
    error.textContent = 'A böngésző nem tudta menteni a rendelést. A választásaid itt vannak, próbáld újra.';
    error.hidden = false;
    return;
  }
  history.replaceState({ visit, id:session.id, step:'receipt', depth }, '');
  showReceipt(true);
}

home.addEventListener('click', event => {
  const btn = event.target.closest('button[data-role]');
  if (btn) newOrder(Number(btn.dataset.role));
});
const art = byId('poster-art');
function fallbackPoster() { art.parentElement.classList.add('fallback'); }
art.addEventListener('error', fallbackPoster);
if (art.complete && !art.naturalWidth) fallbackPoster();

choices.addEventListener('click', event => {
  const btn = event.target.closest('button');
  if (!btn || finished || !session) return;
  const data = btn.dataset;
  if (data.guide !== undefined) { openGuide('all'); return; }
  const order = session.order;
  const allowed = fields(order);
  let effect = '';
  if (data.category !== undefined) {
    category = Number(data.category);
  } else if (data.count !== undefined) {
    const count = Number(data.count);
    order.sweet = count ? (sugarTypes.includes(order.sweet) ? order.sweet : sugarTypes[0]) : 'Édesítés nélkül';
    if (count) order.qty = count+' adag';
    effect = count ? 'sugar' : 'reset';
  } else if (data.plain !== undefined) {
    for (const key of stepFields.extras) {
      if (allowed[key]) order[key]=allowed[key][0];
    }
    effect='reset';
  } else if (data.key && allowed[data.key]?.includes(data.value)) {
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
  session.order = session.role === 0 ? guestOrder(order) : cleanOrder(order);
  if (effect==='reset') { counter.stop(); effect=''; }
  showStep(false, effect);
  // Keep keyboard and screen-reader focus on the same option after dependent controls change.
  const key = Array.from(choices.querySelectorAll('button')).find(other =>
    Object.keys(data).every(name=>other.dataset[name]===data[name]));
  key?.focus({preventScroll:true});
  if (effect==='sugar') byId('announcement').textContent = sweetLine(session.order);
});

choices.addEventListener('change', event => {
  const select = event.target.closest('select[data-field]');
  if (!select || session?.role !== 0 || finished) return;
  const key = select.dataset.field;
  if (!fields(session.order)[key]?.includes(select.value)) return;
  session.order = guestOrder({...session.order, [key]:select.value});
  showStep();
  choices.querySelector('select[data-field="'+key+'"]')?.focus({preventScroll:true});
});

byId('back').addEventListener('click', () => history.back());
next.addEventListener('click', () => {
  if (!session || next.disabled) return;
  if (finished) {
    next.disabled = true;
    history.go(-depth);
    return;
  }
  if (session.role === 0) { saveOrder(); return; }
  if (step === 'brief') { pushStep('drink'); showStep(true); return; }
  if (!readyFor(step,session.order)) return;
  const steps = stepsFor(session.order);
  const index = steps.indexOf(step);
  if (index===steps.length-1) saveOrder();
  else { pushStep(steps[index+1]); showStep(true); }
});

window.addEventListener('popstate', event => {
  const state = event.state;
  if (!session || state?.visit!==visit || state.id!==session.id || finished) {
    showHome();
    history.replaceState({visit,depth:0}, '');
    return;
  }
  const steps = stepsFor(session.order);
  const requested = steps.indexOf(state.step);
  if (state.step === 'brief' && session.role !== 0) step = 'brief';
  else if (requested<0 || steps.slice(0,requested).some(id=>!readyFor(id,session.order))) {
    // A forward-history entry may be stale after changing the drink on an earlier screen.
    step = steps.find(id=>!readyFor(id,session.order)) || 'serve';
    history.replaceState({...state,step},'');
  } else step = state.step;
  depth = state.depth;
  if (step==='drink') category = drinks[session.order.drink]?.category ?? 0;
  showStep(true);
});

history.replaceState({visit,depth:0}, '');
showHome(false);
