import {box,face,sides,beam,prism} from './pack.mjs';

export function platform(s,length,back,freight=false){
  const front=1.78,mid=s*(front+back)/2,w=back-front;
  box(mid,.135,0,w-.13,.97,length-.08,0x635e56);
  box(mid,.683,0,w-.055,.146,length,freight?0x948675:0xaa9e87);
  for(let i=0;i<length;i++){
    const z=i-length/2+.5;
    box(s*2.035,.682,z,.51,.156,.988,[0xd3c5a8,0xcbbfa9,0xded0b8][i%3]);
    for(let j=0;j<4;j++){
      const a=z+(j%2?.24:0);
      const b=Math.min(a+.491,length/2),l=a-.491;
      face([[1,j],[1,j+1],[-1,j+1],[-1,j]].map(([u,v])=>[s*1.84,-.348+v*.24+(v===j?.006:-.006),u*s>0?b:l]),
        [0x79736a,0x8a8275,0x80796d,0x898374,0x746e64][(i*7+j*3)%5]);
    }
    if(i%2===0)box(mid+s*.23,.757,z+.5,w-.53,.004,.019,0x786f61);
    if(freight&&i%4===0){
      box(s*1.833,.125,z,.125,.95,.21,0x45382d);
      box(s*1.82,.51,z,.13,.096,.22,0x383838,1);
    }
  }
  if(!freight)box(s*2.161,.762,0,.089,.005,length,0xf7eacd);
  for(const t of sides)stairs(s,back,t*(length/2-4),2.6);
}
export function stairs(s,back,z,width){
  for(let i=0;i<6;i++){
    const h=(6-i)*1.106/7;
    box(s*(back+.13+i*.32),-.35+h/2,z,.323,h,width,0xa39680);
  }
}
// Pitched roof, ridge along Z. Separate verges, fascias and raised horizontal courses.
export function roof(x,y,z,rise,half,len,color,wood,n){
  for(const s of sides){
    const a=[x,y+rise,z],b=[x+s*half,y,z];
    beam(a,b,.136,len,color);
    box(b[0],y-.069,z,.105,.215,len,wood);
    for(const t of sides)beam([x,y+rise,z+t*len/2],[b[0],y,z+t*len/2],.19,.106,wood);
    for(let j=1;j<n;j++){
      const u=j/n;
      box(x+s*u*half,y+rise*(1-u)+.072,z,.072,.046,len,0x38434d);
    }
  }
  prism([[x-.15,y+rise+.014],[x,y+rise+.155],[x+.15,y+rise+.014]],z-len/2-.06,z+len/2+.06,0x626971);
}
