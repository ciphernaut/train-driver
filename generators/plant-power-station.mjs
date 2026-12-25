import {box,beam,rod,face,pi,sides} from './pack.mjs';
import {plate,iron,black,hall,chimney,column,smoke,finish} from './plant-parts.mjs';

box(0,.12,0,128,.24,198,0x635b51);
hall(-10,-43,37,89,30,10);
hall(27,-43,34,89,20,10);
for(const z of [-71,-19]){
  chimney(54,z,80,5);
  rod([54,10,z],[43,10,z],2.6,iron);
}
// Open cooling shells, flared concrete skirt on crossed legs.
for(const x of [-30,30]){
  const point=(i,y,delta=0)=>{
    const r=Math.hypot(12,(y-41)*.51)+delta;
    return [x+r*Math.cos(i*pi/16),y,54+r*Math.sin(i*pi/16)];
  };
  for(let i=0;i<32;i++){
    const [u,,v]=point(i,.65);
    box(u,.45,v,1.7,.9,1.7,0x847e73);
    for(const s of sides) beam(point(i,.65),point(i+s,6),.7,.7,0x847e73);
    for(let y=6;y<54;y+=3){
      const quad=[point(i,y),point(i,y+3),point(i+1,y+3),point(i+1,y)];
      face(quad,0xafa797);
      face(quad.map(([a,b,c])=>[x+(a-x)*.975,b,54+(c-54)*.975]).reverse(),0x68655e);
    }
    beam(point(i,54),point(i+1,54),1.1,1.5,0x81796a);
  }
  column(x,54,.2,1,24,plate,1,32);
  column(x,54,1,1.1,22,black,1,32);
}
// Covered coal conveyor with open braced trestles.
beam([-61,3,-44],[-24,32,-44],4,5,plate,1);
for(const s of sides){
  const z=-44+s*2.5;
  beam([-61,2,z],[-24,31,z],.55,.55,iron,1);
  for(let i=0;i<4;i++){
    const x=-60+8*i,h=3+i*8*29/37;
    box(x,h/2,z,.6,h,.6,iron,1);
    if(i) beam([x-8,1,z],[x,h,z],.45,.45,iron,1);
  }
}
for(let i=0;i<5;i++) column(-47+i%2*5,-81+i*4,.2,8+i%3,12,0x423e3a,.18,9,0);
await finish('plant-power-station','Corvane generating station','Coal-fired boiler house, turbine hall, twin stacks and open hyperbolic cooling shells.',130,200,81,[],
  [-30,30].map(x=>smoke(x,55,54,.93,5,.65)));
