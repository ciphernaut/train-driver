// Hollin Mill. The gate looks along +Z, the engine window across the lodge walk to +X.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {box,beam,rod,prism,face,ball,node,save,sides,pi} from './pack.mjs';
import {iron,plate,brick,stone,black,glass,ochre,column,hall,smoke} from './plant-parts.mjs';

const red=0xa54f37, oxblood=0x74372c, slate=0x434c58, buff=0xd3ba91, green=0x28534d,
  timber=0x805535, rope=0x967144, cream=0xeadcc1, soot=0x433934;
const id='plant-cotton-mill';
box(0,-.15,0,72,.5,94,0x615c55);

// Two quads per light. Wall coordinates run to the viewer's right on each elevation.
function elevation(x,z,nx,nz){
  return (u,y,w,h,d,c,m=0)=>{
    const p=(a,b)=>[x+nx*d+nz*a,b,z+nz*d-nx*a];
    face([p(u-w/2,y-h/2),p(u+w/2,y-h/2),p(u+w/2,y+h/2),p(u-w/2,y+h/2)],c,m);
  };
}
function light(wall,u,y,w=1.95,h=2.82,tint=glass){
  wall(u,y,w+.26,h+.26,.035,soot);
  wall(u,y,w,h,.065,tint,2);
}
function door(x,z,w,h){
  box(x,.1+h/2,z,w,h,.18,green);
  for(const s of sides){
    box(x+s*(w/2+.12),.1+h/2,z,.24,h,.32,stone);
    for(const f of [.2,.78]) box(x+s*w/4,.1+f*h,z+.11,w*.46,.1,.06,iron,1);
    beam([x+s*.08,.1+h*.22,z+.11],[x+s*w*.46,.1+h*.76,z+.11],.1,.06,plate,1);
  }
  box(x,.1+h/2,z+.12,.06,h,.07,black);
  box(x,h+.23,z,w+.8,.27,.42,buff);
}

// Spinning rooms. Recessed spandrels between projecting brick piers, pale sill bands,
// paired end windows flanking the hoist doors and a narrow roof behind the coping.
box(-.5,10.5,-8,17,21,58,brick);
prism([[-8.96,20.95],[7.96,20.95],[-.5,22.35]],-36.96,20.96,slate);
box(-.5,22.35,-8,.42,.18,58,iron,1);
for(const s of sides){
  const x=-.5+s*8.5,z=-8+s*29;
  const flank=elevation(x,-8,s,0),end=elevation(-.5,z,0,s);
  for(let i=0;i<=18;i++){
    const v=-36.44+i*3.16;
    box(x,10.6,v,.43,21.2,.51,red);
    box(x,20.22,v,.61,.52,.79,oxblood);
    if(i%6===0) column(x+s*.33,v,0,21.45,.098,iron,1,8);
  }
  for(let i=-2;i<=2;i++) box(-.5+i*3.98,10.55,z,.61,21.1,.43,red);
  for(let j=0;j<5;j++){
    const y=2.46+j*4;
    for(let i=0;i<18;i++){
      const v=-34.86+i*3.16;
      if(s<0 && v>-33 && v<15 && j===0) continue;
      if(s>0 && ((v>-26 && v<-4 && j<2) || (v>-4 && v<10 && j<3) ||
        (v>0 && v<6 && j>=3))) continue;
      light(flank,(-8-v)*s,y,2.12,2.76,(i+2*j)%7===3?0x516974:glass);
    }
    for(const u of [-6,-2,2,6]){
      if(s>0 && (u===-6 || u===2)) continue;
      light(end,u,y,2.48);
    }
    // A continuous iron transom set back behind the piers.
    flank(0,y+.61,57,.078,.084,iron,1);
    end(0,y+.61,16,.078,.084,iron,1);
    if(s<0) box(-.5,y-1.52,-8,17.54,.17,58.52,stone);
  }
  box(x,21.25,-8,.43,.8,58.38,red);
  box(x,21.69,-8,.72,.2,58.67,buff);
  box(-.5,21.25,z,16.6,.8,.43,red);
  box(-.5,21.69,z,16.72,.2,.72,buff);
}
for(const [y,h,w,c] of [[.37,.58,.35,soot],[20.16,.28,.4,oxblood],[20.72,.36,.72,stone]])
  box(-.5,y,-8,17+w,h,58+w,c);
door(1.5,21.21,2.68,3.63);
for(let j=1;j<5;j++){
  const y=2.42+4*j;
  box(1.5,y,21.13,2.6,2.95,.17,green);
  box(1.5,y,21.24,.07,2.95,.06,black);
  for(const t of sides) box(1.5,y+t*1.08,21.25,2.56,.12,.08,plate,1);
  box(1.5,y-1.43,21.46,2.93,.18,1.1,iron,1);
  for(const h of [.47,.98]) box(1.5,y-1.35+h,21.96,2.88,.06,.06,iron,1);
  for(const t of sides) box(1.5+t*1.39,y-.85,21.96,.07,1,.07,iron,1);
}
box(1.5,21.1,22.5,.32,.37,3.4,iron,1);
beam([1.5,19.8,21.2],[1.5,21,23.6],.17,.17,iron,1);
column(1.5,24,9,21,.036,black,1,6);
ball(1.5,9,24,.15,.21,.15,iron,1,8);

// Stair landings and a panelled cast-iron header tank at the front corner.
box(-6.5,12,24,7,24,7,red);
for(const s of sides){
  const front=elevation(-6.5,24+s*3.5,0,s),side=elevation(-6.5+s*3.5,24,s,0);
  for(let j=0;j<6;j++) for(const u of [-1,1]){
    light(side,u,2.2+4*j,.84,2.44);
    if(j && s>0) light(front,u,2.2+4*j,.94,2.6);
  }
  for(const t of sides) box(-6.5+s*3.26,12,24+t*3.26,.84,24,.84,oxblood);
  for(let i=-3;i<=3;i++){
    box(-6.5+i,25.79,24+s*3.39,.09,3.16,.13,plate,1);
    box(-6.5+s*3.39,25.79,24+i,.13,3.16,.09,plate,1);
  }
}
box(-6.5,1.82,27.62,2.9,3.45,.32,oxblood);
door(-6.5,27.82,2.42,3.26);
for(const y of [.48,8.24,16.24,23.6,24.05]) box(-6.5,y,24,7.68,.27,7.68,buff);
box(-6.5,25.76,24,6.76,3.2,6.76,green,1);
for(const y of [24.3,25.81,27.28]) box(-6.5,y,24,7,.14,7,iron,1);
box(-6.5,27.41,24,7.17,.18,7.17,slate);
column(-10.27,23,0,24.6,.16,iron);
rod([-10.27,24.6,23],[-9.65,24.6,23],.16,iron);

// Weaving shed. Eight slate slopes with near-vertical glazed faces towards +Z.
box(-20.5,2.25,-9,23,4.5,48,brick);
for(let i=0;i<8;i++){
  const z=-33+i*6;
  prism([[4.5,z],[4.5,z+6],[6.83,z+5.54]],-32.16,-9,red,0,'x');
  const p=(x,t)=>[x,4.52+t*2.33,z+6.04-t*.46];
  face([p(-32,0),p(-9.1,0),p(-9.1,1),p(-32,1)],0x79959a,2);
  beam([-32.24,4.53,z],[-32.24,6.88,z+5.54],.22,.23,buff);
  prism([[4.5,z-.12],[4.66,z-.12],[7.06,z+5.6],[6.86,z+5.6]],-32.32,-9,slate,0,'x');
  for(let j=0;j<=12;j++){
    const x=-32+1.9*j;
    beam(p(x,0),p(x,1),.1,.115,iron,1);
  }
  box(-20.6,6.99,z+5.58,23.42,.17,.22,iron,1);
  box(-32,2.31,z,.46,4.62,.53,red);
  for(const u of [1.6,4.4]) light(elevation(-32,z,-1,0),u,2.57,1.75,2.27);
  column(-32.32,z,0,4.6,.09,iron,1,6);
}
for(const s of sides){
  const wall=elevation(-20.5,-9+s*24,0,s);
  for(const i of [-2,-1,1,2]) light(wall,i*4.25,2.56,3.25,2.23);
  box(-20.5,4.43,-9+s*24,23.63,.22,.42,stone);
}
door(-20.5,15.06,3.72,3.75);
box(-20.5,4.23,16.18,6,.17,2.57,plate,1);
for(const x of [-23.1,-17.9]) beam([x,3.24,15],[x,4.18,17.24],.13,.13,iron,1);

// Engine house. A deep round-headed opening, with the bright far window as a
// backdrop. Glass is opaque in this engine so the near frame has open lights.
box(13.78,5.75,3,11.56,11.5,14,red);
box(20.78,.45,3,2.44,.9,14,oxblood);
for(const s of sides){
  box(20.78,6.2,3+s*5.78,2.44,10.6,2.44,red);
  box(22,5.75,3+s*6.41,.51,11.5,.78,brick);
  box(22,6,3+s*5.68,.67,.32,2.59,buff);
  const wall=elevation(15,3+s*7,0,s);
  for(const u of [-4.3,0,4.3]){
    light(wall,u,7.14,2.44,5.87);
    wall(u,7.14,.104,5.88,.094,iron,1);
    wall(u,8.45,2.48,.12,.092,iron,1);
  }
}
door(15,10.06,2.8,3.42);
box(22,.89,3,.71,.29,10.34,buff);
box(19.59,5.86,3,.04,10,9.3,0x96aaa4,2);
for(let i=-3;i<=3;i++) box(19.67,5.86,3+i*1.3,.1,10,.1,green,1);
for(const y of [3.5,6,8.5]) box(19.7,y,3,.11,.12,9.2,green,1);
const arch=(i,r)=>[6+r*Math.sin(pi*i/24),3+r*Math.cos(pi*i/24)];
for(let i=0;i<24;i++){
  const a=arch(i,4.56),b=arch(i+1,4.56);
  prism([a,b,[11.5,b[1]],[11.5,a[1]]],19.55,22,red,0,'x');
  const r=i===11||i===12?5.31:5.05;
  prism([a,b,arch(i+1,r),arch(i,r)],21.97,22.25,i%3?buff:stone,0,'x');
  if(i%4===0 && i) beam([22.04,6,3],[22.04,...a],.073,.073,iron,1);
}
box(22.05,6,3,.13,.12,9.24,iron,1);
for(const s of sides) box(22.05,3.45,3+s*3.18,.1,5.1,.09,iron,1);
box(15,11.48,3,14.6,.31,14.51,stone);
prism([[11.6,-4.52],[11.6,10.52],[14.13,3]],8,22.58,slate,0,'x');
box(15.32,14.12,3,14.65,.2,.41,plate,1);
// Covered rope race. Parallel runs show across the long inspection opening.
prism([[8,14.4],[15.8,10.5],[15.8,14.45],[8,19.8]],.4,5.6,oxblood);
prism([[8,19.75],[15.96,14.29],[15.96,14.57],[8,20.03]],.14,5.86,slate);
for(const s of sides){
  const z=3+s*2.6;
  const line=(x,h,d)=>[x,h-(x-8)*.64,z+s*d];
  const opening=[line(8.26,16.83,.04),line(14.68,16.83,.04),line(14.68,19.16,.04),line(8.26,19.16,.04)];
  face(s>0?opening:opening.reverse(),black);
  for(let i=0;i<5;i++){
    const h=17.18+i*.39;
    rod(line(8.24,h,.13),line(14.7,h,.13),.084,rope,0,6);
  }
  for(const x of [8.26,10.4,12.54,14.68])
    beam(line(x,16.74,.23),line(x,19.29,.23),.16,.18,iron,1);
  for(const h of [16.83,19.16]) beam(line(8.19,h,.21),line(14.76,h,.21),.16,.18,iron,1);
}

// Boiler range, bunker and a flue into the octagonal stack. The shared
// chimney() makes a 16-sided shaft, so use its column primitive with eight.
hall(15,-15,13,21,6.5,5);
box(15,.23,-15,13.66,.46,21.32,soot);
box(23.44,1.48,-19,5.66,2.96,2.47,oxblood);
box(27,2.92,-19,5.62,5.84,5.62,brick);
box(27,.52,-19,6.17,1.04,6.17,soot);
box(27,5.86,-19,5.97,.46,5.97,stone);
const stack=(a,b,r,c,top=1,m=0)=>column(27,-19,a,b,r,c,top,8,m);
stack(6,44,2.53,red,.54);
for(const y of [7,12,17,22,27,32,37,40,42])
  stack(y,y+.2,2.53*(1-.46*(y-6)/38)+.085,iron,1,1);
stack(42.35,42.74,1.59,stone);
stack(42.74,44.37,1.49,oxblood,1.18);
stack(44.37,44.89,1.93,buff);
stack(44.89,45,1.25,black);
for(const s of sides) box(17+s*9,1.25,-34,.55,2.5,13,oxblood);
box(17,1.25,-40.5,18.54,2.5,.59,oxblood);
for(let i=0;i<9;i++){
  const x=12+5*(i%3),z=-36.5+Math.floor(i/3)*3.5;
  column(x,z,.1,2.4+(i*7%5)*.56,4.34,i%2?0x28282b:0x323134,.16,9,0);
}

// Mill lodge and its stone coping, intake pipe and a few ripples.
box(24,.155,23,18,.11,19,0x3d6b69);
for(const s of sides){
  box(24+s*9,.37,23,.63,.54,19,stone);
  box(24,.37,23+s*9.5,18.63,.54,.63,stone);
  for(let i=-4;i<=4;i++){
    box(24+s*9,.66,23+i*2.1,.74,.13,2.06,buff);
    box(24,.66,23+s*9.5,2.01,.13,.74,buff);
  }
}
for(let i=0;i<22;i++){
  const x=16+i*7.43%15,z=15+i*3.24%16;
  face([[x,.216,z],[x+.38,.216,z+.074],[x+.75+i%4*.21,.216,z-.1]],0x73918a);
}
rod([18,1.21,9.9],[18,1.21,15.26],.29,plate);
column(18,15.26,.18,1.21,.29,plate);
ball(18,1.21,15.26,.29,.29,.29,plate);
for(const z of [10.5,12.8,14.46]) rod([18,1.21,z],[18,1.21,z+.13],.38,iron);

// Dark setts in staggered courses on the gate road and loading aprons.
function pave(x,z,cols,rows){
  const colours=[0x706b64,0x65605a,0x786f65,0x6b6662,0x79746a];
  for(let j=0;j<rows;j++) for(let i=0;i<cols;i++){
    const a=x+.54*i+.27*(j%2),b=z+j*.32;
    face([[a,.115,b],[a,.115,b+.294],[a+.515,.115,b+.294],[a+.515,.115,b]],
      colours[(i*i+3*j+i*j+Math.floor(j/3))%5]);
  }
}
pave(1.78,22,15,78);
pave(-25,15.2,17,26);
pave(-7,28,16,22);
for(const x of [1.53,10.29]) box(x,.12,34,.23,.04,25,0x968675);

// Coping returns onto tall gate piers. The two iron leaves stand open into the yard.
for(const s of sides){
  const x=s*35;
  box(x,1.12,0,.46,2.24,92,brick);
  box(x,2.28,0,.62,.19,92,stone);
  for(let i=-5;i<=5;i++) box(x,1.21,9*i,.86,2.42,.81,red);
  const lo=s<0?-35:11,hi=s<0?1:35;
  box((lo+hi)/2,1.12,46,hi-lo,2.24,.5,brick);
  box((lo+hi)/2,2.28,46,hi-lo,.19,.71,stone);
  const gate=6+5*s;
  box(gate,1.87,46,1.22,3.74,1.22,red);
  for(const y of [.41,3.34,3.8]) box(gate,y,46,1.56,.25,1.56,buff);
  ball(gate,4.24,46,.37,.4,.37,stone,0,8);
  for(let j=0;j<15;j++) box(gate,1.38,45.35-j*.29,.071,2.41,.071,iron,1);
  for(const y of [.41,2.33]) box(gate,y,43.32,.12,.14,4.29,iron,1);
  beam([gate,.41,45.35],[gate,2.33,41.29],.091,.091,iron,1);
  for(let i=0;i<4;i++){
    const u=lo+2+(hi-lo-4)*i/3;
    box(u,1.25,46,.9,2.5,.94,red);
    box(u,2.55,46,1.1,.22,1.1,buff);
  }
}
box(0,1.12,-46,70,2.24,.51,brick);
box(0,2.28,-46,70,.19,.71,stone);

// Counting house and two lanterns.
box(-7,2.16,41,11,4.32,7,red);
prism([[4.3,37.1],[4.3,44.9],[6.64,41]],-12.9,-1.1,slate,0,'x');
box(-7,6.64,41,11.9,.16,.29,iron,1);
box(-10,6,42,1.26,3,1,brick);
box(-10,7.52,42,1.53,.22,1.29,stone);
for(const s of sides){
  column(-10+s*.31,42,7.56,8.11,.21,red,.85,8,0);
  for(const u of [-3.87,-1.73,1.73,3.87]) light(elevation(-7,41+s*3.5,0,s),u,2.47,1.38,2.28);
  for(const u of [-1.88,1.88]) light(elevation(-7+s*5.5,41,s,0),u,2.47,1.55,2.28);
}
door(-7,44.52,1.47,2.83);
box(-1.47,1.55,41,.2,3,1.54,green);
box(-1.17,3.22,41,1.35,.18,2.32,slate);
for(const [x,z] of [[11.8,39],[-14,22]]){
  column(x,z,.1,.92,.23,green,.76,8);
  column(x,z,.9,4.3,.118,green,.61,8);
  column(x,z,4.25,4.44,.21,iron,1.59,6);
  column(x,z,4.44,5.12,.28,0xffdf96,1.24,6,4);
  column(x,z,5.12,5.46,.45,iron,.14,6);
}

// Bound cotton bales, hooped casks and a two-wheeled flat cart.
function bale(x,y,z){
  box(x,y+.49,z,1.42,.98,.96,cream);
  for(const t of sides) box(x+t*.41,y+.49,z,.079,1.01,.99,rope);
  box(x,y+.55,z,1.44,.056,.98,timber);
}
for(const [x,z] of [[-24,19],[-22.5,19],[-24,20.07],[-23.25,19.04],[.3,24.5],[-1.3,24.6],[.28,25.58]])
  bale(x,x===-23.25?1.14:.12,z);
for(const [x,z] of [[-16.5,18],[-15.57,18.15],[-16.17,19],[9.75,15.3],[9.87,16.31]]){
  column(x,z,.11,.69,.37,timber,1.17,12,0);
  column(x,z,.69,1.27,.433,timber,.85,12,0);
  for(const y of [.25,.63,1.06]) column(x,z,y,y+.079,y===.63?.45:.416,iron);
}
function wheel(x,y,z,r,depth,n,spokes,c){
  const p=(i,d)=>[x,y+d*Math.cos(i*2*pi/n),z+d*Math.sin(i*2*pi/n)];
  for(let i=0;i<n;i++) beam(p(i,r),p(i+1,r),depth,r*.093,c,1);
  for(let i=0;i<n;i+=n/spokes) beam(p(i,0),p(i,r),depth*.46,r*.074,c,1);
  rod([x-depth,y,z],[x+depth,y,z],r*.157,c,1,16);
}
box(-13,1.03,26,1.89,.19,3.45,timber);
rod([-14.28,.91,26],[-11.72,.91,26],.096,iron);
for(const s of sides){
  wheel(-13+s*1.1,.91,26,.75,.14,24,12,green);
  beam([-13+s*.65,.89,24.27],[-13+s*.65,1.21,30.3],.12,.13,timber);
  for(const y of [1.28,1.54]) box(-13+s*.9,y,26,.1,.21,3.4,timber);
  for(const z of [24.44,26,27.56]) box(-13+s*.944,1.34,z,.11,.8,.11,iron,1);
}
bale(-13,1.13,25.45);
bale(-13,1.13,26.53);

// The offset crankpin makes the rotation legible even between successive spokes.
const pivot=[20.96,5.43,3],name='plant_cotton_mill_flywheel';
rod([19.54,pivot[1],3],[20.62,pivot[1],3],.27,iron);
node(name,pivot);
wheel(0,0,0,3.96,.6,48,8,0xb4442a);
rod([.59,0,0],[.74,0,0],.44,ochre,3,16);
rod([.1,1.97,0],[.54,1.97,0],.24,ochre,3,12);
for(let i=0;i<48;i++){
  const p=j=>[.31,4.02*Math.cos(pi*j/24),4.02*Math.sin(pi*j/24)];
  beam(p(i),p(i+1),.091,.096,buff,3);
}

// finish() assumes min Y = 0. Use the pack writer's buried-footing allowance,
// then check the reloaded node and its full circular sweep inside the opening.
await save(id,'Hollin Mill','Steam cotton mill with five spinning floors, a tank tower, rope drive, eight north lights and a mill lodge.',{
  prop:true,moving:[{node:name,kind:'spin',axis:'x',perMin:32}],smoke:[smoke(27,45,-19,.34,2.24,1.24)],vents:[]
});
const read=file=>readFileSync(new URL('../packs/'+id+'/'+file,import.meta.url));
const {prop}=JSON.parse(read('manifest.json'));
assert.deepEqual(prop.extentM,{min:[-36,-.4,-47],max:[36,45,47]});
assert.deepEqual([prop.widthM,prop.lengthM,prop.heightM],[72,94,45]);
const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(read('model.glb')).buffer,'');
const part=scene.getObjectByName(name);
assert.equal(part.parent,scene);
assert.deepEqual(part.position.toArray(),pivot);
assert.deepEqual(part.quaternion.toArray(),[0,0,0,1]);
assert.deepEqual(part.scale.toArray(),[1,1,1]);
part.traverse(o=>{
  if(!o.isMesh) return;
  const p=o.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=pivot[0]+p.getX(i),r=Math.hypot(p.getY(i),p.getZ(i));
    assert(x>19.73 && x<21.95 && pivot[1]-r>1.04 && r<4.56*Math.cos(pi/48));
  }
});
