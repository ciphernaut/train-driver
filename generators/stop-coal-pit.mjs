import {box,rod,sides} from './pack.mjs';
import {hall,chimney,iron,brick,plate,column,black,stone} from './plant-parts.mjs';
import {yard,screens,winding,gallery,office,heap,lamp,finish,rail} from './works-stop-parts.mjs';

yard(-37,-2.06,106,0x433e3b);
yard(2.06,36,106);
winding(-18,-9,22,true);
hall(-18,-39,15,17,8,4);
box(-18,-.15,-39,16,.4,18,iron);
screens(-1,26,true);
gallery(-4.24,-17.8,13.06,12.09,-9);
gallery(-4.24,-17.8,13.54,14.73,9.3);
// The washery has a row of conical separators and a common header pipe.
hall(-19,21,15,29,18,5,true);
box(-19,-.11,21,16,.48,30,iron);
for(let j=0;j<4;j++){
  const z=15+j*5.13;
  column(-8.65,z,3,7,.54,plate,3.61,12);
  column(-8.65,z,7,12,1.96,plate);
  for(const h of [7.13,11.7])column(-8.65,z,h,h+.26,2.061,iron);
  column(-8.65,z,-.27,3,.46,iron);
  rod([-8.65,12,z],[-8.65,13.56,z],.34,iron);
  rod([-8.65,9,z],[-12.3,9,z],.36,iron);
}
rod([-8.65,13.55,14],[-8.65,13.55,31.4],.414,iron);
box(-6.13,6.05,22.9,1.49,.23,21,iron,1);
rail(-5.47,6.18,22.9,20.78,10);
for(const z of [13,19,26,32])box(-6.14,2.88,z,.29,6.25,.29,plate,1);
// Pit-head baths, changing rooms and a header tank over the boiler room.
office(15,23,10.6,32,-.27,5.28,10);
office(25,31,8.6,16,-.27,4.78,5);
box(23,4.8,15,7,10.2,7,brick);
box(23,10.03,15,7.68,.5,7.68,stone);
box(23,11.77,15,7.35,3,7.35,plate,1);
for(let j=-3;j<=3;j++)for(const s of sides){
  box(23+s*3.7,11.77,15+j, .13,3.1,.093,iron,1);
  box(23+j,11.77,15+s*3.7,.093,3.1,.13,iron,1);
}
chimney(31,13,17,1.26);
box(31,-.075,13,3.4,.55,3.4,iron);
const coal=[0x212224,black,0x343436,0x282728,0x302d2c];
for(let i=0;i<3;i++)heap(14+6*i,-31+i*8,9,13,-.27,5.78+i*.56,coal,120+i);
for(const z of [-43,-19,19,42])lamp(4.11,z);
await finish('stop-coal-pit','Coal pit','Roofed timber winding tower on a brick shaft collar, coal washery with separators, overhead screens, pit-head baths and tank.',['coal'],106,[-40,40]);
