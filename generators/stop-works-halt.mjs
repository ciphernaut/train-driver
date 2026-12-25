import {beam,box,rod,sides} from './pack.mjs';
import {roof,stairs} from './platform.mjs';
import {black,iron,plate,glass} from './plant-parts.mjs';
import {oak,wood,lamp,rail,finish} from './works-stop-parts.mjs';

const length=86,paint=0x3f5951,cream=0xd6c59e;
for(let j=-14;j<=14;j++){
  const z=j*3;
  for(const x of [-2.156,-4.151,-6.104])box(x,.137,z,.216,.974,.238,wood);
  box(-4.11,.547,z,4.521,.236,.211,wood);
  for(const s of sides)beam([-4.158,-.213,z],[-4.158+s*1.86,.512,z],.142,.137,oak);
}
for(const x of [-1.931,-3.556,-4.817,-6.265])box(x,.568,0,.168,.199,length,wood);
for(let j=0;j<344;j++)
  box(-4.11,.713,(j+.5)*.25-43,4.62,.094,.244,[0x806049,0x835f45,0x785942,0x805f46,0x705440][j%5]);
box(-1.893,.747,0,.206,.063,length,cream);
for(const s of sides){
  rail(-6.21,.76,s*22.536,39.8,16,paint);
  for(const z of [10,28,40])lamp(-5.93,s*z,.76,3.86);
}
// A timber screen, open trackward, with side lights and a slatted bench.
for(let j=0;j<11;j++)box(-5.967,.873+j*.221,-8,.142,.213,12.4,j%2?paint:0x455f57);
for(let i=-2;i<=2;i++){
  const z=-8+i*3.073;
  for(const x of [-5.83,-3.49]){
    box(x,2.139,z,.183,2.789,.188,paint);
    box(x,3.326,z,.23,.191,.222,cream);
    for(const t of sides)beam([x,2.86,z],[x,3.486,z+t*.544],.092,.116,cream);
  }
}
for(const s of sides){
  const z=-8+s*6.131;
  box(-4.69,1.415,z,2.354,1.311,.17,paint);
  box(-4.682,2.796,z,2.309,1.367,.113,glass,2);
  for(const x of [-5.13,-4.329])box(x,2.788,z,.086,1.409,.172,cream);
  for(const y of [2.112,3.136,3.485])box(-4.672,y,z,2.4,.089,.179,cream);
}
roof(-4.667,3.541,-8,.707,1.793,13.87,plate,cream,5);
for(const z of [-13.42,-10,-6,-2.58]){
  box(-5.411,1.01,z,.143,.5,.158,iron,1);
  box(-5.411,1.192,z,.699,.124,.151,iron,1);
}
for(let j=0;j<3;j++){
  box(-5.619+j*.2,1.278,-8,.18,.097,11.44,oak);
  box(-5.791,1.444+j*.18,-8,.11,.158,11.44,oak);
}
// Double-leaf gate at the stair head with hinges, latch and cross braces.
stairs(-1,6.42,0,3.4);
for(const s of sides){
  const z=s*1.76;
  box(-6.249,1.488,z,.254,1.47,.237,paint);
  box(-6.249,2.239,z,.311,.13,.312,cream);
  for(const y of [.967,1.834]){
    box(-6.227,y,s*.873,.132,.132,1.677,paint);
    rod([-6.124,y,z-.116],[-6.124,y,z+.116],.058,black,1,6);
  }
  beam([-6.23,.958,z],[-6.23,1.824,0],.125,.132,paint);
  for(let j=0;j<9;j++)box(-6.182,1.456,s*(.079+j*.182),.072,1.174,.095,cream);
  beam([-6.271,1.828,z],[-8.524,.731,z],.076,.092,paint);
  box(-8.519,.208,z,.124,1.116,.124,paint);
}
box(-6.087,1.612,0,.082,.145,.498,iron,1);
await finish('stop-works-halt','Works gate halt','A plain timber platform on the right, with a painted board shelter, lamps, bench and workmen’s gate.',['passenger'],length,[-11,2.3],{side:'right',adjacent:4.59});
