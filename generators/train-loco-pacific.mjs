import {box,prism,face,beam,rod,ball,node,sides,save,pi,axleTruck,checkTrucks} from './pack.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Vector3,Box3} from 'three';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const id='train-loco-pacific';
const input='Original 1930s European express steam locomotive with tender, 4-6-2 Pacific wheel arrangement, about 23.5 m over buffers including the tender. Black boiler and cab, red frames and wheels, smoke deflectors, brass or copper details kept sparse. Large spoked driving wheels about 2.0 m diameter, leading bogie, trailing axle, three- or four-axle tender on its own wheels. It hauls dark green and cream coaches (see packs/train-coach-teak) and should look at home with them.';
const black=0x202429, jacket=0x292e32, soot=0x171a1e, rim=0x454b50, iron=0x373d42,
  edge=0x656b6e, steel=0xb0b6b5, nickel=0x858d90, red=0xab2921, scarlet=0xca392b,
  ox=0x771e1a, brass=0xc59b54, copper=0x9e5e38;
const {sin,cos,sqrt}=Math;
const X=(x,y,z,l,r,c,m=1,n=12)=>rod([x-l/2,y,z],[x+l/2,y,z],r,c,m,n);
const Y=(x,a,b,z,r,c,m=1,n=20,t=1)=>rod([x,a,z],[x,b,z],r,c,m,n,t);
const Z=(x,y,a,b,r,c,m=1,n=24,t=1)=>rod([x,y,a],[x,y,b],r,c,m,n,t);
const section=(s,x,w,points,c)=>prism(points,s*x-w/2,s*x+w/2,c,1,'x');
const studs=(s,x,y,z,count,dz,c=edge)=> {
  for(let i=0;i<count;i++)X(s*x,y,z+i*dz,.022,.021,c,1,6);
};
function pipe(path,r,c,n=8){
  for(let i=1;i<path.length;i++)rod(path[i-1],path[i],r,c,1,n);
}
const drivers=[.28,2.56,4.84], R=.345,L=3.77, slide=1+R/Math.SQRT2;
const axles=[[9.65,.49],[7.44,.49],...[...drivers].reverse().map(z=>[z,1]),[-2.15,.62],
  [-4.98,.49],[-6.52,.49],[-8.72,.49],[-10.26,.49]];
const wheelsets=axles.map(([zM,radiusM],i)=>({node:'wheelset_'+(i+1),zM,radiusM}));
const trucks=[
  axleTruck('front bogie','bogie_front',wheelsets[0],wheelsets[1]),
  axleTruck('trailing axle','truck_trailing',wheelsets[5]),
  {name:'tender',restsOnZM:[-5.75,-9.49],nodes:['tender']},
  axleTruck('tender front bogie','tender_bogie_front',wheelsets[6],wheelsets[7]),
  axleTruck('tender rear bogie','tender_bogie_rear',wheelsets[8],wheelsets[9])
];
const exhausts=[{type:'steam',positionM:[0,4.515,8.81]},{type:'safety',positionM:[0,4.31,.35]}];
const phase=s=>s>0?-pi/4:-3*pi/4;
const pivotY=1.646,pivotZ=5.492,reach=.42,throwR=.143,eccentricL=2.94;
const returnPhase=s=>phase(s)+pi/2;

// Lower intersection of the pivot and crank-pin circles, in the YZ plane.
function footAt(y,z,dy,dz,r,length){
  const d=Math.hypot(dy,dz),along=(r*r-length*length+d*d)/(2*d);
  assert(Math.abs(along)<r,'Expansion link cannot reach the eccentric rod');
  const out=sqrt(r*r-along*along);
  return [y+(dy*along+dz*out)/d,z+(dz*along-dy*out)/d];
}

// Deep plate frames, ashpan, drawbar and smokebox saddle.
// Step the underside up over the pony truck and leading bogie. The short
// drawbar and loose footplate are carried only by the engine.
box(0,1.67,-2.4,1.12,.43,2.64,ox,1);
box(0,1.49,2.535,1.12,.79,7.23,ox,1);
box(0,1.55,8.585,1.12,.67,4.87,ox,1);
box(0,1.705,-1.32,1.23,.51,2.7,soot,1);
box(0,1.39,-3.81,.32,.16,.70,iron,1);
box(0,1.61,-3.79,1.12,.07,.424,iron,1);
box(0,1.86,8.94,1.36,.66,2.9,black,1);
box(0,2.104,4.38,2.86,.09,10.4,iron,1);
box(0,1.34,10.52,2.86,.105,1.19,iron,1);
for(const s of sides){
  box(s*.535,1.06,2.535,.145,.82,7.23,red,1);
  box(s*1.41,2.07,4.37,.08,.15,10.42,red,1);
  box(s*1.426,2.148,4.37,.07,.023,10.42,nickel,1);
  section(s,1.403,.089,[[2.145,9.54],[2.145,9.68],[1.39,10.43],[1.275,10.36],[1.995,9.54]],red);
  section(s,1.02,.79,[[2.15,9.55],[2.15,9.66],[1.39,10.42],[1.32,10.37]],iron);
  box(s*1.4,1.321,10.74,.1,.14,.72,red,1);
  studs(s,1.454,2.07,-.61,36,.285,scarlet);
  for(const z of drivers){
    for(const d of sides){
      beam([s*.59,1.02,z+d*.47],[s*.59,1.85,z+d*.96],.088,.105,red,1);
      box(s*.705,.84,z+d*1.04,.12,.35,.079,iron,1,[d*.16]);
      beam([s*.58,1.68,z+d*.91],[s*.58,.67,z+d*1.03],.08,.09,ox,1);
    }
    for(let j=0;j<4;j++)box(s*.51,.48+j*.042,z,.16,.035,1.26-j*.11,iron,1);
    box(s*.51,.57,z,.19,.25,.18,red,1);
  }
}

// Tapered barrel, cleading hoops, firebox shoulders and smokebox.
Z(0,3.01,-.92,7.52,.98,jacket,1,48,.93/.98);
box(0,2.58,.07,1.94,.99,1.96,jacket,1);
for(const z of [-.48,.91,2.28,3.74,5.18,6.7,7.46]){
  const r=.98-(z+.92)*.05/8.44;
  Z(0,3.01,z-.038,z+.038,r+.019,rim,1,48);
  Z(0,3.01,z-.037,z-.024,r+.022,edge,1,48);
}
Z(0,3.01,7.5,9.88,.966,black,1,48);
for(const z of [7.55,9.84])Z(0,3.01,z-.052,z+.052,.987,iron,1,48);
Z(0,3.01,9.88,9.95,.893,soot,1,48);
Z(0,3.01,9.94,10.01,.828,rim,1,48,.96);
Z(0,3.01,10,10.085,.785,black,1,48,.82);
Z(0,3.01,10.084,10.115,.647,jacket,1,48,.64);
for(let i=0;i<24;i++){
  const a=i*pi/12;
  Z(.924*cos(a),3.01+.924*sin(a),9.876,9.919,.025,edge,1,6);
  if(i%2===1){
    box(.813*cos(a),3.01+.813*sin(a),10.006,.16,.052,.08,iron,1,[0,0,a]);
    Z(.829*cos(a),3.01+.829*sin(a),10.04,10.077,.034,nickel,1,6);
  }
}
for(const d of sides){
  box(-.51,3.01+d*.22,10.12,.64,.065,.053,rim,1);
  Z(-.824,3.01+d*.22,9.89,10.119,.066,iron,1,12);
  Y(-.829,2.913+d*.22,3.107+d*.22,10.047,.048,edge,1,10);
  Z(d*.695,2.82,10,10.23,.025,nickel);
}
X(0,2.82,10.23,1.42,.024,steel,3);
Z(0,3.01,10.1,10.25,.088,edge);
for(let i=0;i<3;i++){
  const a=i*2*pi/3+.22;
  rod([0,3.01,10.246],[.25*cos(a),3.01+.25*sin(a),10.246],.023,nickel);
}
Z(0,3.01,10.245,10.287,.052,brass,3,8);

// Curved grab iron and lamp bracket above the door.
for(let i=-5;i<5;i++){
  const grab=j=>[.84*sin(j*.2),3.01+.84*cos(j*.2),10.146];
  rod(grab(i),grab(i+1),.021,nickel,3,8);
  if(i%4===0)Z(...grab(i).slice(0,2),9.933,10.146,.024,edge,1,8);
}
box(0,3.953,10.028,.186,.055,.29,iron,1);
Z(0,4.079,9.921,10.145,.131,black);
Z(0,4.079,10.14,10.17,.128,brass,3);
Z(0,4.079,10.17,10.183,.105,0xffe7af,4);

// Bell-mouth chimney, steam dome, sand box, whistle and paired safety valves.
for(const [a,b,r,t,c] of [[3.87,4.026,.488,.62,iron],[4,4.39,.29,1.15,soot],
  [4.38,4.45,.332,1.17,black],[4.45,4.51,.391,1,rim],[4.51,4.515,.344,1,0x090b0c]])
  Y(0,a,b,8.81,r,c,1,32,t);
for(const [z,r,h] of [[2.93,.44,4.26],[5.9,.365,4.17]]){
  Y(0,3.81,4.015,z,r*1.31,iron,1,32,.77);
  Y(0,4.004,h,z,r,jacket,1,32);
  ball(0,h,z,r,.212,r,jacket,1,24);
  Y(0,4.016,4.05,z,r+.017,rim,1,32);
}
Y(0,4.36,4.416,5.9,.182,rim);
for(const s of sides){
  Y(s*.18,3.92,4.106,.35,.123,rim);
  Y(s*.18,4.1,4.297,.35,.08,brass,3,12);
  Y(s*.18,4.26,4.31,.35,.101,iron);
}
Y(.44,3.83,4.32,-.32,.035,copper);
Y(.44,4.08,4.324,-.32,.069,brass,3);
for(const s of sides){
  // Handrail stanchions, feed pipes, sand lines and steam delivery elbows.
  Z(s*1.064,3.27,-.8,9.77,.026,nickel,3,10);
  for(let j=0;j<9;j++)X(s*.982,3.27,-.53+1.264*j,.205,.034,rim,1,8);
  pipe([[s*1.14,2.55,-.79],[s*1.03,2.55,1.38],[s*1.03,2.79,1.66],
    [s*1.03,2.79,4.34],[s*.86,2.98,4.56]],.042,s===1?copper:edge);
  X(s*1.004,2.79,4.34,.19,.102,rim);
  X(s*1.113,2.79,4.34,.046,.068,brass,3,8);
  for(const d of sides)pipe([[s*.31,4.08,5.9+d*.14],[s*.775,3.72,5.9+d*.14],
    [s*1.005,3.11,5.86+d*.14],[s*.961,2.21,5.27+d*.19],[s*.84,1.54,5.79+d*.08]],.028,iron);
  pipe([[s*.75,2.83,8.14],[s*1.128,2.64,8.14],[s*1.16,2.43,8.01],[s*1.16,1.83,8.01]],.156,black,16);
  // Cantilevered smoke deflectors with turned top lips and reinforcing ribs.
  section(s,1.325,.046,[[2.22,7.24],[3.62,7.51],[4.034,7.96],[4.034,9.87],
    [3.68,10.18],[2.59,10.18],[2.22,9.55]],jacket);
  box(s*1.285,4.048,8.915,.139,.042,1.93,rim,1,[0,0,-s*.35]);
  for(const z of [7.79,9.48]){
    box(s*1.35,3.058,z,.018,1.61,.05,iron,1);
    for(const y of [2.44,3.58])X(s*1.06,y,z,.61,.038,rim);
    box(s*1.3,2.21,z,.093,.244,.13,black,1);
  }
  studs(s,1.352,2.33,7.39,10,.234);
}

// Cab with open side lights, chamfered reveals, front spectacles and backhead.
box(0,1.605,-2.232,2.86,.148,2.976,iron,1);
box(0,2.48,-.81,2.78,1.76,.128,black,1);
box(0,3.698,-.81,1.8,.818,.128,black,1);
box(0,4.058,-.81,2.78,.16,.128,black,1);
box(0,2.97,-1.042,1.78,1.94,.375,soot,1);
Z(0,2.28,-1.32,-1.19,.32,rim);
Z(0,2.28,-1.336,-1.32,.235,black);
for(const s of sides){
  box(s*1.358,3.68,-.81,.08,.71,.128,black,1);
  box(s*1.111,3.672,-.81,.424,.64,.032,0x405463,2);
  for(const y of [3.35,3.99])box(s*1.11,y,-.732,.46,.038,.046,edge,1);
  box(s*1.359,2.304,-2.22,.095,1.337,2.89,black,1);
  box(s*1.359,3.99,-2.22,.095,.21,2.89,black,1);
  for(const [z,l] of [[-3.466,.398],[-2.278,.128],[-.99,.43]])
    box(s*1.359,3.42,z,.095,.958,l,black,1);
  for(const [a,b] of [[-3.267,-2.342],[-2.214,-1.205]]){
    for(const [z,d] of [[a,1],[b,-1]]){
      section(s,1.359,.095,[[3.89,z],[3.712,z],[3.89,z+d*.164]],black);
      beam([s*1.41,3.716,z],[s*1.41,3.892,z+d*.164],.04,.039,edge,1);
      box(s*1.41,3.34,z,.04,.76,.04,edge,1);
    }
    box(s*1.41,3.89,(a+b)/2,.04,.04,b-a-.31,edge,1);
  }
  box(s*1.42,2.97,-2.236,.093,.056,2.2,brass,3);
  box(s*1.415,1.65,-2.224,.045,.086,2.92,red,1);
  studs(s,1.413,1.79,-3.564,14,.205);
  for(const z of [-3.53,-2.33,-1.03])box(s*1.409,2.346,z,.024,1.09,.039,iron,1);
  box(s*1.028,2.026,-2.52,.477,.12,.545,0x633e2c);
  Y(s*1.028,1.665,2.01,-2.52,.085,iron);
  Z(s*.39,3.39,-1.322,-1.19,.148,brass,3);
  Z(s*.39,3.39,-1.335,-1.32,.118,0xd7cead);
  pipe([[s*.765,2,-1.29],[s*.765,3.05,-1.29],[s*.51,3.28,-1.29]],.034,copper);
  box(s*1.13,2.298,-3.592,.46,1.35,.09,black,1);
}
function roof(i,h=0){
  const x=i/8;
  return [1.5*x,4.367-.307*x*x+h];
}
prism(Array.from({length:17},(_,i)=>roof(i-8,-.032)),-.875,-.745,black,1);
for(const s of sides){
  Z(s*1.462,4.075,-3.916,-.542,.036,rim,1,10);
  // Air tanks beneath the cab and feed line along the running plate.
  Z(s*1.188,1.537,-3.394,-.886,.107,black,1,20);
  for(const z of [-3.34,-2.803,-1.462,-.932])Z(s*1.188,1.537,z-.028,z+.028,.115,rim,1,20);
  pipe([[s*1.188,1.485,-.886],[s*1.188,1.311,-.712],[s*1.188,1.869,-.483],
    [s*1.188,1.95,-.24],[s*1.188,1.95,6.9],[s*1.188,1.826,7.425]],.033,edge);
  for(let i=0;i<7;i++)box(s*1.188,1.993,i*1.091,.105,.164,.062,iron,1);
}
for(let i=-8;i<8;i++){
  prism([roof(i),roof(i+1),roof(i+1,-.071),roof(i,-.071)],-3.911,-.55,iron,1);
  for(const z of [-3.886,-2.32,-.583])
    prism([roof(i,.017),roof(i+1,.017),roof(i+1,-.01),roof(i,-.01)],z-.023,z+.023,rim,1);
}
box(0,4.369,-2.32,.84,.155,.812,black,1);
box(0,4.462,-2.32,.96,.044,.909,rim,1);

// End beams, sprung buffers, screw links and oil lamps.
function endGear(s){
  // Set the rear beam back just enough for the rotating rear bogie.
  const offset=s<0?.194:0;
  box(0,1.063,s*(11.056+offset),2.94,.398,.217,red,1);
  box(0,.886,s*(11.063+offset),2.96,.052,.238,ox,1);
  box(0,1.045,s*(11.265+offset/2),.207,.197,.378-offset,iron,1);
  for(const t of sides){
    const x=t*.875;
    box(x,1.049,s*(11.176+offset),.37,.354,.057,ox,1);
    for(const [a,b,r,c] of [[11.18+offset,11.49,.133,iron],[11.47,11.529,.15,rim],[11.51,11.697,.09,steel],[11.69,11.75,.205,black]])
      Z(x,1.045,s*a,s*b,r,c);
    for(const d of sides)for(const y of [.92,1.181])Z(x+d*.139,y,s*(11.201+offset),s*(11.228+offset),.025,nickel,1,6);
    pipe([[t*.065,1.05,s*11.4],[t*.071,.735,s*11.53],[0,.689,s*11.53]],.031,edge);
    pipe([[t*.412,1.025,s*(11.161+offset)],[t*.463,.766,s*11.287],[t*.317,.491,s*11.342]],.042,soot);
    const lampZ=s>0?11.018:-11.329,lampX=t*(s>0?1.041:1.233);
    box(lampX,1.471,lampZ,.19,.252,.187,black,1);
    if(s<0)box(lampX,1.352,-11.213,.225,.072,.424,iron,1);
    Z(lampX,1.693,lampZ-s*.092,lampZ+s*.133,.16,black);
    Z(lampX,1.693,lampZ+s*.132,lampZ+s*.168,.153,nickel,3);
    Z(lampX,1.693,lampZ+s*.167,lampZ+s*.191,.124,s>0?0xffe7af:0x951e14,s>0?4:2);
    Y(lampX,1.829,1.936,lampZ,.073,rim,1,10);
    if(s>0){
      beam([t*.766,1,10.84],[t*.713,.219,11.04],.099,.112,red,1);
      box(t*.713,.198,11.037,.254,.139,.094,ox,1);
    }
  }
}

// Hang the forward steps from the cab, clear of the swinging tender.
function steps(z,railZ=z){
  for(const s of sides){
    for(const d of sides){
      const u=z+d*.163;
      box(s*1.255,.977,u,.082,1.236,.064,iron,1);
      Y(s*1.465,1.36,2.806,railZ+d*.163,.025,nickel,3,8);
      for(const y of [1.41,2.806])X(s*1.382,y,railZ+d*.163,.21,.025,nickel,3,8);
    }
    for(let j=0;j<4;j++){
      box(s*1.292,.389+.299*j,z,.338,.058,.386,iron,1);
      box(s*1.46,.399+.299*j,z,.025,.033,.384,edge,1);
    }
  }
}
endGear(1);
steps(-3.49);
for(const s of sides){
  // Double-acting cylinders, bolted covers and slide guides.
  const x=s*1.108;
  for(const [y,r] of [[1.502,.286],[1.851,.172]]){
    Z(x,y,7.23,8.574,r,black,1,28);
    for(const [a,b,c,k] of [[7.16,7.26,rim,1.044],[8.499,8.611,rim,1.044],[8.608,8.657,iron,.89],
      [8.655,8.69,black,.69],[7.496,7.541,iron,1.017]])
      Z(x,y,a,b,r*k,c,1,24);
    for(let i=0;i<12;i++)Z(x+.922*r*cos(i*pi/6),y+.922*r*sin(i*pi/6),8.597,8.64,.019,nickel,1,6);
  }
  Z(x,slide,7.079,7.26,.078,edge);
  box(x,1.559,7.906,.547,.266,1.229,black,1);
  for(const d of sides){
    box(x,slide+d*.181,6.15,.179,.062,.955,nickel,3);
    box(x,slide+d*.213,6.15,.193,.023,.966,rim,1);
    Y(s*1.285,1.212,1.354,7.87+d*.523,.038,brass,3,8);
  }
  Z(s*1.285,1.235,7.159,8.606,.023,copper,1,8);
  box(s*.958,1.533,5.731,.075,.956,.152,red,1);
  box(s*1.054,1.466,5.731,.253,.073,.164,ox,1);
  // Fixed reversing gear. Keep the radius rod and spindle inboard of the
  // swinging link, supported at the trunnion and entering the valve chest.
  beam([s*1.268,1.884,-.745],[s*1.268,1.837,4.055],.049,.066,rim,1);
  for(const z of [.215,2.235,4.043]){
    box(s*1.254,1.919,z,.117,.252,.135,ox,1);
    X(s*1.295,1.837,z,.132,.064,edge);
  }
  box(s*1.174,1.94,5.543,.117,.252,.135,ox,1);
  beam([s*1.174,1.977,5.543],[s*1.174,pivotY,pivotZ],.073,.105,iron,1);
  X(s*1.2,pivotY,pivotZ,.11,.077,iron);
  const gear=[[4.041,1.832],[4.308,1.537],[pivotZ,pivotY],[6.847,1.776],[7.244,1.776]];
  for(let i=1;i<gear.length;i++){
    const [a,b]=gear[i-1],[c,d]=gear[i];
    const x=s*(i===1?1.321:1.21);
    beam([x,b,a],[x,d,c],.055,.057,nickel,1);
  }
  beam([s*1.291,1.537,4.31],[s*1.291,1.947,4.078],.061,.087,edge,1);
  for(const [z,y] of gear.slice(0,2)){
    X(s*1.282,y,z,.195,.077,iron);
    X(s*1.388,y,z,.033,.037,steel,3,8);
  }
  X(s*1.238,1.776,6.847,.107,.077,iron);
  X(s*1.3,1.776,6.847,.033,.037,steel,3,8);
}

node('tender');
endGear(-1);
steps(-11.39,-10.87);
// Riveted tender with a recessed bunker, sloped hopper, water hatch and ladder.
box(0,1.273,-7.90,2.81,.134,6.56,ox,1);
box(0,1.401,-7.87,2.92,.13,6.52,iron,1);
box(0,2.208,-7.84,2.759,1.5,6.468,jacket,1);
box(0,2.975,-7.85,2.84,.083,6.47,iron,1);
box(0,3.227,-6.89,2.216,.55,4.62,soot,1);
for(const s of sides){
  section(s,1.139,.096,[[2.98,-9.97],[3.796,-9.06],[3.796,-4.58],[2.98,-4.58]],black);
  box(s*1.18,3.799,-6.838,.17,.061,4.511,rim,1);
  beam([s*1.154,3,-9.96],[s*1.154,3.8,-9.06],.132,.058,rim,1);
  for(let i=0;i<=7;i++){
    const z=-10.96+i*.898;
    box(s*1.385,2.214,z,.027,1.441,.055,iron,1);
    for(let j=0;j<6;j++)X(s*1.404,1.635+.225*j,z,.026,.019,edge,1,6);
    if(i>=2)box(s*1.197,3.39,z,.04,.765,.061,iron,1);
  }
  for(const y of [1.538,2.88])studs(s,1.391,y,-10.88,35,.182,rim);
  box(s*1.405,1.275,-7.90,.053,.14,6.58,red,1);
}
box(0,3.627,-4.609,2.215,.329,.079,iron,1);
// Coal gate and tipping boards on the cab-facing bulkhead.
box(0,2.223,-4.577,1.36,1.422,.096,soot,1);
for(let i=0;i<6;i++)box(0,1.697+i*.214,-4.515,1.256,.191,.048,iron,1);
for(const s of sides)box(s*.662,2.22,-4.479,.078,1.46,.124,edge,1);
section(1,0,2.24,[[3,-9.969],[3.808,-9.068],[3.791,-8.979],[3,-9.86]],black);
Y(0,3,3.162,-10.471,.401,black);
Y(0,3.16,3.205,-10.471,.455,rim);
X(0,3.241,-10.471,.31,.048,iron);
for(const x of [.624,1.034])Y(x,1.386,3.32,-11.242,.026,rim);
for(let i=0;i<8;i++)X(.829,1.501+i*.25,-11.248,.45,.022,nickel);
for(const y of [1.53,2.87])for(const x of [.624,1.034])Z(x,y,-11.25,-11.039,.029,rim,1,8);
let seed=763;
function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
// Irregular triangulated coal surface with angular chunks on the crest.
const coal=()=>[0x131519,0x1b1e21,0x242629,0x2c2e31][Math.floor(random()*4)];
const pile=Array.from({length:13},(_,i)=>Array.from({length:25},(_,j)=>{
  const x=(i-6)/5.35,z=-9.089+j*.187;
  return [x,3.674+.41*(1-x*x*.782)*sin(pi*j/24)+random()*.116,z];
}));
for(let i=1;i<=12;i++)for(let j=1;j<=24;j++){
  const a=pile[i-1][j-1],b=pile[i-1][j],c=pile[i][j],d=pile[i][j-1];
  face([a,b,c],coal());face([a,c,d],coal());
  if(i<12&&j<24&&random()<.53)box(...c,.12+random()*.126,.122,.178,coal(),0,[random(),random(),random()]);
}

// Each frame and its journals follow the same axles, independently of the body.
for(const truck of trucks){
  const [frame,...names]=truck.nodes;
  if(!names.length)continue;
  node(frame);
  const [front,rear]=truck.restsOnZM,z=(front+rear)/2;
  const l=frame==='bogie_front'?3.54:frame==='truck_trailing'?1.2:2.28;
  box(0,.923,z,1.932,.243,.381,iron,1);
  for(const s of sides){
    const drop=frame==='bogie_front'?.105:0;
    box(s*.964,.849-drop,z,.159,.193,l,ox,1);
    box(s*.983,.931-drop,z,.2,.051,l,red,1);
    for(const name of names){
      const {zM:z,radiusM:r}=wheelsets.find(w=>w.node===name);
      box(s*.961,r+.119,z,.22,.42,.333,iron,1);
      X(s*1.089,r,z,.167,.157,ox,1,16);
      X(s*1.184,r,z,.052,.117,red,1,12);
      X(s*1.214,r,z,.023,.053,rim,1,8);
      // The back of the leading bogie sweeps under the lower slide guide.
      const springY=z===7.44?r-.17:r;
      for(const d of sides){
        const span=z===-10.26&&d===-1?.36:.543;
        box(s*1.066,r+.137,z+d*.205,.129,.471,.069,red,1);
        for(let i=0;i<4;i++)
          beam([s*1.09,springY+.259+i*.037,z],[s*1.09,springY+.36+i*.037,z+d*(span-i*.039)],.104,.031,i%2?rim:iron,1);
        box(s*1.084,springY+.428,z+d*(span-.056),.157,.19,.079,ox,1);
      }
      box(s*1.096,springY+.331,z,.152,.186,.144,red,1);
    }
  }
}

// Open wheels. Each hoop is a swept radial profile, so the flanges and treads
// share the same angles and the rail contact points land on the cardinal axes.
function tyre(s,r,n){
  const profile=[[.635,r-.087],[.635,r+.025],[.659,r+.025],[.665,r],[.77,r],
    [.787,r-.015],[.787,r-.048],[.801,r-.055],[.801,r-.095],[.659,r-.095]];
  const cols=[rim,edge,edge,steel,nickel,steel,scarlet,red,ox,ox];
  const point=([x,u],a)=>[s*x,u*cos(a),u*sin(a)];
  for(let j=0;j<n;j++){
    const a=j*2*pi/n,b=(j+1)*2*pi/n;
    profile.forEach((p,i)=>{
      const q=profile[(i+1)%profile.length];
      const quad=[point(p,a),point(p,b),point(q,b),point(q,a)];
      face(s>0?quad:quad.reverse(),cols[i],i>=3&&i<=5?3:1);
    });
  }
}
for(const {node:name,radiusM:r,zM} of wheelsets){
  node(name,[0,r,zM]);
  const drive=r===1;
  X(0,0,0,drive?1.68:1.948,drive?.127:.08,iron,1,16);
  for(const s of sides){
    tyre(s,r,drive?64:32);
    const count=drive?20:10;
    const polar=(a,u,v=0)=>[u*cos(a)-v*sin(a),u*sin(a)+v*cos(a)];
    for(let j=0;j<count;j++){
      const a=j*2*pi/count;
      section(s,.733,.102,[[.1,-.047],[r-.093,-.028],[r-.093,.028],[.1,.047]]
        .map(([u,v])=>polar(a,u,v)),red);
    }
    X(s*.74,0,0,.234,drive?.209:.133,red,1,20);
    X(s*.854,0,0,.026,drive?.132:.084,scarlet,1,16);
    X(s*.872,0,0,.026,drive?.091:.06,edge,1,12);
    if(!drive)continue;
    const a=phase(s)+pi/2,[y,z]=polar(a,R);
    section(s,.788,.118,[[0,-.175],[R,-.131],[R,.131],[0,.175]].map(([u,v])=>polar(a,u,v)),red);
    X(s*.802,y,z,.132,.143,scarlet,1,20);
    const end=zM===drivers[1]?1.204:1.009;
    X(s*(.853+end)/2,y,z,end-.853,.081,steel,3,16);
    if(zM===drivers[1]){
      // The heel seats flush on the main rod's outer pin cap at |X|=1.2305.
      const [ey,ez]=polar(returnPhase(s)+pi/2,throwR);
      X(s*1.2655,y,z,.07,.061,iron);
      beam([s*1.285,y,z],[s*1.285,ey,ez],.06,.083,nickel,1);
      X(s*1.285,y,z,.065,.082,edge,1,16);
      X(s*1.35,ey,ez,.15,.041,steel,3,16);
    }
    // Crescent counterweight opposite the pin, with inset fasteners.
    const arc=Array.from({length:17},(_,i)=>polar(a+pi+(i-8)*.096,.925));
    section(s,.763,.118,arc,ox);
    section(s,.822,.014,arc.map(([u,v])=>[u*.987,v*.987]),red);
    for(const d of [-.47,0,.47]){
      const [v,u]=polar(a+pi+d,.821);
      X(s*.837,v,u,.024,.035,scarlet,1,8);
    }
  }
}

const rods=[],builtAngles=new Map();
for(const s of sides){
  const side=s>0?'L':'R',p=phase(s),dz=R*cos(p),z=drivers[1]+dz;
  const common={wheelset:'wheelset_4',crankRadiusM:R,phaseRad:p};
  const coupling='rod_coupling_'+side,main='rod_main_'+side,crosshead='crosshead_'+side;
  rods.push({type:'coupling',node:coupling,...common},
    {type:'connecting',node:main,...common,lengthM:L,axleYM:1,axleZM:drivers[1],crosshead});
  node(coupling,[s*.944,slide,z]);
  for(const d of sides){
    box(0,0,d*1.14,.079,.125,2.28,nickel,3);
    box(s*.04,0,d*1.14,.009,.056,1.929,ox,1);
    for(const k of sides)box(s*.039,k*.053,d*1.14,.015,.019,1.996,steel,3);
  }
  for(const u of [-2.28,0,2.28]){
    X(0,0,u,.103,.148,steel,3,20);
    X(s*.056,0,u,.018,.101,iron,1,16);
    if(u)X(s*.073,0,u,.025,.068,nickel,3,8);
    box(0,.139,u,.073,.065,.092,brass,3);
  }
  node(main,[s*1.108,slide,z+L]);
  box(0,0,-L/2,.094,.156,L-.169,steel,3);
  box(s*.047,0,-L/2,.009,.077,L-.49,rim,1);
  for(const d of sides)box(s*.044,d*.065,-L/2,.022,.026,L-.37,nickel,3);
  for(const u of [-L,0]){
    X(0,0,u,.138,u?.189:.127,nickel,3,24);
    X(s*.074,0,u,.024,u?.144:.091,iron,1,20);
    X(s*.092,0,u,.036,u?.089:.063,steel,3,10);
    X(s*.114,0,u,.017,.046,brass,3,8);
  }
  node(crosshead,[s*1.108,slide,z+L]);
  box(-s*.089,0,0,.071,.27,.389,iron,1);
  for(const d of sides)box(0,d*.13,0,.193,.037,.451,edge,1);
  X(-s*.042,0,0,.168,.071,steel,3,16);
  Z(0,0,.115,1.336,.055,steel,3,16);
  Z(0,0,.156,.291,.091,rim,1,12);

  const eccentric='rod_eccentric_'+side,link='link_'+side,q=returnPhase(s);
  const py=1-throwR*sin(q),pz=drivers[1]+throwR*cos(q);
  const [fy,fz]=footAt(pivotY,pivotZ,py-pivotY,pz-pivotZ,reach,eccentricL);
  rods.push({type:'rocking',node:eccentric,wheelset:common.wheelset,link,
    crankRadiusM:throwR,phaseRad:q,lengthM:eccentricL,axleYM:1,axleZM:drivers[1]});
  node(link,[s*1.29,pivotY,pivotZ]);
  const h=fy-pivotY,u=fz-pivotZ;
  beam([0,h,u],[0,-.57*h,-.57*u],.061,.087,edge,1);
  X(0,0,0,.07,.077,iron);
  X(s*.047,0,0,.033,.037,steel,3,8);
  X(0,h,u,.07,.075,nickel);
  X(s*.07,h,u,.13,.041,steel,3,16);
  node(eccentric,[s*1.37,fy,fz]);
  builtAngles.set(eccentric,Math.atan2(py-fy,fz-pz));
  box(0,0,-eccentricL/2,.061,.087,eccentricL-.08,edge,1);
  for(const end of [0,-eccentricL])X(0,0,end,.078,.077,iron,1,16);
}
await save(id,'Pacific express steam locomotive with tender',input,
  {role:'locomotive',service:'passenger',gaugeM:1.435,lengthM:23.5,widthM:3,heightM:4.515,
    lamps:[{at:[0,4.079,10.183],kind:'electric',sizeM:.21}, ...[-1.041,1.041].map(x=>({at:[x,1.693,11.209],kind:'oil',sizeM:.248}))],
    railheadYM:0,bogieCentresZM:[-7.62,8.545],restsOnZM:[drivers[2],drivers[0]],trucks,exhausts,wheelsets,rods,animation:'rods',scaleSource:'authored'});

// Share identical buffer views, retain the writer's
// exact 16-bit linear palette, and use 16-bit indices per primitive.
const dir=new URL('../packs/'+id+'/',import.meta.url),file=new URL('model.glb',dir);
function compact(){
  const raw=readFileSync(file),end=20+raw.readUInt32LE(12);
  const doc=JSON.parse(raw.subarray(20,end)),bin=raw.subarray(end+8);
  // pack.mjs writes translation only. Store the eccentric rods' built X rotations here.
  for(const n of doc.nodes)if(builtAngles.has(n.name)){
    const half=builtAngles.get(n.name)/2;
    n.rotation=[sin(half),0,0,cos(half)];
  }
  const chunks=[],views=[];
  const colorsUsed=new Set(doc.meshes.flatMap(m=>m.primitives.map(p=>doc.accessors[p.attributes.COLOR_0])));
  let size=0;
  for(const a of doc.accessors){
    const v=doc.bufferViews[a.bufferView];
    let data=bin.subarray(v.byteOffset,v.byteOffset+v.byteLength),stride;
    if(a.componentType===5125){
      const indices=new Uint32Array(data.buffer,data.byteOffset,a.count);
      assert(indices.every(i=>i<65536));
      data=Buffer.from(Uint16Array.from(indices).buffer);
      a.componentType=5123;
    }else if(colorsUsed.has(a)){
      const rgb=new Float32Array(data.buffer,data.byteOffset,3*a.count);
      const colors=new Uint16Array(4*a.count);
      for(let i=0;i<rgb.length;i++)colors[4*Math.floor(i/3)+i%3]=Math.round(rgb[i]*65535);
      data=Buffer.from(colors.buffer);
      a.componentType=5123;a.normalized=true;stride=8;
    }
    const match=chunks.findIndex((chunk,i)=>views[i].byteStride===stride&&chunk.equals(data));
    if(match>=0){a.bufferView=match;continue}
    a.bufferView=views.push({buffer:0,byteOffset:size,byteLength:data.length,byteStride:stride})-1;
    chunks.push(data);size+=data.length;
    assert.equal(size%4,0);
  }
  doc.bufferViews=views;doc.buffers[0].byteLength=size;
  const json=Buffer.from(JSON.stringify(doc)),pad=Buffer.alloc((4-json.length%4)%4,32);
  const words=(...a)=>Buffer.from(new Uint32Array(a).buffer),n=json.length+pad.length;
  writeFileSync(file,Buffer.concat([words(0x46546c67,2,28+n+size,n,0x4e4f534a),json,pad,words(size,0x004e4942),...chunks]));
}
compact();

// Verify the final file independently, including the geometry of the actual
// pin and bearing faces, not just the ideal points in the design drawing.
async function verify(){
  const raw=readFileSync(file),meta=JSON.parse(readFileSync(new URL('manifest.json',dir))).train;
  const {scene,parser}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  const bounds=new Box3().setFromObject(scene,true),materials=parser.json.materials.length;
  assert.equal(parser.json.buffers.length,1);
  assert(!parser.json.buffers[0].uri&&!parser.json.images);
  assert(scene.matrixWorld.equals(scene.matrixWorld.clone().identity()));
  const points=new Map(),parts=new Map(),fixedFaces=[];
  let triangles=0;
  for(const part of scene.children){
    const vertices=[];
    assert(!parts.has(part.name));
    parts.set(part.name,part);points.set(part,vertices);
    assert(Math.abs(part.rotation.x-(builtAngles.get(part.name)??0))<1e-8);
    assert.equal(part.rotation.y,0);assert.equal(part.rotation.z,0);
    assert.deepEqual(part.scale.toArray(),[1,1,1]);
    part.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry,p=g.attributes.position;
      triangles+=g.index.count/3;
      assert(g.index.array.every(i=>i<p.count));
      assert.equal(g.attributes.color.count,p.count);
      const start=vertices.length;
      for(let i=0;i<p.count;i++){
        const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
        assert(Number.isFinite(v.lengthSq()));
        if(v.y< -1e-6)assert(part.name.startsWith('wheelset_')&&v.y>=-.030001&&Math.abs(Math.abs(v.x)-.65)<.025);
        vertices.push(part.worldToLocal(v));
      }
      if(part.name==='fixed'){
        const at=i=>vertices[start+g.index.getX(i)];
        for(let i=0;i<g.index.count;i+=3)
          fixedFaces.push(new Box3().setFromPoints([at(i),at(i+1),at(i+2)]));
      }
    });
  }
  checkTrucks(scene,meta);
  const rocking=meta.rods.filter(r=>r.type==='rocking');
  assert.equal(rocking.length,2);
  assert.equal(parts.size,1+meta.trucks.length+meta.wheelsets.length+meta.rods.length+2+rocking.length);
  assert(triangles>=15000&&triangles<=80000&&materials<=8&&raw.length<3000000);
  assert(bounds.min.x>=-1.55&&bounds.max.x<=1.55&&bounds.max.y<=4.6);
  assert(bounds.min.distanceTo(new Vector3(-meta.widthM/2,-.025,-meta.lengthM/2))<1e-5);
  assert(bounds.max.distanceTo(new Vector3(meta.widthM/2,meta.heightM,meta.lengthM/2))<1e-5);
  const wheels=meta.wheelsets.map(w=>{
    const part=parts.get(w.node),r=w.radiusM,vs=points.get(part);
    assert.deepEqual(part.position.toArray(),[0,r,w.zM]);
    // Radial bounds hold at every angle, including between samples.
    for(const v of vs){
      const flange=Math.abs(Math.abs(v.x)-.65)<.025&&Math.abs(v.x)<.665;
      assert(Math.hypot(v.y,v.z)<=r+(flange?.025:0)+1e-6);
    }
    for(const s of sides)for(const x of [.665,.77])
      assert(vs.some(v=>Math.abs(v.x-s*x)<1e-6&&Math.abs(v.y+r)<1e-6));
    return part;
  });
  // Measure centre of a machined circular face from diametrically opposite vertices.
  function centre(part,x,z,window){
    const vs=points.get(part).filter(v=>Math.abs(v.x-x)<1e-6&&Math.abs(v.z-z)<window);
    assert(vs.length>=12);
    return new Box3().setFromPoints(vs).getCenter(new Vector3());
  }
  const driving=wheels.slice(2,5),sweep=new Box3();
  let error=0;
  const world=(o,v)=>v.clone().applyMatrix4(o.matrixWorld);
  function compare(a,b){
    error=Math.max(error,Math.hypot(a.y-b.y,a.z-b.z));
    assert(error<=.002);
  }
  function include(o,box=sweep,vs=points.get(o)){
    o.updateMatrixWorld(true);
    for(const v of vs)box.expandByPoint(world(o,v));
  }
  const steps=1440;
  for(const r of meta.rods){
    if(r.type==='rocking')continue;
    const o=parts.get(r.node),rest=o.position.clone(),s=Math.sign(rest.x);
    const cross=parts.get(r.crosshead),crossRest=cross?.position.clone();
    const wheel=parts.get(r.wheelset),p=r.phaseRad,R=r.crankRadiusM;
    assert.equal(wheel,driving[1]);
    const pins=driving.map(w=>centre(w,s*(w===wheel?1.204:1.009),0,.5));
    const eyes=cross?[centre(o,-s*.069,-r.lengthM,.21),centre(o,-s*.069,0,.15),centre(cross,s*.042,0,.1)]:
      driving.map(w=>centre(o,-s*.0515,w.position.z-wheel.position.z,.16));
    for(let i=0;i<=steps;i++){
      const angle=2*pi*i/steps,a=angle+p;
      for(const w of driving){w.rotation.x=angle;w.updateMatrixWorld(true)}
      // Same translations and absolute X rotation as src/train.js moveRod.
      if(r.type==='connecting'){
        const pinY=r.axleYM-R*sin(a),pinZ=r.axleZM+R*cos(a);
        const span=h=>sqrt(Math.max(r.lengthM**2-h*h,0));
        const zc=pinZ+span(pinY-rest.y),zc0=r.axleZM+R*cos(p)+span(r.axleYM-R*sin(p)-rest.y);
        o.position.z=rest.z+(zc-zc0);
        o.rotation.x=Math.atan2(pinY-rest.y,zc-pinZ);
        cross.position.z=crossRest.z+(zc-zc0);
        include(o);include(cross);
        compare(world(o,eyes[0]),world(wheel,pins[1]));
        compare(world(o,eyes[1]),world(cross,eyes[2]));
        compare(world(cross,eyes[2]),new Vector3(0,slide,zc));
      }else{
        o.position.y=rest.y-R*(sin(a)-sin(p));
        o.position.z=rest.z+R*(cos(a)-cos(p));
        include(o);
        driving.forEach((w,j)=>compare(world(o,eyes[j]),world(w,pins[j])));
      }
    }
  }
  // Check swept volumes separately. X never changes under rotation about an
  // axle. The only contacts allowed here are flush faces at the main pin
  // cap and fixed trunnion. The fixed triangles include frames and guides.
  const runningGear=sweep.clone();
  for(const r of rocking){
    const wheel=parts.get(r.wheelset),o=parts.get(r.node),link=parts.get(r.link);
    assert.equal(wheel,driving[1]);
    const rest=o.position.clone(),P=link.position,s=Math.sign(rest.x);
    const pin=centre(wheel,s*1.425,0,.3),foot=centre(link,s*.135,0,.6);
    const near=centre(o,s*.039,0,.1),far=centre(o,s*.039,-r.lengthM,.1);
    const crank=points.get(wheel).filter(v=>s*v.x>1.21);
    const boxes=[new Box3(),new Box3(),new Box3()];
    const radius=Math.hypot(rest.y-P.y,rest.z-P.z),D=Math.hypot(r.axleYM-P.y,r.axleZM-P.z);
    assert(D-r.crankRadiusM>Math.abs(r.lengthM-radius)&&D+r.crankRadiusM<r.lengthM+radius);
    const tilt=(y,z)=>Math.atan2(P.z-z,P.y-y);
    const initial=tilt(rest.y,rest.z);
    let low=Infinity,high=-Infinity;
    compare(rest,world(link,foot));
    compare(rest,world(o,near));
    wheel.rotation.x=0;wheel.updateMatrixWorld(true);
    compare(world(o,far),world(wheel,pin));
    for(let i=0;i<=steps;i++){
      const angle=2*pi*i/steps,a=angle+r.phaseRad;
      const py=r.axleYM-r.crankRadiusM*sin(a),pz=r.axleZM+r.crankRadiusM*cos(a);
      const [fy,fz]=footAt(P.y,P.z,py-P.y,pz-P.z,radius,r.lengthM);
      const t=tilt(fy,fz);
      low=Math.min(low,t);high=Math.max(high,t);
      wheel.rotation.x=angle;
      link.rotation.x=t-initial;
      o.position.set(rest.x,fy,fz);
      o.rotation.x=Math.atan2(py-fy,fz-pz);
      include(wheel,boxes[0],crank);include(link,boxes[1]);include(o,boxes[2]);
      compare(world(o,far),world(wheel,pin));
      compare(o.position,world(link,foot));
      compare(o.position,world(o,near));
    }
    for(const box of boxes){
      sweep.union(box);
      const interior=box.clone().expandByScalar(-1e-6);
      assert(!interior.intersectsBox(runningGear),r.node+' overlaps main running gear');
      assert(!fixedFaces.some(b=>interior.intersectsBox(b)),r.node+' overlaps fixed gear');
    }
    const degrees=[low,high].map(t=>t*180/pi);
    assert(degrees[0]<-15&&degrees[0]>-25&&degrees[1]>15&&degrees[1]<25);
    console.log(r.link,'swing from vertical (degrees)',degrees);
  }
  assert(sweep.min.y>=.03&&sweep.max.y<=4.6&&sweep.min.x>=-1.55&&sweep.max.x<=1.55);
  console.log('Final GLB',{bytes:raw.length,triangles,materials,bounds,wheels:wheels.length,
    angles:steps+1,maxErrorMM:error*1000,sweep});
}
await verify();
