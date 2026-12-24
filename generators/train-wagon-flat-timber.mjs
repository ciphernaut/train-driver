import {box,rod,sides,face} from './pack.mjs';
import {bolt,finish,dark,iron,edge} from './wagon-parts.mjs';
for(let i=0;i<54;i++)box(0,1.221,(i-26.5)*.254,2.73,.062,.249,[0x866549,0x795c44,0x806249][i%3]);
for(const z of [-5.55,-3.34,-1.12,1.12,3.34,5.55]){
  box(0,1.307,z,2.65,.112,.19,0x604633);
  for(const s of sides){
    box(s*1.274,2.37,z,.108,2.5,.127,iron,1);
    box(s*1.332,2.37,z,.022,2.5,.144,edge,1);
    box(s*1.297,1.249,z,.212,.328,.222,dark,1);
    for(const y of [1.15,1.32])bolt(s*1.406,y,z);
  }
}
// Alternating rows nest at sixty degrees. Vary cut positions at both ends.
const bark=[0x61432d,0x795335,0x543c2b,0x694a31,0x805b3e];
for(let j=0;j<5;j++)for(let i=0;i<5-j%2;i++){
  const x=(i-2+(j%2)*.5)*.48,y=1.603+j*.416;
  const a=-6.58+.075*((3*i+j)%7),b=6.56-.064*((i+j*3)%7);
  rod([x,y,a],[x,y,b],.24,bark[(i*2+j*3)%5],0,12);
  for(const z of [a,b]){
    const d=Math.sign(z)*.006;
    for(const [r,c,k] of [[.217,0xd7ac75,1],[.119,0xb88553,2]]){
      const cut=Array.from({length:12},(_,n)=>{
        const angle=n*Math.PI/6;
        return [x+r*Math.cos(angle),y+r*Math.sin(angle),z+k*d];
      });
      face(z>0?cut:cut.reverse(),c);
    }
  }
}
// Open links stamped from double-sided strips, alternating with edge-on links.
for(const z of [-3.34,3.34]){
  for(let i=0;i<21;i++){
    const x=(i-10)*.12,y=3.535+.052*x*x;
    if(i%2)box(x,y,z,.172,.032,.044,edge,1);
    else {
      const ring=(k,r)=>[x+[.09,.05,-.05,-.09,-.05,.05][k]*r,y+[0,.048,.048,0,-.048,-.048][k]*r,z];
      for(let k=0;k<6;k++){
        const n=(k+1)%6,q=[ring(k,1),ring(n,1),ring(n,.52),ring(k,.52)];
        face(q,iron,1);face(q.reverse(),iron,1);
      }
    }
  }
}
await finish('flat-timber','Bogie timber flat','bogie flat wagon, about 15 m, loaded with a stack of sawn logs held by stanchions and chains',15,3.65788,4.85,true);
