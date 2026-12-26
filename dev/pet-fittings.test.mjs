import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const THREE=await import('three');
const {createPetModel,petCoatChoices}=await import('../js/pet-models.mjs');
const state=await import('../js/pet-state.mjs');
const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
const code=main.slice(main.indexOf('function petDisplayName(id)'),main.indexOf('function petSpecies(kind)'))+main.slice(main.indexOf('let petPreview=null;'),main.indexOf('function petMenu()'));
class Node {
 constructor(){this.children=[];this.dataset={};this.style={setProperty(){}};this.classList={toggle(){}};this.attributes={};}
 append(...nodes){this.children.push(...nodes);}
 setAttribute(k,v){this.attributes[k]=v;}
 getContext(){return {createImageData(w,h){return {data:new Uint8Array(w*h*4)}},putImageData(){}};}
 click(){if(!this.disabled)this.onclick?.();}
}
function setup(S,homeworkGuard=()=>true){
 const renders=[];let menu=null;
 const renderer={setRenderTarget(){},readRenderTargetPixels(){},render(sc,cam){const model=sc.children.find(c=>c.name.startsWith('Pet'));assert.ok(model);renders.push({model:model.name,camera:cam.position.toArray()});}};
 const document={createElement:()=>new Node()};
 const openMenu=fn=>{menu=fn();};
 const petResult=r=>r==='ok';
 const petStore=()=>{menu=null;};
 const atPetStore=()=>true;
 const empty=()=>{};
 const inject={THREE,createPetModel,petCoatChoices,...state,renderer,document,openMenu,petResult,petStore,atPetStore,homeworkGuard,petMenu:empty,petSpecies:empty,S};
 const f=new Function(...Object.keys(inject),code+';return {petDetail,collarStore,petCollarMenu}');
 const api=f(...Object.values(inject));return {...api,renders,get menu(){return menu;}};
}
test('real colour fitting previews without charging, rotates, buys chosen colour and changes owned colour for free',()=>{
 const S={coins:2000,home:{},...state.normalizeEquipment()};const ui=setup(S);
 ui.petDetail('dog:0');assert.match(ui.menu.sub,/Lemmikki 950 pelieuroa \+ satulalaukku 150 pelieuroa/);const n=ui.menu.node;
 const [cv,turn,title,choices,status,action]=n.children;
 const initial=ui.renders.at(-1).camera;turn.children[0].click();assert.notDeepEqual(ui.renders.at(-1).camera,initial);
 choices.children[2].click();assert.equal(S.coins,2000);assert.equal(S.pets.owned.length,0);assert.equal(choices.children[2].attributes['aria-pressed'],'true');
 action.click();assert.equal(S.coins,900);assert.equal(state.coatOf(S.pets,'dog:0'),2);
 ui.petDetail('dog:0');const owned=ui.menu.node.children;owned[3].children[1].click();assert.equal(state.coatOf(S.pets,'dog:0'),2);
 owned[5].click();assert.equal(state.coatOf(S.pets,'dog:0'),1);assert.equal(S.coins,900);
});
test('festival collar fitting is a separate preview and purchase, preserving coat',()=>{
 const S={coins:2000,home:{},...state.normalizeEquipment()};state.buyPet(S,'cat:1',2);
 const ui=setup(S);ui.collarStore();const n=ui.menu.node.children;
 n[3].children[2].click();assert.equal(S.pets.collars.length,0);assert.equal(state.collarOf(S.pets,'cat:1'),0);
 const before=S.coins;n[5].click();assert.equal(S.coins,before-25);assert.equal(state.collarOf(S.pets,'cat:1'),3);assert.equal(state.coatOf(S.pets,'cat:1'),2);
 ui.petCollarMenu('cat:1');const owned=ui.menu.node.children;owned[3].children[0].click();owned[5].click();assert.equal(state.collarOf(S.pets,'cat:1'),0);assert.equal(S.coins,before-25);
});

test('homework lock blocks pet and collar purchases from previously opened fittings',()=>{
 const S={coins:2000,home:{},...state.normalizeEquipment()};let allowed=true;
 const ui=setup(S,()=>allowed);
 ui.petDetail('dog:0');const n=ui.menu.node.children;allowed=false;n[5].click();
 assert.equal(S.coins,2000);assert.deepEqual(S.pets.owned,[]);
 allowed=true;n[5].click();assert.equal(S.coins,900);assert.equal(S.pets.owned.length,1);
 ui.collarStore();const collar=ui.menu.node.children;collar[3].children[2].click();allowed=false;collar[5].click();
 assert.equal(S.coins,900);assert.equal(S.pets.collars.length,0);
});
