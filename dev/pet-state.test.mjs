import assert from 'node:assert/strict';
import test from 'node:test';
import {normalizeEquipment,buyTack,selectTack,buyPet,petCost,choosePetAtHome,buyCollar,selectCollar,collarOf,coatOf,selectPetCoat,petMode,followPet,PETS,PET_TYPES,COLLARS} from '../js/pet-state.mjs';
const initial=(coins=100)=>({coins,home:{x:1,n:1},...normalizeEquipment()});
test('all nine pet types, three per species, free default gear preserved, invalid save normalized',()=>{
 assert.equal(PETS.length,9);for(const key of Object.keys(PET_TYPES))assert.equal(PETS.filter(p=>p.kind===key).length,3);
 const a=normalizeEquipment({pad:'navy',saddlebag:true,owned:['fake','pad:rose','pad:rose']},{owned:['dog:0','wrong','dog:0'],active:'dog:0',collars:['3','99'],look:{'dog:0':'3','wrong':'3'}});
 assert.deepEqual(a.tack,{owned:['pad:rose'],pad:'none',blanket:'none',saddlebag:false});assert.deepEqual(a.pets.owned,['dog:0']);assert.equal(a.pets.active,null);assert.equal(collarOf(a.pets,'dog:0'),3);
});
test('one purchase charges game euros exactly; first pet automatically includes missing saddlebag',()=>{
 const s=initial(1099);assert.equal(petCost(s,'dog:0'),1100);const before=JSON.stringify(s);assert.equal(buyPet(s,'dog:0'),'short');assert.equal(JSON.stringify(s),before);
 s.coins=2000;assert.equal(buyPet(s,'dog:0'),'ok');assert.equal(s.coins,900);assert.equal(s.tack.saddlebag,true);assert.equal(s.pets.active,'dog:0');
 assert.equal(buyPet(s,'dog:0'),'owned');assert.equal(buyPet(s,'cat:1'),'pet');assert.equal(selectTack(s,'saddlebag','none'),'pet');assert.equal(s.coins,900);
 assert.equal(petMode(s.pets,false),'bag');assert.equal(petMode(s.pets,true),'leash');
 assert.equal(choosePetAtHome(s,null,false),'home');assert.equal(choosePetAtHome(s,null,true),'ok');assert.equal(petMode(s.pets,true),'home');
 assert.equal(buyPet(s,'cat:1'),'ok');assert.equal(s.coins,750);assert.equal(choosePetAtHome(s,'dog:0',false),'home');assert.equal(choosePetAtHome(s,'dog:0',true),'ok');assert.equal(s.pets.active,'dog:0');
 const reload=normalizeEquipment(JSON.parse(JSON.stringify(s.tack)),JSON.parse(JSON.stringify(s.pets)));assert.deepEqual(reload.tack,s.tack);assert.deepEqual(reload.pets,s.pets);
});
test('tack and festive collars use the same local game currency; swapping owned choices costs nothing',()=>{
 const s=initial(2000);assert.equal(buyTack(s,'pad','navy'),'ok');assert.equal(s.coins,1970);assert.equal(buyTack(s,'pad','navy'),'ok');assert.equal(s.coins,1970);
 assert.equal(buyTack(s,'blanket','forest'),'ok');assert.equal(selectTack(s,'blanket','none'),'ok');assert.equal(s.coins,1885);
 assert.equal(buyTack(s,'saddlebag','bag'),'ok');assert.equal(buyPet(s,'capybara:0'),'ok');assert.equal(s.coins,985);
 assert.equal(COLLARS.length,4);assert.equal(buyCollar(s,'3'),'ok');assert.equal(s.coins,960);assert.equal(collarOf(s.pets,'capybara:0'),3);assert.equal(buyCollar(s,'3'),'owned');assert.equal(selectCollar(s,'capybara:0','0'),'ok');assert.equal(s.coins,960);
});
test('leash follows on dry paths, keeps near while walking, reattaches after doorway/teleport, never crosses a wall',()=>{
 const open=(x,n)=>Number.isFinite(x+n)&&!(x>2&&x<2.4)&&n<15;
 let prev=null;
 for(let i=0;i<100;i++){const player={x:0,n:i*.07,h:Math.PI};prev=followPet(prev,player,.05,open);assert.ok(prev&&open(prev.x,prev.n));assert.ok(Math.hypot(prev.x-player.x,prev.n-player.n)<=2.6);}
 const player={x:3,n:3,h:Math.PI};prev=followPet({x:1.9,n:3,h:0,v:0},player,.05,open);assert.ok(prev.x>=2.4);assert.ok(prev.reset);
 const moved=followPet(prev,{x:10,n:10,h:0},.05,open);assert.ok(moved.reset&&open(moved.x,moved.n));assert.equal(followPet(null,{x:0,n:20,h:0},.05,open),null);
});

test('coat choices are separate from breed/ownership and preserve legacy saves and costs',()=>{
 const s=initial(2000);assert.equal(buyPet(s,'dog:0',9),'invalid');assert.equal(s.coins,2000);
 assert.equal(buyPet(s,'dog:0',2),'ok');assert.equal(coatOf(s.pets,'dog:0'),2);assert.equal(s.coins,900);
 assert.equal(selectPetCoat(s,'dog:1',1),'invalid');assert.equal(selectPetCoat(s,'dog:0',1),'ok');assert.equal(s.coins,900);
 buyCollar(s,'2');assert.equal(collarOf(s.pets,'dog:0'),2);assert.equal(coatOf(s.pets,'dog:0'),1);
 const saved=normalizeEquipment(s.tack,JSON.parse(JSON.stringify(s.pets)));
 assert.equal(coatOf(saved.pets,'dog:0'),1);assert.equal(collarOf(saved.pets,'dog:0'),2);
 delete s.pets.coats;assert.equal(coatOf(normalizeEquipment(s.tack,s.pets).pets,'dog:0'),0);
 assert.deepEqual(normalizeEquipment(s.tack,{...s.pets,coats:{'dog:0':6,'dog:1':1}}).pets.coats,{});
});
test('all pet prices debit exactly the displayed amount and include the bag only once',()=>{
 for(const p of PETS){
  const s=initial(10000), total=petCost(s,p.id);
  assert.equal(total-p.cost,150);
  s.coins=total-1;assert.equal(buyPet(s,p.id),'short');assert.deepEqual(s.pets.owned,[]);
  s.coins=total;assert.equal(buyPet(s,p.id),'ok');assert.equal(s.coins,0);
  assert.equal(buyPet(s,p.id),'owned');assert.equal(s.coins,0);
 }
 assert.deepEqual(PETS.filter(p=>p.kind==='dog').map(p=>p.cost),[950,1100,850]);
 assert.ok(PETS.filter(p=>p.kind==='cat').every(p=>p.cost===150));
 assert.ok(PETS.filter(p=>p.kind==='capybara').every(p=>p.cost===750));
});
