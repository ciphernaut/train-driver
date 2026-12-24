import {box,beam,rod,prism,sides} from './pack.mjs';
import {bolt,shaft,finish,dark,iron,edge} from './wagon-parts.mjs';
const wood=[0x944a34,0x87412e,0x8f4530,0x984e37,0x904632],trim=0x532f28;
box(0,2.36,0,2.61,2.35,8.55,trim);
for(const s of sides){
  for(let i=0;i<15;i++){
    const y=1.27+i*.16;
    box(s*1.32,y,0,.058,.152,8.58,wood[i%5]);
    box(0,y,s*4.31,2.68,.153,.076,wood[(i+2)%5]);
    box(s*1.395,y,0,.056,.152,2.17,wood[(i+1)%5]);
  }
  for(const t of sides){
    for(const z of [1.17,2.71,4.26]){
      box(s*1.365,2.39,t*z,.049,2.4,.094,trim,1);
      for(let j=0;j<8;j++)bolt(s*1.396,1.27+j*.32,t*z);
    }
    beam([s*1.366,1.26,t*1.2],[s*1.366,3.5,t*4.24],.034,.099,trim,1);
    box(t*1.29,2.39,s*4.36,.102,2.4,.052,trim,1);
    beam([t*1.25,1.27,s*4.366],[0,3.5,s*4.366],.1,.033,trim,1);
    box(s*1.437,2.39,t*1.045,.04,2.36,.092,iron,1);
    for(let i=0;i<7;i++)bolt(s*1.46,1.33+i*.35,t*1.045);
    shaft(s*1.43,1.195,t*.84,.086,.084,edge,16);
    box(s*1.365,3.06,t*3.49,.05,.51,1.03,dark);
    for(let j=0;j<5;j++)box(s*1.403,2.87+j*.095,t*3.49,.06,.051,1.06,trim,1,[0,0,s*.44]);
  }
  for(const y of [1.25,2.36,3.49])box(s*1.438,y,0,.033,.082,2.17,iron,1);
  for(const y of [1.16,3.565])box(s*1.411,y,1.06,.132,.058,4.56,dark,1);
  box(s*1.447,2.18,-1.128,.066,.087,.44,edge,1);
  rod([s*1.47,1.84,-.84],[s*1.47,2.2,-.84],.017,edge);
  for(const y of [1.84,2.2])shaft(s*1.445,y,-.84,.065,.021,edge);
  box(s*1.45,3.59,0,.063,.095,8.91,iron,1);
}
const arch=Array.from({length:21},(_,i)=>[(i-10)*.145,3.58+.4*(1-((i-10)/10)**2)]);
prism(arch,-4.45,4.45,0x838688);
for(let j=-4;j<=4;j++)for(let i=0;i<20;i++)
  beam([...arch[i],j*1.06],[...arch[i+1],j*1.06],.032,.038,0x999b99,1);
await finish('van','Oxide covered van','covered goods van, about 10 m, two axles, planked oxide-brown body with sliding door and diagonal bracing, grey roof',10,3.99599,2.65);
