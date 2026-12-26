// +Z is forward. Phase is measured in strides, not seconds. During stance
// the ankle moves backwards exactly as far as the character moves forwards.
export function walkCycle({legs, shins, feet, body, scale=1, thigh=.4, calf=.41, seed=0}) {
  let phase=seed, weight=0;
  return (speed, dt, sit=0) => {
    const v=Math.abs(speed)/scale;
    const run=Math.min(1, Math.max(0,(v-2.6)/2.8));
    const stride=Math.min(1.43,.68+.48*v)+run*.84;
    const stance=.55-.24*run;
    phase=(phase+speed*dt/(scale*stride)+1)%1;
    weight+=(Math.min(1,v*3)-weight)*(1-Math.exp(-dt*18));
    const blend=weight*(1-sit);
    const reach=thigh+calf;
    const step=stride*stance;
    const down=reach-Math.sqrt(reach*reach-step*step/4)+.007;
    const mid=Math.cos(4*Math.PI*(phase-stance/2));
    const contact=Math.min(stance/2,Math.abs(phase%.5-stance/2))*stride;
    const required=reach-Math.sqrt(reach*reach-contact*contact);
    const drop=Math.max(required,.012+(down-.012)*(.5-.5*mid)) * blend;
    body.position.y=-drop;
    for(let i=0;i<2;i++) {
      const t=(phase+i*.5)%1;
      const swing=Math.max(0,(t-stance)/(1-stance));
      const lift=Math.sin(Math.PI*swing)**2;
      const z=(step/2-stride*t+stride*swing*swing*(3-2*swing))*blend;
      const y=reach-drop-lift*(.145+.18*run)*(1.32-.64*swing)*blend;
      // Two-link inverse kinematics. The positive solution bends the knee
      // forward, with the toe trailing during early swing.
      const bend=Math.acos(Math.max(-1,Math.min(1,(z*z+y*y-thigh*thigh-calf*calf)/(2*thigh*calf))));
      const hip=-Math.atan2(z,y)-Math.atan2(calf*Math.sin(bend),thigh+calf*Math.cos(bend));
      legs[i].rotation.x=hip*(1-sit)-1.5*sit;
      shins[i].rotation.x=bend*(1-sit)+1.45*sit;
      feet[i].rotation.x=(.48*lift*(1-swing)*blend-hip-bend)*(1-sit);
    }
    return {phase,arm:Math.cos(2*Math.PI*phase)*(.33+.3*run)*blend};
  };
}
