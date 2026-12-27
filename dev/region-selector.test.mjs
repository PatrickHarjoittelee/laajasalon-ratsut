import test from 'node:test';
import assert from 'node:assert/strict';
import {regions,district} from '../js/regions.mjs';
import {chooseRegions} from '../js/region-ui.js';
function selectorDom(t){
  class Element {
    constructor(tag){this.tagName=tag;this.children=[];this.hidden=true;this.checked=false;this.disabled=false;this.classes=new Set();this.classList={add:name=>this.classes.add(name),remove:name=>this.classes.delete(name)};}
    append(...children){this.children.push(...children);}
    replaceChildren(...children){this.children=children;}
    querySelectorAll(selector){assert.equal(selector,'input:checked');return this.children.flatMap(row=>row.children??[]).filter(node=>node.tagName==='input'&&node.checked);}
  }
  const screen=new Element('div'),form=new Element('form'),status=new Element('p');
  const previous=globalThis.document;
  globalThis.document={querySelector:id=>({'#regions':form,'#loading':screen,'#status':status})[id],createElement:tag=>new Element(tag)};
  t.after(()=>{globalThis.document=previous;});
  const boxes=()=>form.children.flatMap(row=>row.children??[]).filter(node=>node.tagName==='input');
  const submit=()=>{let prevented=false;form.onsubmit({preventDefault:()=>{prevented=true;}});assert.ok(prevented);assert.ok(form.hidden);assert.ok(!screen.classes.has('choosing'));assert.equal(screen.scrollTop,0);};
  return {screen,form,status,boxes,submit};
}
test('startup checks only the start or saved home district, locked at every location',async t=>{
  const ui=selectorDom(t);
  for(const area of regions){
    const selected=chooseRegions(district((area.left+area.right)/2,(area.top+area.bottom)/2));
    assert.equal(ui.boxes().length,regions.length);assert.equal(ui.form.hidden,false);assert.ok(ui.screen.classes.has('choosing'));
    assert.match(ui.status.textContent,/valittu valmiiksi/);assert.match(ui.status.textContent,/muut latautuvat matkalla/);
    assert.deepEqual(ui.boxes().filter(b=>b.checked).map(b=>b.value),[area.id]);assert.deepEqual(ui.boxes().filter(b=>b.disabled).map(b=>b.value),[area.id]);
    ui.submit();assert.deepEqual([...await selected],[area.id]);
  }
});
test('manual additional areas remain selected until submit, but a new selector starts fresh',async t=>{
  const ui=selectorDom(t),start=district(-1226,-732);const selected=chooseRegions(start);
  for(const box of ui.boxes())if(['city','south'].includes(box.value))box.checked=true;
  ui.submit();assert.deepEqual([...await selected].sort(),['city','south','west']);
  const reopened=chooseRegions(start);assert.deepEqual(ui.boxes().filter(b=>b.checked).map(b=>b.value),['west']);ui.submit();assert.deepEqual([...await reopened],['west']);
});
test('missing or stale starting district falls back to default stable district',async t=>{
  const ui=selectorDom(t);for(const start of [undefined,{id:'unknown'}]){const selected=chooseRegions(start);assert.deepEqual(ui.boxes().filter(b=>b.checked).map(b=>b.value),['west']);ui.submit();assert.deepEqual([...await selected],['west']);}
});
