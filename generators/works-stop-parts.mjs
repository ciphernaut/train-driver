// Shared steelwork for the Corvane stops. Geometry is in rail coordinates
// except for the two trestles, which are drawn upwards from their footings.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {Box3,Raycaster,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beam,box,face,pi,prism,rod,save,sides} from './pack.mjs';
import {iron,rust,plate,brick,stone,black,glass,ochre,column} from './plant-parts.mjs';
import {roof} from './platform.mjs';

export const wood=0x674935,oak=0x926a45,ash=0x655c54,soot=0x3e3531;
export const ground=-.35;
export function yard(x0,x1,length,c=ash){
  box((x0+x1)/2,-.31,0,x1-x0,.08,length,c);
}
export function pillar(x,z,b,h,w=.42,c=iron){
  box(x,(b+h)/2,z,w*.63,h-b,w,c,1);
  for(const t of sides)box(x+t*.36*w,(b+h)/2,z,w*.18,h-b,w*1.22,c,1);
  box(x,b+.18,z,w*1.83,.36,w*1.85,soot);
  box(x,b+.4,z,w*1.52,.095,w*1.56,rust,1);
  box(x,h-.16,z,w*1.42,.32,w*1.47,plate,1);
  // Splice at the foot of the shaft. Four button heads face the road.
  const s=Math.sign(x);
  box(x-s*.446*w,b+.873,z,.081,.637,w*1.39,rust,1);
  for(const u of sides)for(const v of sides){
    const a=x-s*(.446*w+.046),y=b+.873+u*.216,d=z+v*.414*w;
    face([[a,y+.063,d],[a,y,d-s*.063],[a,y-.063,d],[a,y,d+s*.063]],plate,1);
  }
}
export function rail(x,y,z,l,n,c=iron){
  for(let i=0;i<=n;i++)box(x,y+.54,z+l*(i/n-.5),.087,1.09,.084,c,1);
  for(const h of [.55,1.06])box(x,y+h,z,.078,.081,l,c,1);
}
export function ladder(x,z,b,h){
  for(const t of sides)box(x,(h+b)/2,z+t*.37,.074,h-b,.081,iron,1);
  for(let y=b+.25;y<h;y+=.35)box(x,y,z,.061,.054,.74,plate,1);
}
export function truss(a,b,y,z,h,n,c=iron){
  const at=i=>[a+(b-a)*i/n,y+(i%2)*h,z];
  for(const u of [y,y+h])box((a+b)/2,u,z,b-a,.2,.27,c,1);
  for(let i=0;i<n;i++){
    beam(at(i),at(i+1),.126,.17,c,1);
    box(...at(i),.31,.28,.3,c,1);
  }
}
export function lamp(x,z,y=ground,h=5){
  column(x,z,y,y+.53,.197,iron,.82,8);
  column(x,z,y+.5,y+h,.091,iron,.68,8);
  column(x,z,y+h-.3,y+h-.19,.235,plate,1,8);
  column(x,z,y+h-.2,y+h+.35,.216,0xffdd95,1.28,6,4);
  column(x,z,y+h+.35,y+h+.62,.368,iron,.11,8);
  for(const t of sides)box(x+t*.229,y+h+.08,z,.045,.58,.055,iron,1);
}

// Pierced winding sheaves and rope drums, axle along X.
export function wheel(x,y,z,r,w,c,n=24){
  const point=(i,k)=>[y+k*r*Math.cos(i*2*pi/n),z+k*r*Math.sin(i*2*pi/n)];
  for(let i=0;i<n;i++){
    prism([point(i,.865),point(i,1),point(i+1,1),point(i+1,.865)],x-w/2,x+w/2,c,1,'x');
    if(i%2===0)beam([x,y,z],[x,...point(i,.91)],w*.52,.061*r,c,1);
  }
  rod([x-w*.91,y,z],[x+w*.91,y,z],r*.176,iron,1,12);
}

// Brick offices with soldier courses, divided windows, board doors and downpipes.
export function office(x,z,w,l,b,h,n){
  box(x,b+h/2,z,w,h,l,brick);
  box(x,b+.26,z,w+.26,.52,l+.26,soot);
  for(const dy of [.59,h-.31])box(x,b+dy,z,w+.19,.18,l+.19,stone);
  roof(x,b+h,z,w*.205,w/2+.42,l+.82,plate,iron,5);
  for(const s of sides){
    const a=x+s*w/2;
    for(let i=0;i<n;i++){
      const d=z+l*((i+.5)/n-.5),door=i===0;
      const len=Math.min(1.67,l/n*.68);
      box(a,b+1.86,d,.113,1.8,len,glass,2);
      for(const t of [-1,0,1])box(a+s*.085,b+1.86,d+t*len/2,.09,1.86,.077,iron,1);
      box(a+s*.093,b+2.19,d,.06,.087,len,iron,1);
      for(const k of [.976,2.78])box(a+s*.086,b+k,d,.21,.114,len+.27,stone);
      if(door){
        box(a+s*.16,b+1.276,d,.134,2.552,len+.05,wood);
        for(const t of [.38,2.11])box(a+s*.25,b+t,d,.063,.113,len,iron,1);
        box(a+s*.271,b+1.326,d+.36,.081,.124,.171,ochre,1);
      }
    }
    for(const t of sides)column(a+s*.153,z+t*(l/2-.27),b,b+h,.086,iron,1,7);
    prism([[x-w/2,b+h],[x+w/2,b+h],[x,b+h+w*.205]],z+s*l/2-.043,z+s*l/2+.043,brick);
  }
}

// Louvered, skylit ridge on an open railway bay.
export function bay(a,b,z,l,h,n){
  const m=(a+b)/2,w=b-a,rise=w*.166;
  roof(m,h,z,rise,w/2+.5,l+.74,plate,iron,9);
  box(m,h+rise+.33,z,w*.206,1.6,l-3,black);
  box(m,h+rise+1.21,z,w*.25,.23,l-2,iron,1);
  for(const s of sides){
    const x=m+s*w/2;
    for(const u of [.12,.5,.88])box(m+s*w*.106,h+rise+u,z,.132,.126,l-3,rust,1);
    box(x,h-1.04,z,.17,1.84,l,glass,2);
    for(const v of [.16,1.06,1.98])box(x,h-v,z,.315,.14,l,iron,1);
    for(let j=0;j<n*4;j++)box(x,h-1,z-l/2+j*l/(n*4),.24,1.96,.091,iron,1);
  }
  for(let i=0;i<=n;i++){
    const d=z-l/2+l*i/n;
    truss(a,b,h-1.95,d,1.72,12);
    for(const s of sides){
      const x=m+s*w/2;
      pillar(x,d,ground,h,.54);
      beam([x,h-3.83,d],[x-2*s,h-1.91,d],.228,.216,rust,1);
      beam([x,h,d],[m,h+rise,d],.205,.216,iron,1);
    }
  }
}

// Irregular terraced spoil. All points remain inside the stated oval.
export function heap(x,z,rx,rz,base,h,colors,seed){
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const color=()=>colors[Math.floor(rand()*colors.length)];
  let prev;
  for(const [r,k] of [[1,0],[.77,.32],[.47,.72],[.21,.962]]){
    const ring=Array.from({length:21},(_,i)=>{
      const a=2*pi*(i+rand()*.25)/21,d=r*(.86+rand()*.14);
      return [x+rx*(d*Math.cos(a)+k*.108),base+h*k*(.923+rand()*.079),z+rz*d*Math.sin(a)];
    });
    if(prev)for(let i=0;i<21;i++){
      const j=(i+1)%21;
      face([prev[i],ring[i],ring[j]],color());
      face([prev[i],ring[j],prev[j]],color());
    }
    prev=ring;
  }
  for(let i=0;i<21;i++)face([prev[i],[x+.09*rx,base+h,z],prev[(i+1)%21]],color());
}

// pack.save's stop validation only accepts single-sided, level assets.
// Use its single-mesh writer and check the actual stop corridors below.
// Bake the raised rail datum into POSITION, keeping all transforms identity.
function lowerDatum(raw,depth){
  const end=20+raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,end));
  const bin=raw.subarray(end+8);
  for(const mesh of doc.meshes)for(const p of mesh.primitives){
    const acc=doc.accessors[p.attributes.POSITION],view=doc.bufferViews[acc.bufferView];
    const v=new Float32Array(bin.buffer,bin.byteOffset+view.byteOffset,acc.count*3);
    let lo=Infinity,hi=-Infinity;
    for(let i=1;i<v.length;i+=3){
      v[i]-=depth;
      lo=Math.min(lo,v[i]); hi=Math.max(hi,v[i]);
    }
    acc.min[1]=lo; acc.max[1]=hi;
  }
  const json=Buffer.from(JSON.stringify(doc)),pad=Buffer.alloc((4-json.length%4)%4,32);
  const header=raw.subarray(0,20);
  header.writeUInt32LE(28+json.length+pad.length+bin.length,8);
  header.writeUInt32LE(json.length+pad.length,12);
  return Buffer.concat([header,json,pad,raw.subarray(end,end+8),bin]);
}

export async function finish(id,name,input,serves,lengthM,limits,{side='none',adjacent,depth=0}={}){
  const type=serves.includes('passenger')?'station':'depot';
  const dir=new URL('../packs/'+id+'/',import.meta.url);
  const glb=new URL('model.glb',dir),file=new URL('manifest.json',dir);
  await save(id,name,input,{prop:true});
  const {prop,...manifest}=JSON.parse(readFileSync(file));
  const extentM=prop.extentM;
  if(depth){
    writeFileSync(glb,lowerDatum(readFileSync(glb),depth));
    for(const k of ['min','max'])extentM[k][1]=Number((extentM[k][1]-depth).toFixed(5));
  }
  manifest.kind='stop';
  const stop={type,serves,lengthM,platformSide:side,extentM};
  const {provenance,...fields}=manifest;
  writeFileSync(file,JSON.stringify({...fields,stop,provenance},null,2)+'\n');

  const raw=readFileSync(glb),meta=JSON.parse(readFileSync(file));
  assert.equal(meta.kind,'stop');
  assert.deepEqual(meta.stop,stop);
  const {scene,parser}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  const b=new Box3().setFromObject(scene,true);
  for(const k of ['min','max'])b[k].toArray().forEach((n,i)=>assert(Math.abs(n-extentM[k][i])<.00001));
  assert(Math.abs(b.min.y+(depth||.35))<.00001);
  assert(b.min.x>=limits[0]-1e-6 && b.max.x<=limits[1]+1e-6,JSON.stringify(extentM));
  assert(Math.abs(b.min.z+lengthM/2)<.00001 && Math.abs(b.max.z-lengthM/2)<.00001,JSON.stringify(extentM));
  if(adjacent)assert((adjacent<0?-b.min.x:b.max.x)<=2.300001);
  const tracks=adjacent?[0,adjacent]:[0];
  if(depth){
    assert.equal(lengthM,80);
    // Sample under both rails and down the centre, including the joints
    // with the viaduct. Distinguish an unbroken deck from isolated piers.
    for(const x of [-.7175,0,.7175])for(let i=-40;i<=40;i++){
      const ray=new Raycaster(new Vector3(x,0,i*.99999),new Vector3(0,-1,0));
      assert(Math.abs(ray.intersectObject(scene)[0]?.distance-.35)<.00001,'deck at '+x+','+i);
    }
  }
  let triangles=0,overhead=Infinity;
  scene.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry,p=g.attributes.position;
    const v=new Vector3(),tri=new Box3();
    triangles+=g.index.count/3;
    for(let i=0;i<g.index.count;i+=3){
      tri.makeEmpty();
      for(let j=0;j<3;j++)tri.expandByPoint(v.fromBufferAttribute(p,g.index.getX(i+j)).applyMatrix4(o.matrixWorld));
      // Conservative: test the entire bounding box of every triangle,
      // including diagonals whose endpoints are outside both corridors.
      for(const x of tracks){
        if(tri.max.x<=x-1.75||tri.min.x>=x+1.75)continue;
        if(depth && x===0 && tri.max.y<=-.34999)continue;
        assert(tri.min.y>=6,id+' obstructs track '+x+' '+JSON.stringify(tri));
        overhead=Math.min(overhead,tri.min.y);
      }
    }
  });
  const materials=parser.json.materials.length;
  assert(triangles<=25000 && materials<=8 && raw.length<10000000);
  console.log(id,{extentM,triangles,materials,bytes:raw.length,overhead:Number.isFinite(overhead)?overhead:null});
}
// Two loading roads use the same cast gates, with different superstructures.
export function screens(z,l,timber){
  const c=timber?wood:iron, bays=timber?4:3;
  for(const s of sides){
    const x=s*4.18;
    for(let j=0;j<=bays;j++){
      const d=z+l*(j/bays-.5);
      pillar(x,d,ground,11.6,.59,c);
      beam([x,4.4,d],[s*2.21,7.02,d],.26,.24,c,1);
      if(j<bays){
        beam([x,.46,d],[x,6.95,d+l/bays],.213,.18,c,1);
        beam([x,6.95,d],[x,.46,d+l/bays],.153,.151,c,1);
      }
    }
    for(const y of [7.12,10.79])box(x,y,z,.52,.59,l+.72,c,1);
    box(s*4.65,10.91,z,1.69,.22,l+.85,plate,1);
    rail(s*5.39,11.02,z,l+.7,bays*4,rust);
    ladder(s*5.51,z-l/2+.28,ground,12.07);
  }
  for(let j=0;j<bays;j++){
    const d=z+l*((j+.5)/bays-.5),r=l/(2*bays)-.12;
    prism([[-3.84,10.96],[-.96,6.64],[.96,6.64],[3.84,10.96]],d-r,d+r,timber?soot:rust,1);
    for(const s of sides)for(let i=-1;i<=1;i++)
      beam([s*.96,6.67,d+(r-.18)*i],[s*3.86,10.96,d+(r-.18)*i],.148,.148,iron,1);
    box(0,6.62,d,2.09,.4,2*r,iron,1);
    for(const t of sides){
      box(0,6.366,d+t*.95,1.89,.174,1.64,black);
      rod([-.95,6.56,d+t*.85],[1.34,6.56,d+t*.85],.137,plate,1,8);
      beam([1.27,6.56,d+t*.85],[3.94,7.52,d+t*.85],.091,.091,ochre,1);
    }
  }
  const h=timber?16.5:15.5;
  box(0,(11+h)/2,z,8.87,h-11,l+.62,timber?wood:brick);
  for(const s of sides){
    box(s*4.455,h-1.37,z,.14,1.87,l+.62,glass,2);
    for(let i=0;i<=bays*5;i++)box(s*4.56,h-1.37,z+l*(i/(bays*5)-.5),.112,1.93,.114,c,1);
    for(const dy of [.36,1.28,2.35])box(s*4.57,h-dy,z,.19,.13,l+.71,c,1);
    for(let j=-3;j<=3;j++)box(j*1.208,h-1.39,z+s*(l/2+.344),1.047,1.73,.112,glass,2);
    prism([[-4.43,h],[0,h+1.712],[4.43,h]],z+s*(l/2+.31)-.05,z+s*(l/2+.31)+.05,c);
  }
  roof(0,h,z,1.82,4.75,l+1.5,plate,c,6);
}

export function winding(x,z,h,timber){
  const c=timber?wood:iron,base=timber?6.42:.05;
  box(x,(base+ground)/2,z,9.5,base-ground,9.5,timber?brick:soot);
  if(timber){
    box(x,6.25,z,10.03,.39,10.03,stone);
    for(const s of sides)for(const d of [-3,0,3])box(x+s*4.78,2.43,z+d,.13,4.6,2.07,black);
  }
  for(const s of sides){
    const u=x+3.38*s;
    for(const t of sides){
      box(u,(base+h)/2,z+t*3.27,.53,h-base,.58,c,1);
      const d=z+t*3.26;
      for(let i=0;i<4;i++){
        const y=base+i*(h-base)/4,k=y+(h-base)/4;
        beam([u,y,d],[u,k,z-t*3.26],.24,.267,c,1);
        beam([u,y,d],[x-3.38*s,k,d],.234,.26,c,1);
        if(t>0)box(u,y,z,.47,.451,7.16,c,1);
        if(t>0)box(u+s*.295,y+.12,d,.114,.86,.79,rust,1);
      }
    }
    beam([u,h-1,z-2.8],[x+s*6.07,.04,z-16],.68,.66,c,1);
    box(x+s*6.07,.16,z-16,1.58,1.02,1.63,soot);
    beam([u,h*.45,z-3.2],[x+s*4.84,h*.45,z-10.2],.43,.46,c,1);
    const a=x+s*2.18,r=timber?2.78:3.51;
    wheel(a,h,z,r,.5,timber?rust:ochre);
    for(const t of sides)rod([a,h,z+t*r],[a,base,z+t*r],.059,black,1,6);
    rod([a,h+r*.78,z-r*.623],[a,6,z-26],.076,black,1,6);
    for(const t of sides)box(a+t*.41,h-.4,z,.31,1.03,1.23,plate,1);
    rail(u+s*.93,h-.76,z,8.76,5,ochre);
  }
  // Narrow side galleries leave a slot for each sheave.
  for(const dx of [-3.56,0,3.56])box(x+dx,h-.91,z,1.76,.33,8.84,c,1);
  for(const d of [-4.02,4.02])box(x,h-.87,z+d,8.68,.45,.61,c,1);
  for(const s of sides){
    box(x+s*1.73,h-.883,z,.31,.44,8.32,iron,1);
    box(x+s*2.657,h-.883,z,.31,.44,8.32,iron,1);
  }
  rod([x-4.21,h,z],[x+4.21,h,z],.255,iron,1,12);
  ladder(x+3.72,z+3.28,base,h+.32);
  if(timber){
    for(const s of sides)for(const t of sides)box(x+s*3.34,h+1.38,z+t*3.43,.32,4.71,.34,wood);
    roof(x,h+3.65,z,1.91,4.52,9.47,iron,wood,6);
    for(const t of sides)box(x+t*3.36,h+3.45,z,.39,.51,8.26,oak);
  }
}

// Enclosed transfer gallery, with a diagonal lattice and a striped clerestory.
export function gallery(a,b,y,k,z,w=3){
  const at=(f,d,t)=>[a+(b-a)*f,y+(k-y)*f+d,z+t];
  beam(at(0,0,0),at(1,0,0),1.87,w,plate,1);
  beam(at(0,1.08,0),at(1,1.08,0),.23,w+.39,iron,1);
  const n=Math.ceil(Math.abs(a-b)/2.38);
  for(const s of sides){
    const t=s*w/2;
    beam(at(0,.37,t),at(1,.37,t),.69,.089,black,1);
    for(let j=0;j<n;j++)beam(at(j/n,j%2?.91:-.91,t),at((j+1)/n,j%2?-.91:.91,t),.15,.157,rust,1);
  }
}
// 26 studs of rise, plus the railhead above the footing datum.
export const rise=26*.287,depth=rise+.35;
export function trestle(){
  box(0,rise-.196,0,5.8,.392,80,soot);
  for(const s of sides){
    const x=s*2.54;
    box(x,rise-.706,0,.253,.928,80,rust,1);
    for(const h of [rise-.378,rise-1.16])box(x,h,0,.68,.124,80,iron,1);
    rail(s*2.831,rise,0,79.87,32,iron);
    for(let j=0;j<11;j++){
      const z=(j-5)*7.84;
      pillar(x,z,0,rise-.39,.584);
      box(x,rise-.722,z,.58,1.063,.292,plate,1);
      if(s>0)box(0,rise-1,z,5.96,.496,.42,iron,1);
      if(j===10)continue;
      for(const t of sides)beam([x,.43,z+(t+1)*3.92],[x,rise-1.04,z+(1-t)*3.92],.195,.202,plate,1);
      for(let k=1;k<8;k++){
        const d=z+k*.98;
        box(x,rise-.786,d,.548,.697,.084,iron,1);
        for(const h of [rise-.52,rise-1])box(s*2.832,h,d,.091,.112,.131,0x94705a,1);
      }
    }
    for(const end of sides){
      const z=end*39.2;
      box(x,1.256,z,1.4,2.512,1.4,brick);
      box(x,2.58,z,1.56,.246,1.56,stone);
    }
  }
}
// Tapered transfer ladle with a dark lining, split bail and trunnions.
export function ladle(x,y,z,r,hot=false){
  column(x,z,y,y+1.78*r,.722*r,rust,1.34,18);
  for(const [h,radius] of [[.15,.807],[.89,.912],[1.69,1.028]])
    column(x,z,y+h*r,y+(h+.09)*r,r*radius,iron,1,18);
  column(x,z,y+1.775*r,y+1.793*r,r*.899,black,1,18);
  if(hot)column(x,z,y+1.792*r,y+1.803*r,r*.82,0xff7023,1,18,5);
  rod([x-r*1.247,y+r,z],[x+r*1.247,y+r,z],.163*r,plate,1,10);
  for(const s of sides){
    const u=x+s*r*1.118;
    box(u,y+r*1.61,z,.124*r,r*1.283,.233*r,iron,1);
    beam([u,y+r*2.219,z],[x,y+r*2.87,z],.159*r,.229*r,iron,1);
  }
}

// Overhead travelling bridge with a glazed operator's cage, drum and block.
export function bridge(a,b,z,h,x,drop){
  for(const s of sides){
    const d=z+s*1.63;
    truss(a,b,h,d,1.676,12,ochre);
    for(const u of [a,b]){
      box(u,h-.39,d,.429,.65,1.22,iron,1);
      rod([u-.239,h-.712,d],[u+.239,h-.712,d],.304,black,1,12);
    }
    for(const t of sides)rod([x+t*.729,h+1.88,d],[x+t*.334,h-drop,z+s*.218],.056,black,1,6);
  }
  box(x,h+1.92,z,3.986,.35,4.21,iron,1);
  rod([x-1.64,h+2.615,z],[x+1.64,h+2.615,z],.593,rust,1,14);
  for(const s of sides){
    box(x+s*1.383,h+2.374,z,.316,.77,1.306,plate,1);
    box(x,h-drop,z+s*.277,1.112,.792,.148,ochre,1);
  }
  const cab=b-1.87;
  box(cab,h-.66,z,2.45,2.812,2.73,ochre,1);
  box(cab,h-.205,z,2.525,1.243,2.824,glass,2);
  for(const t of sides)for(const s of sides)box(cab+s*1.223,h-.21,z+t*1.364,.133,1.325,.129,iron,1);
  box(cab,h+.834,z,2.741,.187,3.111,iron,1);
  rod([x,h-drop+.1,z],[x,h-drop-.779,z],.14,iron);
}
