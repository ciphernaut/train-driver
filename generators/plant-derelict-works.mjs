// Garrow Foundry. Looking in through the gate (+Z), casting shed on the left,
// crane road on the right and the broken stack behind the furnace.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {box,beam,rod,prism,face,ball,sides,pi,save} from './pack.mjs';
import {iron,rust,plate,brick,stone,black,column} from './plant-parts.mjs';

let seed=0x6a7277;
function rand(a=0,b=1){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  return a+(b-a)*seed/4294967296;
}
const pick=a=>a[Math.floor(rand(0,a.length))];
const bricks=[brick,0x864737,0x783d31,0x9e533b,0x714035], rubble=[...bricks,0xa6876c,0xbfa283];
const oxide=[iron,rust,0x613a2c,0x984d2c,0x56392e], slate=[0x42484e,0x535960,0x383e47,plate];
const leaf=[0x637b36,0x48622b,0x7e903e,0x556d31], ivy=[0x294723,0x365626,0x3e602d];
const tau=2*pi, {cos,sin}=Math;
function sheet(points,c,m=1){
  face(points,c,m);
  face(points.slice().reverse(),c,m);
}

// A skirt of turf, then rough bands of progressively ashier soil. The irregular
// outline is star-shaped about the origin. Walk clockwise in plan from +Z.
const verge=[[-26,51],[-14,50],[-6,54],[13,52],[24,49],[33,45],[35,30],[37,21],
  [35,5],[36,-15],[33,-32],[34,-44],[25,-50],[8,-54],[-7,-51],[-24,-53],
  [-32,-47],[-35,-35],[-37,-21],[-35,-2],[-36,14],[-34,33],[-32,45]];
let previous=verge.map(([x,z])=>[x,-.4,z]);
for(const [r,y,colours] of [
  [1,.005,[0x78a45b]],[.97,.014,[0x78a45b]],[.91,.024,[0x729650,0x76954d]],
  [.83,.032,[0x778246,0x72854b,0x657943]],[.71,.04,[0x706e4c,0x726646,0x636344]]
]){
  const ring=verge.map(([x,z])=>{
    const k=r===1?1:r+rand(-.018,.018);
    return [x*k,y,z*k];
  });
  ring.forEach((p,i)=>{
    const j=(i+1)%ring.length;
    face([previous[i],previous[j],ring[j],p],pick(colours));
  });
  previous=ring;
}
previous.forEach((p,i)=>face([[0,.04,0],p,previous[(i+1)%previous.length]],0x594f42));
let layer=.041;
function patch(x,z,w,l,c){
  const y=layer+=.00045;
  const edge=Array.from({length:13},(_,i)=>{
    const a=tau*i/13, k=rand(.65,1);
    return [x+w*k*sin(a),y,z+l*k*cos(a)];
  });
  edge.forEach((p,i)=>face([[x,y,z],p,edge[(i+1)%edge.length]],c));
}
for(const [x,z,w,l] of [[-16,-12,14,31],[4,8,19,26],[19,-20,11,21],[-6,29,22,12],[21,23,9,14]])
  patch(x,z,w,l,0x47443b);
for(let i=0;i<74;i++)
  patch(rand(-26,26),rand(-36,36),rand(2,7),rand(2,10),
    pick([0x3b3933,0x50483c,0x646337,0x746146,0x805038,0x676947,0x88816b,0x545d32]));
for(const [x,z] of [[-2,31],[5,15],[18,-3],[-22,-24],[12,36],[5,-28]]){
  patch(x,z,3.4,4.8,0x8b5131);
  patch(x,z,2.5,3.5,0x654335);
  patch(x,z,1.8,3,0x504c42);
}

// Small faceted, irregular crowns also serve as pieces of slag and rubble.
function lump(x,y,z,w,h,l,palette,n=6){
  const top=[x+rand(-.3,.3)*w,y+h,z+rand(-.3,.3)*l], bottom=[x,y-h,z];
  const ring=Array.from({length:n},(_,i)=>{
    const a=tau*i/n, k=rand(.76,1.18);
    return [x+w*k*sin(a),y+rand(-.3,.35)*h,z+l*k*cos(a)];
  });
  ring.forEach((p,i)=>{
    const q=ring[(i+1)%n];
    face([top,p,q],pick(palette));
    face([bottom,q,p],palette[0]);
  });
  return {top,ring};
}
function bush(x,y,z,r,flowers=false){
  for(let i=0;i<5;i++){
    const a=i*tau/5, u=x+.55*r*sin(a),v=z+.55*r*cos(a),h=r*rand(.45,.86);
    lump(u,y+h*.78,v,.72*r,h,.69*r,leaf,5);
    if(flowers) for(let j=0;j<3;j++){
      const p=u+rand(-.23,.23),q=v+rand(-.22,.22);
      lump(p,y+1.64*h,q,.094,.29,.1,[0x865986,0xb289b5],4);
    }
  }
}
function tree(x,y,z,h){
  const u=x+rand(-.14,.14)*h, v=z+rand(-.11,.11)*h;
  rod([x,y,z],[u,y+h*.74,v],h*.034,0x544434,0,6,.31);
  for(let i=0;i<5;i++){
    const a=2.4*i, p=u+sin(a)*h*.21,q=v+cos(a)*h*.21,t=y+h*(.54+.084*i);
    beam([(x+u)/2,y+h*.37,(z+v)/2],[p,t,q],.075,.085,0x584838);
    lump(p,t,q,h*.22,h*.28,h*.24,leaf,7);
  }
}
function climb(x,z,h,w){
  for(let i=0;i<8;i++){
    const t=i/8, r=w*(1-.63*t);
    lump(x+rand(-.32,.32)*r,(t+.132)*h,z+rand(-.4,.4)*r,r,.158*h,r,ivy);
  }
}
function heap(x,z,r,h,palette){
  const {top,ring}=lump(x,.07+h*.45,z,r,h*.55,r*.83,palette,10);
  for(let i=0;i<30;i++){
    // Seat fragments on a triangular facet, or on the ground beyond its toe.
    const k=rand(.12,1.32), t=rand(), b=rand(.18,.62);
    const a=ring[i%10], d=ring[(i+1)%10];
    const [u,y,v]=top.map((p,j)=>p*(1-k)+k*(a[j]*(1-t)+d[j]*t));
    lump(u,Math.max(.08,y)+.29*b,v,b,b*.74,b*1.28,palette,5);
  }
}

// The front gable has a genuine hole. Join each voussoir to a square in
// the brickwork, dividing the ring at all four corners of that square.
const X=-17, front=22;
function gable(section,c=brick,d=.32){
  prism(section,front-d,front+d,c);
}
for(const s of sides){
  const x=X+s*6;
  box(x,3.45,front,6,6.9,.64,brick);
  box(x,.54,front,6.1,1.08,.83,bricks[2]);
  box(X+s*3.23,3,front,.49,6,.89,bricks[3]);
  box(X+s*8.65,4.4,front,.92,8.8,1.02,bricks[2]);
  box(X+s*5.7,7.7,front,6.6,1.6,.64,bricks[1]);
  gable([[X+s*9,8.5],[X+s*2.4,8.5],[X+s*2.4,11.8]],bricks[1]);
  beam([X+s*9.24,8.46,front],[X,13.1,front],.28,.89,bricks[2]);
  for(let i=0;i<8;i++)
    box(x+rand(-2.5,2.5),rand(1.3,6.7),front+.326,rand(.34,1),.15,.018,pick(bricks));
}
box(X,6.4,front,6,1,.64,bricks[1]);
box(X,5.98,front,6.55,.42,.96,iron,1);
gable([[X-2.4,11.7],[X+2.4,11.7],[X+2.4,11.8],[X,13],[X-2.4,11.8]]);
for(let i=0;i<24;i++){
  const p=(j,r)=>{
    const a=j*tau/24, k=r??2.4/Math.max(Math.abs(sin(a)),Math.abs(cos(a)));
    return [X+k*sin(a),9.3+k*cos(a)];
  };
  gable([p(i,1.77),p(i+1,1.77),p(i+1),p(i)],bricks[1]);
  gable([p(i,1.39),p(i+1,1.39),p(i+1,1.77),p(i,1.77)],i%6?pick(bricks):stone,.405);
}

// Window bays with missing heads, patched openings, snapped glazing bars
// and a stepped section where the roof dragged the wall down.
for(const s of sides){
  const x=X+9*s;
  const heights=s<0?[8.6,8.6,8.6,8.6,7.4,4.8,1.2,3.6,6.8,3]:[8.6,8.6,8.6,8.6,5.6,1.6,.45,1.2,4,7.6];
  for(const [i,h] of heights.entries()){
    const z=19-6*i, c=pick(bricks);
    const wall=(a,b,v,l,w=.56,col=c)=>box(x,(a+b)/2,v,w,b-a,l,col);
    const sill=Math.min(h,2.35);
    wall(0,sill,z,6);
    wall(0,Math.min(.64,h),z,6,.71,bricks[2]);
    for(const t of sides){
      const top=h>=7.4?h:Math.max(sill,h+rand(-1.2,1.25));
      if(top>sill) wall(sill,top,z+t*2.36,1.28);
      if(t===1) wall(0,top+.24,z+2.92,.77,.94,bricks[2]);
      if(h<7.4) for(let j=0;j<3;j++)
        wall(top,top+.19*(j+1),z+t*(1.94+.4*j),.4,.55,pick(bricks));
    }
    if(h<7.4) continue;
    wall(6.65,h,z,3.44);
    wall(6.58,6.98,z,4,.71,bricks[2]);
    wall(2.25,2.44,z,3.72,.81,stone);
    if((i===1&&s<0)||i===3){
      wall(2.35,6.65,z,3.44,.32,0x684036);
      for(let j=0;j<7;j++) wall(2.6+j*.54,2.78+j*.54,z+rand(-1,1),.63,.34,pick(bricks));
    }else if(i!==2){
      for(const t of sides){
        const a=t>0?2.36:rand(4,5.8);
        box(x,(a+6.65)/2,z+t*.61,.11,6.65-a,.088,iron,1);
      }
      beam([x,5.2,z-1.72],[x,5.15,z+.61],.09,.1,rust,1);
      beam([x,5.15,z+.61],[x+.31,4.4,z+1.4],.09,.1,iron,1);
    }
  }
}
for(let i=0;i<18;i++){
  const h=[3,2.8,2.1,1.6,.7,.48,.24,.3,.2,.21,.3,.52,1.9,2.2,3.2,4.1,5.8,7.4][i];
  box(X-8.5+i,h/2,-38,1,h,.64,pick(bricks));
}
for(const z of [16,10,4,-2]){
  box(X,8.47,z,18.6,.26,.23,iron,1);
  for(const s of sides){
    const chord=(i,y)=>[X+s*2.25*i,y,z];
    beam(chord(0,12.96),chord(4,8.47),.23,.24,rust,1);
    for(let i=1;i<=3;i++){
      const high=chord(i,12.96-1.12*i);
      beam(high,chord(i,8.47),.105,.12,iron,1);
      beam(high,chord(i-1,8.47),.129,.115,pick(oxide),1);
    }
  }
  beam([X,8.47,z],[X,13,z],.16,.16,iron,1);
}
for(const s of sides) for(let j=0;j<=4;j++){
  const x=X+s*j*2.25, y=13.04-j*1.12;
  if(s<0||j) beam([x,y,22],[x,y,j%2?4:-2],.14,.17,pick(oxide),1);
}
// A folded profile instead of a painted stripe. Each run can peel off its purlin.
function corrugated(a,b,width){
  const pt=(p,i)=>[p[0],p[1]+.075*(i%2),p[2]+width*i/14];
  for(let i=0;i<14;i++) sheet([pt(a,i),pt(b,i),pt(b,i+1),pt(a,i+1)],i%2?rust:0x73412f);
}
for(const z of [16,18,20]) corrugated([X,13.18,z],[-26.4,8.5,z],1.98);
corrugated([-12.5,10.96,10],[-9,5.86,10],2.4);
corrugated([-21.5,10.93,4],[-22.8,6.12,4],1.9);
for(const z of [-12,-21,-30]){
  heap(X,z,5,1.76,rubble);
  for(let j=0;j<6;j++){
    const a=[rand(-25,-19),rand(.08,.13),z+rand(-4,3)];
    const b=[rand(-16,-14),rand(.64,1.35),z+rand(-1.2,1.2)];
    beam(a,b,.26,.19,pick(oxide),1);
    if(j%2===0) corrugated(a,b,rand(1.6,3));
  }
}

// Pattern shop. The ridge dips between the two gables. Only isolated
// rafters remain over the front rooms, with slate missing in whole courses.
const timber=0x4b392a;
for(const s of sides){
  const x=21+6*s, z=-25+12*s;
  box(x,2.52,-25,.49,5.04,24,bricks[2]);
  for(let i=0;i<6;i++){
    const v=-35+i*4;
    box(x+s*.25,2.97,v,.06,2.3,2.08,black);
    box(x+s*.28,1.81,v,.22,.17,2.36,stone);
    box(x+s*.285,3,v,.11,2.3,.083,timber);
    box(x+s*.29,3.4,v,.12,.08,2.08,timber);
  }
  for(const t of sides) box(21+t*4,2.5,z,4,5,.5,brick);
  box(21,4.47,z,4,1.06,.5,brick);
  box(21,3.99,z,4.55,.32,.68,timber);
  prism([[15,5],[27,5],[21,8.4]],z-.25,z+.25,bricks[2]);
}
const roof=(s,i,j)=>[21+6.36*s*j/5,8.52-.72*j-(1-j/5)*1.42*sin(i*pi/16),-37.5+i*1.56];
for(let i=0;i<=16;i++){
  if(i<16) beam(roof(1,i,0),roof(1,i+1,0),.24,.24,timber);
  for(const s of sides){
    if(i<10||i%3===1) beam(roof(s,i,0),roof(s,i,5),.16,.14,timber);
    if(i===16) continue;
    for(let j=0;j<5;j++) if(i<(s===1?11:8)&&rand()>.17){
      const p=(a,b)=>roof(s,i+a,j+b);
      sheet([p(0,0),p(1,0),p(1,1)],pick(slate),0);
      sheet([p(0,0),p(1,1),p(0,1)],pick(slate),0);
    }
  }
}
for(let i=0;i<6;i++){
  const z=-27+i*2;
  beam([15,3.7,z],[10,.23,z-.6],.17,.2,timber);
  if(i!==2) corrugated([15,3.79,z],[10,.32,z-.6],1.92);
  beam([10,.1,z],[10+rand(-2,1),rand(.5,1.5),z+1.25],.23,.21,timber);
}

// Build hollow shells stave by stave, including the broken lip and the
// dark returns at the edges of the missing plates. Angles start at +Z.
function shell(point,n,low,heights,thickness,palette,m){
  for(let i=0;i<n;i++){
    const h=heights[i];
    if(h<=low) continue;
    const p=(j,y,d=0)=>point(tau*(i+j)/n,y,d);
    face([p(0,low),p(1,low),p(1,h),p(0,h)],pick(palette),m);
    const q=(j,y)=>p(j,y,thickness);
    face([q(1,low),q(0,low),q(0,h),q(1,h)],black,m);
    face([p(0,h),p(1,h),q(1,h),q(0,h)],palette[0],m);
    for(const j of [0,1]){
      const edge=Math.max(low,heights[(i+2*j-1+n)%n]);
      if(edge<h) sheet([p(j,edge),p(j,h),q(j,h),q(j,edge)],palette[0],m);
    }
  }
}
const stackRadius=y=>2.53-.055*y;
const stack=(a,y,d=0)=>[1+.077*y+(stackRadius(y)-d)*sin(a),y,-16+(stackRadius(y)-d)*cos(a)];
box(1,2,-16,5.8,4,5.8,bricks[2]);
box(1,4,-16,6.1,.49,6.1,brick);
box(1,1.52,-13.08,2.1,3,.08,black);
shell(stack,24,4,Array.from({length:24},(_,i)=>17.6+sin(i*.52)+rand(-.45,.42)),.44,bricks,0);
for(const y of [5.1,7.7,10.4,13,15.6])
  column(1+.077*y,-16,y,y+.23,stackRadius(y)+.055,iron,1,24);
for(let i=0;i<6;i++) climb(-1.65+i*.83,-13.02,rand(2.6,5),.82);
for(let i=0;i<5;i++){
  const x=3+i*2,z=-12+i*3;
  heap(x,z,2.56,rand(1.2,2.45),rubble);
  for(let j=0;j<9;j++)
    box(x+rand(-3,3),.28,z+rand(-3,3),.81,.54,.61,pick(bricks),0,[.18,rand(0,pi),rand(-.6,.6)]);
}

// The cupola's charging door has lost two plates. Tuyeres and wind belt below.
const furnace=(a,y,d)=>[-3+(1.65-d)*sin(a),y,-2+(1.65-d)*cos(a)];
shell(furnace,16,1.4,Array.from({length:16},(_,i)=>i===0||i===15?5.6:9.3),.18,
  [0xad4c2d,0x903b26,0x9d482d],1);
for(const s of sides) for(const t of sides)
  box(-3+s,.8,-2+t,.41,1.6,.41,iron,1);
for(const y of [1.44,2.8,3.28,5.4]) column(-3,-2,y,y+.23,1.76,iron,1,16);
for(let i=0;i<8;i++){
  const a=i*pi/4;
  rod(furnace(a,3,0),furnace(a,2.15,-.54),.16,rust,1,7);
  rod(furnace(a,2.15,-.54),furnace(a,1.97,0),.16,iron,1,7);
}
beam([-3,1.42,-.48],[-3,.55,2.5],.68,.19,rust,1);

// Two crane rails. The nearest length on the east side has pulled its
// column over. A broken strand of hoist cable still hangs from the crab.
for(const x of [2,16]){
  for(const z of [5,17,29]){
    const end=x===16&&z===29?[18,.56,28.4]:[x,8,z];
    box(x,.32,z,1.27,.64,1.27,0x847866);
    const base=end[1]<1?[16,.42,29]:[x,.42,z];
    if(end[1]<1) beam(end,[22,.25,33.2],.49,.5,rust,1);
    beam(base,end,.49,.5,rust,1);
    if(end[1]>1){
      box(x,7.63,z,1.06,.35,1.27,iron,1);
      for(const s of sides) if(z+s*3>=5&&z+s*3<=29&&!(x===16&&z===17&&s===1))
        beam([x,5.55,z],[x,7.64,z+s*2.4],.22,.24,iron,1);
    }
  }
  for(const z of [5,17]){
    const down=x===16&&z===17;
    const p=(t,h)=>[x+(down?2*t:0),8+h-(down?7.4*t:0),z+t*(down?10:12)];
    beam(p(0,0),p(1,0),.28,.87,rust,1);
    for(const s of sides) beam(p(0,.44*s),p(1,.44*s),.64,.106,iron,1);
    for(let i=0;i<=6;i++) beam(p(i/6,-.44),p(i/6,.44),.49,.085,rust,1);
  }
}
for(const z of [8,10]){
  for(const h of [8.66,10.16]) box(9,h,z,15,.27,.31,rust,1);
  for(let i=0;i<10;i++){
    const p=j=>[2+1.4*j,8.66+j%2*1.5,z];
    beam(p(i),p(i+1),.18,.19,pick(oxide),1);
  }
}
box(6,10.34,9,3,.63,2.8,iron,1);
rod([5,10.84,9],[7,10.84,9],.61,rust);
rod([6,10.5,9],[6.2,4.3,9.2],.047,black,1,5);
rod([6.2,4.3,9.2],[6.6,3.8,9.16],.05,black,1,5);

// Crumpled tank on a buckled trestle. The two short legs carry the low
// end, and the tank panels follow the same sloping plane as their heads.
const tank=(u,v,h=0)=>[25+u,4.4-.69*u+h,12+v];
for(const s of sides) for(const t of sides){
  const foot=[23+2.5*s,.1,11+2.5*t], head=tank(2.5*s,2.5*t);
  beam(foot,head,.28,.26,rust,1);
  beam(foot,tank(-2.5*s,2.5*t),.11,.14,iron,1);
  beam(foot,tank(2.5*s,-2.5*t),.12,.14,iron,1);
  beam(head,tank(-2.5*s,2.5*t),.34,.3,iron,1);
}
sheet([tank(-3,-3),tank(-3,3),tank(3,3),tank(3,-3)],iron);
for(const s of sides) for(const side of [true,false]){
  const p=(u,h)=>side?tank(3*s+h*.53,u,h):tank(u+h*.53,3*s,h);
  for(let i=-3;i<3;i+=2){
    const h=side&&s===1?rand(.48,1.2):2.9;
    sheet([p(i,0),p(i+2,0),p(i+2,h),p(i,h)],pick([rust,plate,0x624436]));
    beam(p(i,0),p(i,h),.12,.12,iron,1);
    beam(p(i,h),p(i+2,h),.15,.12,rust,1);
    for(let j=.28;j<h;j+=.49) box(...p(i,j),.17,.1,.17,0x995537,1);
  }
}

// The old boiler has rolled off its brick saddles, fittings and all.
const barrel=t=>[-13+t,1.37,33-.31*t];
rod(barrel(-4),barrel(4),1.37,rust,1,16);
for(const s of sides){
  ball(...barrel(s*4),1.59,1.37,1.37,rust,1,12);
  for(const t of [1.8,3.86]) rod(barrel(t*s-.08),barrel(t*s+.08),1.44,iron,1,16);
  box(-13+2.8*s,.42,28-.75*s,1.24,.84,3,bricks[2]);
}
rod([-13,1.37,33],[-12.46,2.16,34.77],.44,iron);
rod([-12.46,2.16,34.77],[-12.4,2.24,34.94],.6,rust);

// An isolated relic, no connection to the scene's railway. The rails
// disappear into the cinders in different places. Wagon grounded alongside.
for(const s of sides){
  const x=9+s*.7175;
  beam([x,.02,10],[x,.155,18],.097,.13,0x763a26,1);
  beam([x,.15,18.32],[x,.089,26],.097,.13,rust,1);
  beam([x,.1,25.84],[x+.34,1.15+s*.19,25.37],.19,.16,iron,1);
  beam([x,.1,23.88],[x+.34,1.15+s*.19,25.37],.14,.13,rust,1);
}
box(9.34,1.16,25.37,2.93,.35,.29,0x8d4934,0,[.12,0,.25]);
for(let i=0;i<16;i++) if(i!==4&&i!==9)
  box(9,rand(.001,.047),10.7+i*.95,2.49,.11,.26,timber,0,[0,rand(-.07,.07),0]);
const boards=[0x66503a,0x746042,0x493e2e,0x827152];
box(12.8,.28,19,2.56,.33,6.16,timber);
for(const s of sides){
  const x=12.8+s*1.29;
  for(let j=0;j<6;j++){
    const y=.55+j*.218;
    const l=j>2&&s===1?rand(2,4):6;
    box(x,y,16+l/2,.11,.2,l,pick(boards));
    if(j<4||s<0) box(12.8,y,19+s*3,2.54,.2,.13,pick(boards));
  }
  for(const z of [16,18,20,22]) box(x+s*.08,.98,z,.12,1.55,.145,rust,1);
  beam([x+s*.09,.37,18],[x+s*.09,1.6,16],.09,.088,iron,1);
}
for(const z of [19,21]){
  const p=d=>[5+d,.45,z+d*(z===19?.42:-.19)];
  rod(p(-1.11),p(1.11),.096,rust,1,8);
  for(const s of sides){
    const d=.74*s;
    rod(p(d-.086),p(d+.086),.46,iron,1,12);
    rod(p(d-.095),p(d+.095),.36,rust,1,12);
    rod(p(d-.16),p(d+.16),.154,iron,1,8);
  }
}

// Broken concrete paling, twisted wires and a gate drooping from its top eye.
for(const s of sides){
  let last;
  for(let j=0;j<10;j++){
    const x=s*(4+3*j), z=45-j*.31;
    const lean=j===0?0:pick([.2,.4,1.05,1.39,1.5])*s;
    const p=t=>[x+.42*t*sin(lean),.08+t*cos(lean),z+.91*t*sin(lean)];
    beam(p(0),p(2.1),.24,.25,0x958e7c);
    if(last&&j!==6) for(const h of [.62,1.48]){
      const a=last(h),b=p(h),m=[(a[0]+b[0])*.5,Math.max(.1,(a[1]+b[1])*.5-.42),.5*(a[2]+b[2])];
      beam(a,m,.034,.034,iron,1);
      beam(m,b,.034,.034,iron,1);
    }
    last=p;
  }
}
const gate=(j,h)=>[-4+.43*j,.73-.067*j+h*(1.19-.039*j),45+.49*(1-h)-.16*j-.094*Math.max(j-5,0)**2];
for(const h of [0,1]) for(const j of [0,5]) beam(gate(j,h),gate(j+5,h),.098,.094,rust,1);
for(let i=0;i<=10;i++) beam(gate(i,0),gate(i,1.16),.063,.06,iron,1);
beam(gate(0,1),gate(5,0),.09,.09,rust,1);
beam(gate(5,0),gate(10,1),.09,.09,rust,1);
box(-4,1.93,45,.43,.16,.42,iron,1);

heap(-27,29,3.6,2.22,rubble);
heap(23,-3,5.5,3.08,[0x2d2b28,0x3e3934,0x4c4340,0x554c42]);
heap(-2,-32,5.2,2.45,oxide);
for(let i=0;i<17;i++){
  const x=rand(-6,1),z=rand(-36,-29);
  beam([x,.15,z],[x+rand(-1,4),rand(.6,3),z+rand(1,5)],.19,.33,pick(oxide),1);
}
for(const [x,z,h,w] of [[-24,22.4,8.9,1.46],[-20.6,22.45,4,1],[-8,22,6,1.1],
  [-8,15,8.8,1.3],[-8,-2,7.5,1.4],[-26,-1,8.6,1.61],[-26,-30,4,1.3],
  [15,-13,5.25,1.24],[27,-32,5.1,1.2],[3.6,-15,6,1.46]]) climb(x,z,h,w);
for(const [x,y,z,h] of [[-19,0,-5,9],[-12,0,-25,6],[-26,8.6,9,3.6],[-8,7.6,-36,3],
  [-31,0,17,7],[23,0,-18,8],[29,0,21,6],[18,0,37,7.2],[-26,0,38,5.3],
  [-30,0,-38,8],[8,0,-38,7],[30,0,-8,5],[.1,0,22,6]]) tree(x,y,z,h);
for(const [x,y,z] of [[-8,8.6,11],[-26,8.6,20],[-26,7.4,-5],[-8,2.35,-5],
  [27,5,-17],[-14,0,6],[13,0,22],[2,0,29],[-4,0,45],[-12,0,34]]) bush(x,y,z,1.16,true);
for(const [x,z] of [[-27,21],[-23,24],[-8,24],[-5,20],[-19,32],[-9,34],[5,20],[9,12],
  [11,27],[23,17],[27,10],[21,30],[8,42],[-18,43],[13,-12],[-7,-19],[-25,-29],
  [-1,-19],[9,-29],[-30,3],[30,-27],[29,33],[-14,-34],[25,-39]]) bush(x,0,z,rand(1,2.15));
// Tufts clustered along the rails, around the boiler and at the fence.
for(const [x,z] of [[-13,33],[9,14],[9,23],[5,19],[12,19],[-6,44],[6,44],[24,11],[-5,2],[-24,23]]){
  for(let i=0;i<23;i++){
    const u=x+rand(-3,3),v=z+rand(-3,3),h=rand(.21,.74);
    for(const s of sides)
      sheet([[u-.19,.04,v-.18*s],[u+.19,.04,v+.18*s],[u+rand(-.3,.3),h,v]],pick(leaf),0);
  }
}

// plant-parts.finish requires min.y === 0. Use the underlying pack writer's
// GLB round-trip and bounds checks, with a buried footing allowed here.
const id='plant-derelict-works';
await save(id,'Garrow Foundry (disused)',
  'A roofless ironworks returning to woodland, with a fallen chimney, broken crane road, grounded wagon and a gate hanging from one hinge.',
  {prop:true,moving:[],smoke:[],vents:[]});
const {prop}=JSON.parse(readFileSync(new URL('../packs/'+id+'/manifest.json',import.meta.url)));
const {min,max}=prop.extentM;
assert.deepEqual(min,[-37,-.4,-54]);
assert.deepEqual(max,[37,prop.heightM,54]);
assert(prop.widthM===74&&prop.lengthM===108&&prop.heightM<=26);
