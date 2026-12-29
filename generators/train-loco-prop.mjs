// A mine shop trolley. Run with node generators/train-loco-prop.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {ball, beam, box, face, node, pi, prism, rod, save, sides} from './pack.mjs';
import {dark, edge, iron, shaft, steel} from './wagon-parts.mjs';

const input = "A propeller-driven rail trolley of about 1931, built for a mining company in the tropics. An open riveted steel frame about 4.5 m long on standard gauge. Four pneumatic tyres run on the rail heads, on two axles, one near each end; between them four pairs of small flanged guide wheels, on four more axles, keep it on the rails. A petrol engine amidships with an exposed radiator and a bare exhaust stub; a belt from the engine's small pulley and flywheel up to a big pulley; in front of that, on the same shaft, a two-blade wooden propeller about 1.8 m across at the very front of the vehicle, with a headlight at its hub and a token hoop of a guard round it. A bench seat, a fuel can, and a canvas awning on four poles. Workmanlike and a little alarming: varnished wood, dull green and oxide-red steel, brass lamp, sun-bleached canvas. No lettering, numbers or logos, no crew.";
const id = 'train-loco-prop';
const green = 0x415e50, sage = 0x68816b, pine = 0x263f39, red = 0x963e2b, rust = 0x642f25;
const brass = 0xe3ac55, copper = 0xb66a3e, coal = 0x181b1c, rubber = 0x292a2b;
const wood = [0x99502b, 0xb56833, 0xcb8241, 0xa65b2d];
const canvas = 0xe9d6a6, binding = 0xb59b6c;
const {sin, cos} = Math;
const crankY = 1.07, hubY = 1.81, rotorZ = 2.15, beltZ = 1.30;
const restsOnZM = [1.50, -1.84], guides = [.84, .31, -.57, -1.13];
const circle = (n, fn) => {
  for (let i = 0; i < n; i++) fn(2*pi*i/n, 2*pi*(i+1)/n, i);
};
function pipe(points, r, c, m=1, n=10) {
  for (let i=1; i<points.length; i++) rod(points[i-1], points[i], r, c, m, n);
  for (const [x,y,z] of points.slice(1,-1)) ball(x,y,z,r,r,r,c,m,n);
}
// Annulus perpendicular to Z. The nose has a stationary core inside the rotating tube.
function ring(y,z,inner,outer,depth,c,m=1,n=40) {
  const point = (a,r,s) => [r*cos(a), y+r*sin(a), z+s*depth/2];
  circle(n,(a,b)=>{
    const section = [[outer,-1],[outer,1],[inner,1],[inner,-1]];
    section.forEach((p,i)=>{
      const q = section[(i+1)%4];
      face([point(a,...p),point(b,...p),point(b,...q),point(a,...q)],c,m);
    });
  });
}
function rivet(s,y,z,x=.953) {
  shaft(s*x,y,z,.022,.017,sage,8);
  shaft(s*(x+.012),y,z,.009,.011,edge,8);
}

// Rolled channels with paired fishplates, riveted cross ties and inboard axle hangers.
for (const s of sides) {
  box(s*.93,.69,-.22,.035,.162,4.20,green,1);
  for (const y of [.61,.77]) box(s*.91,y,-.22,.126,.023,4.20,pine,1);
  for (let i=0; i<20; i++) rivet(s,.69,-2.26+i*.21);
  for (const z of [...restsOnZM,...guides]) {
    const big = restsOnZM.includes(z), y = big ? .34 : .155, x = s*.516;
    box(s*.95,.69,z,.019,.135,.154,red,1);
    for (const t of sides) {
      for (const v of sides) rivet(s,.69+t*.041,z+v*.048,.967);
      beam([x,y,z+t*.045],[x,.674,z+t*(big?.27:.17)],.062,.054,green,1);
      box(x,.581,z+t*.135,.135,.04,.082,iron,1);
    }
    box(x,y,z,.142,.124,.17,pine,1);
    shaft(x,y,z,.16,.070,iron,16);
    box(x,y+.072,z,.154,.027,.186,red,1);
    for (let i=0; i<4; i++) {
      box(x,y+.101+i*.021,z,.093,.016,(big?.50:.32)-i*.048,i%2?edge:iron,1);
    }
    for (const t of sides) box(x+t*.051,y+.14,z,.014,.11,.081,rust,1);
  }
}
for (const z of [...restsOnZM,...guides,-2.15,-.16,1.83]) {
  box(0,.716,z,1.85,.062,.08,green,1);
  box(0,.62,z,1.15,.027,.16,pine,1);
  for (const s of sides) {
    prism([[s*.89,.655],[s*.65,.687],[s*.89,.76]],z-.051,z+.051,red,1);
    rod([s*.827,.675,z-.06],[s*.827,.675,z+.06],.016,edge,1,8);
  }
}
for (const [z,s] of [[-2.36,-1],[1.92,1]]) {
  box(0,.69,z,1.99,.19,.08,red,1);
  for (let i=-5; i<=5; i++) for (const y of [.642,.738])
    rod([i*.18,y,z+s*.034],[i*.18,y,z+s*.04],.016,rust,1,8);
}
// Open motor bed ahead of the boarded footwell.
for (const s of sides) {
  box(s*.245,.784,.52,.085,.09,1.40,iron,1);
  for (const z of [.025,.81]) {
    box(s*.245,.842,z,.153,.051,.122,red,1);
    rod([s*.286,.864,z],[s*.286,.891,z],.021,steel,1,6);
  }
}
for (let i=0; i<11; i++) {
  const x = (i-5)*.165;
  box(x,.8,-1.292,.159,.051,2.145,wood[(3*i+1)%4]);
  for (const z of [-2.14,-1.13,-.32]) rod([x,.825,z],[x,.829,z],.009,iron,1,6);
}

// Varnished laths on two bent seat irons, with the back raked a little aft.
for (const s of sides) {
  const x = s*.589;
  for (const z of [-1.77,-1.38]) {
    box(x,1.022,z,.053,.414,.057,green,1);
    box(x,.845,z,.142,.04,.136,pine,1);
  }
  beam([x,.866,-1.77],[x,1.205,-1.38],.032,.032,red,1);
  box(x,1.216,-1.565,.066,.052,.558,pine,1);
  beam([x,1.18,-1.82],[x,1.795,-1.934],.05,.051,green,1);
  pipe([[x,1.24,-1.365],[x,1.45,-1.365],[x,1.48,-1.405],[x,1.48,-1.87]],.016,green);
  box(x,1.502,-1.605,.076,.032,.41,wood[0]);
}
for (let i=0; i<5; i++) {
  const z = -1.77+i*.104;
  box(0,1.265,z,1.465,.052,.096,wood[i%4]);
  for (const s of sides) rod([s*.589,1.29,z],[s*.589,1.295,z],.009,brass,3,8);
}
for (let i=0; i<3; i++) {
  const y = 1.41+i*.15, z = -1.824-i*.028;
  box(0,y,z,1.465,.133,.045,wood[3-i],0,[-.183]);
  for (const s of sides) rod([s*.589,y,z],[s*.589,y,z+.027],.011,brass,3,8);
}
// Strapped petrol tin on the rear shelf, folded seams and a soldered handle.
box(.40,1.042,-2.147,.405,.422,.25,red,1);
for (const y of [.855,1.237]) box(.4,y,-2.147,.419,.022,.265,rust,1);
for (const x of [.246,.555]) {
  box(x,1.045,-2.284,.032,.44,.017,pine,1);
  box(x,1.26,-2.148,.032,.017,.287,pine,1);
  box(x,1.045,-2.012,.032,.44,.017,pine,1);
}
pipe([[.304,1.25,-2.147],[.304,1.325,-2.147],[.439,1.325,-2.147],[.439,1.25,-2.147]],.014,iron);
rod([.506,1.249,-2.15],[.506,1.286,-2.15],.035,brass,3,12);
// A ratchet lever, throttle quadrant and two ribbed pedals.
for (const s of sides) {
  const x = s*.605, z = -.86;
  box(x,.895,z,.083,.155,.22,pine,1);
  shaft(x,.947,z,.12,.092,red,16);
  shaft(x,.947,z,.14,.029,brass,8,3);
  rod([x,.947,z],[x,1.375,z-.143],.015,steel,3);
  ball(x,1.397,z-.15,.035,.061,.035,wood[0],0);
  beam([s*.22,.825,-.7],[s*.22,.94,-.508],.036,.04,iron,1);
  for (let i=0; i<5; i++) box(s*.22,.913+i*.016,-.545+i*.019,.14,.022,.017,edge,1,[-.69]);
}

// Four-post shade. The fabric sags between bows, with doubled hems and tie-downs.
const bows = [-2.15,-1.295,-.44];
function roof(x,z) {
  const sag = sin(pi*(z-bows[0])/.855)**2;
  return [x,2.66-.185*(x/1.05)**2-.048*sag,z];
}
for (const s of sides) {
  const x = s*.85;
  for (const z of [bows[0],bows[2]]) {
    rod([x,.785,z],[x,2.54,z],.024,green);
    for (const y of [.874,2.365]) rod([x,y-.063,z],[x,y+.063,z],.032,red);
    for (const y of [.831,.903,2.39]) shaft(x,y,z,.08,.012,brass,8,3);
    rod([x,2.278,z],[x,2.494,z===bows[0]?z+.25:z-.25],.013,green);
    rod([x,2.286,z],[s*.61,2.568,z],.013,green);
  }
  rod([x,2.48,-2.28],[x,2.48,-.31],.019,pine);
}
for (const z of bows) {
  for (let i=-5; i<5; i++) {
    const point = j => [j*.19,roof(j*.19,z)[1]-.03,z];
    rod(point(i),point(i+1),.019,green,1,8);
  }
}
const zs = [-2.31,...Array.from({length:17},(_,i)=>-2.15+i*.855/8),-.28];
for (let j=1; j<zs.length; j++) {
  const a = zs[j-1], b = zs[j];
  for (let i=-10; i<10; i++) {
    const x = i*.105, u = (i+1)*.105;
    const panel = [roof(x,a),roof(x,b),roof(u,b),roof(u,a)];
    face(panel,i===-10||i===9?0xd4be90:canvas);
    face(panel.map(([x,y,z])=>[x,y-.011,z]).reverse(),0xc2a97e);
  }
  for (const s of sides) {
    const x = s*1.05;
    const hem = (z,d) => [x,roof(x,z)[1]-d,z];
    for (const [top,bottom,c] of [[0,.072,canvas],[.072,.09,binding]]) {
      const quad = [hem(a,top),hem(a,bottom),hem(b,bottom),hem(b,top)];
      face(quad,c);
      face(quad.reverse(),c);
    }
  }
}
for (const z of [zs[0],zs.at(-1)]) for (let i=-10; i<10; i++) {
  const hem = (j,d) => [j*.105,roof(j*.105,z)[1]-d,z];
  const strip = [hem(i,0),hem(i,.04),hem(i+1,.04),hem(i+1,0)];
  face(strip,binding);
  face(strip.reverse(),binding);
}
for (const z of [bows[0],bows[2]]) for (const s of sides)
  rod([s*1.045,2.398,z],[s*.85,2.353,z],.008,binding,0,6);

// Water-cooled inline four. Service covers, pushrods and ignition leads face the
// open side. The cooling matrix is outboard on the opposite side.
prism([[-.148,.806],[.148,.806],[.224,.967],[-.224,.967]],-.062,.903,iron,1);
rod([0,crankY,-.118],[0,crankY,.956],.208,pine,1,28);
box(0,1.067,.41,.465,.268,1.008,green,1);
for (const y of [.938,1.2]) box(0,y,.41,.498,.036,1.042,iron,1);
box(0,1.331,.411,.325,.295,.829,green,1);
box(0,1.48,.411,.366,.061,.86,iron,1);
box(0,1.528,.411,.345,.055,.85,sage,1);
prism([[-.137,1.554],[.137,1.554],[.105,1.62],[-.105,1.62]],.017,.805,green,1);
for (let i=0; i<4; i++) {
  const z = .11+i*.201;
  for (const s of sides) {
    shaft(s*.237,1.077,z,.026,.087,pine,16);
    shaft(s*.253,1.077,z,.014,.069,sage,16);
    shaft(s*.266,1.077,z,.016,.022,steel,6,3);
    for (const y of [.94,1.20]) shaft(s*.249,y,z,.023,.014,edge,6);
    rod([s*.15,1.548,z],[s*.15,1.572,z],.015,brass,3,6);
  }
  for (const t of sides) {
    rod([-.207,1.21,z+t*.064],[-.17,1.474,z+t*.064],.012,steel,3,8);
    rod([-.207,1.209,z+t*.064],[-.199,1.257,z+t*.064],.022,iron);
  }
  rod([-.137,1.39,z],[-.23,1.424,z],.022,0xfaf0cb,0);
  pipe([[-.23,1.424,z],[-.275,1.504,z],[-.274,1.51,-.047+i*.009],[-.297,1.276,-.056+i*.019]],.008,coal,0,6);
  pipe([[-.153,1.295,z],[-.322,1.295,z],[-.36,1.267,z]],.034,0x814936);
}
rod([-.36,1.267,.074],[-.36,1.267,.787],.051,0x72402e,1,14);
pipe([[-.36,1.267,.782],[-.464,1.299,.782],[-.504,1.389,.782],[-.504,1.714,.782]],.046,iron,1,16);
rod([-.504,1.68,.782],[-.504,1.724,.782],.05,edge,1,20);
rod([-.504,1.723,.782],[-.504,1.725,.782],.041,coal,0,20);
rod([-.297,1.131,-.026],[-.297,1.28,-.026],.061,coal);
shaft(-.25,1.16,-.026,.125,.045,iron);
rod([0,1.608,.683],[0,1.67,.683],.049,iron);
rod([0,1.654,.683],[0,1.68,.683],.062,brass,3,16);

// Header tank with cap, soldered vertical tubes and a finer stack of fins.
for (const z of [.038,.834]) {
  box(.61,1.234,z,.155,.86,.059,red,1);
  beam([.896,.79,z],[.636,1.154,z],.037,.037,green,1);
  box(.607,.807,z,.22,.053,.093,iron,1);
  for (let i=0; i<5; i++) shaft(.691,.961+i*.161,z,.021,.013,brass,6,3);
}
box(.61,1.262,.436,.101,.64,.74,coal,1);
for (let i=0; i<36; i++) box(.61,.967+i*.0168,.436,.118,.006,.74,0x644c39,1);
for (let i=0; i<19; i++) box(.61,1.264,.081+i*.0395,.126,.609,.009,0xb58351,1);
for (const y of [.912,1.614]) {
  box(.61,y,.436,.165,.109,.768,green,1);
  for (const s of sides) box(.61,y+s*.049,.436,.177,.012,.784,brass,3);
}
rod([.61,1.658,.421],[.61,1.708,.421],.044,iron);
rod([.61,1.693,.421],[.61,1.726,.421],.058,brass,3,12);
pipe([[.131,1.442,.681],[.328,1.442,.681],[.391,1.61,.681],[.56,1.61,.681]],.035,rubber);
pipe([[.535,.91,.226],[.372,.91,.226],[.295,1.119,.226],[.2,1.119,.226]],.034,rubber);
for (const [y,z] of [[1.61,.681],[.91,.226]]) shaft(.503,y,z,.028,.042,brass,12,3);

// Paired trestles on the front cross ties carry split bearing housings.
for (const z of [1.50,1.83]) {
  for (const s of sides) {
    beam([s*.54,.765,z],[s*.06,hubY-.052,z],.071,.068,green,1);
    box(s*.54,.78,z,.191,.046,.147,red,1);
    for (const t of sides)
      rod([s*.54+t*.073,.796,z],[s*.54+t*.073,.828,z],.017,steel,1,6);
    beam([s*.39,1.074,z],[s*.037,1.457,z],.033,.033,pine,1);
  }
  box(0,hubY-.099,z,.294,.046,.146,red,1);
  ring(hubY,z,.055,.094,.121,iron);
  for (const s of sides) {
    box(s*.098,hubY,z,.077,.033,.12,green,1);
    rod([s*.11,hubY-.097,z],[s*.11,hubY+.044,z],.014,brass,3,6);
  }
}
for (const s of sides) beam([s*.36,1.138,1.5],[s*.127,1.62,1.83],.034,.034,red,1);

// Exact external tangents to the pitch circles, with the short wrap below
// and the long wrap above. A continuous leather belt stays still.
const large = .32, small = .12, tangent = Math.asin((large-small)/(hubY-crankY));
const beltPath = [];
for (const [y,r,a,b] of [[hubY,large,-tangent,pi+tangent],[crankY,small,pi+tangent,2*pi-tangent]]) {
  for (let i=0; i<=32; i++) {
    const angle = a+(b-a)*i/32;
    beltPath.push([r*cos(angle),y+r*sin(angle),beltZ]);
  }
}
beltPath.forEach((p,i)=>beam(p,beltPath[(i+1)%beltPath.length],.013,.081,0x38251d,0));

// Rolled guard hoop and four stays. All stays approach from behind the disc.
ring(hubY,rotorZ,.957,.985,.035,red,1,80);
for (const s of sides) {
  for (const t of sides) {
    const x = s*.776, y = hubY+t*.582;
    rod([s*(t>0?.107:.54),t>0?1.634:.78,1.83],[x,y,2.008],.018,pine);
    rod([x,y,2.008],[x,y,rotorZ],.018,green);
    rod([x,y,2.116],[x,y,2.178],.026,brass,3,8);
  }
}
// The lamp is fixed on a spindle through the bored shaft, supported at its rear.
box(0,hubY-.141,1.18,.045,.291,.05,pine,1);
for (const s of sides) beam([s*.245,.79,1.18],[0,1.57,1.18],.031,.031,pine,1);
rod([0,hubY,1.16],[0,hubY,2.282],.017,steel,3,16);
rod([0,hubY,2.257],[0,hubY,2.347],.056,brass,3,32,2.04);
ring(hubY,2.354,.096,.123,.046,brass,3);
rod([0,hubY,2.35],[0,hubY,2.38],.099,0xffe5a0,4,32);
ball(0,hubY,2.378,.096,.096,.022,0xffecb5,4,24);

// Spokes terminate in the rim, leaving the belt lands visible between the lips.
function spokes(z,r,count,w,c) {
  circle(count,a=>{
    const point = d => [d*cos(a),d*sin(a),z];
    beam(point(.052),point(r),w,w,c,1);
    rod(point(r-.047),point(r),w*.71,c,1,10);
  });
}
function beltWheel(r,c) {
  ring(0,0,r-.034,r-.006,.099,c);
  for (const s of sides) ring(0,s*.054,r-.032,r+.009,.01,edge);
}
node('flywheel',[0,crankY,beltZ]);
rod([0,0,-.379],[0,0,.083],.049,steel,3,20);
ring(0,-.26,.197,.246,.108,rust);
ring(0,-.26,.24,.25,.089,edge);
spokes(-.26,.213,6,.036,red);
rod([0,0,-.331],[0,0,-.184],.076,red,1,24);
beltWheel(small,iron);
rod([0,0,-.065],[0,0,.065],.093,red,1,24);
circle(6,a=>{
  const x = .068*cos(a), y = .068*sin(a);
  rod([x,y,.062],[x,y,.078],.012,steel,3,6);
});
node('pulley',[0,hubY,beltZ]);
beltWheel(large,green);
ring(0,0,.027,.078,.154,red);
ring(0,.428,.027,.048,.728,steel,3,24);
spokes(0,.298,8,.036,sage);
circle(8,a=>{
  const x = .06*cos(a), y = .06*sin(a);
  rod([x,y,-.087],[x,y,-.071],.01,brass,3,6);
});

node('propeller',[0,hubY,rotorZ]);
// Successive airfoil sections: radius, chord, twist, sweep. Lamination lines
// follow the curved faces and a narrow brass shoe wraps each leading edge.
const stations = [
  [.092,.078,.64,0],[.16,.093,.61,0],[.26,.145,.53,.004],
  [.39,.19,.41,.009],[.54,.209,.31,.012],[.68,.196,.24,.01],
  [.79,.16,.19,.005],[.854,.117,.16,0],[.888,.067,.14,-.004],[.9,.014,.13,-.006]
];
const grain = [brass,wood[1],wood[2],wood[1],wood[0],wood[1],wood[2],wood[1],wood[0],wood[1],wood[2],brass];
for (const s of sides) {
  const profiles = stations.map(([r,chord,pitch,sweep])=>{
    const loop = [];
    circle(12,a=>{
      const u = .5*chord*cos(a), v = (.012+.019*(1-r))*sin(a)+.006*sin(a)**2;
      loop.push([s*(sweep+u*cos(pitch)-v*sin(pitch)),s*r,u*sin(pitch)+v*cos(pitch)]);
    });
    return loop;
  });
  face(profiles[0],wood[0]);
  face(profiles.at(-1).slice().reverse(),brass,3);
  for (let j=1; j<profiles.length; j++) {
    const p = profiles[j-1], q = profiles[j];
    for (let i=0; i<12; i++) {
      const k = (i+1)%12, c = j===profiles.length-1 ? brass : grain[i];
      face([p[i],q[i],q[k]],c,c===brass?3:0);
      face([p[i],q[k],p[k]],c,c===brass?3:0);
    }
  }
}
ring(0,0,.027,.131,.115,wood[0]);
for (const s of sides) {
  ring(0,s*.063,.027,.114,.018,red);
  ring(0,s*.079,.027,.072,.022,brass,3);
}
circle(8,a=>{
  const x = .093*cos(a), y = .093*sin(a);
  rod([x,y,-.081],[x,y,.081],.012,steel,3,6);
});

// Revolve the tyre section about X. Each shoulder lug leans toward the
// running band, with its four outside corners inside the rolling radius.
function tyre(s) {
  const point = (d,r,a) => [s*(.7175+d),r*cos(a),r*sin(a)];
  const patch = (points,c) => face(s>0 ? points : points.reverse(),c);
  const profile = [[-.072,.21],[-.094,.231],[-.106,.27],[-.098,.303],[-.081,.32],
    [-.0525,.34],[.0525,.34],[.081,.32],[.098,.303],[.106,.27],[.094,.231],[.072,.21]];
  circle(48,(a,b,i)=>{
    for (let j=1; j<profile.length; j++) {
      const p = profile[j-1], q = profile[j];
      patch([point(...p,a),point(...p,b),point(...q,b),point(...q,a)],j===6 ? (i%2?0x343434:0x313131) : rubber);
    }
    for (const t of sides) {
      const lug = (angle,depth) => [point(t*.053,.34-depth,angle),point(t*.093,.321-depth,angle+.055)];
      const [p,q] = lug(a,0), [u,v] = lug(b-.036,0);
      const [l,h] = lug(a,.016), [f,g] = lug(b-.036,.016);
      const block = pts => patch(t>0?pts:pts.reverse(),0x393939);
      block([p,u,v,q]); block([p,q,h,l]); block([q,v,g,h]); block([v,u,f,g]);
    }
  });
  shaft(s*.7175,0,0,.151,.218,green,40);
  for (const t of sides) shaft(s*(.7175+t*.074),0,0,.019,.227,sage,40);
  shaft(s*.804,0,0,.011,.196,pine,36);
  shaft(s*.814,0,0,.015,.164,green,32);
  shaft(s*.832,0,0,.042,.092,red,24);
  shaft(s*.856,0,0,.023,.057,steel,12,3);
  circle(8,a=>{
    shaft(s*.826,.132*cos(a),.132*sin(a),.012,.027,dark,12);
    shaft(s*.858,.074*cos(a),.074*sin(a),.018,.012,brass,6,3);
  });
}
function guide(s) {
  shaft(s*.65,0,0,.03,.18,edge,32);
  shaft(s*.7175,0,0,.105,.155,steel,32,3);
  shaft(s*.774,0,0,.012,.135,iron,28);
  shaft(s*.786,0,0,.019,.109,red,24);
  shaft(s*.805,0,0,.041,.054,rust,16);
  shaft(s*.831,0,0,.016,.035,edge,8);
  circle(5,a=>shaft(s*.798,.079*cos(a),.079*sin(a),.014,.011,steel,6));
}
const wheelsets = [restsOnZM[0],...guides,restsOnZM[1]].map((zM,i)=>{
  const name = 'wheelset_'+(i+1), big = restsOnZM.includes(zM), radiusM = big ? .34 : .155;
  node(name,[0,radiusM,zM]);
  shaft(0,0,0,1.48,big?.047:.033,iron,16);
  for (const s of sides) {
    shaft(s*.611,0,0,.048,big?.087:.062,edge,12);
    if (big) tyre(s);
    else guide(s);
  }
  return {node:name,zM,radiusM};
});
const moving = ['propeller','pulley','flywheel'].map(name=>({
  node:name, kind:'spin', axis:'z', by:'revs', perMin:name==='flywheel'?2400:900
}));
await save(id,'Propeller trolley',input,{
  role:'locomotive', service:'light', couples:false, tyres:true, gaugeM:1.435,
  lengthM:4.8, widthM:2.1, heightM:2.795, railheadYM:0,
  lamps:[{at:[0,hubY,2.4],kind:'electric',sizeM:.198}],
  restsOnZM, wheelsets, animation:'wheels', moving, scaleSource:'authored'
});

// Check the exported rotor over a whole revolution. For each triangle the
// distance to its XY bounding rectangle is a lower bound on distance to the
// shaft. Reject even a possible overlap with the rotating annulus.
const bytes = readFileSync(new URL('../packs/'+id+'/model.glb',import.meta.url));
const {scene} = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
scene.updateMatrixWorld();
function inspect(name,visit) {
  scene.getObjectByName(name).traverse(o=>{
    if (!o.isMesh) return;
    const {index,attributes:{position:p}} = o.geometry;
    for (let i=0; i<index.count; i+=3) {
      const xs=[], ys=[], zs=[], radii=[];
      for (let j=i; j<i+3; j++) {
        const k=index.getX(j), offset=o.matrixWorld.elements;
        const x=p.getX(k)+offset[12], y=p.getY(k)+offset[13]-hubY;
        xs.push(x); ys.push(y); zs.push(p.getZ(k)+offset[14]); radii.push(Math.hypot(x,y));
      }
      const gap = values => Math.max(0,Math.min(...values),-Math.max(...values));
      visit(Math.min(...zs),Math.max(...zs),Math.hypot(gap(xs),gap(ys)),Math.max(...radii));
    }
  });
}
let front=-Infinity, rear=Infinity, bore=Infinity, radius=0;
inspect('propeller',(lo,hi,min,max)=>{
  front=Math.max(front,hi); rear=Math.min(rear,lo);
  bore=Math.min(bore,min); radius=Math.max(radius,max);
});
assert(radius<1.55 && hubY+radius<4.6 && hubY>radius);
inspect('fixed',(lo,hi,min,max)=>{
  assert(hi<rear || lo>front || min>radius || max<bore,'Fixed triangle in propeller sweep');
});
console.log('Rotor sweep (m)',{radius,hubY,rear,front,boreLowerBound:bore});
