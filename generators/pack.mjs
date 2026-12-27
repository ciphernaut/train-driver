// All dimensions are metres. Merge by finish within each independently moving part.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import { checkMoving, takeGlows } from '../src/drive.js';
import { glowTarget } from '../src/glows.js';
import { GAUGE_M, SLIDE_M } from '../src/gauge.js';

export const sides=[-1,1], pi=Math.PI;
const finishes=[
  ['Paint and masonry',0,.79],['Iron',.52,.48],['Glass',.23,.17],
  ['Bright metal',.68,.32],['Lamp glass',0,.34],['Molten',0,.6]
];
const V=(...a)=>new T.Vector3(...a);
const palette=new Map();
let parts=[], part;
// Translation is local to the named earlier node, or to the scene root.
export function node(name,translation=[0,0,0],parent){
  const ancestor=parent===undefined?null:parts.find(p=>p.name===parent);
  assert(parent===undefined||ancestor,'Unknown parent '+parent);
  parts.push(part={name,translation,ancestor,batches:new Map()});
}
node('fixed');
function surface(color,m){
  if(!part.batches.has(m)) part.batches.set(m,{data:[],indices:[],lookup:new Map()});
  const {data,indices,lookup}=part.batches.get(m);
  if(!palette.has(color))palette.set(color,new T.Color(color).toArray().map(c=>Math.round(c*65535)/65535));
  const rgb=palette.get(color);
  return (p,n)=>{
    const a=[...p,...n,...rgb].map(Math.fround), key=a.join(',');
    if(!lookup.has(key)){lookup.set(key,data.length/9);data.push(...a)}
    indices.push(lookup.get(key));
  }
}
export function face(points,c,m=0){
  const [a,b,d]=points.map(p=>V(...p)), n=b.sub(a).cross(d.sub(a)).normalize();
  assert(n.lengthSq()>.99,JSON.stringify(points));
  const put=surface(c,m);
  for(let i=2;i<points.length;i++)for(const j of [0,i-1,i])put(points[j],n);
}
const cube=new T.BoxGeometry(), shapes=new Map();
function shape(key,create){
  if(!shapes.has(key))shapes.set(key,create());
  return shapes.get(key);
}
function emit(g,center,size,q,c,m){
  const put=surface(c,m), offset=V(...center),scale=V(...size);
  const pos=g.attributes.position, norm=g.attributes.normal;
  const p=V(),n=V();
  for(const i of g.index.array){
    p.fromBufferAttribute(pos,i).multiply(scale).applyQuaternion(q).add(offset);
    n.fromBufferAttribute(norm,i).divide(scale).normalize().applyQuaternion(q);
    put(p,n);
  }
}
const rot=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
export function box(x,y,z,w,h,l,c,m=0,angles=[]){
  emit(cube,[x,y,z],[w,h,l],rot(...angles),c,m);
}
function span(a,b){
  const p=V(...a),d=V(...b).sub(p);
  return [p.addScaledVector(d,.5).toArray(),d.length(),new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize())];
}
export function beam(a,b,w,l,c,m=0){
  const [mid,h,q]=span(a,b);
  emit(cube,mid,[w,h,l],q,c,m);
}
export function rod(a,b,r,c,m=1,k=10,top=1){
  const [mid,h,q]=span(a,b);
  emit(shape('c'+k+','+top,()=>new T.CylinderGeometry(top,1,1,k)),mid,[r,h,r],q,c,m);
}
export function ball(x,y,z,w,h,l,c,m=1,k=10){
  emit(shape('s'+k,()=>new T.SphereGeometry(1,k,6)),[x,y,z],[w,h,l],rot(),c,m);
}
// Extrude a convex section in XY along Z, or in YZ along X.
export function prism(section,start,end,c,m=0,axis='z'){
  let pts=section.slice();
  const next=i=>pts[(i+1)%pts.length];
  if(pts.reduce((sum,[u,v],i)=>sum+u*next(i)[1]-v*next(i)[0],0)<0)pts.reverse();
  const point=([u,v],t)=>axis==='z'?[u,v,t]:[t,u,v];
  face(pts.map(p=>point(p,start)).reverse(),c,m);
  face(pts.map(p=>point(p,end)),c,m);
  pts.forEach((p,i)=>face([point(p,start),point(next(i),start),point(next(i),end),point(p,end)],c,m));
}
const round=n=>Math.round(n*1e5)/1e5;
const bounds=b=>({min:b.min.toArray().map(round),max:b.max.toArray().map(round)});
function encode(){
  const doc={asset:{version:'2.0',generator:'Train Driver procedural pack writer'},scene:0,
    scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[]};
  const chunks=[],used=new Map();
  let bytes=0;
  function accessor(array,type,count,extra={}){
    const bufferView=doc.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:array.byteLength})-1;
    chunks.push(Buffer.from(array.buffer)); bytes+=array.byteLength;
    return doc.accessors.push({bufferView,componentType:array instanceof Float32Array?5126:5125,type,count,...extra})-1;
  }
  for(const {name,translation,ancestor,batches} of parts){
    const primitives=[];
    for(const [m,{data,indices}] of batches){
      if(!used.has(m)){
        const [name,metallicFactor,roughnessFactor]=finishes[m];
        if(m===5)doc.extensionsUsed=['KHR_materials_emissive_strength'];
        used.set(m,doc.materials.push({name,pbrMetallicRoughness:{metallicFactor,roughnessFactor},
          ...(m===4?{emissiveFactor:[.42,.26,.1]}:m===5?{
            emissiveFactor:[1,.32,.04],extensions:{KHR_materials_emissive_strength:{emissiveStrength:1.5}}
          }:{})})-1);
      }
      const count=data.length/9,attributes={};
      for(const [j,key] of ['POSITION','NORMAL','COLOR_0'].entries()){
        const arr=new Float32Array(count*3);
        for(let i=0;i<count;i++)for(let t=0;t<3;t++)arr[i*3+t]=data[i*9+j*3+t];
        const b=new T.Box3().setFromArray(arr);
        attributes[key]=accessor(arr,'VEC3',count,j?{}:{min:b.min.toArray(),max:b.max.toArray()});
      }
      primitives.push({attributes,indices:accessor(new Uint32Array(indices),'SCALAR',indices.length),material:used.get(m)});
    }
    const mesh=doc.meshes.push({primitives})-1;
    const index=doc.nodes.push({name,translation,mesh})-1;
    if(ancestor)(doc.nodes[parts.indexOf(ancestor)].children??=[]).push(index);
    else doc.scenes[0].nodes.push(index);
  }
  doc.buffers.push({byteLength:bytes});
  const json=Buffer.from(JSON.stringify(doc)), pad=Buffer.alloc((4-json.length%4)%4,32);
  const words=(...a)=>Buffer.from(new Uint32Array(a).buffer),size=json.length+pad.length;
  return Buffer.concat([words(0x46546c67,2,28+size+bytes,size,0x4e4f534a),json,pad,words(bytes,0x004e4942),...chunks]);
}
export function axleTruck(name,frame,...wheels){
  wheels.sort((a,b)=>b.zM-a.zM);
  return {name,restsOnZM:[wheels[0].zM,wheels.at(-1).zM],nodes:[frame,...wheels.map(w=>w.node)]};
}

// Machine parts: nodes that spin, rock or slide with the engine's machine state (revs, draught
// or throttle) rather than with the wheels. Whatever checkMoving refuses, the pack check
// refuses, and `moving`, when the manifest has it, is a list; a moving node must also be a
// direct child of the root, unturned and unscaled. Glows are checked the same way: whatever
// takeGlows refuses is refused, and each entry must name a direct child of the root carrying
// meshes whose materials have an emissive property (glowTarget in src/glows.js).
export function checkExtras(scene, meta) {
  const wrong = checkMoving(meta.moving === undefined ? [] : meta.moving, packTaken(meta));
  assert(!wrong.length, wrong.join('; '));
  for (const p of meta.moving || []) {
    const child = scene.children.find(o => o.name === p.node);
    if (!child) assert(false, 'Moving node ' + p.node + ' is not a direct child of the root');
    assert.deepEqual(child.quaternion.toArray(), [0, 0, 0, 1], 'Moving node ' + p.node + ' is turned');
    assert.deepEqual(child.scale.toArray(), [1, 1, 1], 'Moving node ' + p.node + ' is scaled');
  }
  const checked = takeGlows(meta.glows === undefined ? [] : meta.glows);
  assert(!checked.problems.length, checked.problems.join('; '));
  const glowKeys = ['node', 'by', 'colour', 'above', 'halo'];
  for (const g of checked.glows) {
    for (const key of Object.keys(g)) {
      assert(glowKeys.includes(key), `Glow ${g.node} has unknown key "${key}"`);
    }
    const { problem } = glowTarget(scene, g);
    assert(!problem, problem);
  }
  // A head lamp (where its beam leaves, its colour, how far it reaches, a carbon arc or not) and seats (for people, later).
  if (meta.headlamp !== undefined) {
    const h = meta.headlamp;
    assert(h && typeof h === 'object' && Array.isArray(h.at) && h.at.length === 3 && h.at.every(Number.isFinite), 'headlamp.at must be [x, y, z]');
    assert(h.colour === undefined || /^#[0-9a-fA-F]{6}$/.test(h.colour), 'headlamp.colour must be #rrggbb');
    assert(h.reachM === undefined || (Number.isFinite(h.reachM) && h.reachM > 0 && h.reachM <= 300), 'headlamp.reachM must be between 0 and 300');
    assert(h.arc === undefined || h.arc === true || h.arc === false, 'headlamp.arc must be true or false');
    for (const key of Object.keys(h)) assert(['at', 'colour', 'reachM', 'arc'].includes(key), 'headlamp has unknown key "' + key + '"');
  }
  if (meta.seats !== undefined) {
    assert(Array.isArray(meta.seats), 'seats must be a list');
    meta.seats.forEach((s, i) => {
      assert(s && typeof s === 'object' && Array.isArray(s.at) && s.at.length === 3 && s.at.every(Number.isFinite), 'seat ' + i + ': at must be [x, y, z]');
      assert(Number.isFinite(s.faceDeg), 'seat ' + i + ': faceDeg must be a number');
      assert(s.role === 'driver' || s.role === 'passenger', 'seat ' + i + ': role must be driver or passenger');
      for (const key of Object.keys(s)) assert(['at', 'faceDeg', 'role'].includes(key), 'seat ' + i + ' has unknown key "' + key + '"');
    });
    assert(meta.seats.filter(s => s.role === 'driver').length <= 1, 'one driver\'s seat at most');
  }
  for (const key of ['couples', 'tyres']) {
    assert(meta[key] === undefined || meta[key] === true || meta[key] === false, key + ' must be true or false');
  }
}

// Every node the manifest names as a wheelset, rod, crosshead, link, crane part, tipping pot or
// gauge part: a machine part may not be one of them.
export function packTaken(meta) {
  return [
    ...(meta.wheelsets || []).map(w => w.node),
    ...(meta.rods || []).flatMap(r => [r.node, r.crosshead, r.link]),
    ...(meta.crane ? [meta.crane.slew, meta.crane.jib] : []),
    ...(meta.tip ? [meta.tip.node] : []),
    ...(Array.isArray(meta.gaugeParts) ? meta.gaugeParts.map(p => p?.node) : []),
  ].filter(Boolean);
}

export function checkTrucks(scene,{restsOnZM,trucks=[],wheelsets}){
  function checkSpan(span){
    assert(span.length===2&&span.every(Number.isFinite)&&span[0]>=span[1],'Expected front and rear Z');
  }
  if(restsOnZM)checkSpan(restsOnZM);
  // A jackshaft (a wheelset with `jackshaft: true` and `axleYM`) carries no rail wheels: it may
  // be in no truck and stand at neither end of any support span. Rejected here, before the rail
  // axle loops below leave the shafts out of them.
  const shafts=wheelsets.filter(w=>w.jackshaft===true);
  for(const w of shafts)for(const truck of trucks){
    assert(!truck.nodes.includes(w.node),'Jackshaft '+w.node+' may not be in a truck');
    for(const z of truck.restsOnZM)assert(z!==w.zM,'Jackshaft '+w.node+' may not be an end of restsOnZM');
  }
  for(const w of shafts)if(restsOnZM)for(const z of restsOnZM)
    assert(z!==w.zM,'Jackshaft '+w.node+' may not be an end of restsOnZM');
  const owners=new Map();
  for(const truck of trucks){
    checkSpan(truck.restsOnZM);
    assert(truck.nodes.length);
    for(const name of truck.nodes){
      const child=scene.children.find(o=>o.name===name);
      assert(child && !owners.has(name),'Missing or repeated truck node '+name);
      assert.deepEqual(child.quaternion.toArray(),[0,0,0,1]);
      assert.deepEqual(child.scale.toArray(),[1,1,1]);
      owners.set(name,truck);
    }
  }
  const rails=wheelsets.filter(w=>w.jackshaft!==true);
  for(const truck of trucks){
    const [front,rear]=truck.restsOnZM;
    // A tender spans its bogie centres. The bogies own the axles inside that span.
    const onBogie=z=>trucks.some(other=>other!==truck &&
      Math.abs((other.restsOnZM[0]+other.restsOnZM[1])/2-z)<1e-6 &&
      wheelsets.some(w=>owners.get(w.node)===other));
    const body=front!==rear && onBogie(front) && onBogie(rear);
    if(!body)for(const z of truck.restsOnZM)assert(rails.some(w=>w.zM===z),truck.name);
    for(const {node,zM} of rails)
      assert.equal(owners.get(node)===truck,!body && rear<=zM && zM<=front,truck.name+' / '+node);
  }
  if(restsOnZM)for(const {node,zM} of rails)
    assert(owners.has(node)||(zM<=restsOnZM[0]&&zM>=restsOnZM[1]),'Unassigned axle '+node);
}

// Wheelsets (see "Wheels and rods" in the instructions): a rail wheelset's node stands on its
// axle at [0, radiusM, zM] and its mesh meets the rails at the tyre and rail-head lines. A
// jackshaft (`jackshaft: true`) carries no rail wheels: it stands off the rails, clear of them
// at any angle, and turns with the rail wheels it is coupled to (so it shares their radiusM).
// `inM`: how far in from standard gauge the wheels have been moved (a pack with `gaugesM`).
export function checkWheelsets(scene,meta,inM=0){
  const wheels=meta.wheelsets,seen=new Set();
  for(const w of wheels){
    assert(!seen.has(w.node),'Wheelset node '+w.node+' is listed twice');
    seen.add(w.node);
  }
  for(const w of wheels)if(w.jackshaft!==undefined)
    assert(w.jackshaft===true||w.jackshaft===false,'Jackshaft flag must be true or false on '+w.node);
  for(const {node,zM,radiusM} of wheels.filter(w=>w.jackshaft!==true)){
    const wheel=scene.getObjectByName(node);
    assert.deepEqual(wheel.position.toArray(),[0,radiusM,zM],
      'Wheelset '+node+' stands at ['+wheel.position.toArray()+'], not at [0, radiusM, zM]');
    const contacts=new Set();
    if(meta.gaugesM)eachPoint(wheel,wheel,p=>{if(Math.abs(p.y+radiusM)<1e-6)contacts.add(round(p.x))});
    else wheel.traverse(o=>{
      if(!o.isMesh)return;
      const p=o.geometry.attributes.position;
      for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)+radiusM)<1e-6)contacts.add(round(p.getX(i)));
    });
    for(const s of sides)for(const x of [.665,.77])assert(contacts.has(s*round(x-inM)),
      node+' has no tyre at X = '+s*round(x-inM)+(inM?', its wheels moved in':''));
  }
  const v=new T.Vector3();
  for(const w of wheels)if(w.jackshaft===true){
    assert(Number.isFinite(w.radiusM)&&w.radiusM>0,'Jackshaft radiusM must be finite and positive on '+w.node);
    assert(wheels.some(r=>r.jackshaft!==true&&r.node!==w.node&&r.radiusM===w.radiusM),
      'Jackshaft '+w.node+' must share a rail wheelset\'s radiusM');
    assert(Number.isFinite(w.axleYM),'Jackshaft axleYM must be a number on '+w.node);
    const child=scene.children.find(o=>o.name===w.node);
    assert(child,'Jackshaft '+w.node+' is not a direct child of the root');
    assert.deepEqual(child.quaternion.toArray(),[0,0,0,1],'Jackshaft '+w.node+' is turned');
    assert.deepEqual(child.scale.toArray(),[1,1,1],'Jackshaft '+w.node+' is scaled');
    assert.deepEqual(child.position.toArray(),[0,w.axleYM,w.zM],
      'Jackshaft '+w.node+' stands at [0, axleYM, zM]');
    scene.updateMatrixWorld(true);
    let vertices=0;
    child.traverse(o=>{
      if(!o.isMesh)return;
      const p=o.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        vertices++;
        // Nothing of the shaft comes below Y = 0.1 at any angle: its farthest point from the
        // axis is that far under the axleYM line. 1e-6 m allowed for rounding.
        v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
        assert(w.axleYM-Math.hypot(v.y-w.axleYM,v.z-w.zM)>=0.1-1e-6,
          'Jackshaft '+w.node+' would come below Y = 0.1');
      }
    });
    assert(vertices>0,'Jackshaft '+w.node+' has no mesh');
  }
}

// Only a wheel's flange comes below the rail top, 0.03 m at most, inside its rail.
function checkFlanges(scene,inM){
  eachPoint(scene,scene,(p,o)=>{
    if(p.y< -1e-6)assert(p.y>=-.030001&&Math.abs(Math.abs(p.x)-(.65-inM))<.025&&o.parent.name.startsWith('wheelset_'),
      (o.name||'A mesh')+' comes below the rail top at '+p.toArray().map(round)+(inM?', its wheels moved in':''));
  });
}

// Every vertex of the meshes under `node` (its own too), in the axes of `frame`.
function eachPoint(node,frame,visit){
  node.updateWorldMatrix(true,true);
  const back=frame.matrixWorld.clone().invert(),m=new T.Matrix4(),v=V();
  node.traverse(o=>{
    if(!o.isMesh)return;
    m.multiplyMatrices(back,o.matrixWorld);
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i++)visit(v.fromBufferAttribute(p,i).applyMatrix4(m),o);
  });
}

// A vehicle that changes gauge (see "Wheels that change gauge" in the instructions). Checks how it
// is put together and returns what the engine moves in for narrow gauge: [{ node, hand }], `hand`
// +1 for a part on the +X side, which moves towards -X. Nothing, for a pack without `gaugesM`.
function gaugeSliders(scene,meta){
  if(meta.gaugesM===undefined){
    assert(meta.gaugeParts===undefined,'gaugeParts need gaugesM');
    return [];
  }
  assert(Array.isArray(meta.gaugesM)&&meta.gaugesM.length===2&&meta.gaugesM[0]===GAUGE_M.standard&&meta.gaugesM[1]===GAUGE_M.narrow,
    'gaugesM must be ['+GAUGE_M.standard+', '+GAUGE_M.narrow+']');
  assert(meta.gaugeM===GAUGE_M.standard,'gaugeM must be '+GAUGE_M.standard+': a vehicle that changes gauge is built at standard');
  assert(!meta.rods?.length,'A vehicle that changes gauge has no rods: they would not follow its wheels');
  const asBuilt=(o,what)=>{
    assert.deepEqual(o.quaternion.toArray(),[0,0,0,1],what+' is turned');
    assert.deepEqual(o.scale.toArray(),[1,1,1],what+' is scaled');
  };
  const sliders=[];
  for(const {node,radiusM,jackshaft} of meta.wheelsets){
    assert(!jackshaft,node+' is a jackshaft: a vehicle that changes gauge has none');
    const axle=scene.children.find(o=>o.name===node);
    assert(axle,'Wheelset '+node+' is not a direct child of the root');
    asBuilt(axle,'Wheelset '+node);
    const wheels=[1,-1].map(hand=>{
      const name=node+(hand>0?'_l':'_r'),wheel=axle.children.find(o=>o.name===name);
      assert(wheel,'Wheelset '+node+' has no child '+name);
      asBuilt(wheel,name);
      let n=0;
      eachPoint(wheel,axle,p=>{
        n++;
        assert(hand*p.x>SLIDE_M,name+' must lie wholly on the '+(hand>0?'+X':'-X')+' side, more than '+SLIDE_M+' m from the middle');
      });
      assert(n,name+' has no mesh');
      sliders.push({node:wheel,hand});
      return wheel;
    });
    // What is left is the axle, which does not slide. (The loader may make a child mesh of each of its finishes.)
    let n=0;
    const clear=p=>{
      n++;
      assert(Math.hypot(p.y,p.z)<=radiusM-.1+1e-6,node+': its axle comes within 0.1 m of the rail top: a wheel belongs in '+node+'_l or '+node+'_r');
    };
    for(const o of axle.children)if(!wheels.includes(o)){
      assert(o.isMesh&&!o.children.length,'Wheelset '+node+' has a child '+o.name+' besides its two wheels');
      eachPoint(o,axle,clear);
    }
    if(axle.isMesh){
      const p=axle.geometry.attributes.position,v=V();
      for(let i=0;i<p.count;i++)clear(v.fromBufferAttribute(p,i));
    }
    assert(n,'Wheelset '+node+' has no axle of its own between its wheels');
  }
  const parts=meta.gaugeParts??[],taken=packTaken({...meta,gaugeParts:[]}),seen=new Set();
  assert(Array.isArray(parts),'gaugeParts is not a list');
  parts.forEach((part,i)=>{
    assert(part&&typeof part.node==='string'&&part.node,'Gauge part #'+i+' names no node');
    const {node,side,zM}=part,what='Gauge part '+node;
    for(const key of Object.keys(part))assert(['node','side','zM'].includes(key),what+' has unknown key "'+key+'"');
    assert(!taken.includes(node),what+' is already a wheelset, a crane part or a tipping pot');
    assert(!seen.has(node),what+' is listed twice');
    seen.add(node);
    const child=scene.children.find(o=>o.name===node);
    assert(child,what+' is not a direct child of the root');
    asBuilt(child,what);
    assert(side==='l'||side==='r',what+': side must be "l" (+X) or "r" (-X)');
    assert(Number.isFinite(zM)&&Math.abs(zM)<=meta.lengthM/2,what+': zM must be a place along the vehicle');
    const hand=side==='l'?1:-1,box=new T.Box3();
    eachPoint(child,scene,p=>box.expandByPoint(p));
    assert(!box.isEmpty(),what+' has no mesh');
    assert(hand*(box.min.x+box.max.x)>0,what+' is not on the side it says ("l" is +X)');
    sliders.push({node:child,hand});
  });
  return sliders;
}

// The wheels on the rails, and nothing else below them: as built, and for a vehicle that changes
// gauge again with everything that slides moved in, as the engine moves it. Leaves the model as built.
export function checkOnRails(scene,meta){
  const sliders=gaugeSliders(scene,meta),rest=sliders.map(({node})=>node.position.x);
  try{
    for(const inM of meta.gaugesM?[0,SLIDE_M]:[0]){
      sliders.forEach(({node,hand},i)=>{node.position.x=rest[i]-hand*inM});
      checkWheelsets(scene,meta,inM);
      checkFlanges(scene,inM);
    }
  }finally{
    sliders.forEach(({node},i)=>{node.position.x=rest[i]});
    scene.updateMatrixWorld(true);
  }
}

// The schema version a manifest gets: 1.5.0 a vehicle that changes gauge; 1.4.0 a machine part
// moved by the pile, the rods or the spin, or glows (present even if empty); 1.3.0 adds a jackshaft or a machine part moved by steam;
// 1.2.0 the other machine parts; 1.1.0 rods, trucks and exhausts; 1.0.0 the rest.
export function pickSchemaVersion(train,details){
  const wheelsets=details.wheelsets||[],moving=details.moving||[];
  if(train&&details.gaugesM!==undefined)return '1.5.0';
  if(train&&(details.glows!==undefined||moving.some(p=>p.by==='pile'||p.by==='rods'||p.by==='spin')))return '1.4.0';
  if(train&&(wheelsets.some(w=>w.jackshaft===true)||moving.some(p=>p.by==='steam')))return '1.3.0';
  return train&&(details.moving!==undefined||details.couples!==undefined||details.tyres!==undefined)
    ?'1.2.0':details.restsOnZM||details.trucks||details.exhausts?'1.1.0':'1.0.0';
}

// A scenery library holds 60,000 triangles at most. A world that adds props of its own to another
// world's library (scene-thornfield.mjs) may raise that by what it adds, and must say so here.
let sceneCap=60000;
export const sceneBudget=n=>{sceneCap=n};
export async function save(id,displayName,input,details){
  // `details.prop`: a plant or other big thing stood in a scene as a pack of its own (kind "prop").
  const train=!!details.role,kind=train?'train':details.layout?'scene':details.prop?'prop':'stop';
  const dir=new URL('../packs/'+id+'/',import.meta.url);
  mkdirSync(dir,{recursive:true});
  const file=new URL('model.glb',dir),manifest=new URL('manifest.json',dir);
  const extent=new T.Box3();
  for(const p of parts){
    const offset=V(...p.translation);
    for(let a=p.ancestor;a;a=a.ancestor)offset.add(V(...a.translation));
    for(const {data} of p.batches.values())
      for(let i=0;i<data.length;i+=9)extent.expandByPoint(V().fromArray(data,i).add(offset));
  }
  if(kind==='stop')details.extentM=bounds(extent);
  if(kind==='prop'){
    // Stands on the ground (it may reach 0.5 m below), its footprint about its own origin.
    assert(extent.min.y>=-.500001&&extent.min.y<=0,'a prop stands on the ground');
    const {prop,...rest}=details;
    details={lengthM:round(extent.max.z-extent.min.z),widthM:round(extent.max.x-extent.min.x),heightM:round(extent.max.y),
      extentM:bounds(extent),...rest};
  }
  if(kind==='scene'){
    // A scenery library has no shared 'fixed' mesh. Heights include the buried footing.
    if(!parts[0].batches.size)parts.shift();
    details.props=parts.map(({name,batches})=>{
      let lo=Infinity,hi=-Infinity;
      for(const {data} of batches.values())for(let i=1;i<data.length;i+=9){
        lo=Math.min(lo,data[i]); hi=Math.max(hi,data[i]);
      }
      return {node:name,heightM:round(hi-lo)};
    });
  }
  writeFileSync(file,encode());
  const schemaVersion=pickSchemaVersion(train,details);
  writeFileSync(manifest,JSON.stringify({schemaVersion,id,kind,displayName,style:'authored',units:'m',
    coordinates:{up:'+Y',forward:'+Z',handedness:'right'},files:{model:'model.glb'},[kind]:details,
    provenance:{sourceType:'generated',generator:'generators/'+id+'.mjs',input}},null,2)+'\n');
  const raw=readFileSync(file),meta=JSON.parse(readFileSync(manifest))[kind];
  const {scene,parser}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  const b=new T.Box3().setFromObject(scene,true),materials=parser.json.materials.length;
  let triangles=0;
  scene.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry,p=g.attributes.position,v=V();
    triangles+=g.index.count/3;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      assert(Number.isFinite(v.lengthSq()));
      if(kind==='stop')assert(v.y>=-.350001 && (meta.platformSide==='left'?v.x:-v.x)>=1.75);
    }
  });
  assert(triangles<=(train?80000:kind==='prop'?40000:sceneCap)&&(!train||triangles>=15000)&&materials<=8&&raw.length<10000000);
  if(train){
    checkTrucks(scene,meta);
    checkExtras(scene,meta);
    checkOnRails(scene,meta);
    assert(b.max.x<=1.55&&b.min.x>=-1.55&&b.max.y<=4.6);
    assert.deepEqual(bounds(b),{min:[-meta.widthM/2,-.025,-meta.lengthM/2],max:[meta.widthM/2,meta.heightM,meta.lengthM/2]});
  }else if(kind==='stop'){
    assert.deepEqual(bounds(b),meta.extentM);
    assert.equal(round(b.max.z-b.min.z),meta.lengthM);
    assert.equal(round(b.min.y),-.35);
  }else if(kind==='prop'){
    assert.deepEqual(bounds(b),meta.extentM);
  }else{
    assert.equal(parser.json.nodes.length,meta.props.length);
    assert.deepEqual(scene.children.map(o=>o.name),meta.props.map(p=>p.node));
    assert.equal(new Set(meta.props.map(p=>p.node)).size,meta.props.length);
    const repeated=new Set([...meta.scatter.flatMap(r=>r.props),...meta.along.map(r=>r.prop)]);
    const costs=new Map();
    for(const {node,heightM} of meta.props){
      const prop=scene.getObjectByName(node);
      assert.deepEqual(prop.quaternion.toArray(),[0,0,0,1]);
      assert.deepEqual(prop.scale.toArray(),[1,1,1]);
      assert.deepEqual(prop.position.toArray(),[0,0,0]);
      const box=new T.Box3().setFromObject(prop,true), finishes=new Set();
      assert(box.min.y>=-.5&&box.min.y<=0&&Math.abs(box.max.y-box.min.y-heightM)<.01,node);
      let count=0;
      prop.traverse(o=>{
        if(o.isMesh){count+=o.geometry.index.count/3; finishes.add(o.material)}
      });
      assert(count>0&&count<=(repeated.has(node)?600:6000),node);
      if(repeated.has(node))assert(finishes.size<=2,node);
      costs.set(node,count);
    }
    for(const name of [...repeated,...meta.place.map(r=>r.prop)])assert(costs.has(name),name);
    console.log(id,{triangles,materials,bytes:raw.length});
    return {scene,meta,costs};
  }
  console.log(id,{triangles,materials,bytes:raw.length,...bounds(b)});
}
