// Real-map shopping wings from the current released OSM/city footprints.
// Entrances: © OpenStreetMap contributors (ODbL), Dec 26 2026 map API.
// Game floor plans, store mix and horse hitch are fictional; no claim of real horse access.
export const MALL_SITES=Object.freeze([
 {id:'hertsi',name:'Kauppakeskus Hertsi',partIds:[6186794],height:9.1,
  // Existing Megahertsi retail wing; retain north-side housing and other blocks.
  // The mapped 2b entrance is an intermediate point on a nearly straight wall.
  // Merge the collinear segments so a door can straddle the original node.
  outline:[[-921.3,2772.6],[-967.2,2693.5],[-994.2,2706.2],[-1001.2,2709.5],[-1013.4,2715.2],[-936.7,2789]],
  entry:[-932.41,2753.37],entranceNode:678488494,sourceWays:[6186794,630027923],
  shopNames:{rider:'Ratsastustarvikkeet',pets:'Lemmikkikauppa',kmarket:'Prisma',smarket:'Ruokatori'}},
 {id:'redi',name:'REDI',partIds:[-872803],height:13.5,
  entry:[-3902.06,1941.98],entranceNode:5936529665,sourceWays:[574607670,574607671,1449865954],
  excludeIds:[-876802,-876083,-878119,-882094,-882095,-882093,-879858,-794099],
  shopNames:{rider:'Ratsastustarvikkeet',pets:'Lemmikkikauppa',kmarket:'K-Supermarket',smarket:'Ruokatori'}},
 {id:'kulosaari-mall',name:'Kulosaaren ostoskeskus',partIds:[-744072],height:4.0,
  entry:[-2405.36,1865.75],entranceNode:7437121149,sourceWays:[123495741,829459889],
  shopNames:{rider:'Ratsastustarvikkeet',pets:'Lemmikkikauppa',kmarket:'Alepa',smarket:'Herkkupuoti'}},
]);
