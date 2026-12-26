// Tack customization is local to the horse rig. No saved look IDs are changed.
import * as T from 'three';

export const PAD_COLORS=Object.freeze({none:'#105866',navy:'#253d70',rose:'#ba557c',forest:'#33694e',cream:'#ead8b5'});
export const BLANKET_COLORS=Object.freeze({navy:'#2d426f',rose:'#a54e68',forest:'#3b6351'});
export function normalizeTack(options={}) {
  const pad=Object.hasOwn(PAD_COLORS,options?.pad)?options.pad:'none';
  const blanket=Object.hasOwn(BLANKET_COLORS,options?.blanket)?options.blanket:'none';
  return {pad,blanket,saddlebag:options?.saddlebag===true};
}

// Overlay textile on the actual upper body triangles. Clip at rounded front,
// rear and flank boundaries; interpolate the original skin weights, so the
// cloth moves with the barrel/shoulders rather than hovering over the rig.
export function fitBlanket(source) {
  const {points,faces}=source;
  const added=[], indices=[];
  const patch=[];
  for(let i=0;i<faces.length;i+=3) {
    const tri=[points[faces[i]],points[faces[i+1]],points[faces[i+2]]];
    if(tri.every(p=>p.mat===1&&p.y>.87&&p.z>-.98&&p.z<.64)) patch.push(tri);
  }
  function intersection(a,b,t) {
    const weights=new Map();
    for(const [v,k] of [[a,1-t],[b,t]]) for(let i=0;i<4;i++) {
      const w=v.weights[i]*k,id=v.bones[i]; if(w) weights.set(id,(weights.get(id)||0)+w);
    }
    const pairs=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4);
    while(pairs.length<4) pairs.push([0,0]);
    const sum=pairs.reduce((s,[,w])=>s+w,0)||1;
    const normalized=pairs.map(([,w])=>Math.round(w*255/sum));
    normalized[0]+=255-normalized.reduce((s,w)=>s+w,0);
    const mix=(x,y)=>x+(y-x)*t;
    return {x:mix(a.x,b.x),y:mix(a.y,b.y),z:mix(a.z,b.z),part:0,bones:pairs.map(p=>p[0]),weights:normalized};
  }
  function layer(mat,hz,ha,lift) {
    function distance(p) {
      const arc=.36*Math.atan2(Math.abs(p.x),p.y-1.25);
      return Math.max((Math.abs(p.z+.18)/hz)**6+(arc/ha)**6-1,(1.05-p.y)*8);
    }
    const cache=new Map();
    function add(p) {
      if(cache.has(p)) return cache.get(p);
      const radius=Math.max(.07,Math.hypot(p.x,p.y-1.25));
      const dr=lift+.015*Math.min(1,Math.abs(p.x)/.3);
      const i=points.length+added.length;
      added.push({...p,mat,x:p.x*(1+dr/radius),y:p.y+(p.y-1.25)*dr/radius});
      cache.set(p,i);return i;
    }
    for(const tri of patch) {
      const polygon=[];let prev=tri[2],d=distance(prev);
      for(const p of tri){const next=distance(p);
        if((d<0)!==(next<0)) polygon.push(add(intersection(prev,p,d/(d-next))));
        if(next<0) polygon.push(add(p));prev=p;d=next;
      }
      for(let j=2;j<polygon.length;j++) indices.push(polygon[0],polygon[j-1],polygon[j]);
    }
  }
  layer(17,.68,.70,.013); // warm border and front/back bindings
  layer(18,.652,.672,.019);
  return {...source,points:points.concat(added),faces:new Uint16Array([...faces,...indices]),
    palette:source.palette.concat([new T.Color('#d9be83'),new T.Color('#2d426f')])};
}

// Rounded, padded, open carrier behind the saddle. The pet anchor is at the
// cushion surface, in the same animated Body space as the carrier. +z forward.
export function createPetSaddlebag(leather='#613622') {
  const group=new T.Group();group.name='Lemmikin satulalaukku';
  group.position.set(0,.302,-.585); // center floor at y=1.662 in reference bind pose
  const shell=new T.MeshLambertMaterial({color:new T.Color(leather).multiplyScalar(.92)});
  const rim=new T.MeshLambertMaterial({color:new T.Color(leather).lerp(new T.Color('#d7aa6b'),.35)});
  const dark=new T.MeshLambertMaterial({color:'#3e2e29'}), cushion=new T.MeshLambertMaterial({color:'#b8a98a'});
  const metal=new T.MeshLambertMaterial({color:'#c7a263'});
  const mats=[shell,rim,dark,cushion,metal];
  function box(name,w,h,d,x,y,z,mat) {
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.name=name;m.position.set(x,y,z);m.castShadow=true;group.add(m);return m;
  }
  function ellipse(name,w,h,d,x,y,z,mat) {
    const m=new T.Mesh(new T.SphereGeometry(1,10,6),mat);m.scale.set(w,h,d);m.position.set(x,y,z);m.name=name;m.castShadow=true;group.add(m);return m;
  }
  // The cradle follows the back with two low pads. The shallow leather tray
  // has an open top and soft rounded upper rails; no solid lid over the pet.
  for(const sign of [-1,1]) ellipse('Satulalaukku • tukipehmuste',.115,.045,.195,sign*.096,-.027,0,dark);
  box('Satulalaukku • pohja',.445,.065,.415,0,.043,0,shell);
  ellipse('Satulalaukku • tyyny',.194,.036,.171,0,.082,0,cushion);
  for(const sign of [-1,1]){
    box('Satulalaukku • sivu',.047,.17,.415,sign*.204,.147,0,shell);
    ellipse('Satulalaukku • pehmustettu reuna',.036,.025,.22,sign*.204,.236,0,rim);
    box('Satulalaukku • pääty',.38,.13,.047,0,.125,sign*.187,shell);
    ellipse('Satulalaukku • päätypehmuste',.207,.025,.035,0,.198,sign*.19,rim);
    // Visible leather retaining straps with brass rivets on each outer panel.
    for(const z of [-.128,.128]){
      box('Satulalaukku • remmi',.013,.126,.041,sign*.233,.124,z,rim);
      ellipse('Satulalaukku • solki',.009,.019,.019,sign*.242,.14,z,metal);
    }
    const attach=box('Satulalaukku • kiinnitys',.045,.039,.28,sign*.132,.022,.24,dark);
    attach.rotation.y=sign*.12;
  }
  const anchor=new T.Object3D();anchor.name='Lemmikin paikka';anchor.position.set(0,.119,0);group.add(anchor);
  group.visible=false;
  return {group,anchor,dispose(){for(const mat of mats)mat.dispose();}};
}
