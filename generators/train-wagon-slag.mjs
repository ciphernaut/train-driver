import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Vector3,Triangle,Raycaster} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {box,beam,rod,face,prism,ball,sides,pi,node,save} from './pack.mjs';
import {shaft,headstock,runningGear,wheelset,dark,iron,edge,steel} from './wagon-parts.mjs';
import {bolt} from './works-wagon-parts.mjs';

const input = 'An original molten slag pot wagon, about 8 m over buffers, two axles: a heavy plate frame carrying a thick conical cast-iron pot on trunnions between two A-frame stands, with a toothed tipping quadrant and a worm-gear housing on one side and heat shields over the axles. The pot is full of molten slag: a dark crust split by glowing orange cracks, and a glowing spill down the lip. Rusty, soot-streaked iron. The pot tips 100 degrees either way on its longitudinal trunnions. No lettering, numbers or logos.';
const rust=0x91492d, oxide=0x693923, scale=0x44332d, soot=0x292425;
const pool=0xb8380f, spill=0xd85a18, crack=0xe88a2a;
// Raise the original axis 90 mm inside the unchanged casting to clear the deck.
const pivot=2.89, surface=3.91, height=3.975;
let seed=1713;
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
const pick=colors=>colors[Math.floor(random()*colors.length)];

// Keep the two-axle running gear. At full tip the low rim lies over
// the deck, so leave a pouring notch on each side of a boxed spine.
const axles=[-2,2],end=3.4;
const notch=.39;
function splitBar(x,y,half,w,h,c,m=1){
  for(const s of sides)box(x,y,s*(half+notch)/2,w,h,half-notch,c,m);
}
splitBar(0,1.135,end,2.74,.11,dark,0);
box(0,1.045,0,.826,.28,1.34,dark,1);
for(const s of sides){
  box(0,1.012,s*.513,2.591,.184,.181,iron,1);
  box(0,1.209,s*.456,2.659,.086,.129,scale,1);
  for(let j=1;j<=3;j++)box(0,1.015,s*j*end/4,2.47,.13,.12,iron,1);
}
for(const s of sides){
  splitBar(s*1.22,1,end,.08,.21,iron);
  for(const y of [.9,1.1])splitBar(s*1.22,y,end,.2,.03,edge);
  for(let i=-6;i<=6;i++){
    if(!i)continue;
    const z=i*end/7;
    box(s*1.27,1,z,.03,.17,.09,dark,1);
    for(const y of [.95,1.05])bolt(s*1.29,y,z);
  }
  box(0,.994,s*(end-.075),2.74,.26,.15,iron,1);
  headstock(end,s,false);
  beam([s*1.32,.92,s*.526],[s*1.32,.6,s*1.66],.044,.052,iron,1);
  box(s*1.32,.6,s*1.76,.056,.052,.27,0xd7cbb0);
  box(s*1.31,.73,s*1.54,.095,.41,.055,edge,1);
  shaft(s*1.31,.92,s*.526,.13,.072,edge);
  shaft(0,.89,s*.526,2.64,.043,iron);
  beam([s*.44,.88,s*.526],[s*.44,.55,s*.526],.065,.075,iron,1);
  beam([s*.44,.55,s*.526],[s*.44,.42,s*1.46],.043,.045,iron,1);
}
rod([0,.69,-.69],[0,.69,.69],.205,iron,1,20);
for(const t of sides)rod([0,.69,t*.54],[0,.69,t*.61],.222,dark,1,20);
for(const z of axles)runningGear(z,false);

const standZ=1.59, gearZ=1.86;
const stud=(x,y,z)=>rod([x,y,z-.015],[x,y,z+.015],.023,edge,1,6);
for(const s of sides){
  // Deep riveted side plates with cap strips.
  const x=s*1.18;
  splitBar(x,1.275,3.28,.19,.19,oxide);
  splitBar(x,1.37,3.31,.31,.045,scale);
  for(let i=-11;i<=11;i++)if(Math.abs(i)>1)bolt(s*1.28,1.27,i*.28);

  // A transverse trestle at each end, with longitudinal knee braces
  // landing on the side plates. Both bearings share the Z axis.
  const z=s*standZ;
  box(0,1.29,z,2.26,.20,.25,scale,1);
  for(const t of sides){
    box(t*1.11,1.434,z,.51,.085,.43,rust,1);
    for(const dx of [-.104,.104])
      beam([t*1.14+dx,1.46,z],[t*.055+dx,pivot-.359,z],.047,.208,rust,1);
    beam([t*1.14,1.46,z],[t*.055,pivot-.359,z],.21,.16,oxide,1);
    for(let i=0;i<6;i++)stud(t*(1.047-.18*i),1.55+.178*i,z+s*.084);
    prism([[t*.84,1.46],[t*1.335,1.46],[t*.81,1.93]],z-.102,z+.102,scale,1);
    for(const u of [.965,1.21])stud(t*u,1.53,z+s*.107);
    beam([t*1.18,1.38,s*.88],[t*.81,1.87,z],.105,.105,oxide,1);
    box(t*1.18,1.408,s*.88,.23,.047,.26,scale,1);
  }
  box(0,2.075,z,1.28,.115,.15,scale,1);
  box(0,pivot-.354,z,.823,.13,.245,scale,1);

  // Open split journal. The stationary casting has a real bore all
  // the way through, including the two end faces of the bearing.
  const rim=(i,r,d)=>{
    const a=(i-.5)*pi/12;
    return [r*Math.cos(a),pivot+r*Math.sin(a),z+d];
  };
  const section=[[.23,-.112],[.317,-.112],[.317,.112],[.23,.112]];
  for(let i=0;i<24;i++)for(let j=0;j<4;j++){
    const a=section[j],b=section[(j+1)%4];
    face([rim(i,...a),rim(i+1,...a),rim(i+1,...b),rim(i,...b)],j===3?dark:j===1?rust:edge,1);
  }
  for(const t of sides){
    box(t*.348,pivot,z,.142,.093,.216,oxide,1);
    rod([t*.357,pivot-.32,z],[t*.357,pivot+.118,z],.034,edge,1,6);
  }
  // Low folded shields over the axles at |Z|=2. The inner edge clears
  // the drive case and leaves the sector visible from the end.
  const roof=[[1.47,1.935],[1.66,2.035],[1.66,2.34],[1.42,2.76],[1.4,2.93]];
  for(let i=1;i<roof.length;i++){
    const [y,d]=roof[i-1],[Y,D]=roof[i];
    const panel=[[y,s*d],[Y,s*D],[Y-.048,s*D],[y-.048,s*d]];
    prism(panel,-1.305,1.305,i===1?scale:iron,1,'x');
    for(const u of [-1.29,-.65,0,.65,1.29])
      beam([u,y,s*d],[u,Y,s*D],.047,.046,edge,1);
  }
  for(const t of sides){
    for(const d of [2.035,2.34])box(t*1.14,1.50,s*d,.087,.244,.081,scale,1);
    beam([t*1.14,1.39,s*2.68],[t*1.14,1.63,s*2.31],.082,.075,oxide,1);
  }
}

// Worm below the sector. The square drive is reached from the +X side.
box(0,1.29,gearZ,2.26,.20,.24,iron,1);
box(0,1.443,gearZ,.98,.108,.28,iron,1);
box(0,1.59,gearZ,.76,.29,.25,rust,1);
box(0,1.651,gearZ,.82,.043,.28,scale,1);
for(const t of sides){
  shaft(t*.401,1.602,gearZ,.086,.107,edge,20);
  for(const y of [1.53,1.702])stud(t*.31,y,gearZ+.132);
}
shaft(.807,1.602,gearZ,.75,.043,iron,16);
box(1.18,1.49,gearZ,.16,.212,.20,oxide,1);
shaft(1.18,1.602,gearZ,.20,.097,scale,16);
shaft(1.31,1.602,gearZ,.07,.082,edge,16);
box(1.404,1.602,gearZ,.13,.105,.105,steel,3);

// Journal bosses, pins, rear keeper and front gear are all on the
// same shaft. Both the bearing bores and the gear case stay fixed.
node('pot',[0,pivot,0]);
for(const s of sides){
  const journal=(a,b,r,c)=>rod([0,0,s*a],[0,0,s*b],r,c,1,20);
  journal(.984,1.173,.288,scale);
  journal(1.16,1.234,.25,oxide);
  journal(1.21,s>0?gearZ:1.813,.16,dark);
  if(s<0){
    journal(1.781,1.823,.241,edge);
    journal(1.82,1.869,.119,iron);
  }
}

// Twin-ended sector keeps teeth over the worm all the way to either
// stop. Spoke and tooth positions are relative to the trunnion centre.
const sector=(r,a)=>[r*Math.sin(a),-r*Math.cos(a)];
const pitch=pi/30;
for(let i=-17;i<=17;i++){
  const a=i*pitch, l=a-pitch/2, h=a+pitch/2;
  prism([sector(.87,l),sector(1.006,l),sector(1.006,h),sector(.87,h)],gearZ-.06,gearZ+.06,oxide,1);
  prism([sector(.993,a-.037),sector(1.073,a-.021),sector(1.073,a+.021),sector(.993,a+.037)],gearZ-.055,gearZ+.055,edge,1);
  if(i%4===0){
    beam([0,0,gearZ],[...sector(.923,a),gearZ],.106,.099,rust,1);
    stud(...sector(.93,a),gearZ+.065);
  }
}
for(const [a,b,r,c,k] of [[-.065,.061,.185,oxide,20],[.061,.105,.112,edge,12],[.105,.132,.069,dark,6]])
  rod([0,0,gearZ+a],[0,0,gearZ+b],r,c,1,k);

// Revolve the casting from the foot, over the reinforcing bands and back
// down the inside of the mouth. Dark vertical runs start under the rim.
const segments=80,step=2*pi/segments;
const polar=(r,y,i)=>[r*Math.cos(step*i),y-pivot,r*Math.sin(step*i)];
const profile=[
  [.58,1.46,soot],[.72,1.54,scale],[.79,1.71,oxide],[.81,1.75,scale],
  [.83,1.85],[.965,2.48],[1.025,2.51,oxide],[1.045,2.56,scale],
  [1.10,3.01,oxide],[1.085,3.05],[1.25,3.75],[1.37,3.78,scale],
  [1.39,3.81,soot],[1.39,3.91,scale],[1.36,3.94,soot],[1.18,3.94,scale],
  [1.16,3.91,soot],[1.15,3.86,0x332726],[.946,3.013,0x302423],
  [.803,2.475,0x261f20],[.642,1.889,0x231d1e],[.511,1.664]
];
for(let i=0;i<segments;i++){
  // The floor and underside share their perimeter with the lathed walls.
  face([[0,1.46-pivot,0],polar(.58,1.46,i),polar(.58,1.46,i+1)],soot,1);
  face([[0,1.664-pivot,0],polar(.511,1.664,i+1),polar(.511,1.664,i)],0x1d191a,1);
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

node('load',[0,0,0],'pot');
// Clip a disc into irregular crust plates by bisecting each pair of seeds.
// Leave open pools between the plates and at the centre under the plume.
const disc=Array.from({length:segments},(_,i)=>{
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
  const ring=(f,h)=>cell.map(([a,b])=>[a+(x-a)*f,surface-pivot+h,b+(z-b)*f]);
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

// The existing spill on the -X side goes away with the liquid.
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
flow([[.91,surface-.004,40,1.9],[1.06,surface+.029,40,2.5],[1.18,3.957,40,2.95],[1.31,height,39.8,3.1],
  [1.38,3.96,39.8,3],[1.409,3.91,39.8,2.95],[1.41,3.80,39.9,2.85]]);
for(const [a,w,h] of [[37.7,.65,3.43],[40,1.65,3.09],[42.2,.55,3.58]]){
  const r=1.25-(3.75-h)*.165/.7+.016;
  flow([[1.41,3.80,a,w],[1.395,3.764,a,w*.92],[1.27,3.73,a+.06,w*.86],
    [(1.27+r)/2,(3.73+h)/2,a+.32,w*.74],[r,h,a+.1,.24]]);
  const [x,y,z]=polar(r,h,a+.1);
  ball(x,y,z,.023,.043,.023,spill,5);
}

const id='train-wagon-slag';
const wheelsets=axles.map((z,i)=>wheelset('wheelset_'+(i+1),z));
await save(id,'Molten slag pot wagon',input,{
  role:'wagon',service:'freight',gaugeM:1.435,lengthM:8,widthM:2.98,heightM:height,
  railheadYM:0,bogieCentresZM:axles,restsOnZM:[2,-2],
  exhausts:[{type:'wisp',positionM:[0,surface,0]}],
  wheelsets,animation:'wheels',scaleSource:'authored',load:'load',
  tip:{node:'pot',maxDeg:100,rimM:[1.36,1.05]}
});

// Check the exported meshes, in coordinates relative to the pot's axis.
// Rotation preserves both Z and distance from the axis. The projection
// of a triangle onto XY can contain the axis, even with all corners far
// from it. Otherwise its closest point lies on one of the three edges.
function radialMin(vertices){
  let near=Infinity,positive=false,negative=false;
  for(let i=0;i<3;i++){
    const a=vertices[i],b=vertices[(i+1)%3],x=b.x-a.x,y=b.y-a.y;
    const cross=a.x*b.y-a.y*b.x;
    positive ||= cross>0;
    negative ||= cross<0;
    const t=Math.max(0,Math.min(1,-(x*a.x+y*a.y)/(x*x+y*y||1)));
    near=Math.min(near,Math.hypot(a.x+x*t,a.y+y*t));
  }
  return positive!==negative?0:near;
}

async function verify(){
  const read=file=>readFileSync(new URL('../packs/'+id+'/'+file,import.meta.url));
  const raw=read('model.glb'),{train,schemaVersion}=JSON.parse(read('manifest.json'));
  const {scene}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  scene.updateMatrixWorld();
  const {tip}=train,pot=scene.getObjectByName(tip.node),load=scene.getObjectByName(train.load);
  assert.equal(schemaVersion,'1.1.0');
  assert(pot.parent===scene && load.parent===pot);
  assert.deepEqual(pot.position.toArray(),[0,pivot,0]);
  assert.deepEqual(pot.quaternion.toArray(),[0,0,0,1]);
  assert.deepEqual(pot.scale.toArray(),[1,1,1]);
  assert.equal(tip.maxDeg,100);
  const moving=[],fixed=[],origin=new Vector3(),closest=new Vector3();
  for(const root of scene.children)root.traverse(o=>{
    if(!o.isMesh)return;
    const {index,attributes:{position:p}}=o.geometry;
    const triangles=root===pot?moving:fixed;
    for(let i=0;i<index.count;i+=3){
      const vertices=[0,1,2].map(j=>new Vector3().fromBufferAttribute(p,index.getX(i+j))
        .applyMatrix4(o.matrixWorld).sub(pot.position));
      const box=new Box3().setFromPoints(vertices);
      const far=Math.max(...vertices.map(v=>Math.hypot(v.x,v.y)));
      // A sphere about the pivot also separates inclined knee braces
      // whose inward ends are close to the axis but far along Z.
      const inner=new Triangle(...vertices).closestPointToPoint(origin,closest).length();
      const outer=Math.max(...vertices.map(v=>v.length()));
      triangles.push({vertices,box,far,near:radialMin(vertices),inner,outer});
    }
  });
  assert(moving.length+fixed.length<=22000);

  // A radial or axial separation holds at EVERY angle. Keep only pairs
  // within 90 mm by both tests for the more expensive Cartesian sweep.
  const step=5,angles=[];
  for(let d=-tip.maxDeg;d<=tip.maxDeg;d+=step)angles.push(d*pi/180);
  const gap=Array(angles.length).fill(.09);
  let swept=.09;
  const point=new Vector3(),now=new Box3(),last=new Box3(),arc=new Box3();
  const zAxis=new Vector3(0,0,1);
  for(const a of moving){
    const pairs=[];
    for(const b of fixed){
      const dz=Math.max(b.box.min.z-a.box.max.z,a.box.min.z-b.box.max.z);
      if(dz>=.09)continue;
      const dr=Math.max(a.near-b.far,b.near-a.far);
      if(dr>=.09)continue;
      const bound=Math.max(Math.hypot(Math.max(0,dz),Math.max(0,dr)),a.inner-b.outer,b.inner-a.outer);
      if(bound<.09)pairs.push({box:b.box,bound});
    }
    if(!pairs.length)continue;
    // Every point on a circular arc lies within this distance of
    // its chord. Bound the full swept triangle between each two poses.
    const sag=a.far*(1-Math.cos(step*pi/360));
    for(const [i,angle] of angles.entries()){
      now.makeEmpty();
      for(const v of a.vertices)now.expandByPoint(point.copy(v).applyAxisAngle(zAxis,angle));
      arc.copy(now);
      if(i)arc.union(last).expandByScalar(sag);
      for(const {box,bound} of pairs){
        const separation=b=>Math.max(bound,b.min.x-box.max.x,box.min.x-b.max.x,
          b.min.y-box.max.y,box.min.y-b.max.y);
        gap[i]=Math.min(gap[i],separation(now));
        swept=Math.min(swept,separation(arc));
      }
      last.copy(now);
    }
  }
  console.log({samples:gap.length,sampledMin:Math.min(...gap),swept});
  assert(swept>=.05,'swept clearance '+swept);
}
await verify();
