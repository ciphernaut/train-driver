import {box,beam,rod,sides} from './pack.mjs';
import {iron,plate,black,stone,rust,hall,column,finish} from './plant-parts.mjs';

box(0,.1,0,39,.2,59,0x756e63);
for(const s of sides){
  for(const y of [.45,2.6]){
    box(s*19,y,0,.11,.13,58,iron,1);
    box(0,y,s*29,38,.13,.11,iron,1);
  }
  for(let i=-72;i<=72;i++) box(s*19,1.5,i*.4,.08,2.8,.08,iron,1);
  for(let i=-47;i<=47;i++) box(i*.4,1.5,s*29,.08,2.8,.08,iron,1);
}
hall(0,-21,24,11,6,2);
function porcelain(x,z,y){
  column(x,z,y,y+2,.15,black);
  for(let i=0;i<7;i++) column(x,z,y+i*.27,y+i*.27+.18,.34,stone,.65,8,0);
}
for(const z of [-8,6,20]){
  box(0,.6,z,10,1,8,0x968978);
  box(0,3.5,z,7,5,5,plate,1);
  box(0,6,z,7.6,.4,5.6,iron,1);
  rod([-3,7,z-2],[3,7,z-2],.69,rust);
  for(const s of sides){
    for(let i=-8;i<=8;i++) box(s*4,3.6,z+i*.28,1.3,4,.13,iron,1);
    for(const t of sides){
      box(s*13+t,7,z,.24,14,.26,plate,1);
      for(let y=0;y<14;y+=2)
        beam([s*13+t,y+.15,z],[s*13-t,y+2,z],.14,.14,iron,1);
    }
    box(0,14+s,z,30,.27,.32,plate,1);
  }
  for(let i=-7;i<7;i++) beam([i*2,13,z],[i*2+2,15,z],.18,.18,iron,1);
  for(const k of [-1,0,1]){
    porcelain(k*2.5,z,6.2);
    porcelain(k*7,z,11);
    rod([k*2.5,8.2,z],[k*7,11,z],.068,black);
    if(z<20){
      rod([k*7,11,z],[k*7,10,z+7],.07,black);
      rod([k*7,10,z+7],[k*7,11,z+14],.07,black);
    }
  }
}
await finish('plant-substation','Corvane switchyard','Palisade fence, switch house, three oil transformers and suspended porcelain strings.',40,60,18);
