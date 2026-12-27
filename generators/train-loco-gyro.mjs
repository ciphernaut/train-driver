// Brass Halcyon. Run with node generators/train-loco-gyro.mjs.
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {Box3, Line3, Vector3, Triangle} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {ball, beam, box, face, node, pi, rod, save, sides} from './pack.mjs';
import {SLIDE_M} from '../src/gauge.js';
import {dark, edge, iron, shaft, steel} from './wagon-parts.mjs';

const id = 'train-loco-gyro';
const input = "A gyroscope inspection saloon, steampunk in the manner of Jules Verne's machines but of our own invention: a self-propelled car that an exploring party takes down forgotten railway lines. A short riveted copper hull, about 7.5 m long, something between a diving bell and a private saloon, on four small spoked wheels that change between standard and narrow gauge, with brass bands, round brass-rimmed portholes down each side and a glazed observation nose of curved panes in brass glazing bars. Amidships, a great flywheel, a metre and a half across, spinning on a fore-and-aft... no: on a vertical axis, in a case of glass and brass that stands up through the roof like a lantern: the gyroscope that drives the car and holds it upright. Behind it a small upright boiler with a thin copper chimney keeps the wheel turning. Four sprung outrigger guide wheels on brass arms feel along the rails, two each side, sliding in with the running wheels. On the nose a carbon arc lamp in a brass drum on a short stalk, and under it a brush cutter: a low guard of curved bars. Inside, seen through the glass: a driver's seat at the nose with a brass wheel and levers, and four buttoned leather armchairs in the saloon for the party. Brass handrails, a little rear platform with a rail and a step, a coiled rope and a grapnel hung on the side.";
const copper=0xb65e34, light=0xce7640, bronze=0x864126, patina=0x407d70, teal=0x174943;
const brass=0xe6ad47, gold=0xffda79, cream=0xffe6b2, glass=0x8ad6da, wood=0x713c28;
const leather=0x842536, welt=0xad4537, black=0x171d20;
const {sin,cos}=Math;
const axles=[1.7,-1.7], seats=[], gaugeParts=[];
const hand=s=>s>0?'l':'r';
const frameX=.24, railY=.65, railEnd=.8, railRadius=.033, sleeveStart=.65, bore=.041;
const guideZ=2.76, pivotZ=2.38, axleRadius=.053;
function around(n,fn) {
  for(let i=0;i<n;i++) fn(i*2*pi/n,(i+1)*2*pi/n,i);
}
function pipe(path,r,c=brass,k=6) {
  // Open ends are buried in fittings. Carry a hexagonal section round each bend.
  const pts=path.map(p=>new Vector3(...p));
  let u,prev;
  for(const [i,p] of pts.entries()) {
    const tangent=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]).normalize();
    u??=Math.abs(tangent.y)<.9?new Vector3(0,1,0):new Vector3(1,0,0);
    const v=new Vector3().crossVectors(tangent,u).normalize();
    u.crossVectors(v,tangent);
    const at=a=>p.clone().addScaledVector(u,r*cos(a)).addScaledVector(v,r*sin(a)).toArray();
    const next=[];
    around(k,a=>next.push(at(a)));
    if(prev) for(let j=0;j<k;j++) {
      const h=(j+1)%k;
      face([prev[j],prev[h],next[h],next[j]],c,3);
    }
    prev=next;
  }
}
const Y=(x,a,b,z,r,c,m=3,k=12,t=1)=>rod([x,a,z],[x,b,z],r,c,m,k,t);
const Z=(x,y,a,b,r,c,m=3,k=12)=>rod([x,y,a],[x,y,b],r,c,m,k);
// Revolve a closed section [radius, distance along axis, finish colour, material].
function turn(axis,x,y,z,section,n) {
  const p=([r,h],a)=>axis==='x'?[x+h,y+r*cos(a),z+r*sin(a)]:
    axis==='y'?[x+r*sin(a),y+h,z+r*cos(a)]:[x+r*cos(a),y+r*sin(a),z+h];
  around(n,(a,b,i)=>section.forEach((u,j)=>{
    const v=section[(j+1)%section.length];
    face([p(u,a),p(u,b),p(v,b),p(v,a)],typeof u[2]==='function'?u[2](i):u[2],u[3]??3);
  }));
}
function stud(s,x,y,z,c) {
  const at=a=>[s*x,y+.019*cos(a),z+.019*sin(a)];
  around(6,(a,b)=>face([at(s*a),at(s*b),[s*(x+.016),y,z]],c,3));
}
function sideTurn(s,y,z,profile,n) {
  const reflected=profile.map(([r,x],i)=>[r,-x,...profile[(i+profile.length-1)%profile.length].slice(2)]);
  turn('x',0,y,z,s>0?profile:reflected.reverse(),n);
}
function ring(axis,x,y,z,r,w,h,c,m=3,n=24) {
  turn(axis,x,y,z,[[r,-h/2,c,m],[r,h/2,c,m],[r-w,h/2,c,m],[r-w,-h/2,c,m]],n);
}

// The inboard journals and their springs clear the flanges even at narrow gauge.
for(const s of sides) {
  box(s*frameX,.766,0,.14,.16,6.54,iron,1);
  box(s*.73,.853,-.21,.14,.14,5.99,dark,1);
  for(const z of axles) {
    const x=s*frameX;
    box(x,.35,z,.16,.2,.21,dark,1);
    for(const t of sides) {
      beam([x,.35,z+t*.075],[x,.75,z+t*.36],.08,.075,iron,1);
      for(let i=0;i<4;i++)
        beam([x,.49+i*.04,z],[x,.56+i*.04,z+t*(.21+i*.053)],.1,.03,i%2?edge:iron,1);
    }
    box(x,.56,z,.137,.24,.069,bronze,1);
  }
}
for(const z of axles) box(0,.803,z,2*railEnd,.113,.13,iron,1);
// A pair of transverse slides at each end, hung from the two inner frames.
for(const t of sides) for(const z of [t*guideZ,t*pivotZ]) {
  box(0,.803,z,2*railEnd,.113,.13,iron,1);
  for(const s of sides) box(s*frameX,.69,z,.12,.17,.12,iron,1);
}

// Horizontal courses wrap the sides and elliptical prow. Leave the porthole
// belt open. The roof and floor have an inside surface as well as an outside.
const aft=-2.94, bow=2.16, bays=5, pitch=1.02, half=1.24, steps=18;
const prow=(a,y,r,d=r)=>[r*sin(a),y,bow+d*cos(a)];
const outline=(y,r,d)=>[[-r,y,aft],...Array.from({length:steps+1},(_,i)=>
  prow(pi*(i/steps-.5),y,r,d)),[r,y,aft]];
function courses(profile) {
  for(let i=1;i<profile.length;i++) {
    const [y,r,c,m=1,d=r]=profile[i-1], [h,w,,,l=w]=profile[i];
    const u=outline(y,r,d),v=outline(h,w,l);
    // Descending courses line the interior. The aft bulkhead closes those.
    for(let j=0;j<u.length-(h<y?1:0);j++) {
      const k=(j+1)%u.length;
      face([u[j],u[k],v[k],v[j]],c,m);
    }
  }
}
courses([[.78,1.035,bronze],[.91,1.17,teal],[.99,1.21,brass,3],[1.04,1.23,copper],
  [1.32,half,patina],[1.36,1.26,brass,3],[1.415,1.26,bronze],[1.44,half]]);
face(outline(.78,1.035).reverse(),dark,1);
face(outline(.96,1.185),wood);
courses([[1.44,1.19,wood,0],[.96,1.17]]);
courses([[2.66,half,brass,3],[2.72,1.268,patina],[2.77,1.27,copper],[2.86,1.26,brass,3],
  [2.9,1.31,cream,0],[2.99,1.245,cream,0],[3.09,1.03,cream,0],[3.16,.59]]);
// Split both skins around a real opening under the lantern bearing.
function roofSkin(y,r,inside) {
  const panel=points=>face(inside?points.reverse():points,cream);
  const strip=(l,h,a,b)=>panel([[l,y,a],[l,y,b],[h,y,b],[h,y,a]]);
  const gap=.085;
  strip(-r,r,aft,-gap);
  strip(-r,-gap,-gap,gap);
  strip(gap,r,-gap,gap);
  panel([[-r,y,gap],...outline(y,r).slice(1,-1),[r,y,gap]]);
}
roofSkin(3.16,.59,false);
courses([[2.85,1.19,wood,0],[2.66,1.19]]);
roofSkin(2.85,1.19,true);
for(const s of sides) {
  const skin=(points,c,m=1)=>face(s>0?points:points.reverse(),c,m);
  for(let i=0;i<bays;i++) {
    const z=aft+pitch*(i+.5), y=2.05;
    // Fill the rectangular corners around an actual round opening.
    const rim=(a,r,x)=>[s*x,y+r*cos(a),z+r*sin(a)];
    const corner=(a,x)=>rim(a,Math.min(.61/Math.abs(cos(a)),.51/Math.abs(sin(a))),x);
    const angles=Array.from({length:24},(_,j)=>j*pi/12);
    for(const q of [0,pi]) for(const t of sides) angles.push((q+t*Math.atan2(.51,.61)+2*pi)%(2*pi));
    angles.sort((a,b)=>a-b);
    for(const [j,a] of angles.entries()) {
      const b=angles[(j+1)%angles.length];
      skin([rim(a,.388,half),corner(a,half),corner(b,half),rim(b,.388,half)],i%2?copper:light);
      skin([rim(b,.388,1.19),corner(b,1.19),corner(a,1.19),rim(a,.388,1.19)],wood,0);
    }
    sideTurn(s,y,z,[[.451,1.178,patina,1],[.451,1.267,brass],[.422,1.315,brass],
      [.385,1.315,gold],[.36,1.291,bronze],[.36,1.178,brass]],20);
    skin(angles.map(a=>rim(a,.38,1.255)),glass,2);
    around(8,a=>stud(s,1.314,y+.4*cos(a),z+.4*sin(a),bronze));
  }
  for(let i=0;i<=bays;i++) {
    const z=aft+i*pitch;
    box(s*1.249,1.93,z,.051,1.834,.072,bronze,1);
    box(s*1.28,1.93,z,.026,1.82,.042,brass,3);
    for(let j=0;j<9;j++) stud(s,1.292,1.12+.203*j,z,gold);
    pipe([[s*1.28,2.89,z],[s*1.23,3,z],[s*1.03,3.102,z],[s*.59,3.171,z],[0,3.171,z]],.014);
  }
  for(const y of [1.19,2.795]) {
    rod([s*1.402,y,aft],[s*1.402,y,bow],.024,brass,3);
    for(let j=0;j<=bays;j++) shaft(s*1.334,y,aft+j*pitch,.17,.028,brass,8,3);
  }
}
// Nine bowed lights with a clear central pane ahead of the driver.
for(let i=0;i<steps;i++) {
  const a=pi*(i/steps-.5),b=a+pi/steps;
  face([prow(a,1.41,half),prow(b,1.41,half),prow(b,2.68,half),prow(a,2.68,half)],glass,2);
  if(i%2===0) pipe([prow(a,1.39,half),prow(a,2.7,half)],.035);
  for(const y of [1.45,2.63]) pipe([prow(a,y,half),prow(b,y,half)],.027);
}
// A glazed door, offset to miss the boiler.
box(0,1.197,aft+.015,2.38,.475,.03,wood);
box(0,2.757,aft+.015,2.38,.195,.03,wood);
box(.498,2.05,aft,1.484,1.23,.068,copper,1);
box(-1.158,2.05,aft,.164,1.23,.068,copper,1);
box(-.66,1.439,aft-.031,.832,.946,.075,teal);
box(-.66,2.588,aft-.031,.832,.156,.075,teal);
for(const s of sides) {
  box(-.66+s*.349,2.211,aft-.031,.134,.598,.075,teal);
  box(-.66+s*.289,2.211,aft-.072,.034,.629,.027,brass,3);
  box(-.66,2.211+s*.293,aft-.072,.588,.035,.027,brass,3);
}
face([[-.95,1.91,aft],[-.95,2.52,aft],[-.37,2.52,aft],[-.37,1.91,aft]],glass,2);
Z(-.362,1.72,-3.09,-3.002,.046,brass);

// Coordinates local to each chair are across, up from cushion and forward.
function chair(x,z,s=0) {
  seats.push({at:[x,1.41,z],faceDeg:s===0?0:s>0?90:270,role:s?'passenger':'driver'});
  const at=(u,h,f)=>s?[x-s*f,1.41+h,z+s*u]:[x+u,1.41+h,z+f];
  const pad=(h,f,w,d,l,c,m=0)=>box(...at(0,h,f),s?l:w,d,s?w:l,c,m);
  Y(x,.96,1.3,z,.071,bronze,3,8);
  Y(x,.96,1.01,z,.191,brass);
  pad(-.138,0,.54,.056,.46,wood);
  pad(-.06,0,.46,.12,.46,leather);
  pad(.235,-.30,.585,.679,.122,leather);
  pad(.575,-.30,.58,.036,.128,welt);
  for(const t of sides) {
    pipe([at(t*.264,-.15,.16),at(t*.264,.195,.16),at(t*.264,.195,-.28)],.028);
    rod(at(t*.275,.207,-.287),at(t*.275,.207,.205),.047,leather,0,8);
    pipe([at(t*.226,-.032,-.22),at(t*.226,-.032,.22)],.009,welt,6);
  }
  for(let i=-1;i<=1;i++) for(const h of [.171,.383])
    around(6,(a,b)=>{
      const button=t=>at(.152*i+.023*cos(t),h+.023*sin(t),-.24);
      face([button(a),button(b),at(.152*i,h,-.226)],brass,3);
    });
}
chair(0,2.02);
for(const s of sides) for(const z of [-.9,1.14]) chair(.817*s,z,s);
// Wheel on a raked column, quadrant levers and instrument binnacle.
rod([0,.96,3.074],[0,1.738,2.767],.048,bronze);
ring('z',0,1.74,2.765,.21,.028,.039,brass);
Z(0,1.74,2.721,2.84,.056,teal);
around(5,a=>beam([0,1.74,2.765],[.19*cos(a),1.74+.19*sin(a),2.765],.019,.02,brass,3));
for(const s of sides) {
  box(s*.414,1.233,2.82,.148,.56,.346,wood);
  for(const j of sides) {
    const x=s*.414+j*.039;
    rod([x,1.5,2.84],[x,1.793,2.68+j*.08],.015,brass,3,8);
    ball(x,1.79,2.68+j*.08,.038,.046,.038,j>0?leather:black,0,8);
  }
}
box(0,1.522,3.127,.88,.275,.127,teal);
for(const s of sides) beam([s*.32,1.398,3.127],[s*.32,1.218,3.321],.046,.043,bronze,1);
for(const x of [-.271,0,.271]) {
  Z(x,1.54,3.035,3.08,.101,brass);
  Z(x,1.54,3.029,3.04,.081,cream,0);
  beam([x,1.54,3.025],[x+.033,1.59,3.025],.009,.01,black);
}

// Aft deck, slatted teak, grab irons and suspended boarding steps.
box(0,.87,-3.328,2.39,.135,.844,iron,1);
for(let i=-5;i<=5;i++) box(.21*i,.947,-3.327,.201,.035,.825,i%2?wood:bronze);
for(const s of sides) {
  for(const x of [.4,1.12]) {
    Y(s*x,.94,1.94,-3.661,.028,brass,3,8);
    ball(s*x,1.94,-3.661,.05,.05,.05,gold,3,8);
  }
  Y(s*1.12,.94,1.94,-3.51,.026,brass,3,8);
  Y(s*1.12,.94,1.94,-3.048,.026,brass,3,8);
  pipe([[s*1.12,1.94,-3.048],[s*1.12,2.29,-3.048],[s*1.12,2.29,-2.95]],.023);
  for(const y of [1.42,1.94]) pipe([[s*1.12,y,-3.51],[s*1.12,y,-3.661],[0,y,-3.661]],.025);
  for(const z of [-3.125,-3.47]) beam([s*1.13,.86,z],[s*1.37,.362,z],.042,.044,iron,1);
  for(let j=0;j<2;j++) box(s*(1.356-j*.108),.385+j*.26,-3.3,.217,.052,.478,brass,3);
}
// Tail lantern: red lens and enamel surround. Lamp glass shares warm emission.
box(.4,1.592,-3.576,.24,.296,.187,teal,1);
Z(.4,1.59,-3.714,-3.65,.124,brass);
Z(.4,1.59,-3.727,-3.713,.11,0x960e18,0);
Z(.4,1.59,-3.744,-3.726,.078,0xe20914,4);

// Lashings and grapnel hang from the waist rails.
for(let j=0;j<3;j++) ring('x',1.369,1.217,-1.41,.265-.045*j,.04,.058,0xc3985e,0,20);
for(const t of sides) box(1.365,1.217,-1.41+t*.196,.093,.078,.156,wood);
pipe([[1.37,1.47,-1.41],[1.346,1.562,-1.73],[1.349,1.315,-1.917]],.018,0xc3985e);
ring('x',1.36,1.31,-1.92,.067,.023,.035,iron,1,12);
pipe([[1.36,1.29,-1.92],[1.36,.907,-2.374]],.026,iron);
for(const t of sides) {
  const end=[1.36,.907+t*.22+.14,-2.374-t*.172+.175];
  pipe([[1.36,.907,-2.374],[1.36,.907+t*.16,-2.374-t*.125],end],.022,iron);
  rod(end,[1.36,end[1]+.071,end[2]+.091],.051,steel,1,6,.06);
}

// The brush guard follows two elliptical rails, with recurved vertical ribs.
const guard=(a,y,r,d)=>[r*sin(a),y,2.74+d*cos(a)];
for(let i=-6;i<=6;i++) {
  const a=i*pi/14;
  pipe([guard(a,.86,1.056,.589),guard(a,.653,1.15,.739),
    guard(a,.37,1.249,.889),guard(a,.194,1.27,.925)],.026,i%2?iron:brass,6);
  if(i<6) for(const [y,r,d] of [[.194,1.27,.925],[.86,1.056,.589]])
    pipe([guard(a,y,r,d),guard(a+pi/14,y,r,d)],.036,bronze);
}
for(const s of sides) beam([s*.61,.825,2.62],[s*.61,.81,3.245],.079,.075,dark,1);
// Carbon arc projector. The lens is the forward extreme of the model.
box(0,1.215,3.418,.216,.083,.356,bronze,1);
Y(0,1.225,1.604,3.568,.063,brass);
Z(0,1.663,3.419,3.708,.185,brass,3,24);
Z(0,1.663,3.469,3.649,.19,teal,1,24);
Z(0,1.663,3.7,3.741,.202,gold,3,24);
Z(0,1.663,3.739,3.75,.161,0xdfe9ff,4,24);

// A vertical boiler occupies the aft +X corner opposite the door.
const bz=-2.094;
Y(.36,.96,3.28,bz,.484,teal,1,24);
Y(.36,3.19,3.527,bz,.463,copper,1,24,.79);
for(const y of [1.11,1.84,2.51,3.194,3.291,3.527])
  Y(.36,y-.031,y+.031,bz,y>3.4 ? .395 : .508,brass,3,24);
Y(.181,3.555,4.499,bz,.112,light,3,16);
for(const y of [3.61,3.716,4.289,4.403]) Y(.181,y-.028,y+.028,bz,.142,brass);
ring('y',.181,4.47,bz,.169,.073,.14,brass,3,20);
Y(.181,4.495,4.503,bz,.097,black,0);
Y(.611,3.547,3.669,bz,.102,iron,1);
pipe([[.36,3.38,bz+.3],[.36,3.38,-1.486],[0,3.25,-1.259],[0,3.25,-.897]],.047,copper);
Z(0,3.25,-1.115,-1.057,.067,brass);

// A bevel box under the flywheel. Clip the four corners to give
// the party room to turn into either passage beside the spindle.
function casing(y,h,r,c) {
  const rim=level=>sides.flatMap(s=>[
    [s*r,level,-s*.13],[s*.13,level,-s*r],[-s*.13,level,-s*r],[-s*r,level,-s*.13]
  ]);
  const low=rim(y),high=rim(y+h);
  face(low.slice().reverse(),c,1);
  face(high,c,1);
  for(let i=0;i<8;i++) {
    const j=(i+1)%8;
    face([low[i],low[j],high[j],high[i]],c,1);
  }
}
casing(.96,.043,.25,brass);
casing(1.003,.217,.232,iron);
casing(1.22,.035,.25,brass);
ring('y',0,1.283,0,.117,.061,.056,bronze,3,16);
for(const s of sides) for(const t of [-.1,0,.1]) {
  Y(.209*s,1.255,1.272,t,.017,steel,1,6);
  Y(t,1.255,1.272,.209*s,.017,steel,1,6);
  stud(s,.231,1.12,t,brass);
}
Y(0,.525,.96,0,.076,iron,1,12,1.85);
shaft(0,.53,0,.357,.11,iron,16);
for(const s of sides) shaft(s*.182,.53,0,.026,.088,brass,12,3);

// Four stanchions anchored through the gearbox and a pair of safety hoops.
around(4,a=>{
  const x=.2*sin(a+pi/4),z=.2*cos(a+pi/4);
  Y(x,.96,2.85,z,.011,brass,3,8);
  for(const y of [1.255,2.807]) Y(x,y,y+.043,z,.024,bronze,3,8);
});
for(const y of [1.59,2.49]) ring('y',0,y,0,.211,.022,.024,brass,3,20);
ring('y',0,2.83,0,.159,.103,.052,brass,3,20);
ring('y',0,2.984,0,.074,.018,.26,bronze,3,16);

// Lantern on a low curb, with a glazed crown for looking down on the rotor.
ring('y',0,3.156,0,.917,.839,.12,teal,1,32);
for(const y of [3.237,3.392,3.977]) ring('y',0,y,0,.922,.105,.067,brass,3,24);
const lantern=(a,y,r)=>[r*sin(a),y,r*cos(a)];
around(32,(a,b,i)=>{
  const arc=t=>[lantern(t,3.249,.878),lantern(t,3.987,.878),lantern(t,4.183,.709),
    lantern(t,4.32,.413),lantern(t,4.375,.132)];
  const u=arc(a),v=arc(b);
  for(let j=1;j<u.length;j++) face([u[j-1],v[j-1],v[j],u[j]],glass,2);
  if(i%4===2) pipe(u,.029);
});
Y(0,4.354,4.423,0,.156,brass);
ball(0,4.434,0,.08,.08,.08,gold,3,12);
ring('y',0,3.249,0,.193,.117,.126,brass);
node('wheel_glow',[0,3.314,0]);
ring('y',0,0,0,.867,.059,.092,0xce7732,0,32);

const hubY=3.667;
node('flywheel',[0,hubY,0]);
// One revolving assembly down to the input bearing. The dark helix and
// unequal end colours make its direction readable through a side light.
Y(0,1.262-hubY,-.168,0,.04,brass,3,20);
for(const level of [1.45,2.045,2.656]) {
  const y=level-hubY;
  Y(0,y-.047,y+.047,0,.071,bronze);
  Y(0,y-.027,y+.027,0,.076,gold);
  around(4,a=>rod([.07*sin(a),y,.07*cos(a)],[.088*sin(a),y,.088*cos(a)],.017,iron,1,6));
}
for(const s of sides) {
  const end=[s*.119,2.047-hubY,0];
  pipe([[0,1.886-hubY,0],end,[0,2.208-hubY,0]],.015);
  ball(...end,.029,.037,.029,s>0?gold:teal,3,8);
}
for(const base of [1.526,2.226]) {
  const stripe=(i,h)=>[.041*sin(i*pi/12),base+i*.008+h-hubY,.041*cos(i*pi/12)];
  for(let i=0;i<40;i++)
    face([stripe(i,0),stripe(i+1,0),stripe(i+1,.046),stripe(i,.046)],teal,1);
}
Y(0,-.354,.687,0,.065,steel);
Y(0,-.168,.168,0,.158,bronze);
for(const t of sides) Y(0,t*.17-.023,t*.17+.023,0,.18,gold);
turn('y',0,0,0,[[.75,-.095,i=>i%8<2?gold:teal],[.75,.095,brass],
  [.613,.095,bronze],[.613,-.095,brass]],48);
around(8,(a,b,i)=>{
  const end=lantern(a,0,.702);
  beam(lantern(a-.28,0,.115),end,.079,.08,i%2?light:gold,3);
  Y(end[0],-.123,.124,end[2],.039,i?steel:leather,1,8);
});
node('governor',[.611,3.669,bz]);
Y(0,0,.573,0,.027,brass);
for(const h of [.076,.46,.55]) Y(0,h-.031,h+.031,0,.059,bronze);
for(const s of sides) {
  const p=[s*.179,.251,0];
  pipe([[0,.076,0],p,[0,.46,0]],.018);
  ball(...p,.072,.078,.072,s>0?gold:copper,3,12);
}

node('guide_slides');
for(const t of sides) for(const z of [t*guideZ,t*pivotZ])
  shaft(0,railY,z,2*railEnd,railRadius,steel,16,3);

// Sliding brass feelers. The front and rear bearings of each arm ride
// on separate rails, with the timing taken at the little wheel's centre.
for(const t of sides) for(const s of sides) {
  const z=t*guideZ, pivot=t*pivotZ, x=s*1.12;
  const name='guide_'+(t>0?'front_':'rear_')+hand(s);
  gaugeParts.push({node:name,side:hand(s),zM:z});
  node(name);
  for(const at of [z,pivot]) {
    sideTurn(s,railY,at,[[.066,sleeveStart,bronze],[.066,1.19,brass],
      [bore,1.19,iron,1],[bore,sleeveStart,brass]],12);
    for(const offset of [.675,1.12]) ring('x',s*offset,railY,at,.074,.011,.045,brass,3,10);
  }
  shaft(s*.7175,.30,z,.108,.14,steel,20,3);
  shaft(s*.781,.30,z,.024,.112,dark,16);
  shaft(s*.946,.30,z,.36,.046,iron);
  beam([x,.30,z],[x,.578,pivot],.088,.076,brass,3);
  shaft(x,.30,z,.148,.082,brass,12,3);
  shaft(s*1.2,.30,z,.035,.042,teal,8);
  Y(x,.32,.588,z,.029,steel,3,8);
  for(let i=0;i<5;i++) Y(x,.404+.032*i,.428+.032*i,z,.079,brass,3,8);
  for(const y of [.389,.572]) Y(x,y-.018,y+.018,z,.099,iron,1,10);
}

const wheelsets=axles.map((zM,i)=>{
  const name='wheelset_'+(i+1);
  node(name,[0,.35,zM]);
  shaft(0,0,0,1.552,axleRadius,iron);
  for(const s of sides) {
    // End plug on the exposed shaft, small enough to pass through the hub.
    shaft(s*.779,0,0,.008,.048,edge,12);
    shaft(s*.787,0,0,.012,.029,iron,6);
  }
  for(const s of sides) {
    node(name+'_'+hand(s),[0,0,0],name);
    // Mirror the flange in X, reversing the section for outward normals.
    const section=[[.284,.635,iron,1],[.375,.635,edge,1],[.375,.659,edge,1],[.35,.665,steel,3],
      [.35,.77,steel,3],[.326,.791,dark,1],[.284,.791,iron,1]];
    sideTurn(s,0,0,section,20);
    around(10,a=>beam([s*.727,.083*cos(a),.083*sin(a)],[s*.727,.303*cos(a),.303*sin(a)],.051,.045,iron,1));
    // Through-bored hub with a brass lip. The shaft stays put as the wheel moves in.
    sideTurn(s,0,0,[[.104,.64,dark,1],[.104,.818,brass],[.078,.818,brass],
      [.078,.846,gold],[.057,.846,iron,1],[.057,.64,dark,1]],16);
  }
  return {node:name,zM,radiusM:.35};
});
await save(id,'Brass Halcyon',input,{
  role:'locomotive',service:'light',couples:false,gaugeM:1.435,gaugesM:[1.435,.861],
  lengthM:7.5,widthM:2.929,heightM:4.54,railheadYM:0,
  restsOnZM:axles,wheelsets,gaugeParts,animation:'wheels',scaleSource:'authored',
  moving:[{node:'flywheel',kind:'spin',axis:'y',by:'spin',perMin:420},
          {node:'governor',kind:'spin',axis:'y',by:'draught',perMin:90}],
  glows:[{node:'wheel_glow',by:'spin',colour:'#ffb24a',above:.2,halo:1.1}],
  exhausts:[{type:'wisp',positionM:[.181,4.54,bz]}],
  headlamp:{at:[0,1.663,3.75],colour:'#dfe9ff',reachM:180,arc:true}, seats
});

// pack.mjs gives Glass its night-lighting name but defaults to opaque.
// Change only this model's glass in the JSON chunk. Keep the binary chunk intact.
const dir=new URL('../packs/'+id+'/',import.meta.url), file=new URL('model.glb',dir);
function glaze() {
  const raw=readFileSync(file), end=20+raw.readUInt32LE(12);
  const doc=JSON.parse(raw.toString('utf8',20,end));
  const panes=doc.materials.find(m=>m.name==='Glass');
  panes.alphaMode='BLEND';
  panes.doubleSided=true;
  panes.pbrMetallicRoughness.baseColorFactor=[1,1,1,.24];
  const json=Buffer.from(JSON.stringify(doc));
  const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
  const out=Buffer.concat([raw.subarray(0,20),padded,raw.subarray(end)]);
  out.writeUInt32LE(out.length,8);
  out.writeUInt32LE(padded.length,12);
  writeFileSync(file,out);
}
glaze();

// Check the finished GLB, including head and knee room and the swept volumes
// of both machines. A stationary triangle may touch a shaft end at its bearing.
const bytes=readFileSync(file);
const {scene,parser}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
const {train}=JSON.parse(readFileSync(new URL('manifest.json',dir)));
const bounds=new Box3().setFromObject(scene,true);
const rounded=p=>p.toArray().map(v=>Number(v.toFixed(5)));
assert.deepEqual(rounded(bounds.min),[-train.widthM/2,-.025,-train.lengthM/2]);
assert.deepEqual(rounded(bounds.max),[train.widthM/2,train.heightM,train.lengthM/2]);
assert.equal(parser.json.materials.length,5);
assert(!parser.json.textures && bytes.length<10000000);
const spaces=[];
for(const {at:[x,y,z],faceDeg} of train.seats) {
  const s=faceDeg===90?-1:faceDeg===270?1:0;
  spaces.push(new Box3(new Vector3(x-.22,y+.001,z-.22),new Vector3(x+.22,y+1.35,z+.22)));
  const knee=new Vector3(x+s*.456,y-.134,z+(s?0:.456));
  spaces.push(new Box3().setFromCenterAndSize(knee,new Vector3(s ? .45 : .44,.63,s ? .44 : .45)));
}
// Conservative cylinders per rotor triangle: no fixed face can enter the
// largest radius at any height occupied by that triangle.
function triangles(part,visit) {
  const tri=new Triangle();
  part.traverse(o=>{
    if(!o.isMesh) return;
    const {attributes:{position},index}=o.geometry;
    for(let i=0;i<index.count;i+=3) {
      tri.setFromAttributeAndIndices(position,index.getX(i),index.getX(i+1),index.getX(i+2));
      for(const p of [tri.a,tri.b,tri.c]) p.applyMatrix4(o.matrixWorld);
      visit(tri,o.material);
    }
  });
}
const rotors=train.moving.map(({node})=>{
  const part=scene.getObjectByName(node),{x,z}=part.position, sweep=[];
  triangles(part,({a,b,c})=>{
    const r=Math.max(...[a,b,c].map(p=>Math.hypot(p.x-x,p.z-z)));
    assert(Math.abs(x)+r<=1.55);
    const lo=Math.min(a.y,b.y,c.y),hi=Math.max(a.y,b.y,c.y);
    const swept=new Box3(new Vector3(x-r,lo,z-r),new Vector3(x+r,hi,z+r));
    for(const space of spaces) assert(!space.intersectsBox(swept),node+' encroaches on a seat');
    sweep.push({r,lo,hi});
  });
  return {part,x,z,sweep};
});
// Walking routes from the rear door to the front pair. Check a 0.50 m
// diameter figure 1.80 m tall. Add half a sampling step to cover the gaps.
const aisle=[];
const approach=[[-.66,-2.64],[-.66,-1.69],[-.32,-1.46],[0,-1.15],[0,-.54]];
for(let i=1;i<approach.length;i++) {
  const [x,z]=approach[i-1],dx=approach[i][0]-x,dz=approach[i][1]-z;
  const n=Math.ceil(Math.hypot(dx,dz)/.012);
  for(let j=0;j<n;j++) aisle.push(new Vector3(x+dx*j/n,0,z+dz*j/n));
}
for(const s of sides) {
  for(let i=0;i<=144;i++)
    aisle.push(new Vector3(s*.54*sin(i*pi/144),0,.54*cos(i*pi/144)));
}
for(let i=1;i<=70;i++) aisle.push(new Vector3(0,0,.54+i*.012));
for(const {x,z,sweep} of rotors) {
  const nearest=Math.min(...aisle.map(p=>Math.hypot(p.x-x,p.z-z)));
  for(const {lo,hi,r} of sweep) if(hi>.96 && lo<2.76) assert(nearest-r>=.256);
}
let count=0;
const projected=new Triangle(), closest=new Vector3(),line=new Line3();
function radiusFrom(axis) {
  const {a:p,b:q,c:r}=projected;
  const distance=(u,v)=>u.equals(v)?u.distanceTo(axis):line.set(u,v).closestPointToPoint(axis,true,closest).distanceTo(axis);
  return projected.getArea()>1e-10
    ? projected.closestPointToPoint(axis,closest).distanceTo(axis)
    : Math.min(distance(p,q),distance(q,r),distance(r,p));
}
// Project along the slide. A clear bore in YZ stays clear throughout the
// stroke, including while the wheel turns. Sweep the full outside envelopes
// against the fixed body, independently of how far the other end has slid.
function clearBore(part,y,z,r) {
  const axis=new Vector3(0,y,z);
  triangles(part,tri=>{
    projected.copy(tri);
    for(const p of [projected.a,projected.b,projected.c]) p.x=0;
    assert(radiusFrom(axis)>r,part.name+' fouls its shaft at '+z);
  });
}
const sweeps=[];
for(const {node:name,zM,radiusM} of train.wheelsets) {
  const axle=scene.getObjectByName(name);
  assert(axle.isMesh && axle.children.length===2);
  const points=axle.geometry.attributes.position;
  for(let i=0;i<points.count;i++)
    assert(Math.hypot(points.getY(i),points.getZ(i))<=axleRadius+1e-6);
  const shaftBox=axle.geometry.boundingBox;
  assert(shaftBox.min.x<=-.77 && shaftBox.max.x>=.77);
  for(const s of sides) {
    const wheel=axle.getObjectByName(name+'_'+hand(s));
    clearBore(wheel,radiusM,zM,axleRadius);
    const sweep=new Box3();
    for(const shift of [0,SLIDE_M]) {
      wheel.position.x=-s*shift;
      const b=new Box3().setFromObject(wheel,true);
      assert(Math.abs(Math.min(s*b.min.x,s*b.max.x)-(.635-shift))<1e-6);
      assert(Math.max(s*b.min.x,s*b.max.x)<.91);
      sweep.union(b);
    }
    wheel.position.x=0;
    // Allow the flange its full radius in Z between the polygon's vertices.
    sweep.min.z=zM-.375;
    sweep.max.z=zM+.375;
    sweeps.push({box:sweep});
  }
}
for(const {node:name,zM,side} of train.gaugeParts) {
  const guide=scene.getObjectByName(name),s=side==='l'?1:-1;
  // A sliding bore stands 5 mm clear of its bar all round.
  for(const z of [zM,Math.sign(zM)*pivotZ]) clearBore(guide,railY,z,railRadius+.005);
  const sweep=new Box3();
  for(const shift of [0,SLIDE_M]) {
    guide.position.x=-s*shift;
    const b=new Box3().setFromObject(guide,true);
    assert(b.min.y>=.159999 && Math.max(s*b.min.x,s*b.max.x)<=1.25-shift);
    assert(railEnd-(sleeveStart-shift)>=.15 && railEnd<1.19-shift);
    sweep.union(b);
  }
  guide.position.x=0;
  sweeps.push({box:sweep,guide,s});
}
scene.updateMatrixWorld(true);
for(const [i,{box,guide,s}] of sweeps.entries()) {
  for(const other of sweeps.slice(i+1)) assert(!box.intersectsBox(other.box));
  // The running wheels keep clear of the guides' shafts as well as of the body.
  if(!guide) triangles(scene.getObjectByName('guide_slides'),tri=>assert(!box.intersectsTriangle(tri),'Guide shaft in running wheel path at '+tri.a.toArray()));
  triangles(scene.getObjectByName('fixed'),tri=>{
    if(!box.intersectsTriangle(tri)) return;
    // The brush guard enters an empty corner above the guide tyre.
    // Sweep this face's box back past the individual guide triangles.
    assert(guide,'Body in running wheel path at '+tri.a.toArray());
    const back=new Box3().setFromPoints([tri.a,tri.b,tri.c]);
    if(s>0) back.max.x+=SLIDE_M;
    else back.min.x-=SLIDE_M;
    triangles(guide,face=>assert(!back.intersectsTriangle(face),'Body in '+guide.name+' path at '+tri.a.toArray()));
  });
}
for(const part of scene.children) triangles(part,(tri,m)=>{
  count++;
  if(m.name==='Glass') assert(m.transparent && m.opacity<.3);
  for(const space of spaces) assert(!space.intersectsTriangle(tri),'Obstruction at '+space.min.toArray());
  const {a,b,c}=tri,lo=Math.min(a.y,b.y,c.y),hi=Math.max(a.y,b.y,c.y);
  if(!part.name.startsWith('wheelset_')) assert(lo>=.13);
  projected.copy(tri);
  for(const p of [projected.a,projected.b,projected.c]) p.y=0;
  if(hi>.960001 && lo<2.76) {
    const area=new Box3().setFromPoints([projected.a,projected.b,projected.c]).expandByScalar(.256);
    for(const centre of aisle) if(area.containsPoint(centre))
      assert(radiusFrom(centre)>=.256,'Aisle obstruction near '+centre.toArray());
  }
  for(const {part:rotor,x,z,sweep} of rotors) {
    if(part===rotor) continue;
    const radius=radiusFrom(new Vector3(x,0,z));
    assert(Number.isFinite(radius));
    assert(!sweep.some(s=>s.lo<hi-1e-6 && s.hi>lo+1e-6 && s.r>radius+1e-6),
      part.name+' enters '+rotor.name+' sweep at '+[lo,hi,radius]);
  }
});
assert(count>=15000 && count<=30000);
console.log('Final GLB checked',{triangles:count,bytes:bytes.length});
