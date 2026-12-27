import {regions} from './regions.mjs';
import {VERSION} from './version.js';

export function chooseRegions(start){
  const form=document.querySelector('#regions'), screen=document.querySelector('#loading');
  const required=regions.find(r=>r.id===start?.id) ?? regions.find(r=>r.id==='west');
  form.replaceChildren();
  screen.classList.add('choosing');
  document.querySelector('#status').textContent='Lähtöalue (koti tai talli) on valittu valmiiksi. Valitse halutessasi lisää alueita; muut latautuvat matkalla.';
  form.hidden=false;
  for(const r of regions){
    const row=document.createElement('label'), box=document.createElement('input');
    box.type='checkbox';box.name='area';box.value=r.id;box.checked=r===required;
    row.append(box,r.name);
    if(r===required){
      box.disabled=true;
      const note=document.createElement('small');note.textContent='Lähtöalue';row.append(note);
    }
    form.append(row);
  }
  const go=document.createElement('button');go.textContent='Aloita peli';form.append(go);
  return new Promise(resolve=>{
    form.onsubmit=e=>{
      e.preventDefault();
      const selected=new Set([...form.querySelectorAll('input:checked')].map(i=>i.value));
      selected.add(required.id);
      form.hidden=true;screen.classList.remove('choosing');screen.scrollTop=0;
      resolve(selected);
    };
  });
}
async function request(name){
  const res=await fetch('./data/regions/'+name+'?v='+encodeURIComponent(VERSION),{cache:'no-cache'});
  if(!res.ok)throw Error('Kartta-alueen lataus epäonnistui ('+res.status+')');
  const bytes=new Uint8Array(await res.arrayBuffer());
  if(bytes[0]!==31||bytes[1]!==139)return JSON.parse(new TextDecoder().decode(bytes));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
}
export async function readBase(){
  const {map,built,land,revision,heights}=await request('base.json.gz');
  const bytes=Uint8Array.from(atob(heights),c=>c.charCodeAt(0)).buffer;
  if(bytes.byteLength!==390*554*2)throw Error('Puutteellinen korkeusmalli');
  return {map:{...map,regional:true,built,revision},west:{land,heights:new Int16Array(bytes)}};
}
export async function readPack(id){
  const part=await request(id+'.json.gz');
  if(part.id!==id || !Array.isArray(part.buildings))throw Error('Virheellinen aluepaketti');
  return part;
}
// Desaturate once per change, including in browsers without Canvas filter.
export function shadeMap(mini,world,active){
  const canvas=document.createElement('canvas');
  canvas.width=mini.canvas.width;canvas.height=mini.canvas.height;
  const c=canvas.getContext('2d');c.drawImage(mini.canvas,0,0);
  for(const r of regions){
    if(active.has(r.id))continue;
    const x=Math.max(0,Math.round((r.left-world.minX)/mini.S));
    const y=Math.max(0,Math.round((world.maxN-r.top)/mini.S));
    const w=Math.min(canvas.width,Math.round((r.right-world.minX)/mini.S))-x;
    const h=Math.min(canvas.height,Math.round((world.maxN-r.bottom)/mini.S))-y;
    const image=c.getImageData(x,y,w,h),a=image.data;
    for(let i=0;i<a.length;i+=4)a[i]=a[i+1]=a[i+2]=.3*a[i]+.59*a[i+1]+.11*a[i+2];
    c.putImageData(image,x,y);
  }
  return canvas;
}
