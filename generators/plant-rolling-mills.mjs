import {box,rod} from './pack.mjs';
import {iron,rust,ochre,hall,chimney,gantry,finish} from './plant-parts.mjs';

box(0,.1,0,59,.2,218,0x5b5048);
for(const [x,h] of [[-19,15],[0,19],[19,14]]) hall(x,-10,17,140,h,14,x===-19);
hall(5,-94,39,24,10,3);
for(const x of [-9,1,11,21]) chimney(x,-94,27,2.1);
// Roller bed and lengths of bar cooling to black at the finishing end.
for(const x of [-24,-6]){
  box(x,1.5,84,.8,3,44,iron,1);
  if(x===-6) for(let i=0;i<6;i++) box(15,1,65+7*i,16,2,1.2,rust,1);
}
for(let j=0;j<36;j++){
  const z=63+j*1.2;
  rod([-25,3,z],[-5,3,z],.46,iron,1,8);
}
for(let j=0;j<10;j++){
  box(-23+j*1.7,3.7,83,.75,.42,39,j<3?ochre:rust,1);
  box(6+j*1.8,2.4,84,1.5,.8,40,iron,1);
}
gantry(15,84,23,41,10);
await finish('plant-rolling-mills','Corvane long mills','Three lantern-roof mills, reheating furnaces, cooling rollers and a finishing crane.',60,220);
