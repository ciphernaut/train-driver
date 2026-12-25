import {beam,box,face,node,prism,rod,save,sides} from './pack.mjs';
import {bolt,dark,edge,headstock,iron,runningGear,shaft,steel,wheelset} from './works-wagon-parts.mjs';

const input='A 9 m steam-era works coal hopper with a long, low timber body, hinged side doors, blank lettering panels and a heap of black coal. British-flavoured, weathered and sooty.';
const lengthM=9,e=lengthM/2-.6,centres=[-2.35,2.35];
const plank=[0x67584b,0x736351,0x625649,0x706253,0x7d6956,0x746556,0x615446],tar=0x302e2d;
const strap=0x34393a,rust=0x784b34,ash=0x898175;
let seed=351;
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
for(const z of centres)runningGear(z,false);
for(const s of sides){
  headstock(e,s,false);
  box(0,1.013,s*(e-.076),2.76,.32,.152,tar);
  box(s*1.184,1.036,0,.22,.27,7.58,tar);
  for(const h of [.917,1.162])box(s*1.195,h,0,.271,.043,7.55,iron,1);
  for(let i=-6;i<=6;i++){
    box(s*1.3,1.04,.58*i,.037,.2,.103,iron,1);
    for(const y of [.98,1.094])bolt(s*1.327,y,.58*i);
  }
  // Brake cross-shaft and long hand lever in a notched guide.
  beam([s*1.36,.946,0],[s*1.36,.591,s*1.937],.053,.065,iron,1);
  box(s*1.36,.592,s*2.02,.068,.069,.246,0xc4b693);
  for(const t of sides)box(s*1.36+t*.05,.716,s*1.872,.026,.507,.075,edge,1);
  for(let j=0;j<7;j++)shaft(s*1.36,.508+j*.064,s*1.872,.135,.012,iron,6);
  shaft(s*1.36,.946,0,.086,.092,edge,10);
  beam([s*.465,.946,0],[s*.465,.56,s*.2],.078,.078,iron,1);
  rod([s*.465,.56,s*.2],[s*.465,.44,s*1.81],.031,edge);
}
shaft(0,.946,0,2.72,.047,iron);
for(const z of [-3.64,-2.36,-1.24,1.24,2.36,3.64])box(0,1.069,z,2.66,.18,.146,iron,1);

// Two lined ramps deliver to the central drop doors. Board ends and the
// heavy corner irons wrap round to the ends, leaving the inside timber bare.
for(const s of sides){
  box(0,1.184,s*2.414,2.666,.08,2.686,tar);
  box(s*1.308,1.181,0,.085,.086,2.146,tar);
  prism([[1.216,s*1.07],[1.216,s*3.62],[2.433,s*3.62]],-1.294,1.294,0x423d37,1,'x');
  for(const x of [-1.24,0,1.24])
    beam([x,1.233,s*1.07],[x,2.45,s*3.62],.078,.036,iron,1);
  box(0,1.232,s*.536,2.586,.067,1.072,strap,1);
  for(const x of [-.891,-.35,.35,.891])box(x,1.167,s*.536,.083,.077,1.072,iron,1);
  shaft(0,1.101,s*.945,2.71,.051,iron);
  for(const t of sides)beam([t*1.035,1.1,s*.945],[t*1.035,1.175,s*.364],.058,.068,edge,1);
  shaft(0,1.274,s*1.04,2.59,.051,dark);
  for(let i=0;i<7;i++){
    const y=1.347+i*.239;
    box(0,y,s*3.68,2.736,.234,.136,plank[(i+3)%7]);
    for(const [z,l] of [[-2.394,2.421],[0,2.337],[2.394,2.421]]){
      box(s*1.337,y,z,.103,.234,l,plank[(i+(z===0?2:0))%7]);
      // Worn grain, old tar and scuffs on the plank faces.
      for(let k=0;k<5;k++){
        const d=z+(rand()-.5)*1.79,h=y+(rand()-.5)*.176;
        const scar=[[s*1.39,h,d-.23*rand()],[s*1.39,h+.009+rand()*.017,d],[s*1.39,h,d+.28*rand()]];
        face(s>0?scar:scar.reverse(),rand()<.58?0x534739:0x887660);
      }
    }
  }
  box(0,2.928,s*3.69,2.896,.073,.162,strap,1);
  box(s*1.349,2.93,0,.18,.081,7.29,strap,1);
  box(s*1.35,1.214,0,.171,.109,7.48,iron,1);
  for(const t of sides){
    const x=t*1.305;
    box(x,2.063,s*3.76,.148,1.743,.058,strap,1);
    box(t*.704,2.063,s*3.778,.127,1.743,.086,iron,1);
    for(let k=0;k<7;k++)rod([x,1.343+k*.239,s*3.78],[x,1.343+k*.239,s*3.817],.029,edge,1,6);
    beam([s*1.419,1.294,t*1.312],[s*1.419,2.878,t*3.57],.057,.102,strap,1);
    for(const d of [1.245,3.587]){
      box(s*1.415,2.018,t*d,.054,1.821,.129,strap,1);
      for(let k=0;k<7;k++)bolt(s*1.449,1.343+k*.239,t*d);
    }
    // Bottom-hinged side door. The two catches engage the top rail.
    const z=t*.837;
    box(s*1.411,2.063,z,.054,1.592,.121,iron,1);
    for(let k=0;k<7;k++)bolt(s*1.451,1.343+k*.239,z);
    rod([s*1.416,1.297,z-.18],[s*1.416,1.297,z+.18],.063,rust,1,12);
    for(const u of sides)box(s*1.409,1.226,z+u*.135,.112,.215,.07,iron,1);
    shaft(s*1.43,2.81,z,.117,.056,edge);
    beam([s*1.467,2.81,z],[s*1.467,2.969,z+t*.198],.038,.061,edge,1);
    box(s*1.441,2.945,z+t*.198,.094,.108,.097,dark,1);
  }
  // Blank chalk panel and four corner screws.
  box(s*1.452,2.187,-s*2.397,.03,.555,1.51,tar);
  for(const t of sides)for(const u of sides)bolt(s*1.471,2.187+t*.231,-s*2.397+u*.706);
  shaft(s*1.373,1.097,s*.957,.194,.102,iron);
  box(s*1.463,1.097,s*.957,.05,.102,.102,steel,3);
}

// A pair of unequal peaks with blocky, blue-black fractures above the fines.
node('load');
const blacks=[0x19191c,0x1f2024,0x222429,0x141519,0x303237,0x26282e,0x101114];
const coal=()=>blacks[Math.floor(rand()*blacks.length)];
function bed(x,z){
  const bank=Math.min((1.29-Math.abs(x))/1.29,(3.62-Math.abs(z))/1.42);
  return 2.732+bank*(.627+.139*Math.sin(1.86*z+.43)+.051*Math.sin(4*x+z));
}
const grid=Array.from({length:49},(_,j)=>Array.from({length:19},(_,i)=>{
  const x=(i-9)*1.29/9,z=(j-24)*3.62/24;
  return [x,bed(x,z)+rand()*.062,z];
}));
for(let i=0;i<18;i++)for(let j=0;j<48;j++){
  const a=grid[j][i],b=grid[j+1][i],c=grid[j+1][i+1],d=grid[j][i+1];
  face([a,b,c],coal());face([a,c,d],coal());
}
let height=0;
for(let j=0;j<730;j++){
  const x=(rand()-.5)*2.253,z=(rand()-.5)*6.88,r=.057+.092*rand(),y=bed(x,z);
  const ring=Array.from({length:5},(_,i)=>{
    const a=i*1.257+rand()*.43;
    return [x+r*Math.sin(a),y+(rand()-.38)*r,z+r*Math.cos(a)];
  });
  const peak=[x+.21*r,y+(.63+rand()*.62)*r,z-.14*r];
  const foot=[x,y-.14,z];
  height=Math.max(height,peak[1]);
  for(let i=0;i<5;i++){
    const a=ring[i],b=ring[(i+1)%5];
    face([a,b,peak],coal());face([b,a,foot],coal());
  }
}
const wheelsets=centres.map((z,i)=>wheelset('wheelset_'+(i+1),z));
await save('train-wagon-coal-hopper','Timber coal hopper',input,{
  role:'wagon',service:'freight',gaugeM:1.435,lengthM,widthM:2.98,heightM:Number(height.toFixed(5)),
  railheadYM:0,bogieCentresZM:centres,restsOnZM:[...centres].reverse(),wheelsets,load:'load',
  animation:'wheels',scaleSource:'authored'
});
