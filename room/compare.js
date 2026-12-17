import {drinks,fieldNames,photoFor} from '../catalog.js?v=kavebab3';
import {DrinkSurface} from '../counter.js?v=terem1';
import {esc,roleNames} from './client.js';
const pictures='ristretto espresso doppio lungo americano espresso-macchiato cortado cappuccino latte latte-macchiato flat-white espresso-tonik melange-becsi ir-kave papirpohar papir-teto hideg-pohar hideg-teto'.split(' ');
export const ready=people=>[0,1].every(role=>people.some(p=>p.role===role))&&people.every(p=>p.submitted);
export const value=(k,v)=>v===undefined?'—':k==='drink'?drinks[v]?.name:k==='caf'&&v==='Normál'?'Normál koffeintartalom':v;
function matches(key,a,b){return a.order[key]===b.order[key] || key==='bean'&&[a,b].some(p=>p.role===0&&p.order.bean==='Mindegy')}
function pairScore(a,b){
  const keys=Object.keys(fieldNames).filter(k=>k in a.order && k in b.order);
  const hits=keys.filter(k=>matches(k,a,b)).length;
  return esc(a.name)+' + '+esc(b.name)+' &nbsp;<b>'+hits+'/'+keys.length+' · '+Math.round(100*hits/keys.length)+'%</b>';
}
export function scene(people,mode){
  return '<div class="hero '+mode+'" style="--n:'+people.length+'">'+people.map((p,i)=>{
    const o=p.order;if(!p.submitted||!o?.drink)return '<div></div>';
    const key=photoFor(o),alt=esc(value('drink',o.drink));
    if(['cortado','flat-white'].includes(key)&&o.dust==='Szórás nélkül'){
      const asset=key==='flat-white'?'c':i===1?'b':'a';
      return '<div class="vessel"><img src="room/'+asset+'.webp" alt="'+alt+'"></div>'
    }
    const idx=pictures.indexOf(key);
    return '<div class="vessel"><div class="cutout" style="--x:'+(idx%6*20)+'%;--y:'+(Math.floor(idx/6)*50)+'%"><img src="assets/'+key+'.webp" alt="'+alt+'"><canvas data-layer="'+i+'" width="480" height="480"></canvas></div></div>';
  }).join('')+'</div>';
}
export function paint(people){document.querySelectorAll('[data-layer]').forEach(c=>new DrinkSurface(c,people[+c.dataset.layer].order).paint())}
export function compare(people){
  const guest=people.find(p=>p.role===0), cards=people.map(p=>'<div><small>'+roleNames[p.role]+' · '+esc(p.name)+'</small><strong>'+esc(value('drink',p.order.drink))+'</strong><span>'+['Ezt kértem','Ezt adtam','Ezt adtam volna'][p.role]+'</span></div>').join('');
  let same=[],diff=[],pairs=[];
  for(const [k,label] of Object.entries(fieldNames)){
    const vals=people.map(p=>p.order[k]);if(vals.every(v=>v===undefined))continue;
    if(vals.every(v=>v===vals[0])){same.push(esc(value(k,vals[0])));continue}
    if(k==='bean' && guest.order.bean==='Mindegy' && vals.every(Boolean) && new Set(people.filter(p=>p.role!==0).map(p=>p.order.bean)).size<=1){same.push('Kávébab: a vendégnek mindegy · '+esc(people.find(p=>p.role!==0).order.bean));continue}
    const line=people.map(p=>{
      const different=k in guest.order && k in p.order && !matches(k,guest,p);
      return '<div class="'+(different?'bad':'')+'">'+esc(value(k,p.order[k]))+'</div>';
    }).join('');
    diff.push('<div class="diff"><small>'+esc(label)+'</small><div class="grid3">'+line+'</div></div>');
  }
  for(let i=0;i<people.length;i++)for(let j=i+1;j<people.length;j++)pairs.push('<span>'+pairScore(people[i],people[j])+'</span>');
  return '<section class="compare" style="--n:'+people.length+'"><div class="rolecards grid3">'+cards+'</div><h3>Egyezések</h3><p>'+(same.join(' · ')||'Nincs közös választás.')+'</p>'+(diff.length?'<h3 class="red">Eltérések</h3>'+diff.join(''):'<p>Minden választás egyezik.</p>')+'<div class="scores">'+pairs.join('')+'</div></section>';
}
