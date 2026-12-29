import {box,prism,beam,rod,ball,face,node,sides,pi,axleTruck,checkTrucks,save} from './pack.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Vector3} from 'three';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const id='train-loco-garratt';
const input='An original Garratt-type articulated steam freight locomotive, 2-6-0+0-6-2, about 26 m over buffers. A boiler and cab carried on a cradle frame slung between two separate engine units. The front engine unit carries a water tank, the rear engine unit carries a coal bunker and a second water tank. Each engine unit has its cylinders at its outer end, three coupled driving axles with coupling and connecting rods, and one carrying axle at the outer end. Dark green tanks and cab, black boiler, smokebox and frames, red buffer beams, brass dome, a short chimney.';
const black=0x191e22, jacket=0x292f34, soot=0x101417, iron=0x393f44, rim=0x50595f,
  nickel=0x889497, steel=0xc2cbca, brass=0xd9a650, copper=0xb56842, green=0x135342,
  pine=0x0d392e, leaf=0x286a50, lining=0xdaba74, red=0xc2352b, ox=0x7e201c;
const {sin,cos,sqrt}=Math;
const X=(x,y,z,l,r,c,m=1,n=12)=>rod([x-l/2,y,z],[x+l/2,y,z],r,c,m,n);
const Y=(x,a,b,z,r,c,m=1,n=20,t=1)=>rod([x,a,z],[x,b,z],r,c,m,n,t);
const Z=(x,y,a,b,r,c,m=1,n=20,t=1)=>rod([x,y,a],[x,y,b],r,c,m,n,t);
const section=(x,w,pts,c)=>prism(pts,x-w/2,x+w/2,c,1,'x');
function pipe(pts,r,c){
  for(let i=1;i<pts.length;i++)rod(pts[i-1],pts[i],r,c,1,8);
}
const pivot=6.9, pitch=1.62, pony=11.4, driver=.715, crank=.245, length=2.65;
const slide=driver+crank/Math.SQRT2;
const phase=s=>s>0?-pi/4:-3*pi/4;
const wheelsets=[pony,8.52,pivot,5.28,-5.28,-pivot,-8.52,-pony].map((zM,i)=>
  ({node:'wheelset_'+(i+1),zM,radiusM:Math.abs(zM)===pony?.42:driver}));
const trucks=[],rods=[],exhausts=[{type:'steam',positionM:[0,4.49,5.38]},{type:'safety',positionM:[0,4.33,-2.94]}];

// The lower girders stop short of the inside drivers. Only the raised deck
// continues over them, with a circular bolster half on each side of the gap.
box(0,1.966,0,2.82,.132,13.24,black,1);
box(0,1.29,-2.35,1.52,1.23,2.06,soot,1);
for(const d of sides){
  box(0,1.924,d*6.55,1.34,.188,1.34,iron,1);
  Y(0,1.81,1.906,d*pivot,.35,rim,1,32);
  for(const s of sides){
    beam([s*1.14,1.964,d*5.78],[s*.49,1.964,d*6.98],.14,.14,jacket,1);
    Z(s*1.285,1.895,d*4.19,d*6.27,.071,iron);
  }
}
for(const s of sides){
  const x=s*1.07;
  section(x,.16,[[1.91,-3.45],[.69,-2.8],[.69,2.8],[1.91,3.45]],black);
  for(const y of [.71,1.796])box(x,y,0,.245,.091,y<1?5.68:6.65,iron,1);
  for(let j=-3;j<=3;j++){
    const z=j*.88;
    box(s*1.161,1.25,z,.054,1.08,.081,rim,1);
    for(const y of [.8,1.685])X(s*1.193,y,z,.035,.026,nickel,1,6);
    if(j<3)beam([s*1.153,1.68,z],[s*1.153,.821,z+.88],.05,.078,iron,1);
  }
  Z(s*1.207,1.4,-2.86,2.86,.165,jacket);
  for(const z of [-2.77,-1.18,1.18,2.77])Z(s*1.207,1.4,z-.045,z+.045,.18,rim);
  pipe([[s*1.25,1.76,-3.28],[s*1.25,1.11,-2.81],[s*1.25,1.11,2.81],[s*1.25,1.76,3.28]],.04,copper);
  box(s*1.414,1.978,0,.056,.136,13.25,iron,1);
  box(s*1.446,2.016,0,.014,.022,13.22,lining);
  for(let i=0;i<39;i++)X(s*1.446,1.947,-6.46+i*.34,.017,.019,rim,1,6);
}

// Low-slung barrel, firebox and stepped smokebox door.
box(0,2.43,-2.59,1.93,1.22,2.31,jacket,1);
box(0,2.194,5.3,1.43,.473,1.95,black,1);
Z(0,2.948,-3.71,4.25,1.011,jacket,1,48,.93);
for(const z of [-3.27,-2.08,-.88,.32,1.52,2.72,3.92]){
  const r=1.032-.071*(z+3.71)/7.96;
  Z(0,2.948,z-.04,z+.04,r,rim,1,48);
  Z(0,2.948,z-.035,z-.016,r+.004,nickel,1,48);
}
Z(0,2.948,4.24,6.37,.974,black,1,48);
for(const z of [4.28,6.33])Z(0,2.948,z-.049,z+.049,.993,iron,1,48);
for(const [a,b,r,c,t] of [[6.37,6.44,.91,soot,1],[6.44,6.51,.86,rim,.95],
  [6.51,6.6,.802,black,.78],[6.6,6.63,.628,jacket,.79],[6.63,6.744,.086,nickel,1]])
  Z(0,2.948,a,b,r,c,1,40,t);
for(let i=0;i<12;i++){
  const a=i*pi/6;
  box(.834*cos(a),2.948+.834*sin(a),6.515,.158,.049,.079,iron,1,[0,0,a]);
  Z(.846*cos(a),2.948+.846*sin(a),6.55,6.59,.033,nickel,1,6);
  if(i%4===0)rod([0,2.948,6.744],[.25*cos(a+.3),2.948+.25*sin(a+.3),6.744],.025,steel,3);
}
for(const d of sides){
  box(-.542,2.948+d*.252,6.626,.582,.069,.057,iron,1);
  Y(-.824,2.854+d*.252,3.042+d*.252,6.59,.047,nickel);
  Z(-.824,2.948+d*.252,6.371,6.602,.064,iron);
}
Z(0,2.948,6.74,6.8,.057,brass,3,8);

// Flared stack, brass regulator dome, two squat sandboxes and relief valves.
for(const [a,b,r,c,t] of [[3.778,3.989,.504,iron,.58],[3.984,4.34,.289,black,1.13],
  [4.34,4.427,.327,jacket,1.2],[4.427,4.484,.396,rim,1],[4.484,4.49,.332,0x070808,1]])
  Y(0,a,b,5.38,r,c,1,36,t);
for(const z of [-1.91,.21,2.56]){
  const dome=z===.21,r=dome?.454:.356,y=dome?4.214:4.083,c=dome?brass:jacket;
  Y(0,3.8,4,z,r*1.35,iron,1,32,.75);
  Y(0,3.99,y,z,r,c,dome?3:1,32);
  ball(0,y,z,r,dome?.247:.157,r,c,dome?3:1,28);
  Y(0,4,4.044,z,r+.014,dome?0xab7733:rim,1,32);
  if(!dome)Y(0,4.213,4.267,z,.176,rim);
}
for(const s of sides){
  Y(s*.18,3.903,4.14,-2.94,.103,iron);
  Y(s*.18,4.1,4.309,-2.94,.066,brass,3);
  Y(s*.18,4.28,4.33,-2.94,.104,rim);
  Z(s*1.117,3.2,-3.66,6.22,.024,nickel,3,10);
  for(let j=0;j<10;j++)X(s*.982,3.2,-3.34+j*1.05,.32,.029,rim,1,8);
  for(const z of [-1.91,2.56]){
    pipe([[s*.26,4.08,z],[s*.769,3.692,z],[s*1.043,3.02,z],[s*1.074,2.08,z+.516]],.031,rim);
    X(s*1.066,2.627,z+.21,.11,.07,brass,3,8);
  }
  pipe([[s*1.136,2.44,-3.65],[s*1.136,2.44,-.19],[s*1.136,2.71,.13],
    [s*1.136,2.71,3.36],[s*.878,2.893,3.66]],.048,copper);
  for(const z of [.32,1.54,3.23])X(s*.984,2.71,z,.361,.067,iron);
  pipe([[s*.76,2.996,5.04],[s*1.138,2.806,5.04],[s*1.138,2.52,5.26],
    [s*1.14,2.04,5.26]],.158,iron);
  for(const y of [2.144,2.44])Y(s*1.14,y,y+.062,5.26,.186,rim);
}

// Cab with open side windows, brass reveals, glazed end lights and backhead.
box(0,2.09,-5.105,2.84,.12,2.99,iron,1);
for(const z of [-6.49,-3.699]){
  box(0,2.618,z,2.78,1.038,.105,green);
  box(0,3.582,z,1.57,1.026,.105,green);
  box(0,4.015,z,2.78,.192,.105,green);
  for(const s of sides){
    box(s*1.349,3.54,z,.093,.92,.105,green);
    box(s*1.044,3.53,z,.527,.843,.049,0x426172,2);
    for(const x of [.804,1.284])box(s*x,3.53,z,.039,.806,.119,lining);
    for(const y of [3.138,3.922])box(s*1.044,y,z,.52,.037,.119,lining);
  }
}
for(const s of sides){
  box(s*1.353,2.586,-5.1,.116,.991,2.86,green);
  box(s*1.353,4.011,-5.1,.116,.216,2.86,green);
  for(const z of [-6.374,-5.52,-4.056]){
    const w=z===-5.52?.123:z===-6.374?.34:.794;
    box(s*1.353,3.499,z,.116,.879,w,green);
    for(const d of sides)box(s*1.413,3.5,z+d*(w/2-.02),.022,.848,.035,lining);
  }
  for(const y of [2.232,3.058,3.923])box(s*1.417,y,-5.1,.034,.035,2.871,lining);
  box(s*1.43,3.079,-5.226,.13,.046,2.025,iron,1);
  for(const z of [-6.26,-5.539,-3.826])box(s*1.415,2.646,z,.037,.778,.058,pine);
  Y(s*1.473,2.259,3.823,-6.407,.024,nickel,3,8);
  for(const y of [2.26,3.821])X(s*1.424,y,-6.407,.117,.026,nickel);
  Y(s*1.009,2.126,2.603,-5.32,.072,iron);
  box(s*1.009,2.603,-5.32,.463,.124,.483,0x743d2b);
  Z(s*.377,3.367,-4.097,-3.972,.165,brass,3);
  Z(s*.377,3.367,-4.107,-4.093,.133,0xf6e5bf);
  pipe([[s*.684,2.129,-4.063],[s*.684,3.087,-4.063],[s*.46,3.267,-4.063]],.033,copper);
}
box(0,2.987,-3.873,1.556,1.749,.299,black,1);
Z(0,2.569,-4.093,-3.99,.316,rim);
Z(0,2.569,-4.12,-4.08,.243,soot);
const roof=(i,h=0)=>[1.5*i/8,4.345-.248*(i/8)**2+h];
for(const z of [-6.49,-3.699])prism(Array.from({length:17},(_,i)=>roof(i-8,-.044)),z-.054,z+.054,green);
for(let i=-8;i<8;i++){
  const strip=[roof(i),roof(i+1),roof(i+1,-.068),roof(i,-.068)];
  prism(strip,-6.736,-3.49,jacket,1);
  for(const z of [-6.69,-5.11,-3.54])prism(strip.map(([x,y])=>[x,y+.02]),z-.034,z+.034,rim,1);
}
box(0,4.36,-5.04,1.22,.153,.99,black,1);
box(0,4.46,-5.04,1.317,.06,1.08,iron,1);

// Water tanks have folded shoulders and a recessed panel between the straps.
// The rear tank is shallower to leave room for the hopper above it.
function tank(d){
  const top=d>0?3.391:2.762,mid=(top+1.65)/2;
  const a=8.34,b=11.89,z=d*(a+b)/2;
  prism([[-1.337,1.608],[1.337,1.608],[1.337,top-.212],[1.125,top],
    [-1.125,top],[-1.337,top-.212]],Math.min(d*a,d*b),Math.max(d*a,d*b),green);
  for(const s of sides){
    for(const v of [8.417,10.115,11.814]){
      box(s*1.35,mid-.11,d*v,.036,top-1.846,.084,pine);
      beam([s*1.35,top-.212,d*v],[s*1.125,top+.012,d*v],.039,.087,pine);
      for(let i=0;i<5;i++)X(s*1.376,1.735+i*(top-2.03)/4,d*v,.027,.017,leaf,1,6);
    }
    for(const y of [1.758,top-.318]){
      box(s*1.342,y,z,.014,.023,3.53,lining);
      box(0,y,s>0?d*11.898:d*8.332,2.666,.023,.018,lining);
    }
    for(const u of [9.268,10.962]){
      box(s*1.34,mid-.105,d*u,.012,top-2.242,1.391,leaf);
      box(s*1.349,mid-.105,d*u,.011,top-2.298,1.332,green);
    }
    Z(s*1.416,top-.175,d*8.471,d*11.752,.022,nickel,3,8);
    for(const u of [8.5,10.12,11.721])X(s*1.347,top-.175,d*u,.157,.027,rim,1,8);
    // Paired steps and grabs down the outer end.
    box(s*1.363,1.548,d*12.393,.238,.115,.371,iron,1);
    for(const u of [12.286,12.536]){
      box(s*1.366,1.018,d*u,.066,1.18,.057,iron,1);
      Y(s*1.451,1.573,top-.21,d*u,.024,nickel,3,8);
      Z(s*1.451,top-.21,d*12.286,d*12.536,.024,nickel,3,8);
      X(s*1.398,1.583,d*u,.145,.03,rim);
    }
    for(let i=0;i<4;i++){
      box(s*1.361,.442+i*.305,d*12.411,.272,.051,.293,iron,1);
      box(s*1.492,.442+i*.305,d*12.411,.022,.051,.294,rim,1);
    }
  }
  const fill=d>0?9.191:-11.364;
  Y(0,top-.01,top+.132,fill,.373,pine);
  Y(0,top+.124,top+.184,fill,.421,rim);
  for(const x of [-.142,.142])Y(x,top+.18,top+.239,fill,.019,nickel);
  X(0,top+.239,fill,.321,.022,nickel);
  if(d>0){
    // Low second hatch and a single hooded headlight.
    box(0,top+.032,10.788,1.143,.067,.795,pine);
    for(let i=0;i<5;i++)X(0,top+.076,10.483+i*.15,1.081,.027,iron);
    box(0,top+.117,11.631,.264,.234,.319,iron,1);
    Z(0,top+.353,11.428,11.942,.242,black);
    Z(0,top+.353,11.936,11.995,.224,brass,3);
    Z(0,top+.353,11.994,12.01,.187,0xffeab4,4);
    return;
  }
  const hopper=[[top,-10.81],[3.667,-10.325],[3.875,-8.341],[top,-8.341]];
  section(0,2.212,[[top,-10.81],[3.49,-10.399],[3.58,-8.341],[top,-8.341]],soot);
  box(0,3.311,-8.387,2.248,1.094,.089,pine);
  for(let j=0;j<5;j++)box(0,2.876+j*.21,-8.337,1.382,.177,.056,iron,1);
  for(const s of sides){
    section(s*1.123,.077,hopper,green);
    for(const i of [0,1])beam([s*1.123,...hopper[i]],[s*1.123,...hopper[i+1]],.125,.061,rim,1);
    for(let i=0;i<4;i++){
      const z=-10.272+i*.611;
      box(s*1.169,3.21+i*.032,z,.044,.88+i*.064,.078,pine);
    }
  }
  let seed=771;
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const coal=()=>[0x101417,0x1e2229,0x282b30,0x353941][Math.floor(random()*4)];
  const pile=Array.from({length:15},(_,i)=>Array.from({length:14},(_,j)=>{
    const x=(i-7)/6.4,z=-10.407+j*.152;
    return [x,3.468+j*.012+.47*(1-x*x*.795)*sin(j*pi/13)+random()*.115,z];
  }));
  for(let i=1;i<15;i++)for(let j=1;j<14;j++){
    const a=pile[i-1][j-1],b=pile[i-1][j],c=pile[i][j],e=pile[i][j-1];
    face([a,b,c],coal());face([a,c,e],coal());
    if(i<14&&j<13&&random()<.61)box(...c,.143+random()*.093,.162,.191,coal(),0,[random(),random(),random()]);
  }
}

function endGear(d){
  box(0,1.099,d*12.328,2.96,.436,.178,red,1);
  for(const y of [.878,1.321])box(0,y,d*12.332,2.977,.044,.214,ox,1);
  box(0,1.068,d*12.52,.239,.213,.33,black,1);
  for(const s of sides){
    const x=s*.879;
    box(x,1.076,d*12.438,.384,.373,.048,ox,1);
    for(const [a,b,r,c] of [[12.451,12.69,.132,iron],[12.67,12.739,.159,rim],
      [12.736,12.95,.092,steel],[12.941,13,.215,black]])Z(x,1.071,d*a,d*b,r,c);
    for(const v of sides)for(const y of [.938,1.219])Z(x+v*.145,y,d*12.45,d*12.49,.025,nickel,1,6);
    pipe([[s*.069,1.082,d*12.666],[s*.075,.762,d*12.779],[0,.694,d*12.78]],.03,nickel);
    pipe([[s*.433,1.098,d*12.414],[s*.433,.768,d*12.598],[s*.279,.504,d*12.623]],.042,soot);
    box(x,1.641,d*12.159,.208,.222,.194,black,1);
    Z(x,1.842,d*12.04,d*12.303,.148,black);
    Z(x,1.842,d*12.3,d*12.343,.138,nickel,3);
    Z(x,1.842,d*12.342,d*12.355,.11,d>0?0xffe1ae:0xb32822,d>0?4:2);
  }
}

const returnR=.135, linkOffset=.89, linkY=1.35;
function engine(d,drivers){
  box(0,1.545,d*8.363,2.809,.138,7.973,black,1);
  Y(0,1.59,1.642,d*pivot,.403,rim,1,32);
  box(0,1.326,d*11.411,1.029,.317,1.789,black,1);
  for(const s of sides){
    box(s*1.409,1.548,d*8.363,.058,.145,7.973,iron,1);
    for(let i=0;i<32;i++)X(s*1.446,1.546,d*(4.504+i*.249),.023,.021,rim,1,6);
    box(s*.498,1.019,d*7.476,.189,.925,6.103,black,1);
    for(const {zM:z} of drivers){
      for(const k of sides){
        beam([s*.558,.854,z+k*.353],[s*.558,1.464,z+k*.726],.081,.098,iron,1);
        for(let j=0;j<4;j++)beam([s*.52,.389+j*.034,z],[s*.52,.475+j*.034,z+k*(.561-j*.048)],.145,.031,rim,1);
      }
      box(s*.519,.497,z,.177,.249,.137,iron,1);
    }
    // Fixed trunnion in the space between wheels, above the eccentric rod.
    const linkZ=d*pivot+linkOffset;
    box(s*1.186,1.421,linkZ,.144,.217,.16,jacket,1);
    X(s*1.236,linkY,linkZ,.179,.062,rim);
    const x=s*1.084;
    box(s*.809,1.156,d*10.168,.59,.695,.753,black,1);
    for(const [y,r] of [[slide,.278],[1.274,.159]]){
      Z(x,y,d*10.017,d*10.49,r,jacket,1,28);
      for(const u of [10.036,10.457])Z(x,y,d*(u-.043),d*(u+.043),r*1.067,rim,1,28);
      Z(x,y,d*10.496,d*10.542,r*.917,black);
      Z(x,y,d*10.54,d*10.571,r*.647,iron);
      for(let i=0;i<10;i++)Z(x+r*.934*cos(i*pi/5),y+r*.934*sin(i*pi/5),
        d*10.498,d*10.536,.017,nickel,1,6);
    }
    Z(x,slide,d*9.956,d*10.04,.084,nickel);
    for(const k of sides){
      box(x,slide+k*.157,d*9.637,.163,.046,.765,nickel,3);
      box(x,slide+k*.19,d*9.637,.19,.025,.768,rim,1);
      Y(x+s*.147,.521,.698,d*(10.257+k*.165),.027,brass,3,8);
    }
    Z(x+s*.147,.535,d*10.047,d*10.454,.021,copper,1,8);
    box(s*1.084,1.279,d*9.324,.124,.401,.098,iron,1);
  }
  tank(d);
  endGear(d);
}

function carryingFrame(z){
  box(0,.846,z,1.908,.165,.291,black,1);
  for(const s of sides){
    box(s*.938,.656,z,.131,.148,.69,iron,1);
    box(s*.953,.507,z,.175,.344,.328,black,1);
    X(s*1.04,.42,z,.145,.13,rim);
    X(s*1.12,.42,z,.041,.082,nickel,1,8);
    for(const k of sides){
      for(let j=0;j<4;j++)beam([s*1.026,.707+j*.033,z],[s*1.026,.779+j*.033,z+k*(.33-.035*j)],.094,.028,rim,1);
      box(s*1.023,.743,z+k*.28,.119,.242,.057,iron,1);
    }
    box(s*1.034,.771,z,.139,.201,.132,black,1);
  }
}

// Swept tyre section. Both tread edges have a vertex exactly on the rail.
function tyre(s,r,n){
  const profile=[[.635,r-.079],[.635,r+.025],[.659,r+.025],[.665,r],[.77,r],
    [.789,r-.017],[.789,r-.05],[.802,r-.054],[.802,r-.085],[.635,r-.085]];
  const colors=[rim,nickel,nickel,steel,nickel,steel,leaf,green,pine,iron];
  const point=([x,u],a)=>[s*x,u*cos(a),u*sin(a)];
  for(let j=0;j<n;j++){
    const a=2*pi*j/n,b=2*pi*(j+1)/n;
    profile.forEach((p,i)=>{
      const q=profile[(i+1)%profile.length];
      const quad=[point(p,a),point(p,b),point(q,b),point(q,a)];
      face(s>0?quad:quad.reverse(),colors[i],i>=3&&i<=5?3:1);
    });
  }
}

for(const {node:name,zM,radiusM:r} of wheelsets){
  const drive=r===driver,middle=Math.abs(zM)===pivot;
  node(name,[0,r,zM]);
  X(0,0,0,drive?1.68:1.92,drive?.104:.074,iron,1,16);
  for(const s of sides){
    tyre(s,r,drive?48:32);
    const count=drive?16:10;
    const polar=(a,u,v=0)=>[u*cos(a)-v*sin(a),u*sin(a)+v*cos(a)];
    for(let j=0;j<count;j++){
      const a=j*2*pi/count;
      section(s*.728,.105,[[.086,-.036],[r-.08,-.022],[r-.08,.022],[.086,.036]]
        .map(([u,v])=>polar(a,u,v)),green);
    }
    X(s*.743,0,0,.225,drive?.16:.113,pine,1,20);
    X(s*.849,0,0,.027,drive?.127:.093,leaf,1,16);
    X(s*.864,0,0,.026,drive?.082:.062,nickel,1,12);
    if(!drive)continue;
    const a=phase(s)+pi/2,[y,z]=polar(a,crank);
    section(s*.787,.104,[[0,-.131],[crank,-.104],[crank,.104],[0,.131]].map(([u,v])=>polar(a,u,v)),green);
    X(s*.801,y,z,.142,.117,leaf,1,20);
    const end=middle?1.236:1.014;
    X(s*(.85+end)/2,y,z,end-.85,.065,steel,3,16);
    const arc=Array.from({length:13},(_,i)=>polar(a+pi+(i-6)*.132,.651));
    section(s*.761,.118,arc,pine);
    section(s*.823,.016,arc.map(([u,v])=>[u*.97,v*.97]),green);
    for(const k of [-.41,0,.41])X(s*.836,...polar(a+pi+k,.562),.022,.029,leaf,1,8);
    if(middle){
      // Crank and both journals spin with the wheel, outside the big end.
      const [ey,ez]=polar(a+pi/2,returnR);
      beam([s*1.225,y,z],[s*1.225,ey,ez],.065,.086,nickel,3);
      X(s*1.225,y,z,.071,.079,rim,1,16);
      X(s*1.265,y,z,.029,.048,brass,3,8);
      X(s*1.228,ey,ez,.074,.068,iron,1,16);
      X(s*1.303,ey,ez,.162,.041,steel,3,16);
    }
  }
}

function gear(d,s,unit,middle){
  const suffix='_'+unit+'_'+(s>0?'L':'R');
  const coupling='coupling'+suffix,main='main'+suffix,crosshead='crosshead'+suffix,
    eccentric='eccentric'+suffix,link='link'+suffix;
  const p=phase(s),z=middle.zM+crank*cos(p),common={wheelset:middle.node,crankRadiusM:crank,phaseRad:p};
  const axle={axleYM:middle.radiusM,axleZM:middle.zM};
  rods.push({type:'coupling',node:coupling,...common},
    {type:'connecting',node:main,...common,...axle,lengthM:length,crosshead,...(d<0?{cylinders:'behind'}:{})});
  node(coupling,[s*.94,slide,z]);
  for(const k of sides){
    box(0,0,k*pitch/2,.068,.095,pitch,nickel,3);
    box(s*.035,0,k*pitch/2,.009,.048,pitch-.244,pine,1);
    for(const t of sides)box(s*.036,t*.044,k*pitch/2,.011,.014,pitch-.161,steel,3);
  }
  for(const u of [-pitch,0,pitch]){
    X(0,0,u,.098,.115,steel,3,20);
    X(s*.052,0,u,.017,.086,iron,1,16);
    if(u)X(s*.072,0,u,.027,.051,brass,3,8);
    box(0,.108,u,.061,.052,.074,brass,3);
  }
  node(main,[s*1.084,slide,z+d*length]);
  box(0,0,-d*length/2,.087,.129,length-.147,steel,3);
  box(s*.043,0,-d*length/2,.01,.071,length-.352,rim,1);
  for(const k of sides)box(s*.039,k*.055,-d*length/2,.021,.019,length-.31,nickel,3);
  for(const u of [0,-d*length]){
    X(0,0,u,.128,u?.142:.099,nickel,3,24);
    X(s*.066,0,u,.021,u?.109:.071,iron,1,20);
    X(s*.082,0,u,.023,u?.071:.048,steel,3,8);
  }
  node(crosshead,[s*1.084,slide,z+d*length]);
  box(-s*.081,0,0,.065,.238,.274,iron,1);
  for(const k of sides)box(0,k*.115,0,.184,.037,.307,rim,1);
  X(-s*.043,0,0,.16,.051,steel,3,16);
  Z(0,0,d*.091,d*.772,.047,steel,3,16);
  Z(0,0,d*.109,d*.186,.071,iron,1,12);

  // Both expansion links lie in +Z of their drivers (independent of cylinder
  // orientation). Place each foot level with its return pin at angle zero.
  const ep=p+pi/2,fy=driver-returnR*sin(ep),fz=middle.zM+linkOffset;
  const L=linkOffset-returnR*cos(ep),reach=linkY-fy;
  rods.push({type:'rocking',node:eccentric,wheelset:middle.node,link,...axle,
    phaseRad:ep,crankRadiusM:returnR,lengthM:L});
  node(eccentric,[s*1.318,fy,fz]);
  box(0,0,-L/2,.042,.06,L,steel,3);
  box(s*.022,0,-L/2,.007,.021,L-.134,iron,1);
  for(const u of [0,-L]){
    X(0,0,u,.069,.072,nickel,3,16);
    X(s*.041,0,u,.017,.048,iron,1,12);
    X(s*.059,0,u,.021,.029,brass,3,8);
  }
  node(link,[s*1.416,linkY,fz]);
  for(const k of sides){
    beam([0,0,k*.035],[0,-reach*.53,k*.061+.025],.051,.041,iron,1);
    beam([0,-reach*.53,k*.061+.025],[0,-reach,k*.024],.051,.041,rim,1);
  }
  X(-s*.052,0,0,.185,.078,iron,1,16);
  X(s*.048,0,0,.031,.044,brass,3,8);
  X(0,-reach,0,.076,.067,rim,1,16);
  X(-s*.056,-reach,0,.167,.038,steel,3,16);
  X(s*.045,-reach,0,.019,.039,nickel,3,8);
  return [coupling,main,crosshead,eccentric,link];
}

for(const d of [1,-1]){
  const unit=d>0?'front':'rear',drivers=d>0?wheelsets.slice(1,4):wheelsets.slice(4,7);
  const engineTruck=axleTruck(unit+' engine','engine_'+unit,...drivers);
  const carrier=axleTruck(unit+' carrying axle','pony_'+unit,d>0?wheelsets[0]:wheelsets[7]);
  trucks.push(engineTruck,carrier);
  node(engineTruck.nodes[0]);
  engine(d,drivers);
  for(const s of [1,-1])engineTruck.nodes.push(...gear(d,s,unit,drivers[1]));
  node(carrier.nodes[0]);
  carryingFrame(d*pony);
}
await save(id,'Articulated Garratt freight locomotive',input,{
  role:'locomotive',service:'freight',gaugeM:1.435,lengthM:26,widthM:3.006,heightM:4.49,railheadYM:0,
  lamps:[{at:[0,3.744,12.01],truck:'front engine',kind:'electric',sizeM:.374}, ...[-.879,.879].map(x=>({at:[x,1.842,12.355],truck:'front engine',kind:'electric',sizeM:.22}))],
  bogieCentresZM:[-pivot,pivot],restsOnZM:[pivot,-pivot],trucks,exhausts,wheelsets,rods,animation:'rods',scaleSource:'authored'
});

// Verify the exported meshes. save() already checks budgets, exact bounds,
// tread contacts, flange depths and axle spacing on its own disk read.
async function verify(){
  const dir=new URL('../packs/'+id+'/',import.meta.url);
  const meta=JSON.parse(readFileSync(new URL('manifest.json',dir))).train;
  const raw=readFileSync(new URL('model.glb',dir));
  const {scene}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  scene.updateMatrixWorld(true);
  checkTrucks(scene,meta);
  const parts=new Map(),points=new Map(),owner=new Map();
  for(const part of scene.children){
    assert(!parts.has(part.name));
    parts.set(part.name,part);
    const vs=[];
    points.set(part,vs);
    part.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry,p=g.attributes.position;
      assert(g.index.array.every(i=>i<p.count));
      for(let i=0;i<p.count;i++)
        vs.push(new Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).sub(part.position));
    });
    assert(vs.length);
  }
  for(const truck of meta.trucks)for(const name of truck.nodes){
    assert(parts.has(name)&&!owner.has(name),name);
    owner.set(name,truck);
  }
  assert.deepEqual([...parts.keys()].filter(n=>!owner.has(n)),['fixed']);
  for(const r of meta.rods)for(const name of [r.node,r.crosshead,r.link].filter(Boolean))
    assert.equal(owner.get(name),owner.get(r.wheelset),name);

  // Two separating slabs in Y and Z. For each triangle in the cradle and
  // engines we require all three corners to be in the SAME safe half-space.
  // For |yaw| <= 25 deg, signed Z after yaw is at least the bound below:
  // inward projections use cos(0), outward ones use cos(25). This includes
  // both endpoints and every intermediate swing, with no gaps between tests.
  const yaw=25*pi/180,clear=.15;
  function inward(x,z){
    const dz=z-pivot;
    return pivot+dz*(dz>0?cos(yaw):1)-Math.abs(x)*sin(yaw);
  }
  function triangles(part,check){
    part.traverse(o=>{
      if(!o.isMesh)return;
      const {index,attributes}=o.geometry;
      const tri=[new Vector3(),new Vector3(),new Vector3()];
      for(let i=0;i<index.count;i+=3){
        tri.forEach((v,j)=>v.fromBufferAttribute(attributes.position,index.getX(i+j)).applyMatrix4(o.matrixWorld));
        check(tri);
      }
    });
  }
  const highY=1.81,innerZ=3.55,outerZ=7.25,eps=1e-6;
  triangles(parts.get('fixed'),tri=>{
    assert(tri.every(v=>Math.abs(v.z)<=outerZ+eps));
    assert(tri.every(v=>v.y>=highY-eps)||tri.every(v=>Math.abs(v.z)<=innerZ),JSON.stringify(tri));
  });
  const limits=new Map();
  for(const [i,z] of meta.restsOnZM.entries()){
    const tr=meta.trucks[2*i],carrier=meta.trucks[2*i+1],d=Math.sign(z);
    assert(Math.abs((tr.restsOnZM[0]+tr.restsOnZM[1])/2-z)<eps&&Math.abs(z)===pivot);
    // Allow 15 degrees even though on R30 the pony turns (11.4-6.9)/30 radians relative to the
    // engine. Include longitudinal shortening and allow unrestricted X.
    const turn=15*pi/180;
    const shift=pony-pivot-30*sin((pony-pivot)/30)*cos(.5/30);
    const frame=new Box3().setFromObject(parts.get(carrier.nodes[0]),true);
    const frameSpan=points.get(parts.get(carrier.nodes[0])).reduce((span,v)=>
      Math.max(span,Math.abs(v.z-d*pony)+Math.abs(v.x)*sin(turn)),0);
    const half=Math.max(frameSpan,.445+.802*sin(turn))+shift;
    const before=pony-half-clear,after=pony+half+clear;
    limits.set(tr,before);
    assert(frame.max.y>=.865&&carrier.restsOnZM.every(u=>u===d*pony));
    triangles(parts.get(tr.nodes[0]),tri=>{
      assert(tri.every(v=>inward(v.x,d*v.z)>=innerZ+clear));
      assert(tri.every(v=>v.y<=highY-clear)||tri.every(v=>inward(v.x,d*v.z)>=outerZ+clear),JSON.stringify(tri));
      assert(tri.every(v=>v.y>=frame.max.y+clear)||tri.every(v=>d*v.z<=before)||tri.every(v=>d*v.z>=after),JSON.stringify(tri));
    });
  }
  for(const w of meta.wheelsets){
    const wheel=parts.get(w.node);
    for(const v of points.get(wheel)){
      const flange=Math.abs(v.x)<.665&&Math.abs(Math.abs(v.x)-.65)<.025;
      const radius=Math.hypot(v.y,v.z);
      assert(radius<=w.radiusM+(flange?.025:0)+eps);
      assert(w.radiusM+radius<=highY-clear);
      assert(inward(v.x,Math.abs(w.zM)-radius)>=innerZ+clear);
    }
  }

  // Select a single machined face by its X plane, then measure its centre
  // from opposite rim points. Compare axes in YZ and verify the pin reaches
  // through the bearing in X. All measurements here are mesh-local.
  function centre(part,x,z,window){
    const vs=points.get(part).filter(v=>Math.abs(v.x-x)<eps&&Math.abs(v.z-z)<window);
    assert(vs.length>=12,part.name+' face at '+x);
    return new Box3().setFromPoints(vs).getCenter(new Vector3());
  }
  const world=(part,v)=>v.clone().applyMatrix4(part.matrixWorld);
  let error=0;
  function compare(a,b){
    error=Math.max(error,Math.hypot(a.y-b.y,a.z-b.z));
    assert(error<.0001,JSON.stringify({a,b}));
  }
  const steps=720,sweep=new Box3();
  function include(part){
    part.updateMatrixWorld(true);
    for(const v of points.get(part))sweep.expandByPoint(world(part,v));
  }
  for(const r of meta.rods){
    sweep.makeEmpty();
    const o=parts.get(r.node),rest=o.position.clone(),s=Math.sign(rest.x);
    const wheel=parts.get(r.wheelset),truck=owner.get(r.wheelset);
    const drivers=meta.wheelsets.filter(w=>owner.get(w.node)===truck).map(w=>parts.get(w.node));
    assert.equal(drivers.length,3);
    assert.equal(wheel,drivers[1]);
    const p=r.phaseRad,R=r.crankRadiusM,L=r.lengthM;
    const coupling=r.type==='coupling',rocking=r.type==='rocking',dir=r.cylinders==='behind'?-1:1;
    const other=parts.get(r.link||r.crosshead),base=other?.position.clone();
    const pins=drivers.map(w=>centre(w,s*(w!==wheel?1.014:rocking?1.384:1.236),0,.36));
    const eyes=coupling?drivers.map(w=>centre(o,-s*.049,w.position.z-wheel.position.z,.126)):
      [centre(o,-s*(rocking?.0345:.064),-dir*L,.153),centre(o,-s*(rocking?.0345:.064),0,.112)];
    const foot=rocking?centre(other,-s*.1395,0,.06):coupling?null:centre(other,s*.037,0,.06);
    if(coupling)drivers.forEach((w,j)=>assert(s*pins[j].x>=Math.abs(rest.x)+.049));
    else{
      assert(s*pins[1].x>=Math.abs(rest.x)+Math.abs(eyes[0].x));
      assert((rocking?-1:1)*s*(base.x+foot.x-rest.x)>0);
    }
    let reach,hand,alpha0;
    const alpha=(y,z)=>Math.atan2(z-base.z,y-base.y);
    if(rocking){
      reach=rest.distanceTo(new Vector3(rest.x,base.y,base.z));
      const D=Math.hypot(r.axleYM-base.y,r.axleZM-base.z);
      assert(D-R>Math.abs(L-reach)&&D+R<L+reach,'Link cannot complete its stroke');
      hand=Math.sign((r.axleYM-R*sin(p)-base.y)*(rest.z-base.z)-(r.axleZM+R*cos(p)-base.z)*(rest.y-base.y));
      alpha0=alpha(rest.y,rest.z);
    }
    for(let i=0;i<=steps;i++){
      const angle=2*pi*i/steps,a=angle+p;
      for(const w of drivers){w.rotation.x=angle;w.updateMatrixWorld(true)}
      // Mirror src/train.js moveRod on the loaded nodes. A common truck
      // transform preserves all pin-to-eye distances, including on curves.
      if(coupling){
        o.position.y=rest.y-R*(sin(a)-sin(p));
        o.position.z=rest.z+R*(cos(a)-cos(p));
        include(o);
        continue;
        }else{
      }
      const py=r.axleYM-R*sin(a),pz=r.axleZM+R*cos(a);
      if(rocking){
        const dy=py-base.y,dz=pz-base.z,D=Math.hypot(dy,dz);
        const along=(reach*reach-L*L+D*D)/(2*D),out=hand*sqrt(reach*reach-along*along);
        o.position.y=base.y+(dy*along-dz*out)/D;
        o.position.z=base.z+(dz*along+dy*out)/D;
        other.rotation.x=alpha(o.position.y,o.position.z)-alpha0;
      }else{
        const span=h=>dir*sqrt(L*L-h*h);
        const zc=pz+span(py-rest.y),zc0=r.axleZM+R*cos(p)+span(r.axleYM-R*sin(p)-rest.y);
        o.position.z=rest.z+(zc-zc0);
        other.position.z=base.z+(zc-zc0);
      }
      o.rotation.x=Math.atan2(dir*(py-o.position.y),dir*(o.position.z-pz));
      include(o);include(other);
      compare(world(o,eyes[0]),world(wheel,pins[1]));
      compare(world(o,eyes[1]),world(other,foot));
      if(i===0){
        assert(o.position.distanceTo(rest)<eps&&Math.abs(o.rotation.x)<eps);
        assert(other.position.distanceTo(base)<eps&&Math.abs(other.rotation.x)<eps);
      }
    }
    const d=Math.sign(wheel.position.z);
    assert(sweep.min.y>=0&&sweep.max.y<=highY-clear&&sweep.min.x>=-1.55&&sweep.max.x<=1.55);
    const near=d>0?sweep.min.z:-sweep.max.z,far=d>0?sweep.max.z:-sweep.min.z;
    assert(inward(1.55,near)>=innerZ+clear&&far<limits.get(truck),JSON.stringify({near,far,limit:limits.get(truck)}));
  }
  console.log({angles:steps+1,rods:meta.rods.length,maxErrorMM:error*1000,swingDegrees:[-25,25],clearanceM:clear});
}
await verify();
