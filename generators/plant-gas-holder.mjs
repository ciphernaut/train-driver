import {box,beam,rod,sides,pi} from './pack.mjs';
import {plate,iron,rust,brick,column,finish} from './plant-parts.mjs';

column(0,0,0,3,21,brick,1,48,0);
for(const [y,h,r,c] of [[3,9,18.6,iron],[9,16,18,plate],[16,22,17.4,0x435654]]){
  column(0,0,y,h,r,c,1,48);
  column(0,0,h-.5,h,r+.28,rust,1,48);
}
column(0,0,22,24,17.4,plate,.22,48);
column(0,0,24,24.6,4,iron,1,24);
const p=(i,y,r=20)=>[r*Math.cos(i*pi/8),y,r*Math.sin(i*pi/8)];
for(let i=0;i<16;i++){
  const [x,,z]=p(i,0);
  box(x,3.5,z,1.4,1,1.4,iron,1);
  for(const s of sides){
    beam(p(i+s*.07,3),p(i+s*.07,35),.28,.28,plate,1);
    for(let y=4;y<34;y+=2)
      beam(p(i+s*.07,y),p(i-s*.07,y+2),.11,.11,iron,1);
    for(let y=4;y<34;y+=10)
      rod(p(i,y+5+s*5),p(i+1,y+5-s*5),.09,iron);
  }
  for(const y of [4,14,24,34]){
    beam(p(i,y),p(i+1,y),.57,.6,plate,1);
    column(x,z,y-.48,y+.55,.73,rust,1,8);
  }
  beam(p(i,22,17.4),p(i,24,3.8),.14,.15,iron,1);
}
await finish('plant-gas-holder','Corvane gas holder','Three partly raised telescoping lifts inside sixteen lattice guides with cross ties.',42,42,35.1);
