import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {box,beam,rod,prism,save,sides} from './pack.mjs';

export const iron=0x34383a, rust=0x834d39, plate=0x576364, brick=0x904735,
  stone=0xb99975, black=0x191c20, glass=0x65838a, ochre=0xc18438;
export function column(x,z,y,h,r,c=iron,t=1,n=12,m=1){
  rod([x,y,z],[x,h,z],r,c,m,n,t);
}
export function chimney(x,z,h,r){
  box(x,3,z,2.2*r,6,2.2*r,brick);
  column(x,z,5,h-.8,r,brick,.56,16,0);
  for(const y of [7,h*.53,h-4,h-2,h-.8])
    column(x,z,y,y+.55,r*(1.08-.44*(y-5)/(h-5)),y===h-2?stone:iron,1,16);
  column(x,z,h-.3,h,r*.53,black);
}
export function smoke(x,y,z,shade=.31,sizeM=2,perSecond=1){
  return {at:[x,y,z],shade,sizeM,perSecond};
}

// No railway runs inside these footprints. Check both sides from the placement origin.
export async function finish(id,name,input,w,l,h=Infinity,moving=[],smoke=[],vents=[]){
  assert(moving.length<=4 && smoke.length<=3 && vents.length<=4);
  await save(id,name,input,{prop:true,moving,smoke,vents});
  const read=file=>readFileSync(new URL('../packs/'+id+'/'+file,import.meta.url));
  const raw=read('model.glb'), p=JSON.parse(read('manifest.json')).prop;
  const {scene,parser}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  const b=new Box3().setFromObject(scene,true);
  const near=(a,b)=>assert(Math.abs(a-b)<.0001);
  for(const end of ['min','max']) b[end].toArray().forEach((v,i)=>near(v,p.extentM[end][i]));
  near(b.min.y,0); near(b.max.y,p.heightM);
  near(b.max.x-b.min.x,p.widthM); near(b.max.z-b.min.z,p.lengthM);
  near(b.min.x,-b.max.x); near(b.min.z,-b.max.z);
  assert(b.max.x<=w/2 && b.max.z<=l/2 && b.max.y<=h);
  for(const spec of moving){
    const part=scene.getObjectByName(spec.node);
    assert(part && part.quaternion.w===1 && part.scale.toArray().every(v=>v===1));
    const swept=new Box3().setFromObject(part,true);
    if(spec.kind==='slide'){
      swept.min[spec.axis]-=Math.abs(spec.swing);
      swept.max[spec.axis]+=Math.abs(spec.swing);
    }
    if(spec.kind==='spin'){
      assert.equal(spec.axis,'x');
      let radius=0;
      part.traverse(o=>{
        if(!o.isMesh) return;
        const v=o.geometry.attributes.position;
        for(let i=0;i<v.count;i++) radius=Math.max(radius,Math.hypot(v.getY(i),v.getZ(i)));
      });
      for(const axis of ['y','z']){
        swept.min[axis]=part.position[axis]-radius;
        swept.max[axis]=part.position[axis]+radius;
      }
    }
    assert(b.containsBox(swept));
  }
  let triangles=0;
  scene.traverse(o=>{if(o.isMesh) triangles+=o.geometry.index.count/3});
  const materials=parser.json.materials.length;
  assert(triangles<=40000 && materials<=8 && raw.length<10000000);
  console.log(id,p.lengthM,p.widthM,p.heightM,triangles,materials);
}

// Framed shed with continuous ridge ventilator, glazing and recessed loading bays.
export function hall(x,z,w,l,h,bays,doors=false){
  const a=z-l/2,b=z+l/2,r=w/2,d=l/bays;
  if(!doors) box(x,h/2+.1,z,w-.6,h-.2,l,brick);
  else {
    box(x,h*.78,z,w-.6,h*.44,l,brick);
    box(x+2,h*.28,z,w-4.6,h*.56,l,black);
    for(let i=0;i<bays;i++) if(i%3!==1)
      box(x-r+2.3,h*.28,a+d*(i+.5),4,h*.56,d,brick);
  }
  prism([[x-r-.5,h],[x+r+.5,h],[x,h+w*.16]],a-.4,b+.4,plate,1);
  box(x,h+w*.15,z,w*.27,w*.12,l-3,glass,2);
  box(x,h+w*.215,z,w*.32,.45,l-2,iron,1);
  for(const s of sides){
    const u=x+s*r;
    for(let i=0;i<=bays;i++){
      const v=a+d*i;
      box(u,h/2,v,.75,h,.56,iron,1);
      beam([u,h,v],[x,h+w*.16,v],.24,.25,iron,1);
      if(i===bays) continue;
      const mid=v+d/2;
      box(u,h*.77,mid,.68,h*.24,d-.65,glass,2);
      for(const k of [-1,0,1]) box(u,h*.77,mid+d*k/4,.79,h*.25,.14,iron,1);
      if(doors && s<0 && i%3===1){
        box(u-.65,h*.57,mid,2,.38,d,plate,1);
      }
    }
    for(const y of [h*.63,h*.92]) box(u,y,z,.85,.36,l,iron,1);
    const end=z+s*l/2;
    box(x,h*.76,end,w*.81,h*.22,.28,glass,2);
    for(let i=-4;i<=4;i++) box(x+w*i/10,h*.78,end,.27,h*.44,.42,iron,1);
    box(x,h*.27,end,w*.48,h*.54,.45,black);
    box(x,h*.55,end,w*.55,.45,1.6,iron,1);
  }
}

export function gantry(x,z,w,l,h){
  for(const s of sides){
    const u=x+s*w/2;
    box(u,h,z,1,1.3,l,iron,1);
    for(let i=-2;i<=2;i++){
      const v=z+i*(l-2)/4;
      box(u,h/2,v,.8,h,.8,plate,1);
      for(const t of sides) beam([u,h-4,v],[u,h,v+t*3],.44,.44,iron,1);
    }
    for(const y of [h+1,h+4]) box(x,y,z+s*2,w+2,.6,.5,ochre,1);
    for(let j=0;j<10;j++){
      const p=k=>[x-w/2+w*k/10,h+1+3*(k%2),z+s*2];
      beam(p(j),p(j+1),.38,.38,ochre,1);
    }
  }
  box(x,h+4.6,z,5,1,5,iron,1);
  box(x-1,h+6,z,3,2.7,3,ochre,1);
  box(x-1,h+6.5,z,3.1,1.1,3.1,black);
  for(const s of sides) rod([x,h+4,z+s],[x,h-5,z+s*.35],.09,black);
  box(x,h-5,z,1,1,1,ochre,1);
}
