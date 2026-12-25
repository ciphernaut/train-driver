import {node,box,beam,ball,rod,sides,pi} from './pack.mjs';
import {iron,rust,plate,brick,black,ochre,column,chimney,smoke,finish} from './plant-parts.mjs';

const moving=[],plumes=[],vents=[];
box(0,.12,0,22,.24,168,0x554d46);
for(const z of [-56,0,56]){
  // Hearth, bosh, shaft, bell and charging stage.
  box(1,2,z,13,4,14,brick);
  for(const [a,b,r,t,c] of [[4,11,5,5,rust],[11,18,5,7,iron],[18,42,7,3.3,rust],
    [42,47,3.3,3.3,plate],[47,50,3.3,1.7,iron],[50,54,1.7,1.7,rust]])
    column(1,z,a,b,r,c,t/r,16);
  for(let i=0;i<16;i++){
    const p=(r,y,j=i)=>[1+r*Math.cos(j*pi/8),y,z+r*Math.sin(j*pi/8)];
    rod(p(7.6,12),p(7.6,12,i+1),.85,plate);
    rod(p(7.6,12),p(4.8,7),.38,iron);
    beam(p(7,18),p(3.3,42),.22,.23,iron,1);
  }
  for(const s of sides){
    for(const t of sides){
      const x=1+s*5.9;
      box(x,27,z+t*5.9,.66,54,.66,iron,1);
      for(let y=20;y<50;y+=10)
        beam([x,y,z+t*5.9],[x,y+10,z-t*5.9],.35,.35,plate,1);
    }
    column(1+s*3,z,49,57,.85,plate);
    column(1+s*3,z,57,58,1.2,iron);
    beam([5,3,z+s],[10.6,1,z+s*3],1.2,1.2,black);
    rod([5,3.65,z+s],[10.5,1.65,z+s*3],.22,0xff7722,5);
  }
  for(const y of [20,30,40,49,54]) box(1,y,z,14,.55,14,iron,1);
  if(z!==0) vents.push({at:[4,58,z],everyS:39,sizeM:1});
  for(const d of [10,17,24]){
    column(5,z+d,0,29,3,plate);
    ball(5,29,z+d,3,2.6,3,rust);
    for(const y of [3,14,27]) column(5,z+d,y,y+.45,3.14,iron);
    rod([5,24,z+d],[0,24,z+d],.85,iron);
  }
  rod([0,24,z+4],[0,24,z+24],1.25,rust);
  chimney(-6,z+22,52,3);
  plumes.push(smoke(-6,52,z+22));
  column(5,z-16,0,9,1.2,iron,3);
  column(5,z-16,9,23,3.6,rust);
  column(5,z-16,23,27,3.6,plate,.4);
  rod([4,51,z],[5,26,z-16],1.4,plate);
  // Twin skip girders run diagonally along the narrow plot.
  for(const s of sides){
    const x=-5+s*1.7;
    for(const dz of [0,3]) beam([x,1,z-26+dz],[x,59,z+dz],.52,.52,iron,1);
    for(let i=0;i<10;i++){
      const p=j=>[x,1+j*5.8,z-26+j*2.6+3*(j%2)];
      beam(p(i),p(i+1),.32,.32,rust,1);
    }
    beam([x,54,z+5],[x,61,z+1],.6,.6,plate,1);
  }
  box(-5,64.2,z+1,5,.4,6.5,plate,1);
  for(const x of [-7,-3]) box(x,62,z+1,.33,4,.4,iron,1);
  rod([-7,61,z+1],[-3,61,z+1],.36,iron);
}
for(const [i,z] of [-56,0,56].entries()){
  const key='blast_sheave_'+i;
  node(key,[-5,61,z+1],'fixed');
  for(let j=0;j<12;j++){
    const rim=k=>[0,2.55*Math.cos(k*pi/6),2.55*Math.sin(k*pi/6)];
    rod(rim(j),rim(j+1),.26,iron);
    rod([0,0,0],rim(j),.13,ochre);
  }
  moving.push({node:key,kind:'spin',axis:'x',perMin:6+i});
}
await finish('plant-blast-furnaces','Corvane furnace bank','Three skip-fed blast furnaces, nine hot-blast stoves, dust catchers and +X iron runners.',22,170,65,moving,plumes,vents);
