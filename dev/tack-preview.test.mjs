import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
import { RIDER_CATALOG,normalizeWardrobe,ownsRiderOption,buyRiderOption } from '../js/rider.mjs';
import { TACK_CATALOG, normalizeEquipment, ownsTack, buyTack, selectTack, buyPet } from '../js/pet-state.mjs';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const THREE=await import('three');
const {createHorse,BREEDS,decodeLook,DEFAULT_LOOK,encodeLook}=await import('../js/lumi.js');
const {PAD_COLORS,BLANKET_COLORS}=await import('../js/horse-tack.mjs');
const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
const menuSource=main.slice(main.indexOf('function tackOptions('),main.indexOf('function petStore('));
const riderSource=main.slice(main.indexOf('function riderPanel('),main.indexOf('function riderMenu('));
const previewSource=main.slice(main.indexOf('let prev = null;'),main.indexOf('function horseEditor('));
class Element {
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attributes={};this.disabled=false;this.style={setProperty(){}};this.classList={toggle(){}};}
  append(...children){this.children.push(...children);}
  add(child){this.children.push(child);}
  replaceChildren(...children){this.children=[...children];}
  focus(){}
  setAttribute(k,v){this.attributes[k]=v;}
  click(){if(!this.disabled)this.onclick?.();}
  getContext(){return {createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),putImageData(){}};}
}
const document={createElement:tag=>new Element(tag)};
function menuHarness(s){
  const calls=[],toasts=[];let menu,store=true;
  const openMenu=build=>menu=build();
  const renderPreview=(cv,coat,look,rider,inspect,opts)=>calls.push(JSON.parse(JSON.stringify(opts)));
  const petResult=(result)=>result==='ok';
  const setup=new Function('document','TACK_CATALOG','ownsTack','buyTack','selectTack','S','renderPreview','openMenu','atTackStore','petResult','toast','tackMenu',`const homeworkGuard=()=>true;${menuSource}\nreturn tackOptions`);
  const invoke=setup(document,TACK_CATALOG,ownsTack,buyTack,selectTack,s,renderPreview,openMenu,()=>store,petResult,x=>toasts.push(x),()=>{});
  return {open(key,shop){invoke(key,shop);const [canvas,turn,choices,status,buy]=menu.node.children;return {canvas,turn,choices,status,buy,choose(id){choices.children.find(x=>x.dataset.option===id).click();}};},calls,toasts,setStore(x){store=x;}};
}
const state=()=>({coat:'#804222',look:DEFAULT_LOOK,rider:{},coins:200,...normalizeEquipment()});

test('actual tack shop fitting entry point previews unowned products and rotation without spending, requires explicit purchase',()=>{
  const s=state(),h=menuHarness(s),m=h.open('pad',true);const initial=JSON.stringify(s);
  assert.equal(m.canvas.className,'hprev');
  m.choose('rose'); assert.equal(h.calls.at(-1).tack.pad,'rose');assert.equal(h.calls.at(-1).mounted,true);
  assert.equal(m.choices.children.find(x=>x.dataset.option==='rose').attributes['aria-pressed'],'true');
  m.turn.children[0].click();assert.equal(h.calls.at(-1).angle,-Math.PI/4);
  assert.equal(JSON.stringify(s),initial,'fitting and rotating never buy or equip');
  assert.match(m.buy.textContent,/Osta ja ota käyttöön/);h.setStore(false);m.buy.click();assert.equal(JSON.stringify(s),initial);assert.equal(h.toasts.length,1);
  h.setStore(true);m.buy.click();assert.equal(s.tack.pad,'rose');assert.equal(s.coins,165);assert.ok(ownsTack(s.tack,'pad','rose'));assert.equal(m.buy.disabled,true);
  m.choose('none');m.buy.click();assert.equal(s.coins,165);assert.equal(s.tack.pad,'none');m.choose('rose');assert.equal(m.buy.textContent,'Ota käyttöön');m.buy.click();assert.equal(s.coins,165);
});
test('blanket fitting is dismounted; pad and bag fitting show the riding version even if a blanket is owned, without mutating state',()=>{
  const s=state();buyTack(s,'blanket','forest');const before=JSON.stringify(s),h=menuHarness(s);
  let m=h.open('blanket',true);m.choose('rose');assert.equal(h.calls.at(-1).mounted,false);assert.equal(h.calls.at(-1).tack.blanket,'rose');
  m=h.open('pad',false);m.choose('cream');assert.equal(h.calls.at(-1).tack.blanket,'none');assert.equal(h.calls.at(-1).tack.pad,'cream');assert.equal(m.buy.disabled,true);
  m=h.open('saddlebag',true);m.choose('bag');assert.equal(h.calls.at(-1).tack.saddlebag,true);assert.equal(h.calls.at(-1).tack.blanket,'none');assert.equal(h.calls.at(-1).mounted,true);
  assert.equal(JSON.stringify(s),before);
  s.coins=0;m=h.open('blanket',true);m.choose('rose');assert.equal(m.buy.disabled,true);assert.equal(s.coins,0);
  s.coins=2000;buyPet(s,'dog:0');m=h.open('saddlebag',true);m.choose('none');assert.equal(m.buy.disabled,true);assert.equal(s.tack.saddlebag,true);
});

test('existing riderPanel rotates clothing and helmets without purchase and resets close-up angle when category changes',()=>{
  const s=state(), normalized=normalizeWardrobe(null,null);s.rider=normalized.look;s.riderOwned=normalized.owned;
  const calls=[];
  const setup=new Function('document','Option','RIDER_CATALOG','ownsRiderOption','buyRiderOption','S','renderPreview','replaceRider',`const homeworkGuard=()=>true;${riderSource}\nreturn riderPanel`);
  class Option{constructor(label,value){this.label=label;this.value=value;}}
  const panel=setup(document,Option,RIDER_CATALOG,ownsRiderOption,buyRiderOption,s,(cv,coat,look,rider,inspect,opts)=>calls.push({rider:{...rider},inspect,angle:opts.angle}),look=>{s.rider=look;});
  const ed=panel({shop:true}),[cv,turn,label,items,status,buy]=ed.node.children,select=label.children.at(-1);
  select.value='helmet';select.onchange();items.children.find(b=>b.dataset.option==='sport').click();
  const before=JSON.stringify(s);turn.children[1].click();assert.equal(calls.at(-1).angle,Math.PI/4);assert.equal(calls.at(-1).rider.helmet,'sport');assert.equal(JSON.stringify(s),before);
  select.value='shirtStyle';select.onchange();assert.equal(calls.at(-1).angle,0);items.children.find(b=>b.dataset.option==='polo').click();
  turn.children[0].click();assert.equal(calls.at(-1).rider.shirtStyle,'polo');assert.equal(calls.at(-1).angle,-Math.PI/4);assert.equal(JSON.stringify(s),before);
});

test('shared renderPreview constructs the actual Lumi preview geometry and leaves wardrobe/horse views unchanged',()=>{
  const rendered=[];const renderer={setRenderTarget(){},readRenderTargetPixels(){},render(sc,cam){sc.updateMatrixWorld(true);cam.updateMatrixWorld(true);const h=sc.children.at(-1);const bag=h.getObjectByName('Lemmikin satulalaukku');const rider=h.getObjectByName('Ratsastaja');const skin=h.getObjectByProperty('isSkinnedMesh',true);const colors=skin.geometry.attributes.color;const count=(v,approx=false)=>{const c=new THREE.Color(v);let n=0;for(let i=0;i<colors.count;i++){if(approx){const r=colors.getX(i)/c.r,g=colors.getY(i)/c.g,b=colors.getZ(i)/c.b;if(Math.abs(r-g)<1e-5&&Math.abs(r-b)<1e-5&&r>.60&&r<1.01)n++;}else if(Math.abs(colors.getX(i)-c.r)<1e-6&&Math.abs(colors.getY(i)-c.g)<1e-6&&Math.abs(colors.getZ(i)-c.b)<1e-6)n++;}return n;};
    const box=new THREE.Box3().setFromObject(h,true);const points=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(new THREE.Vector3(x,y,z).project(cam));
    rendered.push({bag:!!bag?.visible,rider:!!rider,rose:count(PAD_COLORS.rose),forest:count(BLANKET_COLORS.forest,true),angle:h.rotation.y,points});}};
  const renderPreview=new Function('THREE','createHorse','BREEDS','decodeLook','renderer',`const gearOf=()=>({});${previewSource}\nreturn renderPreview`)(THREE,createHorse,BREEDS,decodeLook,renderer);
  const cv=new Element('canvas');const base={pad:'rose',blanket:'none',saddlebag:false};
  for(const [breed,B] of BREEDS.entries()){
    const look=encodeLook({...decodeLook(DEFAULT_LOOK),breed});
    renderPreview(cv,'#804222',look,{},'pad',{tack:base,mounted:true,angle:.65});
    const pad=rendered.at(-1);assert.ok(pad.rose>80,`${B.name} pad`);assert.equal(pad.rider,false);assert.equal(pad.angle,.65);
    // Bounding projections of the actual horse must be safely within the
    // frame, including head, hooves and the alternate rear bag.
    assert.ok(pad.points.every(p=>Math.abs(p.x)<1.02&&Math.abs(p.y)<1.02),`${B.name} frame ${JSON.stringify(pad.points)}`);
    renderPreview(cv,'#804222',look,{},'blanket',{tack:{...base,blanket:'forest',saddlebag:true},mounted:false,angle:0});
    const blanket=rendered.at(-1);assert.ok(blanket.forest>700);assert.equal(blanket.bag,false);assert.equal(blanket.rose,0);
    renderPreview(cv,'#804222',look,{},'saddlebag',{tack:{...base,saddlebag:true},mounted:true,angle:0});
    assert.equal(rendered.at(-1).bag,true);
  }
  renderPreview(cv,'#804222',DEFAULT_LOOK,{},'helmet',{angle:Math.PI/4});assert.equal(rendered.at(-1).rider,true);assert.equal(rendered.at(-1).angle,Math.PI/4);
  renderPreview(cv,'#804222',DEFAULT_LOOK,{hairStyle:'bun'},'hairStyle',{angle:0});assert.equal(rendered.at(-1).rider,true);assert.equal(rendered.at(-1).angle,0);
  renderPreview(cv,'#804222',DEFAULT_LOOK);assert.equal(rendered.at(-1).rider,false);
});
