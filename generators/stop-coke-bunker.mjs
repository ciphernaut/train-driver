import {beam,box,prism,rod,sides} from './pack.mjs';
import {brick,iron,plate,stone,black} from './plant-parts.mjs';
import {depth,trestle,rail,ladder,gallery,finish} from './works-stop-parts.mjs';

trestle();
// A continuous coal bunker in brick piers. A row of draw-off shoes
// feeds a collecting belt along the left wall of the bunker.
box(0,5.044,0,4.83,2.41,62.7,brick);
prism([[-2.41,3.861],[2.41,3.861],[2.35,2.684],[.83,2.684]],-31.33,31.33,iron,1);
for(const s of sides)for(const y of [3.895,5.925])box(s*2.424,y,0,.18,.206,62.81,stone);
for(let j=-4;j<=4;j++){
  const z=j*7.84;
  for(const s of sides){
    box(s*2.34,2.975,z,1.22,5.95,1.312,brick);
    for(const h of [.42,4.13,5.74])box(s*2.34,h,z,1.361,.251,1.475,stone);
  }
  if(j===4)continue;
  const d=z+3.92;
  beam([1.65,2.75,d],[4.54,1.723,d],.717,3.09,plate,1);
  for(const u of sides)box(-2.459,4.91,d+u*1.342,.168,1.469,2.173,black);
}
box(4.61,1.413,0,2.384,.233,62.34,black);
for(const x of [3.43,5.79])box(x,1.436,0,.167,.61,62.9,iron,1);
for(let j=-15;j<=15;j++){
  rod([3.376,1.18,j*2],[5.908,1.18,j*2],.178,plate,1,8);
  if(j%2===0)for(const x of [3.63,5.59])box(x,.59,j*2,.264,1.18,.234,iron,1);
}
gallery(4.52,14.23,2.4,5.762,0,3.686);
for(const x of [7.67,12.57])for(const s of sides){
  const h=1.552+(x-4.52)*.346;
  box(x,h/2,s*1.69,.345,h,.345,iron,1);
  beam([x,.31,s*1.69],[x,h,-s*1.69],.149,.176,plate,1);
}
box(-3.649,3.371,0,1.64,.239,66,plate,1);
rail(-4.398,3.49,0,65.86,23);
for(let j=-4;j<=4;j++)beam([-2.57,1.73,j*7.84],[-4.29,3.36,j*7.84],.18,.21,iron,1);
for(const s of sides)ladder(-4.562,32*s,0,4.6);
await finish('stop-coke-bunker','Coke oven bunker','80 m elevated coal bunker in brick piers, with a collecting belt and enclosed inclined conveyor leaving to the left.',['coal'],80,[-8,15],{depth});
