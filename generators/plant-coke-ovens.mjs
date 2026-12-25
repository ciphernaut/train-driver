import {node,box,beam,rod,prism,sides} from './pack.mjs';
import {iron,plate,brick,black,ochre,rust,column,chimney,hall,smoke,finish} from './plant-parts.mjs';

box(0,.13,0,49,.26,158,0x584f47);
box(-4,5,0,15,10,100,brick);
for(const s of sides){
  const x=-4+s*7.5;
  rod([x,12,-50],[x,12,50],.64,plate);
  for(let i=0;i<40;i++){
    const z=-48.75+i*2.5;
    box(x,4.4,z,.6,7.6,1.85,black);
    box(x+s*.32,4.5,z,.35,6.8,1.3,i%4?iron:rust,1);
    for(const y of [2,6.7]) box(x+s*.54,y,z,.24,.27,1.75,plate,1);
    box(x,5.7,z+1.1,.48,11,.28,iron,1);
    rod([x,12,z],[x-s*2,10,z],.24,rust);
    column(x-s*4,z,10,10.35,.62,iron);
  }
}
// Coal storage and charging car
for(const s of sides) for(const t of sides)
  box(-9+s*8,10,-63+t*8,1.4,20,1.4,iron,1);
prism([[-18,19],[0,19],[-6,11],[-12,11]],-72,-54,plate,1);
box(-9,28.4,-63,18,19,18,brick);
box(-9,37.7,-63,19,1,19,iron,1);
for(let i=-3;i<=3;i++) box(-9+i*2.5,34,-53.9,2,4,.4,black);
box(-4,11,18,13,1,7,iron,1);
for(const x of [-8,-4,0]) column(x,18,11,15,1,plate,1.8);
box(-9,14,21,3,5,2,ochre,1);
// Flared timber quenching tower
for(const s of sides) for(const t of sides)
  box(-5+s*7,5,64+t*7,1,10,1,iron,1);
for(let i=0;i<12;i++){
  const w=16-Math.min(i,7)*.9;
  box(-5,10+i*2,64,w,2.04,w,i%2?rust:0x684638);
}
box(-5,33.1,64,8,.24,8,black);
hall(17,-31,12,47,11,6);
for(let i=0;i<7;i++){
  const z=-2+i*6;
  column(18,z,0,21,1.95,plate);
  column(18,z,21,24,2,iron,.35);
  rod([18,23,z],[14,23,z],.49,rust);
}
rod([14,23,-2],[14,23,34],.75,iron);
chimney(16,60,58,4);
node('coke_pusher',[8.6,0,0],'fixed');
box(0,2,0,6,3.48,8,iron,1);
box(1,5,0,3,4,7,ochre,1);
box(1,8,2,3,3,3,plate,1);
box(1,8.5,2,3.1,1.3,3.1,black);
for(const s of sides) beam([-3,3,s*3],[0,7,s*3],.4,.4,rust,1);
box(-2,5,0,4,.8,1,plate,1);
await finish('plant-coke-ovens','Corvane coke battery','Forty brick ovens, charging car, ram, coal and quench towers and by-products plant.',50,160,60,
  [{node:'coke_pusher',kind:'slide',axis:'z',swing:24,perMin:.55}],
  [smoke(16,58,60)],[{at:[-5,33.22,64],everyS:18,sizeM:5}]);
