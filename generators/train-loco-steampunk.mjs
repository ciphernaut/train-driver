import {box,prism,face,beam,rod,ball,node,sides,save,pi,axleTruck,checkTrucks} from './pack.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Vector3,Box3} from 'three';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const id='train-loco-steampunk';
const dir=new URL('../packs/'+id+'/',import.meta.url),file=new URL('model.glb',dir);
const {sin,cos,sqrt}=Math;
const drivers=[3.45,.85], radius=1.12, R=.4, L=2.65, slide=radius+R/Math.SQRT2;
const input='A cool-looking original steampunk express steam locomotive with tender, about 22 m over buffers. Polished copper boiler cladding with riveted brass bands, a tall flared brass chimney and a second smaller stack, an oversized brass dome, exposed copper pipework and pressure gauges along the boiler, a row of brass safety valves, big spoked driving wheels (4-4-2: a leading bogie, two large coupled axles, a trailing axle) with heavy rods, a large exposed flywheel or gear wheel on each side that turns with the drivers, a pointed riveted smokebox prow, a dark oxblood cab with round porthole windows and a ribbed roof, and a short tender in dark oxblood with copper tank fittings. Dark iron frames.';
const phase=s=>s>0?-pi/4:-3*pi/4;
const eccentric=.2, eccentricLength=1.74,reach=.81;
const pivotZ=drivers[0]+eccentric/Math.SQRT2+eccentricLength;
const axles=[[9.27,.435],[7.63,.435],...drivers.map(z=>[z,radius]),[-1.48,.565],
  [-4.87,.46],[-6.19,.46],[-8.39,.46],[-9.71,.46]];
const wheelsets=axles.map(([zM,radiusM],i)=>({node:'wheelset_'+(i+1),zM,radiusM}));
const trucks=[
  axleTruck('leading bogie','bogie_front',wheelsets[0],wheelsets[1]),
  axleTruck('trailing axle','truck_trailing',wheelsets[4]),
  {name:'tender',restsOnZM:[-5.53,-9.05],nodes:['tender']},
  axleTruck('tender front bogie','tender_bogie_front',wheelsets[5],wheelsets[6]),
  axleTruck('tender rear bogie','tender_bogie_rear',wheelsets[7],wheelsets[8])
];
const exhausts=[{type:'steam',positionM:[0,4.56,8.77]},{type:'steam',positionM:[0,4.23,7.48]},{type:'safety',positionM:[0,4.429,2.07]}];
const iron=0x303237,soot=0x171b21,edge=0x58606a,steel=0xc2cdd0,
  wine=0x601529,red=0x962d36,copper=0xe5814a,bronze=0x994923,rose=0xffaa74,
  brass=0xf1b84e,gold=0xffdb82,ochre=0xb0772c,glass=0x245266,ivory=0xffefc0;
const X=(x,y,z,l,r,c,m=1,n=12)=>rod([x-l/2,y,z],[x+l/2,y,z],r,c,m,n);
const Y=(x,a,b,z,r,c,m=1,n=20,t=1)=>rod([x,a,z],[x,b,z],r,c,m,n,t);
const Z=(x,y,a,b,r,c,m=1,n=24,t=1)=>rod([x,y,a],[x,y,b],r,c,m,n,t);
const section=(s,x,w,points,c,m=1)=>prism(points,s*x-w/2,s*x+w/2,c,m,'x');
function around(n,draw){
  for(let i=0;i<n;i++)draw(cos(i*2*pi/n),sin(i*2*pi/n),i*2*pi/n,i);
}
function pipe(path,r,c=copper){
  for(let i=1;i<path.length;i++)rod(path[i-1],path[i],r,c,3,10);
}
function studs(s,x,y,z,n,pitch,c=brass){
  for(let i=0;i<n;i++)X(s*x,y,z+pitch*i,.026,.023,c,3,6);
}
function buffers(d){
  box(0,1.35,d*10.35,2.86,.36,.24,wine,1);
  box(0,1.53,d*10.35,2.9,.046,.29,brass,3);
  for(const s of sides){
    const x=s*.91;
    Z(x,1.35,d*10.45,d*10.74,.165,iron);
    Z(x,1.35,d*10.7,d*10.96,.103,steel,3);
    Z(x,1.35,d*10.92,d*11,.215,edge);
    for(const u of [.3,.55,1.29])Z(s*u,1.35,d*10.46,d*10.5,.044,brass,3,8);
  }
  box(0,1.315,d*10.64,.22,.17,.41,iron,1);
  box(0,1.36,d*10.85,.32,.22,.12,edge,1);
}
buffers(1);
// High bridge over the leading wheels, deep central plates behind the cylinders.
box(0,1.72,7.94,1.48,.79,4.94,iron,1);
box(0,1.55,2.8,1.16,1.22,5.95,soot,1);
box(0,1.77,-1.73,2.65,.79,3.1,iron,1);
for(const s of sides){
  box(s*.523,1.28,2.65,.145,1.36,5.74,wine,1);
  box(s*1.1,2.355,4.39,.76,.115,10.02,iron,1);
  box(s*1.48,2.37,4.39,.049,.105,10.04,brass,3);
  studs(s,1.51,2.37,-.45,38,.26,bronze);
  section(s,1.11,.72,[[2.411,9.39],[1.55,10.39],[1.435,10.39],[2.296,9.39]],iron);
  beam([s*1.47,2.36,9.38],[s*1.41,1.51,10.37],.058,.086,brass,3);
  for(const z of drivers){
    for(let i=0;i<4;i++)box(s*.53,.5+.052*i,z,.16,.045,1.43-i*.14,edge,1);
    box(s*.54,.605,z,.14,.29,.19,brass,3);
  }
  // Jackets, fluted cylinder heads, guides and steam feeds.
  const x=s*1.255;
  const pivotY=radius-eccentric*sin(phase(s)+pi/2)+reach;
  box(s*1.306,(2.34+pivotY)/2,pivotZ,.097,2.34-pivotY,.137,iron,1);
  X(s*1.315,pivotY,pivotZ,.153,.081,steel,3,16);
  Z(x,slide,6.88,8.22,.259,wine,1);
  for(const z of [6.91,7.14,7.96,8.2])Z(x,slide,z-.04,z+.04,.282,brass,3);
  Z(x,slide,8.23,8.3,.232,iron);
  Z(x,slide,8.28,8.36,.119,copper,3);
  around(10,(u,v)=>Z(x+u*.193,slide+v*.193,8.295,8.33,.024,gold,3,6));
  // Guide rails behind the plane of the main rod so it can drop on the downstroke.
  for(const d of sides)box(s*1.145,slide+d*.177,6.165,.07,.052,1.52,steel,3);
  box(s*1.033,1.926,5.48,.169,.754,.144,iron,1);
  box(s*1.12,1.94,7.53,.51,.74,1.03,iron,1);
  pipe([[x,1.63,7.71],[x,2.77,7.71],[s*.87,3.16,7.71]],.104);
  for(const y of [1.83,2.19,2.53])Y(x,y,y+.07,7.71,.133,brass,3,12);
}

// The barrel ends in a faceted copper lance with six gilded seams.
const by=2.98;
Z(0,by,-.65,7.04,.91,copper,3,48);
Z(0,by,7,9.55,.893,iron,1,48);
for(const z of [-.35,.98,2.32,3.66,5,6.34,7.04,9.48]){
  Z(0,by,z-.093,z+.093,.928,bronze,3,40);
  Z(0,by,z-.062,z+.062,.95,brass,3,40);
  around(24,(x,y)=>rod([.944*x,by+.944*y,z],[.971*x,by+.971*y,z],.032,gold,3,6));
}
Z(0,by,9.55,9.69,.86,soot,1,36);
Z(0,by,9.68,9.75,.805,brass,3,36);
const nose=(a,t)=>[(.79-.7*t)*cos(a),by+(.79-.7*t)*sin(a),9.75+1.04*t];
around(12,(u,v,a,i)=>{
  const b=a+pi/6;
  face([nose(a,0),nose(b,0),nose(b,1),nose(a,1)],i%2?bronze:copper,3);
  if(i%2)return;
  rod(nose(a,0),nose(a,1),.029,brass,3,8);
  for(const t of [.1,.26,.42,.58,.74]){
    const [x,y,z]=nose(a,t);
    rod([x,y,z],[x+.046*u,y+.046*v,z+.031],.028,gold,3,6);
  }
});
Z(0,by,10.77,10.97,.103,gold,3,16,.06);
for(const s of sides){
  const x=s*.97;
  box(x,1.762,10.19,.22,.46,.22,iron,1);
  Z(x,2.08,9.96,10.36,.236,iron);
  Z(x,2.08,10.32,10.42,.245,brass,3);
  Z(x,2.08,10.415,10.44,.199,ivory,4);
  Y(x,2.29,2.39,10.13,.079,brass,3,12);
}
// Flared bells with rolled lips and dark mouths.
for(const {positionM:[,top,z]} of exhausts.filter(e=>e.type==='steam')){
  const r=z>8?.37:.244;
  Y(0,3.71,3.92,z,r*1.19,bronze,3,28,.64);
  Y(0,3.87,top-.19,z,r*.66,brass,3,28,.87);
  Y(0,3.89,3.945,z,r*.8,gold,3,28);
  Y(0,top-.21,top-.049,z,r*.567,brass,3,28,1.76);
  Y(0,top-.079,top-.02,z,r*1.06,gold,3,28);
  Y(0,top-.021,top,z,r*.926,soot,0,28);
}
Y(0,3.64,3.99,4.42,.64,bronze,3,36,.78);
Y(0,3.898,4.024,4.42,.56,gold,3,36);
ball(0,4,4.42,.53,.482,.53,brass,3,36);
Y(0,4.437,4.49,4.42,.161,bronze,3);
Y(0,4.485,4.526,4.42,.11,gold,3);
for(let i=0;i<5;i++){
  const z=1.23+i*.42,h=4.15+.085*(2-Math.abs(i-2));
  Y(0,3.83,3.98,z,.175,bronze,3,16);
  Y(0,3.96,h,z,.088,brass,3,16);
  Y(0,h-.092,h,z,.095,gold,3,16,1.59);
  Y(0,h,h+.036,z,.125,iron,1,16);
  Y(0,h+.035,h+.109,z,.044,brass,3,10);
}

// Enamel faces, individual chapter marks and red pointers, on brass stems.
function dial(s,y,z,r,angle){
  X(s*1.063,y,z,.435,r*.86,bronze,3,20);
  X(s*1.281,y,z,.105,r,brass,3,32);
  X(s*1.339,y,z,.02,r*.847,ivory,0,32);
  for(let i=-5;i<=5;i++){
    const a=i*pi/7;
    box(s*1.354,y+.682*r*cos(a),z+.682*r*sin(a),.014,.177*r,.046*r,soot,0,[a]);
  }
  box(s*1.368,y+.234*r*cos(angle),z+.234*r*sin(angle),.015,.92*r,.095*r,red,0,[angle]);
  X(s*1.38,y,z,.032,.132*r,iron,1,10);
  Y(s*1.18,2.61,y-r*.67,z,.044,brass,3,10);
}
for(const s of sides){
  for(const [i,z] of [1.65,4.42,6.65].entries())dial(s,3.07,z,i===1?.344:.244,(i-1)*1.14+.35*s);
  for(let i=0;i<2;i++){
    const x=s*(1.146+i*.073),h=2.537+.141*i;
    pipe([[x,h,-.62],[x,h,5.2+i*.2],[x,h+.28,5.54+i*.2],[x,h+.28,7.1],[s*.79,3.05,7.33]],.055,i?rose:copper);
    for(const z of [.09,1.01,2.33,3.68,4.99,6.19,6.92]){
      const y=h+(z>6?.28:0);
      Z(x,y,z-.052,z+.052,.078,brass,3,10);
      box(s*1.024,y,z,.412,.065,.062,iron,1);
    }
  }
  pipe([[s*.93,3.49,-.61],[s*.93,3.49,2.56],[s*.93,3.64,2.8],[s*.93,3.64,4.98],
    [s*.93,3.48,5.23],[s*.93,3.48,8.38],[s*.69,3.31,8.61]],.044,rose);
  for(const z of [.2,1.89,3.2,4.56,5.84,7.23,8.31]){
    const y=z>3&&z<5?3.64:3.48;
    X(s*.733,y,z,.43,.036,brass,3,10);
    Z(s*.93,y,z-.056,z+.056,.068,brass,3,10);
  }
}

// Twin portholes in panelled cab sides. Arched roof ribs follow the crown.
box(0,2.915,-1.849,2.78,2.23,2.742,wine,1);
for(const s of sides){
  for(const z of [-2.53,-1.215]){
    X(s*1.405,3.291,z,.087,.502,bronze,3,32);
    X(s*1.453,3.291,z,.059,.459,gold,3,32);
    X(s*1.486,3.291,z,.022,.381,glass,2,32);
    around(12,(u,v)=>X(s*1.49,3.291+.421*u,z+.421*v,.026,.023,ochre,3,6));
    box(s*1.397,2.22,z,.034,.604,1.164,bronze,3);
    box(s*1.421,2.22,z,.022,.54,1.09,red,1);
    box(s*1.436,2.22,z,.017,.463,1.006,wine,1);
  }
  for(const y of [1.846,2.591,3.92]){
    box(s*1.407,y,-1.849,.083,.058,2.745,brass,3);
    studs(s,1.427,y+.071,-3.11,15,.18,ochre);
  }
  for(const z of [-3.178,-1.87,-.524])box(s*1.407,2.92,z,.051,2.168,.052,brass,3);
  for(const d of sides){
    const z=d>0?-.478:-3.22;
    Z(s*1.073,3.483,z,z+d*.063,.267,brass,3);
    Z(s*1.073,3.483,z+d*.061,z+d*.075,.21,glass,2);
  }
  Y(s*1.472,1.57,3.07,-3.103,.027,brass,3,10);
  for(const y of [1.59,3.04])X(s*1.41,y,-3.103,.15,.036,iron);
  for(let j=0;j<3;j++)box(s*1.277,.65+j*.315,-2.98,.388,.066,.459,edge,1);
  box(s*1.137,1.016,-2.98,.081,.847,.437,iron,1);
}
function roof(z,l,h,c){
  const top=Array.from({length:13},(_,i)=>[(i-6)*.25,4.341+h-.291*((i-6)/6)**2]);
  prism([[-1.5,3.992],[1.5,3.992],...top.reverse()],z-l/2,z+l/2,c,1);
}
roof(-1.84,2.98,0,iron);
for(let i=0;i<9;i++)roof(-3.295+i*.364,.064,.038,i%4?edge:bronze);
box(0,4.39,-1.82,1.034,.168,.973,wine,1);
box(0,4.488,-1.82,1.133,.048,1.076,brass,3);
for(let i=0;i<6;i++)box(0,4.523,-2.22+.16*i,.922,.027,.097,iron,1);

node('tender');
buffers(-1);
box(0,1.359,-7.316,2.87,.428,6.155,iron,1);
box(0,2.273,-7.304,2.744,1.47,6.092,wine,1);
for(const y of [1.555,2.971])box(0,y,-7.304,2.824,.072,6.16,brass,3);
// Partly exposed transverse tank with copper hoops and a filler hatch.
X(0,3.012,-9.284,2.59,.794,copper,3,32);
for(const s of sides){
  for(const x of [.67,1.237])X(s*x,3.012,-9.284,.094,.823,brass,3,32);
  X(s*1.314,3.012,-9.284,.071,.697,bronze,3,32);
  X(s*1.36,3.012,-9.284,.053,.603,copper,3,32);
  X(s*1.408,3.012,-9.284,.079,.31,brass,3,24);
  X(s*1.45,3.012,-9.284,.044,.2,iron,1,20);
  around(12,(u,v)=>X(s*1.395,3.012+.544*u,-9.284+.544*v,.033,.036,gold,3,6));
  for(let i=0;i<8;i++){
    const z=-10.258+.835*i;
    box(s*1.388,2.258,z,.048,1.352,.061,bronze,3);
    for(let j=0;j<6;j++)X(s*1.421,1.72+j*.217,z,.026,.021,brass,3,6);
  }
  studs(s,1.389,1.65,-10.215,32,.189);
  studs(s,1.389,2.865,-10.215,32,.189);
  pipe([[s*1.416,3,-9.284],[s*1.416,2.18,-9.284],[s*1.416,1.911,-9.01],
    [s*1.416,1.911,-5.12],[s*1.416,2.158,-4.87],[s*1.416,3.26,-4.87],[s*.941,3.26,-4.87]],.068);
  for(let i=0;i<5;i++)Z(s*1.416,1.911,-8.8+i*.859,-8.7+i*.859,.092,brass,3,12);
  section(s,1.153,.106,[[3,-8.42],[3.683,-7.641],[3.683,-4.359],[3,-4.359]],wine);
  box(s*1.152,3.684,-6,.16,.072,3.334,brass,3);
  beam([s*1.152,3,-8.42],[s*1.152,3.68,-7.652],.154,.064,brass,3);
  studs(s,1.215,3.18,-8.064,20,.19);
  Y(s*.83,1.51,3.39,-10.43,.028,brass,3,10);
  for(const y of [1.61,2.89])Z(s*.83,y,-10.445,-10.29,.038,iron);
}
Y(0,3.74,3.913,-9.284,.36,iron);
Y(0,3.902,3.96,-9.284,.407,brass,3);
X(0,4,-9.284,.304,.049,iron);
box(0,3.33,-6.029,2.211,.67,3.322,soot);
box(0,3.344,-4.403,2.213,.683,.106,wine,1);
section(1,0,2.205,[[3,-8.422],[3.683,-7.641],[3.683,-7.56],[3,-8.34]],iron);
for(let i=0;i<10;i++)for(let j=0;j<16;j++){
  const x=(i-4.5)*.207,z=-7.52+j*.199,a=i*37+j*13;
  box(x,3.635+.279*(1-x*x)*sin(pi*j/15)+.048*sin(a),z,.236,.191,.213,
    [soot,0x25232b,0x333137][(i+j)%3],0,[sin(a),cos(a),a]);
}

// Journals and spring packs stay with their own trucks.
for(const {nodes:[frame,...names],restsOnZM:[front,rear]} of trucks){
  if(!names.length)continue;
  node(frame);
  const z=(front+rear)/2;
  box(0,.738,z,1.946,.143,.243,iron,1);
  for(const s of sides){
    box(s*.951,.717,z,.165,.174,front-rear+.91,iron,1);
    box(s*.966,.802,z,.168,.041,front-rear+.91,bronze,3);
    for(const name of names){
      const {radiusM:r,zM:u}=wheelsets.find(w=>w.node===name);
      box(s*.953,r+.082,u,.18,.342,.338,iron,1);
      X(s*1.061,r,u,.143,.148,wine,1,16);
      X(s*1.14,r,u,.066,.101,brass,3);
      X(s*1.181,r,u,.026,.061,iron,1,8);
      for(const d of sides){
        box(s*1.035,r+.071,u+d*.201,.102,.383,.065,edge,1);
        for(let j=0;j<3;j++)beam([s*1.087,r+.194+j*.038,u],
          [s*1.087,r+.282+j*.038,u+d*(.473-.061*j)],.087,.032,j===1?bronze:edge,1);
      }
      box(s*1.094,r+.236,u,.126,.165,.117,iron,1);
    }
  }
}
const polar=(a,u,v=0)=>[u*cos(a)-v*sin(a),u*sin(a)+v*cos(a)];
// A swept radial profile as in the Pacific keeps all tread contacts exact.
function hoop(s,profile,colors,n){
  const point=([x,u],a)=>[s*x,...polar(a,u)];
  around(n,(_,__,a)=>{
    const b=a+2*pi/n;
    profile.forEach((p,i)=>{
      const q=profile[(i+1)%profile.length];
      const quad=[point(p,a),point(p,b),point(q,b),point(q,a)];
      face(s>0?quad:quad.reverse(),colors[i],colors[i]===iron?1:3);
    });
  });
}
// The toothed flywheels are keyed directly to the rear driver hubs, inboard
// of the coupling rods. The gap between spokes straddles the crank throw.
function gear(s,a){
  hoop(s,[[.869,.774],[.869,.919],[.968,.919],[.968,.774]],[bronze,ochre,brass,bronze],64);
  hoop(s,[[.967,.798],[.967,.831],[.98,.831],[.98,.798]],[bronze,gold,gold,bronze],64);
  around(32,(u,v,t,i)=>{
    section(s,.917,.091,[[.912,-.055],[1,-.036],[1,.036],[.912,.055]].map(p=>polar(t,...p)),brass,3);
    if(i%4)return;
    const angle=t+a+pi/8;
    section(s,.917,.079,[[.143,-.044],[.795,-.066],[.795,.066],[.143,.044]].map(p=>polar(angle,...p)),ochre,3);
    X(s*.976,...polar(angle,.87),.039,.032,gold,3,8);
  });
  X(s*.911,0,0,.132,.192,brass,3,24);
  X(s*.981,0,0,.041,.115,bronze,3,12);
}
for(const {node:name,zM,radiusM:r} of wheelsets){
  node(name,[0,r,zM]);
  const drive=r===radius;
  X(0,0,0,drive?1.68:1.916,drive?.121:.079,iron,1,16);
  for(const s of sides){
    hoop(s,[[.635,r-.081],[.635,r+.025],[.659,r+.025],[.665,r],[.77,r],
      [.792,r-.017],[.792,r-.058],[.806,r-.058],[.806,r-.092]],
      [iron,edge,edge,steel,edge,steel,bronze,brass,iron],drive?64:32);
    around(drive?18:9,(_,__,t)=>{
      section(s,.727,.108,[[.089,-.044],[r-.08,-.026],[r-.08,.026],[.089,.044]].map(p=>polar(t,...p)),drive?red:edge);
    });
    X(s*.728,0,0,.216,drive?.196:.122,wine,1,20);
    X(s*.841,0,0,.038,drive?.149:.081,brass,3,16);
    if(!drive)continue;
    const a=phase(s)+pi/2,[y,z]=polar(a,R);
    section(s,.791,.108,[[0,-.148],[R,-.105],[R,.105],[0,.148]].map(p=>polar(a,...p)),wine);
    section(s,.781,.115,Array.from({length:15},(_,j)=>polar(a+pi+(j-7)*.099,1.056)),wine);
    for(const t of [-.39,0,.39])X(s*.847,...polar(a+pi+t,.965),.042,.042,brass,3,8);
    X(s*.832,y,z,.093,.134,bronze,3,20);
    const end=zM===drivers[0]?1.372:1.167;
    X(s*(.849+end)/2,y,z,end-.849,.078,steel,3,16);
    if(zM===drivers[1])gear(s,a);
    else{
      const [ey,ez]=polar(a+pi/2,eccentric);
      beam([s*1.398,y,z],[s*1.398,ey,ez],.058,.093,brass,3);
      X(s*1.398,y,z,.062,.093,brass,3,16);
      X(s*1.398,ey,ez,.062,.078,bronze,3,16);
      X(s*1.475,ey,ez,.121,.046,steel,3,16);
    }
  }
}

const rods=[];
for(const s of sides){
  const side=s>0?'L':'R',p=phase(s),z=drivers[0]+R*cos(p),pitch=drivers[0]-drivers[1];
  const common={wheelset:'wheelset_3',crankRadiusM:R,phaseRad:p};
  const coupling='rod_coupling_'+side,main='rod_main_'+side,crosshead='crosshead_'+side;
  const ecc='rod_eccentric_'+side,link='link_'+side;
  const axle={axleYM:radius,axleZM:drivers[0]};
  rods.push({type:'coupling',node:coupling,...common},
    {type:'connecting',node:main,...common,lengthM:L,...axle,crosshead},
    {type:'rocking',node:ecc,wheelset:common.wheelset,crankRadiusM:eccentric,
      phaseRad:p+pi/2,lengthM:eccentricLength,...axle,link});
  node(coupling,[s*1.083,slide,z]);
  box(0,0,-pitch/2,.085,.151,pitch,steel,3);
  box(s*.044,0,-pitch/2,.011,.068,pitch-.39,wine,1);
  for(const u of [-pitch,0]){
    X(0,0,u,.103,.159,steel,3,20);
    X(s*.056,0,u,.022,.118,bronze,3,16);
    box(0,.152,u,.073,.065,.092,brass,3);
  }
  node(main,[s*1.255,slide,z+L]);
  box(0,0,-L/2,.094,.173,L-.169,steel,3);
  box(s*.047,0,-L/2,.009,.077,L-.49,iron,1);
  for(const d of sides)box(s*.044,d*.071,-L/2,.022,.026,L-.37,brass,3);
  for(const u of [-L,0]){
    X(0,0,u,.138,u?.189:.127,steel,3,24);
    X(s*.074,0,u,.024,u?.144:.091,iron,1,20);
    X(s*.092,0,u,.028,u?.089:.063,brass,3,10);
  }
  node(crosshead,[s*1.255,slide,z+L]);
  box(-s*.089,0,0,.071,.27,.389,iron,1);
  for(const d of sides)box(-s*.102,d*.13,0,.094,.037,.451,edge,1);
  X(-s*.042,0,0,.168,.071,steel,3,16);
  Z(0,0,.115,1.336,.055,steel,3,16);
  Z(0,0,.156,.291,.091,bronze,3,12);

  // Quartered return cranks put both link feet directly below their pivots at rest.
  const foot=radius-eccentric*sin(p+pi/2);
  node(ecc,[s*1.483,foot,pivotZ]);
  box(0,0,-eccentricLength/2,.047,.072,eccentricLength,steel,3);
  for(const u of [0,-eccentricLength])X(0,0,u,.071,.091,brass,3,16);
  node(link,[s*1.403,foot+reach,pivotZ]);
  box(0,-reach/2,0,.063,reach,.114,bronze,3);
  box(s*.033,-reach/2,0,.009,reach-.21,.054,iron,1);
  X(0,0,0,.097,.128,brass,3,20);
  X(0,-reach,0,.077,.097,brass,3,16);
  X(s*.079,-reach,0,.123,.047,steel,3,16);
}

await save(id,'Copper Kestrel • 4-4-2 express',input,{
  role:'locomotive',service:'passenger',gaugeM:1.435,lengthM:22,widthM:3.087,heightM:4.56,
  lamps:sides.map(s=>({at:[s*.97,2.08,10.44],kind:'arc',sizeM:.398})),
  railheadYM:0,bogieCentresZM:[-7.29,8.45],restsOnZM:drivers,trucks,exhausts,wheelsets,rods,
  animation:'rods',scaleSource:'authored'
});

// Enclose every orientation in the specified range. A corner's projection
// a cos(t) + b sin(t) peaks at an endpoint or at atan2(b,a).
function swung(b,z,degrees,shift){
  const angle=degrees*pi/180;
  function maxProjection(a,b){
    const t=Math.min(angle,Math.atan2(Math.abs(b),a));
    return a*cos(t)+Math.abs(b)*sin(t);
  }
  const x=Math.max(-b.min.x,b.max.x),dz=Math.max(z-b.min.z,b.max.z-z);
  const width=maxProjection(x,dz)+shift;
  return new Box3(new Vector3(-width,b.min.y,z-maxProjection(z-b.min.z,x)),
    new Vector3(width,b.max.y,z+maxProjection(b.max.z-z,x)));
}

function clearance(meta,parts,points,motion){
  let minimum=Infinity;
  function gap(a,b,label){
    const d=Math.max(...['x','y','z'].flatMap(k=>[b.min[k]-a.max[k],a.min[k]-b.max[k]]));
    assert(d>=.15,label+' clearance '+d+' '+JSON.stringify([a,b]));
    minimum=Math.min(minimum,d);
  }
  // Exact full-turn radial envelope for each axle (including flanges).
  function envelope(name){
    const o=parts.get(name),vs=points.get(o);
    if(!name.startsWith('wheelset_'))return new Box3().setFromPoints(vs).translate(o.position);
    const b=new Box3();
    for(const {x,y,z} of vs){
      const r=Math.hypot(y,z);
      b.expandByPoint(new Vector3(x,r,r));b.expandByPoint(new Vector3(x,-r,-r));
    }
    return b.translate(o.position);
  }
  const [lead,pony,tank,front,rear]=meta.trucks.map(t=>{
    const b=new Box3();
    for(const n of t.nodes)b.union(envelope(n));
    return t.nodes.length===1?b:swung(b,(t.restsOnZM[0]+t.restsOnZM[1])/2,15,.4);
  });
  gap(front,rear,'tender bogies');
  gap(front,tank,'front bogie under tender');
  gap(rear,tank,'rear bogie under tender');
  const tender=swung(tank.clone().union(front).union(rear),
    (meta.trucks[2].restsOnZM[0]+meta.trucks[2].restsOnZM[1])/2,25,0);
  gap(lead,pony,'engine trucks');
  gap(lead,tender,'leading to tender');
  gap(pony,tender,'trailing to tender');
  function againstTrucks(b,label){
    gap(b,lead,label+' vs leading');
    gap(b,pony,label+' vs trailing');
    gap(b,tender,label+' vs tender');
  }
  for(const name of ['wheelset_3','wheelset_4'])againstTrucks(envelope(name),name);
  for(const [o,b] of motion)againstTrucks(b.expandByScalar(.01),o.name);
  // The engine changes depth over the trucks. Bound complete triangles,
  // including faces whose corners lie on opposite sides of the truck.
  parts.get('fixed').traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry,index=g.index.array,v=new Vector3(),b=new Box3();
    for(let i=0;i<index.length;i+=3){
      b.makeEmpty();
      for(let j=0;j<3;j++)b.expandByPoint(v.fromBufferAttribute(g.attributes.position,index[i+j]).applyMatrix4(o.matrixWorld));
      againstTrucks(b,'frame');
    }
  });
  console.log('Lower bound on clearance (m)',minimum);
}

// Verify the final file independently, including the geometry of the actual
// pin and bearing faces, not just the ideal points in the design drawing.
async function verify(){
  const raw=readFileSync(file),meta=JSON.parse(readFileSync(new URL('manifest.json',dir))).train;
  const {scene,parser}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  const bounds=new Box3().setFromObject(scene,true),materials=parser.json.materials.length;
  assert.equal(parser.json.buffers.length,1);
  assert(!parser.json.buffers[0].uri&&!parser.json.images);
  assert(scene.matrixWorld.equals(scene.matrixWorld.clone().identity()));
  const points=new Map(),parts=new Map();
  let triangles=0;
  for(const part of scene.children){
    const vertices=[];
    assert(!parts.has(part.name));
    parts.set(part.name,part);points.set(part,vertices);
    assert.equal(part.rotation.x,0);assert.equal(part.rotation.y,0);assert.equal(part.rotation.z,0);
    assert.deepEqual(part.scale.toArray(),[1,1,1]);
    part.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry,p=g.attributes.position;
      triangles+=g.index.count/3;
      assert(g.index.array.every(i=>i<p.count));
      assert.equal(g.attributes.color.count,p.count);
      for(let i=0;i<p.count;i++){
        const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
        assert(Number.isFinite(v.lengthSq()));
        if(v.y< -1e-6)assert(part.name.startsWith('wheelset_')&&v.y>=-.030001&&Math.abs(Math.abs(v.x)-.65)<.025);
        vertices.push(v.sub(part.position));
      }
    });
  }
  checkTrucks(scene,meta);
  assert.equal(parts.size,1+meta.trucks.length+meta.wheelsets.length+meta.rods.length+4);
  assert(triangles>=15000&&triangles<=80000&&materials<=8&&raw.length<10000000);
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
  const driving=wheels.slice(2,4),sweep=new Box3();
  assert.deepEqual(meta.restsOnZM,driving.map(w=>w.position.z));
  assert.equal(driving[0].position.y,driving[1].position.y);
  for(const type of ['coupling','connecting','rocking']){
    const pair=meta.rods.filter(r=>r.type===type);
    assert.equal(pair.length,2);
    assert.equal(Math.abs(pair[0].phaseRad-pair[1].phaseRad),pi/2);
  }
  let error=0;
  const world=(o,v)=>v.clone().applyMatrix4(o.matrixWorld);
  function compare(a,b){
    error=Math.max(error,Math.hypot(a.y-b.y,a.z-b.z));
    assert(error<=.002);
  }
  const motion=new Map();
  function include(o){
    o.updateMatrixWorld(true);
    if(!motion.has(o))motion.set(o,new Box3());
    for(const v of points.get(o))motion.get(o).expandByPoint(world(o,v));
    sweep.union(motion.get(o));
  }
  const steps=1440;
  for(const r of meta.rods){
    const o=parts.get(r.node),rest=o.position.clone(),s=Math.sign(rest.x);
    const cross=parts.get(r.crosshead),crossRest=cross?.position.clone();
    const wheel=parts.get(r.wheelset),p=r.phaseRad,R=r.crankRadiusM;
    assert.equal(wheel,driving[0]);
    const link=parts.get(r.link),P=link?.position;
    const pins=link?[centre(wheel,s*1.5355,0,.25)]:
      driving.map(w=>centre(w,s*(w===wheel?1.372:1.167),0,.51));
    const eyes=link?[centre(o,-s*.0355,-r.lengthM,.1),centre(o,-s*.0355,0,.1),centre(link,s*.1405,0,.1)]:
      cross?[centre(o,-s*.069,-r.lengthM,.21),centre(o,-s*.069,0,.15),centre(cross,s*.042,0,.1)]:
      driving.map(w=>centre(o,-s*.0515,w.position.z-wheel.position.z,.16));
    // X is invariant. Each measured pin tip must extend into its bearing.
    function engaged(hub,tip,eye){
      assert(s*(hub.position.x+tip.x-rest.x-eye.x)>.02,'Short pin on '+hub.name);
    }
    engaged(wheel,pins[0],eyes[0]);
    if(link||cross)engaged(link||cross,eyes[2],eyes[1]);
    else engaged(driving[1],pins[1],eyes[1]);
    if(link){
      const distance=Math.hypot(P.y-r.axleYM,P.z-r.axleZM);
      assert(distance-R>Math.abs(r.lengthM-reach)&&distance+R<r.lengthM+reach);
      assert(Math.abs(P.y-rest.y-reach)<1e-7&&P.z===rest.z);
    }
    for(let i=0;i<=steps;i++){
      const angle=2*pi*i/steps,a=angle+p;
      for(const w of driving){w.rotation.x=angle;w.updateMatrixWorld(true)}
      const pinY=r.axleYM-R*sin(a),pinZ=r.axleZM+R*cos(a);
      if(link){
        // Lower intersection of the link and eccentric circles (moveRod's
        // negative hand for a vertical link with the crank behind it).
        const dy=pinY-P.y,dz=pinZ-P.z,D=Math.hypot(dy,dz);
        const along=(reach**2-r.lengthM**2+D**2)/(2*D),out=-sqrt(reach**2-along**2);
        const fy=P.y+(dy*along-dz*out)/D,fz=P.z+(dz*along+dy*out)/D;
        o.position.set(rest.x,fy,fz);
        o.rotation.x=Math.atan2(pinY-fy,fz-pinZ);
        link.rotation.x=Math.atan2(fz-P.z,fy-P.y)-pi;
        include(o);include(link);
        compare(world(o,eyes[0]),world(wheel,pins[0]));
        compare(world(o,eyes[1]),world(link,eyes[2]));
      }else if(cross){
        const span=h=>sqrt(Math.max(r.lengthM**2-h*h,0));
        const zc=pinZ+span(pinY-rest.y),zc0=r.axleZM+R*cos(p)+span(r.axleYM-R*sin(p)-rest.y);
        o.position.z=rest.z+(zc-zc0);
        o.rotation.x=Math.atan2(pinY-rest.y,zc-pinZ);
        cross.position.z=crossRest.z+(zc-zc0);
        include(o);include(cross);
        compare(world(o,eyes[0]),world(wheel,pins[0]));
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
  assert(sweep.min.y>=.03&&sweep.max.y<=4.6&&sweep.min.x>=-1.55&&sweep.max.x<=1.55);
  clearance(meta,parts,points,motion);
  console.log('Final GLB',{bytes:raw.length,triangles,materials,bounds,wheels:wheels.length,
    angles:steps+1,maxErrorMM:error*1000,sweep});
}
await verify();
