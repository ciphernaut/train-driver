// Raised stop, drawn up from the field. finish() bakes in the rail datum.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Raycaster,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beam,box,face,pi,prism,rod,sides} from './pack.mjs';
import {roof} from './platform.mjs';
import {iron,rust,plate,brick,stone,black,glass,column} from './plant-parts.mjs';
import {depth,rise,wood,oak,soot,lamp,finish} from './works-stop-parts.mjs';

const id='stop-slag-tip';
const input='Raised slag tip on a solid 80 m ridge, 7.812 m from railhead to ground. Four fresh pours on the stepped left face, spreading into fans of clinker. Steeper scrubby back slope, timber tipping edge, ganger’s hut and lamps.';
const {abs,sin,cos,min,max}=Math;
let seed=27114;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const jitter=()=>random()-.5;
const pick=a=>a[Math.floor(random()*a.length)];
const clamp=v=>max(0,min(v,1));
const smooth=v=>clamp(v)**2*(3-2*clamp(v));
const mix=(a,b,t)=>a+(b-a)*t;
const grey=[0x685b51,0x71645a,0x78695a,0x655a51,0x74665a];
const cinder=[0x504643,0x584d47,0x514946,0x61544b,0x594f47];
const exposed=[0x837260,0x887764,0x746558,0x776553];
const moss=[0x626046,0x716d50,0x797354,0x6a6349,0x817853];
const skin=[0x302d2d,0x282629,0x3b3433,0x423835,0x342e2e,0x47403c];
const scale=[0x612f20,0x843b21,0x73321d,0x9b4321,0x542a21];
const fire=[0xffbd49,0xff8d20,0xffdc78,0xff9827];

// The 9.2 m saddle and four 8 m pots with 0.6 m gaps occupy 43.6 m.
// Measure from the rear buffer of a centred train. The banks of each
// rivulet are part of the slope itself, even where the pour divides.
const pours=[
  {drift:-6.62,phase:.4,fan:5.16,heat:.61,split:.5},
  {drift:-1.29,phase:2.4,fan:5.53,heat:.87,split:.34},
  {drift:3.32,phase:4.1,fan:4.69,heat:.52,split:.59},
  {drift:9.64,phase:5.5,fan:6.75,heat:.73,split:.43}
].map((p,i)=>({...p,z:-43.6/2+4+i*8.6}));
function section(t){
  // Keep corresponding vertices on the two sides of a bend. Intermediate
  // ground stretches to fill the increasing gaps between the four fans.
  const row=[{z:-40}];
  const gap=(end,n)=>{
    const start=row.at(-1).z;
    assert(end>start);
    for(let i=1;i<=n;i++)row.push({z:mix(start,end,i/n)});
  };
  gap(-32,8);
  for(const [i,p] of pours.entries()){
    const bend=sin(pi*t)*(.84*sin(9*t+p.phase)+.31*sin(21*t-p.phase));
    const centre=p.z+t*p.drift+bend;
    const width=1.16+(p.fan-1.16)*t**1.76+.31*sin(pi*t)*sin(18*t+p.phase);
    const a=centre-width*(1+.12*sin(15*t+p.phase));
    const b=centre+width*(1+.11*cos(11*t-p.phase));
    gap(a,i?6:9);
    Object.assign(row.at(-1),{p,u:-1});
    for(let k=1;k<=12;k++){
      const u=(k-6)/6;
      row.push({z:u<0?mix(centre,a,-u):mix(centre,b,u),p,u});
    }
  }
  gap(32,15);gap(40,8);
  return row;
}

// Keep the full 5.8 m crown at the joints. The outer slopes curl in
// towards short, steep abutments as they approach the ends of the gap.
const roundEnd=z=>Math.sqrt(max(0,1-clamp((abs(z)-32)/8)**2));
function toe(z){
  const reach=25.51+1.56*sin(z*.34)+.83*cos(z*.79)+.61*sin(z*1.73);
  return mix(4.86,reach,roundEnd(z));
}
const shelf=z=>smooth((z-18)/4)*smooth((33-z)/4);
const backLip=z=>mix(2.9,3.86+.31*sin(z*.69)+.23*cos(1.25*z)+3.58*shelf(z),roundEnd(z));
const backFoot=z=>mix(4.31,12.54+.83*sin(z*.43)+.43*cos(z*1.15),roundEnd(z));
const lip=z=>mix(2.9,2.59+.073*sin(z*1.61),roundEnd(z));

// Cross sections of successive layers of fill. Narrow, steep scarps
// alternate with benches. Runoff leaves a raised levee on each side.
const profile=[[0,1],[.028,.998],[.049,.952],[.078,.89],[.097,.824],[.13,.81],
  [.174,.791],[.2,.72],[.217,.676],[.253,.655],[.293,.643],[.323,.6],
  [.349,.529],[.382,.512],[.42,.51],[.455,.479],[.486,.408],[.53,.377],
  [.57,.368],[.598,.318],[.625,.265],[.662,.251],[.707,.232],[.749,.188],
  [.78,.134],[.824,.107],[.87,.09],[.904,.058],[.946,.032],[.978,.017],[1,0]];
const front=profile.map(([t,k],i)=>section(t).map(({z,p,u})=>{
  const f=roundEnd(z);
  const fan=p?1-abs(u)**2:0;
  const w=smooth((t-.56)/.44);
  const x=lip(z)+t*mix(1.96,23.1,f)+w*(toe(z)-lip(z)-mix(1.96,23.1,f))
    +f*sin(pi*t)*(.29*sin(.57*z+7*t)+.14*cos(.9*z-3*t)+.16*jitter())
    +w*fan*(.82+.61*cos(6*(u??0)+z*.4));
  const rough=.25*sin(.52*z+8*t)+.16*sin(z*1.38-7*t)+.25*jitter();
  const crust=p ? .31*sin(5*u+p.phase+8*t)+.16*cos(11*u-7*t) : 0;
  const levee=p ? .33*Math.exp(-((abs(u)-.79)**2)/.03)-.17*fan : 0;
  const height=rise*k+sin(pi*t)**.73*(rough*(p ? .43 : 1)+crust*.32+levee)
    +.224*fan*sin(pi*t)**.6;
  return {v:[x,i===profile.length-1?0:max(.028,height),z],p,u};
}));
const backProfile=[[0,1],[.064,.976],[.12,.892],[.234,.807],[.317,.692],
  [.398,.57],[.493,.527],[.567,.463],[.635,.361],[.766,.219],[.857,.16],[.938,.065],[1,0]];
const base=section(0);
const back=backProfile.map(([t,k])=>base.map(({z})=>{
  const x=mix(backLip(z),backFoot(z),t)+.158*jitter()*roundEnd(z)*sin(pi*t);
  const y=rise*k+sin(pi*t)*(.296*sin(.74*z+t*6)+.4*jitter());
  return {v:[-x,t===1?0:max(0,y),z]};
}));

// Count oriented edges of the solid as drawn. The cap, underside, cold
// skin and incandescent seams all participate in the same closed shell.
const edges=new Map();
function facet(a,b,c,color,m=0){
  for(const [u,v] of [[a,b],[b,c],[c,a]]){
    const A=u.join(','),B=v.join(','),key=A<B?A+'|'+B:B+'|'+A;
    const sign=A<B?1:-1;
    if(edges.has(key)){
      assert.equal(edges.get(key),-sign,'non-manifold edge '+key);
      edges.set(key,0);
    }else edges.set(key,sign);
  }
  face([a,b,c],color,m);
}
function spill(tri,p,u,t){
  const wave=sin(t*13+p.phase);
  const fork=smooth((t-p.split)/.26);
  const offset=.19*wave+.092*sin(25*t-p.phase);
  const d=min(abs(u-offset+fork*.34),abs(u-offset-fork*.45)+.053);
  const heat=1-t/p.heat;
  const width=.094+.445*max(0,heat)+.07*wave;
  if(heat<=0||d>width+.183){
    facet(...tri,pick(heat>0&&d<width+.3?scale:skin));
    return;
  }
  const intensity=clamp((width+.188-d)*2.46)*heat;
  if(intensity>.54 && random()<intensity*.96){
    facet(...tri,pick(fire),5);
    return;
  }
  // Inset angular plates of scale. Near the lip the liquid is continuous.
  // Lower down it shows in narrow cracks, then cools to red oxide.
  const hot=random()<.16+intensity*1.44;
  const col=hot?pick(fire):pick(scale);
  const inset=.039+.291*intensity;
  const centre=tri[0].map((_,j)=>(tri[0][j]+tri[1][j]+tri[2][j])/3);
  const plate=tri.map(v=>v.map((x,j)=>mix(x,centre[j],inset)));
  for(let i=0;i<3;i++){
    const j=(i+1)%3;
    facet(tri[i],tri[j],plate[j],col,hot?5:0);
    facet(tri[i],plate[j],plate[i],col,hot?5:0);
  }
  facet(...plate,pick(intensity>.29?scale:skin));
}

const crustColor=(z,t)=>sin(.42*z+9*t)+sin(.23*z-13*t)>.96?exposed:
  cos(t*30+.111*z)>.37?cinder:grey;
function slope(rows,frontSide){
  for(let i=1;i<rows.length;i++){
    const t=frontSide?profile[i][0]:backProfile[i][0];
    for(let j=1;j<base.length;j++){
      const corners=[rows[i-1][j-1],rows[i-1][j],rows[i][j],rows[i][j-1]];
      const a=corners[0],b=corners[1],z=a.v[2];
      const flowing=frontSide&&a.p&&a.p===b.p;
      const scrub=sin(.83*z+8*t)+cos(.45*z-t*13)>.973;
      const palette=!frontSide&&scrub?moss:crustColor(z,t);
      // Where an outer bank meanders, a skew cell may be concave.
      const cuts=[[[0,1,2],[0,2,3]],[[0,1,3],[1,2,3]]];
      const points=indices=>indices.map(k=>corners[k].v);
      function upright(indices){
        const [[x,,q],[X,,Q],[u,,v]]=points(indices);
        return ((Q-q)*(u-x)-(X-x)*(v-q))*(frontSide?1:-1)>0;
      }
      if(random()<.5)cuts.reverse();
      const order=cuts.find(cut=>cut.every(upright));
      assert(order,'fold at '+i+','+j);
      for(const indices of order){
        const tri=points(indices);
        if(!frontSide)tri.reverse();
        if(flowing){
          const u=indices.reduce((s,k)=>s+corners[k].u,0)/3;
          spill(tri,a.p,u,t);
        }else facet(...tri,pick(palette));
      }
    }
  }
}
slope(front,true);
slope(back,false);

// Horizontal ballast bed, continuous even at the very ends. The engine
// supplies the ballast wedge, sleepers and rails above this plane.
function strip(a,b,c,down=false){
  for(let j=1;j<a.length;j++){
    const q=[a[j-1],a[j],b[j],b[j-1]];
    if(down)q.reverse();
    facet(q[0],q[1],q[2],c);
    facet(q[0],q[2],q[3],c);
  }
}
const verts=row=>row.map(q=>q.v);
const crown=[verts(back[0]),...[-2.27,2.27].map(x=>base.map(({z})=>[x,rise,z])),verts(front[0])];
for(let i=1;i<crown.length;i++)strip(crown[i-1],crown[i],i===2?0x605b55:0x685c50);
const bottom=[verts(back.at(-1)),base.map(({z})=>[-1,0,z]),
  front.at(-1).map(({v})=>[1,0,v[2]]),verts(front.at(-1))];
for(let i=1;i<bottom.length;i++)strip(bottom[i-1],bottom[i],soot,true);
for(const end of sides){
  const j=end<0?0:base.length-1;
  const rim=[...back.map(r=>r[j].v).reverse(),crown[1][j],crown[2][j],...front.map(r=>r[j].v),
    bottom[2][j],bottom[1][j]];
  const centre=[0,rise*.4,40*end];
  if(end>0)rim.reverse();
  for(let i=0;i<rim.length;i++)facet(rim[i],rim[(i+1)%rim.length],centre,pick(cinder));
}
for(const [key,count] of edges)assert.equal(count,0,'open bank edge '+key);
// Knobbly break-outs of older crust and scree. Sink the broad foot
// of each chunk through a vertex of the actual bank.
function clinker([x,y,z],r,colors){
  const base=[],top=[],n=5;
  const a=pi*random(),w=.53+random()*.49;
  for(let i=0;i<n;i++){
    const angle=a+2*pi*(i+jitter()*.32)/n;
    const dx=r*cos(angle),dz=r*w*sin(angle);
    base.push([x+dx,max(0,y-r*.64),z+dz]);
    top.push([x+.52*dx+.12*r,y+r*(.31+.41*random()),z+.56*dz]);
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    face([base[i],top[i],top[j]],pick(colors));
    face([base[i],top[j],base[j]],pick(colors));
    face([top[i],[x+.12*r,y+.91*r,z],top[j]],pick(colors));
  }
}
for(let i=0;i<215;i++){
  const row=front[4+Math.floor(random()*25)],q=row[3+Math.floor(random()*(row.length-6))];
  if(q.p&&abs(q.u)<.73)continue;
  clinker(q.v,.16+.71*random()**2,random()<.7?cinder:grey);
}
for(let i=0;i<66;i++){
  const row=back[3+Math.floor(random()*8)];
  const q=row[5+Math.floor(random()*(row.length-10))];
  clinker(q.v,.17+.384*random(),i%3?grey:moss);
}
// Broom and coarse grasses re-establishing themselves on the old slope.
for(const row of back.slice(2,-2))for(const {v:[x,y,z]} of row){
  if(abs(z)>36||sin(z*.83+8*(1-y/rise))+cos(.45*z-(1-y/rise)*13)<1.02||random()>.36)continue;
  for(let k=0;k<6;k++){
    const a=k*pi/3+random(),d=.19+random()*.32;
    const p=[x,y-.136,z],q=[x+d*cos(a),y+.25+random()*.47,z+d*sin(a)];
    const v=[x+.49*d*cos(a)-.132*sin(a),y+.17,z+.49*d*sin(a)+.132*cos(a)];
    const c=pick(moss);
    face([p,q,v],c);face([v,q,p],c);
  }
}

// Thin shoulders outside the engine's ballast profile. Set re-used rail
// lengths on scarred baulks, leaving a pouring notch at each pot centre.
for(const s of sides){
  const section=[[1.81,0],[1.81,.13],[2.21,.131],[2.508,.028],[2.508,0]];
  prism(section.map(([x,h])=>[s*x,rise+h]),-39.97,39.97,0x766e62);
}
const gaps=pours.map(p=>[p.z-1.43,p.z+1.43]);
const spans=[-39.62,...gaps.map(g=>g[1])];
for(const [i,start] of spans.entries()){
  const end=gaps[i]?.[0]??39.62,n=Math.ceil((end-start)/4.26);
  for(let j=0;j<n;j++){
    const len=(end-start)/n,z=start+len*(j+.5);
    box(2.283,rise+.265,z,.332,.296,len-.035,j%2?wood:0x513e33);
    for(const [h,w,b,c] of [[.448,.194,.063,rust],[.535,.085,.124,iron],[.618,.143,.069,plate]])
      box(2.281,rise+h,z,w,b,len-.019,c,1);
    for(const t of sides){
      const d=z+t*(len/2-.337);
      box(2.302,rise+.358,d,.426,.681,.213,soot);
      box(2.302,rise+.597,d,.44,.109,.237,iron,1);
      rod([2.034,rise+.324,d],[2.54,rise+.324,d],.042,plate,1,6);
    }
  }
}
// Scorched short returns flank the gaps. The pour itself comes right
// up to a flush cast-iron apron between the baulks.
for(const {z} of pours){
  box(2.317,rise+.109,z,.566,.074,2.845,0x3a302d,1);
  for(const t of sides){
    box(2.396,rise+.191,z+t*1.286,.687,.19,.167,rust,1);
    box(2.317,rise+.165,z+t*.987,.502,.067,.119,black,1);
  }
}

// Boarded ganger's hut on the wider shoulder, door facing the railway.
// The small stove flue and the coal box are on the downhill side.
const x=-5.237,z=25.53,eaves=rise+2.718,green=0x405951,trim=0xdbc598;
box(x,rise+.171,z,3.264,.356,5.03,brick);
box(x,rise+.371,z,3.351,.127,5.114,stone);
box(x,rise+1.555,z,3.079,2.327,4.868,green);
for(const s of sides){
  const d=z+s*2.437;
  prism([[x-1.56,eaves],[x+1.56,eaves],[x,eaves+.875]],d-.066,d+.066,green);
  for(let j=0;j<13;j++){
    const h=rise+.509+j*.174;
    box(x,h,d,3.091,.166,.146,j%3?0x465f54:0x47574a);
    box(x+s*1.544,h,z,.103,.166,4.791,j%3?green:0x374d46);
  }
  for(const t of sides)box(x+t*1.537,rise+1.582,d,.207,2.356,.192,trim);
  box(x,rise+1.787,d,1.318,1.062,.189,glass,2);
  for(const k of [-1,0,1]){
    box(x+k*.633,rise+1.787,d,.075,1.086,.229,trim);
    box(x,rise+1.787+k*.517,d,1.346,.075,.226,trim);
  }
}
roof(x,eaves,z,1.06,1.963,5.704,plate,trim,6);
const wall=x+1.63;
box(wall,rise+1.461,z-1.046,.132,2.061,1.11,wood);
for(const d of [-1.641,-.45])box(wall,rise+1.48,z+d,.229,2.106,.118,trim);
for(const h of [.706,2.187])box(wall+.084,rise+h,z-1.046,.061,.121,1.028,oak);
box(wall,rise+2.531,z-1.046,.218,.111,1.27,trim);
rod([wall,rise+1.464,z-.71],[wall+.19,rise+1.464,z-.71],.051,stone,1,8);
for(let i=0;i<2;i++)box(wall+.297+i*.294,rise+.102*(2-i),z-1.046,.542,.204*(2-i),1.427,0x807367);
box(wall,rise+1.773,z+1.063,.105,1.101,1.688,glass,2);
for(const t of [-1,0,1]){
  box(wall+.061,rise+1.773+t*.537,z+1.063,.105,.082,1.783,trim);
  box(wall+.061,rise+1.773,z+1.063+t*.813,.103,1.151,.082,trim);
}
column(x-.812,z+1.655,eaves,rise+4.509,.134,iron,1,8);
column(x-.812,z+1.655,rise+4.401,rise+4.495,.18,rust,1,8);
column(x-.812,z+1.655,rise+4.56,rise+4.694,.249,iron,.21,8);
box(x-.812,rise+4.523,z+1.655,.078,.174,.241,iron,1);
box(x-.623,rise+.416,z+3.067,1.42,.831,.903,wood);
box(x-.623,rise+.881,z+3.067,1.55,.11,.997,iron,1);
for(const d of [-23.36,18.76])lamp(-3.021,d,rise,3.979);

await finish(id,'High slag tip',input,['slag'],80,[-14,32],{depth});

// Check the special tipping envelope on the final, rail-relative GLB.
// The box of each triangle covers its edges and interior as well.
const raw=readFileSync(new URL('../packs/'+id+'/model.glb',import.meta.url));
const {scene}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
scene.updateMatrixWorld();
let tippingTop=-Infinity,glow=0;
const tri=[new Vector3(),new Vector3(),new Vector3()];
scene.traverse(o=>{
  if(!o.isMesh)return;
  const {index,attributes:{position:p}}=o.geometry;
  if(o.material.name==='Molten')glow+=index.count/3;
  for(let i=0;i<index.count;i+=3){
    for(let k=0;k<3;k++)tri[k].fromBufferAttribute(p,index.getX(i+k)).applyMatrix4(o.matrixWorld);
    const [a,b,c]=tri;
    if(max(a.x,b.x,c.x)>=0&&min(a.x,b.x,c.x)<=4)tippingTop=max(tippingTop,a.y,b.y,c.y);
    assert(b.sub(a).cross(c.sub(a)).lengthSq()>0,'degenerate triangle');
  }
});
assert(tippingTop<=.6 && glow>0);
// Check the visible lip, so a timber or a piece of crust hiding an
// otherwise complete stream cannot satisfy the test.
const lipHits=pours.map(({z})=>{
  let hits=0;
  for(let j=-4;j<=4;j++){
    const ray=new Raycaster(new Vector3(2.9,2,z+.1*j),new Vector3(0,-1,0));
    if(ray.intersectObject(scene)[0]?.object.material.name==='Molten')hits++;
  }
  assert(hits>=5,'cold lip at '+z);
  return hits;
});
console.log({tippingTop,glow,closedEdges:edges.size,lipHits});
