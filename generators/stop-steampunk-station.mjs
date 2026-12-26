// The clock hall and the double-road glasshouse share a copper and iron palette.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {Box3,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {box,beam,face,node,prism,rod,save,sides,pi} from './pack.mjs';
import {platform} from './platform.mjs';

// A wider, longer station can be made from this one: a generator that sets globalThis.STATION =
// { id, name, input, centre, radius, rise, half, island, maxX, triangles } and then imports this
// file gets the same hall and platform under a train shed of that span (centre and half-width
// `radius` across the tracks, `rise` above the springing, `half` its half-length), with an island
// platform `island: { x, w }` and a footbridge to it (stop-thornfield-station.mjs).
const V=globalThis.STATION||{};
const id=V.id||'stop-steampunk-station', name=V.name||'Steampunk station';
const input=(V.input||'')+'A Victorian railway station reimagined as steampunk, for a small town. A long platform under a grand arched train shed of riveted iron ribs and glass that spans the tracks, with brass finials and a row of round porthole windows in the end screens. A station building in brick and dark stone along the platform with tall arched windows, a copper-clad mansard roof gone part green, and a clock tower with a big brass clock face with exposed gears, a weathervane and a pair of copper steam vents on top. Exposed copper pipework and pressure gauges along the walls, a brass pneumatic message tube, a great cog-wheel ornament over the entrance, gas lamps with brass fittings, iron benches, a ticket booth, luggage trolleys and trunks, a signal bell, flower tubs.';
const iron=0x23383d, black=0x16272c, brass=0xe9ae4d, gold=0xffd686, copper=0xc06a3d,
  oxide=0x854c36, green=0x39786e, mint=0x61a091, brick=0xa54c34, stone=0x49434a,
  trim=0xc49a76, cream=0xffe6af, glass=0x315463, oak=0x844229;
const {cos,sin}=Math;
const post=(x,z,a,b,r,c,m=1,t=1,k=8)=>rod([x,a,z],[x,b,z],r,c,m,k,t);
// Flat relief on one elevation. Local horizontal runs along Z for a wall facing -X.
function panel(s,x,y,z,points,c,m=0){
  const p=points.map(([u,v])=>[x,y+v,z-s*u]);
  face(p,c,m);
}
const circle=(r,n=16)=>Array.from({length:n},(_,i)=>[r*cos(i*2*pi/n),r*sin(i*2*pi/n)]);
function gear(s,x,y,z,r,n,c){
  const p=(i,f)=>[r*f*cos(2*pi*i/n),r*f*sin(2*pi*i/n)];
  for(let i=0;i<n;i++){
    panel(s,x,y,z,[p(i,.62),p(i,.84),p(i+1,.84),p(i+1,.62)],c,3);
    panel(s,x,y,z,[p(i+.18,.8),p(i+.26,1),p(i+.74,1),p(i+.82,.8)],c,3);
    if(i%2===0)panel(s,x,y,z,[p(i-.38,.14),p(i-.13,.65),p(i+.13,.65),p(i+.38,.14)],c,3);
  }
  panel(s,x,y,z,circle(.21*r,10),c,3);
}

platform(-1,120,9);
// Leave a gap for the stairs at each end of the back rail.
for(const s of sides){
  for(const [a,b,n] of [[19,54.5,9],[57.5,59.9,1]]){
    for(let i=0;i<=n;i++)box(-8.84,1.28,s*(a+(b-a)*i/n),.127,1.05,.127,iron,1);
    for(const y of [1.19,1.73])box(-8.84,y,s*(a+b)/2,.08,.08,b-a,iron,1);
  }
}
node('hall');
box(-12.5,.48,0,7.18,1.66,38.2,stone);
box(-12.5,3.56,0,7,4.5,38,brick);
for(const y of [1.32,5.48,5.84])box(-12.5,y,0,7.42,.18,38.4,y===5.48?trim:stone);
// A hipped mansard, folded at the shoulder. Broad standing seams divide
// the steep skirts into strips of differently weathered sheet copper.
function hip(x,y,w,l,h,W,L,n){
  for(const s of sides){
    for(let i=0;i<n;i++){
      const a=(2*i/n-1)*s,b=(2*(i+1)/n-1)*s;
      const p=[x+s*w,y,l*a],q=[x+s*W,y+h,L*a];
      face([p,q,[x+s*W,y+h,L*b],[x+s*w,y,l*b]],
        [green,green,mint,green,oxide,copper,green][(i+3+s)%7],1);
      if(n>1)beam(p,q,.063,.065,black,1);
    }
    face([[x+s*w,y,s*l],[x+s*W,y+h,s*L],[x-s*W,y+h,s*L],[x-s*w,y,s*l]],green,1);
  }
}
hip(-12.5,5.9,3.84,19.36,2.45,2.64,18.16,26);
hip(-12.5,8.35,2.64,18.16,.55,.86,16.38,1);
box(-12.5,8.9,0,1.78,.13,32.86,copper,1);
box(-12.5,8.35,0,5.4,.115,36.4,black,1);
for(const s of sides){
  const x=-12.5+s*3.5;
  for(const t of sides){
    for(let i=0;i<=4;i++){
      const z=t*(4.2+i*3.6);
      box(x,3.35,z,.32,4.35,.46,stone);
      for(const y of [1.56,4.02,5.3])box(x,y,z,.43,.21,.61,trim);
      // Short runs of lighter headers showing through the soot.
      for(let j=0;j<14;j++){
        const u=z+t*(.26+.14*(j%2)),v=1.8+j*.245;
        panel(s,x+s*.012,v,u,[[-.14,0],[.14,0],[.14,.12],[-.14,.12]],j%3?0x8e402d:0xc06444);
      }
      if(i===4)continue;
      const centre=z+t*1.8;
      for(const [r,d,c,m] of [[1.24,.03,trim,0],[1.07,.05,black,1],[.94,.07,glass,2]]){
        const arch=Array.from({length:9},(_,j)=>[r*cos(j*pi/8),r*sin(j*pi/8)]);
        panel(s,x+s*d,3.88,centre,[[-r,-2.15],[r,-2.15],...arch],c,m);
      }
      box(x+s*.11,3.26,centre,.08,3.2,.08,brass,3);
      box(x+s*.115,3.88,centre,.09,.095,2,brass,3);
      box(x+s*.12,1.73,centre,.36,.16,2.55,trim);
      box(x+s*.12,5.03,centre,.26,.35,.29,trim);
    }
    // Header pipe and a descending branch with a dial and needle.
    const px=x+s*.34;
    rod([px,5.58,t*3.8],[px,5.58,t*18.6],.115,copper,3,8);
    post(px,t*11.4,1.4,5.61,.112,copper,3);
    for(const y of [1.6,3.9,5.48])post(px,t*11.4,y,y+.14,.164,brass,3);
    rod([px,2.55,t*11.4],[px+s*.23,2.55,t*11.4],.36,brass,3,12);
    panel(s,px+s*.24,2.55,t*11.4,circle(.286,12),cream);
    panel(s,px+s*.25,2.55,t*11.4,[[-.06,-.02],[.19,.15],[.02,-.06]].reverse(),black);
  }
  const z=s*19;
  for(const x of [-14.35,-12.5,-10.65]){
    box(x,3.22,z,1.49,3.04,.13,trim);
    box(x,3.22,z,1.24,2.84,.17,glass,2);
    box(x,3.22,z,.09,2.84,.21,iron,1);
    box(x,3.78,z,1.31,.1,.22,iron,1);
  }
}

node('clock');
box(-12.75,4.55,0,8.5,9.8,7.8,brick);
box(-12.75,12.55,0,6.9,6.2,6.9,stone);
for(const [y,w,h,c] of [[8.93,8.8,.33,stone],[9.34,8.9,.28,brass],[9.65,7.6,.38,iron],
  [15.25,7.3,.23,trim],[15.6,7.65,.48,iron],[15.9,7.82,.13,copper]])
  box(-12.75,y,0,w,h,w,c,1);
for(const s of sides){
  const x=-12.75+s*4.25;
  for(const t of sides){
    box(x,4.36,t*3.5,.38,9.42,.56,stone);
    box(x,2.51,t*1.89,.49,3.51,.44,trim);
    box(x+s*.09,2.46,t*.84,.23,3.4,1.67,green);
    box(x+s*.23,3.05,t*.84,.11,1.74,1.36,glass,2);
    box(x+s*.23,1.48,t*.84,.11,1.03,1.33,iron,1);
    box(x+s*.32,1.98,t*.19,.1,.46,.085,brass,3);
    box(-12.75+s*3.39,12.55,t*3.39,.33,5.69,.33,copper,3);
  }
  box(x,4.25,0,.65,.32,4.7,stone);
  panel(s,x+s*.035,6.58,0,circle(2.04,24),black);
  gear(s,x+s*.08,6.58,0,1.94,16,brass);
  panel(s,x+s*.1,6.58,0,circle(.245),copper,3);

  // Brass dial with two meshing wheels visible through a central opening.
  const cx=-12.75+s*3.45;
  rod([cx,12.56,0],[cx+s*.27,12.56,0],2.59,copper,3,28);
  const dial=(d,r,c,m)=>panel(s,cx+s*d,12.56,0,circle(r,32),c,m);
  dial(.28,2.48,gold,3);
  dial(.29,2.33,brass,3);
  dial(.3,1.67,black,1);
  gear(s,cx+s*.32,12.56,-s*.59,.98,12,copper);
  gear(s,cx+s*.33,12.56,s*.86,.64,8,gold);
  for(let j=0;j<12;j++){
    const a=j*pi/6;
    box(cx+s*.32,12.56+2*cos(a),2*sin(a),.05,j%3?.34:.51,.14,black,1,[a,0,0]);
  }
  for(const [u,v] of [[-1.24,.66],[1.51,1.08]]){
    const p=cx+s*.41;
    beam([p,12.56,0],[p,12.56+v,-s*u],.125,.17,cream);
    beam([p+s*.057,12.56,0],[p+s*.057,12.56+v,-s*u],.05,.075,black);
  }
  dial(.51,.21,gold,3);
  // Louvered tower returns and flared vent cowls.
  box(-12.75,12.6,s*3.47,4.25,4.4,.11,black,1);
  for(let i=0;i<9;i++)box(-12.75,10.68+i*.48,s*3.59,4.33,.14,.41,green,1,[s*.4,0,0]);
  post(-12.75,s*2.65,15.9,18.82,.35,copper,3);
  for(const y of [17.2,18.38])post(-12.75,s*2.65,y,y+.14,.42,brass,3);
  post(-12.75,s*2.65,18.82,19.21,.36,black,1);
  post(-12.75,s*2.65,19.21,19.74,.74,copper,3,.15);
}
hip(-12.75,15.96,3.88,3.88,1.28,2,2,1);
hip(-12.75,17.24,2,2,2.45,.31,.31,1);
box(-12.75,19.7,0,.72,.13,.72,brass,3);
post(-12.75,0,19.64,21.67,.085,brass,3);
box(-12.75,21,0,.11,.11,3.27,brass,3);
prism([[21,2.05],[20.61,1.25],[21.39,1.25]],-12.82,-12.68,gold,3,'x');
prism([[20.59,-1.79],[21.41,-1.79],[21.22,-.98],[20.78,-.98]],-12.82,-12.68,copper,3,'x');

node('furniture');
// Setts in staggered courses with a lighter path to the main doors.
box(-22.5,-.31,0,13,.08,40,0x65605b);
for(let j=0;j<20;j++)for(let i=0;i<41;i++){
  const x=-29+j*.65, a=Math.max(-20,-20+i-(j%2)*.5), b=Math.min(20,-19+i-(j%2)*.5);
  if(a>=b || (x>-20 && a>=-3 && b<=3))continue;
  const c=Math.abs(a+.5)<3?[0xb3a38e,0xa39783]:[0x8c8781,0x847c72,0x999085,0x928a81];
  face([[x,-.264,a],[x,-.264,b-.02],[x+.63,-.264,b-.02],[x+.63,-.264,a]],c[(i*7+j*j+i*j)%c.length]);
}
box(-17.5,.245,0,1,1.022,6.4,stone);
for(let i=0;i<6;i++){
  const h=(6-i)*1.026/7;
  box(-18.17-i*.34,-.27+h/2,0,.34,h,6.4,trim);
}
for(const s of sides){
  const z=s*3.1;
  for(const [x,y] of [[-17.15,.756],[-17.97,.756],[-19.9,-.124]])
    box(x,y+.46,z,.092,.92,.092,iron,1);
  box(-17.56,1.676,z,.92,.084,.084,brass,3);
  beam([-17.97,1.676,z],[-19.9,.796,z],.092,.092,brass,3);
}

// Ticket window and the pneumatic line to the hall.
box(-7.88,1.46,-6,1.74,1.4,2.42,green);
box(-7.88,2.78,-6,1.58,1.27,2.25,glass,2);
for(const t of sides)for(const u of sides)box(-7.88+t*.8,2.78,-6+u*1.12,.1,1.32,.1,brass,3);
box(-7.8,3.48,-6,2.21,.18,2.81,copper,3);
box(-7.01,2.14,-6,.72,.12,2.59,brass,3);
box(-6.99,2.49,-6,.12,.63,.69,black);
rod([-8.17,3.91,-6],[-8.17,3.91,-1.98],.099,brass,3,8);
box(-8.33,2.14,-1.98,.41,.13,.24,iron,1);
for(const z of [-6,-1.98]){
  post(-8.17,z,2.12,3.98,.1,brass,3);
  post(-8.17,z,2.04,2.62,.18,copper,3);
  post(-8.17,z,2.39,2.57,.2,black);
}
// Signal bell hung from a projecting arm.
box(-7.79,3.72,2.9,1.56,.11,.135,iron,1);
post(-7.15,2.9,3.16,3.73,.19,brass,3,.42);
post(-7.15,2.9,2.94,3.16,.37,brass,3,.51);
post(-7.15,2.9,2.81,2.96,.081,black);
function lamp(x,z,base){
  post(x,z,base,1.42,.2,iron,1,.6,6);
  post(x,z,1.42,4.11,.099,iron,1,.72,6);
  post(x,z,4.09,4.26,.1,brass,3,2.6,6);
  post(x,z,4.26,4.94,.23,cream,4,1.38,6);
  post(x,z,4.94,5.22,.42,brass,3,.14,6);
}
for(const z of [-51,-30,-14,14,30,51])lamp(-4.55,z,.756);
for(const z of [-4.5,4.5])lamp(-20.5,z,-.264);
for(const z of [-39,-21,8,23,39]){
  const x=-6;
  for(const t of sides){
    box(x,1,z+t*.9,.48,.49,.082,iron,1);
    box(x-.26,1.46,z+t*.9,.08,.71,.082,iron,1);
  }
  box(x,1.25,z,.62,.096,2.36,iron,1);
  for(const y of [1.51,1.72])box(x-.27,y,z,.089,.15,2.36,iron,1);
}
for(const z of [-25,17]){
  const x=-5.72;
  box(x,1.12,z,.92,.115,1.92,green);
  for(const s of sides){
    for(const t of sides)rod([x+s*.39,.934,z+t*.62],[x+s*.49,.934,z+t*.62],.178,iron,1,8);
    box(x+s*.38,1.47,z-.89,.055,.78,.057,brass,3);
  }
  box(x,1.85,z-.89,.81,.065,.066,oak);
  for(const [y,w,l,c] of [[1.43,.79,1.48,oak],[1.935,.68,1.08,oxide]]){
    box(x,y,z,w,.5,l,c);
    for(const s of sides)box(x,y,z+s*l*.34,w+.024,.525,.074,brass,3);
    box(x+w/2,y,z,.04,.128,.17,brass,3);
  }
}
for(const z of [-45,-19,19,45]){
  post(-5.8,z,.756,1.36,.39,oxide,0,1.35);
  post(-5.8,z,1.36,1.51,.54,green,0,.78);
  for(let j=0;j<7;j++)post(-5.8+.32*cos(j*1.8),z+.32*sin(j*1.8),1.45,1.63+j%3*.08,.113,
    [0xffba37,0xd64444,cream][j%3],0,.52,4);
}

// save() checks a stop against a single half-space at every height. Check
// the complete platform side first, keeping its manifest for the final pack.
const dir=new URL('../packs/'+id+'/',import.meta.url);
const file=new URL('manifest.json',dir), model=new URL('model.glb',dir);
await save(id,name,input,{type:'station',serves:['passenger'],platformSide:'right',lengthM:120});
const manifest=JSON.parse(readFileSync(file));

node('glasshouse');
const centre=V.centre??.65, radius=V.radius??7.65, spring=6.68, rise=V.rise??4.81, half=V.half??36, long=2*half;
const arch=i=>[centre-radius*cos(i*pi/12),spring+rise*sin(i*pi/12)];
const at=([x,y],z,dy=0)=>[x,y+dy,z];
function sheet(p,c,m){
  face(p,c,m);
  face(p.reverse(),c,m);
}
// Faceted vault with cool opaque glazing, narrow reflected streaks and purlins.
for(let i=0;i<12;i++){
  const a=arch(i),b=arch(i+1);
  sheet([at(a,-half),at(b,-half),at(b,half),at(a,half)],[0x89afb8,0x769da9,0xa0c0c5][i%3],2);
  box(a[0],a[1],0,.112,.14,long,iron,1);
  for(let j=4-half;j<=half-4;j+=8){
    face([at(a,j-1,.013),at(a,j-.6,.013),at(b,j+1.5,.013),at(b,j+.74,.013)],0xb3cdd0,2);
  }
}
box(centre+radius,spring,0,.112,.14,long,iron,1);
box(centre,spring+rise+.08,0,.51,.2,long+.4,copper,3);
for(const s of sides){
  const x=centre+s*radius, ground=s<0?.756:-.35;
  box(x,6.44,0,.34,.46,long+.45,iron,1);
  box(x,6.57,0,.39,.075,long+.5,brass,3);
  for(let z=-half;z<=half;z+=8){
    box(x,(6.44+ground)/2,z,.3,6.44-ground,.33,iron,1);
    box(x,ground+.41,z,.57,.82,.6,stone);
    box(x,5.98,z,.49,.21,.52,brass,3);
    for(const t of sides)if(Math.abs(z+t)<=half)
      beam([x,5.04,z],[x,6.36,z+t*1.54],.14,.14,iron,1);
  }
}
// Continuous ribs with shared mitres. The two broad faces carry brass studs.
// (A part holds 6,000 triangles at most: the longer shed's ribs and screens are a part of their own.)
if(V.island){node('ribs');for(const t of sides)box(centre+radius,-.2,t*half,.7,.3,.7,stone);}   // (every part stands on the ground: the far wall's end footings)
for(let z=-half;z<=half;z+=8){
  for(let i=0;i<12;i++){
    const a=arch(i),b=arch(i+1);
    for(const t of sides){
      const d=z+t*.14;
      const web=[at(a,d,-.39),at(b,d,-.39),at(b,d,.12),at(a,d,.12)];
      face(t>0?web:web.reverse(),iron,1);
      const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2-.18;
      face([[x-.087*t,y,d+t*.007],[x,y-.087,d+t*.007],[x+.087*t,y,d+t*.007],[x,y+.087,d+t*.007]],gold,3);
    }
    for(const h of [-.39,.12]){
      const flange=[at(a,z-.14,h),at(a,z+.14,h),at(b,z+.14,h),at(b,z-.14,h)];
      face(h>0?flange:flange.reverse(),black,1);
    }
  }
}
for(const s of sides){
  const z=s*half;
  box(centre,6.44,z,2*radius+.35,.48,.4,iron,1);
  box(centre,6.36,z,2*radius+.4,.09,.45,brass,3);
  const fan=[...Array.from({length:13},(_,i)=>at(arch(i),z))];
  sheet(fan,0x527783,2);
  // Portholes on both faces of the end screen, framed in rolled brass.
  const ports=Math.round(3*radius/7.65);
  for(let i=-ports;i<=ports;i++){
    const x=centre+i*1.91,y=7.61,r=Math.abs(i)===ports?.66:.82;
    for(const t of sides){
      for(const [d,f,c,m] of [[.03,1,brass,3],[.05,.81,0x203f52,2]]){
        face(circle(r*f,12).map(([u,v])=>[x+t*u,y+v,z+t*d]),c,m);
      }
    }
    const h=rise*Math.sqrt(1-((x-centre)/radius)**2)+spring-.18;
    box(x,(h+y+r)/2,z,.097,h-y-r,.15,iron,1);
  }
  for(const x of [centre-radius,centre,centre+radius]){
    const h=spring+(x===centre?rise:0);
    post(x,z,h,h+.48,.18,brass,3,1,6);
    post(x,z,h+.48,h+1.41,.31,gold,3,.04,6);
  }
}

// An island platform between two roads further out, and an iron footbridge to it from the main
// platform: its deck clears the trains (6.05 m), a flight of stairs down along each platform.
if(V.island){
  node('island');
  const {x:ix,w}=V.island, top=.756, L=long+8;
  box(ix,.135,0,w-.13,.97,L-.08,0x635e56);
  box(ix,.683,0,w-.055,.146,L,0xaa9e87);
  for(const t of sides){
    box(ix+t*(w/2-.255),.686,0,.51,.156,L,0xd3c5a8);
    box(ix+t*(w/2-.38),.762,0,.089,.005,L,0xf7eacd);
    for(const e of sides)for(let i=0;i<5;i++){const h=(5-i)*1.106/6;box(ix+t*w/5,-.35+h/2,e*(L/2+.16+i*.32),w/3,h,.323,0xa39680);}
  }
  for(const z of [-half+6,-half/2,0,half/2-6])lamp(ix,z,top);
  for(const z of [-half/2+9,half/2-15]){
    for(const t of sides){box(ix,1,z+t*.9,.48,.49,.082,iron,1);}
    box(ix,1.25,z,.62,.096,2.36,iron,1);
    for(const y of [1.51,1.72])box(ix,y,z,.089,.15,2.36,iron,1);
  }
  const z0=half-16, deck=6.2, a=-3, run=9, wide=1.5;
  box((a+ix)/2,deck,z0,ix-a+wide,.3,wide+.3,iron,1);
  for(const t of sides){
    box((a+ix)/2,deck+1.15,z0+t*(wide/2+.1),ix-a+wide,.09,.09,brass,3);
    for(let x=a-wide/2;x<=ix+wide/2+.01;x+=(ix-a+wide)/12)box(x,deck+.65,z0+t*(wide/2+.1),.07,1,.07,iron,1);
    beam([a,deck+.3,z0+t*(wide/2+.1)],[ix,deck+2.1,z0+t*(wide/2+.1)],.08,.08,iron,1);
    beam([ix,deck+.3,z0+t*(wide/2+.1)],[a,deck+2.1,z0+t*(wide/2+.1)],.08,.08,iron,1);
  }
  box((a+ix)/2,deck+2.1,z0,ix-a+wide,.1,wide+.5,copper,3);
  for(const x of [a,ix]){
    const z1=z0+wide/2+.15+run;
    for(const t of sides){
      beam([x+t*wide/2,deck-.05,z0+wide/2],[x+t*wide/2,top+.1,z1],.12,.3,iron,1);
      beam([x+t*wide/2,deck+1.15,z0+wide/2],[x+t*wide/2,top+1.2,z1],.09,.09,brass,3);
      for(const [px,pz] of [[x+t*wide/2,z0-wide/2],[x+t*wide/2,z0+wide/2]])post(px,pz,top,deck,.11,iron,1,1,6);
      post(x+t*wide/2,z1,top,top+1.2,.07,iron,1,1,6);
    }
    for(let i=0;i<18;i++){const u=(i+.5)/18;box(x,deck+.15-(deck+.15-top)*u-.08,z0+wide/2+.15+run*u,wide-.1,.07,run/18+.02,0x6a5a45);}
  }
}

// Use the writer's multi-part mode for the complete geometry, which straddles
// the tracks. Only the GLB is needed from this pass. Restore the stop metadata
// with the full bounds and validate both corridors independently below.
const props=['fixed','hall','clock','furniture','glasshouse',...(V.island?['ribs','island']:[])].map(node=>({node}));
const {scene}=await save(id,name,input,{layout:{},props,scatter:[],along:[],edges:[],place:[]});
function extent(scene){
  const b=new Box3().setFromObject(scene,true);
  const round=v=>v.toArray().map(n=>Math.round(n*1e5)/1e5);
  return {min:round(b.min),max:round(b.max)};
}
manifest.stop.extentM=extent(scene);
writeFileSync(file,JSON.stringify(manifest,null,2)+'\n');

// Clip the projected triangles to each half-plane. A beam spanning a track
// can violate its clearance even if all three vertices are outside it.
function clip(points,dist){
  const out=[];
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],u=dist(a),v=dist(b);
    if(u>=0)out.push(a);
    if((u<0)!==(v<0))out.push(a.clone().lerp(b,u/(u-v)));
  }
  return out;
}
async function verify(){
  const {stop}=JSON.parse(readFileSync(file)),raw=readFileSync(model);
  const {scene,parser}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  const bounds=extent(scene),materials=parser.json.materials.length;
  assert.deepEqual(bounds,stop.extentM);
  assert(bounds.min[0]>=-30 && bounds.max[0]<=(V.maxX||12) && bounds.min[1]===-.35);
  assert(bounds.min[2]>=-64 && bounds.max[2]<=64 && (V.island||bounds.min[2]===-60 && bounds.max[2]===60) && stop.lengthM===120);
  const corridors=V.island?[[-1.75,6.34],[V.island.x+V.island.w/2+.03,V.island.x+V.island.w/2+3.53]]:[[-1.75,6.34]];
  const tracks=(V.island?[0,4.59,V.island.x+V.island.w/2+1.78]:[0,4.59]).map(x=>({x,side:Infinity,overhead:Infinity}));
  let triangles=0;
  scene.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry,p=g.attributes.position;
    triangles+=g.index.count/3;
    for(let i=0;i<g.index.count;i+=3){
      const tri=[0,1,2].map(j=>new Vector3().fromBufferAttribute(p,g.index.getX(i+j)).applyMatrix4(o.matrixWorld));
      const low=clip(tri,v=>5-v.y);
      for(const [lo,hi] of corridors)assert(clip(clip(tri,v=>v.x-lo),v=>hi-v.x).every(v=>v.y>=6));
      for(const track of tracks){
        const x=track.x;
        if(low.length){
          const xs=low.map(v=>v.x-x);
          track.side=Math.min(track.side,Math.max(0,Math.min(...xs),-Math.max(...xs)));
        }
        const above=clip(clip(tri,v=>v.x-x+1.75),v=>x+1.75-v.x);
        for(const v of above)track.overhead=Math.min(track.overhead,v.y);
      }
    }
  });
  console.log({bounds,triangles,materials,bytes:raw.length,tracks});
  assert(triangles<(V.triangles||20000) && materials<=8 && raw.length<10000000);
  for(const t of tracks)assert(t.side>=1.75 && t.overhead>=6 && Number.isFinite(t.overhead));
}
await verify();
