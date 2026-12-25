import {beam,box,rod,sides} from './pack.mjs';
import {platform} from './platform.mjs';
import {iron,plate,ochre,rust} from './plant-parts.mjs';
import {wood,bridge,ladder,lamp,pillar,finish} from './works-stop-parts.mjs';

platform(1,92,7.998,true);
// The narrow leg of the portal stands between the two roads. Its
// longitudinal knees stay in the same plane as the column.
for(const x of [-2.024,8.361]){
  for(let j=-4;j<=4;j++){
    const z=j*9.4;
    pillar(x,z,-.35,9.36,x<0?.284:.539);
    for(const t of sides)beam([x,6.328,z],[x,9.04,z+t*2.42],.173,.214,plate,1);
    box(x,4.297,z,.41,.7,.71,rust,1);
    for(const t of sides)box(x,4.297+t*.215,z,.455,.076,.78,iron,1);
  }
  box(x,9.334,0,.314,.87,81.42,iron,1);
  for(const y of [8.926,9.75])box(x,y,0,.449,.115,81.61,plate,1);
  box(x,9.822,0,.148,.119,81.496,iron,1);
}
bridge(-2.024,8.361,-9,10.887,2.45,2.546);
// A suspended spreader for long steel, and a pair of lifting tongs.
box(2.45,7.584,-9,.471,.326,10.73,ochre,1);
for(const s of sides){
  const z=-9+s*4.773;
  rod([2.45,8.342,-9],[2.45,7.661,z],.068,iron,1,6);
  for(const t of sides){
    beam([2.45+t*.39,7.617,z],[2.45-t*.479,6.833,z],.093,.137,iron,1);
    box(2.45-t*.399,6.788,z,.265,.12,.181,ochre,1);
  }
}
// Cooling racks and bundled lengths on the bank, clear of the stairs.
for(const z of [-30,-12,7,26]){
  for(const d of [-5.38,0,5.38])box(5.036,.889,z+d,4.592,.279,.31,wood);
  for(let i=-4;i<=4;i++)for(let j=0;j<(z<0?2:3);j++){
    const x=5.048+i*.437,h=1.163+j*.265;
    box(x,h,z,.342,.259,14.87+(i%3)*.239,[plate,0x584644,0x67453c][j],1);
  }
  for(const d of [-4.136,4.136])box(5.032,z<0?1.292:1.419,z+d,3.924,z<0?.567:.833,.126,iron,1);
}
ladder(8.732,37.59,-.35,10.94);
for(const z of [-39,39])lamp(6.8,z,.76);
await finish('stop-rolling-mills','Rolling mills loading bank','A paved loading bank with long steel bundles, a travelling gantry spanning the loading road and a suspended lifting beam.',['steel'],92,[-2.3,10],{side:'left',adjacent:-4.59});
