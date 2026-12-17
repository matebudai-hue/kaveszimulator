import { roles, categoryNames, drinks, fieldNames, sugarTypes, fields, cleanOrder, stepFields, stepsFor, readyFor, sweetLine } from './catalog.js';
import { Counter } from './counter.js?v=bc051e6e1a';

const byId = id => document.getElementById(id);
const home = byId('home');
const bar = byId('bar');
const choices = byId('choices');
const next = byId('next');
const question = byId('question');
const error = byId('save-error');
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
    .map(([id,drink]) => button(drink.name,'value',id,session.order.drink===id,'drink','drink'));
  return '<div class="categories" role="group" aria-label="Italcsoport">'+tabs.join('')+'</div>'
    +'<div class="drinks" role="group" aria-label="Italok">'+items.join('')+'</div>';
}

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
  depth++;
  history.pushState({ visit, id:session.id, step, depth }, '');
}

function newOrder(role) {
  session = { id:crypto.randomUUID(), role, order:{} };
  finished = false;
  category = 0;
  depth = 0;
  home.hidden = true;
  bar.hidden = false;
  byId('ticket').hidden = true;
  byId('announcement').textContent = '';
  error.hidden = true;
  pushStep('drink');
  showStep(true);
  // These are reused by the two drop animations; warm the small textures before the sugar question.
  counter.texture('pult');
  counter.texture('cukor');
  counter.texture('barna-cukor');
}

function showStep(focus = false, effect = '') {
  const order = session.order;
  const role = roles[session.role];
  const allowed = fields(order);
  const title = step==='drink' ? role.question : titles[step];
  question.textContent = title;
  byId('context').textContent = role.action + (order.drink && step!=='drink' ? ' · '+drinks[order.drink].name : '');
  byId('back').hidden = false;
  byId('back').textContent = step==='drink' ? 'Szerepek' : 'Vissza';
  error.hidden = true;
  if (step==='drink') choices.innerHTML = drinkMenu();
  else if (step==='sweet') choices.innerHTML = sugarMenu();
  else {
    const keys = stepFields[step].filter(key=>allowed[key]);
    choices.innerHTML = keys.map(key=>ingredientGroup(key,allowed[key])).join('');
    if (step==='extras' && keys.length>1) choices.insertAdjacentHTML('beforeend','<button class="without" type="button" data-plain>Mindegyik nélkül</button>');
  }
  next.textContent = step==='serve' ? ['Így kérem','Ezt adom','Ezt adnám'][session.role] : 'Tovább';
  next.disabled = !readyFor(step,order) || (step==='drink' && drinks[order.drink]?.category!==category);
  // A sip lid belongs on the serving screen; ingredients are added to an open cup.
  counter.update(step==='serve' ? order : {...order, where:undefined, lid:undefined}, effect);
  if (focus) {
    window.scrollTo(0,0);
    question.focus({preventScroll:true});
  }
}

function showReceipt(focus) {
  finished = true;
  const order = session.order;
  const role = roles[session.role];
  byId('back').hidden = true;
  byId('context').textContent = role.action;
  question.textContent = ['Parancsolj!','Elkészült!','Rendelés leadva.'][session.role];
  const name = drinks[order.drink].name;
  choices.innerHTML = '<p class="served">'+escapeHtml(name)+' · '+escapeHtml(sweetLine(order))+'</p>'+detailBlock(order);
  byId('ticket-drink').textContent = '1 × '+name;
  byId('ticket-sugar').textContent = sweetLine(order);
  byId('ticket').hidden = false;
  counter.update(order);
  counter.serve();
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
  session.order = cleanOrder(order);
  if (effect==='reset') { counter.stop(); effect=''; }
  showStep(false, effect);
  // Keep keyboard and screen-reader focus on the same option after dependent controls change.
  const key = Array.from(choices.querySelectorAll('button')).find(other =>
    Object.keys(data).every(name=>other.dataset[name]===data[name]));
  key?.focus({preventScroll:true});
  if (effect==='sugar') byId('announcement').textContent = sweetLine(session.order);
});

byId('back').addEventListener('click', () => history.back());
next.addEventListener('click', () => {
  if (!session || next.disabled) return;
  if (finished) {
    next.disabled = true;
    history.go(-depth);
    return;
  }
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
  if (requested<0 || steps.slice(0,requested).some(id=>!readyFor(id,session.order))) {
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
