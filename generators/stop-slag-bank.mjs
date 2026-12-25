import {beam,box,face,rod} from './pack.mjs';
import {iron,plate,rust,black,column} from './plant-parts.mjs';
import {yard,office,heap,lamp,rail,finish} from './works-stop-parts.mjs';

yard(1.87,5.82,84,0x50463e);
yard(-3.95,-2.192,84,0x3e3835);
// Scorched coping with gaps at the tipping points, heavy timber stops.
for(let j=0;j<21;j++){
  const z=-40+4*j,h=j%3===1?.481:1.076;
  box(2.61,h/2-.32,z,.766,h,3.975,0x504845);
  box(2.61,h-.268,z,.829,.155,3.963,j%3?0x796d60:0x655e56);
  for(const d of [-1.46,1.46]){
    box(2.34,h/2-.143,z+d,.337,h+.348,.235,iron,1);
    beam([2.389,h-.297,z+d],[3.36,-.202,z+d],.183,.166,rust,1);
  }
}
// Irregular overlapping fans of cooled clinker. The ridges sit just
// behind the tipping edge and break into smaller flows towards the toe.
let seed=2357;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const clinker=[0x403c3b,0x514947,0x514744,0x63514a,0x55453f,0x3f3938,0x715b51];
const pick=()=>clinker[Math.floor(rand()*clinker.length)];
const rows=[];
for(let j=0;j<=48;j++){
  const z=(j-24)*1.48;
  const high=(3.62+.43*Math.cos(z*.527)+rand()*.861)*Math.min(1,(35.52-Math.abs(z))/5);
  const row=[];
  for(const [x,k] of [[3.11,0],[3.94,.239],[6.512,.95],[8.28,1],[10.49,.81],[14.6,.587],[17.51,.451],[21,.268],[26,.07],[28.9,0]]){
    row.push([x+(rand()-.5)*Math.min(1.49,(x-3)*.53),-.35+k*high*(.85+rand()*.228),z+rand()*.724]);
  }
  rows.push(row);
}
for(let j=1;j<rows.length;j++)for(let i=1;i<rows[j].length;i++){
  const a=rows[j-1],b=rows[j];
  face([a[i-1],b[i-1],a[i]],pick());
  face([b[i-1],b[i],a[i]],pick());
}
for(let j=0;j<11;j++)heap(21+rand()*5.69,-32+6.27*j,3.19,4.872,-.35,.915+rand()*1.046,clinker,j*13);
for(let j=0;j<65;j++){
  const i=2+Math.floor(rand()*6),[x,h,z]=rows[1+Math.floor(rand()*46)][i];
  const r=.276+rand()*.792;
  rod([x,Math.max(-.35,h-.04),z],[x,h+r*.744,z],r,pick(),0,5,.482);
}
// Quenching main, standpipes and angled sprays on the cool side.
rod([-3.2,.54,-36],[-3.2,.54,36],.207,plate);
for(let i=-4;i<=4;i++){
  const z=i*8.9;
  box(-3.2,.083,z,.629,.86,.67,iron,1);
  column(-3.2,z,.54,2.251,.119,rust,1,8);
  rod([-3.2,2.221,z],[-2.428,2.51,z],.129,plate,1,8,1.54);
  column(-3.2,z,1,1.171,.19,black);
}
office(9,38.42,6.4,5.93,-.35,3.74,2);
rail(3.542,0,38.32,5.47,3);
for(const z of [-39,39])lamp(-2.63,z);
await finish('stop-slag-bank','Slag tipping bank','Low scorched tipping wall, broken fans of cooled slag falling away to the left, quenching main and watch hut.',['slag'],84,[-11,30]);
