import {box, beam, rod, face, prism, ball, sides, pi} from './pack.mjs';
import {shaft, bolt, finish, dark, iron, edge, steel} from './wagon-parts.mjs';

const input = 'An original molten slag pot wagon, about 8 m over buffers, two axles: a heavy plate frame carrying a thick conical cast-iron pot on trunnions between two A-frame stands, with a toothed tipping quadrant and a worm-gear housing on one side and heat shields over the axles. The pot is full of molten slag: a dark crust split by glowing orange cracks, and a glowing spill down the lip. Rusty, soot-streaked iron. No lettering, numbers or logos.';
const rust=0x91492d, oxide=0x693923, scale=0x44332d, soot=0x292425;
const pool=0xb8380f, spill=0xd85a18, crack=0xe88a2a;
const pivot=2.8, surface=3.91, height=3.975;
let seed=1713;
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
const pick=colors=>colors[Math.floor(random()*colors.length)];

// Revolve the casting from the foot, over the reinforcing bands and back
// down the inside of the mouth. Dark vertical runs start under the rim.
const step=2*pi/80;
const polar=(r,y,i)=>[r*Math.cos(step*i),y,r*Math.sin(step*i)];
const profile=[
  [.58,1.46,soot],[.72,1.54,scale],[.79,1.71,oxide],[.81,1.75,scale],
  [.83,1.85],[.965,2.48],[1.025,2.51,oxide],[1.045,2.56,scale],
  [1.10,3.01,oxide],[1.085,3.05],[1.25,3.75],[1.37,3.78,scale],
  [1.39,3.81,soot],[1.39,3.91,scale],[1.36,3.94,soot],[1.18,3.94,scale],
  [1.16,3.91,soot],[1.15,3.86]
];
rod([0,1.46,0],[0,1.48,0],.58,soot,1,80);
for(let i=0;i<80;i++){
  const patina=pick([0x74402d,0x774634,0x834933,0x71402e,0x6e4030,0x604035]);
  for(let j=1;j<profile.length;j++){
    const [r,y,c]=profile[j-1], [R,Y]=profile[j];
    face([polar(r,y,i),polar(R,Y,i),polar(R,Y,i+1),polar(r,y,i+1)],c??patina,1);
    if((j===5||j===10)&&random()<.62){
      const f=.18+.81*random(), w=.2+.77*random();
      face([polar(R+.004-(R-r)*f,Y-(Y-y)*f,i+w*.52),
        polar(R+.004,Y,i),polar(R+.004,Y,i+w)],pick([soot,scale,oxide,rust]),1);
    }
  }
}

// Clip a disc into irregular crust plates by bisecting each pair of seeds.
// Leave open pools between the plates and at the centre under the plume.
const disc=Array.from({length:80},(_,i)=>{
  const [x,,z]=polar(1.16,surface,i);
  return [x,z];
});
const seeds=[];
while(seeds.length<58){
  const x=random()*2.3-1.15,z=random()*2.3-1.15;
  if(Math.hypot(x,z)<1.12 && seeds.every(([a,b])=>Math.hypot(x-a,z-b)>.145))seeds.push([x,z]);
}
const centreDistance=Math.min(...seeds.map(([x,z])=>Math.hypot(x,z)));
const plates=seeds.map(([x,z])=>{
  const inset=.12+.29*random(), lift=.009+.017*random();
  const molten=pick([pool,pool,pool,0xbf4012]);
  const open=Math.hypot(x,z)===centreDistance||random()<.36;
  const crust=open?null:pick([0x1d1a1b,0x29262b,0x393338,0x282326,0x343032]);
  return {x,z,inset,lift,molten,crust};
});
for(const {x,z,inset,lift,molten,crust} of plates){
  let cell=disc;
  for(const [u,v] of seeds){
    if(u===x&&v===z)continue;
    const distance=([a,b])=>(a-(x+u)/2)*(u-x)+(b-(z+v)/2)*(v-z);
    const clipped=[];
    cell.forEach((p,i)=>{
      const q=cell[(i+1)%cell.length], d=distance(p), e=distance(q);
      if(d<=0)clipped.push(p);
      if((d<=0)!==(e<=0))clipped.push(p.map((a,k)=>a+(q[k]-a)*d/(d-e)));
    });
    cell=clipped;
  }
  const ring=(f,h)=>cell.map(([a,b])=>[a+(x-a)*f,surface+h,b+(z-b)*f]);
  const rim=ring(0,0);
  if(!crust){
    face(rim.reverse(),molten,5);
    continue;
  }
  const foot=ring(inset,0), top=ring(inset+.055,lift);
  for(let i=0;i<cell.length;i++){
    const j=(i+1)%cell.length;
    // Only light narrow gaps between two crusts. Their shared edge
    // bisects the seeds, so each inset contributes half its scaled span.
    const mx=(cell[i][0]+cell[j][0])/2, mz=(cell[i][1]+cell[j][1])/2;
    const d=Math.hypot(mx-x,mz-z);
    const thin=plates.some(p=>p.crust && (p.x!==x||p.z!==z) &&
      Math.abs(Math.hypot(mx-p.x,mz-p.z)-d)<1e-8 &&
      Math.hypot(x-p.x,z-p.z)*(inset+p.inset)/2<.052);
    face([rim[i],foot[i],foot[j],rim[j]],thin?crack:molten,5);
    face([foot[i],top[i],top[j],foot[j]],0x86361c);
  }
  face(top.reverse(),crust);
}

// Overflow across the lip, separating into three narrowing rivulets.
function flow(rows){
  for(let i=1;i<rows.length;i++){
    const [r,y,a,w]=rows[i-1], [R,Y,b,W]=rows[i];
    const p=k=>polar(r,y,a+k*w/2), q=k=>polar(R,Y,b+k*W/2);
    for(let j=-2;j<2;j++){
      face([p(j),p(j+1),q(j+1),q(j)],spill,5);
    }
    // Return both edges into the iron so the ribbon has depth in silhouette.
    for(const s of sides){
      const wall=[p(2*s),polar(r-.035,y-.04,a+s*w),polar(R-.035,Y-.04,b+s*W),q(2*s)];
      face(s>0?wall:wall.reverse(),spill,5);
    }
  }
}
flow([[.91,surface-.004,12,1.9],[1.06,surface+.029,12,2.5],[1.18,3.957,12,2.95],[1.31,height,11.8,3.1],
  [1.38,3.96,11.8,3],[1.409,3.91,11.8,2.95],[1.41,3.80,11.9,2.85]]);
for(const [a,w,h] of [[9.7,.65,3.43],[12,1.65,3.09],[14.2,.55,3.58]]){
  const r=1.25-(3.75-h)*.165/.7+.016;
  flow([[1.41,3.80,a,w],[1.395,3.764,a,w*.92],[1.27,3.73,a+.06,w*.86],
    [(1.27+r)/2,(3.73+h)/2,a+.32,w*.74],[r,h,a+.1,.24]]);
  const [x,y,z]=polar(r,h,a+.1);
  ball(x,y,z,.023,.043,.023,spill,5);
}

for(const s of sides){
  // Deep riveted side plates with cap strips and doubled feet.
  const x=s*1.18;
  box(x,1.275,0,.19,.19,6.56,oxide,1);
  box(x,1.37,0,.31,.045,6.62,scale,1);
  for(let i=-11;i<=11;i++)bolt(s*1.28,1.27,i*.28);
  for(const t of sides){
    box(x,1.434,t*1.13,.32,.085,.61,rust,1);
    const a=[x,1.46,t*1.14],b=[x,pivot,t*.055];
    beam(a,b,.16,.21,oxide,1);
    for(const dz of [-.104,.104])
      beam([x,a[1],a[2]+dz],[x,b[1],b[2]+dz],.208,.047,rust,1);
    for(let i=0;i<6;i++)bolt(s*1.264,1.55+.207*i,t*(1.067-.167*i));
    prism([[1.46,t*.84],[1.46,t*1.415],[1.93,t*.81]],s*1.27-.025,s*1.27+.025,scale,1,'x');
    for(const z of [.965,1.21])bolt(s*1.301,1.53,t*z);
  }
  box(x,2.075,0,.15,.115,1.28,scale,1);
  box(x,2.602,0,.245,.12,.77,scale,1);
  shaft(s*1.05,pivot,0,.215,.288,scale,32);
  shaft(s*1.185,pivot,0,.25,.239,rust,32);
  shaft(s*1.255,pivot,0,.29,.168,dark,24);
  shaft(s*1.394,pivot,0,.057,.118,edge,24);
  for(const t of sides){
    box(x,2.793,t*.265,.232,.085,.159,oxide,1);
    rod([x,2.65,t*.277],[x,2.905,t*.277],.038,edge,1,6);
  }

  // Folded axle shields, open beneath, with standing seams and end returns.
  const roof=[[1.4,1.32],[1.625,1.48],[2.12,2.04],[2.12,2.31],[1.42,2.67],[1.4,2.93]];
  for(let i=1;i<roof.length;i++){
    const [y,z]=roof[i-1],[Y,Z]=roof[i];
    const panel=[[y,s*z],[Y,s*Z],[Y-.048,s*Z],[y-.048,s*z]];
    prism(panel,-1.305,1.305,i===2?scale:iron,1,'x');
    for(const u of [-1.29,-.65,0,.65,1.29])
      beam([u,y,s*z],[u,Y,s*Z],.047,.046,edge,1);
  }
  for(const t of sides){
    const u=t*1.14;
    for(const z of [2.04,2.31])box(u,1.72,s*z,.087,.7,.081,scale,1);
    beam([u,1.4,s*1.61],[u,2.07,s*2.16],.082,.075,oxide,1);
    beam([u,1.4,s*2.68],[u,2.07,s*2.27],.082,.075,oxide,1);
  }
}

// Exposed sector on the +X trunnion. Each tooth has a tapered tip.
const sector=(r,a)=>[pivot-r*Math.cos(a),r*Math.sin(a)];
const pitch=pi/32;
for(let i=-9;i<=9;i++){
  const a=i*pitch, l=a-pitch/2, h=a+pitch/2;
  prism([sector(.87,l),sector(1.006,l),sector(1.006,h),sector(.87,h)],1.315,1.435,oxide,1,'x');
  prism([sector(.993,a-.036),sector(1.073,a-.021),sector(1.073,a+.021),sector(.993,a+.036)],1.32,1.43,edge,1,'x');
  if(i%4===0){
    beam([1.37,pivot,0],[1.37,...sector(.923,a)],.099,.106,rust,1);
    bolt(1.44,...sector(.93,a));
  }
}
shaft(1.378,pivot,0,.126,.185,oxide,28);
shaft(1.45,pivot,0,.052,.112,edge,12);
shaft(1.477,pivot,0,.022,.069,dark,6);

// Split worm case and input shaft along the outside of the shield.
box(1.302,1.443,0,.36,.108,.98,iron,1);
box(1.316,1.59,0,.298,.29,.76,rust,1);
box(1.316,1.651,0,.334,.043,.82,scale,1);
for(const t of sides){
  rod([1.377,1.602,t*.358],[1.377,1.602,t*.444],.107,edge,1,20);
  for(const y of [1.53,1.702])bolt(1.473,y,t*.31);
}
rod([1.377,1.602,.44],[1.377,1.602,2.99],.043,iron,1,16);
for(const z of [.593,2.79]){
  box(1.344,1.39,z,.18,.414,.123,oxide,1);
  rod([1.377,1.602,z-.085],[1.377,1.602,z+.085],.097,scale,1,16);
}
rod([1.377,1.602,2.92],[1.377,1.602,3.094],.083,steel,1,8);
await finish('slag','Molten slag pot wagon',input,8,height,2,false,{
  exhausts:[{type:'wisp',positionM:[0,surface,0]}]
});
