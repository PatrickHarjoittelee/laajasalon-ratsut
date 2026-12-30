import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
test('credits visible inside startup screen and detailed licences in template; only version in riding footer',()=>{
  const loading=html.slice(html.indexOf('<div id="loading">'),html.indexOf('<div id="hud"'));
  const detail=html.match(/<template id="sourceDetails">([\s\S]*?)<\/template>/)[1];
  for(const section of [loading,detail]){
    for(const text of ['www.openstreetmap.org/copyright','kartta.hel.fi/avoindata/','hsl.fi/hsl/avoin-data','HSL 24.12.2026','creativecommons.org/licenses/by/4.0/','ODbL','muokattu'])assert.ok(section.includes(text),text);
  }
  assert.match(loading,/class="load-credits"/);
  assert.match(html,/class="build-version ver"/);
  assert.doesNotMatch(html,/class="attr"/);
  assert.match(detail,/Korkeusmalli 2021/);
  assert.match(detail,/simulaatio/);
  assert.match(html,/id="bmSources".*aria-label="Karttalähteet ja lisenssit"/);
});
test('source menu and large-map info button are wired, with back navigation preserving map view',()=>{
  const menuSource=main.slice(main.indexOf('function openSources('),main.indexOf('function openMainMenu()'));
  let model,cloned=0,back=0;
  const openSources=new Function('$','openMenu','openMainMenu','VERSION',menuSource+';return openSources;')(
    () => ({content:{cloneNode: deep=>{assert.equal(deep,true);return ++cloned;}}}),fn=>model=fn,()=>back++,'test');
  openSources();const m=model();assert.equal(m.title,'Karttalähteet ja lisenssit');assert.equal(m.node,1);m.items[0].run();assert.equal(back,1);
  assert.match(main,/label:'ⓘ Karttalähteet ja lisenssit',run:\(\)=>openSources\(\)/);
  const event=main.slice(main.indexOf("$('#bmSources').addEventListener"),main.indexOf("$('#mini').addEventListener"));
  const big={s:2,vx:3,vn:4,open:true,homeMode:true};let onClick, drawn=0, opened=0;
  new Function('$','big','closeBigMap','openSources','closeMenu','openBigMap','drawBig',event)(
    ()=>({addEventListener:(name,fn)=>{assert.equal(name,'click');onClick=fn;}}),big,
    ()=>big.open=false,openSources,()=>{},(mode)=>{assert.equal(mode,true);opened++;Object.assign(big,{s:0,vx:0,vn:0,open:true});},()=>drawn++);
  onClick();assert.equal(big.open,false);assert.equal(model().items[0].label,'← Palaa kartalle');model().items[0].run();
  assert.deepEqual(big,{s:2,vx:3,vn:4,open:true,homeMode:true});assert.equal(opened,1);assert.equal(drawn,1);
});
test('real loading stage yields two frames before work; startup phases and later region loading are wired',async()=>{
  const source=main.slice(main.indexOf('const nextFrame='),main.indexOf('async function buildOnApproach'));
  const status={},frames=[];
  const setStage=new Function('$','requestAnimationFrame',source+';return loadingStage;')(()=>status,cb=>frames.push(cb));
  let done=false;const promise=setStage('Ladataan karttaa · OpenStreetMap').then(()=>done=true);
  assert.equal(status.textContent,'Ladataan karttaa · OpenStreetMap');
  assert.equal(frames.length,1);frames.shift()();await Promise.resolve();assert.equal(done,false);assert.equal(frames.length,1);
  frames.shift()();await promise;assert.equal(done,true);
  const init=main.slice(main.indexOf('(async function init()'));
  let last=-1;
  for(const text of ['Ladataan katu- ja tieverkostoa','Ladataan maaston korkeusmallia','Rakennetaan tiet, sillat ja talot','Luodaan liikenne ja raitioreitit','Istutetaan puut, pensaat ja ruoho','const remaining=5000-','$(\'#loading\').style.display = \'none\'']){
    const i=init.indexOf(text);assert.ok(i>last,text);last=i;
  }
  assert.match(main,/loadingRegionId===part.id\)await loadingStage\('Rakennetaan alueen/);
  assert.match(main,/loadingRegionId===part.id\)await loadingStage\('Istutetaan puut/);
});
