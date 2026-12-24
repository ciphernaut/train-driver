// Self-propelled breakdown crane. Dimensions in metres, +Z towards the jib head.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {node,box,prism,rod,beam,ball,pi,sides,axleTruck,save} from './pack.mjs';
import {dark,iron,edge,steel,shaft,bolt,headstock,bogie,wheelset} from './wagon-parts.mjs';

const id='train-crane-steam';
const input='An original self-propelled steam breakdown crane, about 14 m over buffers, on two 2-axle bogies: a heavy black carriage with outrigger beams and packing timbers, and a revolving superstructure in oxide red with a vertical boiler and chimney, an open-sided cab with a winding drum and gear train, a counterweight at the back, and a lattice jib lowered forward for travel with a white-tipped head, a hook block and ropes. No lettering, numbers or logos.';
const black=0x191d21, red=0x9e3928, rust=0x672820, vermilion=0xc55135, cream=0xfff4d9;
const bronze=0xd5a155, copper=0xb56c40, rope=0x383537, roof=0x343c41;
const lengthM=14, deck=1.4, pivotZ=-1, chimneyTop=4.55;
function upright(x,z,a,b,r,c,m=1,k=16,top=1){
  rod([x,a,z],[x,b,z],r,c,m,k,top);
}
function pipe(points,r,c,m=1){
  for(let i=1;i<points.length;i++)rod(points[i-1],points[i],r,c,m,10);
}

// Riveted plate girders. The deep belly and steps stop short of the bogie swing.
box(0,1.31,0,2.8,.18,12.8,black,1);
const outriggerZ=[-6.12,-1.71,1.71,6.12];
for(const z of outriggerZ)box(0,1.24,z,2.9,.29,.36,dark,1);
for(const s of sides){
  const x=s*1.33;
  box(x,1.185,0,.1,.18,12.8,dark,1);
  for(const y of [1.11,1.365])box(x,y,0,.21,.035,12.8,iron,1);
  prism([[1.14,-2.05],[1.14,2.05],[.66,1.55],[.66,-1.55]],x-.045,x+.045,black,1,'x');
  for(let i=-15;i<=15;i++){
    box(s*1.393,1.236,i*.4,.032,.21,.063,iron,1);
    for(const y of [1.17,1.3])bolt(s*1.416,y,i*.4);
  }
  for(let i=-3;i<=3;i++){
    box(s*1.39,.886,i*.46,.05,.42,.06,iron,1);
    bolt(s*1.423,.74,i*.46);
  }
  box(x,.67,0,.19,.036,3.13,iron,1);
  box(0,1.055,s*6.31,2.8,.36,.18,red);
  headstock(6.4,s,true);
  for(const z of [-.43,.43])box(s*1.44,.745,z,.045,.79,.048,iron,1);
  for(const y of [.39,.68,.97])box(s*1.415,y,0,.15,.047,.9,edge,1);
  // Retracted transverse beams, screw jacks with hex caps and circular shoes.
  for(const z of outriggerZ){
    box(s*1.412,1.248,z,.15,.28,.32,red);
    upright(s*1.345,z,1.027,1.536,.068,steel,3);
    upright(s*1.345,z,1.42,1.515,.115,iron,1,8);
    upright(s*1.345,z,1.517,1.585,.061,bronze,3,6);
    upright(s*1.345,z,.992,1.04,.145,iron);
    for(const t of sides)bolt(s*1.477,1.24,z+t*.11);
  }
}
// Stowed cribbing on the end decks, in pairs of iron straps.
for(const [z,l] of [[-5.32,1.64],[4.58,2.64]])for(const s of sides){
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    const x=s*(.61+i*.244), y=1.49+j*.183;
    box(x,y,z,.236,.18,l,(i+j)%2?0x97613c:0xb77c48);
    for(const t of sides)box(x,y,z+t*l/2,.228,.17,.008,0xd6a267);
  }
  for(const t of sides){
    const at=z+t*l*.32;
    box(s*.854,1.778,at,.8,.031,.076,iron,1);
    for(const x of [.47,1.24])box(s*x,1.58,at,.034,.4,.076,iron,1);
  }
}
upright(0,pivotZ,deck,deck+.125,1.28,dark,1,48);
upright(0,pivotZ,deck+.125,deck+.17,1.23,steel,3,48);
for(let i=0;i<48;i++){
  const a=i*pi/24;
  box(1.285*Math.sin(a),deck+.077,pivotZ+1.285*Math.cos(a),.09,.081,.063,edge,1,[0,a]);
}

const wheelsets=[],restsOnZM=[4.2,-4.2];
const trucks=restsOnZM.map(z=>{
  const end=z>0?'front':'rear', frame='bogie_'+end;
  const axles=bogie(frame,z).reverse().map(at=>{
    const w=wheelset('wheelset_'+(wheelsets.length+1),at,true);
    wheelsets.push(w);
    return w;
  });
  return axleTruck(end+' bogie',frame,...axles);
});

// Revolving bed, in coordinates relative to the centre of the race.
node('slew',[0,deck,pivotZ]);
upright(0,0,.17,.27,1.24,rust,1,48);
box(0,.346,-.55,2.64,.172,5.24,red);
box(0,.443,-.55,2.68,.036,5.24,iron,1);
for(const s of sides){
  box(s*1.315,.283,-.55,.065,.048,5.24,rust);
  for(let i=0;i<22;i++)bolt(s*1.33,.37,-3.08+i*.24);
  // Cheeks straddle the moving heel, pin belongs to jib.
  const x=s*.793;
  prism([[.46,1.5],[.46,2.066],[1.34,2.066],[1.45,1.95],[1.36,1.82]],
    x-.075,x+.075,red,0,'x');
  shaft(x,1.32,1.95,.19,.147,rust,20);
  for(const z of [1.67,1.96])bolt(s*.88,.56,z);
}
// Stepped cast ballast slabs with clipped corners and hold-down straps.
for(let j=0;j<6;j++){
  const y=.465+.192*j;
  prism([[y,-3.15],[y,-2.28],[y+.18,-2.28],[y+.18,-3.035],[y+.065,-3.15]],
    -1.27,1.27,j%2?rust:0x803025,0,'x');
}
for(const s of sides){
  box(s*.89,1.03,-3.15,.125,1.17,.045,dark,1);
  box(s*.89,1.621,-2.743,.125,.044,.86,iron,1);
  upright(s*.89,-2.85,1.64,1.7,.055,edge,1,6);
  for(const z of [-2.91,-2.47])for(let j=0;j<6;j++)bolt(s*1.282,.55+.192*j,z);
}

// Open cab with a barrel roof over the operator and a louvred rear bulkhead.
box(0,1.51,-2.233,2.53,2.1,.085,red);
for(let i=0;i<6;i++){
  box(0,1.8+i*.107,-2.285,1.72,.077,.042,black,1);
  box(0,1.842+i*.107,-2.32,1.78,.033,.112,vermilion,0,[.32]);
}
for(const s of sides){
  const x=s*1.23;
  for(const z of [-2.19,-.605]){
    box(x,1.506,z,.093,2.09,.101,red);
    beam([x,2.18,z],[x,2.525,z+(z< -1?.36:-.36)],.062,.074,red);
  }
  box(x,.831,-1.765,.074,.74,.85,red);
  box(x,1.216,-1.765,.118,.038,.9,vermilion);
  box(x,2.505,-1.41,.102,.15,1.855,red);
  for(const z of [-2.12,-1.43])for(let i=0;i<4;i++)bolt(s*1.275,.56+.18*i,z);
  pipe([[x,1.55,-.604],[s*1.32,1.55,-.604],[s*1.32,.71,-.604],[x,.71,-.604]],.021,bronze,3);
  // Safety rails around the steam plant.
  for(const z of [-.46,.16,.78])upright(x,z,.46,1.238,.027,red);
  for(const y of [.87,1.23])rod([x,y,-.6],[x,y,.8],.026,bronze,3);
}
for(let i=-6;i<6;i++){
  const e=j=>[j*.235,2.79-.006*j*j];
  const [x,y]=e(i),[u,v]=e(i+1);
  prism([[x,y],[u,v],[u,v+.065],[x,y+.065]],-2.46,-.535,roof,1);
  for(const z of [-2.46,-.535])beam([x,y,z],[u,v,z],.048,.06,edge,1);
}
// Driver's stool, quadrant and long-handled valves.
upright(-.76,-1.74,.46,.88,.068,black);
box(-.76,.91,-1.74,.43,.115,.38,0x603925);
box(-.76,1.12,-1.945,.42,.46,.08,0x603925);
box(-.77,.742,-1.066,.56,.56,.255,rust);
for(let i=0;i<3;i++){
  const x=-.955+i*.181, z=-.99-i*.076;
  shaft(x,1.017,-1.06,.113,.119,bronze,14,3);
  rod([x,1.03,-1.06],[x,1.465,z],.022,steel,3);
  ball(x,1.465,z,.054,.066,.054,i===1?red:black);
}

// Upright boiler, fire door, sight glass and copper steam delivery lines.
upright(0,0,.46,2.315,.469,black,1,36);
for(const y of [.53,.9,1.86,2.29])upright(0,0,y,y+.054,.49,y===.9||y===1.86?bronze:iron,3,36);
upright(0,0,2.344,2.51,.465,dark,1,36,.46);
upright(0,0,2.5,3.006,.187,black,1,32,.84);
upright(0,0,3,3.108,.157,iron,1,32,1.37);
upright(0,0,3.108,3.146,.222,bronze,3,32);
upright(0,0,3.141,chimneyTop-deck,.184,0x080909,0,32);
rod([0,.745,-.416],[0,.745,-.516],.21,iron,1,20);
rod([0,.745,-.516],[0,.745,-.53],.163,black,1,20);
shaft(0,.745,-.556,.37,.023,bronze);
for(const s of sides){
  const x=s*.42;
  pipe([[x,2.14,0],[s*.583,2.14,0],[s*.583,.73,0],[s*.583,.73,.85]],.041,copper,3);
  for(const y of [.87,1.744,2.01])upright(s*.583,0,y,y+.061,.058,bronze,3,10);
  rod([x,1.63,-.19],[x,1.63,-.426],.126,bronze,3,20);
  rod([x,1.63,-.426],[x,1.63,-.44],.105,cream,0,20);
  rod([x,1.63,-.445],[x+.049,1.688,-.445],.009,black);
}
upright(0,-.49,1.12,1.78,.036,0x83a69d,2);
for(const y of [1.12,1.78])rod([0,y,-.4],[0,y,-.51],.052,bronze,3);

// The hoist gears are independent of the rail wheels. Both shafts are held
// between A-frames, with the gears exposed on the outside of the bearings.
function gear(x,y,z,n,phase){
  const pitch=n*.014, rim=pitch-.022;
  shaft(x,y,z,.133,.087,bronze,16,3);
  for(let i=0;i<n;i++){
    const a=2*pi*i/n+phase, p=(r,t)=>[x,y+r*Math.sin(t),z+r*Math.cos(t)];
    beam(p(rim-.021,a),p(rim-.021,a+2*pi/n),.085,.052,edge,1);
    box(...p(pitch,a),.083,.041,.056,steel,1,[-a]);
    if(i%(n===30?5:2)===0)beam([x,y,z],p(rim,a),.049,.046,iron,1);
  }
}
shaft(0,1.12,1.05,2.42,.071,steel,20,3);
shaft(0,1.12,1.05,1.31,.292,rope,32);
for(let i=-15;i<=15;i++)shaft(i*.04,1.12,1.05,.032,.301,edge,28);
shaft(0,.81,.518,2.42,.057,steel,16,3);
for(const s of sides){
  shaft(s*.667,1.12,1.05,.075,.39,rust,32);
  shaft(s*.712,1.12,1.05,.026,.32,red,28);
  for(const z of [.5,1.48])beam([s*.85,.469,z],[s*.85,1.12,1.05],.13,.12,red);
  box(s*.85,.625,.518,.16,.33,.2,rust);
  for(const [y,z] of [[1.12,1.05],[.81,.518]]){
    shaft(s*.85,y,z,.225,.12,iron,16);
    shaft(s*1.203,y,z,.06,.084,bronze,8,3);
  }
  const angle=Math.atan2(-.31,-.532);
  gear(s*1.054,1.12,1.05,30,angle);
  gear(s*1.054,.81,.518,14,angle+pi+pi/14);
}

// All following geometry is local to the moving foot pin. The four chords
// spread from a narrow heel, then converge on a pair of ivory head plates.
node('jib',[0,1.32,1.95],'slew');
shaft(0,0,0,1.93,.096,steel,24,3);
const bays=[ // Z, half width, bottom and top
  [0,.615,-.055,.055],[.78,.588,-.255,.635],[1.57,.53,-.154,.72],
  [2.36,.467,-.05,.797],[3.15,.406,.06,.86],[3.94,.343,.18,.922],
  [4.73,.281,.31,.972],[5.39,.222,.48,.98],[5.69,.196,.66,.92],
];
function joint(i,s,h){
  const [z,x,low,high]=bays[i];
  return [s*x,h>0?high:low,z];
}
for(let i=0;i<bays.length;i++){
  const color=i>=7?cream:red;
  for(const s of sides){
    const at=h=>joint(i,s,h);
    beam(at(-1),at(1),.057,.065,color);
    beam(joint(i,-1,s),joint(i,1,s),.056,.056,color);
    if(i===0)continue;
    for(const h of sides){
      beam(joint(i-1,s,h),at(h),.091,.088,color);
      const [x,y,z]=at(h);
      box(x,y,z,.106,.14,.117,i>=7?cream:vermilion);
      bolt(x+s*.06,y,z);
    }
    const d=i%2?1:-1;
    beam(joint(i-1,s,d),at(-d),.052,.061,i>=7?cream:red);
    beam(joint(i-1,d,s),joint(i,-d,s),.044,.044,i>=7?cream:rust);
  }
}
for(const s of sides){
  shaft(s*.615,0,0,.193,.179,red,20);
  shaft(s*.968,0,0,.051,.125,bronze,8,3);
  prism([[.474,5.35],[.655,5.86],[.96,5.85],[1.045,5.36]],
    s*.216-.047,s*.216+.047,cream,0,'x');
  // Triangular rope guides mounted on the jib stay with it when raised.
  const top=[s*.421,1.51,.69];
  beam([s*.615,0,0],top,.09,.085,red);
  beam(joint(2,s,1),top,.073,.073,red);
  shaft(s*.421,1.51,.69,.134,.149,iron,20);
  shaft(s*.421,1.51,.69,.149,.084,bronze,16,3);
  rod([s*.421,1.65,.69],[s*.159,1.062,5.59],.022,rope);
  rod([s*.421,1.638,.62],[s*.615,.12,0],.02,rope);
  // Hoist falls through the head to the travelling block.
  rod([s*.093,.87,5.558],[s*.093,-.026,5.558],.022,rope);
  rod([s*.093,.87,5.826],[s*.093,-.026,5.826],.022,rope);
  shaft(s*.093,0,0,.12,.126,edge,20);
  rod([s*.093,.126,0],[s*.093,1.049,5.687],.024,rope);
  shaft(s*.093,.864,5.69,.124,.179,iron,24);
  shaft(s*.093,-.026,5.69,.104,.137,edge,20);
  prism([[.134,5.526],[.134,5.854],[-.065,5.862],[-.242,5.769],[-.242,5.611],[-.065,5.518]],
    s*.168-.031,s*.168+.031,red,0,'x');
  shaft(s*.196,-.026,5.69,.051,.093,bronze,12,3);
}
shaft(0,1.51,.69,.985,.047,steel);
shaft(0,.864,5.69,.611,.082,bronze,16,3);
shaft(0,-.026,5.69,.46,.045,steel);
upright(0,5.69,-.311,-.184,.101,iron,1,10);
const hook=[[-.28,5.69],[-.366,5.69],[-.454,5.59],[-.544,5.58],
  [-.62,5.646],[-.637,5.741],[-.599,5.818],[-.49,5.833]];
for(let i=1;i<hook.length;i++){
  const a=[0,...hook[i-1]], b=[0,...hook[i]];
  rod(a,b,.052,iron,1,12,i===hook.length-1?.26:1);
  ball(...a,.052,.052,.052,iron);
}

await save(id,'Steam breakdown crane',input,{
  role:'locomotive',service:'breakdown',gaugeM:1.435,lengthM,widthM:2.98,heightM:chimneyTop,
  railheadYM:0,bogieCentresZM:[...restsOnZM].reverse(),restsOnZM,trucks,wheelsets,
  animation:'wheels',scaleSource:'authored',crane:{slew:'slew',jib:'jib'},
  exhausts:[{type:'steam',positionM:[0,chimneyTop,pivotZ]}],
});

// Check the written hierarchy and the same rotations used by the engine.
const bytes=readFileSync(new URL('../packs/'+id+'/model.glb',import.meta.url));
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
const slew=scene.getObjectByName('slew'), jib=scene.getObjectByName('jib');
assert(slew.parent===scene && jib.parent===slew);
for(const o of [slew,jib]){
  assert.deepEqual(o.quaternion.toArray(),[0,0,0,1]);
  assert.deepEqual(o.scale.toArray(),[1,1,1]);
}
const bounds=o=>new Box3().setFromObject(o,true);
assert(bounds(jib).max.z<lengthM/2);
let minGap=Infinity,minHeight=Infinity;
for(let i=0;i<=55;i++){
  jib.rotation.x=-i*.01;
  for(const direction of sides){
    slew.rotation.y=direction*pi/2;
    scene.updateMatrixWorld(true);
    const b=bounds(jib);
    // At +/-90 degrees the forward axis is +/-X. The cab and ballast
    // are aft of Z=.81 in slew space. Use Z=1.56 to include the winch
    // and its forward legs, excluding the bed and the shared pin supports.
    const gap=(direction>0?b.min.x:-b.max.x)-1.56;
    minGap=Math.min(gap,minGap);
    minHeight=Math.min(b.min.y,minHeight);
    assert(gap>0 && b.min.y>0);
    if(i===55){
      assert(bounds(slew).min.y>=0);
      for(const part of scene.children)if(!part.name.startsWith('wheelset_'))assert(bounds(part).min.y>=0);
      console.log('Raised at',direction*90,'degrees, jib Y range (m)',b.min.y,b.max.y);
    }
  }
}
console.log('112 poses, minimum jib Y and clearance to machinery plane (m)',minHeight,minGap);
