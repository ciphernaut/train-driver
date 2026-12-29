import {box,beam,rod,prism,ball,face,node,save,sides,pi} from './pack.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Vector3} from 'three';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const id='train-loco-saddle';
const input='An original 0-6-0 saddle tank industrial shunting engine, about 9.2 m over buffers: three coupled axles with spoked wheels about 1.22 m diameter, outside cylinders driving the middle axle, a curved saddle tank draped over the boiler with a filler lid, a tall chimney, a steam dome and safety valves, an open-backed cab with a coal bunker behind, sprung buffers, footsteps and handrails. Deep green tank and cab lined in pale yellow, black smokebox and frames, red buffer beams. No lettering, numbers or logos.';
const {cos,sin,sqrt}=Math;
const axles=[1.75,0,-1.75], radius=.61, R=.23, L=2.79;
const wheelsets=axles.map((zM,i)=>({node:'wheelset_'+(i+1),zM,radiusM:radius}));
// Quarter the two cranks symmetrically about top centre. Both rods start level.
const phase=s=>s>0?-pi/4:-3*pi/4, slide=radius+R/Math.SQRT2;
const exhausts=[{type:'steam',positionM:[0,3.94,3.02]},{type:'safety',positionM:[0,3.603,-.876]}];
const green=0x115439,shade=0x0b382c,lip=0x267253,line=0xffe696,
  black=0x191d20,iron=0x30363a,edge=0x535b60,steel=0xaab4b9,bright=0xd5dbd9,
  red=0xc63226,oxide=0x80261f,brass=0xd5a456,copper=0xb26b40,soot=0x0e1115;
const X=(x,y,z,l,r,c,m=1,n=12)=>rod([x-l/2,y,z],[x+l/2,y,z],r,c,m,n);
const Y=(x,a,b,z,r,c,m=1,n=20,t=1)=>rod([x,a,z],[x,b,z],r,c,m,n,t);
const Z=(x,y,a,b,r,c,m=1,n=24,t=1)=>rod([x,y,a],[x,y,b],r,c,m,n,t);
function pipe(path,r,c,m=1,n=8){
  for(let i=1;i<path.length;i++)rod(path[i-1],path[i],r,c,m,n);
}
function ring(n,draw){
  for(let i=0;i<n;i++)draw(cos(i*2*pi/n),sin(i*2*pi/n),i);
}
// Fine clipped-corner lining on vertical panels.
function panel(x,y0,y1,z0,z1,d=.07){
  pipe([[y0,z0+d],[y0,z1-d],[y0+d,z1],[y1-d,z1],[y1,z1-d],[y1,z0+d],
    [y1-d,z0],[y0+d,z0],[y0,z0+d]].map(([y,z])=>[x,y,z]),.012,line,0);
}

// Inside frames and full-length footplate, with the valance above the flanges.
box(0,1.357,0,2.74,.104,8.12,iron,1);
box(0,1.08,-1.56,1.02,.62,1.65,black,1);
box(0,1.59,3.04,1.11,.51,1.14,black,1);
for(const s of sides){
  box(s*.54,.887,0,.104,.818,8.05,black,1);
  box(s*1.327,1.305,0,.058,.105,8.08,black,1);
  box(s*1.372,1.388,0,.018,.033,8.08,edge,1);
  for(const z of axles){
    box(s*.553,.632,z,.124,.4,.4,iron,1);
    for(let i=0;i<4;i++)box(s*.55,.94+i*.043,z,.137,.037,.97-i*.146,edge,1);
    box(s*.55,1.03,z,.15,.19,.127,black,1);
  }
  for(const z of [-2.48,-.86,.86,2.48]){
    beam([s*.55,1.069,z],[s*1.24,1.33,z],.082,.072,iron,1);
  }
  // Two broad steps below the open cab doorway.
  for(const d of sides)box(s*1.282,.833,-2.856+d*.279,.068,1.02,.061,iron,1);
  for(const y of [.34,.829]){
    box(s*1.318,y,-2.856,.324,.064,.629,black,1);
    box(s*1.473,y+.009,-2.856,.025,.052,.63,steel,3);
    for(let i=0;i<4;i++)box(s*(1.22+i*.06),y+.036,-2.856,.018,.011,.59,edge,1);
  }
}

// Buffing gear, drawhooks with hanging links, corner grabs and oil lamps.
for(const d of sides){
  box(0,1.086,d*4.027,2.78,.486,.152,red);
  box(0,1.306,d*4.11,2.78,.032,.024,oxide);
  box(0,1.058,d*4.124,.303,.328,.067,black,1);
  pipe([[0,1.09,d*4.12],[0,1.04,d*4.32],[0,1.135,d*4.365]],.048,iron);
  for(const s of sides){
    pipe([[0,1.07,d*4.256],[s*.086,.97,d*4.256],[s*.086,.77,d*4.256],
      [0,.692,d*4.256]],.023,edge);
    const x=s*.884;
    box(x,1.057,d*4.125,.393,.391,.062,oxide,1);
    Z(x,1.057,d*4.14,d*4.36,.157,black,1,20,.72);
    Z(x,1.057,d*4.33,d*4.4,.129,iron);
    Z(x,1.057,d*4.396,d*4.56,.082,steel,3);
    Z(x,1.057,d*4.537,d*4.59,.22,black,1,32);
    Z(x,1.057,d*4.589,d*4.6,.207,edge,1,32);
    for(const a of sides)for(const b of sides)
      Z(x+a*.151,1.057+b*.15,d*4.153,d*4.178,.022,steel,3,6);
    for(let i=0;i<4;i++)Z(s*(.261+i*.113),1.2,d*4.1,d*4.123,.021,oxide,1,8);
    pipe([[s*1.28,1.39,d*3.95],[s*1.28,1.81,d*3.95],
      [s*1.28,1.86,d*3.9],[s*1.28,1.86,d*3.68],[s*1.28,1.39,d*3.68]],.019,steel,3);
    const z=d>0?3.939:-4.153;
    if(d<0)box(x,1.391,z,.248,.056,.288,iron,1);
    box(x,1.563,z,.216,.31,.209,black,1);
    Y(x,1.7,1.783,z,.074,iron);
    Y(x,1.772,1.797,z,.094,black);
    Z(x,1.575,z+d*.09,z+d*.132,.094,brass,3);
    Z(x,1.575,z+d*.13,z+d*.145,.074,d>0?line:red,d>0?4:2);
  }
}

// Outside cylinders, glands and double guides. The bars are inboard of
// the main rod, outboard of the coupling pins, and end short of the wheels.
for(const s of sides){
  const x=s*1.16;
  box(s*.822,1.012,3.628,.643,.6,.626,black,1);
  Z(x,slide,3.32,3.968,.285,iron,1,32);
  for(const z of [3.341,3.95]){
    Z(x,slide,z-.036,z+.036,.303,black,1,32);
    Z(x,slide,z-.012,z+.012,.306,edge,1,32);
  }
  Z(x,slide,3.985,4.013,.254,edge);
  Z(x,slide,4.011,4.048,.186,iron);
  ring(12,(u,v)=>Z(x+.22*u,slide+.22*v,4.01,4.038,.019,steel,3,6));
  Z(x,slide,3.248,3.324,.107,brass,3);
  box(x,1.112,3.63,.389,.184,.562,black,1);
  pipe([[s*.53,1.97,3.245],[s*.87,1.755,3.245],[s*.96,1.56,3.394],
    [s*.96,1.159,3.51]],.084,iron);
  for(const d of sides){
    box(s*1.057,slide+d*.173,2.854,.076,.05,.962,steel,3);
    box(s*1.057,slide+d*.188,2.422,.093,.064,.095,iron,1);
  }
  box(s*1.057,1.158,2.422,.093,.35,.09,iron,1);
}

// Boiler, smokebox and dished door with hinge straps and a dart handle.
const by=2.14;
Z(0,by,-1.57,2.546,.69,iron,1,48);
Z(0,by,2.5,3.617,.728,black,1,48);
for(const z of [2.554,3.574])Z(0,by,z-.034,z+.034,.75,iron,1,48);
Z(0,by,3.614,3.668,.635,edge,1,48);
Z(0,by,3.662,3.699,.595,soot,1,48);
ball(0,by,3.683,.577,.577,.126,black,1,40);
ring(16,(u,v)=>Z(.685*u,by+.685*v,3.612,3.644,.021,edge,1,8));
for(const d of sides){
  box(-.424,by+d*.277,3.762,.426,.059,.038,iron,1);
  Y(-.623,by+d*.277-.099,by+d*.277+.099,3.719,.044,edge);
  Z(-.623,by+d*.277,3.6,3.76,.045,iron);
  rod([0,by,3.853],[d*.11,by-.201,3.853],.018,steel,3);
}
Z(0,by,3.79,3.89,.059,brass,3,12);
pipe(Array.from({length:17},(_,i)=>[.65*cos(i*pi/16),by+.65*sin(i*pi/16),3.718]),.019,steel,3);
for(const s of sides)Z(s*.65,by,3.61,3.733,.027,iron);

// Inverted U section. The lower ends stop beside the barrel, leaving the
// underside of the boiler in view. Raised seams wrap over the crown.
function saddle(a,b,r,c){
  const arc=(i,u)=>[u*cos(pi*i/32),by+u*sin(pi*i/32)];
  for(let i=0;i<32;i++)prism([arc(i,.699),arc(i,r),arc(i+1,r),arc(i+1,.699)],a,b,c);
  for(const s of sides)box(s*(r+.699)/2,1.857,(a+b)/2,r-.699,.566,b-a,c);
}
saddle(-1.49,2.472,1.045,green);
for(const z of [-1.378,2.397])saddle(z-.035,z+.035,1.063,shade);
for(const s of sides){
  panel(s*1.047,1.643,2.086,-1.279,2.302);
  box(s*.884,1.562,.493,.389,.053,3.958,shade);
  for(const z of [-1.378,2.397])for(let i=0;i<5;i++)
    X(s*1.063,1.63+i*.115,z,.026,.019,lip,1,8);
  for(const z of [-1.29,-.14,1.15,2.311]){
    X(s*1.087,2.292,z,.174,.022,black);
    ball(s*1.162,2.292,z,.04,.04,.04,brass,3);
  }
  Z(s*1.162,2.292,-1.432,2.453,.019,steel,3,10);
  pipe([[s*1.162,2.292,2.45],[s*1.162,2.292,2.532],[s*1.162,2.2,2.619],
    [s*1.162,1.41,2.619]],.019,steel,3);
  Z(s*.99,1.483,-1.52,2.373,.037,copper,3,10);
  for(const z of [-1.13,.38,1.98])Z(s*.99,1.483,z-.038,z+.038,.051,brass,3);
}

// Flared stack with an open rolled lip, dome, twin pop valves and filler.
Y(0,2.77,2.949,3.02,.37,black,1,36,.604);
Y(0,2.939,3.744,3.02,.219,black,1,36,1.107);
Y(0,3.713,3.847,3.02,.241,iron,1,36,1.33);
Y(0,3.843,3.894,3.02,.327,brass,3,36);
Y(0,3.892,3.897,3.02,.337,soot,0,36);
for(let i=0;i<36;i++){
  const point=(r,y,j)=>[r*cos(j*pi/18),y,3.02+r*sin(j*pi/18)];
  const lip=[[.264,3.897],[.264,3.94],[.337,3.94],[.337,3.897]];
  for(let j=1;j<lip.length;j++){
    const a=lip[j-1],b=lip[j];
    face([point(...a,i),point(...a,i+1),point(...b,i+1),point(...b,i)],j===1?soot:black,1);
  }
}
Y(0,3.083,3.263,.28,.464,shade,1,36,.74);
Y(0,3.247,3.497,.28,.345,green,0,36);
ball(0,3.488,.28,.345,.228,.345,green,0,36);
Y(0,3.26,3.29,.28,.352,brass,3,36);
Y(0,3.117,3.297,-.876,.253,iron,1,24,.79);
for(const s of sides){
  const x=s*.115;
  Y(x,3.29,3.49,-.876,.08,brass,3,12);
  Y(x,3.469,3.578,-.876,.098,brass,3,16,.78);
  Y(x,3.573,3.603,-.876,.086,edge,1,16);
}
Y(0,3.1,3.314,1.728,.288,shade,1,32);
Y(0,3.302,3.358,1.728,.332,green,0,32);
Y(0,3.351,3.373,1.728,.302,lip,1,32);
X(0,3.334,1.418,.209,.046,brass,3);
pipe([[-.112,3.36,1.728],[-.112,3.452,1.728],[.112,3.452,1.728],[.112,3.36,1.728]],.021,black);

// Open cab. Two front windows flank the tank crown, with a central
// weatherboard and a rolled roof extending over the bunker lip.
box(0,2.025,-1.533,2.66,1.23,.093,green);
box(0,3.097,-1.533,.81,.924,.093,green);
box(0,3.575,-1.533,2.66,.213,.093,green);
box(0,1.425,-2.352,2.572,.044,1.54,0x654635);
for(const s of sides){
  box(s*1.267,3.056,-1.533,.126,.878,.093,green);
  box(s*.803,3.052,-1.54,.806,.84,.024,0x52727a,2);
  for(const x of [.42,1.189])box(s*x,3.056,-1.481,.036,.848,.031,brass,3);
  for(const y of [2.65,3.458])box(s*.8,y,-1.481,.789,.037,.031,brass,3);
  box(s*1.29,1.971,-2.014,.08,1.124,1.048,green);
  panel(s*1.333,1.502,2.445,-2.453,-1.58);
  box(s*1.298,2.527,-2.011,.133,.059,1.087,shade);
  box(s*1.29,3.058,-1.57,.08,1.068,.165,green);
  box(s*1.29,3.058,-2.498,.08,1.068,.081,green);
  box(s*1.29,3.513,-2.37,.08,.146,1.76,green);
  box(s*1.332,3.515,-2.37,.009,.025,1.76,line);
  box(s*1.29,3.007,-3.19,.089,1.144,.115,green);
  for(const z of [-3.19,-2.478]){
    pipe([[s*1.31,1.548,z],[s*1.406,1.548,z],[s*1.406,2.512,z],
      [s*1.31,2.512,z]],.021,steel,3);
    for(const y of [1.548,2.512])X(s*1.37,y,z,.101,.034,brass,3);
  }
  for(const z of [-1.648,-2.453,-3.152]){
    const dz=z===-2.453?.153:z===-1.648?-.153:.153;
    beam([s*1.287,3.267,z],[s*1.287,3.465,z+dz],.072,.064,green);
  }
  box(s*1.452,3.561,-2.391,.056,.076,2.267,black,1);
}
const roof=x=>3.795-.112*x*x;
for(let i=0;i<24;i++){
  const x=(i-12)*.123,u=x+.123;
  for(const [z0,z1,h,c] of [[-3.513,-1.262,0,iron],[-3.531,-3.499,.014,black],[-1.277,-1.244,.014,black]])
    prism([[x,roof(x)-.068],[u,roof(u)-.068],[u,roof(u)+h],[x,roof(x)+h]],z0,z1,c,1);
  if(Math.abs((x+u)/2)<1.34)prism([[x,3.431],[u,3.431],[u,roof(u)-.051],[x,roof(x)-.051]],-1.567,-1.504,green);
}
box(0,3.8,-2.489,.819,.112,.684,black,1);
box(0,3.863,-2.489,.891,.034,.737,edge,1);

// Firebox door, water glasses, gauge needles and regulator inside the cab.
box(0,2.041,-1.713,1.244,1.21,.321,iron,1);
Z(0,1.884,-1.876,-1.943,.306,black);
Z(0,1.884,-1.943,-1.968,.248,edge);
for(let i=-2;i<=2;i++)box(0,1.883+i*.061,-1.971,.299,.025,.021,soot);
for(const s of sides){
  const x=s*.457;
  Y(x,1.646,2.687,-1.918,.027,copper,3);
  for(const y of [2.119,2.46])Y(x,y,y+.069,-1.918,.06,brass,3);
  Y(x,2.184,2.461,-1.918,.037,bright,2);
  Z(x,2.689,-1.855,-1.967,.122,brass,3);
  Z(x,2.689,-1.965,-1.974,.101,line,0);
  rod([x,2.689,-1.979],[x+s*.05,2.75,-1.979],.008,black);
}
Z(0,2.434,-1.854,-1.977,.085,brass,3);
beam([0,2.434,-1.981],[.298,2.295,-1.981],.04,.04,red,1);
Z(.298,2.295,-1.997,-2.18,.038,black);

// Bunker with flared coping, coal gate and angular lumps of coal.
box(0,1.914,-3.569,2.382,1.01,.923,green);
box(0,2.223,-3.108,.695,.378,.069,black,1);
box(0,2.419,-3.574,2.436,.065,.978,shade);
box(0,2.461,-3.574,2.317,.037,.874,soot);
for(const s of sides){
  panel(s*1.193,1.51,2.325,-3.947,-3.212);
  box(s*1.179,2.496,-3.574,.071,.15,.949,green,0,[0,0,-s*.21]);
  box(s*1.198,2.574,-3.574,.083,.036,.985,black,1);
  box(0,2.5,-3.574+s*.456,2.319,.152,.054,shade);
}
for(const y of [1.511,2.321])box(0,y,-4.034,2.192,.023,.012,line);
for(const s of sides)box(s*1.085,1.916,-4.034,.022,.81,.012,line);
let seed=1928;
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32}
for(let i=-8;i<=8;i++)for(let j=-2;j<=2;j++){
  const x=i*.127,z=j*.149,h=.17*(1-x*x*.84-z*z*6);
  box(x,2.503+h,-3.574+z,.179,.13+random()*.117,.178,
    [soot,black,0x25272b,0x343538][Math.floor(random()*4)],0,[random(),random(),random()]);
}

// Turned tyres. All rings share the same cardinal vertices, including
// both edges of the rail contact and the 25 mm flange.
function tyre(s){
  const profile=[[.635,.527],[.635,.635],[.659,.635],[.665,.61],[.77,.61],
    [.789,.593],[.789,.568],[.799,.564],[.799,.527]];
  const colors=[iron,edge,edge,steel,bright,steel,lip,green,shade];
  const point=([x,r],a)=>[s*x,r*cos(a),r*sin(a)];
  for(let i=0;i<56;i++){
    const a=i*pi/28,b=(i+1)*pi/28;
    profile.forEach((p,j)=>{
      const q=profile[(j+1)%profile.length];
      const quad=[point(p,a),point(p,b),point(q,b),point(q,a)];
      face(s>0?quad:quad.reverse(),colors[j],j>=3&&j<=5?3:1);
    });
  }
}
const polar=(a,u,v=0)=>[u*cos(a)-v*sin(a),u*sin(a)+v*cos(a)];
for(const {node:name,zM} of wheelsets){
  node(name,[0,radius,zM]);
  X(0,0,0,1.615,.086,iron,1,16);
  for(const s of sides){
    tyre(s);
    const section=(x,w,pts,c)=>prism(pts,s*x-w/2,s*x+w/2,c,1,'x');
    ring(14,(_,__,i)=>{
      section(.733,.094,[[.078,-.039],[.536,-.021],[.536,.021],[.078,.039]]
        .map(([u,v])=>polar(i*pi/7,u,v)),green);
    });
    X(s*.736,0,0,.209,.138,green,1,24);
    X(s*.844,0,0,.022,.089,edge,1,16);
    const a=phase(s)+pi/2,[y,z]=polar(a,R);
    section(.788,.107,[[0,-.126],[R,-.085],[R,.085],[0,.126]].map(([u,v])=>polar(a,u,v)),green);
    section(.759,.111,Array.from({length:15},(_,i)=>polar(a+pi+(i-7)*.112,.549)),shade);
    for(const d of [-.41,0,.41])X(s*.82,...polar(a+pi+d,.474),.023,.022,lip,1,8);
    X(s*.807,y,z,.116,.098,lip,1,20);
    const end=zM===0?1.226:.996;
    X(s*(.85+end)/2,y,z,end-.85,.055,steel,3,16);
  }
}

const rods=[];
for(const s of sides){
  const side=s>0?'L':'R',p=phase(s),z=R*cos(p);
  const coupling='rod_coupling_'+side,main='rod_main_'+side,crosshead='crosshead_'+side;
  const common={wheelset:wheelsets[1].node,crankRadiusM:R,phaseRad:p};
  rods.push({type:'coupling',node:coupling,...common},
    {type:'connecting',node:main,...common,lengthM:L,axleYM:radius,axleZM:0,crosshead});
  node(coupling,[s*.924,slide,z]);
  for(const d of sides){
    box(0,0,d*.875,.067,.095,1.75,steel,3);
    box(s*.034,0,d*.875,.007,.039,1.506,iron,1);
  }
  for(const u of axles){
    X(0,0,u,.092,.105,bright,3,20);
    X(s*.05,0,u,.019,.078,iron,1,16);
    if(u)X(s*.071,0,u,.025,.047,brass,3,8);
    box(0,.103,u,.056,.044,.069,brass,3);
  }
  node(main,[s*1.16,slide,z+L]);
  box(0,0,-L/2,.078,.121,L-.111,bright,3);
  box(s*.04,0,-L/2,.006,.052,L-.345,edge,1);
  for(const u of [-L,0]){
    X(0,0,u,.106,u?.137:.094,steel,3,24);
    X(s*.059,0,u,.021,u?.099:.073,iron,1,16);
    X(s*.077,0,u,.027,u?.062:.046,brass,3,8);
  }
  node(crosshead,[s*1.16,slide,z+L]);
  box(-s*.098,0,0,.084,.225,.305,iron,1);
  for(const d of sides)box(-s*.098,d*.127,0,.097,.032,.334,edge,1);
  X(-s*.044,0,0,.179,.052,steel,3,16);
  box(-s*.044,0,.133,.152,.151,.072,iron,1);
  Z(0,0,.138,.859,.042,bright,3,16);
}

await save(id,'Saddle tank 0-6-0',input,{
  role:'locomotive',service:'freight',gaugeM:1.435,lengthM:9.2,widthM:2.971,heightM:3.94,
  lamps:sides.map(s=>({at:[s*.884,1.575,4.084],kind:'oil',sizeM:.148})),
  railheadYM:0,restsOnZM:[1.75,-1.75],wheelsets,animation:'rods',rods,exhausts,scaleSource:'authored'
});

// Inspect the actual exported bearing faces, including pin engagement in X.
// Bounds, budgets, wheel contacts and flange depths are checked by save().
async function verify(){
  const dir=new URL('../packs/'+id+'/',import.meta.url);
  const raw=readFileSync(new URL('model.glb',dir));
  const meta=JSON.parse(readFileSync(new URL('manifest.json',dir))).train;
  const {scene}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  scene.updateMatrixWorld(true);
  const parts=new Map(),points=new Map(),fixed=[];
  for(const part of scene.children){
    assert(!parts.has(part.name));
    assert.deepEqual(part.quaternion.toArray(),[0,0,0,1]);
    assert.deepEqual(part.scale.toArray(),[1,1,1]);
    parts.set(part.name,part);
    const vs=[];
    points.set(part,vs);
    part.traverse(o=>{
      if(!o.isMesh)return;
      const {index,attributes:{position}}=o.geometry,start=vs.length;
      for(let i=0;i<position.count;i++){
        const v=new Vector3().fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld);
        vs.push(part.worldToLocal(v));
      }
      if(part.name==='fixed'){
        const at=i=>vs[start+index.getX(i)];
        for(let i=0;i<index.count;i+=3)
          fixed.push(new Box3().setFromPoints([at(i),at(i+1),at(i+2)]));
      }
    });
  }
  assert.equal(parts.size,10);
  const wheels=meta.wheelsets.map(w=>{
    const wheel=parts.get(w.node);
    for(const v of points.get(wheel)){
      const flange=Math.abs(Math.abs(v.x)-.65)<.025&&Math.abs(v.x)<.665;
      assert(Math.hypot(v.y,v.z)<=w.radiusM+(flange?.025:0)+1e-6);
    }
    return wheel;
  });
  function centre(o,x,z,span){
    const face=points.get(o).filter(v=>Math.abs(v.x-x)<1e-6&&Math.abs(v.z-z)<span);
    assert(face.length>=12,o.name);
    return new Box3().setFromPoints(face).getCenter(new Vector3());
  }
  const sweep=new Box3(),steps=1440;
  let error=0;
  function compare(a,b){
    error=Math.max(error,Math.hypot(a.y-b.y,a.z-b.z));
    assert(error<.00001,'Pin misalignment');
  }
  const world=(o,v)=>v.clone().applyMatrix4(o.matrixWorld);
  const scratch=new Vector3();
  function include(o,b,vs=points.get(o)){
    o.updateMatrixWorld(true);
    for(const v of vs)b.expandByPoint(scratch.copy(v).applyMatrix4(o.matrixWorld));
  }
  function clear(b,name){
    sweep.union(b);
    const hit=fixed.find(f=>f.intersectsBox(b));
    assert(!hit,name+' intersects fixed gear '+JSON.stringify(hit));
  }
  const couplingBoxes=[],outerBoxes=[];
  assert.equal(meta.rods.length,4);
  for(const r of meta.rods){
    const o=parts.get(r.node),rest=o.position.clone(),s=Math.sign(rest.x);
    const cross=parts.get(r.crosshead),crossRest=cross?.position.clone();
    const wheel=parts.get(r.wheelset),p=r.phaseRad,R=r.crankRadiusM;
    assert.equal(wheel,wheels[1]);
    assert.equal(r.type,cross?'connecting':'coupling');
    assert.equal(p,phase(s));
    const pins=wheels.map(w=>centre(w,s*(w===wheel?1.226:.996),0,.34));
    const eyes=cross?[centre(o,-s*.053,-r.lengthM,.15),centre(o,-s*.053,0,.1),centre(cross,s*.0455,0,.06)]:
      wheels.map(w=>centre(o,-s*.046,w.position.z-wheel.position.z,.12));
    function engaged(hub,pin,eye){
      assert(s*(hub.position.x+pin.x-rest.x-eye.x)>.02,'Short pin on '+hub.name);
    }
    const body=new Box3(),shoe=new Box3(),piston=new Box3();
    if(cross){
      engaged(wheel,pins[1],eyes[0]);
      engaged(cross,eyes[2],eyes[1]);
    }else wheels.forEach((w,j)=>engaged(w,pins[j],eyes[j]));
    // Only the piston rod may enter the cylinder. Its rear end is hidden
    // inside the crosshead, whose complete envelope must miss both guides.
    const block=cross&&points.get(cross).filter(v=>v.z<.2);
    const tip=cross&&points.get(cross).filter(v=>v.z>=.2);
    if(cross){
      assert(tip.length>=16);
      for(const v of tip)assert(Math.hypot(v.x,v.y)<.043);
    }
    for(let i=0;i<=steps;i++){
      const angle=i*2*pi/steps,a=angle+p;
      for(const w of wheels){w.rotation.x=angle;w.updateMatrixWorld(true)}
      if(cross){
        const pinY=r.axleYM-R*sin(a),pinZ=r.axleZM+R*cos(a);
        const span=h=>sqrt(r.lengthM**2-h*h);
        const zc=pinZ+span(pinY-rest.y),zc0=r.axleZM+R*cos(p)+span(r.axleYM-R*sin(p)-rest.y);
        o.position.z=rest.z+(zc-zc0);
        o.rotation.x=Math.atan2(pinY-rest.y,zc-pinZ);
        cross.position.z=crossRest.z+(zc-zc0);
        include(o,body);include(cross,shoe,block);include(cross,piston,tip);
        compare(world(o,eyes[0]),world(wheel,pins[1]));
        compare(world(o,eyes[1]),world(cross,eyes[2]));
        compare(world(cross,eyes[2]),new Vector3(0,slide,zc));
      }else{
        o.position.y=rest.y-R*(sin(a)-sin(p));
        o.position.z=rest.z+R*(cos(a)-cos(p));
        include(o,body);
        wheels.forEach((w,j)=>compare(world(o,eyes[j]),world(w,pins[j])));
      }
    }
    clear(body,r.node);
    if(cross){
      clear(shoe,cross.name);
      assert(piston.min.z>3.324&&piston.max.z<3.968);
      sweep.union(piston);
      assert(s*rest.x>1.1&&s*crossRest.x>1.1);
      outerBoxes.push(body,shoe,piston);
    }else couplingBoxes.push(body);
  }
  assert.equal(couplingBoxes.length,2);
  for(const b of couplingBoxes)assert(outerBoxes.every(o=>!b.intersectsBox(o)));
  assert(sweep.min.y>0&&sweep.max.y<=4.6&&sweep.min.x>=-1.55&&sweep.max.x<=1.55);
  assert(sweep.min.z>=-meta.lengthM/2&&sweep.max.z<=meta.lengthM/2);
  console.log('Rod sweep',{angles:steps+1,maxErrorMM:error*1000,min:sweep.min.toArray(),max:sweep.max.toArray()});
}
await verify();
