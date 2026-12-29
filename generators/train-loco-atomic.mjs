// Radium Queen. Dimensions in metres. The two end frames can swing right out
// from under the hull. Keep the low part of the rigid chassis between them.
import {node,box,beam,rod,face,prism,ball,sides,axleTruck,save,pi,
  checkTrucks,checkWheelsets,checkExtras} from './pack.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Vector3,Triangle,Line3,Ray,Matrix4} from 'three';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {buildPackVehicle,Train} from '../src/train.js';
import {buildTrack} from '../src/world.js';
import {locate} from '../src/layout.js';
import {resistance} from '../src/drive.js';

const id='train-loco-atomic';
const input=`A Victorian scientific romance on rails. A great riveted iron hull with a blunt projecting ram prow, brass bands following its ribs. A domed pile amidships with thick round ports in brass bezels. A ring of tall brass control rods slides up through fixed guides on the dome. Within the ring an exposed brass governor with unequal visible details whirls on a vertical spindle. Banks of narrow radiator fins run down both flanks, dark iron until the edges dull red. Leave the ports and drivers visible between them. At the very back a cramped cab with slit windows behind a thick lead wall. Two great outside cylinders and working rods, four coupled axles, a six-wheel truck under the prow and another under the cab. Deep blue-black iron, worn bright brass, copper pipes and dark steel, small white headlamp. No chimney, coal, tender, lettering, logos, face, crew or interior. Make the silhouette and the two moving parts legible from the side.`;
const {sin,cos,sqrt}=Math;
const blue=0x183346,navy=0x10202d,black=0x10151b,iron=0x303d47,edge=0x596671,
  steel=0xb0c2c6,silver=0xe2e6df,brass=0xe4ae54,gold=0xffdc89,bronze=0x986327,
  copper=0xbe6539,slate=0x46515c;
const X=(x,y,z,l,r,c,m=1,n=12)=>rod([x-l/2,y,z],[x+l/2,y,z],r,c,m,n);
const Y=(x,a,b,z,r,c,m=1,n=16,t=1)=>rod([x,a,z],[x,b,z],r,c,m,n,t);
const Z=(x,y,a,b,r,c,m=1,n=16,t=1)=>rod([x,y,a],[x,y,b],r,c,m,n,t);
function pipe(path,r,c=copper){
  for(let i=1;i<path.length;i++)rod(path[i-1],path[i],r,c,3,8);
}
function around(n,fn){
  for(let i=0;i<n;i++)fn(i*2*pi/n,i);
}
// Turn a closed section [radius, station, colour, finish] about X or Y.
// The profiles also give the guides real bores, open at both ends.
function turn(x,y,z,axis,profile,n){
  const at=([r,h],a)=>axis==='x'?[x+h,y+r*cos(a),z+r*sin(a)]:[x+r*cos(a),y+h,z-r*sin(a)];
  around(n,a=>{
    const b=a+2*pi/n;
    profile.forEach((p,i)=>{
      const q=profile[(i+1)%profile.length];
      face([at(p,a),at(p,b),at(q,b),at(q,a)],p[2],p[3]??1);
    });
  });
}
// Mirror an axial section, retaining the finish of each interval.
function turnedSide(s,y,z,profile,n){
  if(s<0)profile=profile.map(([r,h],i)=>[r,-h,...profile[(i+profile.length-1)%profile.length].slice(2)]).reverse();
  turn(0,y,z,'x',profile,n);
}
// Small domed rivets have their backs buried in the plates.
function rivet(x,y,z,r,c,m=3){
  const s=Math.sign(x),rim=[];
  around(6,a=>rim.push([x-s*.012,y+r*cos(a),z+r*sin(a)]));
  if(s<0)rim.reverse();
  rim.forEach((p,i)=>face([p,rim[(i+1)%6],[x+s*.022,y,z]],c,m));
}
const axles=[9.6,8,6.4,3,1,-1,-3,-6.4,-8,-9.6];
const wheelsets=axles.map((zM,i)=>({node:'wheelset_'+(i+1),zM,radiusM:Math.abs(zM)>3?.46:.9}));
const trucks=[axleTruck('prow','truck_front',...wheelsets.slice(0,3)),
  axleTruck('cab','truck_rear',...wheelsets.slice(-3))];
const moving=[{node:'control_rods',kind:'slide',axis:'y',by:'rods',travelM:.6},
  {node:'governor',kind:'spin',axis:'y',by:'pile',perMin:120}];
const exhausts=[{type:'safety',positionM:[0,4.18,-1.58]},{type:'wisp',positionM:[1.31,3.38,5.1]}];
const glows=[],ports=[],fins=[];

// The backbone, raised running boards and two transverse seats for the trucks.
box(0,1.39,0,1.13,1.14,8.1,black,1);
box(0,1.925,0,2.83,.13,20.9,iron,1);
for(const s of sides){
  box(s*1.417,1.939,0,.026,.046,20.93,brass,3);
  for(let i=-41;i<=41;i++)rivet(s*1.417,1.889,i*.25,.018,edge,1);
  for(const z of [3,1,-1,-3]){
    box(s*.536,.94,z,.136,1.28,.49,iron,1);
    for(const d of sides)beam([s*.53,1.19,z],[s*.53,1.82,z+d*.79],.1,.12,edge,1);
  }
  for(const end of sides){
    box(s*.55,1.549,end*7.38,.25,.7,6.78,navy,1);
    box(s*.59,1.23,end*7.38,.29,.072,6.8,iron,1);
    box(s*1.31,1.728,end*8.81,.105,.28,3.42,blue,1);
    box(s*1.31,1.591,end*8.81,.129,.039,3.43,bronze,3);
    for(let j=0;j<6;j++){
      const z=end*(7.32+j*.574);
      beam([s*.63,1.29,z],[s*1.33,1.76,z],.086,.105,iron,1);
      X(s*1.37,1.723,z,.03,.047,brass,3,6);
    }
  }
}
for(const d of sides){
  box(0,1.46,d*10.57,2.98,.53,.29,navy,1);
  box(0,1.7,d*10.58,3.04,.065,.34,brass,3);
  box(0,1.20,d*10.58,3.04,.06,.34,edge,1);
  for(const s of sides){
    const x=s*.904;
    box(x,1.14,d*10.69,.45,.74,.11,iron,1);
    Z(x,1.01,d*10.69,d*11.01,.19,black,1,20,.73);
    Z(x,1.01,d*10.97,d*11.46,.102,steel,3);
    Z(x,1.01,d*11.415,d*11.5,.253,iron,1,24);
    for(const y of [1.27,1.58])for(const k of sides)Z(x+k*.163,y,d*10.73,d*10.79,.033,steel,3,6);
    for(let j=0;j<4;j++)Z(s*(.23+j*.11),1.47,d*10.7,d*10.75,.023,bronze,3,8);
  }
  box(0,1.144,d*10.72,.46,.56,.16,black,1);
  box(0,1.025,d*11.02,.19,.16,.58,edge,1);
  box(.056,1.025,d*11.32,.31,.23,.19,iron,1);
  box(.164,1.025,d*11.425,.096,.21,.15,edge,1);
  Y(0,.86,1.18,d*11.33,.06,bronze,3,8);
}

node('truck_seats');
for(const d of sides)box(0,1.26,d*8,2.22,.2,.62,iron,1);

node('hull');
// Armour plating. The same chines continue from the large central drum
// into a rising, narrowing beak. Strakes wrap around the actual sections.
const stations=[[-8.5,1.16,1.96,3.11],[-2.75,1.16,1.96,3.11],[-2.4,1.315,1.96,3.12],
  [2.4,1.315,1.96,3.12],[2.75,1.16,1.96,3.11],[7.3,1.16,1.96,3.11],
  [8.18,1.26,1.8,3.23],[9.35,1.115,1.79,3.05],[10.52,.74,1.82,2.81],
  [11.38,.275,1.91,2.42],[11.5,.213,1.95,2.35]];
function section([z,r,lo,hi],extra=0){
  const w=r+extra,b=lo-extra,t=hi+extra;
  return [[-w*.77,b],[w*.77,b],[w,b+.21],[w,t-.19],[w*.91,t-.062],[w*.68,t],
    [-w*.68,t],[-w*.91,t-.062],[-w,t-.19],[-w,b+.21]].map(([x,y])=>[x,y,z]);
}
// At the blunt tip the upper and lower bevels meet on each side. Keep
// both stations for matching the rings, but emit the shared corner once.
function hullFace(points,c,m){
  face(points.filter((p,i)=>!i||p.some((v,k)=>Math.fround(v)!==Math.fround(points[i-1][k]))),c,m);
}
function shell(a,b,cols,m){
  a.forEach((p,i)=>{
    const j=(i+1)%a.length;
    hullFace([p,a[j],b[j],b[i]],cols[i%cols.length],m);
  });
}
for(let i=1;i<stations.length;i++)shell(section(stations[i-1]),section(stations[i]),
  i===stations.length-1?[brass]:[black,navy,blue,slate,blue,navy,blue,slate,blue,navy],
  i===stations.length-1?3:1);
face(section(stations[0]).reverse(),black,1);
hullFace(section(stations.at(-1)),bronze,3);
function hullAt(z){
  const j=stations.findIndex(p=>p[0]>=z),a=stations[j-1],b=stations[j];
  return a.map((v,i)=>v+(b[i]-v)*(z-a[0])/(b[0]-a[0]));
}
for(const z of [-8,-7.33,-5.86,-4.35,-2.88,-2.33,-1.18,0,1.18,2.33,2.88,4.35,5.86,7.22,8.25,9.38,10.46,11.24]){
  const a=hullAt(z-.055),b=hullAt(z+.055);
  // Recess the central band under the floor of the open control well.
  if(z===0){a[3]-=.05;b[3]-=.05}
  shell(section(a,-.005),section(a,.04),[bronze],3);
  shell(section(a,.04),section(b,.04),[brass],3);
  shell(section(b,.04),section(b,-.005),[bronze],3);
  const [,w,lo,hi]=hullAt(z);
  for(const s of sides)for(let y=lo+.28;y<hi-.19;y+=.16)rivet(s*(w+.043),y,z,.029,gold);
}
// Ram cheeks, stem and a single hooded searchlight.
for(const s of sides){
  const path=stations.slice(6,-1).map(([z,w])=>[s*(w+.042),2.2,z]);
  pipe(path,.071,brass);
  for(let i=0;i<3;i++){
    const z=8.51+i*.6,[,w]=hullAt(z);
    X(s*w,2.57,z,.16,.169,bronze,3,20);
    X(s*(w+.07),2.57,z,.044,.128,black,1,20);
    for(let k=-1;k<=1;k++)box(s*(w+.106),2.57+k*.066,z,.035,.023,.224,edge,1);
  }
}
box(0,3.19,9.42,.37,.42,.49,iron,1);
Z(0,3.46,9.02,9.75,.261,navy,1,28,1.2);
Z(0,3.46,9.7,9.82,.327,brass,3,32);
Z(0,3.46,9.81,9.84,.264,black,1,32);
ball(0,3.46,9.848,.232,.232,.064,0xfff9e1,4,28);
for(const s of sides)X(s*.293,3.46,9.49,.09,.083,brass,3,10);

// Armoured wheelhouse. A separate thick lead bulkhead projects past its roof.
const wall=[[-1.45,1.98],[1.45,1.98],[1.45,3.72],[1.19,4.18],[.81,4.34],
  [-.81,4.34],[-1.19,4.18],[-1.45,3.72]];
prism(wall,-8.69,-8.18,slate,1);
prism(wall.map(([x,y])=>[x*1.014,y+.026]),-8.55,-8.43,edge,1);
prism(wall.map(([x,y])=>[x*.92,2+(y-2)*.93]),-10.58,-8.62,blue,1);
prism([[-1.44,3.849],[1.44,3.849],[1.26,4.101],[.8,4.257],[-.8,4.257],[-1.26,4.101]],-10.78,-8.71,navy,1);
for(const s of sides){
  box(s*1.439,3.86,-9.744,.063,.077,2.09,brass,3);
  for(const z of [-10.39,-9.43,-8.88]){
    box(s*1.346,2.929,z,.061,1.77,.067,iron,1);
    for(let i=0;i<9;i++)rivet(s*1.38,2.18+i*.197,z,.021,edge,1);
  }
  for(const z of [-9.915,-9.157]){
    const l=z< -9.5?.824:.421;
    box(s*1.353,3.487,z,.068,.35,l,brass,3);
    box(s*1.39,3.487,z,.032,.285,l-.054,black,1);
    box(s*1.41,3.487,z,.022,.194,l-.12,0x7097a0,2);
    box(s*1.418,3.7,z,.198,.034,l+.045,edge,1,[0,0,-s*.18]);
  }
  box(s*1.355,2.652,-9.916,.055,1.105,.779,navy,1);
  box(s*1.389,2.652,-9.916,.029,.987,.677,blue,1);
  Y(s*1.43,2.47,2.95,-9.69,.028,brass,3,10);
  for(const y of [2.47,2.95])X(s*1.406,y,-9.69,.09,.032,brass,3);
  box(s*.663,3.49,-10.593,1.02,.342,.068,bronze,3);
  box(s*.663,3.49,-10.635,.915,.205,.031,0x69939c,2);
  for(let i=0;i<6;i++)X(s*1.456,2.2+i*.256,-8.318,.046,.044,steel,1,8);
}

// Eight individually glazed inspection ports. Stepped lips and radial dogs
// sit outside the light-producing discs, even on the inside of the recess.
for(const s of sides)for(const z of [-1.77,-.59,.59,1.77]){
  const y=2.555;
  const profile=[[.448,1.268,navy],[.448,1.354,bronze,3],[.426,1.389,brass,3],
    [.426,1.435,brass,3],[.35,1.435,gold,3],[.33,1.457,bronze,3],[.304,1.457,black],
    [.304,1.268,black]];
  turnedSide(s,y,z,profile,32);
  around(10,a=>X(s*1.447,y+.385*cos(a),z+.385*sin(a),.038,.031,gold,3,6));
  for(const d of sides)box(s*1.417,y+d*.166,z-.411,.078,.102,.108,bronze,3);
  Y(s*1.427,y-.236,y+.236,z-.426,.032,steel,3,10);
  ports.push([s*1.423,y,z]);
}

// Four banks, interrupted by the central pile and its portholes. Each leaf
// has a dark web and a thin rolled outer lip. Feed and return headers sit
// above and below the webs, with branch pipes over the crown.
for(const s of sides)for(const d of sides){
  for(let i=0;i<27;i++){
    const z=d*(3.012+i*.155);
    const h=.96+.158*sin(i*pi/26);
    box(s*1.299,2.565,z,.389,h,.055,i%2?iron:navy,1);
    fins.push([s*1.502,2.565,z,h]);
  }
  for(const y of [2.065,3.086]){
    Z(s*1.268,y,d*2.85,d*7.218,.086,copper,3);
    for(let i=0;i<=3;i++)Z(s*1.268,y,d*(2.864+i*1.434),d*(2.945+i*1.434),.122,brass,3);
  }
  for(const k of [3.15,5.1,6.88]){
    pipe([[s*1.27,3.08,d*k],[s*1.18,3.243,d*k],[s*.69,3.243,d*k],[s*.53,3.08,d*k]],.063);
    X(s*.922,3.243,d*k,.082,.083,brass,3);
  }
  for(const x of [.29,.631]){
    Z(s*x,3.215,d*2.19,d*7.39,.076,x<.5?bronze:copper,3,12);
    for(let i=0;i<6;i++)Z(s*x,3.215,d*(2.43+i*.93),d*(2.51+i*.93),.094,brass,3,10);
  }
}
Y(1.31,3.071,3.333,5.1,.062,bronze,3);
turn(1.31,0,5.1,'y',[[.088,3.308,brass,3],[.088,3.38,gold,3],[.042,3.38,black],[.042,3.308,iron]],16);

// A low crown with an open well for the control gear. The valve chest
// and the two return manifolds extend over the ends of the pressure vessel.
for(const d of sides){
  box(0,3.238,d*1.807,1.74,.266,1.29,navy,1);
  for(const s of sides){
    Z(s*.566,3.346,d*1.24,d*2.37,.195,blue,1,20);
    for(const z of [1.397,1.86,2.28])Z(s*.566,3.346,d*z,d*(z+.059),.209,brass,3,20);
    pipe([[s*.57,3.32,d*2.34],[s*.57,3.32,d*2.55],[s*.346,3.21,d*2.76]],.096);
  }
}
turn(0,0,0,'y',[[1.305,3.02,blue],[1.305,3.239,brass,3],[1.317,3.248,brass,3],
  [1.317,3.308,blue],[1.266,3.475,blue],[1.178,3.606,blue],[1.056,3.692,brass,3],
  [.984,3.719,bronze,3],[.984,3.026,black]],48);
around(32,a=>rod([1.25*cos(a),3.388,1.25*sin(a)],[1.314*cos(a),3.417,1.314*sin(a)],.026,brass,3,6));
Y(0,3.095,3.129,0,1,black,1,40);
Y(0,3.125,3.266,0,.32,bronze,3,24);
Y(0,3.242,3.32,0,.24,iron,1,24);
for(const s of sides){
  const x=s*.192,z=-1.58;
  Y(x,3.335,3.589,z,.141,blue,1,20);
  Y(x,3.536,3.624,z,.154,brass,3,20);
  Y(x,3.59,4.084,z,.075,copper,3);
  for(let i=0;i<6;i++)Y(x,3.654+i*.065,3.685+i*.065,z,.103,bronze,3);
  turn(x,0,z,'y',[[.095,4.024,brass,3],[.145,4.141,brass,3],[.145,4.18,gold,3],
    [.091,4.18,black],[.06,4.024,black]],20);
}
const guides=[];
around(8,a=>{
  const x=.812*cos(a),z=.812*sin(a);
  guides.push([x,z]);
  turn(x,0,z,'y',[[.118,3.124,iron],[.118,3.576,bronze,3],[.092,3.604,brass,3],
    [.092,3.763,gold,3],[.119,3.765,brass,3],[.119,3.81,gold,3],
    [.067,3.81,black],[.067,3.124,black]],12);
  rod([1.04*cos(a),3.59,1.04*sin(a)],[.899*cos(a),3.59,.899*sin(a)],.052,bronze,3,10);
});

// Cylinder faces remain above the flanges throughout the swing. Guide rails
// are inboard of the connecting rods, leaving the small ends free to rock.
const slide=1.47,axisX=1.16;
node('cylinders');
for(const s of sides){
  const x=s*axisX;
  Z(x,slide,5.29,6.81,.319,blue,1,32);
  for(const z of [5.32,5.58,6.51,6.78])Z(x,slide,z-.046,z+.046,.348,brass,3,32);
  for(const d of sides){
    const z=6.05+d*.79;
    Z(x,slide,z-.063,z+.063,.34,iron,1,32);
    Z(x,slide,z,z+d*.116,.261,slate,1,28,.82);
    Z(x,slide,z+d*.104,z+d*.171,.114,bronze,3,20);
    around(12,a=>Z(x+.295*cos(a),slide+.295*sin(a),z+d*.062,z+d*.091,.025,steel,3,6));
  }
  for(const k of sides){
    box(s*.984,slide+k*.181,4.465,.136,.055,1.592,steel,3);
    box(s*.924,slide+k*.181,4.465,.041,.072,1.588,iron,1);
  }
  box(s*.978,1.757,3.75,.155,.206,.156,iron,1);
  box(s*.763,1.486,5.575,.331,.522,.526,iron,1);
  for(const z of [5.59,6.51])Y(x,1.72,1.907,z,.121,copper,3);
}

for(const [x,y,z] of ports){
  const name='port_'+(glows.length+1);
  node(name,[x,y,z]);
  X(0,0,0,.042,.307,0x143b43,0,36);
  glows.push({node:name,by:'pile',colour:'#14b84c',halo:.9});
}
node('fins');
// The rolled lip wraps the web by 6 mm at both ends and along both
// sides. Its outer face stands 27.5 mm proud of the web.
for(const [x,y,z,h] of fins)box(x,y,z,.038,h+.012,.067,0x32282a,1);
glows.push({node:'fins',by:'pile',colour:'#902411',above:.6});

node('control_rods',[0,3.144,0]);
for(const [x,z] of guides){
  Y(x,0,.748,z,.049,brass,3);
  Y(x,.696,.731,z,.078,bronze,3);
  Y(x,.731,.767,z,.088,gold,3);
  ball(x,.767,z,.074,.055,.074,brass,3,12);
}
node('governor',[0,3.326,0]);
Y(0,0,1.113,0,.062,brass,3,20);
for(const y of [.078,.347,.912,1.028])Y(0,y-.043,y+.043,0,.112,bronze,3,20);
for(const s of sides){
  const end=[s*.446,.585,0];
  beam([s*.058,.934,0],end,.063,.069,gold,3);
  beam([s*.058,.342,0],end,.047,.059,brass,3);
  ball(...end,.135,.144,.135,s>0?gold:bronze,3,20);
  Y(s*.446,.568,.603,0,.141,s>0?copper:brass,3,20);
  for(const y of [.342,.934])Z(s*.067,y,-.075,.075,.037,steel,3,8);
}
beam([0,1.079,0],[.361,1.079,0],.038,.046,brass,3);
ball(.363,1.079,0,.077,.077,.077,0xfff6c8,3,16);
ball(0,1.113,0,.093,.094,.093,gold,3,16);

// Three spring packs per side, two equalising beams and a central bolster.
// The highest pad is 176 mm below the flat underside of the transverse seat.
for(const truck of trucks){
  const mid=(truck.restsOnZM[0]+truck.restsOnZM[1])/2;
  node(truck.nodes[0],[0,0,mid]);
  box(0,.802,0,1.14,.146,.34,iron,1);
  // Crossmembers between axles. Longitudinal beams carry the pivot pad
  // inside the wheel backs, leaving the flanges free to turn.
  for(const d of sides){
    box(0,.593,d*.8,1.998,.151,.159,iron,1);
    box(d*.457,.711,0,.138,.194,1.738,navy,1);
  }
  Y(0,.862,.984,0,.436,black,1,20);
  for(const s of sides){
    box(s*.952,.592,0,.142,.139,4.019,navy,1);
    for(const z of [-1.6,0,1.6]){
      box(s*.97,.474,z,.216,.321,.365,black,1);
      X(s*1.09,.46,z,.069,.154,iron,1,12);
      X(s*1.133,.46,z,.037,.104,edge,1,12);
      X(s*1.158,.46,z,.028,.059,brass,3,8);
      for(let j=0;j<4;j++)box(s*1.014,.684+j*.043,z,.144,.031,.63+j*.17,j%2?edge:iron,1);
      box(s*1.024,.752,z,.177,.214,.12,bronze,3);
      for(const d of sides){
        box(s*.977,.71,z+d*.518,.128,.26,.085,navy,1);
        X(s*1.06,.78,z+d*.518,.056,.044,steel,3,8);
      }
    }
    for(const d of sides){
      const z=d*.8;
      beam([s*1.052,.469,z-.584],[s*1.052,.469,z+.584],.102,.094,edge,1);
      X(s*1.064,.469,z,.138,.093,iron,1);
      box(s*1.031,.621,z,.127,.32,.141,blue,1);
      X(s*1.146,.469,z,.042,.055,brass,3,8);
    }
  }
}

// Spoked wheels. Section follows the flange, tread and polished outer tyre.
const R=.30,phase=s=>s>0?0:pi/2;
for(const {node:name,zM,radiusM:r} of wheelsets){
  node(name,[0,r,zM]);
  const drive=r===.9;
  X(0,0,0,drive?1.64:1.948,drive?.11:.078,iron);
  for(const s of sides){
    const profile=[[r-.092,.635,iron],[r+.025,.635,edge],[r+.025,.659,edge],
      [r,.665,steel,3],[r,.77,silver,3],[r-.022,.788,steel,3],[r-.048,.801,iron],[r-.092,.801,navy]];
    turnedSide(s,0,0,profile,drive?40:20);
    const polar=(a,u,v=0)=>[u*cos(a)-v*sin(a),u*sin(a)+v*cos(a)];
    around(drive?18:9,a=>prism([[.094,-.044],[r-.089,-.026],[r-.089,.026],[.094,.044]]
      .map(([u,v])=>polar(a,u,v)),s*.728-.052,s*.728+.052,drive?slate:iron,1,'x'));
    X(s*.73,0,0,.218,drive?.193:.123,iron,1,16);
    if(!drive)continue;
    const a=phase(s)+pi/2,[y,z]=polar(a,R);
    prism([[0,-.16],[R,-.122],[R,.122],[0,.16]].map(([u,v])=>polar(a,u,v)),
      s*.822-.059,s*.822+.059,edge,1,'x');
    const arc=Array.from({length:17},(_,i)=>polar(a+pi+(i-8)*.09,.821));
    prism(arc,s*.8-.065,s*.8+.065,navy,1,'x');
    for(const t of [-.39,0,.39]){
      const [p,q]=polar(a+pi+t,.738);
      X(s*.875,p,q,.034,.029,bronze,3,8);
    }
    X(s*.864,0,0,.062,.112,steel,3,16);
    X(s*.898,0,0,.027,.068,brass,3,8);
    X(s*.849,y,z,.139,.13,iron,1,20);
    const tip=zM===1?1.236:1.059;
    X(s*(.913+tip)/2,y,z,tip-.913,.073,steel,3,20);
  }
}
const rods=[],angles=new Map(),L=3.55;
for(const s of sides){
  const side=s>0?'L':'R',p=phase(s),pinY=.9-R*sin(p),pinZ=1+R*cos(p);
  const coupling='rod_coupling_'+side,main='rod_main_'+side,crosshead='crosshead_'+side;
  const common={wheelset:'wheelset_5',crankRadiusM:R,phaseRad:p};
  rods.push({type:'coupling',node:coupling,...common},
    {type:'connecting',node:main,...common,lengthM:L,axleYM:.9,axleZM:1,crosshead});
  node(coupling,[s*.986,pinY,pinZ]);
  for(const z of [-3,-1,1]){
    box(0,0,z,.081,.132,1.86,steel,3);
    box(s*.041,0,z,.012,.058,1.731,iron,1);
    for(const d of sides)box(s*.043,d*.057,z,.016,.022,1.759,silver,3);
  }
  for(const z of [-4,-2,0,2]){
    X(0,0,z,.128,.148,steel,3,20);
    X(s*.071,0,z,.02,.103,iron,1,16);
    if(z)X(s*.09,0,z,.029,.071,brass,3,8);
    box(0,.152,z,.081,.052,.086,brass,3);
  }
  const reach=sqrt(L*L-(slide-pinY)**2),small=[s*axisX,slide,pinZ+reach];
  node(main,small);
  angles.set(main,Math.atan2(pinY-slide,reach));
  box(0,0,-L/2,.08,.144,L-.13,steel,3);
  box(s*.044,0,-L/2,.016,.07,L-.31,iron,1);
  for(const d of sides)box(s*.04,d*.063,-L/2,.023,.025,L-.26,silver,3);
  for(const z of [-L,0]){
    X(0,0,z,.14,z?.177:.121,silver,3,20);
    X(s*.083,0,z,.032,z?.128:.088,iron,1,16);
    X(s*.112,0,z,.032,z?.082:.06,brass,3,8);
  }
  node(crosshead,small);
  box(-s*.17,0,0,.145,.271,.374,edge,1);
  for(const d of sides)box(-s*.17,d*.13,0,.159,.04,.411,brass,3);
  X(-s*.068,0,0,.279,.064,steel,3,20);
  Z(0,0,.06,1.36,.052,steel,3,20);
  Z(0,0,.137,.253,.079,bronze,3,12);
}
await save(id,'Radium Queen',input,{
  role:'locomotive',service:'passenger',gaugeM:1.435,lengthM:23,widthM:3.042,heightM:4.533,railheadYM:0,
  lamps:[{at:[0,3.46,9.912],kind:'arc',sizeM:.464}],
  bogieCentresZM:[8,-8],restsOnZM:[3,-3],trucks,exhausts,wheelsets,rods,moving,glows,
  animation:'rods',scaleSource:'authored'
});

// The shared writer emits translations only. Add the two built angles to
// the GLB JSON chunk and retain its binary chunk unchanged.
const dir=new URL('../packs/'+id+'/',import.meta.url),file=new URL('model.glb',dir);
{
  const data=readFileSync(file),end=20+data.readUInt32LE(12);
  const doc=JSON.parse(data.subarray(20,end));
  for(const n of doc.nodes)if(angles.has(n.name)){
    const half=angles.get(n.name)/2;
    n.rotation=[sin(half),0,0,cos(half)];
  }
  const json=Buffer.from(JSON.stringify(doc)),pad=Buffer.alloc((4-json.length%4)%4,32);
  const out=Buffer.concat([data.subarray(0,20),json,pad,data.subarray(end)]);
  out.writeUInt32LE(out.length,8);
  out.writeUInt32LE(json.length+pad.length,12);
  writeFileSync(file,out);
}

// Read back the indexed surfaces from the file the game will load.
const raw=readFileSync(new URL('model.glb',dir));
const manifest=JSON.parse(readFileSync(new URL('manifest.json',dir)));
const {scene,parser}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
const meta=manifest.train,parts=new Map(),points=new Map(),faces=new Map();
const bounds=new Box3().setFromObject(scene,true);
const round=v=>v.toArray().map(x=>Math.round(x*1e5)/1e5);
assert.deepEqual(round(bounds.min),[-meta.widthM/2,-.025,-meta.lengthM/2]);
assert.deepEqual(round(bounds.max),[meta.widthM/2,meta.heightM,meta.lengthM/2]);
assert(scene.matrixWorld.equals(new Matrix4()));
assert.equal(parser.json.buffers.length,1);
assert(!parser.json.buffers[0].uri&&!parser.json.images);
let triangles=0,folded=0;
for(const part of scene.children){
  assert(!parts.has(part.name));
  parts.set(part.name,part);
  if(!angles.has(part.name))assert.deepEqual(part.quaternion.toArray(),[0,0,0,1]);
  assert.deepEqual(part.scale.toArray(),[1,1,1]);
  const vs=[],fs=[];
  points.set(part,vs);
  faces.set(part,fs);
  part.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry,p=g.attributes.position,start=vs.length;
    assert.equal(g.attributes.color.count,p.count);
    assert(g.index.array.every(i=>i<p.count));
    for(let i=0;i<p.count;i++){
      const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      assert(Number.isFinite(v.lengthSq()));
      if(v.y< -1e-6)assert(part.name.startsWith('wheelset_')&&Math.abs(Math.abs(v.x)-.65)<.025&&v.y>=-.025001);
      vs.push(new Vector3().fromBufferAttribute(p,i));
    }
    const at=i=>vs[start+g.index.getX(i)];
    const normal=new Vector3(),geometric=new Vector3();
    for(let i=0;i<g.index.count;i+=3){
      const f=[at(i),at(i+1),at(i+2)];
      Triangle.getNormal(...f,geometric);
      assert(geometric.lengthSq()>0,part.name+' zero-area triangle '+i/3);
      if(f.some((_,k)=>geometric.dot(normal.fromBufferAttribute(g.attributes.normal,g.index.getX(i+k)))<0))
        folded++;
      fs.push(f);
    }
  });
  triangles+=fs.length;
}
const materials=parser.json.materials.map(m=>m.name);
assert(triangles>=15000&&triangles<=80000&&materials.length<=8&&raw.length<10000000);
assert(materials.includes('Glass')&&materials.includes('Lamp glass'));
checkTrucks(scene,meta);
const wheels=meta.wheelsets.map(({node,zM,radiusM,jackshaft})=>{
  assert(!jackshaft);
  const w=parts.get(node);
  assert.deepEqual(w.position.toArray(),[0,radiusM,zM]);
  for(const v of points.get(w)){
    const flange=Math.abs(v.x)>.625&&Math.abs(v.x)<.665;
    const r=Math.hypot(v.y,v.z);
    assert(r<=radiusM+(flange ? .025:0)+1e-6);
  }
  for(const s of sides)for(const x of [.665,.77])
    assert(points.get(w).some(v=>Math.abs(v.x-s*x)<1e-6&&Math.abs(v.y+radiusM)<1e-6));
  return w;
});
// Crossmembers must clear the wheels of their own truck too. Use a box
// enclosing the full revolution of each wheel, excluding the axle itself
// which runs through the journal. All these parts yaw as a unit.
for(const tr of meta.trucks){
  const frame=parts.get(tr.nodes[0]);
  for(const name of tr.nodes.slice(1)){
    const wheel=parts.get(name),z=wheel.position.z-frame.position.z;
    for(const s of sides){
      const envelope=new Box3().setFromCenterAndSize(new Vector3(s*.732,.46,z),new Vector3(.222,.971,.971));
      for(const f of faces.get(frame))assert(!envelope.intersectsTriangle(new Triangle(...f)),name+' fouls frame');
    }
  }
}
assert.equal(folded,0);
assert.equal(manifest.schemaVersion,'1.6.0');
assert.equal(wheels.length,10);
assert.deepEqual(meta.wheelsets,wheelsets);
assert.deepEqual(meta.moving,moving);
assert.deepEqual(meta.glows,glows);
assert.deepEqual(meta.exhausts,exhausts);
assert.deepEqual(meta.rods,rods);
checkExtras(scene,meta);
checkWheelsets(scene,meta);
const expected=['fixed','truck_seats','hull','cylinders',...meta.trucks.map(t=>t.nodes[0]),...wheels.map(o=>o.name),
  ...meta.rods.flatMap(r=>[r.node,r.crosshead].filter(Boolean)),...moving.map(p=>p.node),...glows.map(p=>p.node)];
assert.deepEqual([...parts.keys()].sort(),expected.sort());
for(const [o,fs] of faces)assert(fs.length,o.name);
for(const g of glows){
  const o=parts.get(g.node);
  assert(o.isMesh&&o.material.emissive.getHex()===0);
  assert.equal(o.material.name,g.node==='fins'?'Iron':'Paint and masonry');
}

// Check the entire swept solids, including between samples. A fixed triangle
// within the axial interval must project outside the swept disc. A collapsed
// projection is a segment (or a point), not an empty triangle.
const governor=parts.get('governor'),controls=parts.get('control_rods');
const rotorR=Math.max(...points.get(governor).map(p=>Math.hypot(p.x,p.z)));
const rotorBox=new Box3().setFromObject(governor,true);
const swept=[{x:0,z:0,r:rotorR,lo:rotorBox.min.y,hi:rotorBox.max.y}];
const lift=moving[0].travelM,controlRest=controls.position.y;
for(const [x,z] of guides){
  const vs=points.get(controls).filter(v=>Math.hypot(v.x-x,v.z-z)<.1);
  for(const cap of [false,true]){
    const sub=vs.filter(v=>cap?v.y>.69:v.y<=.69);
    // Include the shaft up to its top inside the cap.
    const r=Math.max(...sub.map(v=>Math.hypot(v.x-x,v.z-z)));
    const lo=controls.position.y+Math.min(...sub.map(v=>v.y));
    const hi=controls.position.y+Math.max(...vs.map(v=>v.y))+lift;
    assert(Math.hypot(x,z)>rotorR+r);
    swept.push({x,z,r,lo,hi});
  }
}
assert(points.get(controls).every(p=>guides.some(([x,z])=>Math.hypot(p.x-x,p.z-z)<.1)));
for(const {x,z,r,lo,hi} of swept){
  assert(r>0&&Math.abs(x)+r<=1.55&&hi<=4.6&&lo>0);
  const centre=new Vector3(x,0,z),near=new Vector3();
  for(const [o,fs] of faces){
    if(o===governor||o===controls)continue;
    for(const f of fs){
      if(f.every(p=>p.y+o.position.y<lo)||f.every(p=>p.y+o.position.y>hi))continue;
      const t=new Triangle(...f.map(p=>new Vector3(p.x+o.position.x,0,p.z+o.position.z)));
      if(t.getArea()>1e-12)t.closestPointToPoint(centre,near);
      else{
        const line=[new Line3(t.a,t.b),new Line3(t.b,t.c),new Line3(t.c,t.a)]
          .sort((a,b)=>b.distanceSq()-a.distanceSq())[0];
        if(line.distanceSq()>0)line.closestPointToPoint(centre,true,near);
        else near.copy(t.a);
      }
      assert(near.distanceTo(centre)>r,'sweep obstructed by '+o.name+' '+JSON.stringify({x,z,r,lo,hi,f}));
    }
  }
}
function poseMachine(t){
  controls.position.y=controlRest+t*lift;
  governor.rotation.y=2*pi*t;
}
for(let i=0;i<=64;i++){
  poseMachine(i/64);
  for(const o of [controls,governor]){
    const b=new Box3().setFromObject(o,true);
    assert(b.max.y<=4.6&&b.min.y>0&&b.min.x>=-1.55&&b.max.x<=1.55);
  }
}
console.log({governorRadiusM:rotorR,raisedM:new Box3().setFromObject(controls,true).max.y});
poseMachine(0);

// Recover real circles from the turned faces at their machining stations.
// Neither crank phase nor nominal rod length determines a measured centre.
function circle(o,axis,at,r,n,select=()=>true){
  const vs=points.get(o).filter(v=>Math.abs(v[axis]-at)<1e-6&&select(v));
  const mid=new Box3().setFromPoints(vs).getCenter(new Vector3());
  const ring=vs.filter(v=>Math.abs(v.distanceTo(mid)-r)<1e-6);
  assert.equal(new Set(ring.map(v=>round(v).join())).size,n,o.name+' at '+at);
  return new Box3().setFromPoints(ring).getCenter(new Vector3());
}
const bearings=[],slides=[],cylinders=parts.get('cylinders');
for(const r of meta.rods){
  const link=parts.get(r.node),s=Math.sign(link.position.x);
  const main=r.type==='connecting';
  assert.equal(r.wheelset,'wheelset_5');
  const driven=main?[wheels[4]]:wheels.slice(3,7);
  for(const [i,wheel] of driven.entries()){
    const pin=circle(wheel,'x',s*.913,.073,20);
    assert(Math.abs(Math.hypot(pin.y,pin.z)-.30)<1e-6);
    assert(Math.abs(pin.y+.3*sin(phase(s)))<1e-6&&Math.abs(pin.z-.3*cos(phase(s)))<1e-6);
    const eye=main?circle(link,'x',-s*.07,.177,20,v=>v.z< -1):
      circle(link,'x',-s*.064,.148,20,v=>Math.abs(v.z-(2-i*2))<.25);
    bearings.push({wheel,pin,link,eye,kind:main?'big':'coupling'});
  }
  if(main){
    const cross=parts.get(r.crosshead);
    const eye=circle(link,'x',-s*.07,.121,20,v=>v.z> -1);
    const pin=circle(cross,'x',s*.0715,.064,20);
    bearings.push({wheel:cross,pin,link,eye,kind:'small'});
    const axis=[5.29,6.81].map(z=>circle(cylinders,'z',z,.319,32,v=>s*v.x>0));
    const shaft=[.06,1.36].map(z=>circle(cross,'z',z,.052,20));
    slides.push({axis,cross,shaft,min:Infinity,max:-Infinity});
    assert(Math.abs(link.rotation.x-angles.get(link.name))<1e-9);
  }
}
assert.equal(bearings.length,12);
assert.equal(slides.length,2);
const errors={coupling:0,big:0,small:0,piston:0};
function checkPins(){
  const along=new Vector3(1,0,0).transformDirection(scene.matrixWorld);
  for(const {wheel,pin,link,eye,kind} of bearings){
    const d=pin.clone().applyMatrix4(wheel.matrixWorld).sub(eye.clone().applyMatrix4(link.matrixWorld));
    // The caps are at different X stations on the same transverse pin.
    const mm=1000*d.cross(along).length();
    assert(mm<=1,kind+' error '+mm+' mm');
    errors[kind]=Math.max(errors[kind],mm);
  }
  for(const slide of slides){
    const {axis,cross,shaft}=slide;
    for(const p of shaft)for(const end of axis){
      const d=p.clone().applyMatrix4(cross.matrix).sub(end);
      const mm=1000*Math.hypot(d.x,d.y);
      assert(mm<=1);
      errors.piston=Math.max(errors.piston,mm);
    }
    const z=cross.position.z;
    slide.min=Math.min(slide.min,z);
    slide.max=Math.max(slide.max,z);
    assert(z-.206>3.669&&z+.206<5.261);
    assert(z+shaft[1].z>axis[0].z&&z+shaft[1].z<axis[1].z);
  }
}
checkPins();
// For two disjoint triangles the closest points are a vertex and a face,
// or two interior edge points. A piercing edge must also give distance zero.
const ray=new Ray(),hit=new Vector3(),u=new Vector3(),v=new Vector3(),w=new Vector3();
const triangle=new Triangle();
function triangleGapSq(a,b){
  let best=Infinity;
  for(const [f,g] of [[a,b],[b,a]]){
    triangle.set(...g);
    for(let i=0;i<3;i++){
      const p=f[i],q=f[(i+1)%3];
      best=Math.min(best,triangle.closestPointToPoint(p,hit).distanceToSquared(p));
      ray.origin.copy(p);
      ray.direction.subVectors(q,p).normalize();
      if(ray.intersectTriangle(...g,false,hit)&&hit.distanceToSquared(p)<=p.distanceToSquared(q))return 0;
    }
  }
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    u.subVectors(a[(i+1)%3],a[i]);
    v.subVectors(b[(j+1)%3],b[j]);
    w.subVectors(a[i],b[j]);
    const uu=u.lengthSq(),vv=v.lengthSq(),uv=u.dot(v),uw=u.dot(w),vw=v.dot(w);
    const det=uu*vv-uv*uv;
    if(det<=0)continue;
    const s=(uv*vw-vv*uw)/det,t=(uu*vw-uv*uw)/det;
    if(s>0&&s<1&&t>0&&t<1)best=Math.min(best,w.addScaledVector(u,s).addScaledVector(v,-t).lengthSq());
  }
  return best;
}

// Spatial hierarchy per part. Matrices below are local to the pack root:
// all moving and truck nodes are direct children. Transform bounds lazily
// and visit only branches that might improve the running minimum.
function splitFaces(fs,box){
  // Prefer tight clusters over equal counts. A single long frame rail or
  // deck face otherwise keeps many branches open right down to the leaves.
  const cost=(b,n)=>{
    const {x,y,z}=b.getSize(new Vector3());
    return n*(x*y+y*z+z*x);
  };
  let best=Infinity,groups;
  for(const axis of ['x','y','z']){
    const mid=(box.min[axis]+box.max[axis])/2;
    const l=[],r=[],a=new Box3(),b=new Box3();
    for(const f of fs){
      const left=f[0][axis]+f[1][axis]+f[2][axis]<3*mid;
      (left?l:r).push(f);
      const bounds=left?a:b;
      for(const p of f)bounds.expandByPoint(p);
    }
    if(!l.length||!r.length)continue;
    const score=cost(a,l.length)+cost(b,r.length);
    if(score<best){best=score;groups=[l,r]}
  }
  const m=fs.length>>1;
  return groups??[fs.slice(0,m),fs.slice(m)];
}
function tree(o,fs){
  const box=new Box3();
  for(const f of fs)for(const p of f)box.expandByPoint(p);
  const branch={o,box,count:fs.length,bounds:new Box3(),radius:0};
  if(fs.length===1){
    branch.face=fs[0];
    branch.placedFace=[new Vector3(),new Vector3(),new Vector3()];
  }
  else{
    const [l,r]=splitFaces(fs,box);
    branch.left=tree(o,l);
    branch.right=tree(o,r);
  }
  if(wheels.includes(o))branch.radius=branch.face
    ?Math.max(...branch.face.map(v=>Math.hypot(v.y,v.z)))
    :Math.max(branch.left.radius,branch.right.radius);
  return branch;
}
let frame=0;
function placed(branch){
  if(branch.frame!==frame){
    const {bounds,box,o,face,placedFace}=branch;
    if(face){
      for(let i=0;i<3;i++)placedFace[i].copy(face[i]).applyMatrix4(o.matrix);
      bounds.setFromPoints(placedFace);
    }else bounds.copy(box).applyMatrix4(o.matrix);
    // A spinning wheel's box tips up on a corner. Its swept cylinder
    // bounds the height much more tightly, regardless of the truck yaw.
    if(branch.radius&&!face){
      const {y,z}=o.position,axleZ=o.matrix.elements[2];
      const span=branch.radius*Math.hypot(o.matrix.elements[6],o.matrix.elements[10]);
      bounds.max.y=Math.min(bounds.max.y,y+branch.radius);
      bounds.min.y=Math.max(bounds.min.y,y-branch.radius);
      bounds.max.z=Math.min(bounds.max.z,z+Math.max(axleZ*box.min.x,axleZ*box.max.x)+span);
      bounds.min.z=Math.max(bounds.min.z,z+Math.min(axleZ*box.min.x,axleZ*box.max.x)-span);
    }
    branch.frame=frame;
  }
  return branch.bounds;
}
function nearest(a,b,best){
  const A=placed(a),B=placed(b);
  const dx=Math.max(0,A.min.x-B.max.x,B.min.x-A.max.x);
  const dy=Math.max(0,A.min.y-B.max.y,B.min.y-A.max.y);
  const dz=Math.max(0,A.min.z-B.max.z,B.min.z-A.max.z);
  if(dx*dx+dy*dy+dz*dz>=best)return best;
  if(a.count<b.count)return nearest(b,a,best);
  if(a.face)return Math.min(best,triangleGapSq(a.placedFace,b.placedFace));
  return nearest(a.right,b,nearest(a.left,b,best));
}


// Every truck against every other part, including the opposite truck. No
// drawbar, bearing or skirt exclusions. Build the local trees only once.
const trees=new Map();
for(const [o,fs] of faces)trees.set(o.name,tree(o,fs));

// A shared edge is fine. Two parallel patches covering the same area
// within 1 mm will fight for depth, even if their winding is opposite.
// Compare the exported triangles in the as-built pose, before the train
// starts moving. Allow one extra micron for GLB float rounding.
const planeTolerance=.001001;
function overlapsInPlane(a,b){
  const n=Triangle.getNormal(...a,new Vector3());
  const m=Triangle.getNormal(...b,new Vector3());
  if(Math.abs(n.dot(m))<1-1e-8)return false;
  if(b.some(p=>Math.abs(n.dot(p)-n.dot(a[0]))>planeTolerance)||
     a.some(p=>Math.abs(m.dot(p)-m.dot(b[0]))>planeTolerance))return false;
  // Separating axes of both triangles projected onto the first plane.
  const axis=new Vector3();
  for(const f of [a,b])for(let i=0;i<3;i++){
    axis.subVectors(f[(i+1)%3],f[i]).cross(n).normalize();
    const p=a.map(v=>axis.dot(v)),q=b.map(v=>axis.dot(v));
    if(Math.min(Math.max(...p),Math.max(...q))-Math.max(Math.min(...p),Math.min(...q))<=1e-9)return false;
  }
  return true;
}
function overlapCount(a,b){
  const A=placed(a),B=placed(b);
  for(const k of ['x','y','z']){
    if(A.min[k]>B.max[k]+planeTolerance||B.min[k]>A.max[k]+planeTolerance)return 0;
  }
  if(a.count<b.count)return overlapCount(b,a);
  if(a.face)return Number(overlapsInPlane(a.placedFace,b.placedFace));
  return overlapCount(a.left,b)+overlapCount(a.right,b);
}
scene.updateMatrixWorld(true);
assert.equal(trees.get('fins').count,108*12);
assert.equal(ports.length,8);
const overlaps={fins:0,ports:0};
for(const {node} of meta.glows){
  const target=trees.get(node);
  for(const other of trees.values())if(other!==target)
    overlaps[node==='fins'?'fins':'ports']+=overlapCount(target,other);
}
console.log({coplanarOverlaps:overlaps});
assert.deepEqual(overlaps,{fins:0,ports:0});

const groups=meta.trucks.map(truck=>{
  const own=truck.nodes.map(n=>trees.get(n));
  const rest=[...trees.values()].filter(t=>!own.includes(t));
  // Establish a tight upper bound from the two working faces first.
  rest.unshift(...rest.splice(rest.indexOf(trees.get('truck_seats')),1));
  assert(own.length===4&&own.every(t=>t.count)&&rest.length);
  return {name:truck.name,own,rest};
});
scene.rotation.y=pi/2;
const vehicle=buildPackVehicle(manifest,scene);
const uData=vehicle.userData;
assert.equal(uData.rods.length,4);
assert.equal(uData.moving.length,2);
assert.equal(uData.glows.length,9);
assert.equal(uData.trucks.length,2);
const steps=64,dt=1/60,ds=2*pi*.9/steps;
let speed=ds/dt;
for(let i=0;i<5;i++)speed=ds/dt+dt*resistance(speed,0);
function testBend(radius,hand,direction){
  const bend='R'+radius+hand+'*16';
  const line=buildTrack({runs:[{pieces:'S16:start S16*19 '+bend+' S16*20 '+bend}]});
  assert(!line.open.length&&!line.misses.length);
  const t=new Train(line,[vehicle],[]);
  t.auto=false;t.throttle=t.brake=0;t.dir=direction;
  const straight=line.segments.slice(0,20).reduce((s,p)=>s+p.len,0);
  const arc=line.lapM/2-straight;
  assert(Math.abs(arc-pi*radius*.287)<1e-6);
  const count=Math.ceil((arc+30)/ds);
  // Train.s is at the front buffer. The trailing buffer too must clear
  // the curve before the last pose (before the first when backing).
  const start=straight-3+(direction<0?count*ds:0);
  t.place(locate(line,'start',start));
  for(const w of uData.wheels)w.angle=0;
  const results=groups.map(({name})=>({name,gapSq:Infinity,yaw:0,shift:0}));
  for(let i=0;i<=count;i++){
    t.speed=direction*speed;
    t.update(i?dt:0);
    poseMachine(i%65/64);
    t.group.updateMatrixWorld(true);
    assert(Math.abs(t.s-direction*i*ds)<1e-8);
    for(const w of uData.wheels)assert(Math.abs(w.angle-t.s/w.radius)<1e-8);
    checkPins();
    frame++;
    for(const [j,{own,rest}] of groups.entries()){
      const result=results[j],frameNode=own[0].o;
      const yaw=Math.abs(frameNode.rotation.y),shift=Math.abs(frameNode.position.x);
      if(i===0||i===count)assert(yaw<1e-8&&shift<1e-8);
      result.yaw=Math.max(yaw,result.yaw);
      result.shift=Math.max(shift,result.shift);
      for(const a of own)for(const b of rest){
        const gapSq=nearest(a,b,result.gapSq);
        if(gapSq<result.gapSq){
          result.gapSq=gapSq;
          result.pair=a.o.name+' / '+b.o.name;
        }
      }
    }
  }
  const label=bend+' '+(direction>0?'forward':'backward');
  for(const {name,gapSq,pair,yaw,shift} of results){
    assert(Math.abs(yaw-8/(radius*.287))<.002&&shift>.6);
    console.log(label,name,count+1,'poses',sqrt(gapSq).toFixed(6),'m',pair,
      'max yaw',(yaw*180/pi).toFixed(3),'deg, shift',shift.toFixed(4),'m');
    assert(pair&&Number.isFinite(gapSq)&&gapSq>=(radius===144?.15:.05)**2,label+' '+name);
  }
  return label;
}
const runs=new Set();
for(const radius of [144,104])for(const hand of ['L','R'])for(const direction of [1,-1])
  runs.add(testBend(radius,hand,direction));
assert.equal(runs.size,8);
for(const {min,max} of slides)assert(max-min>.59);
console.log({triangles,materials,bytes:raw.length,stepsPerTurn:steps,maxErrorsMM:errors,
  crossheadsM:slides.map(({min,max})=>[min,max])});
