// Append-only Helsinki city map expansion. Each static chunk is small, immutable
// for a release and local to the app; no third-party fetch in ordinary gameplay.
export const WEST_METERS = 3900;
export const WEST_COLS = 1300;
export const WEST_HEIGHT_COLS = 390;
const KEYS = ['roads','buildings','green','wood','trees','land'];
export async function readWestMap(fetchPart) {
  const m=await fetchPart('manifest.json');
  if(m?.v!==1 || m.width!==WEST_COLS || m.height!==1843 || !m.files?.length || !m.maskFiles?.length || !m.heightFiles?.length) throw Error('Invalid west manifest');
  const chunks={};
  const files=[...m.files,...m.maskFiles,...m.heightFiles];
  if(new Set(files).size!==files.length || files.some(f=>!/^[-a-z0-9]+\.json$/.test(f))) throw Error('Invalid west map filenames');
  for(let i=0;i<files.length;i+=8) await Promise.all(files.slice(i,i+8).map(async f=>{chunks[f]=await fetchPart(f);}));
  const map=Object.fromEntries(KEYS.map(k=>[k,[]]));
  for(const f of m.files) for(const [k,v] of Object.entries(chunks[f])) {
    if(!KEYS.includes(k) || !Array.isArray(v)) throw Error('Invalid west geometry');
    for(const record of v)map[k].push(record);
  }
  for(const k of KEYS)if(map[k].length!==m.counts[k])throw Error('Missing west geometry: '+k);
  const runs=m.maskFiles.flatMap(f=>chunks[f]);
  let at=0;if(runs.length%3)throw Error('Invalid west land mask');
  for(let i=0;i<runs.length;i+=3) {
    if(!Number.isInteger(runs[i])||runs[i]<0||!Number.isInteger(runs[i+1])||runs[i+1]<=0||runs[i+2]!==1)throw Error('Invalid west mask run');
    at+=runs[i]+runs[i+1];
  }
  if(at>m.width*m.height)throw Error('West mask outside bounds');
  const heights=new Int16Array(WEST_HEIGHT_COLS*554);let h=0;
  for(const f of m.heightFiles) {
    const bytes=Uint8Array.from(atob(chunks[f]),c=>c.charCodeAt(0));
    if(bytes.length%2 || h+bytes.length/2>heights.length)throw Error('Invalid west heights');
    const view=new DataView(bytes.buffer);
    for(let i=0;i<bytes.length;i+=2)heights[h++]=view.getInt16(i,true);
  }
  if(h!==heights.length)throw Error('Missing west heights');
  return {map,land:runs,heights};
}
let westPromise;
export function loadWestMap(){
  return westPromise||=(readWestMap(async f=>{
    const r=await fetch('./data/west/'+f,{cache:'no-cache'});
    if(!r.ok)throw Error('West map '+r.status); return r.json();
  }).catch(e=>{console.warn('Länsikartan lataus epäonnistui:',e);return null;}));
}
export function appendWest(east,west){
  if(!west||east.demo||east.westLoaded)return east;
  return {...east,westLoaded:true,...Object.fromEntries(KEYS.map(k=>[k,[...(east[k]||[]),...west.map[k]]]))};
}
export function extendElevation(east,west){
  if(!east||!west)return east;
  const {w,h,step,minX,minN}=east;
  if(h!==554||w!==472||step!==10||minX!==-2300||minN!==-2710||east.vals.length!==w*h) {
    console.warn('Länsikorkeusmalli ei sovi vanhan mallin ruudukkoon');return east;
  }
  const width=w+WEST_HEIGHT_COLS,vals=new Int16Array(width*h);
  for(let j=0;j<h;j++) {
    vals.set(west.heights.subarray(j*WEST_HEIGHT_COLS,(j+1)*WEST_HEIGHT_COLS),j*width);
    vals.set(east.vals.subarray(j*w,(j+1)*w),j*width+WEST_HEIGHT_COLS);
  }
  return {...east,minX:minX-WEST_METERS,w:width,vals,westLand:west.land};
}
