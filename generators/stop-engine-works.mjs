import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {Box3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {box,beam,face,prism,rod,sides,pi,save} from './pack.mjs';
import {roof} from './platform.mjs';

const brick=0xa3543c, fired=0x853f31, stone=0xc3ae89, soot=0x2b2928, iron=0x343639,
  slate=0x4c5865, steel=0x687075, green=0x24534e, dark=0x503827, oak=0x935832,
  pine=0xb78450, glass=0x385261, cream=0xead7ae, red=0xa53f2c;
const yard=-.27;
function post(x,z,a,b,r,c,m=1,n=8,t=1){
  rod([x,a,z],[x,b,z],r,c,m,n,t);
}

// Clipped corners and patches of finer ash worn into the cinders.
const apron=[[1.9,-30],[4,-32],[30,-32],[35,-27],[35,23],[26,32],[5,32],[1.9,29]];
for(const [y,outline] of [[yard,apron.slice().reverse()],[-.35,apron]])
  face(outline.map(([x,z])=>[x,y,z]),0x736c63);
apron.forEach(([x,z],i)=>{
  const [u,v]=apron[(i+1)%apron.length];
  face([[x,-.35,z],[x,yard,z],[u,yard,v],[u,-.35,v]],0x564f47);
});
for(let i=0;i<140;i++){
  const x=3+(i*17.33)%28,z=-28+(i*7.73)%55,r=.2+(i*1.37)%1;
  face([[x-r,yard+.003,z],[x,yard+.003,z+r*.68],[x+r,yard+.003,z+.13],
    [x+.24*r,yard+.003,z-r*.52]], [0x655f58,0x7e766b,0x6b655c][i%3]);
}

// Tall iron-framed windows. Flat masonry details leave the triangle budget for
// the silhouettes of the arches, projecting stone sills and yard machinery.
function windowBay(x,z,s,end=false){
  function panel(d,uv,c,m=0){
    const pts=uv.map(([u,y])=>end?[x+u,y,z-d]:[x+s*d,y,z+u]);
    face(s<0?pts:pts.reverse(),c,m);
  }
  const rect=(d,u,y,w,h,c,m)=>panel(d,[[u-w/2,y],[u+w/2,y],[u+w/2,y+h],[u-w/2,y+h]],c,m);
  const arc=(i,r)=>[-r*Math.cos(i*pi/8),4.21+r*Math.sin(i*pi/8)];
  rect(.02,0,.83,2,3.38,glass,2);
  rect(.025,0,3.12,2,1.09,0x516e7b,2);
  for(let i=0;i<8;i++){
    panel(.02,[[0,4.21],arc(i+1,1),arc(i,1)],0x63808c,2);
    panel(.03,[arc(i,1),arc(i+1,1),arc(i+1,1.24),arc(i,1.24)],i%2?fired:0xbd7452);
  }
  for(const t of sides){
    rect(.035,t*1.04,.81,.1,3.42,fired);
    rect(.04,t*.49,.84,.045,3.38,stone);
    const spoke=[[0,4.21],[t*.73,4.9],[t*.67,4.95]];
    panel(.05,t>0?spoke:spoke.reverse(),cream);
  }
  rect(.045,0,.83,.07,4.38,cream);
  for(const y of [1.91,3.09,4.18])rect(.055,0,y,2.06,.066,cream);
  if(end)box(x,.76,z-.09,2.43,.16,.35,stone);
  else box(x+s*.09,.76,z,.35,.16,2.43,stone);
  panel(.06,[[-.085,5.15],[.085,5.15],[.15,5.51],[-.15,5.51]],stone);
}

box(16.5,2.865,-13,13,6.27,30,brick);
box(16.5,.02,-13.08,13.32,.58,30.16,0x69594e);
box(16.5,5.83,-13,13.44,.23,30.44,fired);
for(const s of sides){
  const x=16.5+s*6.5;
  for(let i=0;i<=10;i++){
    const z=-28+3*i;
    box(x+s*.085,2.99,z,.22,5.53,.29,fired);
    if(i<10)windowBay(x,z+1.5,s);
  }
  for(let i=0;i<=5;i++){
    const z=-28+i*6;
    box(x+s*.21,2.84,z,.13,6.22,.13,iron,1);
    for(const y of [.52,4.7])box(x+s*.21,y,z,.17,.09,.19,steel,1);
  }
}
for(const x of [12,15,18,21])windowBay(x,-28,1,true);
// Five slate pitches with glazed vertical north lights and ridge flashings.
for(let i=0;i<5;i++){
  const z=-28+6*i;
  prism([[5.99,z],[8.45,z+6],[5.99,z+6]],10,23,fired,0,'x');
  beam([16.5,6,z],[16.5,8.46,z+6],13.73,.15,slate);
  box(16.5,7.21,z+6.03,13.02,2.42,.09,0x668692,2);
  for(let j=0;j<=10;j++){
    const x=10+1.3*j;
    face([[x-.05,6,z+6.12],[x+.05,6,z+6.12],[x+.05,8.46,z+6.12],[x-.05,8.46,z+6.12]],iron,1);
    face([[x-.04,6.1,z],[x-.04,8.56,z+6],[x+.04,8.56,z+6],[x+.04,6.1,z]],steel,1);
  }
  for(const y of [6.08,7.26,8.47])box(16.5,y,z+6.11,13.34,.1,.12,iron,1);
  for(const s of sides){
    const x=16.5+s*6.83;
    beam([x,5.96,z],[x,8.42,z+6],.115,.23,stone);
  }
}
// Paired sliding doors opening onto the forecourt at +Z.
for(const x of [13.5,19.5]){
  box(x,2.13,2.12,5,4.8,.17,0x211d1b);
  box(x,4.72,2.21,5.88,.16,.22,iron,1);
  box(x,5.03,2.09,5.36,.24,.26,stone);
  for(const s of sides){
    const u=x+s*(x===13.5?1.54:1.24);
    box(u,2.1,2.27,2.45,4.71,.14,dark);
    for(let j=0;j<10;j++){
      const a=u-1.21+j*.244;
      face([[a,-.22,2.35],[a+.229,-.22,2.35],[a+.229,4.41,2.35],[a,4.41,2.35]],
        [oak,0xa86237,0x875036][j%3]);
    }
    for(const y of [0,2.1,4.29])box(u,y,2.39,2.46,.15,.1,pine);
    for(const y of [0,2.1])beam([u+s*1.14,y,2.39],[u-s*1.14,y+2.13,2.39],.15,.075,pine);
    for(const t of sides)box(u+t*.83,4.51,2.42,.14,.53,.085,iron,1);
    box(u-s*.99,1.29,2.45,.075,.46,.09,iron,1);
  }
}

// Boiler house against the back wall and tapered square stack with a corbelled crown.
box(26,1.74,-22,6,4.02,9,0x904332);
beam([23,4.62,-22],[29.35,3.72,-22],.18,9.68,slate);
const stack=(y,w)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>[27+a*w/2,y,-22+b*w/2]);
const foot=stack(3.7,2.76),head=stack(21,1.65);
for(let i=0;i<4;i++){
  const j=(i+1)%4;
  face([foot[i],foot[j],head[j],head[i]],brick);
}
for(const [y,w,h,c] of [[5,3,.38,fired],[5.28,2.92,.18,stone],[11,2.46,.12,iron],
  [16,2.14,.12,iron],[20,1.98,.26,stone],[20.4,2.14,.55,fired],[20.81,2.32,.27,brick],
  [21.08,2.42,.28,0x645449],[21.23,1.64,.05,soot]])
  box(27,y,-22,w,h,w,c);
for(const y of [7.4,13.5,18.4]){
  const w=2.76-(y-3.7)*1.11/17.3+.09;
  box(27,y,-22,w,.18,w,fired);
}

// Stores and open timber lean-to.
box(30,1.72,-4,7,3.98,16,0x984731);
prism([[26.5,3.71],[30,5.45],[33.5,3.71]],-12,4,brick);
roof(30,3.57,-4,1.95,3.97,16.84,slate,dark,6);
beam([23.86,2.54,-4],[26.6,3.34,-4],.14,16.38,steel,1);
box(24.09,2.46,-4,.18,.23,16.36,dark);
for(let z=-12;z<=4;z+=4){
  box(24.09,1.14,z,.18,2.82,.18,oak);
  beam([24.09,1.63,z],[25.21,2.84,z],.13,.14,dark);
}
for(const z of [-10,-6,-2,2]){
  box(26.45,1.05,z,.13,2.64,2.55,dark);
  for(const s of sides)box(26.36,1.04,z+s*.59,.1,2.62,1.14,green);
  box(26.26,2.48,z,.18,.16,2.9,stone);
}
for(const s of sides){
  box(30+s*1.63,1.72,4.06,1.9,1.92,.14,stone);
  box(30+s*1.63,1.72,4.15,1.66,1.69,.08,glass,2);
  box(30+s*1.63,1.72,4.22,1.69,.06,.08,cream);
  box(30+s*1.63,1.72,4.22,.06,1.7,.08,cream);
}

// Brick pump room and panelled cast-iron tank, water visible inside its rim.
box(22,3.865,19,5.4,8.27,5.4,brick);
for(const y of [.1,4.8,7.64,7.95])box(22,y,19,5.82,.28,5.82,y===7.95?stone:fired);
box(22,9.67,19,6.44,3.22,6.44,green,1);
box(22,11.29,19,6.3,.04,6.3,0x364e54,2);
for(const s of sides){
  for(const t of sides)box(22+s*2.58,3.91,19+t*2.58,.45,7.8,.45,fired);
  for(const y of [8.2,9.7,11.29]){
    box(22+s*3.24,y,19,.14,.14,6.6,iron,1);
    box(22,y,19+s*3.24,6.6,.14,.14,iron,1);
  }
  for(let j=-2;j<=2;j++){
    box(22+s*3.23,9.7,19+j*1.59,.12,3.13,.1,steel,1);
    box(22+j*1.59,9.7,19+s*3.23,.1,3.13,.12,steel,1);
  }
  for(const z of [17.72,20.28]){
    box(22+s*2.73,6.14,z,.14,1.7,1.48,stone);
    box(22+s*2.83,6.14,z,.09,1.49,1.29,glass,2);
    box(22+s*2.9,6.14,z,.07,1.49,.07,cream);
  }
}
box(19.23,1.18,19,.2,2.9,2.14,dark);
box(19.18,2.78,19,.31,.29,2.44,stone);
post(18.96,17.1,yard,8.18,.18,iron);
for(const y of [.24,2.8,5.4,7.46])post(18.96,17.1,y,y+.16,.24,steel);
for(const x of [21.68,22.32])box(x,5.81,15.46,.07,12.16,.07,iron,1);
for(let j=0;j<36;j++)box(22,.05+j*.33,15.46,.72,.045,.07,steel,1);
for(const y of [.36,4.8,7.8,11.25])for(const x of [21.68,22.32])box(x,y,15.87,.09,.1,.93,iron,1);

// Water column stowed parallel to the siding, with canvas bag and valve wheel.
const wx=2.86;
for(const [a,b,r,c,t] of [[yard,0,.56,iron,1],[0,.68,.36,green,.72],[.68,4.22,.22,green,.77],
  [.7,.86,.29,iron,1],[3.87,4.1,.25,stone,1],[4.1,4.62,.24,green,1],[4.62,4.78,.28,iron,.24]])
  post(wx,4,a,b,r,c,1,12,t);
rod([wx,4.38,4],[wx,4.38,1.37],.166,green,1,12);
beam([wx,3.15,4],[wx,4.34,2.08],.083,.083,iron,1);
post(wx,1.37,4.06,4.54,.185,green);
post(wx,1.37,3.23,4.12,.148,0x977e59,0,8,1.13);
rod([wx,1.22,4],[2.41,1.22,4],.06,steel);
for(let j=0;j<8;j++){
  const pt=i=>[2.4,1.22+.29*Math.cos(i*pi/4),4+.29*Math.sin(i*pi/4)];
  beam(pt(j),pt(j+1),.046,.046,red,1);
  if(j%2===0)beam([2.4,1.22,4],pt(j),.036,.036,red,1);
}

// Timber coal stage, steps at the south end and an uneven heap behind the lip.
for(const x of [2.66,5.77])for(const z of [-8,-5,-2]){
  box(x,.68,z,.26,1.9,.26,dark);
  if(z<-2)beam([x,-.11,z],[x,1.42,z+3],.14,.18,oak);
}
box(4.2,1.51,-5,3.84,.28,6.6,dark);
for(let j=0;j<4;j++){
  const y=1.79+.29*j;
  box(5.97,y,-5,.16,.276,6.6,oak);
  for(const s of sides)box(4.16,y,-5+3.21*s,3.48,.276,.16,j%2?dark:oak);
}
for(let j=0;j<8;j++)box(4.2,1.53-.24*j,-8.49-.32*j,1.58,.24,.32,pine);
for(const s of sides)beam([4.2+s*.62,1.42,-8.29],[4.2+s*.62,-.18,-10.64],.16,.21,dark);
function coal(i,j){
  const edge=i===0||i===6||j===0||j===10;
  const h=edge ? .015 : 1.78-.31*Math.abs(i-3)-.179*Math.abs(j-5)+.065*((i*17+j*5)%7);
  return [2.87+i*.5,1.65+h,-8+j*.6];
}
for(let i=0;i<6;i++)for(let j=0;j<10;j++){
  const a=coal(i,j),b=coal(i+1,j),c=coal(i+1,j+1),d=coal(i,j+1);
  face([a,d,b],(i+j)%3?0x27272a:0x37363a);
  face([b,d,c],(i*j)%4?0x1c1e22:0x303136);
}

// Sheer legs with a guy, hand winch and suspended lower block over the wheel stack.
for(const s of sides){
  const x=10+s*2.45;
  box(x,-.04,11,.78,.46,.88,0x81766a);
  beam([x,.12,11],[10+s*.11,6.51,14],.255,.255,oak);
  beam([10+s*.14,6.21,13.89],[10+s*1.58,.02,7.6],.048,.048,iron,1);
  box(10+s*1.58,-.04,7.6,.6,.46,.6,iron,1);
}
const spindle=(x,y,z,r,w,c,n=10)=>rod([x-w/2,y,z],[x+w/2,y,z],r,c,1,n);
spindle(10,6.18,14,.33,.56,iron);
spindle(8.04,1.14,11.5,.25,.94,iron);
for(const s of sides)spindle(8.04+s*.38,1.14,11.5,.35,.09,steel);
beam([7.55,1.14,11.5],[7.55,1.48,11.8],.08,.07,red,1);
spindle(7.4,1.48,11.8,.053,.34,oak);
beam([8.28,1.37,11.5],[10,6.43,14],.05,.05,iron,1);
for(const s of sides)beam([10,6.2,14+s*.29],[10,2.95,14+s*.13],.04,.04,iron,1);
spindle(10,2.95,14,.19,.24,red);
for(let i=0;i<6;i++){
  const hook=j=>[10,2.65+.17*Math.cos(j*pi/4),14+.17*Math.sin(j*pi/4)];
  beam(hook(i),hook(i+1),.065,.065,iron,1);
}
for(const [y,z] of [[.27,13],[.27,14.1],[.27,15.2],[1.199,13.55],[1.199,14.65]]){
  spindle(10,y,z,.092,2.28,steel);
  for(const s of sides){
    spindle(10+s*.66,y,z,.54,.052,iron,12);
    spindle(10+s*.743,y,z,.502,.13,steel,12);
    const disc=Array.from({length:12},(_,i)=>
      [10+s*.814,y+.403*Math.cos(i*pi/6),z+.403*Math.sin(i*pi/6)]);
    face(s>0?disc:disc.reverse(),soot,1);
    spindle(10+s*.87,y,z,.148,.144,iron);
  }
}
for(const z of [12.47,15.73])box(10,-.16,z,2,.22,.18,dark);

// Loose stores. Rails are stacked on dunnage, separate from the running line.
for(let j=0;j<5;j++)for(let i=0;i<8-j%2;i++)
  box(6+.09*(j%2),yard+.095+j*.19,21+i*.31+.15*(j%2),2.64,.19,.285,(i+j)%3?dark:oak);
for(const z of [19,22,25])box(10,yard+.1,z,2.6,.2,.29,dark);
for(let j=0;j<3;j++)for(let i=0;i<6-j;i++){
  const x=9.325+i*.27+j*.135,y=yard+.2+j*.18,z=22+i%3*.11;
  box(x,y+.02,z,.175,.04,8,0x754c38,1);
  for(const s of sides){
    const u=x+s*.022;
    face([[u,y+.04,z-4*s],[u,y+.14,z-4*s],[u,y+.14,z+4*s],[u,y+.04,z+4*s]],0x865941,1);
  }
  box(x,y+.16,z,.084,.04,8,steel,1);
}
for(const [x,z,c] of [[24,6,red],[24.69,6,green],[24.34,6.66,red],[25,6.7,red],[7,-3,steel]]){
  post(x,z,yard,.64,.31,c,1,10);
  for(const y of [-.08,.42,.61])post(x,z,y,y+.045,.327,iron,1,10);
  post(x+.15,z,.64,.68,.053,steel,3,6);
}
box(21,.63,5,3.23,.16,1.06,pine);
for(const s of sides){
  for(const t of sides)box(21+s*1.38,.15,5+t*.39,.14,.84,.14,dark);
  box(21,.15,5+s*.39,2.85,.13,.1,oak);
}
box(20,.79,5.38,.44,.17,.48,green,1);
for(const x of [19.81,20.19])box(x,.92,5.38,.12,.21,.5,steel,1);
spindle(21.63,.8,5,.09,.92,steel);
for(const [x,z] of [[4,-21],[7,5],[15,23],[27,10]]){
  post(x,z,yard,.46,.19,iron,1,8,.65);
  post(x,z,.46,4.44,.104,green,1,8,.68);
  post(x,z,4.39,4.55,.092,iron,1,8,2.7);
  post(x,z,4.55,5.09,.19,0xffe4a3,4,6,1.36);
  post(x,z,5.09,5.36,.38,green,1,8,.13);
}

const id='stop-engine-works';
const input='A small steam-age railway engineering works beside a siding, the home of a breakdown crane. A long brick workshop with a saw-tooth north-light roof and tall arched windows, big timber doors at one end; beside it a lower stores building with a lean-to; a tall square brick chimney for the works boiler; a water tower with an iron tank on a brick base and a water column near the track; a coaling stage with a heap of coal; a stack of spare wheelsets, a pile of sleepers and rails, oil drums, a workbench, a hand crane or sheer-legs in the yard; a few yard lamps; a cinder-and-ash yard surface.';
// save uses platformSide to select the half-space to check. Validate the entire
// yard as left-hand geometry, then record that there is no boarding platform.
await save(id,'Steam engine works',input,{type:'depot',serves:['breakdown'],lengthM:64,platformSide:'left'});
const file=new URL('../packs/'+id+'/manifest.json',import.meta.url);
const manifest=JSON.parse(readFileSync(file));
manifest.stop.platformSide='none';
writeFileSync(file,JSON.stringify(manifest,null,2)+'\n');

const {stop,files}=JSON.parse(readFileSync(file));
const raw=readFileSync(new URL(files.model,file));
const {scene,parser}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
const bounds=new Box3().setFromObject(scene,true);
const rounded=v=>v.toArray().map(n=>Number(n.toFixed(5)));
assert.deepEqual({min:rounded(bounds.min),max:rounded(bounds.max)},stop.extentM);
assert.equal(bounds.max.z-bounds.min.z,stop.lengthM);
assert(bounds.min.x>=1.75 && bounds.max.x<=40 && bounds.min.z>=-60 && bounds.max.z<=60);
let triangles=0;
scene.traverse(o=>{if(o.isMesh)triangles+=o.geometry.index.count/3});
assert(triangles<12000 && parser.json.materials.length<=8 && raw.length<10000000);
