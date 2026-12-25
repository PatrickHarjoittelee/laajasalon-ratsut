import * as T from 'three';

// Approximate finish boundary and crossover on the game's line 12 alignment.
// The actual running paths stay on the original GTFS shapes.
export const onBoulevard=p=>p.n>=680 && p.x> -115 && p.x<0;
const stoneStart=980;

function finish(stone){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d');
  ctx.fillStyle=stone?'#777974':'#70984e';ctx.fillRect(0,0,128,128);
  if(stone){
    const tones=['#b8b6ab','#aaa99f','#c4c0b7','#b2b4ac'];
    for(let row=0;row<8;row++)for(let col=-1;col<4;col++){
      ctx.fillStyle=tones[(row*7+col*3+4)%4];
      ctx.fillRect(col*32+(row%2)*16,row*16,31,15);
    }
  }else{
    let seed=73;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<3300;i++){
      ctx.fillStyle=i%2?'#8ead5e':'#547e40';
      ctx.fillRect(random()*128,random()*128,1,1+random()*3);
    }
  }
  const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  return new T.MeshLambertMaterial({map,side:T.DoubleSide});
}

// Road surfaces have polygon offsets up to 9. Use the same slope bias for
// the whole track and a small constant separation for each subsequent layer.
export function trackLayer(material,level){
  Object.assign(material,{polygonOffset:true,polygonOffsetFactor:-10,polygonOffsetUnits:-10-2*level});
  return material;
}

function section(track){
  const points=track.samples.filter(p=>p.x> -115&&p.x<0&&p.n>=678).sort((a,b)=>a.n-b.n);
  let i=1;
  return n=>{
    if(!points.length||n<points[0].n||n>points.at(-1).n)return null;
    while(i<points.length-1&&points[i].n<n)i++;
    const a=points[i-1],b=points[i],f=(n-a.n)/(b.n-a.n||1);
    return {x:a.x+f*(b.x-a.x),y:a.y+f*(b.y-a.y),n};
  };
}

export function boulevard(scene,tracks,ribbon,grooves,rails){
  const lines=tracks.filter(t=>Number(t.line)===12).map(section);
  if(lines.length!==2)return;
  const grass=[],paving=[],edge=[],switchPts=[];
  const point=(p,dx,dy=0)=>[p.x+dx,p.y+dy,-p.n];
  const quad=(out,a,b,c,d)=>out.push(...a,...c,...b,...b,...c,...d);
  let last;
  for(let n=680;n<=1090;n++){
    const row=lines.map(f=>f(n)).filter(Boolean).sort((a,b)=>a.x-b.x);
    if(!row.length)break;
    const left=row[0],right=row.at(-1);
    const stop=n>=1020&&n<=1058;
    const width=stop?3.05:1.55;
    const ends=[point(left,-width),point(left,0),point(right,0),point(right,width)];
    if(last){
      const out=n<=stoneStart?grass:paving;
      for(let j=0;j<3;j++)quad(out,last[j],last[j+1],ends[j],ends[j+1]);
      if(stop&&n>1020)for(const [p,j,s] of [[left,1,-1],[right,2,1]]){
        const prev={x:last[j][0],y:last[j][1],n:n-1};
        quad(edge,point(prev,s*1.52,.012),point(prev,s*1.68,.012),point(p,s*1.52,.012),point(p,s*1.68,.012));
      }
    }
    last=ends;
    if(n>=988&&n<=1014&&row.length===2){
      const u=(n-988)/26,f=u*u*(3-2*u);
      switchPts.push({x:left.x+(right.x-left.x)*f,y:left.y+(right.y-left.y)*f,n});
    }
    if(n===1045)for(const [p,s] of [[left,-1],[right,1]]){
      const pole=new T.Mesh(new T.CylinderGeometry(.045,.065,2.7,8),new T.MeshLambertMaterial({color:'#39464a'}));
      pole.position.set(p.x+s*2.7,p.y+1.35,-n);scene.add(pole);
      const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96;
      const ctx=canvas.getContext('2d');ctx.fillStyle='#175c49';ctx.fillRect(0,0,256,96);
      ctx.fillStyle='#ffffff';ctx.font='bold 44px sans-serif';ctx.fillText('12  Saari',26,64);
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
      const sign=new T.Sprite(new T.SpriteMaterial({map}));sign.scale.set(1.7,.64,1);
      sign.position.set(pole.position.x,p.y+2.7,-n);scene.add(sign);
    }
  }
  for(const [i,p] of switchPts.entries()){
    const a=switchPts[i-1]||p,b=switchPts[i+1]||p,len=Math.hypot(b.x-a.x,b.n-a.n)||1;
    p.dx=(b.x-a.x)/len;p.dn=(b.n-a.n)/len;
    if(i)for(const off of [-.5,.5]){
      ribbon(grooves,a,p,off,.22,.006);ribbon(rails,a,p,off,.125,.02);
    }
  }
  for(const [pos,m,name] of [[grass,finish(false),'Laajasalontien nurmirata'],[paving,finish(true),'Saaren nupukiveys'],[edge,new T.MeshBasicMaterial({color:'#ffdc73',side:T.DoubleSide}),'Saaren laiturireunat']]){
    if(!pos.length)continue;
    const g=new T.BufferGeometry(),uv=[];
    for(let i=0;i<pos.length;i+=3)uv.push(pos[i]/1.3,-pos[i+2]/1.3);
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    const mesh=new T.Mesh(g,trackLayer(m,pos===edge?1:0));
    mesh.name=name;mesh.receiveShadow=true;mesh.userData.tiles='view';scene.add(mesh);
  }
}
