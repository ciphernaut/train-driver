import {box,face,beam,prism,rod,ball,sides,pi,save} from './pack.mjs';
import {platform,roof,stairs} from './platform.mjs';
const oak=0x935832,pine=0xb78450,dark=0x503827,iron=0x343639,steel=0x687075,
  tar=0x26282b,red=0x873f31,bone=0xd5c59f,slate=0x535e64;
const boards=[0x855233,0x96603e,0x885034,0x79492f,0x905c39,0x895536];
platform(1,80,9,true);
// Timber freight hall on a masonry plinth.
// Cart-side landing along the rear doors.
box(15.393,.153,-6,2.785,1.006,22.02,0x796958);
for(let j=0;j<88;j++)
  box(15.421,.703,-16.875+j*.25,2.84,.106,.242,boards[j%6]);
for(let j=0;j<11;j++)box(16.78,.174,-16+j*2,.113,1.048,.16,dark);
stairs(1,16.84,-15.4,2.47);
box(10,.202,-6,8.18,1.104,22.16,0x73675a);
box(10,2.958,-6,8,4.41,22,dark);
prism([[6,5.153],[10,7.17],[14,5.153]],-17,5,dark);
for(const s of sides){
  const x=10+s*4.025,z=-6+s*11.025;
  for(let j=0;j<100;j++)box(x,2.941,-16.89+j*.22,.056,4.36,.207,boards[(j*17+j*j)%6]);
  for(let j=0;j<36;j++){
    const a=6+(j+.5)*8/36,h=6.36-Math.abs(a-10)*.5;
    box(a,.76+h/2,z,.209,h,.059,boards[(j*5+3)%6]);
  }
  for(const y of [.9,4.024,5.073]){
    box(x,y,-6,.18,.156,22.19,dark);
    box(10,y,z,8.23,.156,.18,dark);
  }
  for(const a of [-17,-14,-10,-6,-2,2,5])box(x,2.952,a,.2,4.39,.185,dark);
  // High lights and gable vents.
  for(const a of [-15.52,-12,-8,-4,0,3.51]){
    box(x+s*.06,4.56,a,.106,.794,2.111,bone);
    box(x+s*.126,4.56,a,.05,.649,1.932,0x38494d,2);
    for(let i=-1;i<=1;i++)box(x+s*.154,4.56,a+i*.483,.054,.68,.042,bone);
  }
  box(10,5.79,z+s*.05,1.63,.992,.105,tar);
  for(let j=0;j<7;j++)box(10,5.38+j*.131,z+s*.162,1.62,.067,.152,oak,0,[.39*s]);
  for(const t of sides){
    box(10+t*.86,5.79,z+s*.11,.106,1.1,.147,bone);
    box(10+t*2.895,2.72,z+s*.092,.165,3.73,.166,dark);
    beam([10+t*2.9,3.94,z+s*.1],[10+t*3.95,2.29,z+s*.1],.138,.15,dark);
  }
  // Sliding door pairs, one bay left partly open.
  for(const a of [-12,-4,2]){
    const gap=a===-4?.59:.042;
    box(x+s*.132,2.339,a,.071,3.159,3.717,0x231e1b);
    box(x+s*.298,4.032,a,.132,.124,5.735,iron,1);
    for(const t of sides){
      const u=a+t*(.929+gap),p=x+s*.231;
      box(p,2.313,u,.136,3.056,1.848,dark);
      for(let j=0;j<9;j++)box(p+s*.083,2.31,u-.819+j*.205,.041,3.007,.194,j%3?red:0x954838);
      for(const k of sides){
        box(p+s*.136,2.31,u+k*.855,.083,3.031,.124,oak);
        box(p+s*.135,2.31+k*1.431,u,.086,.146,1.834,oak);
        box(p+s*.164,3.876,u+k*.559,.063,.387,.104,iron,1);
        rod([p+s*.095,4.063,u+k*.559],[p+s*.242,4.063,u+k*.559],.106,steel,1,12);
      }
      beam([p+s*.126,.94,u-t*.784],[p+s*.126,3.671,u+t*.784],.082,.133,oak);
      box(p+s*.203,2.275,u-t*.655,.071,.326,.054,iron,1);
    }
  }
  for(const a of [-16.5,-12,-7,-2,3,4.95]){
    beam([x,5.02,a],[x+s*2.509,4.559,a],.165,.144,dark);
    beam([x+s*.14,4.142,a],[x+s*1.944,4.655,a],.127,.132,oak);
  }
  beam([x,5.175,-6],[x+s*2.68,4.691,-6],.119,23.5,steel,1);
  box(x+s*2.676,4.599,-6,.143,.231,23.5,dark);
  for(let i=0;i<94;i++){
    const a=-17.69+i*.25;
    beam([x,5.251,a],[x+s*2.68,4.765,a],.047,.047,0x848581,1);
  }
}
roof(10,4.953,-6,2.28,4.56,23.27,slate,dark,12);
// Square tower with cross-braces, pipe riser and service ladder.
const tx=12,tz=21;
for(const s of sides)for(const t of sides){
  const x=tx+s*1.893,z=tz+t*1.893;
  box(x,.02,z,.786,.74,.786,0x877f70);
  box(x,3.269,z,.412,5.852,.412,dark);
  for(const y of [.6,3.17,5.845])box(x,y,z,.467,.175,.467,iron,1);
  for(const y of [.644,3.18]){
    beam([x,y,z+t*.216],[tx-s*1.893,y+2.49,z+t*.216],.175,.105,oak);
    beam([x+s*.216,y,z],[x+s*.216,y+2.49,tz-t*1.893],.106,.175,oak);
  }
}
for(const s of sides){
  for(const y of [3.18,5.981]){
    box(tx+s*1.89,y,tz,.344,.257,4.61,dark);
    box(tx,y,tz+s*1.89,4.61,.257,.344,dark);
  }
  const z=tz+s*.324;
  rod([9.35,-.35,z],[9.35,6.91,z],.045,iron);
  for(const y of [.54,2.91,5.88])rod([9.35,y,z],[10.193,y,z],.053,iron);
}
for(let j=0;j<20;j++)rod([9.35,.105+j*.309,tz-.344],[9.35,.105+j*.309,tz+.344],.034,steel,1,8);
box(tx,6.229,tz,5.341,.237,5.341,oak);
rod([tx,-.35,tz],[tx,6.19,tz],.272,iron,1,16);
const tank=(a,b,r,c,m=1,top=1)=>rod([tx,a,tz],[tx,b,tz],r,c,m,48,top);
tank(6.332,9.936,2.478,dark,0);
for(let i=0;i<64;i++){
  const a=2*pi*i/64;
  box(tx+2.482*Math.sin(a),8.14,tz+2.482*Math.cos(a),.234,3.568,.047,boards[i%6],0,[0,a]);
}
for(const y of [6.49,6.823,7.429,8.227,9.038,9.77]){
  tank(y,y+.109,2.539,iron);
  for(let j=0;j<8;j++){
    const a=j*pi/4;
    box(tx+2.534*Math.sin(a),y+.055,tz+2.534*Math.cos(a),.29,.153,.086,steel,1,[0,a]);
  }
}
tank(9.914,10.079,2.779,iron);
tank(10.062,11.29,2.806,slate,1,.058);
tank(11.23,11.63,.173,iron);
tank(11.615,11.799,.321,steel,1,.04);
for(let j=0;j<16;j++){
  const a=j*pi/8;
  rod([tx+.157*Math.sin(a),11.31,tz+.157*Math.cos(a)],[tx+2.799*Math.sin(a),10.082,tz+2.799*Math.cos(a)],.027,steel,1,6);
}
// Riveted hand derrick. Paired lattice cheeks carry the head sheave.
const cx=4.82,cz=11;
function pivot(y,h,r,c,top=1){rod([cx,y,cz],[cx,y+h,cz],r,c,1,24,top)}
pivot(.76,.232,1.046,iron);
pivot(.992,.612,.737,steel,.56);
pivot(1.604,.169,.536,tar);
pivot(1.773,3.655,.247,iron);
pivot(5.428,.228,.326,red);
for(let i=0;i<12;i++) {
  const a=i*pi/6,x=cx+.883*Math.cos(a),z=cz+.883*Math.sin(a);
  rod([x,.983,z],[x,1.062,z],.064,steel,3,6);
}
const pulley=(x,y,z,r,w,c)=>rod([x-w/2,y,z],[x+w/2,y,z],r,c,1,24);
for(const t of sides){
  const x=cx+t*.275;
  beam([x,1.805,cz],[x,5.89,cz+5.333],.136,.152,0xb07b3b,1);
  beam([x,2.555,cz],[x,5.89,cz+5.333],.112,.126,0xc79244,1);
  for(let i=0;i<8;i++){
    const h=j=>1.805+4.085*j/8+(j%2?.75*(1-j/8):0);
    beam([x,h(i),cz+5.333*i/8],[x,h(i+1),cz+5.333*(i+1)/8],.073,.071,iron,1);
  }
  rod([x,5.5,cz],[x,5.91,cz+5.333],.042,iron);
  beam([x,1.834,cz],[x,2.309,cz-.8],.184,.171,iron,1);
  pulley(x,2.311,cz-.78,.382,.091,iron);
  pulley(x,5.89,cz+5.333,.161,.101,iron);
}
pulley(cx,2.311,cz-.78,.251,.534,tar);
for(let i=-5;i<=5;i++)pulley(cx+i*.043,2.311,cz-.78,.277,.036,steel);
pulley(cx-.444,2.311,cz-.78,.082,.39,steel);
beam([cx-.645,2.311,cz-.78],[cx-.645,2.62,cz-1.05],.071,.064,red,1);
pulley(cx-.79,2.62,cz-1.05,.057,.32,oak);
pulley(cx,5.567,cz,.255,.23,steel);
pulley(cx,5.89,cz+5.333,.253,.29,steel);
const cable=[[2.311,cz-1.056],[5.677,cz-.23],[5.829,cz],[6.154,cz+5.333],[6.02,cz+5.563],[5.89,cz+5.59],[3.09,cz+5.59]];
for(let i=1;i<cable.length;i++)rod([cx,...cable[i-1]],[cx,...cable[i]],.026,tar,1,8);
ball(cx,3.04,cz+5.59,.13,.189,.13,iron);
let p=[cx,2.91,cz+5.59];
for(let i=0;i<=11;i++){
  const a=pi*(.75+i*.152),q=[cx,2.68+.151*Math.sin(a),cz+5.59+.151*Math.cos(a)];
  rod(p,q,.038,steel,1,8);
  p=q;
}
// Coopered casks with a bulging stave profile, recessed heads and iron hoops.
function barrel(x,y,z){
  const R=[.317,.358,.376,.358,.317],N=16;
  for(let j=0;j<N;j++){
    const pt=(k,i)=>[x+R[k]*Math.sin(i*pi/8),y+k*.253,z+R[k]*Math.cos(i*pi/8)];
    for(let k=0;k<4;k++)face([pt(k,j),pt(k,j+1),pt(k+1,j+1),pt(k+1,j)],boards[j%6]);
  }
  for(const [h,r] of [[.024,.336],[.226,.369],[.736,.369],[.936,.336]])
    rod([x,y+h,z],[x,y+h+.053,z],r,iron,1,N);
  rod([x,y+.98,z],[x,y+1.007,z],.319,pine,0,N);
  rod([x+.156,y+1.006,z],[x+.156,y+1.024,z],.047,dark,0,8);
}
function crate(x,y,z,w){
  const B=(u,v,a,l,h,b,c)=>box(x+w*u,y+w*v,z+w*a,w*l,w*h,w*b,c);
  B(0,.5,0,.92,.986,.92,0xba8955);
  for(const s of sides){
    for(const t of sides){
      B(s*.46,.5,t*.46,.08,1,.08,oak);
      B(s*.472,.5+t*.439,0,.054,.106,.878,pine);
      B(0,.5+t*.439,s*.472,.878,.106,.054,pine);
    }
    for(const a of [-.24,0,.24]){
      B(s*.462,.5,a,.005,.781,.014,oak);
      B(a,.5,s*.462,.014,.781,.005,oak);
    }
    const point=(a,b,c)=>[x+w*a,y+w*b,z+w*c];
    beam(point(s*.481,.105,-.401),point(s*.481,.895,.401),.038*w,.117*w,pine);
    beam(point(-.401,.105,s*.481),point(.401,.895,s*.481),.117*w,.038*w,pine);
  }
}
for(const [x,z,n] of [[3.71,-24,3],[6.66,-29,2],[4.134,22,2],[6.52,28,3],[4.561,7.26,2],[4.659,-7.79,1]]){
  for(let j=0;j<n;j++)for(let i=0;i<n-j;i++)crate(x,.76+j*1.072,z+(i+j*.5)*1.116,1.07);
}
for(const [x,z] of [[3.62,-19.45],[6,-21],[3.56,25.27],[6.83,18.81],[3.71,-.58]])
  for(let j=0;j<5;j++)barrel(x+Math.floor(j/3)*.756,.76,z+j%3*.804+Math.floor(j/3)*.36);
await save('stop-goods-depot','Rural goods depot',
 'rural goods depot: 80 m loading dock on the left, timber goods shed with big sliding doors, a loading crane, stacked crates and barrels, a water tower',
 {type:'depot',serves:['freight'],lengthM:80,platformSide:'left'});
