import {axleTruck,beam,box,face,node,pi,prism,rod,save,sides} from './pack.mjs';
import {bogie,bolt,dark,edge,headstock,iron,shaft,steel,wheelset} from './works-wagon-parts.mjs';

const input='Short tall steel bogie hopper for iron ore, 9.5 m over buffers. Sloping ribbed hopper, geared bottom doors, a brake wheel on one end platform and a heaped rust-red ore load. Sooty British-flavoured steam-era works stock.';
const lengthM=9.5,e=lengthM/2-.6;
const oxide=0x723e31,red=0x945543,scab=0x5c392f,grime=0x362d2a,rub=0xad7760;
const {sin,cos}=Math;
let seed=830;
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);

// Open frame. The centre is clear beneath three pairs of clamshells.
for(const z of [-2.83,-.9,.9,2.83])box(0,1.246,z,2.36,.212,.115,iron,1);
for(const s of sides){
  headstock(e,s,true);
  box(0,1.133,s*(e-.021),2.82,.36,.048,iron,1);
  box(0,1.239,s*3.51,2.77,.206,1.28,dark,1);
  for(let i=0;i<6;i++)box(0,1.371,s*(2.98+i*.208),2.75,.058,.197,i%2?0x755841:0x674f3f);
  box(s*1.176,1.265,0,.13,.253,8.23,oxide,1);
  for(const h of [1.147,1.385])box(s*1.19,h,0,.32,.05,8.23,scab,1);
  for(const t of sides){
    const x=t*1.152;
    beam([x,1.41,s*3.05],[x,2.71,s*3.24],.146,.14,oxide,1);
    beam([x,1.41,s*3.05],[x,2.68,s*2.13],.105,.102,scab,1);
    prism([[1.42,s*3.04],[1.42,s*3.41],[1.98,s*3.12]],x-.103,x+.103,red,1,'x');
  }
}

// Folded plate, with the inside running all the way back to the door seats.
// Corners run anticlockwise as seen from below.
const sections=[
  [.55,2.72,1.43,oxide],[1.34,3.27,2.68,red],[1.34,3.27,3.76,rub],
  [1.29,3.22,3.76,scab],[1.29,3.22,2.7,grime],[.52,2.69,1.47,scab],[.55,2.72,1.43]
];
const ring=([w,l,y])=>[[-w,y,-l],[w,y,-l],[w,y,l],[-w,y,l]];
for(let j=1;j<sections.length;j++){
  const a=ring(sections[j-1]),b=ring(sections[j]);
  for(let i=0;i<4;i++){
    const k=(i+1)%4;
    face([a[i],b[i],b[k],a[k]],sections[j-1][3],1);
  }
}
for(const s of sides){
  for(const h of [2.68,3.74]){
    box(s*1.36,h,0,.18,.097,6.72,scab,1);
    box(0,h,s*3.31,2.69,.097,.14,oxide,1);
  }
  // Paired angle ribs carry past the knuckle. Ore wash under the top flange.
  for(let j=-4;j<=4;j++){
    const z=j*.8;
    beam([s*.58,1.44,z*.83],[s*1.376,2.69,z],.083,.09,scab,1);
    box(s*1.376,3.19,z,.09,1.07,.084,oxide,1);
    box(s*1.43,3.19,z,.036,1.07,.148,scab,1);
    for(const y of [2.82,3.08,3.37,3.61])bolt(s*1.454,y,z);
    if(j===4)continue;
    for(let k=0;k<7;k++){
      const a=z+.09+.084*k,w=.018+rand()*.06;
      const stain=[[s*1.343,3.7,a],[s*1.343,2.84+rand()*.72,a+w*.3],[s*1.343,3.7,a+w]];
      face(s<0?stain:stain.reverse(),rand()<.5?oxide:0x824435);
    }
  }
  for(const x of [-1.1,-.54,0,.54,1.1]){
    box(x,3.21,s*3.312,.093,1.052,.087,oxide,1);
    beam([x*.44,1.45,s*2.76],[x,2.68,s*3.31],.081,.074,scab,1);
  }

  // Each leaf is stiffened underneath. Its two cranks link to the common shaft.
  rod([s*.77,1.55,-2.89],[s*.77,1.55,2.89],.052,iron);
  for(const z of [-1.8,0,1.8]){
    box(s*.28,1.448,z,.56,.081,1.8,grime,1);
    rod([s*.547,1.432,z-.899],[s*.547,1.432,z+.899],.062,edge);
    for(const t of sides){
      const d=z+t*.668;
      box(s*.293,1.387,d,.56,.072,.093,iron,1);
      beam([s*.48,1.39,d],[s*.721,1.32,d],.067,.078,iron,1);
      beam([s*.721,1.32,d],[s*.77,1.55,d],.078,.064,edge,1);
      box(s*.77,1.55,d,.162,.15,.106,scab,1);
      // Outside bell crank and pull rod on the solebar.
      shaft(s*1.025,1.32,d,.615,.036,edge);
      beam([s*1.341,1.32,d],[s*1.341,1.53,d+.101],.051,.06,iron,1);
      bolt(s*1.373,1.32,d);
    }
  }
  rod([s*1.341,1.53,-2.59],[s*1.341,1.53,2.96],.029,steel);
  box(s*1.336,1.538,2.89,.135,.241,.237,iron,1);
  shaft(s*1.411,1.54,2.89,.104,.09,edge,8);
  // Ladder on the back end, bent grabs above the rim.
  const x=.75+s*.25;
  rod([x,1.39,-3.57],[x,4.02,-3.57],.031,iron);
  for(const h of [2.81,3.69,4.02])rod([x,h,-3.58],[x,h,-3.27],.029,iron);
  rod([x,4.02,-3.27],[x,3.75,-3.27],.029,iron);
}
for(let j=0;j<8;j++)shaft(.75,1.63+.3*j,-3.58,.56,.024,edge,8);

// End platform with knee rail, screw brake and a cream-painted handwheel.
for(const x of [-1.29,-.41,.41,1.29]){
  rod([x,1.39,4.06],[x,2.39,4.06],.031,iron);
}
for(const y of [1.89,2.39])shaft(0,y,4.06,2.63,.029,edge);
box(0,1.946,3.5,.162,1.12,.148,iron,1);
box(0,2.39,3.51,.305,.304,.225,scab,1);
rod([0,2.39,3.41],[0,2.39,3.77],.067,edge);
const rim=a=>[.308*cos(a),2.39+.308*sin(a),3.733];
for(let j=0;j<30;j++){
  rod(rim(j*pi/15),rim((j+1)*pi/15),.028,0xd6b78a,0,8);
  if(j%6===0)rod([0,2.39,3.733],rim(j*pi/15),.017,edge,1,8);
}

// A continuous broken ridge. Split each irregular cell at a high point so
// even the silhouette has the sharp fractures of freshly crushed stone.
node('load');
const colors=[0x8a3921,0x9c4328,0xb35631,0xb45c38,0x783629,0x984029,0x69332a,0xc46c3d];
const chip=()=>colors[Math.floor(rand()*colors.length)];
const rows=Array.from({length:41},(_,j)=>Array.from({length:17},(_,i)=>{
  const x=(i-8+(i&&i<16?(rand()-.5)*.62:0))*1.294/8;
  const z=(j-20+(j&&j<40?(rand()-.5)*.62:0))*3.224/20;
  const ridge=Math.max(0,1-Math.max(Math.abs(x-.093*sin(2*z))/1.294,Math.abs(z)/3.22));
  return [x,3.54+.64*ridge+.114*rand()+.043*sin(z*3),z];
}));
let height=0;
for(let j=0;j<40;j++)for(let i=0;i<16;i++){
  const ring=[rows[j][i],rows[j+1][i],rows[j+1][i+1],rows[j][i+1]];
  const p=ring[0].map((_,k)=>ring.reduce((v,a)=>v+a[k]/4,0));
  p[1]+=.024+rand()*.108;
  height=Math.max(height,p[1],...ring.map(a=>a[1]));
  for(let k=0;k<4;k++)face([ring[k],ring[(k+1)%4],p],chip());
}

const restsOnZM=[2,-2],wheelsets=[];
const trucks=restsOnZM.map((z,i)=>{
  const end=i?'rear':'front',frame='bogie_'+end;
  const axles=bogie(frame,z).reverse().map((zM,j)=>
    wheelset('wheelset_'+(2*i+j+1),Number(zM.toFixed(3)),true));
  wheelsets.push(...axles);
  return axleTruck(end+' bogie',frame,...axles);
});
await save('train-wagon-ore-hopper','Iron ore hopper',input,{
  role:'wagon',service:'freight',gaugeM:1.435,lengthM,widthM:2.98,heightM:Number(height.toFixed(5)),railheadYM:0,
  bogieCentresZM:[...restsOnZM].reverse(),restsOnZM,trucks,wheelsets,load:'load',
  animation:'wheels',scaleSource:'authored'
});
