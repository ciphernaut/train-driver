import {box,prism,face,beam,rod,ball,node,sides,save,pi,axleTruck,checkTrucks} from './pack.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Vector3,Box3} from 'three';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {resistance} from '../src/drive.js';
import {CatmullRomCurve3, Matrix4, Line3, Triangle, Ray} from 'three';
import {buildPackVehicle,Train} from '../src/train.js';
import {engineFor} from '../src/roster.js';
import {DEFAULT_LAYOUT,locate} from '../src/layout.js';
import {buildTrack} from '../src/world.js';

const id='train-loco-turbine';
const input=`An experimental steam turbine express locomotive of about 1930, with a condensing tender. No cylinders, no pistons, no valve gear. A long boiler on a leading four-wheel bogie, three coupled driving axles and a trailing axle. Ahead of the driving wheels, low down between the bogie and the first driving axle, a bulging riveted gear case as wide as the frames, with two lagged steam pipes sweeping down into it from the smokebox sides; inside it (not seen) the turbine. Out of each side of the gear case comes a blind jackshaft with a heavy crank and counterweight, and one long coupling rod each side runs level from the jackshaft crank back over the three driving wheels. A fat lagged exhaust trunk runs back along one side of the boiler, over the cab roof's shoulder, to the tender. Split it into engine-side and tender-side sections, with a visible flexible joint and clearance through the swing, nothing rigid bridging the gap. The smokebox front is a round grille with a seven-bladed fan behind it; a short main chimney, and a smaller second chimney behind it. Safety valves on the firebox. A plain cab with side windows. The tender is a tall louvred box on two four-wheel bogies: four round openings in its roof, each with a five-bladed fan lying flat in it, and at its very back a horizontal drum, its axis along the track, half let into the tender's end. Experimental and a little ungainly: workshop grey boiler and tender, black frames and gear case, red buffer beams, brass and copper pipework, oil-stained. No lettering, numbers or logos, no crew.`;
// Warm highlights on cold grey steel. The darkest brown is oil collected
// around journal covers, drain plugs and the lower edges of castings.
const black=0x1b2025, soot=0x0d1217, oil=0x332a22, iron=0x333b40, rim=0x485155,
  grey=0x858e8d, edge=0x626e70, pale=0xa4adaa, steel=0xc7cecd, nickel=0x919c9f,
  red=0xb52b20, ox=0x751d17, brass=0xd4a354, copper=0xb7693e, lag=0xb2ab96;

// Axle sections, sprung journals and buffers adapted from our Pacific.
const {sin,cos,sqrt}=Math;
const X=(x,y,z,l,r,c,m=1,n=12)=>rod([x-l/2,y,z],[x+l/2,y,z],r,c,m,n);
const Y=(x,a,b,z,r,c,m=1,n=20,t=1)=>rod([x,a,z],[x,b,z],r,c,m,n,t);
const Z=(x,y,a,b,r,c,m=1,n=16,t=1)=>rod([x,y,a],[x,y,b],r,c,m,n,t);
const section=(s,x,w,points,c)=>prism(points,s*x-w/2,s*x+w/2,c,1,'x');
const studs=(s,x,y,z,count,dz,c=edge)=> {
  for(let i=0;i<count;i++)X(s*x,y,z+i*dz,.022,.021,c,1,6);
};
function pipe(path,r,c,n=8){
  for(let i=1;i<path.length;i++)rod(path[i-1],path[i],r,c,1,n);
}
const axles=[[10.15,.46],[8.55,.46],[6.65,.99],[4.45,.99],[2.25,.99],[.05,.99],
  [-1.82,.6],[-4.55,.5],[-6.15,.5],[-8.4,.5],[-10,.5]];
const wheelsets=axles.map(([zM,radiusM],i)=>({node:'wheelset_'+(i+1),zM,radiusM,
  ...(i===2?{jackshaft:true,axleYM:.99}:{})}));
const spin=(node,axis,perMin)=>({node,kind:'spin',by:'draught',axis,perMin});
const fans=[-4.4,-6.1,-7.8,-9.5];
const moving=[...fans.map((_,i)=>spin('fan_'+(i+1),'y',300)),spin('drum','z',40),spin('smokebox_fan','z',420)];
const trucks=[
  axleTruck('front bogie','bogie_front',wheelsets[0],wheelsets[1]),
  axleTruck('trailing axle','truck_trailing',wheelsets[6]),
  {name:'tender',restsOnZM:[-5.35,-9.2],nodes:['tender',...moving.slice(0,5).map(p=>p.node)]},
  axleTruck('tender front bogie','tender_bogie_front',wheelsets[7],wheelsets[8]),
  axleTruck('tender rear bogie','tender_bogie_rear',wheelsets[9],wheelsets[10])
];
const exhausts=[{type:'plume',positionM:[0,4.53,9.52]},{type:'gush',positionM:[0,.9,7.56]},
  {type:'safety',positionM:[0,4.34,.68]}];

// Revolve a closed profile (radius, axial distance, finish colour for the
// following edge). In the roof and rear wall the outer rim meets a rectangle.
function revolve(at,axis,profile,n=32){
  const point=([r,h,,rect],a)=>{
    const k=rect?1/Math.max(Math.abs(cos(a))/rect[0],Math.abs(sin(a))/rect[1]):r;
    const u=k*cos(a),v=k*sin(a);
    return (axis==='y'?[u,h,-v]:axis==='x'?[h,u,v]:[u,v,h]).map((p,i)=>p+at[i]);
  };
  for(let i=0;i<n;i++){
    const a=2*pi*i/n,b=2*pi*(i+1)/n;
    profile.forEach((p,j)=>{
      const q=profile[(j+1)%profile.length];
      face([point(p,a),point(p,b),point(q,b),point(q,a)],p[2],1);
    });
  }
}

// Continuous bends, with bands placed by distance along the insulated pipe.
function jacket(path,r,count,bands){
  const curve=new CatmullRomCurve3(path.map(p=>new Vector3(...p)));
  const {normals,binormals}=curve.computeFrenetFrames(count,false);
  const ring=(i,j)=>{
    const a=j*pi/8;
    return curve.getPointAt(i/count).addScaledVector(normals[i],r*cos(a))
      .addScaledVector(binormals[i],r*sin(a)).toArray();
  };
  for(let i=0;i<count;i++)for(let j=0;j<16;j++)
    face([ring(i,j),ring(i,j+1),ring(i+1,j+1),ring(i+1,j)],i%3?lag:0xa8a28f,0);
  for(let i=0;i<bands;i++){
    const t=(i+.5)/bands,d=.021/curve.getLength();
    rod(curve.getPointAt(t-d).toArray(),curve.getPointAt(t+d).toArray(),r+.012,i%3?rim:copper,1,16);
  }
}

// The frames step up at both ends to give the trucks room to turn.
box(0,1.61,2.47,1.16,.79,6.62,black,1);
box(0,1.67,-1.72,1.25,.39,1.84,iron,1);
box(0,1.59,9.32,1.24,.75,3.9,black,1);
box(0,1.93,9.08,1.64,.42,2.48,iron,1);
box(0,2.065,4.84,2.79,.12,9.84,iron,1);
box(0,1.35,10.88,2.8,.12,.97,rim,1);
box(0,1.6,-3.12,.25,.11,1.17,oil,1);
for(const s of sides){
  box(s*.52,1.01,2.47,.14,1.02,6.31,black,1);
  for(const z of [.05,2.25,4.45]){
    for(let i=0;i<4;i++)box(s*.54,.38+i*.048,z,.13,.039,1.27-.13*i,rim,1);
    box(s*.535,.46,z,.16,.26,.21,iron,1);
  }
  box(s*1.4,2.05,4.84,.074,.16,9.84,black,1);
  box(s*1.44,2.11,4.84,.021,.029,9.836,nickel,3);
  section(s,1.063,.74,[[2.13,9.75],[2.13,9.84],[1.39,10.58],[1.3,10.5]],iron);
  beam([s*1.42,2.1,9.78],[s*1.42,1.35,10.54],.055,.08,black,1);
  studs(s,1.44,2.03,.13,32,.304);
}

// Split casting with broad flanges and two concentric rows of fasteners.
// The smaller upper gear swells into the steam chest above the shaft.
const shaft=6.65;
X(0,.99,shaft,1.26,.802,black,1,40);
X(0,1.61,6.82,1.23,.48,black,1,32);
box(0,1.93,6.68,1.36,.34,1.71,black,1);
box(0,.97,shaft,1.36,.073,1.66,rim,1);
Z(0,.9,7.4,7.53,.113,oil,1,16);
Z(0,.9,7.53,7.56,.081,brass,3,8);
X(0,.9,7.51,.52,.036,copper);
for(const s of sides){
  for(const [y,z,r,n] of [[.99,shaft,.8,28],[1.63,6.82,.455,16]]){
    X(s*.63,y,z,.065,r,rim,1,40);
    X(s*.674,y,z,.05,r-.087,black,1,36);
    for(let i=0;i<n;i++){
      const a=2*pi*i/n,dy=cos(a),dz=sin(a);
      if(y>1&&dy<-.45)continue;
      X(s*.675,y+(r-.044)*dy,z+(r-.044)*dz,.042,.025,nickel,1,6);
      if(i%4===1)beam([s*.7,y+.12*dy,z+.12*dz],[s*.7,y+(r-.1)*dy,z+(r-.1)*dz],.038,.054,iron,1);
    }
  }
  for(const [x,r,c] of [[.701,.37,iron],[.719,.304,oil],[.735,.215,brass]])
    X(s*x,.99,shaft,.022,r,c,1,24);
  X(s*.72,1.68,6.875,.052,.17,rim,1,16);
  X(s*.754,1.68,6.875,.024,.094,brass,3,8);
  // Drips leave dark tapered streaks on the lower casing.
  for(const [dz,h] of [[-.23,.27],[-.17,.15],[.07,.31],[.22,.13]])
    section(s,.701,.005,[[.76,shaft+dz-.028],[.76,shaft+dz+.022],[.76-h,shaft+dz]],oil);
  jacket([[s*.78,3.22,8.93],[s*1.12,3.22,8.93],[s*1.24,3.08,8.74],
    [s*1.24,2.84,8.14],[s*1.19,2.65,7.6],[s*.95,2.45,7.24],[s*.47,1.93,7.16]],.151,23,8);
  X(s*.978,3.22,8.93,.089,.215,copper,1,24);
  Y(s*.48,1.96,2.19,7.16,.228,rim);
}

// Boiler courses, firebox, cladding seams and a recessed, barred smokebox.
Z(0,3.04,-.16,8.27,.958,grey,1,48,.95);
box(0,2.58,.69,1.93,1.05,1.67,grey,1);
// Only the outside of the thin cladding bands is visible.
function band(z0,z1,r,c){
  const point=(i,z)=>[r*sin(i*pi/20),3.04-r*cos(i*pi/20),z];
  for(let i=0;i<40;i++)
    face([point(i,z0),point(i+1,z0),point(i+1,z1),point(i,z1)],c,1);
}
for(const z of [.16,1.55,3.03,4.51,5.99,7.47,8.24]){
  const r=.977-.048*z/8.27;
  band(z-.04,z+.04,r,rim);
  band(z+.029,z+.043,r+.004,pale);
}
Z(0,3.04,8.23,10.12,.952,iron,1,48);
Z(0,3.04,10.12,10.15,.9,soot,1,40);
revolve([0,3.04,0],'z',[[.978,10.05,black],[.978,10.42,rim],[.932,10.48,iron],
  [.79,10.48,brass],[.77,10.46,black],[.77,10.05,black]],48);
for(let i=0;i<32;i++){
  const a=i*pi/16;
  Z(.867*cos(a),3.04+.867*sin(a),10.475,10.516,.026,nickel,1,6);
}
for(let i=-6;i<=6;i++){
  const x=i*.118,h=sqrt(.785**2-x*x);
  box(x,3.04,10.421,.023,2*h,.046,rim,1);
}
for(const s of sides)box(0,3.04+s*.29,10.451,1.49,.03,.027,black,1);

// Two unequal stacks, sanders, steam dome and pop valves.
for(const [z,r,h] of [[9.52,.318,4.53],[8.49,.204,4.34]]){
  Y(0,3.89,4.06,z,1.42*r,black,1,32,.65);
  Y(0,4.04,h-.086,z,.9*r,iron,1,32,1.13);
  Y(0,h-.1,h-.05,z,r,copper,1,32,1.18);
  Y(0,h-.05,h-.005,z,r*1.18,black,1,32);
  Y(0,h-.005,h,z,r*.99,0x080a0b,1,32);
}
for(const [z,r] of [[2.27,.423],[5.26,.338]]){
  Y(0,3.84,4.024,z,r*1.33,rim,1,28,.765);
  Y(0,4.02,4.21,z,r,grey,1,28);
  ball(0,4.205,z,r,.172,r,grey,1,28);
  Y(0,4.18,4.22,z,r+.009,edge,1,28);
}
for(const s of sides){
  Y(s*.154,3.93,4.12,.68,.133,iron);
  Y(s*.154,4.12,4.31,.68,.073,brass,3,12);
  Y(s*.154,4.27,4.34,.68,.1,rim);
  Z(s*1.049,3.48,-.11,8.8,.025,steel,3,8);
  for(let i=0;i<8;i++)X(s*.929,3.48,.21+1.19*i,.256,.03,iron,1,8);
  for(const y of [2.48,2.63]){
    Z(s*1.041,y,-.04,5.39,.039,copper,1,10);
    for(const z of [.33,1.95,3.55,5.15])X(s*.887,y,z,.367,.057,rim,1,8);
    X(s*1.036,y,5.39,.143,.088,brass,3,8);
  }
  for(const d of sides)pipe([[s*.26,4.09,5.26+d*.11],[s*.826,3.62,5.26+d*.11],
    [s*1.01,3.05,5.26+d*.11],[s*1.12,2.11,5.54+d*.13]],.029,oil);
}

// Steel cab with a shallow crown and dropped eaves under the return main.
box(0,1.65,-1.33,2.88,.13,2.66,black,1);
box(0,2.775,-1.33,2.745,2.15,2.56,grey,1);
prism([[-1.37,3.82],[-.63,4.118],[0,4.16],[.63,4.118],[1.37,3.82]],-2.61,-.05,grey,1);
const roof=[[-1.5,3.834],[-.62,4.174],[0,4.225],[.62,4.174],[1.5,3.834]];
for(let i=1;i<roof.length;i++){
  const [a,b]=roof[i-1],[c,d]=roof[i];
  prism([[a,b],[c,d],[c,d-.066],[a,b-.066]],-2.69,.037,iron,1);
}
box(0,4.252,-1.35,1.01,.165,.78,black,1);
box(0,4.343,-1.35,1.08,.051,.87,edge,1);
for(const s of sides){
  for(const z of [-.735,-1.865]){
    box(s*1.382,3.307,z,.046,.886,1.016,black,1);
    box(s*1.409,3.307,z,.021,.804,.928,0x638595,2);
    box(s*1.427,3.307,z+.147,.035,.81,.036,rim,1);
    box(s*1.414,2.85,z,.106,.059,1.06,brass,3);
    box(s*1.381,2.216,z,.039,.919,1.04,edge,1);
    box(s*1.402,2.216,z,.017,.851,.974,grey,1);
  }
  for(const z of [-2.62,-.04]){
    box(s*1.124,3.348,z,.428,.793,.059,black,1);
    box(s*1.124,3.348,z,.358,.717,.073,0x638595,2);
  }
  studs(s,1.386,1.763,-2.53,14,.183);
  Y(s*1.45,1.67,2.85,-2.525,.027,nickel,3,8);
  for(const y of [1.71,2.83])X(s*1.408,y,-2.525,.121,.028,rim);
  // The steps hang aft of the trailing springs.
  for(const z of [-2.89,-2.72])box(s*1.1,1.086,z,.06,1.096,.05,iron,1);
  for(let i=0;i<4;i++)box(s*1.139,.56+i*.338,-2.805,.344,.052,.25,rim,1);
  box(s*1.1,1.615,-2.72,.314,.078,.41,iron,1);
}
// End beams, sprung buffers, screw links and oil lamps.
function endGear(s){
  // Move both Pacific beams out a quarter metre for the longer wheelbase.
  const offset=.25;
  box(0,1.063,s*(11.056+offset),2.94,.398,.217,red,1);
  box(0,.886,s*(11.063+offset),2.96,.052,.238,ox,1);
  box(0,1.045,s*(11.265+offset),.207,.197,.378,iron,1);
  for(const t of sides){
    const x=t*.875;
    box(x,1.049,s*(11.176+offset),.37,.354,.057,ox,1);
    for(const [a,b,r,c] of [[11.18+offset,11.74,.133,iron],[11.72,11.779,.15,rim],[11.76,11.947,.09,steel],[11.94,12,.205,black]])
      Z(x,1.045,s*a,s*b,r,c);
    for(const d of sides)for(const y of [.92,1.181])Z(x+d*.139,y,s*(11.201+offset),s*(11.228+offset),.025,nickel,1,6);
    pipe([[t*.065,1.05,s*11.65],[t*.071,.735,s*11.78],[0,.689,s*11.78]],.031,edge);
    pipe([[t*.412,1.025,s*(11.161+offset)],[t*.463,.766,s*11.537],[t*.317,.491,s*11.592]],.042,soot);
    const lampZ=s>0?11.241:-11.329,lampX=t*(s>0?1.041:1.233);
    box(lampX,1.471,lampZ,.19,.252,.187,black,1);
    if(s<0)box(lampX,1.352,-11.213,.225,.072,.424,iron,1);
    Z(lampX,1.693,lampZ-s*.092,lampZ+s*.133,.16,black);
    Z(lampX,1.693,lampZ+s*.132,lampZ+s*.168,.153,nickel,3);
    Z(lampX,1.693,lampZ+s*.167,lampZ+s*.191,.124,s>0?0xffe7af:0x951e14,4);
    Y(lampX,1.829,1.936,lampZ,.073,rim,1,10);
    if(s>0){
      beam([t*.766,1,11.26],[t*.713,.219,11.39],.099,.112,red,1);
      box(t*.713,.198,11.387,.254,.139,.094,ox,1);
    }
  }
}
endGear(1);

// Each end of the expansion joint carries its own clamp and corrugations.
// No shared mesh across the hinge. The two flat terminal faces are also
// the nearest sections of the trunk, even at maximum tender swing.
function bellows(z,d){
  const at=t=>z+t*d;
  Z(-1.18,4.27,z,at(.27),.216,oil,1,32);
  Z(-1.18,4.27,at(.216),at(.282),.258,copper,1,32);
  for(let i=0;i<4;i++){
    const a=.052*i;
    Z(-1.18,4.27,at(a),at(a+.028),.237,i?black:rim,1,32);
  }
}
node('return_main');
jacket([[-.45,1.93,6.31],[-.78,2.41,6.22],[-1.213,2.84,6.04],[-1.24,3.18,5.6],
  [-1.24,3.21,4.8],[-1.24,3.21,2.19],[-1.22,3.37,1.58],[-1.18,4.16,.67],
  [-1.18,4.27,.2],[-1.18,4.27,-2.55]],.208,50,20);
bellows(-2.75,1);
for(const z of [2.51,4.83]){
  box(-1.231,2.58,z,.099,.953,.097,rim,1);
  box(-1.231,2.996,z,.31,.107,.124,iron,1);
}

node('tender');
endGear(-1);
box(0,1.311,-7.46,2.91,.177,7.82,iron,1);
box(0,1.48,-6.95,2.84,.21,6.8,black,1);
box(0,2.634,-6.565,2.7,2.12,6.03,soot,1);
box(0,3.721,-6.95,2.7,.19,6.8,soot,1);
box(0,2.65,-3.604,2.76,2.29,.108,grey,1);
// Round rear aperture and a deep well, leaving the drum free along its length.
revolve([0,2.6,-10.35],'z',[[.89,.77,oil],
  [.89,-.052,iron],[.973,-.052,grey],[.973,0,grey],[0,0,grey,[1.05,1.05]],
  [0,.77,soot,[1.05,1.05]]],40);
for(const s of sides){
  box(s*1.2,2.6,-9.965,.3,2.1,.77,grey,1);
  box(s*1.395,2.74,-6.95,.095,2.38,6.8,grey,1);
  box(s*1.419,1.406,-7.46,.087,.092,7.82,black,1);
  box(s*1.438,3.965,-6.95,.184,.135,6.8,rim,1);
  box(s*1.1,3.93,-6.95,.5,.228,6.8,grey,1);
  // Eight inset banks of sloping blades with alternating worn edges.
  for(let i=0;i<8;i++){
    const z=-3.975-i*.85;
    box(s*1.445,2.829,z,.026,1.88,.748,soot,1);
    for(let j=0;j<13;j++)
      box(s*1.466,1.969+j*.143,z,.053,.111,.721,j%3?edge:0x728080,1,[0,0,s*.61]);
    box(s*1.464,1.879,z,.104,.054,.77,pale,1);
    box(s*1.462,3.79,z,.094,.064,.77,iron,1);
    for(const y of [1.69,3.897])studs(s,1.45,y,z-.283,3,.283,nickel);
  }
  for(let i=0;i<=8;i++)box(s*1.454,2.7,-3.586-i*.841,.064,2.31,.046,grey,1);
  Z(s*1.449,1.569,-10.38,-3.57,.039,copper,1,10);
  for(const z of [-3.75,-6.1,-8.13,-10.18])Z(s*1.449,1.569,z-.044,z+.044,.057,oil,1,10);
  for(const y of [1.87,2.54,3.29])box(s*1.195,y,-10.369,.236,.42,.06,edge,1);
}
for(const z of fans){
  revolve([0,0,z],'y',[[.792,3.81,soot],[.792,4.045,rim],[.813,4.081,iron],
    [.813,4.105,nickel],[.764,4.105,black],[.764,3.81,black]],40);
  revolve([0,0,z],'y',[[0,3.81,grey,[.85,.85]],[0,4.044,grey,[.85,.85]],
    [.791,4.044,edge],[.791,3.81,soot]],40);
  for(const s of sides)for(const t of sides)Y(s*.693,4.044,4.077,z+t*.693,.036,iron,1,6);
}
for(const x of [.94,1.32])Y(x,1.4,4.18,-10.562,.029,iron,1,10);
for(const y of [1.49,3.83])for(const x of [.94,1.32])Z(x,y,-10.57,-10.29,.035,rim);
for(let i=0;i<10;i++)X(1.13,1.548+.28*i,-10.568,.437,.027,nickel,1,8);
// Return header drops into the front corner, well outside the first fan.
// Keep it last in each tender finish for the independent surface test below.
jacket([[-1.18,4.27,-3.51],[-1.18,4.27,-3.78],[-1.18,4.254,-4.04],
  [-1.18,4.166,-4.19],[-1.18,4.04,-4.266],[-1.18,3.92,-4.29]],.208,12,3);
bellows(-3.31,-1);

node('drum',[0,2.6,-10.35]);
Z(0,0,.69,.767,.173,oil,1,16);
Z(0,0,-.723,.71,.753,edge,1,40);
for(const z of [-.674,-.06,.62])Z(0,0,z-.05,z+.05,.826,black,1,40);
for(let i=0;i<12;i++){
  const a=i*pi/6;
  box(.769*cos(a),.769*sin(a),0,.086,.129,1.33,i%3?iron:copper,1,[0,0,a]);
  Z(.689*cos(a),.689*sin(a),-.786,-.718,.046,brass,3,6);
}
Z(0,0,-.771,-.718,.616,rim,1,36);
Z(0,0,-.8,-.765,.483,iron,1,36);
Z(0,0,-.865,-.799,.21,brass,3,12);
for(let i=0;i<5;i++){
  const a=i*2*pi/5;
  box(.344*cos(a),.344*sin(a),-.812,.308,.065,.04,edge,1,[0,0,a]);
}

// Pitched blades with swept leading edges and a bronze wear strip at the tip.
// A common right-handed disc frame, viewed along +Y from above or +Z in front.
function fan(name,pos,n,r){
  node(name,pos);
  const vertical=n===7;
  const point=(x,y,h)=>vertical?[x,y,h]:[x,h,-y];
  const boss=(a,b,w,c)=>rod(point(0,0,a),point(0,0,b),w,c,1,24);
  boss(vertical?-.121:-.128,-.081,.067,black);
  boss(-.083,.042,.161,iron);
  boss(.041,.084,.13,copper);
  boss(.084,.099,.08,brass);
  for(let i=0;i<n;i++){
    const a=pi/2+i*2*pi/n;
    const corner=(j,k,d)=>{
      const u=[.127,.336,.61,r][j],v=[0,-.035,-.124,-.191][j]+k*[.051,.124,.159,.116][j];
      return point(u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),k*[.043,.055,.045,.029][j]+d*.013);
    };
    for(let j=0;j<3;j++){
      for(const d of sides){
        const sheet=[corner(j,-1,d),corner(j+1,-1,d),corner(j+1,1,d),corner(j,1,d)];
        if(d<0)sheet.reverse();
        const c=j===2?brass:d<0?rim:vertical?steel:pale;
        face(sheet.slice(0,3),c,1);
        face([sheet[0],sheet[2],sheet[3]],c,1);
        const lip=[corner(j,d,-1),corner(j+1,d,-1),corner(j+1,d,1),corner(j,d,1)];
        face(d<0?lip:lip.reverse(),edge,1);
      }
    }
    for(const j of [0,3]){
      const end=[corner(j,-1,-1),corner(j,1,-1),corner(j,1,1),corner(j,-1,1)];
      face(j?end:end.reverse(),copper,1);
    }
  }
}
fans.forEach((z,i)=>fan(moving[i].node,[0,3.946,z],5,.67));
fan('smokebox_fan',[0,3.04,10.273],7,.679);
// Each frame and its journals follow the same axles, independently of the body.
for(const truck of trucks){
  const [frame,...names]=truck.nodes;
  if(frame==='tender')continue;
  node(frame);
  const [front,rear]=truck.restsOnZM,z=(front+rear)/2;
  const l=frame==='bogie_front'?2.64:frame==='truck_trailing'?1.2:2.28;
  box(0,.889,z,1.932,.243,.381,iron,1);
  for(const s of sides){
    const drop=frame==='bogie_front' ? .105 : 0;
    box(s*.964,.849-drop,z,.159,.193,l,black,1);
    box(s*.983,.931-drop,z,.2,.051,l,iron,1);
    for(const name of names){
      const {zM:z,radiusM:r}=wheelsets.find(w=>w.node===name);
      box(s*.961,r+.119,z,.22,.42,.333,iron,1);
      X(s*1.089,r,z,.167,.157,black,1,12);
      X(s*1.184,r,z,.052,.117,oil,1,8);
      X(s*1.214,r,z,.023,.053,brass,1,8);
      const springY=r;
      for(const d of sides){
        const span=.505;
        box(s*1.066,r+.137,z+d*.205,.129,.471,.069,iron,1);
        for(let i=0;i<4;i++)
          beam([s*1.09,springY+.259+i*.037,z],[s*1.09,springY+.34+i*.034,z+d*(span-i*.039)],.104,.031,i%2?rim:iron,1);
        box(s*1.084,springY+.409,z+d*(span-.056),.157,.174,.079,black,1);
      }
      box(s*1.096,springY+.331,z,.152,.186,.144,iron,1);
    }
  }
}

// Open wheels. Each hoop is a swept radial profile, so the flanges and treads
// share the same angles and the rail contact points land on the cardinal axes.
function tyre(s,r,n){
  const profile=[[.635,r-.095],[.635,r+.025],[.659,r+.025],[.665,r],[.77,r],
    [.789,r-.018],[.801,r-.055],[.801,r-.095]];
  const cols=[rim,edge,edge,steel,nickel,steel,iron,black];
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
const R=.33,phase=s=>s>0?0:pi/2;
for(const {node:name,radiusM:r,zM,jackshaft} of wheelsets){
  node(name,[0,r,zM]);
  const drive=r===.99;
  X(0,0,0,drive?1.68:1.948,drive ? .127:.08,iron,1,12);
  for(const s of sides){
    const polar=(a,u,v=0)=>[u*cos(a)-v*sin(a),u*sin(a)+v*cos(a)];
    if(!jackshaft){
      tyre(s,r,drive?48:24);
      const count=drive?18:8;
      for(let j=0;j<count;j++){
        const a=j*2*pi/count;
        section(s,.733,.102,[[.1,-.047],[r-.093,-.028],[r-.093,.028],[.1,.047]]
          .map(([u,v])=>polar(a,u,v)),drive?rim:iron);
      }
    }
    X(s*(jackshaft ? .819:.74),0,0,jackshaft ? .116:.234,drive ? .209:.133,iron,1,16);
    X(s*.865,0,0,.034,drive ? .132:.084,oil,1,12);
    X(s*.891,0,0,.023,drive ? .091:.06,nickel,1,8);
    if(!drive)continue;
    const a=phase(s)+pi/2,[y,z]=polar(a,R);
    const web=pts=>section(s,.832,.122,pts.map(([u,v])=>polar(a,u,v)),jackshaft?edge:rim);
    web([[0,-.172],[R,-.132],[R,.132],[0,.172]]);
    if(jackshaft)web([[0,-.179],[-.371,-.299],[-.371,.299],[0,.179]]);
    const radius=jackshaft ? .555:.92;
    const arc=Array.from({length:17},(_,i)=>polar(a+pi+(i-8)*(jackshaft ? .123:.096),radius));
    section(s,.827,.134,arc,black);
    section(s,.896,.016,arc.map(([u,v])=>[u*.972,v*.972]),jackshaft?rim:iron);
    for(const d of [-.46,0,.46]){
      const [v,u]=polar(a+pi+d,radius*.878);
      X(s*.914,v,u,.019,.029,brass,1,8);
    }
    X(s*.843,y,z,.16,.14,edge,1,20);
    X(s*.996,y,z,.168,.072,steel,3,20);
    X(s*1.094,y,z,.028,.093,oil,1,16);
    X(s*1.119,y,z,.022,.066,brass,3,8);
  }
}

const rods=[];
for(const s of sides){
  const name='rod_coupling_'+(s>0?'L':'R'),p=phase(s);
  rods.push({type:'coupling',node:name,wheelset:'wheelset_4',crankRadiusM:R,phaseRad:p});
  node(name,[s*1.002,.99-R*sin(p),3.35+R*cos(p)]);
  for(const z of [-2.2,0,2.2]){
    box(0,0,z,.079,.127,1.968,nickel,3);
    box(s*.04,0,z,.009,.061,1.865,oil,1);
    for(const d of sides)box(s*.039,d*.055,z,.02,.021,1.94,steel,3);
  }
  for(const z of [-3.3,-1.1,1.1,3.3]){
    revolve([0,0,z],'x',[[.153,-.063,steel],[.153,.063,nickel],[.083,.063,oil],[.083,-.063,nickel]],20);
    box(0,.163,z,.079,.058,.082,brass,3);
  }
}
await save(id,'Steam turbine locomotive',input,{
  role:'locomotive',service:'passenger',gaugeM:1.435,lengthM:24,widthM:3.06,heightM:4.53,railheadYM:0,
  lamps:sides.map(s=>({at:[s*1.041,1.693,11.432],kind:'oil',sizeM:.248})),
  bogieCentresZM:[-7.275,9.35],restsOnZM:[4.45,.05],trucks,exhausts,wheelsets,rods,moving,
  animation:'rods',scaleSource:'authored'
});

// Read back the indexed surfaces from the file the game will load.
const dir=new URL('../packs/'+id+'/',import.meta.url);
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
let triangles=0,folded=0,coplanar=0;
for(const part of scene.children){
  assert(!parts.has(part.name));
  parts.set(part.name,part);
  assert.deepEqual(part.quaternion.toArray(),[0,0,0,1]);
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
      vs.push(v.sub(part.position));
    }
    const at=i=>vs[start+g.index.getX(i)];
    const normal=new Vector3(),geometric=new Vector3();
    for(let i=0;i<g.index.count;i+=3){
      const f=[at(i),at(i+1),at(i+2)];
      Triangle.getNormal(...f,geometric);
      if(f.some((_,k)=>geometric.dot(normal.fromBufferAttribute(g.attributes.normal,g.index.getX(i+k)))<0))
        folded++;
      f.finish=o.material.name;
      fs.push(f);
    }
  });
  triangles+=fs.length;
}
const materials=parser.json.materials.map(m=>m.name);
assert(triangles>=15000&&triangles<=80000&&materials.length<=8&&raw.length<10000000);
assert(materials.includes('Glass')&&materials.includes('Lamp glass'));
checkTrucks(scene,meta);
const wheels=meta.wheelsets.map(({node,zM,radiusM,axleYM,jackshaft})=>{
  const w=parts.get(node);
  assert.deepEqual(w.position.toArray(),[0,axleYM??radiusM,zM]);
  for(const v of points.get(w)){
    const flange=Math.abs(v.x)>.625&&Math.abs(v.x)<.665;
    const r=Math.hypot(v.y,v.z);
    if(jackshaft)assert(axleYM-r>=.1);
    else assert(r<=radiusM+(flange ? .025:0)+1e-6);
  }
  if(!jackshaft)for(const s of sides)for(const x of [.665,.77])
    assert(points.get(w).some(v=>Math.abs(v.x-s*x)<1e-6&&Math.abs(v.y+radiusM)<1e-6));
  return w;
});

// Test the full swept cylinder against the fixed triangles in the same
// assembly. Project each axially relevant triangle onto the rotor plane.
const tender=parts.get('tender'),fixed=parts.get('fixed');
for(const {node,axis} of meta.moving){
  const part=parts.get(node),origin=part.position,vs=points.get(part);
  const project=v=>v.clone().setComponent(axis==='y'?1:2,0);
  const radius=Math.max(...vs.map(v=>project(v).length()));
  const range=new Box3().setFromPoints(vs).translate(origin);
  assert(Math.abs(origin.x)+radius<=1.55);
  assert(axis==='y'?range.max.y<=4.6:origin.y+radius<=4.6&&origin.y-radius>0);
  const base=node==='smokebox_fan'?fixed:tender;
  const zero=new Vector3(),near=new Vector3();
  for(const f of faces.get(base)){
    if(f.every(v=>v[axis]<range.min[axis])||f.every(v=>v[axis]>range.max[axis]))continue;
    const t=new Triangle(...f.map(v=>project(v.clone().sub(origin))));
    if(t.getArea()>1e-12)t.closestPointToPoint(zero,near);
    else {
      // Edge-on face. Its projection is a segment, possibly a single point.
      const line=[new Line3(t.a,t.b),new Line3(t.b,t.c),new Line3(t.c,t.a)]
        .sort((a,b)=>b.distanceSq()-a.distanceSq())[0];
      if(line.distanceSq()>0)line.closestPointToPoint(zero,true,near);
      else near.copy(t.a);
    }
    assert(near.length()>radius,node+' obstructed at '+near.toArray());
  }
}

// Find the inboard pin faces and the bores on the inner rod faces
// by machining plane and diameter. Split the four bores at the empty
// stretches between them. Neither crank phase nor axle spacing enters here.
function circle(vs,r){
  const mid=new Box3().setFromPoints(vs).getCenter(new Vector3());
  const rim=vs.filter(v=>Math.abs(v.distanceTo(mid)-r)<1e-6);
  assert.equal(new Set(rim.map(v=>round(v).join())).size,20);
  const centre=new Box3().setFromPoints(rim).getCenter(new Vector3());
  for(const v of rim)assert(Math.abs(v.distanceTo(centre)-r)<1e-6);
  return centre;
}
const coupled=wheels.slice(2,6),bearings=[];
for(const r of meta.rods){
  const rod=parts.get(r.node),s=Math.sign(rod.position.x);
  const rings=[];
  for(const v of points.get(rod).filter(v=>Math.abs(v.x+s*.063)<1e-6).sort((a,b)=>b.z-a.z)){
    if(!rings.length||rings.at(-1).at(-1).z-v.z>.5)rings.push([]);
    rings.at(-1).push(v);
  }
  assert.equal(rings.length,4);
  coupled.forEach((wheel,i)=>{
    const pin=circle(points.get(wheel).filter(v=>Math.abs(v.x-s*.912)<1e-6),.072);
    const eye=circle(rings[i],.083);
    bearings.push({wheel,pin,rod,eye});
  });
}
assert.equal(bearings.length,8);

// Yaw preserves horizontal sections. The diameters across the two end
// discs give a candidate shortest segment. Prove that its normal planes
// separate ALL the vertices at least that far, including the band clamps.
const main=parts.get('return_main');
function diameter(o,front){
  const vs=points.get(o),b=new Box3().setFromPoints(vs);
  const z=front?b.max.z:b.min.z;
  const cap=vs.filter(v=>Math.abs(v.z-z)<1e-6).sort((a,b)=>a.x-b.x);
  assert(cap.length>=32);
  return new Line3(cap[0],cap.at(-1));
}
const pipeEnd=diameter(main,false),receiver=diameter(tender,true);
function clearance(){
  const a=pipeEnd.clone().applyMatrix4(main.matrixWorld);
  const b=receiver.clone().applyMatrix4(tender.matrixWorld);
  let gap=Infinity,from,to;
  for(const p of [a.start,a.end]){
    const q=b.closestPointToPoint(p,true,new Vector3());
    if(p.distanceTo(q)<gap){gap=p.distanceTo(q);from=p;to=q}
  }
  for(const q of [b.start,b.end]){
    const p=a.closestPointToPoint(q,true,new Vector3());
    if(p.distanceTo(q)<gap){gap=p.distanceTo(q);from=p;to=q}
  }
  assert(gap>0);
  const normal=from.clone().sub(to).normalize();
  for(const [part,end,sign] of [[main,from,1],[tender,to,-1]]){
    const inverse=part.matrixWorld.clone().invert(),local=end.clone().applyMatrix4(inverse);
    const n=normal.clone().transformDirection(inverse).multiplyScalar(sign);
    const limit=n.dot(local)-1e-6;
    assert(points.get(part).every(v=>n.dot(v)>=limit),'a surface projects beyond the measured gap');
  }
  return gap;
}

checkPlanes();
console.log({folded,coplanar});
assert.equal(folded,0);
assert.equal(coplanar,0);
scene.rotation.y=pi/2;
const vehicle=buildPackVehicle(manifest,scene),track=buildTrack(DEFAULT_LAYOUT);
const train=new Train(track,[vehicle],[]);
train.engine=engineFor(id);
train.auto=false;
train.throttle=train.brake=0;
train.place(locate(track,'start',1040));
const {moving:rotors}=vehicle.userData;
assert.equal(rotors.length,6);
assert.equal(vehicle.userData.rods.length,2);
const steps=48,dt=1/60,ds=2*pi*.99/steps;
let speed=ds/dt;
// Compensate just for coasting resistance on this level stretch. The real
// update integrates distance, turns every wheel and places the whole train.
for(let i=0;i<5;i++)speed=ds/dt+dt*resistance(speed,0);
const runs=['straight','corner'].map(name=>({name,samples:0,errorMM:0,minGapM:Infinity,maxYaw:0}));
const body=new Matrix4();
const inBody=(o,v)=>v.clone().applyMatrix4(o.matrixWorld).applyMatrix4(body);
let fullCurve=0;
for(let i=0;i<=23*steps;i++){
  train.speed=speed;
  train.update(i?dt:0);
  train.group.updateMatrixWorld(true);
  assert(Math.abs(train.s-i*ds)<1e-8);
  body.copy(scene.matrixWorld).invert();
  const run=runs[Number(train.s>=39)];
  run.samples++;
  for(const w of coupled){
    assert(Math.abs(w.rotation.x-i*2*pi/steps)<1e-8);
    assert(Math.abs(w.rotation.x-coupled[0].rotation.x)<1e-12);
  }
  for(const {wheel,pin,rod,eye} of bearings){
    const d=inBody(wheel,pin).sub(inBody(rod,eye));
    run.errorMM=Math.max(run.errorMM,1000*Math.hypot(d.y,d.z));
    assert(run.errorMM<1);
  }
  const yaw=Math.abs(tender.rotation.y);
  run.maxYaw=Math.max(run.maxYaw,yaw);
  if(yaw>.2)fullCurve++;
  for(const {node,rest,axis,at} of rotors){
    const parent=node.name==='smokebox_fan'?scene:tender;
    const pose=new Matrix4().makeRotationAxis(new Vector3().setComponent(axis==='y'?1:2,1),at);
    pose.setPosition(rest).premultiply(parent.matrixWorld);
    assert(pose.elements.every((n,j)=>Math.abs(n-node.matrixWorld.elements[j])<1e-8));
    if(i===1)assert(Math.abs(at)>1e-4);
  }
  run.minGapM=Math.min(run.minGapM,clearance());
}
assert(runs[0].maxYaw<1e-8&&fullCurve>steps&&Math.abs(tender.rotation.y)<1e-8);
console.log({triangles,materials,bytes:raw.length,stepsPerTurn:steps,runs});

// Static inspection in the as-built pose. A shared edge doesn't flicker:
// require positive overlap on every in-plane separating axis of both faces.
function overlaps(a,b){
  const n=Triangle.getNormal(...a,new Vector3());
  if(n.dot(Triangle.getNormal(...b,new Vector3()))<1-1e-9)return false;
  if(b.some(p=>Math.abs(n.dot(p)-n.dot(a[0]))>1e-6))return false;
  const axis=new Vector3();
  for(const f of [a,b])for(let i=0;i<3;i++){
    axis.subVectors(f[(i+1)%3],f[i]).cross(n).normalize();
    const u=a.map(v=>axis.dot(v)),v=b.map(v=>axis.dot(v));
    if(Math.min(Math.max(...u),Math.max(...v))-Math.max(Math.min(...u),Math.min(...v))<=1e-7)return false;
  }
  return true;
}
function checkPlanes(){
  const all=[];
  for(const [o,fs] of faces)for(const f of fs){
    const t=f.map(v=>v.clone().add(o.position));
    all.push({t,finish:f.finish,box:new Box3().setFromPoints(t)});
  }
  all.sort((a,b)=>a.box.min.z-b.box.min.z);
  const active=new Map();
  for(const a of all){
    for(const [finish,list] of active){
      if(finish===a.finish)continue;
      for(let i=list.length-1;i>=0;i--){
        const b=list[i];
        if(b.box.max.z<a.box.min.z-1e-6){
          list[i]=list.at(-1);list.pop();
        }else if(a.box.intersectsBox(b.box)&&overlaps(a.t,b.t))coplanar++;
      }
    }
    if(!active.has(a.finish))active.set(a.finish,[]);
    active.get(a.finish).push(a);
  }
}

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

// Only the loose drawbar can enter the tender body. Identify its twelve
// triangles in the finished mesh, retaining them for the other truck checks.
const drawbar=new Box3(new Vector3(-.126,1.544,-3.706),new Vector3(.126,1.656,-2.534));
const trees=new Map();
for(const [o,fs] of faces)trees.set(o.name,tree(o,fs.slice()));
// On the outside of a bend the opposite tender corner can project past
// the bellows plane. Measure both actual trunk surfaces independently.
const finishTail=(name,n)=>faces.get(tender).filter(f=>f.finish===name).slice(-n);
const headerFaces=[...finishTail('Paint and masonry',12*16*2),...finishTail('Iron',3*16*4+6*32*4)];
const headerBox=new Box3(new Vector3(-1.45,3.8,-4.55),new Vector3(-.91,4.54,-3.30));
assert(headerFaces.every(f=>f.every(p=>headerBox.containsPoint(p))));
const header=tree(tender,headerFaces);
const noBar=faces.get(fixed).filter(f=>!f.every(p=>drawbar.containsPoint(p)));
assert.equal(faces.get(fixed).length-noBar.length,12);
const withoutDrawbar=tree(fixed,noBar);
const groups=meta.trucks.map(t=>t.nodes.map(name=>trees.get(name)));
const engine=[...trees.values()].filter(t=>!groups.some(g=>g.includes(t)));
const [front,tail,tank,fore,aft]=groups;
const pairs=[
  [front,engine],[tail,engine],
  [tank,engine.map(t=>t.o===fixed?withoutDrawbar:t).concat(front,tail)],
  [fore,tank.concat(engine,front,tail)],[aft,tank.concat(engine,front,tail)]
];
function testBend(radius,hand,direction){
  const bend='R'+radius+hand+'*16';
  const line=buildTrack({runs:[{pieces:'S16:start S16*19 '+bend+' S16*20 '+bend}]});
  const t=new Train(line,[vehicle],[]);
  t.engine=engineFor(id);
  t.auto=false;t.throttle=t.brake=0;t.dir=direction;
  const straight=line.segments.slice(0,20).reduce((s,p)=>s+p.len,0);
  const arc=line.lapM/2-straight;
  const count=Math.ceil((arc+30)/ds);
  t.place(locate(line,'start',straight-3+(direction<0?count*ds:0)));
  const gaps=pairs.map(()=>Infinity);
  let trunk=Infinity,yaw=0;
  for(let i=0;i<=count;i++){
    t.speed=direction*speed;
    t.update(i?dt:0);
    t.group.updateMatrixWorld(true);
    assert(Math.abs(t.s-direction*i*ds)<1e-8);
    frame++;
    yaw=Math.max(yaw,Math.abs(tender.rotation.y));
    trunk=nearest(trees.get(main.name),header,trunk);
    for(const [j,[group,others]] of pairs.entries())
      for(const a of group)for(const b of others)gaps[j]=nearest(a,b,gaps[j]);
  }
  assert(yaw>.2&&Math.abs(tender.rotation.y)<1e-8);
  const gapsM=Object.fromEntries(meta.trucks.map((truck,j)=>[truck.name,Math.sqrt(gaps[j])]));
  console.log({radius,hand,direction,trunkM:Math.sqrt(trunk),gapsM});
  assert(Number.isFinite(trunk)&&trunk>=.15**2);
  assert(gaps.every(g=>Number.isFinite(g)&&g>=.15**2));
}
for(const radius of [104,144])for(const hand of ['R','L'])for(const direction of [1,-1])
  testBend(radius,hand,direction);
