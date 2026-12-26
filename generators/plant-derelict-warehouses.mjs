// Sedgeby Old Warehouses: a row of four derelict brick railway warehouses beside a goods yard.
// Every design is invented. The row runs along Z; the loading face (gables, lucams, loading
// doors one above another, the platform and its canopy) is the -X long side, +X is the back
// (yard, fire escape, hand crane, fence and gate). Nothing here uses the Glass finish, so
// nothing lights at dark; there is no smoke and nothing moves.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {box,beam,rod,prism,face,ball,save,sides,pi} from './pack.mjs';
import {iron,rust,plate,brick} from './plant-parts.mjs';

const id='plant-derelict-warehouses';

// A seeded random of our own, so the build is the same every time.
let seed=0x5ed9eb1;
const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rnd=(a,b)=>a+(b-a)*R(), chance=p=>R()<p, pick=a=>a[Math.floor(R()*a.length)];
const rgb=c=>[c>>16&255,c>>8&255,c&255];
const mix=(a,b,t)=>{const A=rgb(a),B=rgb(b);return A.reduce((o,v,i)=>o*256+Math.round(v+(B[i]-v)*t),0)};
const shade=(c,f)=>rgb(c).reduce((o,v)=>o*256+Math.max(0,Math.min(255,Math.round(v*f))),0);
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

const grass=0x78a45b, cinder=0x4d4946, cinderDark=0x3a3736, weed=0x5c8444, rubble=0xa59c8c,
  dark=0x15161a, attic=0x221d19, stone=0xa39680, flag=0x77736b, slate=0x4a5258,
  timber=0x6a5f52, timberDark=0x43392f, pale=0xb5a98a, paleGrey=0x9a968a, pane=0x7d8b8c,
  ivyA=0x2f5a2c, ivyB=0x3d6b35, ivyC=0x254a28, bramble=0x39502c, purple=0x7d5fa0, leaf=0x6f8f56,
  soot=0x5d342a, damp=0x55503a;

const X0=-6, X1=10, XC=2, DEPTH=16, F0=1.2, ST=3.5, LOW=-.4;

// ---------- walls ----------
// A wall is a plane at `pos` on axis `ax` with outward normal n; u runs along it.
const wall=(ax,pos,n)=>({ax,pos,n});
const front=wall('x',X0,-1), back=wall('x',X1,1), south=wall('z',-40,-1), north=wall('z',40,1);
// A box on a wall: centre u along, y up, d out from the face; sizes along, up, out.
function wbox(w,u,y,d,wu,h,wd,c,m=0){
  if(w.ax==='x')box(w.pos+w.n*d,y,u,wd,h,wu,c,m); else box(u,y,w.pos+w.n*d,wu,h,wd,c,m);
}
function wball(w,u,y,d,ru,ry,rd,c,k=5){
  if(w.ax==='x')ball(w.pos+w.n*d,y,u,rd,ry,ru,c,0,k); else ball(u,y,w.pos+w.n*d,ru,ry,rd,c,0,k);
}
// A flat panel on a wall, facing outward: for paint, damp and dark openings.
function wquad(w,u,y,d,wu,h,c,m=0){
  const p=w.pos+w.n*d,a=u-wu/2,b=u+wu/2,lo=y-h/2,hi=y+h/2;
  const pts=w.ax==='x'?[[p,lo,a],[p,hi,a],[p,hi,b],[p,lo,b]]:[[a,lo,p],[b,lo,p],[b,hi,p],[a,hi,p]];
  face(w.n>0?pts:pts.reverse(),c,m);
}
const wpt=(w,u,y,d)=>w.ax==='x'?[w.pos+w.n*d,y,u]:[u,y,w.pos+w.n*d];

// A small segment-headed window opening, its sill at y0: broken and dark, boarded, or bricked up.
function win(w,u,y0,bc){
  const ww=1.15,hh=1.75,r=R();
  wquad(w,u,y0+hh+.22,.03,ww+.4,.2,shade(bc,.74));
  wbox(w,u,y0-.08,.09,ww+.34,.16,.18,stone);
  if(r>.82&&r<=.93){
    const c=mix(bc,0xa87a62,rnd(.25,.55));
    wquad(w,u,y0+hh/2,.03,ww,hh,c); wquad(w,u,y0+hh+.06,.04,ww*.62,.12,c);
    return;
  }
  wquad(w,u,y0+hh/2,.03,ww,hh,dark); wquad(w,u,y0+hh+.06,.04,ww*.62,.12,dark);
  if(r<=.6){
    if(chance(.8))wquad(w,u+rnd(-.03,.03),y0+hh/2,.07,.07,hh,paleGrey);
    if(chance(.55))wquad(w,u,y0+hh*rnd(.45,.65),.08,ww,.06,paleGrey);
    for(let i=0,n=Math.floor(rnd(0,2.6));i<n;i++)
      wquad(w,u+pick(sides)*ww*.26,y0+hh*pick([.22,.5,.8]),.055,ww*.42,hh*.26,shade(pane,rnd(.75,1.05)));
  }else if(r<=.82){
    for(let i=0;i<5;i++)if(!chance(.14))
      wquad(w,u+rnd(-.06,.06),y0+.2+i*.35+rnd(-.03,.03),.1,ww+.22,.27,shade(pale,rnd(.78,1.04)));
  }
}

// A loading door in the loading face, its floor at `base`: shut, hanging open, or gone.
function door(u,base,upper){
  const dw=2.3,dh=2.8,r=R();
  wquad(front,u,base+dh/2,.03,dw,dh,dark);
  wbox(front,u,base+dh+.14,.08,dw+.5,.24,.16,rust,1);
  wbox(front,u,base-.07,upper?.3:.1,dw+.3,.14,upper?.7:.2,stone);
  if(upper)for(const s of sides)beam([X0,base-.75,u+s*.9],[X0-.6,base-.14,u+s*.9],.07,.07,rust,1);
  const leaf=(s,a,c)=>{
    const l=dw/2-.03,hz=u+s*dw/2;
    box(X0-.07-Math.sin(a)*l/2,base+dh/2,hz-s*Math.cos(a)*l/2,.07,dh-.1,l,c,0,[0,s*a,0]);
    if(a===0)for(const y of [.5,dh-.5])wbox(front,hz-s*l/2,base+y,.12,l-.1,.12,.03,rust,1);
  };
  if(r<.34){for(const s of sides)leaf(s,0,shade(timber,rnd(.8,1.05)))}
  else if(r<.7){const s=pick(sides);leaf(s,rnd(.7,1.9),shade(timber,.9)); if(chance(.5))leaf(-s,0,shade(timber,.8))}
}

function tiePlate(w,u,y,bc){
  wbox(w,u,y,.04,.4,.4,.08,rust,1);
  if(chance(.6)){const l=rnd(1,2.2);wquad(w,u+rnd(-.05,.05),y-.2-l/2,.025,.2,l,mix(bc,rust,.55))}
}
function streak(w,u,top,len,width,c){wquad(w,u,top-len/2,.02,width,len,c)}
// A faded painted band: a long pale rectangle in a darker border, with flaked patches. No letters.
function band(w,u,y,len,h,bc){
  wquad(w,u,y,.035,len,h,mix(bc,0x39424c,.55));
  wquad(w,u,y,.05,len-.36,h-.36,mix(bc,0xcfc5aa,.62));
  for(let i=0,n=Math.round(len/2.4);i<n;i++)
    wquad(w,u+rnd(-len/2+.6,len/2-.6),y+rnd(-h/2+.2,h/2-.2),.065,rnd(.4,1.5),rnd(.2,.6),shade(bc,rnd(.9,1.05)));
}
function ivy(w,u,y,width,height,n){
  for(let i=0,k=Math.round(n*.72);i<k;i++){
    const t=R(),uu=u+rnd(-.5,.5)*width*(1-.55*t);
    const ru=rnd(.8,1.7),ry=rnd(.9,1.9);
    wball(w,uu,Math.max(y+t*height,ry-.3),.12,ru,ry,rnd(.3,.5),pick([ivyA,ivyB,ivyC,ivyA]));
  }
}
function downpipe(w,u,top,bottom){
  rod(wpt(w,u,top,.14),wpt(w,u,bottom,.14),.075,chance(.5)?rust:iron,1,6);
  wbox(w,u,top,.14,.3,.3,.26,iron,1);
  if(bottom>1.5&&chance(.7)){
    const a=wpt(w,u,bottom-.1,.16),b=wpt(w,u+rnd(-.7,.7),bottom-rnd(1.2,2.2),.5);
    rod(a,b,.075,rust,1,6);
  }
}

// ---------- plants ----------
function buddleia(x,y,z,s=1){
  for(let i=0;i<3;i++){
    const a=rnd(0,2*pi),l=rnd(.9,1.6)*s,d=[Math.cos(a)*l*.55,l*.85,Math.sin(a)*l*.55];
    const tip=[x+d[0],y+d[1],z+d[2]];
    rod([x,y,z],tip,.03*s,0x58513a,0,3);
    rod(tip,[tip[0]+d[0]*.35,tip[1]+d[1]*.3-.05,tip[2]+d[2]*.35],.11*s,purple,0,3,.05);
  }
  ball(x,y+.55*s,z,.55*s,.5*s,.55*s,leaf,0,4);
}
function sapling(x,y,z,h){
  rod([x,y,z],[x+rnd(-.2,.2),y+h*.7,z+rnd(-.2,.2)],.05,0x6a6258,0,4,.5);
  ball(x+rnd(-.1,.1),y+h*.78,z+rnd(-.1,.1),h*.26,h*.32,h*.26,pick([0x5a8a45,0x6b9a4e,0x4c7a3e]),0,6);
}
function mound(x,z,rx,ry,rz,y=0){
  ball(x,y+Math.max(ry-.35,ry*.35),z,rx,ry,rz,pick([bramble,0x44592f,0x33472a]),0,5);
}
function tuft(x,y,z){
  rod([x,y,z],[x+rnd(-.1,.1),y+rnd(.35,.95),z+rnd(-.1,.1)],rnd(.14,.3),pick([weed,0x6b8e4a,0x4f7a3c,0x80934e]),0,3,.04);
}
function heap(x,y,z,rx,ry,rz,c=rubble){ball(x,Math.max(y+ry*.25,ry-.38),z,rx,ry,rz,c,0,5)}

// ---------- clutter ----------
function crate(x,y,z,s,turn=0,c=pale){
  const col=shade(c,rnd(.62,.92));
  box(x,y+s/2,z,s,s,s*1.2,col,0,[0,turn,0]);
  box(x,y+s*.5,z,s+.04,s*.14,s*1.24,shade(col,.72),0,[0,turn,0]);
}
function barrel(x,y,z,lying=0,a=0){
  const c=shade(0x6b4a2e,rnd(.7,1)),r=.33,h=.9;
  const p=t=>lying?[x+Math.cos(a)*(t-.5)*h,y+r,z+Math.sin(a)*(t-.5)*h]:[x,y+t*h,z];
  rod(p(0),p(1),r,c,0,8,.92);
  for(const t of [.22,.74])rod(p(t),p(t+.06),r*1.04,rust,1,8);
}

// ---------- the warehouses ----------
const houses=[
  {z0:-40,z1:-18,n:4,c:brick},
  {z0:-18,z1:0,n:3,c:0x84503c},
  {z0:0,z1:21,n:4,c:0x7b4636,ruin:true},
  {z0:21,z1:40,n:3,c:0x935040,fallen:true},
];
for(const h of houses){
  h.c=mix(h.c,0x4a403c,.16); h.w=h.z1-h.z0; h.zc=(h.z0+h.z1)/2; h.floors=h.ruin?3:h.n;
  h.eaves=F0+ST*h.n+.4; h.top=h.ruin?F0+ST*3:h.eaves; h.rise=.34*h.w;
}

// Slate roof on a sagging ridge, with holes that show the rafters. Both faces are drawn.
function roof(h){
  const {z0,z1,zc,eaves,rise}=h,nx=9,m=5,xa=X0-.3,xb=X1+.3,sag=rnd(.4,.75);
  const rid=[],dip={};
  for(let i=0;i<=nx;i++)rid.push(eaves+rise-sag*Math.sin(pi*i/nx)-(i>0&&i<nx?rnd(0,.12):0));
  for(const s of sides)dip[s]=rid.map((_,i)=>rnd(0,.09)*Math.sin(pi*i/nx));
  const P=(i,j,s,drop=0)=>{
    const t=j/m,ze=s<0?z0:z1;
    return [xa+(xb-xa)*i/nx,eaves+.06+(rid[i]-eaves-.06)*t-dip[s][i]*Math.sin(pi*t)-drop,ze+(zc-ze)*t];
  };
  const holes=[];
  for(let i=0,n=h.holes;i<n;i++)holes.push({s:pick(sides),i:rnd(1,nx-1),j:rnd(.8,m-.6),r:rnd(.9,1.7)});
  const open=(i,j,s)=>holes.some(o=>o.s===s&&Math.hypot(i+.5-o.i,(j+.5-o.j)*1.2)<o.r);
  const tri=(a,b,c,col,under)=>{
    if((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])<0)[b,c]=[c,b];
    face([a,b,c],col);
    const low=p=>[p[0],p[1]-.05,p[2]];
    face([low(a),low(c),low(b)],under);
  };
  for(const s of sides){
    for(let i=0;i<nx;i++)for(let j=0;j<m;j++){
      if(open(i,j,s)){
        if(j>0)beam(P(i,j,s,.12),P(i+1,j,s,.12),.07,.05,timberDark);
        continue;
      }
      const col=chance(.07)?mix(slate,0x5c7446,.5):shade(slate,pick([.86,.94,1,1.07,1.14]));
      const a=P(i,j,s),b=P(i+1,j,s),c=P(i+1,j+1,s),d=P(i,j+1,s);
      tri(a,b,c,col,timberDark); tri(a,c,d,col,timberDark);
    }
    for(let i=0;i<=nx;i++)beam(P(i,0,s,.2),P(i,m,s,.2),.1,.16,timber);
  }
  for(let i=0;i<nx;i++)if(!chance(.18))beam(P(i,m,1,-.04),P(i+1,m,1,-.04),.34,.12,shade(slate,.8));
  box(XC,eaves+.03,zc,DEPTH-.2,.06,h.w-.2,attic);
  for(const [a,b] of [[X0,X0+.5],[X1-.5,X1]])prism([[eaves,z0],[eaves,z1],[eaves+rise,zc]],a,b,h.c,0,'x');
  // a little dark vent high in the back gable
  wbox(back,zc,eaves+rise*.42,.02,.8,1.1,.04,dark); wbox(back,zc,eaves+rise*.42+.67,.05,1.1,.18,.1,shade(h.c,.74));
  wbox(back,zc,eaves+rise*.42-.63,.08,1.1,.14,.16,stone);
}

// The timber hoist housing at the gable top, its beam and chain. One has half fallen.
function lucam(h){
  const e=h.eaves,zc=h.zc,fallen=!!h.fallen,phi=fallen?.48:0,px=X0-.05,py=e+.1,c=Math.cos(phi),s=Math.sin(phi);
  const T=(x,y)=>[px+(x-px)*c-(y-py)*s,py+(x-px)*s+(y-py)*c-(fallen?.7:0)];
  const tb=(x,y,z,w,hh,l,col,m=0)=>{const [u,v]=T(x,y);box(u,v,z,w,hh,l,col,m,[0,0,phi])};
  const out=2.2,hw=1.4,ht=3.2,miss=fallen?.45:.13;
  // the attic door behind it
  wbox(front,zc,e+1.5,.02,2,2.6,.04,dark);
  tb(X0-out/2,e+.1,zc,out,.14,2*hw,timberDark);
  for(const sd of sides){
    if(fallen&&sd>0)continue;
    for(let i=0;i<6;i++)if(!chance(miss))tb(X0-out/2+rnd(-.04,.04),e+.45+i*.52,zc+sd*hw,out-.06,.48,.08,shade(paleGrey,rnd(.7,1)));
    for(const x of [X0-.15,X0-out+.1])tb(x,e+.1+ht/2,zc+sd*(hw-.06),.12,ht,.12,timberDark);
  }
  for(let i=3;i<6;i++)if(!chance(miss))tb(X0-out,e+.45+i*.52,zc,.08,.48,2*hw,shade(paleGrey,rnd(.7,1)));
  if(!fallen){
    prism([[e+ht+.1,zc-hw-.3],[e+ht+.1,zc+hw+.3],[e+ht+1,zc]],X0-out-.3,X0,shade(slate,.9),0,'x');
    beam([X0-.4,e+ht-.15,zc],[X0-out-1.1,e+ht-.15,zc],.22,.2,timberDark);
    rod([X0-out-.9,e+ht-.25,zc],[X0-out-.9,e-4.2,zc],.03,rust,1,4);
    box(X0-out-.9,e-4.35,zc,.18,.36,.12,iron,1);
    for(const sd of sides)beam([X0,e-1.7,zc+sd*(hw-.1)],[X0-out+.1,e+.05,zc+sd*(hw-.1)],.14,.14,timberDark);
  }else{
    const [bx,by]=T(X0-out+.3,e+ht-.3);
    beam([X0-.3,e+ht-.9,zc-.3],[bx-.5,by-2.6,zc+.5],.22,.2,timberDark);
    beam([X0,e-1.7,zc-hw+.1],T(X0-out+.5,e+.05).concat(zc-hw+.1),.14,.14,timberDark);
    beam([X0,e-1.7,zc+hw-.1],[X0-.9,e-2.6,zc+hw+.2],.14,.14,timberDark);
    tb(X0-out/2-.2,e+ht+.25,zc-.3,out+.3,.07,1.5,shade(slate,.85));
    // what came down lies on the platform
    for(let i=0;i<7;i++)box(X0-rnd(.8,3.4),F0+.06+i*.01,zc+rnd(-2.4,2.4),rnd(1.2,2.2),.06,.45,shade(paleGrey,rnd(.65,.95)),0,[0,rnd(0,pi),0]);
    heap(X0-2,F0,zc+.6,1.1,.45,.9,shade(slate,.9));
  }
}

for(const h of houses){
  const {z0,z1,zc,c}=h;
  box(XC,(h.top+LOW)/2,zc,DEPTH,h.top-LOW,h.w,c);
  // plinth and eaves band on the back
  wbox(back,zc,(F0+LOW)/2,.04,h.w,F0-LOW,.08,shade(c,.72));
  if(!h.ruin)for(const w of [front,back])wbox(w,zc,h.eaves-.16,.05,h.w,.26,.1,shade(c,.78));
  // loading face: a column of doors with windows either side
  for(let f=0;f<h.floors;f++){
    const base=F0+ST*f;
    door(zc,base,f>0);
    for(let o=3.4;o+.55<h.w/2-.5;o+=3)for(const s of sides)win(front,zc+s*o,base+1,c);
    for(let o=0;o+.55<h.w/2-.5;o+=3)for(const s of o?sides:[1])win(back,zc+s*o,base+1,c);
    if(f>0)for(let o=1.9;o<h.w/2-.6;o+=3)for(const s of sides){
      if(chance(.75))tiePlate(front,zc+s*o,base-.25,c);
      if(chance(.75))tiePlate(back,zc+s*(o-.4),base-.25,c);
    }
  }
  if(!h.ruin){h.holes=h.n===4?3:2; roof(h); lucam(h)}
}
// End walls, and the side of the tall south warehouse that stands above its neighbour's roof.
const ends=[[south,houses[0]],[north,houses[3]]];
for(const [w,h] of ends){
  wbox(w,XC,(F0+LOW)/2,.04,DEPTH,F0-LOW,.08,shade(h.c,.72));
  for(let f=0;f<h.n;f++){
    for(const o of [-4.5,-1.5,1.5,4.5])win(w,XC+o,F0+ST*f+1,h.c);
    if(f>0)for(const o of [-6.2,-3,0,3,6.2])if(chance(.7))tiePlate(w,XC+o,F0+ST*f-.25,h.c);
  }
  // gutter along the eaves, one length hanging
  const g=wpt(w,XC,h.eaves-.02,.14);
  box(XC-3.4,g[1],g[2],9.6,.14,.18,iron,1);
  beam([XC+1.4,g[1],g[2]],[XC+7.6,g[1]-2.3,g[2]+w.n*.5],.18,.14,rust,1);
  downpipe(w,X0+.5,h.eaves-.1,rnd(3,6)); downpipe(w,X1-.5,h.eaves-.1,.2);
}
const sideA=wall('z',-18,1);
for(const o of [-4.5,-1.5,1.5,4.5])win(sideA,XC+o,F0+ST*3+1,houses[0].c);
streak(sideA,XC+3,houses[0].eaves-.3,2.6,1.3,soot);

// ---------- the roofless warehouse: top floor open to the sky, a tree growing out of it ----------
{
  const h=houses[2],y0=h.top,c=h.c;
  box(XC,y0+.04,h.zc,DEPTH-1,.08,h.w-1,mix(attic,rubble,.25));
  const ruin=(ax,pos,from,to,inset,full)=>{
    let hh=rnd(2,3.9);
    for(let k=0;from+k<to-.01;k++){
      const u=from+k+.5;
      hh=Math.max(.5,Math.min(3.9,hh+rnd(-1.3,1.2)));
      const top=full(u)?3.9:k===0||from+k+1>=to-.01?Math.max(hh,3):hh;
      const put=(a,b)=>{
        const col=shade(c,rnd(.88,1.06));
        if(ax==='x')box(pos+inset*.25,y0+(a+b)/2,u,.5,b-a,1,col); else box(u,y0+(a+b)/2,pos+inset*.25,1,b-a,.5,col);
      };
      if(k%3===1){put(0,Math.min(top,1)); if(top>3.05)put(2.85,top)}
      else put(0,top);
    }
  };
  ruin('x',X0,h.z0,h.z1,1,u=>u<h.z0+7||(u>h.zc-1.6&&u<h.zc-1.2));
  ruin('x',X1,h.z0,h.z1,-1,u=>u>h.z1-4);
  ruin('z',h.z0,X0+.5,X1-.5,1,u=>u<X0+3);
  ruin('z',h.z1,X0+.5,X1-.5,-1,u=>u>X1-5);
  // what is left of the gable, stepped up from the south corner
  for(let k=0;k<5;k++){
    const z=h.z0+k*1.5+.75,top=h.eaves+.68*(z-.5-h.z0)+rnd(-.3,.2);
    if(top>h.eaves+.2)box(X0+.25,(h.eaves+top)/2,z,.5,top-h.eaves,1.5,shade(c,rnd(.9,1.05)));
  }
  // a last tie beam, fallen rafters, rubble
  beam([6.5,h.eaves-.1,h.z0+.4],[6.5,h.eaves-.1,h.z1-.4],.24,.3,timberDark);
  beam([6.5,h.eaves,h.z0+.5],[6.5,h.eaves+3.6,h.z0+5.8],.14,.2,timber);
  for(let i=0;i<9;i++){
    const x=rnd(X0+2,X1-2),z=rnd(h.z0+2,h.z1-2),a=rnd(0,2*pi),l=rnd(2.5,5.5),up=chance(.35)?rnd(1.5,3.4):rnd(.1,.5);
    beam([x,y0+.2,z],[x+Math.cos(a)*l,y0+.2+up,z+Math.sin(a)*l],.13,.18,shade(timber,rnd(.7,1)));
  }
  for(let i=0;i<7;i++)heap(rnd(X0+1.5,X1-1.5),y0+.05,rnd(h.z0+1.5,h.z1-1.5),rnd(.9,2),rnd(.35,.8),rnd(.9,2),pick([rubble,mix(c,rubble,.5),shade(slate,.9)]));
  // the tree
  const tx=3.2,tz=h.zc+1.6,bark=0x5d5a50;
  rod([tx,y0,tz],[tx+.3,y0+4.6,tz+.3],.3,bark,0,7,.6);
  const crowns=[[.3,6.4,.3,2.5,2.2],[-1.9,5.2,1.3,2,1.7],[2.2,5.5,-1.2,2.1,1.8],[.9,8.4,-.4,1.9,1.9],[-1.2,7.6,-1.6,1.7,1.5],[1.4,6.6,2.2,1.6,1.4]];
  for(const [dx,dy,dz,r,ry] of crowns){
    rod([tx+.3,y0+4.2,tz+.3],[tx+dx,y0+dy-.4,tz+dz],.1,bark,0,4,.5);
    ball(tx+dx,y0+dy,tz+dz,r,ry,r,pick([0x4c7a3e,0x5a8a45,0x457238]),0,8);
  }
  for(let i=0;i<4;i++)buddleia(rnd(X0+2,X1-2),y0+.1,rnd(h.z0+2,h.z1-2),1.2);
  for(let i=0;i<4;i++)sapling(rnd(X0+1,X1-1),y0+.1,rnd(h.z0+1.5,h.z1-1.5),rnd(1.6,3));
  for(let i=0;i<12;i++)tuft(rnd(X0+1,X1-1),y0+.08,rnd(h.z0+1,h.z1-1));
  ivy(front,h.z0+3,y0-4,5,7.5,9); ivy(back,h.z1-3,y0-7,6,10,11);
  ivy(wall('z',h.z1,-1),X1-2,y0,3.5,3.5,4);
}

// ---------- paint, damp, rust, pipes ----------
{
  const [A,B,C,D]=houses;
  for(const s of sides)band(front,A.zc+s*6.1,F0+ST*3-.25,8.4,1.1,A.c);
  band(back,B.zc,F0+ST*2-.25,13,1.15,B.c);
  band(north,XC,F0+ST*2-.25,12,1.2,D.c);
  for(const z of [-18,0,21]){
    downpipe(front,z,Math.min(...houses.filter(h=>h.z0===z||h.z1===z).map(h=>h.top))-.2,pick([.2,3.5,6]));
    downpipe(back,z,houses.find(h=>h.z0===z).top>12.5&&z!==0?12:11.4,pick([.2,2.5,5]));
    for(const w of [front,back])streak(w,z+rnd(-.6,.6),11.4,rnd(5,9.5),rnd(.8,1.6),pick([soot,damp]));
  }
  for(let i=0;i<22;i++){
    const h=pick(houses),w=pick([front,back,back]),len=rnd(2,6);
    streak(w,rnd(h.z0+1,h.z1-1),h.top-rnd(.3,2.5),len,rnd(.4,1.1),pick([shade(h.c,.68),mix(h.c,damp,.6),mix(h.c,soot,.7)]));
  }
  for(const [w,h] of ends)for(let i=0;i<4;i++)streak(w,rnd(X0+1,X1-1),h.eaves-.3,rnd(2.5,7),rnd(.5,1.2),pick([shade(h.c,.68),mix(h.c,damp,.6)]));
  // ivy masses
  ivy(south,X1-2.5,.4,6,13,13); ivy(back,-38,.4,5,10,9); ivy(back,-10,.3,7,7.5,9);
  ivy(front,-19.5,F0,4,9,8); ivy(back,32,.3,8,9,11); ivy(north,X0+2.5,.4,5,8,8); ivy(front,38,F0,3.5,11,8);
  ivy(back,14,.3,5,6,6);
  // buddleia and saplings on ledges and gutters
  for(const h of [A,B,D]){
    for(let i=0;i<2;i++)buddleia(X0-.15,F0+ST*Math.ceil(rnd(.1,h.n-1))+.9,h.zc+pick(sides)*pick([3.4,6.4]),.8);
    buddleia(X1+.15,F0+ST*Math.ceil(rnd(.1,h.n-1))+.9,h.zc+pick([-3,0,3,6]),.8);
    sapling(rnd(X0+1,X1-1),h.eaves-.1,pick([h.z0+.3,h.z1-.3]),rnd(1.4,2.4));
    buddleia(X0+.2,h.eaves+.05,h.z0+rnd(.4,1.2),.9);
  }
  sapling(XC+4,A.eaves-.05,-40.15,2); buddleia(XC-5,D.eaves,40.15,1);
}

// ---------- the loading platform and its canopy (the -X side) ----------
{
  const pa=-39,pb=39,px0=-10.4;
  box((px0+X0)/2,(1.08+LOW)/2,0,X0-px0,1.08-LOW,pb-pa,shade(brick,.66));
  box(-8,1.14,0,4,.12,pb-pa,flag);
  for(let z=pa;z<pb-.01;z+=2)if(!chance(.09))box(-10.25+rnd(-.03,.05),1.14,z+1,.5,.12,1.96,shade(stone,rnd(.82,1)));
  prism([[LOW,-45.5],[LOW,pa],[1.2,pa]],px0,X0,flag,0,'x');
  for(let i=0;i<4;i++)box(-8.2,(1.2-i*.3+LOW)/2,pb+.4+i*.8,3,1.2-i*.3-LOW,.8,shade(stone,.85));
  // canopy: iron brackets every four metres; boards rotten, missing, and one bay down
  const down=10;
  for(let k=0;k<20;k++){
    const z=-38+k*4;
    beam([X0,4.62,z],[-10.9,4.1,z],.1,.14,rust,1);
    beam([X0,3,z],[-9.2,4.2,z],.08,.1,rust,1);
    box(X0-.04,3.8,z,.08,1.9,.3,iron,1);
    if(k===19)break;
    const zm=z+2,overRuin=zm>0&&zm<21,r=R();
    if(k===down){
      beam([-6.3,4.3,zm],[-10.3,1.3,zm+.3],.07,3.7,shade(timber,.8));
      beam([-6.6,4.05,zm-1.2],[-10.1,1.42,zm-1],.09,.1,rust,1);
      continue;
    }
    for(const x of [-7.4,-9.7])beam([x,4.5+(x+6)*.105,z],[x,4.5+(x+6)*.105,z+4],.08,.1,rust,1);
    const keep=overRuin?.25:r<.58?.95:r<.86?.6:.1;
    for(let i=0;i<5;i++)if(chance(keep)){
      const x=-6.48-i*.96,l=chance(.2)?rnd(1.5,3):3.9;
      beam([x,4.64-i*.1,z+.05],[x,4.64-i*.1,z+.05+l],.94,.05,shade(timber,rnd(.7,1.05)));
    }
    if(chance(keep*.8))box(-10.92,4,zm,.05,.34,3.9,shade(pale,rnd(.6,.85)));
    else if(chance(.3))beam([-10.92,4.1,z+.1],[-10.8,2.6,z+1.4],.05,.3,shade(pale,.7));
  }
  // abandoned goods
  const y=F0;
  for(const [x,z] of [[-7,-35],[-7.9,-35.3],[-7.4,-34.2]])crate(x,y,z,.9,rnd(-.2,.2));
  crate(-7.3,y+.9,-35,.8,.3); crate(-9,y,-21,1.1,.5); crate(-7,y,3,.9,.1); crate(-7.1,y+.9,3.1,.7,.6);
  crate(-8.2,y,26,1,-.3); crate(-7.1,y,26.6,.9,.2); crate(-7.6,y+.95,26.3,.8,.8); crate(-9.3,y,34,.8,1);
  box(-8.6,y+.25,2.2,1,.07,1.1,shade(pale,.7),0,[.5,.4,0]);
  for(const [x,z] of [[-6.7,-25],[-7.4,-25.2],[-6.9,-24.3],[-6.8,14],[-7.5,14.3],[-6.7,36]])barrel(x,y,z);
  barrel(-7.05,y+.9,-24.9); barrel(-8.6,y,-23.5,1,.4); barrel(-9.2,y,15.2,1,1.9); barrel(-8.4,y,37,1,2.6);
  // a handcart on its side
  {
    const x=-8.7,z=-12;
    box(x,y+.55,z,.08,1,1.7,shade(timber,.9)); box(x-.25,y+.07,z,.5,.08,1.7,shade(timber,.8));
    for(const s of sides)beam([x-.04,y+.55+s*.4,z+.8],[x-.2,y+.5+s*.42,z+2],.06,.06,timberDark);
    rod([x+.25,y+.02,z-.1],[x+.25,y+.09,z-.1],.48,timberDark,0,10);
    rod([x+.25,y+1.05,z-.1],[x+.25,y+1.12,z-.1],.48,timberDark,0,10);
    rod([x+.25,y+.05,z-.1],[x+.25,y+1.1,z-.1],.04,rust,1,4);
  }
  // a broken platform trolley
  {
    const x=-8.3,z=20.5;
    box(x,y+.34,z,.95,.09,1.9,shade(timber,.85),0,[.16,.5,.1]);
    for(const [dx,dz] of [[-.3,-.7],[.3,-.7],[.5,.4]])rod([x+dx-.05,y+.16,z+dz],[x+dx+.05,y+.16,z+dz],.16,iron,1,8);
    rod([x+1.2,y+.02,z+.9],[x+1.2,y+.1,z+.9],.16,iron,1,8);
    beam([x-.5,y+.5,z+1],[x-.9,y+1.3,z+1.5],.05,.05,rust,1); beam([x-.1,y+.56,z+.7],[x-.5,y+1.36,z+1.2],.05,.05,rust,1);
    beam([x-.9,y+1.3,z+1.5],[x-.5,y+1.36,z+1.2],.05,.05,rust,1);
  }
  heap(-7,y,9.5,1.6,.6,1.3,mix(houses[2].c,rubble,.45)); heap(-8.6,y,12,1,.35,.9); heap(-6.9,y,17.5,1.2,.5,1,shade(slate,.9));
  for(let i=0;i<34;i++)tuft(rnd(-10,-6.3),y,rnd(-38.5,38.5));
  for(const z of [-31.5,-15.5,5.5,19,33.5])mound(-6.7,z+rnd(-.5,.5),rnd(.8,1.1),rnd(.6,1),rnd(1.2,2.2),y);
  buddleia(-9.6,y,-5,1.3); buddleia(-6.6,y,23.5,1.4); buddleia(-10.1,y,30,1.1);
}

// ---------- the back yard (+X): fire escape, hand crane, an old boiler, scrap ----------
{
  // rusted fire escape on the back of the south warehouse
  const zs=[-33.4,-30.6],xa=X1+.12,xb=X1+1.05;
  const ly=i=>F0+ST*i;
  for(let i=1;i<=3;i++){
    const z=zs[i%2],y=ly(i);
    box((xa+xb)/2,y-.04,z,xb-xa+.1,.07,2.3,rust,1);
    for(const s of sides){
      beam([X1,y-1,z+s*1],[xb,y-.08,z+s*1],.06,.06,iron,1);
      rod([xb,y,z+s*1.1],[xb,y+1,z+s*1.1],.03,rust,1,4);
    }
    beam([xb,y+1,z-1.1],[xb,y+1,z+1.1],.05,.05,rust,1);
    if(i<3){
      const za=z+(zs[(i+1)%2]>z?1.15:-1.15),zb=zs[(i+1)%2]+(zs[(i+1)%2]>z?-1.15:1.15);
      for(const x of [xa+.05,xb-.05])beam([x,y,za],[x,ly(i+1),zb],.05,.14,rust,1);
      for(let t=1;t<7;t++)if(!chance(.2))box((xa+xb)/2,y+ST*t/7,za+(zb-za)*t/7,xb-xa-.1,.04,.22,iron,1);
      beam([xb,y+1,za],[xb,ly(i+1)+1,zb],.04,.04,rust,1);
    }
  }
  // the bottom ladder hangs askew; its lower half lies in the weeds
  for(const s of sides)beam([xb-.2,ly(1),zs[1]+s*.22-1],[xb+.5,2.3,zs[1]+s*.22-1.6],.04,.05,rust,1);
  for(let t=1;t<5;t++)beam(lerp([xb-.2,ly(1),zs[1]-1.22],[xb+.5,2.3,zs[1]-1.82],t/5),lerp([xb-.2,ly(1),zs[1]-.78],[xb+.5,2.3,zs[1]-1.38],t/5),.03,.03,rust,1);
  for(const s of sides)beam([12.2+s*.2,.12,-34],[13.1+s*.2,.12,-36.2],.04,.05,rust,1);

  // a yard hand crane
  const cx=15.6,cz=-7;
  box(cx,.32,cz,1.7,.64,1.7,shade(stone,.85));
  rod([cx,.6,cz],[cx,4.7,cz],.17,rust,1,8,.8);
  beam([cx,1.5,cz],[cx+.6,5.4,cz+4.2],.16,.2,rust,1);
  rod([cx,4.7,cz],[cx+.6,5.4,cz+4.2],.035,iron,1,4);
  rod([cx+.6,5.3,cz+4.1],[cx+.6,2.9,cz+4.1],.025,iron,1,4);
  box(cx+.6,2.75,cz+4.1,.14,.3,.1,iron,1);
  rod([cx-.45,1.3,cz-.35],[cx+.45,1.3,cz-.35],.2,iron,1,8);
  rod([cx+.5,1.3,cz-.35],[cx+.56,1.3,cz-.35],.42,rust,1,10);

  // an old boiler shell on its side
  rod([13.6,1,22],[14.5,1,26.6],.95,rust,1,12);
  rod([13.56,1,21.8],[13.6,1,22],.8,dark,1,12);
  ball(14.05,1.9,24.3,.45,.35,.45,shade(rust,.85),1,8);
  for(const t of [.2,.5,.8])rod(lerp([13.6,1,22],[14.5,1,26.6],t),lerp([13.6,1,22],[14.5,1,26.6],t+.03),.98,iron,1,12);

  for(const [x,z,s] of [[12,-20,1.1],[12.9,-20.4,.9],[12.3,-19.2,.8],[16,12,1],[11.2,35,1.2]])crate(x,.05,z,s,rnd(0,1.5));
  barrel(11.4,.05,-2); barrel(12.2,.05,-2.3); barrel(13.4,.05,-.6,1,.9); barrel(16.5,.05,31,1,2.2);
  heap(12.5,.05,9,2.6,1,2.2,mix(houses[2].c,rubble,.4)); heap(14.5,.05,13,1.6,.6,1.8); heap(11.8,.05,16,1.8,.7,1.5,mix(houses[2].c,rubble,.6));
  heap(-13,.05,-42,2,.6,1.6,cinderDark); heap(15,.05,-27,1.7,.6,1.4,cinderDark);
  // brambles against the walls and along the fence
  for(let z=-38;z<40;z+=rnd(4.5,8))mound(X1+rnd(.6,1.2),z,rnd(1.2,2),rnd(.8,1.5),rnd(1.6,3.2));
  for(let x=X0+1.5;x<X1;x+=rnd(3.5,6)){mound(x,-40.9,rnd(1.4,2.4),rnd(.8,1.4),rnd(.9,1.5)); mound(x,40.9,rnd(1.4,2.4),rnd(.8,1.4),rnd(.9,1.5))}
  for(let z=-44;z<45;z+=rnd(7,13))mound(18.6,z,rnd(1,1.5),rnd(.8,1.3),rnd(1.8,3.4));
  for(const [x,z] of [[13,-12],[17,3],[12,29],[16.5,-38],[11.5,-27],[15,18],[-14,43],[3,44]])buddleia(x,.05,z,rnd(1.4,2));
  for(const [x,z,h] of [[17.2,-16,3.6],[12.6,5,2.6],[16.8,24,4.2],[13.5,38,3],[-3,-43.5,3.4],[8,43.5,2.8],[17.5,40,3.8]])sapling(x,.05,z,h);
}

// weeds through the yard
for(let i=0;i<70;i++)tuft(rnd(10.6,19),.05,rnd(-45,45));
for(let i=0;i<52;i++)tuft(rnd(-19.5,-10.8),.05,rnd(-46,46));
for(let i=0;i<26;i++)tuft(rnd(-9,9),.05,pick(sides)*rnd(41,46.5));

// ---------- a sagging fence and gate along the back ----------
{
  const fx=19.7,wood=0x7d7568,gateAt=24;
  let prev=null;
  for(let k=0;k<=40;k++){
    const z=-46+k*2.3,gp=k===gateAt||k===gateAt-1,x=fx+rnd(-.08,.08);
    const base=[x,-.3,z],h=gp?1.7:rnd(1.2,1.45),top=gp?[x,h,z]:[x+rnd(-.3,.3),h,z+rnd(-.22,.22)];
    const gone=!gp&&chance(.07);
    if(!gone)beam(base,top,gp?.2:.13,gp?.2:.13,shade(wood,rnd(.75,1)));
    const at=f=>lerp(base,top,(f+.3)/(h+.3));
    if(prev&&!gone&&!prev.gone&&k!==gateAt){
      const r=R();
      for(const f of [.45,1.05]){
        if(r<.62){if(!chance(.12))beam(prev.at(f),at(f),.04,.11,shade(wood,rnd(.7,1)))}
        else if(r<.86)beam(prev.at(f),[x+rnd(-.5,.5),.12,z-rnd(.2,.9)],.04,.11,shade(wood,rnd(.6,.9)));
      }
    }
    if(k===gateAt){
      // a five-bar gate hanging open into the yard, dropped at the latch end
      const a=.7,l=2.15,hz=z-.12,far=y=>[x-.1-Math.sin(a)*l,y-.28,hz-Math.cos(a)*l],near=y=>[x-.1,y,hz];
      for(const y of [.3,.55,.8,1.05,1.3])beam(near(y),far(y),.04,.09,shade(wood,.9));
      beam(near(.2),near(1.4),.09,.07,shade(wood,.8)); beam(far(.2),far(1.4),.07,.07,shade(wood,.8));
      beam(near(.3),far(1.3),.04,.08,shade(wood,.85));
    }
    prev={at,gone};
  }
}

// ---------- its own ground: mottled cinders, weeds and rubble, fading to grass at the edges ----------
{
  const NX=22,NZ=49,GX=21.5,GZ=49,top=.05;
  const hash=(i,j)=>{let t=Math.imul(i*374761393+j*668265263^0x2c1b3c6d,1274126177);t^=t>>>13;t=Math.imul(t,1597334677);return((t^t>>>15)>>>0)/4294967296};
  const noise=(x,z)=>{
    const i=Math.floor(x),j=Math.floor(z),f=t=>t*t*(3-2*t),u=f(x-i),v=f(z-j);
    return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;
  };
  const vx=[],state=[];
  for(let i=0;i<=NX;i++){
    vx.push([]);
    for(let j=0;j<=NZ;j++){
      let x=-GX+2*GX*i/NX,z=-GZ+2*GZ*j/NZ;
      if(i>0&&i<NX)x+=rnd(-.6,.6); if(j>0&&j<NZ)z+=rnd(-.6,.6);
      vx[i].push([x,z]);
    }
  }
  const cell=(i,j)=>i<0||j<0||i>=NX||j>=NZ?'out':state[i][j];
  for(let i=0;i<NX;i++){
    state.push([]);
    for(let j=0;j<NZ;j++){
      const xa=-GX+2*GX*i/NX,xb=-GX+2*GX*(i+1)/NX,za=-GZ+2*GZ*j/NZ,zb=za+2*GZ/NZ;
      const u=(xa+xb)/2/GX,v=(za+zb)/2/GZ,mid=i===NX>>1||j===NZ>>1,ring=i===0||j===0||i===NX-1||j===NZ-1;
      let s='in';
      if(xa>=X0+1&&xb<=X1-1&&za>=-39&&zb<=39)s='under';
      else if(!mid&&(Math.abs(u)**5+Math.abs(v)**5>1||(ring&&chance(.38))))s='out';
      state[i].push(s);
    }
  }
  const quad=(a,b,c,d,col)=>{
    const up=(p,q,r)=>{if((q[2]-p[2])*(r[0]-p[0])-(q[0]-p[0])*(r[2]-p[2])<0)[q,r]=[r,q];face([p,q,r],col)};
    up(a,b,c); up(a,c,d);
  };
  for(let i=0;i<NX;i++)for(let j=0;j<NZ;j++){
    if(state[i][j]!=='in')continue;
    const c=[vx[i][j],vx[i+1][j],vx[i+1][j+1],vx[i][j+1]];
    const cx=(c[0][0]+c[2][0])/2,cz=(c[0][1]+c[2][1])/2;
    const n1=noise(cx/9+7,cz/9+3),n2=noise(cx/4+50,cz/4+50),n3=noise(cx/2.2+90,cz/2.2+20);
    const edge=Math.min(GX-Math.abs(cx),GZ-Math.abs(cz)),t=(edge+(n2-.5)*6)/7.5;
    const v=n1+(n3-.5)*.45;
    const core=v<.3?cinderDark:v<.5?cinder:v<.6?mix(cinder,weed,.55):v<.7?weed:v<.8?mix(cinder,rubble,.5):rubble;
    const col=shade(t<.22?grass:t<.48?mix(grass,core,.35):t<.74?mix(grass,core,.7):core,.95+.1*hash(i+3,j+11));
    quad(...c.map(([x,z])=>[x,top,z]),col);
    // the edge of the base, down to where it is buried
    for(const [di,dj,p,q] of [[-1,0,c[0],c[3]],[1,0,c[1],c[2]],[0,-1,c[0],c[1]],[0,1,c[3],c[2]]]){
      if(cell(i+di,j+dj)!=='out')continue;
      const pts=[[p[0],top,p[1]],[q[0],top,q[1]],[q[0],LOW,q[1]],[p[0],LOW,p[1]]];
      // face() takes its normal from the first three points, here (dz, 0, -dx): turn the quad to look outward
      const mx=(p[0]+q[0])/2-cx,mz=(p[1]+q[1])/2-cz,outward=(q[1]-p[1])*mx-(q[0]-p[0])*mz;
      face(outward>0?pts:pts.slice().reverse(),mix(grass,0x5b4a38,.55));
    }
  }
}

await save(id,'Sedgeby Old Warehouses',
  'A row of four derelict brick railway warehouses, three and four storeys, gables and timber hoist housings to the loading side (-X): broken, boarded and bricked-up windows, sagging holed slate roofs, one warehouse roofless with a tree growing out of it, a loading platform under a rotting canopy, abandoned goods, ivy and buddleia, a back yard with a fire escape, hand crane and old boiler, a sagging fence and gate, on its own mottled ground. Every design invented; no lettering.',
  {prop:true,moving:[],smoke:[],vents:[]});

// Re-read what was written. (plant-parts' `finish` wants the lowest point at Y = 0 exactly; this
// site has a buried base, so the same checks are made here with the base allowed below ground.)
{
  const read=f=>readFileSync(new URL('../packs/'+id+'/'+f,import.meta.url));
  const raw=read('model.glb'),p=JSON.parse(read('manifest.json')).prop;
  const {scene,parser}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
  const b=new Box3().setFromObject(scene,true),near=(a,c)=>assert(Math.abs(a-c)<1e-4,a+' / '+c);
  for(const end of ['min','max'])b[end].toArray().forEach((v,i)=>near(v,p.extentM[end][i]));
  near(b.max.y,p.heightM); near(b.max.x-b.min.x,p.widthM); near(b.max.z-b.min.z,p.lengthM);
  near(b.min.x,-b.max.x); near(b.min.z,-b.max.z);
  assert(b.min.y>=-.5&&b.min.y<=-.3&&b.max.y<=24&&p.widthM<=44&&p.lengthM<=100);
  let triangles=0;
  scene.traverse(o=>{if(o.isMesh)triangles+=o.geometry.index.count/3});
  const names=parser.json.materials.map(m=>m.name);
  assert(triangles<=40000&&names.length<=8&&raw.length<10000000&&!names.includes('Glass'));
  assert.deepEqual([p.moving,p.smoke,p.vents],[[],[],[]]);
  console.log(id,{lengthM:p.lengthM,widthM:p.widthM,heightM:p.heightM,minY:b.min.y,triangles,materials:names,bytes:raw.length});
}
