import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {axleTruck,beam,box,node,pi,prism,rod,sides} from './pack.mjs';
import {bogie,dark,edge,iron,saveWagon,shaft,steel,wheelset} from './wagon-parts.mjs';

const input='An original Schnabel car, 26 m over buffers, carrying a heavy riveted pressure vessel slung between two tapered girder arms; the arms ride on span bolsters, each carried by two 2-axle bogies. Dull yellow arms with black pin housings, red-oxide primer on the vessel, dark iron running gear. No lettering, numbers or logos.';
const {sin,cos}=Math;
const bogieCentresZM=[10.6,6.2,-6.2,-10.6];
const spans=[1,-1].map(s=>({
  name:s>0?'span_front':'span_rear',s,
  centres:bogieCentresZM.filter(z=>z*s>0)
}));
const midpoint=([a,b])=>(a+b)/2;
const restsOnZM=spans.map(({centres})=>midpoint(centres));
const yellow=0xc49a39,lip=0xe0b655,ochre=0x947027,black=0x191b1d;
const oxide=0x9f4935,seam=0x783526,rust=0xb55a40;
const Y=3.055;
const barrel=(a,b,r,c,end=r)=>rod([0,Y,a],[0,Y,b],r,c,0,48,end/r);

// Rolled plate courses with staggered double rows of button heads.
barrel(-5.04,5.04,1.17,oxide);
for(const z of [-3.78,-1.26,1.26,3.78]){
  barrel(z-.105,z+.105,1.192,seam);
  for(const s of sides)for(let j=0;j<40;j++){
    const a=(j+s*.25)*pi/20;
    const at=r=>[r*cos(a),Y+r*sin(a),z+s*.055];
    rod(at(1.185),at(1.219),.032,rust,0,7,.56);
  }
}
for(const t of sides){
  box(t*1.171,Y,0,.026,.134,9.92,seam);
  for(let j=-23;j<=23;j++)shaft(t*1.19,Y,j*.21,.03,.029,rust,7,0);
}

// Lifting eyes with open bores. Each annular sector is a convex extrusion in YZ.
function eye(z){
  box(0,4.218,z,.46,.075,.61,seam);
  box(0,4.273,z,.105,.074,.354,oxide);
  const point=(j,r)=>[4.39+r*cos(j*pi/10),z+r*sin(j*pi/10)];
  for(let j=0;j<20;j++)prism([point(j,.078),point(j,.17),point(j+1,.17),point(j+1,.078)],
    -.055,.055,oxide,0,'x');
}
function vesselEnd(s){
  eye(3.25*s);
  // Shallow dished head between the cheeks of the arm.
  for(let i=0;i<7;i++){
    const a=i*pi/15,b=(i+1)*pi/15;
    barrel(s*(5.04+.46*sin(a)),s*(5.04+.46*sin(b)),1.15*cos(a),oxide,1.15*cos(b));
  }
  barrel(s*5.49,s*5.5,.15,seam);
  for(const t of sides)barrel(s*(5.02+t*.05)-.044,s*(5.02+t*.05)+.044,1.28,seam);
  barrel(s*4.99,s*5.05,1.24,black);
  for(let j=0;j<40;j++){
    const a=j*pi/20,x=1.217*cos(a),y=Y+1.217*sin(a);
    rod([x,y,s*4.896],[x,y,s*5.144],.038,iron,1,6);
  }
}

function arm(s,pivot){
  // The two webs flare in depth towards the load. Full-width cross ties at
  // the pivot and behind the dish leave the centre of the fork open.
  const root=Math.abs(pivot);
  box(0,2.17,pivot,2.36,.39,.85,black,1);
  rod([0,1.97,pivot],[0,2.11,pivot],.73,iron,1,32);
  box(0,2.99,s*5.87,2.1,1.09,.19,ochre);
  for(const y of [2.47,3.53])box(0,y,s*5.87,2.24,.09,.35,lip);
  for(const t of sides){
    const x=t*1.035;
    const at=(y,z)=>[x,y,s*z];
    const web=[[2.08,root+.35],[2.09,5.45],[3.94,5.45],[3.94,5.85],[2.62,root+.35]];
    prism(web.map(([y,z])=>[y,s*z]),x-.086,x+.086,yellow,0,'x');
    for(let j=0;j<web.length;j++){
      const a=web[j],b=web[(j+1)%web.length];
      beam(at(...a),at(...b),.365,.09,lip);
    }
    for(const z of [6.08,6.76,7.44,8.12]){
      const top=3.94-1.32*(z-5.85)/(root+.35-5.85);
      box(x,(top+2.09)/2,s*z,.336,top-2.09,.069,ochre);
      box(t*1.203,(top+2.09)/2,s*z,.038,top-2.09,.093,lip);
    }
    for(let j=0;j<13;j++){
      const z=5.97+.207*j;
      for(const y of [2.205,3.815-1.32*(z-5.85)/(root+.35-5.85)])
        shaft(t*1.132,y,s*z,.035,.029,ochre,6,0);
    }
    // Black clevis plates grip the bolted flange at two levels.
    for(const y of [2.48,3.55]){
      box(t*.824,y,s*5.29,.23,.36,.55,seam);
      box(x,y,s*5.61,.24,.42,.47,black,1);
      shaft(t*1.01,y,s*5.45,.66,.235,black,24);
      shaft(t*1.344,y,s*5.45,.047,.16,edge,20);
      shaft(t*1.375,y,s*5.45,.054,.108,steel,8);
      box(t*1.408,y,s*5.45,.025,.041,.188,dark,1);
    }
    shaft(t*1.18,2.34,pivot,.265,.31,black,24);
    shaft(t*1.322,2.34,pivot,.057,.195,edge,24);
    shaft(t*1.36,2.34,pivot,.052,.12,iron,8);
    beam([0,2.33,pivot],at(3.18,5.95),.115,.115,ochre);
  }
}

// A high end beam with dropped buffer sockets. The standard headstock's
// mounting plates at 12.4 would foul the outer bogie when swung.
function endBeam(s){
  box(0,1.307,s*12.54,2.94,.39,.44,dark,1);
  box(0,1.52,s*12.54,2.94,.058,.47,edge,1);
  for(const t of sides){
    const x=t*.89;
    box(x,1.138,s*12.797,.418,.58,.092,iron,1);
    for(const [a,b,r,c] of [[12.83,12.895,.16,dark],[12.89,12.946,.107,steel],[12.94,13,.213,black]])
      rod([x,1,s*a],[x,1,s*b],r,c,1,24);
    for(const u of sides)rod([x+u*.153,1.34,s*12.83],[x+u*.153,1.34,s*12.876],.031,edge,1,6);
    // Grab rail along the top of each buffer socket.
    for(const u of sides)rod([x+u*.23,1.54,s*12.55],[x+u*.23,1.75,s*12.55],.024,iron);
    shaft(x,1.75,s*12.55,.505,.025,iron);
  }
  box(0,1.129,s*12.797,.32,.46,.095,iron,1);
  const hook=[[1,12.81],[.94,12.9],[.96,12.962],[1.037,12.962]];
  for(let i=1;i<hook.length;i++){
    const p=([y,z])=>[0,y,s*z];
    rod(p(hook[i-1]),p(hook[i]),.035,edge,1,8);
  }
  for(const t of sides)rod([t*.065,.966,s*12.91],[t*.065,.67,s*12.85],.023,iron);
  for(const [y,z] of [[.966,12.91],[.67,12.85]])shaft(0,y,s*z,.18,.029,edge);
}

function bolster({name,s,centres}){
  node(name);
  const pivot=midpoint(centres);
  for(const z of centres){
    box(0,1.267,z,2.28,.29,.65,iron,1);
    rod([0,1.105,z],[0,1.18,z],.55,black,1,24);
  }
  for(const t of sides){
    const x=t*1.11;
    box(x,1.355,s*9,.136,.38,6.86,iron,1);
    for(const y of [1.15,1.55])box(x,y,s*9,.34,.07,6.86,dark,1);
    for(let j=0;j<=10;j++){
      const z=s*(5.68+j*.65);
      box(x,1.35,z,.28,.34,.089,edge,1);
      for(const y of [1.235,1.465])shaft(t*1.26,y,z,.048,.032,dark,6);
    }
  }
  for(const z of [5.68,7.45,9.35,11.95])box(0,1.35,s*z,2.18,.31,.17,dark,1);
  box(0,1.38,pivot,2.33,.409,1.46,iron,1);
  for(const [a,b,r,c] of [[1.58,1.67,.86,black],[1.67,1.755,.69,edge],[1.755,1.8,.77,black]])
    rod([0,a,pivot],[0,b,pivot],r,c,1,32);
  endBeam(s);
}

for(const {s,centres} of spans){
  vesselEnd(s);
  arm(s,midpoint(centres));
}
const wheelsets=[],trucks=[];
for(const [i,z] of bogieCentresZM.entries()){
  const name='bogie_'+(i+1);
  const wheels=bogie(name,z).sort((a,b)=>b-a).map((zM,j)=>wheelset('wheelset_'+(2*i+j+1),zM,true));
  wheelsets.push(...wheels);
  trucks.push(axleTruck('bogie '+(i+1),name,...wheels));
}
for(const span of spans){
  bolster(span);
  trucks.push({name:span.name,restsOnZM:span.centres,nodes:[span.name]});
}
await saveWagon('schnabel','Schnabel pressure vessel carrier',input,{
  lengthM:26,widthM:2.94,heightM:4.56,wheelsets,trucks,restsOnZM,bogieCentresZM
});

// Bound every angle in [-15°,15°], including interior projection maxima.
// A sideways shift in the parent frame leaves the longitudinal limits alone.
function swung(b,z,shift){
  function reach(length,width){
    const a=Math.min(pi/12,Math.atan2(width,length));
    return length*cos(a)+width*sin(a);
  }
  const x=Math.max(-b.min.x,b.max.x),front=b.max.z-z,rear=z-b.min.z;
  const w=reach(x,Math.max(front,rear))+shift;
  return new Box3(new Vector3(-w,b.min.y,z-reach(rear,x)),
    new Vector3(w,b.max.y,z+reach(front,x)));
}

async function clearance(){
  const file=new URL('../packs/train-wagon-schnabel/model.glb',import.meta.url);
  const raw=readFileSync(file);
  const {scene}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  scene.updateMatrixWorld();
  let minimum=Infinity;
  function gap(a,b,label){
    const d=Math.max(...['x','y','z'].flatMap(k=>[a.min[k]-b.max[k],b.min[k]-a.max[k]]));
    assert(d>=.15,label+' clearance '+d);
    minimum=Math.min(minimum,d);
  }
  // Partition by whole triangles so a low cheek or diagonal cannot escape a check.
  function triangles(name,visit){
    scene.getObjectByName(name).traverse(o=>{
      if(!o.isMesh)return;
      const {index,attributes}=o.geometry,b=new Box3(),v=new Vector3();
      for(let i=0;i<index.count;i+=3){
        b.makeEmpty();
        for(let j=0;j<3;j++)b.expandByPoint(v.fromBufferAttribute(attributes.position,index.getX(i+j)).applyMatrix4(o.matrixWorld));
        visit(b);
      }
    });
  }
  const low=new Box3(),high=new Box3();
  triangles('fixed',b=>(b.min.y<1.96?low:high).union(b));
  const assemblies=[];
  for(const {name,centres} of spans){
    const pivot=midpoint(centres);
    const frames=centres.map(z=>{
      const [frame,...axles]=trucks.find(t=>Math.abs(midpoint(t.restsOnZM)-z)<1e-6).nodes;
      const b=new Box3().setFromObject(scene.getObjectByName(frame),true);
      for(const axle of axles){
        const wheel=scene.getObjectByName(axle);
        wheel.traverse(o=>{
          if(!o.isMesh)return;
          const p=o.geometry.attributes.position;
          for(let i=0;i<p.count;i++){
            const r=Math.hypot(p.getY(i),p.getZ(i));
            for(const t of sides)b.expandByPoint(new Vector3(p.getX(i),t*r,t*r).add(wheel.position));
          }
        });
      }
      return swung(b,z,.4);
    });
    gap(...frames,name+' bogies');
    const assembly=new Box3();
    function againstBody(b){
      const envelope=swung(b,pivot,0);
      gap(envelope,low,name+' vs vessel');
      gap(envelope,high,name+' vs upper body');
      assembly.union(envelope);
    }
    frames.forEach(againstBody);
    triangles(name,b=>{
      for(const frame of frames)gap(frame,b,name+' vs bogie');
      againstBody(b);
    });
    assemblies.push(assembly);
  }
  gap(...assemblies,'front vs rear');
  console.log('Lower bound on clearance (m)',minimum);
}
await clearance();
