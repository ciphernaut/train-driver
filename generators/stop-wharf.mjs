import {beam,box,rod,sides} from './pack.mjs';
import {black,column,hall,iron,ochre,plate,rust,stone,glass} from './plant-parts.mjs';
import {oak,wood,rail,ladder,lamp,wheel,finish} from './works-stop-parts.mjs';

box(13.414,.17,0,23.15,1.04,108,0x625853);
box(13.414,.72,0,23.267,.08,108,0x8c8072);
for(let i=-26;i<=26;i++){
  const z=i*2;
  box(24.69,.768,z,.731,.134,1.98,stone);
  box(2.137,.779,z,.608,.077,1.954,0xb2a38b);
  if(i%2===0)box(25.175,.253,z,.285,1.206,.419,wood);
  if(i%4!==0)continue;
  box(23.631,.878,z,.834,.133,1.883,iron,1);
  for(const t of sides){
    column(23.632,z+t*.513,.923,1.611,.235,iron,1,10);
    column(23.632,z+t*.513,1.601,1.738,.313,black,1,10);
  }
}
hall(11.75,0,14.4,38,9.8,7,true);
for(const z of [-31,31]){
  const x=15.37,h=9.96,r=z>0?13.28:10.48,rise=z>0?9.44:13.77;
  // A braced portal carries a circular race and rotating machinery deck.
  for(const t of sides)for(const s of sides){
    const a=x+t*3.83,d=z+s*3.53;
    box(a,1.21,d,1.22,.93,1.639,iron,1);
    beam([a,1.58,d],[x+t*2.37,6.958,z+s*2.133],.694,.663,plate,1);
    beam([a,2.22,d],[x+t*2.37,6.216,z-s*2.133],.244,.246,iron,1);
    box(a,1.491,d,1.268,.134,1.725,rust,1);
  }
  box(x,6.998,z,6.468,.655,6.357,iron,1);
  column(x,z,7.306,7.916,3.081,rust,1,24);
  column(x,z,7.824,8.153,3.314,iron,1,24);
  box(x-1.572,8.354,z,9.856,.438,5.915,plate,1);
  box(x-3.611,9.987,z,4.711,3.118,4.26,rust,1);
  box(x-3.611,11.618,z,5.079,.24,4.61,iron,1);
  for(const s of sides){
    box(x-3.613,10.325,z+s*2.152,3.839,1.32,.143,glass,2);
    for(let j=-2;j<=2;j++)box(x-3.613+j*.77,10.325,z+s*2.231,.09,1.46,.118,iron,1);
    rail(x-6.288,8.568,z+s*1.34,2.57,2);
    // Lattice jib tapers between the heel pins and the sheave box.
    const p=(i,t)=>[x+1.539+(r-1.539)*i/10,h+rise*i/10+t*(.932-i*.049),z+s*(1.131-i*.069)];
    for(const t of sides)beam(p(0,t),p(10,t),.227,.209,ochre,1);
    for(let i=0;i<10;i++){
      beam(p(i,i%2?1:-1),p(i+1,i%2?-1:1),.134,.112,ochre,1);
      if(s>0)beam(p(i,1),p(i,1).map((v,k)=>k===2?2*z-v:v),.13,.128,iron,1);
    }
    box(x+1.53,9.393,z+s*1.13,.834,1.921,.434,iron,1);
    beam([x-1.092,8.49,z+s*2.08],[x-.771,17.274,z+s*.896],.314,.342,iron,1);
    beam([x-5.71,11.33,z+s*1.76],[x-.771,17.274,z+s*.896],.206,.216,iron,1);
    rod([x-.771,17.224,z+s*.896],p(8,1),.06,black,1,6);
    rod([x-3.22,11.63,z+s*.927],p(10,0),.048,black,1,6);
  }
  rod([x-.771,17.274,z-1.17],[x-.771,17.274,z+1.17],.342,plate);
  rod([x+r,h+rise,z-.66],[x+r,h+rise,z+.66],.48,iron,1,12);
  const hook=z>0?5.819:9.331;
  for(const t of sides)column(x+r,z+t*.3,hook,h+rise,.046,black,1,6);
  wheel(x+r,hook,z,.516,.254,ochre,12);
  const bend=[[0,.07],[0,-.75],[.42,-1.079],[.836,-.738],[.764,-.433]];
  for(let i=1;i<bend.length;i++){
    const u=([d,y])=>[x+r,hook+y,z+d];
    rod(u(bend[i-1]),u(bend[i]),.083,iron,1,7);
  }
  ladder(x-3.98,z-3.01,.76,8.85);
}
// Timber cases, battens and crossed shores outside the transit shed.
for(let i=0;i<10;i++){
  const x=i%2?6.418:9.057,z=(i<5?-1:1)*(39.53+2.581*(i%5));
  box(x,1.594,z,2.125,1.672,2.064,oak);
  for(const t of sides){
    for(const d of [-.864,.864])box(x+t*1.081,1.6,z+d,.103,1.724,.164,wood);
    beam([x+t*1.096,.853,z-.866],[x+t*1.096,2.351,z+.866],.091,.146,wood);
  }
}
for(const z of [-50,-23,23,50])lamp(3.324,z,.76,6.22);
await finish('stop-wharf','Works wharf','Paved railway quay, two cable-stayed luffing cranes, bollards, timber fenders, packing cases and a brick transit shed.',['steel'],108,[-2.3,30],{side:'left',adjacent:-4.59});
