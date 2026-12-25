// Centrelines on the walkable part of the west map. Each patrol extends 10 m east and west.
export const routes = [
  [-3828,790],[-3736,786],[-3898,790],[-3834,722],[-3740,714],
  [-3842,648],[-3700,658],[-3632,670],[-3738,592],[-3670,596],
  [-3782,538],[-3602,598],[-3642,534],[-3618,470],[-3686,466],
];
export const houses = [
  [-3636,510,'Apinatarha'],[-3804,684,'Papukaijat'],[-3744,664,'Tiikerit'],
  [-3688,728,'Karhut'],[-3494,542,'Pingviinit'],[-3738,424,'Pandat'],
];
export const home = {x:houses[0][0]+2.7,n:houses[0][1]-4};
export const reward = 100;
export function rescue(state) {
  const valid = id => Number.isInteger(id) && id>=0 && id<routes.length;
  const returned = new Set((Array.isArray(state.monkeys?.returned)?state.monkeys.returned:[]).filter(valid));
  const carried = state.monkeys?.carried;
  const quest = state.monkeys = {
    returned:[...returned], carried:valid(carried)&&!returned.has(carried)?carried:null,
  };
  return {
    get count(){return returned.size;},
    get carrying(){return quest.carried!==null;},
    free(id){return valid(id)&&!returned.has(id)&&quest.carried!==id;},
    catch(id){
      if(this.carrying||!this.free(id)) return false;
      quest.carried=id;
      return true;
    },
    deliver(){
      if(!this.carrying) return false;
      returned.add(quest.carried);
      quest.returned.push(quest.carried);
      quest.carried=null;
      state.coins+=reward;
      return true;
    },
  };
}
