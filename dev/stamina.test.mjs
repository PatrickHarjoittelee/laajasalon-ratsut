import assert from 'node:assert/strict';
import test from 'node:test';
import { energyAfterMovement } from '../js/stamina.mjs';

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
test('ravi ja laukka kuluttavat energiaa kuten ennen, uinti ja hyppy eivät palauta',()=>{
  near(energyAfterMovement(80,60,7.5),80-60*.12/3);
  near(energyAfterMovement(80,60,12.5),80-60*.55/3);
  near(energyAfterMovement(80,60,24),80-60*1.1/3);
  near(energyAfterMovement(80,60,24,{racing:true}),80-60*1.1/3*.4);
  for(const opts of [{swimming:true},{airborne:true}]){
    assert.ok(energyAfterMovement(50,1,1,opts)<50);
  }
  assert.equal(energyAfterMovement(1,60,24),0);
});
