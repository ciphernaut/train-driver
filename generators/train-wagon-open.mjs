import {box,rod,sides,face} from './pack.mjs';
import {bolt,finish,dark,iron,edge} from './wagon-parts.mjs';
const grey=[0x838581,0x90918a,0x797d7a,0x868984,0x777a78];
for(const s of sides){
  for(let i=0;i<7;i++){
    box(s*1.32,1.28+i*.18,0,.092,.172,7.55,grey[i%5]);
    box(0,1.28+i*.18,s*3.8,2.73,.172,.092,grey[(i+1)%5]);
  }
  box(s*1.35,2.46,0,.15,.065,7.74,iron,1);
  box(0,2.46,s*3.8,2.7,.065,.14,iron,1);
  for(const t of sides){
    for(const z of [.87,1.86,2.83,3.76]){
      box(s*1.39,1.8,t*z,.072,1.41,.094,iron,1);
      box(s*1.43,1.24,t*z,.036,.25,.165,dark,1);
      for(let j=0;j<7;j++)bolt(s*1.435,1.28+j*.18,t*z);
    }
    for(const x of [.48,1.29]){
      box(t*x,1.82,s*3.86,.1,1.32,.065,iron,1);
      for(let j=0;j<7;j++)rod([t*x,1.28+j*.18,s*3.88],[t*x,1.28+j*.18,s*3.91],.023,edge,1,6);
    }
    box(s*1.38,1.82,t*.776,.05,1.25,.055,dark,1);
    for(const y of [1.43,2.26]){
      box(s*1.4,y,t*.55,.044,.08,.54,iron,1);
      rod([s*1.438,y-.096,t*.805],[s*1.438,y+.096,t*.805],.04,edge);
    }
  }
  box(s*1.39,1.82,0,.064,1.27,.084,iron,1);
  box(s*1.431,1.85,0,.035,.07,.42,edge,1);
}
// Irregular triangulated surface with two discharge peaks.
let seed=51;
const rand=()=> (seed=seed*16807%2147483647)/2147483647;
const coal=[0x202127,0x303137,0x252830,0x191b20,0x38393d];
let high=0;
function point(i,j){
  const x=(i-12)/12,z=(j-36)/36;
  const y=2.32+(.76-.13*Math.cos(z*8))*(1-x*x)*(1-z*z)+.145*rand();
  high=Math.max(high,y);
  return [1.302*x+(1-Math.abs(x))*(rand()-.5)*.068,y,3.78*z+(1-Math.abs(z))*(rand()-.5)*.066];
}
const grid=Array.from({length:25},(_,i)=>Array.from({length:73},(_,j)=>point(i,j)));
for(let i=0;i<24;i++)for(let j=0;j<72;j++){
  const q=[grid[i][j],grid[i][j+1],grid[i+1][j+1],grid[i+1][j]];
  if(rand()<.5)q.push(q.shift());
  for(const k of [1,2])face([q[0],q[k],q[k+1]],coal[Math.floor(rand()*5)],1);
}
box(0,1.75,0,2.58,1.14,7.51,dark);
await finish('open','Coal open wagon','open plank wagon, about 9 m, two axles, grey, loaded with coal heaped above the sides',9,+high.toFixed(5),2.35);
