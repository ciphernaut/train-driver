import {axleTruck,beam,box,face,node,pi,prism,rod,save,sides} from './pack.mjs';
import {bogie,bolt,dark,edge,headstock,iron,shaft,steel,wheelset} from './works-wagon-parts.mjs';

const input='15 m steam-era torpedo ladle car for molten iron. Riveted cigar vessel slung on trunnions, slag-crusted round mouth and pouring lip, geared drive with case at one end, folded heat shields over the bogies. Molten iron in the mouth and a wisp of fumes. Weathered and sooty.';
const lengthM=15,e=lengthM/2-.6,Y=2.64,R=1.365;
const soot=0x252225,slag=0x43332f,scale=0x573930,oxide=0x754634,rust=0x965538;
const {sin,cos}=Math;
let seed=7917;
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const pick=colors=>colors[Math.floor(rand()*colors.length)];
const shell=(r,a,z)=>[r*sin(a),Y+r*cos(a),z];
const axis=(a,b,r,c,k=16)=>rod([0,Y,a],[0,Y,b],r,c,1,k);
const step=pi/32,half=1.08;
const colors=[0x704534,0x754938,0x704131,0x664135,0x694236,0x6d4031];

// Rolled shell. Leave a rectangular hole in the crown of the middle
// course, then dress its four edges down to a true circular throat.
for(let i=8;i<56;i++){
  const a=i*step,b=a+step;
  face([shell(R,a,-half),shell(R,a,half),shell(R,b,half),shell(R,b,-half)],pick(colors),1);
}
for(const s of sides){
  const profile=[[half,R],[2.115,R],[2.36,1.332],[3.29,1.014],[3.955,.681],[4.19,.433],[4.23,.263]];
  for(let i=0;i<64;i++){
    const a=i*step,b=a+step,patina=pick(colors);
    for(let j=1;j<profile.length;j++){
      const [z,r]=profile[j-1],[d,q]=profile[j];
      const patch=[shell(r,a,s*z),shell(q,a,s*d),shell(q,b,s*d),shell(r,b,s*z)];
      face(s>0?patch:patch.reverse(),j===6?slag:patina,1);
    }
  }
  // Lapped joints on the taper and the parallel barrel, staggered rivets.
  for(const [z,r,slope] of [[1.16,R,0],[2.08,R,0],[3.29,1.014,.42],[3.93,.694,.54]]){
    const point=(a,d,h)=>shell(r+h-d*slope,a,s*(z+d));
    for(let i=0;i<64;i+=2){
      const a=i*step,b=a+2*step;
      const seam=[[-.09,-.02],[-.09,.033],[.09,.033],[.09,-.02]];
      for(let j=1;j<seam.length;j++){
        const p=seam[j-1],q=seam[j];
        const panel=[point(a,...p),point(a,...q),point(b,...q),point(b,...p)];
        face(s>0?panel:panel.reverse(),j===2?scale:slag,1);
      }
      const t=i%4?.041:-.041;
      const color=pick([rust,oxide,edge]);
      const rim=[point(a-.029,t,.03),point(a,t+.032,.03),point(a+.029,t,.03),point(a,t-.032,.03)];
      for(let k=0;k<4;k++){
        const tri=[rim[k],rim[(k+1)%4],point(a,t,.067)];
        face(s>0?tri:tri.reverse(),color,1);
      }
    }
  }
  box(s*1.367,Y,0,.043,.146,4.176,scale,1);
  for(let j=-12;j<=12;j++)bolt(s*1.397,Y,j*.165);
  // Bearings take the full weight. No wagon deck beneath the central belly.
  headstock(e,s,true);
  box(0,1.114,s*(e-.025),2.804,.367,.05,iron,1);
  box(0,1.234,s*5.365,2.685,.206,3.038,dark,1);
  for(const t of sides){
    const x=t*1.217;
    box(x,1.375,s*5.365,.195,.267,3.042,scale,1);
    box(x,1.511,s*5.365,.329,.061,3.074,iron,1);
    for(let j=0;j<12;j++)bolt(t*1.325,1.415,s*(3.993+j*.246));
    // Folded heat guards over each truck, with standing seams.
    const folds=[[1.43,3.739],[1.645,3.946],[1.645,4.324],[1.423,4.51],
      [1.423,5.47],[1.89,5.76],[1.89,6.215],[1.49,6.666],[1.49,6.826]];
    for(let j=1;j<folds.length;j++){
      const [h,d]=folds[j-1],[k,f]=folds[j];
      const panel=[[h,s*d],[k,s*f],[k-.054,s*f],[h-.054,s*d]];
      if(t>0)prism(panel,-1.441,1.441,j%3?0x514844:iron,1,'x');
      for(const u of [.463,1.416])beam([t*u,h,s*d],[t*u,k,s*f],.046,.049,edge,1);
    }
    for(const d of [5.812,6.175])box(t*1.22,1.688,s*d,.094,.366,.094,iron,1);
    // Splayed stand with a longitudinal knee and a split bearing cap.
    const z=s*4.715;
    const web=[[t*1.365,1.529],[t*.862,1.529],[t*.051,2.625],[t*.361,2.625]];
    prism(web,z-.173,z+.173,oxide,1);
    for(const u of sides){
      beam([t*1.122,1.545,z+u*.175],[t*.211,2.579,z+u*.175],.234,.05,scale,1);
      for(let j=0;j<6;j++){
        const a=[t*(1.061-j*.155),1.61+j*.176,z+u*.19];
        rod(a,[a[0],a[1],z+u*.231],.034,rust,1,7);
      }
    }
    beam([t*1.219,1.536,s*5.52],[t*.775,2.058,z],.117,.131,iron,1);
    box(t*.352,Y,z,.216,.113,.416,iron,1);
    rod([t*.369,2.474,z],[t*.369,2.804,z],.047,edge,1,6);
  }
  const journal=(a,b,r,c)=>axis(s*a,s*b,r,c);
  journal(4.139,4.346,.425,soot);
  journal(4.309,s>0?5.32:5.031,.232,edge);
  journal(4.519,4.928,.362,scale);
  journal(4.91,4.969,.311,iron);
  journal(4.973,5.015,.274,soot);
  if(s<0)journal(5.018,5.087,.157,iron);
}

// The outline of the opening is sampled once for the shell, slag and iron.
// Extend one sector towards +X to form a thick beak with a shallow pour notch.
const hole=[];
for(let i=0;i<64;i++){
  const j=(i%16)/8-1;
  const [u,v]=[[1,j],[-j,1],[-1,-j],[j,-1]][Math.floor(i/16)];
  const a=Math.atan2(v,u),spout=Math.max(0,cos(a*2.9))*(Math.abs(a)<.55?1:0);
  const p=(r,y,f=0)=>[(r+spout*f)*cos(a),y,r*sin(a)];
  const h=4.272+rand()*.063-spout*.066;
  const row=[shell(R,u*pi/4,v*half),p(.88,3.968,.244),p(.83,4.151,.35),
    p(.913,4.187,.351),p(.92,h,.354),p(.70,h+.016*rand(),.344),
    p(.641,4.245-spout*.076,.31),p(.619,4.114),p(.619,3.462)];
  hole.push({p,row});
}
let height=0;
for(let i=0;i<64;i++){
  const a=hole[i].row,b=hole[(i+1)%64].row;
  const crust=pick([0x514136,0x362d2a,0x2e2927,0x815037,0x49433c]);
  const colors=[scale,oxide,slag,crust,crust,0x553525,0x352826,0x201d20];
  for(let j=0;j<colors.length;j++){
    height=Math.max(height,a[j][1]);
    const pts=[a[j],a[j+1],b[j+1],b[j]];
    // Split warped quads where the pouring lip turns up from the barrel.
    face([pts[0],pts[1],pts[2]],colors[j],1);
    face([pts[0],pts[2],pts[3]],colors[j],1);
  }
}
// Deep shadow and firebrick stay on the car even when the iron is hidden.
rod([0,3.424,0],[0,3.477,0],.632,0x120f11,0,64);
// Runs of frozen slag descending from the spout in narrowing ribbons.
for(let j=0;j<11;j++){
  const z=(j-5)*.105,a=.517+rand()*.39,b=1.054+rand()*.89;
  const w=.016+rand()*.032;
  for(let k=0;k<9;k++){
    const t=a+(b-a)*k/9,u=a+(b-a)*(k+1)/9;
    const run=(theta,sign)=>shell(R+.008,theta,z+.03*sin(7*theta+j)+sign*w*(b-theta+.12));
    face([run(t,-1),run(t,1),run(u,1),run(u,-1)],j%3?slag:soot);
  }
}

// Trunnion gear on the front end, open between the spokes. A smaller
// pinion and reduction case put the square drive beside the shield.
const gearZ=5.172;
function gear(x,y,r,n){
  const p=(a,d)=>[x+d*cos(a),y+d*sin(a)],step=2*pi/n;
  for(let j=0;j<n;j++){
    const a=j*step,l=a-step/2,h=a+step/2;
    prism([p(l,r-.116),p(l,r),p(h,r),p(h,r-.116)],gearZ-.071,gearZ+.071,scale,1);
    prism([p(a-step*.323,r-.008),p(a-step*.18,r+.068),p(a+step*.18,r+.068),p(a+step*.323,r-.008)],
      gearZ-.062,gearZ+.062,edge,1);
    if(j%5===0)beam([x,y,gearZ],[...p(a,r-.065),gearZ],.088,.118,oxide,1);
  }
  rod([x,y,gearZ-.103],[x,y,gearZ+.119],r*.32,iron,1,28);
}
gear(0,Y,.792,40);
gear(.977,2.115,.246,15);
axis(5.302,5.358,.144,edge,12);
box(.974,1.797,5.362,.569,.742,.181,oxide,1);
box(.974,1.827,5.451,.487,.557,.041,scale,1);
for(const x of [.786,1.162])for(const y of [1.621,2.001])
  rod([x,y,5.458],[x,y,5.496],.031,edge,1,6);
rod([.977,2.115,5.022],[.977,2.115,5.477],.103,dark,1,16);
shaft(1.264,1.876,5.37,.264,.089,edge);
box(1.405,1.876,5.37,.151,.109,.109,steel,3);

node('load');
// The bright pool stops inside the lining. Dark rafts of floating scale
// leave a broken incandescent rim and a clear centre below the wisp.
for(let i=0;i<64;i++){
  const a=hole[i].p,b=hole[(i+1)%64].p;
  face([[0,4.121,0],b(.622,4.121,.044),a(.622,4.121,.044)],pick([0xff9029,0xee5d14,0xe97316]),5);
  if(i%3===0)continue;
  face([a(.605,4.126),a(.34+rand()*.18,4.131),b(.28+rand()*.28,4.13),b(.603,4.127)],0x8b3414);
}

const restsOnZM=[4.68,-4.68],wheelsets=[];
const trucks=restsOnZM.map((z,i)=>{
  const end=i?'rear':'front',frame='bogie_'+end;
  const axles=bogie(frame,z).reverse().map((zM,j)=>
    wheelset('wheelset_'+(2*i+j+1),Number(zM.toFixed(3)),true));
  wheelsets.push(...axles);
  return axleTruck(end+' bogie',frame,...axles);
});
await save('train-wagon-torpedo','Torpedo ladle car',input,{
  role:'wagon',service:'freight',gaugeM:1.435,lengthM,widthM:2.98,heightM:Number(height.toFixed(5)),railheadYM:0,
  bogieCentresZM:[...restsOnZM].reverse(),restsOnZM,trucks,wheelsets,load:'load',
  exhausts:[{type:'wisp',positionM:[0,4.26,0]}],
  animation:'wheels',scaleSource:'authored'
});
