import {beam,box,prism,rod,sides} from './pack.mjs';
import {iron,plate,rust,ochre,black} from './plant-parts.mjs';
import {depth,trestle,rail,ladder,heap,wheel,finish} from './works-stop-parts.mjs';

trestle();
// Eight riveted bins. The chutes reach past the columns on the right,
// with cheek plates, lever quadrants and individual gates.
for(let j=0;j<8;j++){
  const z=(j-3.5)*7.84;
  box(0,5.58,z,4.87,1.415,7.58,j%2?rust:0x784737,1);
  prism([[-2.43,4.96],[2.43,4.96],[-.53,2.85],[-2.36,2.85]],z-3.73,z+3.73,0x603c30,1);
  for(const t of sides){
    box(0,5.61,z+t*3.72,4.97,1.52,.171,iron,1);
    for(const y of [4.98,6.11])box(t*2.441,y,z,.144,.139,7.58,iron,1);
    for(let k=-2;k<=2;k++)box(t*2.438,5.56,z+1.4*k,.164,1.37,.129,plate,1);
    beam([2.42,4.92,z+t*2.14],[-.48,2.91,z+t*2.14],.18,.19,iron,1);
    beam([-1.47,2.71,z+t*1.49],[-7.62,.96,z+t*1.49],.738,.172,rust,1);
    beam([-6.57,1.021,z+t*1.51],[-2.59,5.94,z+t*2.92],.138,.138,iron,1);
    box(-6.49,.58,z+t*1.51,.35,1.16,.29,plate,1);
  }
  beam([-1.42,2.46,z],[-7.63,.71,z],.181,3.05,iron,1);
  box(-1.514,2.828,z,2.12,.65,3.02,black);
  box(-3.37,2.624,z,.203,1.28,3.14,plate,1);
  rod([-3.38,2.992,z],[-4.52,2.992,z],.091,iron);
  wheel(-4.38,2.992,z,.471,.111,ochre,12);
  heap(-7.96,z,1.811,2.56,0,.96,[0x9d4828,0x783822,0x904027,0x682e20],j+220);
}
box(3.71,3.97,0,2.038,.238,66,plate,1);
rail(4.657,4.1,0,65.87,24);
for(let j=-4;j<=4;j++)beam([2.57,2.12,j*7.84],[4.51,3.86,j*7.84],.18,.21,iron,1);
for(const s of sides)ladder(4.843,s*32,0,5.25);
await finish('stop-ore-bunkers','High ore bunkers','80 m raised rail deck on braced iron trestles with eight ore bins and gated discharge chutes on the right.',['ore'],80,[-10,8],{depth});
