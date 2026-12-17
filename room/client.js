export const code = new URLSearchParams(location.search).get('szoba')?.toUpperCase() || '';
export const validCode = s => /^[A-Z2-9]{6}$/.test(s);
export const roleNames = ['Vendég','Barista','Megfigyelő'];
export const esc = text => String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export function read(k){try{return JSON.parse(localStorage.getItem('kave.room.'+k))}catch{return null}}
export function save(k,value){localStorage.setItem('kave.room.'+k,JSON.stringify(value))}
export function url(file,room){const u=new URL(file,location.href);u.searchParams.set('szoba',room);return u.href}
export async function api(room,action,key,body){
  const headers={};if(key) headers.Authorization='Bearer '+key;
  if(body)headers['Content-Type']='application/json';
  const timer=new AbortController(),timeout=setTimeout(()=>timer.abort(),12000);
  try{
    const r=await fetch('https://chicken-run.mbudai.chatgpt.site/api/coffee/'+room+'/'+action,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:timer.signal});
    const result=await r.json();if(!r.ok)throw Object.assign(new Error(result.error||'A kérés nem sikerült.'),{status:r.status});return result;
  }catch(e){if(e.status)throw e;throw new Error('Nincs kapcsolat a tréninggel. Próbáld újra.')}finally{clearTimeout(timeout)}
}
