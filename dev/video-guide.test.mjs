import {readFileSync,statSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const file = name => new URL('../' + name, import.meta.url);
const script = readFileSync(file('ohje/ohje.js'), 'utf8');
const links = [];
const events = {};
const fake = () => ({
  classList: {toggle() {}}, querySelector: () => ({}), setAttribute() {}, removeAttribute(k) { delete this[k]; },
  append() {}, pause() {}, focus() {}, play() {return Promise.resolve();},
  addEventListener(name, fn) {events[name] = fn;}
});
const nodes = {};
const get = id => nodes[id] ??= fake();
const context = {
  window: {...fake(), scrollTo() {}}, location: {hash:'#osa-6'},
  document: {...fake(), querySelector: get, createElement(tag) {
    const node = fake();
    if (tag === 'a') links.push(node);
    return node;
  }},
  Image: class {},
};
vm.runInNewContext(script, context);
assert.equal(links.length,9);
assert.equal(get('video').src,'06.mp4');
assert.match(get('#topic').textContent,/hoito/);
for (let i=0; i<links.length; i++) {
  const num = String(i+1).padStart(2,'0');
  context.location.hash = links[i].href;
  events.hashchange();
  assert.equal(get('video').src, num+'.mp4');
  assert.equal(get('video').poster, num+'.jpg');
  for(const name of [get('video').src,get('video').poster]) assert.ok(statSync(file('ohje/'+name)).size > 1000);
  events.ended();
  assert.equal(get('#replay').hidden,false);
  assert.equal(get('#prev').href, links[i-1]?.href);
  assert.equal(get('#next').href, links[i+1]?.href);
  events.play();
  assert.equal(get('#replay').hidden,true);
}
assert.match(readFileSync(file('js/main.js'),'utf8'), /frame.src = '.\/ohje\/'/);
