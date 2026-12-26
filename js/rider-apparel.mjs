// Clothing geometry shared by the independent mounted and walking Lumi riders.
import * as T from 'three';
export const shortSleeve = style => style === 'polo' || style === 'tshirt';
export const helmetHasDetail = id => ['sport','skull','wide'].includes(id);
const clamp = x => Math.max(0,Math.min(1,x));
export function shapeHelmet(id,p) {
  const y=p.y,z=p.z, crown=clamp((y-2.445)/.158), visor= y < 2.474 ? clamp((z-.13)/.114) : 0;
  if(id==='sport') { p.y-=.021*crown; p.x*=1-.045*crown; p.z+=.021*visor-.036*crown*clamp((.015-z)/.155); }
  if(id==='skull') { p.y+=.023*crown; p.x*=1+.09*crown; p.z-=.067*visor; }
  if(id==='wide') { p.y+=.014*crown; p.x*=1+.33*visor; p.z+=.043*visor; }
  return p;
}
export function helmetPaint(id,v,p,c) {
  if(!helmetHasDetail(id)) return;
  shapeHelmet(id,p);
  if(v.y>2.43 && id==='sport' && Math.abs(v.x)<.045) c.lerp(new T.Color('#a5bad0'),.6);
  if(v.y>2.43 && id==='skull' && Math.abs(v.x)<.05) c.lerp(new T.Color('#d7bc65'),.78);
  if(v.y>2.42 && v.y<2.473 && v.z>.06 && id==='wide') c.lerp(new T.Color('#76563d'),.78);
}
const trimColor = color => { const c=new T.Color(color);const bright=c.r*.2126+c.g*.7152+c.b*.0722>.4;
  return c.lerp(new T.Color(bright?'#39404c':'#f3ede0'),.68); };
export function fitRiderApparel(P,look,colors,sw) {
  const id=look.helmet, style=look.shirtStyle, trim=trimColor(colors.shirt);
  if(shortSleeve(style)) {
    const ring=new T.TorusGeometry(.074,style==='polo'?.012:.007,6,20);
    ring.rotateX(Math.PI/2);ring.scale(sw,1,.96);
    P.G(ring,trim,0,2.205,.022);
    if(style==='polo') {
      for(const sign of [-1,1]) P.X(.052*sw,.073,.012,trim,sign*.057*sw,2.169,.107,{rz:sign*.40,rx:-.12});
      P.X(.026,.093,.009,trim,0,2.125,.139,{rx:-.16});
      for(const y of [2.148,2.123,2.098]) P.S(.0065,'#f1e7d2',0,y,.147-.16*(y-2.125));
    }
  }
  if(id==='sport') for(const sign of [-1,1]) for(const i of [0,1]) {
    const p=shapeHelmet(id,new T.Vector3(sign*(.038+i*.037),2.544-i*.011,.144-i*.012));
    P.E(.010,.012,.014,'#101923',p.x,p.y,p.z,{belly:false,rx:-.35});
  }
  if(id==='wide') {
    const p=shapeHelmet(id,new T.Vector3(0,2.458,.236));
    P.E(.073,.007,.012,'#76563d',p.x,p.y,p.z,{belly:false});
  }
  if(id==='skull') {
    const p=shapeHelmet(id,new T.Vector3(0,2.5125,.175));
    P.E(.027,.017,.007,'#d7bc65',p.x,p.y,p.z,{belly:false});
  }
}
