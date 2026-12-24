import {test} from 'node:test';
import assert from 'node:assert/strict';
import {kioskWaterOption} from '../js/kiosk-care.mjs';
test('kioskin vesi täydentää hevosen vesivarantoa ilman kolikoita ja päivittää tallennuksen',()=>{
 let water=15,saves=0,huds=0,coins=5;
 const option=kioskWaterOption({addStat:(k,n)=>{assert.equal(k,'water');water=Math.min(100,water+n);},toast:()=>{},save:()=>saves++,refreshHud:()=>huds++});
 assert.match(option.label,/vettä/);assert.equal(option.cost,undefined);option.run();assert.equal(water,75);option.run();assert.equal(water,100);assert.equal(coins,5);assert.equal(saves,2);assert.equal(huds,2);
});
