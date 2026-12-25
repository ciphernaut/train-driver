import {beam,box,rod,sides} from './pack.mjs';
import {hall,iron,rust,plate,stone,chimney} from './plant-parts.mjs';
import {yard,screens,winding,gallery,office,heap,lamp,wheel,finish} from './works-stop-parts.mjs';

const ore=[0x743521,0x914328,0x804330,0x673527,0x9d5437];
yard(-38,-2.16,102,0x614b40);
yard(2.16,36,102);
winding(19,0,29,false);
screens(0,22,false);
gallery(4.21,18.7,12.46,16.39,0);
hall(19,-31,14,19,9,4);
box(19,-.091,-31,15,.518,20,0x4c423b);
chimney(29,-34,22,1.68);
box(29,-.07,-34,4.3,.56,4.3,iron);
office(8.16,31,7.4,15,-.27,4.22,5);
for(const z of [-39,-18,18,44])lamp(3.46,z);

// A trestled picking belt discharges over the rust-red spoil tip.
gallery(-4,-25,12.51,9.93,4.7,2.79);
for(const x of [-10,-20]){
  const h=12.51+(x+4)*2.58/21;
  for(const t of sides){
    box(x,(h-.35)/2,4.7+t*1.53,.361,h+.35,.372,iron,1);
    beam([x,1,4.7+t*1.53],[x,h-.67,4.7-t*1.53],.164,.177,rust,1);
  }
  box(x,h-.92,4.7,.67,.45,4.25,plate,1);
}
heap(-24,5,13.61,17,-.27,8.925,ore,77);
heap(-18,22,12,12,-.27,5.23,ore,341);
heap(-29,-11,8,9,-.27,4.89,ore,781);
for(let i=0;i<5;i++){
  const z=-42+4.73*i;
  box(-13,.6,z,12,1.9,.49,stone);
  heap(-13,z+2.35,5.71,2.72,-.27,2.86+i*.19,ore,47+i);
}
// Flush pipe and a wheel valve beside the grading bins.
rod([-6.24,.98,-44],[-6.24,.98,-18],.188,iron);
rod([-6.24,.98,-36],[-5.661,.98,-36],.123,plate);
wheel(-5.732,.98,-36,.396,.092,rust,12);
for(let j=0;j<7;j++)box(-6.24,.279,-43+j*4,.62,1.23,.41,rust,1);
await finish('stop-ore-mine','Ore mine','Steel pit frame with twin winding wheels and a winding house, overhead grading screens, a picking belt and a rust-red tip.',['ore'],102,[-40,40]);
