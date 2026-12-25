// Short mono game cues. Render each once, independently of the hoof recording.
export const IMPACT_RATE = 24000;
const tau=2*Math.PI;
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

function resonator(bandwidth){
  const r=Math.exp(-Math.PI*bandwidth/IMPACT_RATE);
  let a=0,b=0;
  return (input,hz)=>{
    const angle=tau*hz/IMPACT_RATE;
    const out=(1-r)*Math.sin(angle)*input+2*r*Math.cos(angle)*a-r*r*b;
    b=a;a=out;
    return out;
  };
}

function person(out,noise){
  // A low body thud and a short, higher slap for small phone speakers.
  const body=resonator(125),slap=resonator(510);
  let phase=0;
  // A voiced "aiiiij!" with a quick pitch rise and a falling glide.
  const f1=resonator(105),f2=resonator(155),f3=resonator(210);
  for(let i=0;i<out.length;i++){
    const t=i/IMPACT_RATE, n=noise();
    const punch=Math.sin(tau*(82*t+2.7*(1-Math.exp(-52*t))));
    out[i]=ease(t/.003)*Math.exp(-20*t)*(.66*punch+2.1*body(n,198)+1.4*slap(n,890));
    const s=t-.065;
    if(s<0)continue;
    const u=ease((s-.073)/.215);
    const pitch=242+151*ease(s/.087)-202*ease((s-.105)/.51)+4*Math.sin(37*s);
    phase=(phase+pitch*(1+.012*n)/IMPACT_RATE)%1;
    const pulse=phase<.55?Math.sin(tau*phase/.55):0;
    const source=pulse+.035*n;
    const voice=1.6*f1(source,865-540*u)+1.05*f2(source,1330+1210*u)+.56*f3(source,2950+230*u);
    out[i]+=.86*ease(s/.014)*(1-ease((s-.27)/.34))*voice;
  }
}

function vehicle(out,noise){
  // Buckling panels, a second impact, then a short metallic rattle.
  const metal=resonator(76), crunch=resonator(540), low=resonator(125);
  for(let i=0;i<out.length;i++){
    const t=i/IMPACT_RATE,n=noise();
    const hit=delay=>t<delay?0:ease((t-delay)/.002)*Math.exp(-19*(t-delay));
    const burst=hit(0)+.76*hit(.046)+.9*hit(.104)+.46*hit(.174)+.19*hit(.308);
    const rumble=Math.sin(tau*(63*t+3.1*(1-Math.exp(-35*t))));
    const clang=metal(n,825+110*Math.sin(t*46));
    const ring=Math.sin(tau*487*t)+.55*Math.sin(tau*1343*t)+.25*Math.sin(tau*3181*t);
    const impact=burst*(.58*rumble+3.1*low(n,184)+1.35*crunch(n,1020)+.102*n);
    const tail=ease(t/.01)*Math.exp(-5*t)*(.115*ring+1.25*clang+.04*n);
    out[i]=.88*Math.tanh(1.5*(impact+tail+.18*hit(.395)*Math.sin(tau*759*t)+.12*hit(.512)*Math.sin(tau*1530*t)))*(1-ease((t-.72)/.18));
  }
}

export function impactSamples(kind){
  const crash=kind==='vehicle';
  const out=new Float32Array(IMPACT_RATE*(crash?.9:.7));
  let seed=1057;
  const noise=()=>((seed=seed*16807%2147483647)/1073741824)-1;
  (crash?vehicle:person)(out,noise);
  let peak=.001;
  for(const sample of out)peak=Math.max(peak,Math.abs(sample));
  for(let i=0;i<out.length;i++)out[i]*=.9/peak;
  return out;
}
