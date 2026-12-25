// Small scenery for Corvane. The front of a house is +Z, its ridge runs across X.
import {node,box,beam,rod,prism,face,pi,sides} from './pack.mjs';
import {locate,pose} from '../src/layout.js';
import assert from 'node:assert/strict';

const iron=0x34383a, rust=0x834d39, slate=0x49545a, brick=0x904735,
  fired=0x723c33, stone=0xb99975, soot=0x25272a, glass=0x35454b,
  cream=0xd1b98e, green=0x284b42, oak=0x775339, gold=0xb88238;
const post=(x,z,y,h,r,c,t=1,n=8)=>rod([x,y,z],[x,h,z],r,c,0,n,t);
function roof(w,d,y,rise,z=0,x=0,c=slate){
  prism([[y,z-d/2],[y,z+d/2],[y+rise,z]],x-w/2,x+w/2,c,0,'x');
}
// Relief at the front and rear. The pale middle bar catches light at street level.
function panel(x,y,z,w,h,c){
  const a=Math.sign(z)*w/2,b=h/2;
  face([[x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z]],c,c===glass?2:0);   // windows are the Glass finish: lit at dark
}
function sash(x,y,z,w=1.35,h=1.65){
  const s=Math.sign(z);
  panel(x,y,z,w+.22,h+.23,stone);
  panel(x,y,z+s*.024,w,h,glass);
  panel(x,y+.13,z+s*.05,w,.095,cream);
  box(x,y-h/2-.12,z,w+.4,.14,.33,stone);
}
function stack(x,y,z){
  box(x,y,z,1.36,2.5,.75,fired);
  box(x,y+1.25,z,1.56,.22,.96,soot);
  for(const s of sides) box(x+s*.36,y+1.64,z,.34,.67,.34,0xa55e41);
}
function terrace(n){
  node('terrace_'+n);
  const w=n*5;
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*5, h=6.2+.24*Math.floor(i/2),z=1.65+.28*Math.floor(i/3);
    box(x,h/2-.1,z,5,h+.2,7,i%3===1?fired:brick);
    roof(5,7.65,h,2.25,z,x,i%3===2?0x424749:slate);
    box(x,h-.15,z+3.55,5,.23,.26,iron);
    const s=i%2?1:-1;
    for(const a of sides) sash(x+a*1.18,h-1.62,z+3.52);
    sash(x-s*1.18,1.82,z+3.52);
    box(x+s*1.18,1.36,z+3.56,1.31,2.72,.22,i%3?green:soot);
    box(x+s*1.18,2.48,z+3.7,1.06,.29,.08,cream);
    box(x+s*1.18,2.87,z+3.62,1.59,.22,.43,stone);
    box(x+s*1.18,1.29,z+3.68,.48,.09,.06,gold);
    box(x+s*1.18,.17,z+3.82,1.66,.34,.71,0x908575);
    sash(x,h-1.62,z-3.52);
    box(x-1.25,1.43,-2.68,2.46,3,2.65,fired);
    box(x-1.25,3,-2.68,2.65,.23,2.9,iron);
    box(x-2.42,.8,-3.76,.16,1.7,4.45,brick);
    box(x-.55,.81,-5.9,3.9,1.72,.2,fired);
    box(x+1.92,.72,-5.9,1.08,1.55,.16,oak);
    if(i%2===0) stack(x+2.1,h+2.25,z);
  }
  box(w/2-.09,.8,-3.76,.18,1.7,4.45,brick);
}
function town(){
  for(const n of [4,5,7]) terrace(n);
  node('chapel');
  box(0,4.4,0,11,9,18,fired);
  prism([[-6,8.8],[6,8.8],[0,14]],-9.5,9.5,slate);
  for(const s of sides){
    for(let i=-2;i<=2;i++){
      const z=i*3.4;
      box(s*5.51,5.2,z,.16,4.9,1.54,glass,2);
      box(s*5.72,3.7,z-1.55,.67,7.6,.63,brick);
      box(s*5.58,5.2,z,.19,5,.13,stone);
    }
    sash(s*3.66,5.3,9.03,1.46,4.8);
  }
  box(0,7.6,7,4.5,15.4,5,brick);
  for(const y of [9,12,15.3]) box(0,y,7,4.93,.34,5.38,stone);
  for(const x of [-1,0,1]) panel(x,13.68,9.53,.63,2.14,soot);
  post(0,7,15.4,23,3.25,slate,.025,8);
  box(0,2,9.55,2.34,4.1,.32,oak);
  post(0,7,22,24,.1,iron);
  box(0,23.4,7,1.15,.16,.16,iron);

  for(const pub of [true,false]){
    node(pub?'corner_pub':'institute');
    const w=pub?14:23,h=pub?8:10;
    box(0,h/2-.1,0,w,h+.2,12,pub?brick:fired);
    roof(w+.7,13,h,3);
    for(const s of sides){
      stack(s*(w/2-1.45),h+3,0);
      for(let i=-2;i<=2;i++) box(s*w/2,h*.72,i*2.25,.17,2.25,1.46,glass,2);
    }
    for(const y of [3.9,h-.22]) box(0,y,0,w+.5,.37,12.48,stone);
    for(let i=-2;i<=2;i++) sash(i*w/5,h-2.18,6.04,1.62,2.15);
    if(pub){
      box(0,1.85,6.06,w,3.8,.38,green);
      box(-7,1.85,0,.4,3.8,12,green);
      for(const s of sides){
        sash(s*3.9,1.93,6.28,3.7,1.9);
        box(-7.22,1.98,s*3,.1,1.92,4,glass,2);
      }
      box(0,1.6,6.32,1.8,3.2,.28,oak);
      box(-5,4.88,7,.15,.18,2.4,iron);
      box(-5,4,7.65,.21,1.42,1.13,gold);
      box(-5,4,7.65,.23,1.15,.86,green);
    }else{
      for(const x of [-9,-5,5,9]) sash(x,2.1,6.04,2,2.7);
      box(0,1.9,6.1,3.1,3.8,.34,oak);
      for(const x of [-3,-1.9,1.9,3]) post(x,7.5,0,4.4,.28,stone);
      prism([[-4,4.3],[4,4.3],[0,6.2]],6,8.35,stone);
      prism([[-3,4.55],[3,4.55],[0,5.85]],8.35,8.4,fired);
      // Clock in a raised central parapet.
      box(0,10.5,5.76,4,3.2,1.3,fired);
      rod([0,11,6.4],[0,11,6.64],1.27,cream,0,16);
      beam([0,11,6.7],[.61,11.53,6.7],.13,.12,soot);
      beam([0,11,6.7],[-.96,11.2,6.7],.11,.1,soot);
      box(0,.22,7.28,8,.49,3.7,stone);
    }
  }
  node('allotments');
  for(const x of [-6,0,6]){
    for(let i=0;i<5;i++){
      const z=-3+i*1.75;
      box(x,.18,z,5.35,.43,1.52,0x604737);
      for(const s of sides) box(x,.51,z+s*.32,4.7,.38,.38,[0x566035,0x748148,0x465533][(i+x+6)%3]);
    }
    box(x,1.19,6,3.4,2.48,2.9,x?oak:green);
    roof(3.75,3.38,2.42,.87,6,x,iron);
    box(x-.71,1.26,7.47,1.1,2.18,.11,soot);
    post(x+2.13,6,0,1.36,.49,iron);
  }
  for(const s of sides) box(0,.53,s*8,18,1.2,.24,oak);
  node('gas_lamp');
  post(0,0,0,1,.23,iron);
  post(0,0,1,4.2,.11,green,.7);
  rod([0,4.2,0],[0,4.91,0],.27,0xffde94,4,4,1.55);
  post(0,0,4.91,5.22,.5,iron,.1,4);
}

function quay(){
  node('quay_wall');
  box(0,1.13,0,3.8,3.2,12,0x645752);
  box(0,2.76,0,4.1,.42,12,0x928471);
  for(const z of [-4,0,4]){
    box(1.96,1.4,z,.49,3.25,.46,oak);
    post(1.1,z,2.9,3.66,.23,iron);
    post(1.1,z,3.62,3.8,.36,iron);
  }
  // place sinks 15 cm below the bed. In the middle of the 2.4 m channel
  // the waterline is at local y=2.20 (the water sheet drops another 3 cm).
  for(const coal of [true,false]){
    node(coal?'coal_lighter':'steel_lighter');
    prism([[0,-11],[0,11],[3,15],[3,-15]],-2.65,2.65,soot,0,'x');
    box(0,3,0,5.42,.31,29.9,coal?rust:green);
    for(const s of sides){
      box(s*2.53,3.47,0,.26,.86,21,iron);
      box(0,3.47,s*10.43,5,.86,.25,iron);
      post(s*2,13,3,3.8,.18,iron);
    }
    if(coal) for(const z of [-7,-2,3,7]) post(0,z,3.1,4.66,2.6,soot,.42);
    else for(let i=-2;i<=2;i++) box(i*.87,3.49,0,.7,.8,19,slate,1);
    box(0,4.12,-12.3,4.38,2,3.55,cream);
    box(0,4.63,-12.3,4.41,.63,3.59,glass,2);
    box(0,5.25,-12.3,4.76,.31,4,green);
    post(1,-12,5.31,6.74,.23,soot);
    post(0,12,3,6.7,.1,oak);
  }
  node('quay_stock');
  // Narrow racks on a steep bank. Timber on one side, steel on the other.
  for(const z of [-4,0,4]) box(0,.27,z,1.94,1.52,.6,soot);
  for(const s of sides) for(let i=0;i<5;i++){
    box(s*.48,1.2+i*.36,0,.88,.32,11-i*.22,s<0?slate:i%2?oak:stone);
    if(s<0) box(-.48,1.34+i*.36,0,.97,.08,11-i*.22,iron);
  }
}
function works(){
  for(const [name,c] of [['ore',rust],['coal',soot],['limestone',0xafa28b]]){
    node(name);
    post(-2,0,-.4,5.4,7,c,.22,9);
    post(3.3,1,-.38,3.62,5.4,c,.27,7);
  }
  node('scrap');
  post(0,0,-.4,2.2,4,iron,.6,7);
  for(let i=0;i<13;i++) box(2*Math.sin(i),1.4+i*.13,1.9*Math.cos(i),.75,.58,5,i%2?rust:slate,0,[.24,i,.32]);
  node('moulds');
  for(const x of [-2,0,2]) for(const z of [-1,1]){
    post(x,z,0,2.8,.96,iron,.83,6);
    post(x,z,2.79,2.84,.57,soot,1,6);
  }
  for(const c of [brick,green]){
    node(c===brick?'brick_hut':'board_hut');
    box(0,1.66,0,5.8,3.51,4,c);
    roof(6.3,4.55,3.4,1.24);
    box(-1.5,1.45,2,1.34,2.92,.17,oak);
    sash(1.1,2,2.03,1.8,1.25);
    box(2,4,0,.56,3,.59,fired);
  }
  // A panel of the works' boundary wall, 6 m along +Z: the engine sets them round the works' ground (`fence` on a country).
  node('works_wall');
  box(0,1,0,.34,2.8,6.06,brick);
  box(0,2.45,0,.48,.12,6.06,stone);
  box(0,1.1,-3,.58,3.1,.58,fired);
  box(0,2.7,-3,.7,.14,.7,stone);
  node('water_column');
  post(0,0,0,1,.64,iron);
  post(0,0,1,5.6,.32,green);
  rod([0,5.35,0],[0,5.35,3],.21,iron,0,8);
  post(0,3,3.86,5.54,.26,soot);
  beam([0,3.4,0],[0,5.25,2.4],.11,.11,rust);
  node('gas_main');
  rod([0,9,-7.6],[0,9,7.6],1.22,slate,1,12);
  for(const z of [-6,6]) rod([0,9,z],[0,9,z+.31],1.36,rust,1,12);
  for(const s of sides){
    box(s*1.65,4,0,.45,8.2,.52,iron,1);
    beam([s*1.65,.4,0],[-s*1.65,7.7,0],.25,.25,rust,1);
  }
  box(0,7.73,0,4,.51,.85,iron,1);
  node('pylon');
  // A narrow masonry pedestal seats the braced tower on rolling ground.
  post(0,0,-.48,2,1.45,0x82786a,.9);
  const leg=(s,t,y)=>[s*(3.5-y*.115),y+3,t*(3.5-y*.115)];
  for(const s of sides) for(const t of sides)
    beam([0,1.5,0],leg(s,t,.25),.64,.64,iron);
  for(const s of sides) for(const t of sides){
    beam(leg(s,t,-.25),leg(s,t,28),.33,.33,iron);
    for(let y=0;y<28;y+=7){
      beam(leg(s,t,y+.15),leg(-s,t,y+7),.14,.14,slate);
      beam(leg(s,t,y+.15),leg(s,-t,y+7),.14,.14,slate);
    }
  }
  for(const y of [20,25,29]){
    box(0,y,0,13,.36,.53,iron);
    for(const s of sides){
      beam([s*6.4,y,0],[0,y+2,0],.25,.25,iron);
      post(s*6,0,y-1.8,y,.25,stone,1,5);
    }
  }
}
function country(){
  // Two irregular rings of facets, no hidden bottom faces inside the trunk.
  for(let i=0;i<3;i++){
    node(['thorn','elm','pollard'][i]);
    const h=[5,9,6][i],r=[3.2,3.45,4.1][i],c=[0x4d5938,0x455538,0x56613c][i];
    post(0,0,-.4,h,.39,0x493e35,.55,5);
    rod([0,h-3,0],[r*.62,h+.4,0],.26,oak,0,5,.55);
    post(r*.68,.5,h-1.54,h+1.56,r*.62,0x515f36,.46,5);
    const rim=j=>[r*Math.cos(j*pi/3),h+.62*Math.cos(2*j+i),r*Math.sin(j*pi/3)];
    for(let j=0;j<6;j++){
      face([rim(j),[.72,h+r*(i===1?1.76:1),-.26],rim(j+1)],c);
      face([rim(j+1),[0,h-2.6,0],rim(j)],0x39452d);
    }
  }
  for(const i of [0,1]){
    node(i?'briar':'gorse');
    post(-.7,0,-.35,1.6+i,1.8,i?0x4a502f:0x6f6b37,.43,5);
    post(1,0,-.32,1.35,1.4,0x46502f,.36,5);
  }
  node('farmstead');
  box(-6,3,0,11,6.4,8,cream);
  roof(11.7,8.7,6.2,2.8,0,-6);
  stack(-10,8.9,0);
  for(const x of [-9,-6,-3]) sash(x,4.59,4.02);
  box(-6,1.41,4,1.54,2.94,.3,green);
  box(7,2.4,-2,10,5.2,14,oak);
  prism([[1.5,5],[12.5,5],[7,9]],-9.4,5.4,fired);
  box(7,2.45,5,5,5,.3,soot);
  node('spoil_tip');
  post(-5,0,-.46,18,22,0x504940,.24,11);
  post(9,2,-.46,13,18,0x403d39,.35,9);
  post(-7,-3,12,19,8,0x655744,.4,7);
  node('telegraph');
  box(0,4,0,.26,8.4,.26,oak);
  for(const y of [6.8,7.9]){
    box(0,y,0,3.25,.16,.19,soot);
    for(const x of [-1.4,-.64,.64,1.4]) box(x,y+.22,0,.18,.32,.18,cream);
  }
}

// --- people ---------------------------------------------------------------------
// Plain figures of a few boxes each, to be seen from a passing train, not looked in the eye.
const skin=0xc49a7c,serge=0x2f3238,cord=0x5a4a3a,drab=0x6b6557;
function person(x,z,{coat=serge,legs=0x35353a,hat=soot,skirt=0,h=1.72,brim=.27}={}){
  const k=h/1.72;
  if(skirt) post(x,z,0,.98*k,.36,skirt,.42,6);
  else for(const s of sides) box(x+s*.1,.44*k,z,.15,.88*k,.18,legs);
  box(x,1.16*k,z,.42,.6*k,.24,coat);
  for(const s of sides) box(x+s*.27,1.12*k,z,.11,.58*k,.14,coat);
  box(x,1.57*k,z,.2,.24*k,.21,skin);
  box(x,1.71*k,z,brim,.07,brim+.02,hat);
  box(x,1.76*k,z,.2,.1,.21,hat);
}
function cartWheel(x,y,z,r){
  rod([x-.05,y,z],[x+.05,y,z],r,oak,0,10);
  rod([x-.07,y,z],[x+.07,y,z],r*.2,iron,0,6);
}
function people(){
  node('workman');
  person(0,0,{coat:cord,hat:drab});
  rod([.36,0,.1],[.3,1.5,.1],.025,oak,0,5);
  box(.37,.12,.1,.24,.26,.03,iron,1);
  node('workmen');
  person(-.7,0,{coat:serge,hat:drab});
  person(.75,.35,{coat:cord,legs:cord,hat:soot,h:1.66});
  person(.1,1.5,{coat:drab,hat:serge,h:1.78});
  // A brazier of pierced iron on three legs between them.
  post(0,.55,.35,.95,.28,iron,1.15,7);
  for(let i=0;i<3;i++) rod([.2*Math.cos(i*2.1),.4,.55+.2*Math.sin(i*2.1)],[.3*Math.cos(i*2.1),0,.55+.3*Math.sin(i*2.1)],.025,iron,1,4);
  node('foreman');
  person(0,0,{coat:soot,hat:soot,brim:.34,h:1.76});
  box(.3,1.1,.16,.26,.34,.03,cream);
  node('handcart');
  box(0,.75,0,1,.12,1.7,oak);
  for(const s of sides){
    box(s*.5,.95,0,.06,.4,1.7,oak);
    cartWheel(s*.6,.5,0,.5);
    beam([s*.42,.8,.85],[s*.42,.95,1.9],.06,.06,oak);
  }
  box(0,1.05,-.2,.8,.5,.9,rust);
  person(.1,2.3,{coat:cord,hat:drab});
  node('dray');
  // A heavy horse in the shafts of a flat dray loaded with casks.
  const bay=0x5b3d2a;
  box(0,1.38,2.9,.62,.7,1.9,bay);
  for(const s of sides) for(const z of [2.2,3.6]) box(s*.2,.52,z,.17,1.04,.2,bay);
  for(const s of sides) for(const z of [2.2,3.6]) box(s*.2,.08,z,.22,.16,.26,cream);
  beam([0,1.5,3.75],[0,2.2,4.35],.34,.5,bay);
  box(0,2.2,4.6,.28,.32,.66,bay);
  box(0,1.2,1.85,.1,.75,.1,soot);
  for(const s of sides) beam([s*.48,1.15,3.7],[s*.48,1.2,1.2],.07,.07,oak);
  box(0,1.2,-.6,1.7,.14,3.6,oak);
  for(const s of sides){
    box(s*.85,1.42,-.6,.07,.3,3.6,green);
    cartWheel(s*.98,.68,-1.5,.68);
    cartWheel(s*.98,.52,.55,.52);
  }
  for(const [x,z] of [[-.4,-1.8],[.4,-1.8],[-.4,-.85],[.4,-.85],[0,-1.3]])
    rod([x,x?1.27:1.95,z],[x,x?1.95:2.6,z],.33,x?oak:0x6b4a31,0,8,.86);
  person(.45,.7,{coat:drab,hat:soot,h:1.5});
  node('townsfolk');
  person(-.4,0,{coat:0x4b3b45,skirt:0x4b3b45,hat:0x2d2a2c,brim:.36});
  person(.35,.15,{coat:0x6f7a86,skirt:0x8a8f97,hat:cream,h:1.18,brim:.3});
  node('neighbours');
  person(-.45,0,{coat:0x3f4a3c,skirt:0x55604a,hat:0x2d2a2c,brim:.3,h:1.64});
  person(.5,.2,{coat:0x5e4335,skirt:0x3a3230,hat:cream,brim:.3,h:1.6});
  box(.86,.75,.2,.3,.24,.4,0x9a7b4f);
  node('pitmen');
  person(-.5,0,{coat:serge,hat:drab});
  person(.3,.4,{coat:cord,hat:drab,h:1.68});
  person(1.2,0,{coat:soot,hat:serge,h:1.74});
}

// --- conveyors ---------------------------------------------------------------------
// Covered belts between the plant: coal from the bunker's own short belt up to the coke
// ovens' coal tower, coke from the ovens over the high line to a junction house by the ore
// bunkers, and a stock gallery from there along the foot of the furnaces' skip hoists.
// Each is one prop made to measure (its length and rise come from where its ends stand), so
// it is built here from the compiled line, and the generator fails if a leg would stand
// within 5 m of a track or the gallery pass less than 6 m over one.
const belts=[];
// A gallery from the origin along +Z: `run` m on the plan, from y0 up to y1, on a bent at each of `bents`.
function gallery(run,y0,y1,bents,house){
  const len=Math.hypot(run,y1-y0),c=run/len,sn=(y1-y0)/len;
  const at=(z,lift=0)=>[0,y0+(y1-y0)*z/run+lift*c,z-lift*sn];
  beam(at(0),at(run),2.6,2.3,0x6d6f68,1);
  beam(at(-.3,1.22),at(run+.3,1.22),3.1,.16,slate,1);
  for(const s of sides) beam(at(0,-1.2).map((v,i)=>i?v:s*1.05),at(run,-1.2).map((v,i)=>i?v:s*1.05),.3,.36,iron,1);
  for(let z=4;z<run-4;z+=7) beam(at(z,.3),at(z+1.5,.3),2.66,.62,glass,2);
  for(let z=0;z<=run;z+=14) beam(at(Math.max(.2,z-.17)),at(Math.min(run-.2,z+.17)),2.76,2.46,rust,1);
  for(const z of bents){
    const y=at(z,-1.35)[1],out=1.05+y*.09;
    for(const s of sides){
      beam([s*1.05,y,z],[s*out,0,z],.38,.38,iron,1);
      box(s*out,.22,z,1.2,.44,1.2,0x82786a);
      if(y>7) for(let h=0;h<y-3;h+=7){
        const a=h/y,b=Math.min(1,(h+7)/y),w=k=>1.05+(out-1.05)*(1-k);
        beam([s*w(a),y*a,z],[-s*w(b),y*b,z],.15,.15,rust,1);
      }
    }
    box(0,y,z,2.5,.3,.5,iron,1);
  }
  // A long span (over a track that the legs must keep clear of) is hung from a truss above the roof.
  [0,...bents,run].forEach((z,i,all)=>{
    const a=all[i-1];
    if(!i||z-a<22) return;
    const n=Math.round((z-a)/5),p=(k,s,top)=>at(a+(z-a)*k/n,top?4:1.2).map((v,j)=>j?v:s*1.5);
    for(const s of sides){
      beam(p(1,s,1),p(n-1,s,1),.3,.3,iron,1);
      for(let k=0;k<n;k++) beam(p(k,s,k%2),p(k+1,s,(k+1)%2),.22,.22,k&&k<n-1?rust:iron,1);
    }
    for(let k=1;k<n;k+=2) beam(p(k,-1,1),p(k,1,1),.2,.2,iron,1);
  });
  if(house){
    box(0,(y0+2.2)/2,0,4.6,y0+2.2,5.2,brick);
    roof(5.1,5.8,y0+2.2,1.3);
    sash(0,y0-.2,2.63,1.6,1.3);
  }
}
function conveyors(net){
  const track=[];
  for(const g of net.segments) for(let i=0,n=Math.ceil(g.len/1.5);i<=n;i++){const p=pose(g,g.len*i/n,{});track.push([p.x,p.y,p.h]);}
  // A frame at a place on the line: (along, left) in metres to a spot on the plan.
  const frame=(near,along)=>{
    const l=locate(net,near,along),p=pose(l.seg,l.d,{}),th=p.th+(l.dir<0?pi:0);
    return (z,x)=>[p.x+z*Math.cos(th)-x*Math.sin(th),p.y+z*Math.sin(th)+x*Math.cos(th)];
  };
  // The same spot as the scene places a prop: metres along from the label and out to the right.
  const spot=(near,[x,y])=>{
    let a=0,best=1e9,l,p,th;
    for(let t=-320;t<=320;t+=2){l=locate(net,near,t);p=pose(l.seg,l.d,{});const d=Math.hypot(p.x-x,p.y-y);if(d<best){best=d;a=t;}}
    for(let i=0;i<8;i++){l=locate(net,near,a);p=pose(l.seg,l.d,{});th=p.th+(l.dir<0?pi:0);a+=(x-p.x)*Math.cos(th)+(y-p.y)*Math.sin(th);}
    l=locate(net,near,a);p=pose(l.seg,l.d,{});th=p.th+(l.dir<0?pi:0);
    const off=(x-p.x)*Math.sin(th)-(y-p.y)*Math.cos(th);
    assert(Math.hypot(p.x+off*Math.sin(th)-x,p.y-off*Math.cos(th)-y)<.05,'no place beside '+near+' for a belt');
    return {alongM:+a.toFixed(2),offsetM:+off.toFixed(2),th};
  };
  const run=(name,near,A,B,y0,y1,{house=false,more}={})=>{
    const L=Math.hypot(B[0]-A[0],B[1]-A[1]),phi=Math.atan2(B[1]-A[1],B[0]-A[0]);
    const on=(z,x=0)=>[A[0]+z*Math.cos(phi)-x*Math.sin(phi),A[1]+z*Math.sin(phi)+x*Math.cos(phi)];
    const clear=(q,ground,raised)=>track.every(t=>Math.hypot(t[0]-q[0],t[1]-q[1])>=(t[2]>1?raised:ground));
    const bents=[];
    // A leg about every 13 m, wherever both feet are clear of the tracks: the furthest such place within reach of the last.
    const free=z=>{const y=y0+(y1-y0)*z/L-1.35,out=1.05+y*.09;return [-out,0,out].every(x=>clear(on(z,x),5,4));};
    for(let last=-4;;){
      let z=Math.min(last+13,L-5);
      while(z>last+5&&!free(z)) z--;
      if(z<=last+5){z=last+14;while(z<L-5&&!free(z)) z++;}
      if(z>=L-5&&(z<=last+5||!free(z))) break;
      bents.push(+z.toFixed(2));last=z;
      if(z>=L-5.5) break;
    }
    if(process.env.STEEL_DRAFT) console.warn(name,L.toFixed(1),bents.join(' '));
    [0,...bents,L].forEach((z,i,all)=>assert(!i||z-all[i-1]<=46,name+': '+(z-all[i-1]).toFixed(0)+' m between legs'));
    for(let z=0;z<=L;z+=1){
      const q=on(z),under=y0+(y1-y0)*z/L-1.4;
      for(const t of track) if(Math.hypot(t[0]-q[0],t[1]-q[1])<3.2) assert(under-t[2]>=6,name+' is '+(under-t[2]).toFixed(1)+' m over the rails at '+z+' m');
    }
    node(name);
    gallery(L,y0,y1,bents,house);
    more?.(L);
    const {alongM,offsetM,th}=spot(near,A);
    belts.push({prop:name,near,alongM,offsetM,turnDeg:+((phi-th)*180/pi).toFixed(3),scale:1});
  };
  const ovens=frame('coalBunker',0),bank=frame('castHouse',60);
  // The junction house: 14 m outside the furnaces' middle line, just beyond the last ore bin.
  const house=bank(105,-39);
  node('belt_house');
  box(0,12.5,0,6.4,25,6.4,brick);
  roof(7,7,25,1.7);
  for(const y of [8,15,21]) for(const z of [-3.22,3.22]) sash(0,y,z,1.5,1.7);
  box(0,.3,0,7.4,.6,7.4,0x82786a);
  belts.push({prop:'belt_house',near:'castHouse',...(({alongM,offsetM})=>({alongM,offsetM}))(spot('castHouse',house)),turnDeg:0,scale:1});
  run('belt_coal','coalBunker',ovens(0,14.6),ovens(-58,38),5.9,35.2,{house:true});
  run('belt_coke','coalBunker',ovens(76,33),house,5,20,{house:true});
  // The stock gallery, level, with a chute down to the foot of each furnace's skip hoist.
  run('belt_stock','castHouse',house,bank(-86,-39),6.2,6.2,{more(){
    for(const z of [75,131,187]){
      beam([-1.2,5.6,z],[-7.6,1.7,z],1.5,1.3,0x6d6f68,1);
      box(-8,1.1,z,2.6,2.2,3,iron,1);
    }
  }});
}

export function buildProps(net){
  town();
  quay();
  works();
  country();
  people();
  conveyors(net);
}

// All authored distances below are metres from the named label. The street
// spaces are the exposed setts between the houses. Follow the fork from the
// station past the pub, then between the chapel and the institute.
export function rules(net){
  const place=[],strung=[];
  const put=(prop,near,alongM,offsetM,turnDeg,scale=1)=>
    place.push({prop,near,alongM,offsetM,turnDeg,scale});
  for(const [prop,a,b,turn] of [
    ['terrace_5',-47,40,102],['corner_pub',-13,39,74],['terrace_7',26,41,83],
    ['terrace_4',59,61,133],['terrace_7',-51,72,-82],['terrace_4',-17,69,-104],
    ['institute',18,75,98],['terrace_5',55,98,-44],
    ['terrace_5',-61,102,119],['chapel',-28,103,62],['terrace_4',4,107,-77],
    ['terrace_4',31,116,115],['terrace_5',-39,131,-98],['terrace_7',1,136,84],
    ['allotments',-70,124,18],['allotments',32,138,-13],['allotments',79,85,28]
  ]) put(prop,'town',a,b,turn);
  for(const [a,b] of [[-62,53],[-31,51],[-4,55],[18,56],[46,54],[-34,88],
    [-4,87],[34,94],[-46,112],[-12,120],[17,123]]) put('gas_lamp','town',a,b,0);

  // The straight reach runs parallel to the wharf, 84.94 m to its left.
  for(let i=0;i<11;i++) put('quay_wall','wharf',-12+i*12,-70,0);
  put('coal_lighter','wharf',12,-79,0);
  put('steel_lighter','wharf',67,-79,180);
  for(const [a,b,t] of [[-24,-36,1],[2,-39,-2],[27,-35,2]]) put('quay_stock','wharf',a,b,t);

  // Stop short of the cast-house road. No pipe crosses the loading gauge.
  for(let i=0;i<5;i++) put('gas_main','castHouse',-41.2+i*13.5,-54+i*6.54,-25.85);
  // Power Stage points north. Run south-east from the transformer yard
  // towards the mills, leaving a gap at each crossing of the railway.
  for(let i=0;i<17;i++){
    const alongM=114-39*i,offsetM=-34+92*i;
    const {seg,d}=locate(net,'powerStage',alongM),p=pose(seg,d);
    const x=p.x+offsetM*Math.sin(p.th),y=p.y-offsetM*Math.cos(p.th);
    if(net.segments.every(g=>Math.hypot(g.x-x,g.y-y)>g.len+21))
      {put('pylon','powerStage',alongM,offsetM,-112.97);strung.push({near:'powerStage',alongM,offsetM,turnDeg:-112.97});}
  }
  // People: a few in the streets of the town, a dray outside the pub, men at the mines' tips.
  for(const [prop,a,b,t] of [['townsfolk',-58,55,40],['neighbours',-29,53,-70],['pitmen',-1,57,160],['townsfolk',21,58,-130],
    ['dray',-14,50,84],['neighbours',-32,90,15],['pitmen',36,92,-100],['townsfolk',-10,118,60],['neighbours',19,121,-20],['handcart',-44,110,119],
    ['townsfolk',48,56,200],['pitmen',-64,100,30]]) put(prop,'town',a,b,t);
  for(const [near,a,b,t] of [['oreMine',6,-40,20],['coalMine',10,42,-140],['wharf',30,-52,75],['mills',10,-22,-80],['halt',4,9,180]]) put('pitmen',near,a,b,t);
  put('dray','wharf',60,-48,-95);
  // Men where the work is: beside the roads the trains stand on (the scatter below strews more, thinly).
  const gangs=['workmen','workman','foreman','workmen','handcart','workman'];
  let k=0;
  for(const [near,side,from,to] of [['castHouse',-7,-10,170],['steelShop',-8,-60,60],['slagRoad',-7,-30,60],['mills',7,-40,50],
    ['wharf',-9,-30,60],['coalBunker',-22,-30,60],['oreBunkers',14,-20,40],['powerStage',7,-30,40],['oreMine',7,-30,30],['coalMine',-7,-30,30]])
    for(let a=from;a<=to;a+=27,k++) put(gangs[k%gangs.length],near,a+(k*7)%9,side+(k*5)%4*Math.sign(side),(k*67)%360);
  place.push(...belts);
  put('spoil_tip','oreMine',-10,78,27);
  put('spoil_tip','coalMine',-6,-80,-32);
  put('farmstead','town',-290,150,43);
  put('farmstead','oreMine',150,170,-54);

  const scatter=[];
  function strew(props,count,near,far,scale,on='works',clump=.3){
    scatter.push({props,count,scale,fromTrackM:[near,far],on,clump});
  }
  strew(['ore','coal','limestone'],42,26,155,[.75,1.28]);
  strew(['scrap','moulds'],22,21,115,[.85,1.12]);
  strew(['brick_hut','board_hut'],10,20,49,[.91,1.09]);
  strew(['water_column'],7,17,26,[.94,1.04]);
  strew(['workman','workmen','foreman','workman','handcart'],130,9,60,[.96,1.05],'works',.45);
  strew(['thorn','elm','pollard'],510,20,320,[.65,1.38],'grass',.72);
  strew(['briar','gorse'],255,17,160,[.68,1.4],'grass',.6);
  // Six conductors on the pylons' insulators (see pylon(): posts hang 1.8 m at 6 m out on arms at 20, 25 and 29 m).
  const wires=[{towers:strung,fixings:[20,25,29].flatMap(y=>[[-6,y-1.95],[6,y-1.95]]),sagAt100M:2.6}];
  return {scatter,along:[{prop:'telegraph',everyM:76,offsetM:15,side:'left'}],place,wires};
}
