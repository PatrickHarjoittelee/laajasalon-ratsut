import assert from 'node:assert/strict';
import test from 'node:test';
import { energyAfterMovement } from '../js/stamina.mjs';
import { gaitSpeeds, traitsOf } from '../js/breed-traits.mjs';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
test('seisominen ja kävely palauttavat 10 prosenttiyksikköä minuutissa',()=>{
  for(const speed of [0,.5,1.8,2.5,-2.5,3]){
    for(const racing of [false,true]){
      let energy=0;
      for(let i=0;i<1200;i++)energy=energyAfterMovement(energy,.05,speed,{racing});
      near(energy,10);
    }
  }
  assert.equal(energyAfterMovement(92,60,3),100);
  assert.equal(energyAfterMovement(100,60,0),100);
});
test('energiaa kuluu matkan ja rodun kulutuksen mukaan, uinti ja hyppy eivät palauta',()=>{
  for(const breed of [1,4,7]){
    const traits=traitsOf(breed),[,trot,canter,top]=gaitSpeeds(traits);
    for(const [speed,perKm] of [[trot,5.3],[canter,14.7],[top,15.3]]){
      near(energyAfterMovement(80,1000/speed,speed,{traits}),80-perKm*traits.use/3);
      near(energyAfterMovement(80,1000/speed,speed,{traits,racing:true}),80-perKm*traits.use/3*.4);
    }
  }
  for(const opts of [{swimming:true},{airborne:true}]){
    assert.ok(energyAfterMovement(50,1,1,opts)<50);
  }
  assert.equal(energyAfterMovement(1,60,24),0);
});
