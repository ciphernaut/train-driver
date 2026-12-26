// Sedgeby Market. Enter at +Z, with the long market roof across the far end.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {box, beam, rod, prism, face, ball, sides, pi, save} from './pack.mjs';
import {column, iron, brick, stone, black, glass, ochre, plate} from './plant-parts.mjs';

const cream=0xf3e5c3, lime=0xe1d7bc, ashlar=0xc1b5a0, gold=0xe2b454, slate=0x434b58,
  tile=0x954635, oak=0x986139, dark=0x442f25, pine=0xbd8851, green=0x225446,
  blue=0x294768, wine=0x782f38, red=0xbf3627, sage=0x698557, teal=0x327173;
const road=.06, walk=.22, front=8.1;
box(0,-.17,0,44,.46,98,0x867b70);
// Dressed kerbs and gutter courses down either side of the 11 m carriageway.
for(const s of sides){
  box(s*6.86,.13,12,2.56,.18,70,0xb4a997);
  box(s*5.31,.06,12,.38,.018,70,0x675f59);
  for(let i=0;i<50;i++) box(s*5.54,.14,-22.3+i*1.4,.2,.17,1.38, i%3?0x999183:ashlar);
  for(let i=0;i<175;i++){
    const z=-22.8+.4*i, x=s*5.31;
    face([[x-.17,.073,z-.18],[x-.17,.073,z+.18],[x+.17,.073,z+.18],[x+.17,.073,z-.18]],
      [0x95897a,0x81796e,0x736d66][i%3]);
  }
  // Walls of the delivery yards, open opposite the carriage passage.
  for(const [a,b] of [[-22,-4],[1,46]]){
    box(s*21.5,.72,(a+b)/2,.28,1.4,b-a,brick);
    box(s*21.5,1.47,(a+b)/2,.38,.12,b-a,ashlar);
  }
}

// Small patches of contrasting setts worn pale in the wheel tracks.
for(let i=0;i<22;i++){
  const x=(i%2?1:-1)*(1+(i*13%17)*.19), z=44-i*3.13;
  for(let j=0;j<6;j++){
    const u=x+j%3*.38+(j<3?.18:0), v=z+(j<3?0:.21);
    face([[u,.064,v],[u,.064,v+.19],[u+.36,.064,v+.19],[u+.36,.064,v]],
      [0x95887a,0x81766b,0x8d8277,0x796e63][(i+j)%4]);
  }
}

// A sash painted onto a wall. The outward normal is (nx,0,nz).
function sash(x,y,z,nx,nz,w=1.15,h=1.52){
  function pane(d,u,v,a,b,c,m=0){
    const p=(i,j)=>[x+nx*d+nz*(u+i*a/2), y+v+j*b/2, z+nz*d-nx*(u+i*a/2)];
    face([p(-1,-1),p(1,-1),p(1,1),p(-1,1)],c,m);
  }
  pane(.012,0,0,w+.2,h+.2,cream);
  pane(.025,0,0,w,h,0x435965,2);
  pane(.04,0,0,.05,h,cream);
  pane(.043,0,.1,w,.075,cream);
  box(x+.07*nx,y-h/2-.12,z+.07*nz,nx?.21:w+.35,.13,nz?.21:w+.35,ashlar);
}

function barrel(x,y,z){
  column(x,z,y,y+.45,.31,oak,1.16,8,0);
  column(x,z,y+.45,y+.9,.36,oak,.86,8,0);
  for(const [h,r] of [[.14,.34],[.72,.345]]) column(x,z,y+h,y+h+.065,r,iron,1,8);
}
function crate(x,y,z,c){
  box(x,y+.2,z,.64,.4,.9,pine);
  box(x,y+.4,z,.57,.04,.82,dark);
  for(const s of sides) for(const j of [-1,0,1]){
    const u=x+s*.14, v=z+j*.26;
    const p=i=>[u+.156*Math.cos(i*pi/2),y+.42,v+.156*Math.sin(i*pi/2)];
    for(let i=0;i<4;i++) face([p(i+1),p(i),[u,y+.6,v]],c);
  }
}

function clock(x,y,z,nx,nz,r){
  const point=(d,u=0,v=0)=>[x+r*(nx*d+nz*u),y+r*v,z+r*(nz*d-nx*u)];
  rod(point(0),point(.14),r,gold,3,20);
  rod(point(.14),point(.17),r*.88,cream,0,20);
  for(let i=0;i<12;i++){
    const a=i*pi/6;
    const tick=t=>point(.18,t*Math.cos(a),t*Math.sin(a));
    beam(tick(.67),tick(.81),r*.055,r*.055,black);
  }
  for(const [u,v] of [[-.47,.25],[.32,.59]])
    beam(point(.21),point(.21,u,v),r*.075,r*.075,black);
}

// In the inn bay the arch is open right through, including at the rear.
// Extrude the spandrels separately so the underside follows the stone ring.
function passage(s,z,depth){
  const xs=[s*front,s*(front+depth)].sort((a,b)=>a-b);
  const point=(i,r)=>[2.62+r*Math.sin(i*pi/12),z+r*Math.cos(i*pi/12)];
  for(let i=0;i<12;i++){
    const a=point(i,1.8), b=point(i+1,1.8);
    prism([a,b,[4.6,b[1]],[4.6,a[1]]],...xs,lime,0,'x');
    for(const x of xs)
      prism([a,b,point(i+1,2.06),point(i,2.06)],x-.12,x+.12,i%2?stone:ashlar,0,'x');
  }
  for(const t of sides) for(const x of xs)
    box(x,1.4,z+t*1.93,.26,2.44,.26,stone);
}

function shop(s,z,w,paint,trade,awning,flip){
  // Ground floor wall stands back from the projecting display case.
  const trim=(d,y,u,a,h,b,c,m=0)=>box(s*(front-d),y,z+u,a,h,b,c,m);
  const door=flip*(w/2-1.04), centre=-flip*.82, span=w-2.18;
  trim(.03,1.61,centre,.72,2.82,span,paint);
  trim(.405,1.78,centre,.05,1.98,span-.35,glass,2);
  trim(.48,.75,centre,.23,.13,span,paint);
  for(let i=-1;i<=1;i++) trim(.46,1.78,centre+i*span/4,.1,2.06,.078,cream);
  trim(.46,2.34,centre,.1,.07,span-.25,cream);
  trim(-.27,1.52,door,.12,2.64,1.38,dark);
  trim(-.19,1.47,door,.08,2.49,1.15,paint);
  trim(-.13,1.87,door,.05,1.24,.89,glass,2);
  trim(-.115,.78,door,.085,.67,.87,black);
  trim(-.06,1.17,door+.44,.13,.085,.09,gold,3);
  trim(.02,.27,door,.91,.13,1.46,ashlar);
  for(const t of sides) trim(.04,1.68,t*(w/2-.16),.75,2.96,.3,paint);
  trim(.06,3.16,0,.85,.66,w,paint);
  trim(.501,3.16,0,.04,.5,w-.38,gold,3);
  trim(.528,3.16,0,.03,.405,w-.49,paint);
  trim(.2,3.56,0,.81,.15,w+.04,cream);
  if(awning){
    const count=2*Math.round(span/.95)+1, stripe=span/count;
    for(let i=0;i<count;i++){
      const u=centre-span/2+(i+.5)*stripe, c=i%2?cream:awning;
      trim(1.99,2.28,u,.07,.25,stripe,c);
      box(s*(front-1.19),2.64,z+u,1.71,.065,stripe,c,0,[0,0,s*.31]);
    }
    for(const t of sides){
      const v=z+centre+t*(span/2-.1);
      beam([s*7.68,1.81,v],[s*6.11,2.36,v],.05,.05,iron,1);
    }
  }
  const v=z+centre;
  if(trade==='fruit') for(let i=-1;i<=1;i++) crate(s*7.16,walk,v+i,[red,sage,ochre][i+1]);
  if(trade==='inn'||trade==='wine') for(const t of sides) barrel(s*7.2,walk,v+t*.52);
  if(trade==='tools'){
    trim(.64,2.23,centre,.17,.11,3,oak);
    for(let i=-2;i<=2;i++){
      trim(.73,1.74,centre+i*.59,.07,1,.07,pine);
      trim(.73,1.27,centre+i*.59,.12,i%2?.32:.16,i%2?.24:.46,iron,1);
    }
  }
  if(trade==='barber'){
    const x=s*7.22, a=z+flip*(w/2-.18);
    for(const y of [1.49,2.7]){
      box(s*7.53,y,a,.68,.08,.09,iron,1);
      ball(x,y,a,.165,.16,.165,gold,3,8);
    }
    for(let i=0;i<10;i++) column(x,a,1.55+i*.11,1.66+i*.11,.116,i%2?cream:red,1,8,0);
  }
  if(trade==='watch'){
    trim(.95,4.26,door,2,.1,.1,iron,1);
    trim(1.46,4.07,door,.075,.4,.075,iron,1);
    for(const t of sides) clock(s*6.64,3.59,z+door,0,t,.53);
  }
}

// Width, eaves, wall, joinery, trade, optional canvas. Both rows run from -22 to +46.
const west=[
  [10,9.7,brick,green,'fruit',sage],[8.7,6.9,stone,blue,'watch'],
  [12.3,10,lime,wine,'inn'],[6.5,7.2,0xb26749,teal,'barber'],
  [8,9.4,ashlar,blue,'tools'],[7,6.8,brick,green,'cloth',red],
  [6.5,7.3,lime,wine,'wine'],[9,9.6,0xaf6145,green,'draper',teal]
];
const east=[
  [8,7.2,lime,wine,'cloth',ochre],[7,9.4,0x9a533e,blue,'wine'],
  [9,7.5,0xc9a470,green,'grocer',green],[8,6.8,brick,teal,'fruit',wine],
  [6,9.8,lime,blue,'books'],[9,7.2,stone,wine,'tools'],
  [9,9.5,brick,green,'cloth',blue],[12,10,ashlar,blue,'bank']
];
function terrace(s,row){
  let a=-22;
  row.forEach(([w,h,wall,paint,trade,awning],i)=>{
    const z=a+w/2, depth=9+(i*3+(s+1))%5*.38, x=s*(front+depth/2), rear=s*(front+depth);
    const inn=trade==='inn', bank=trade==='bank', rise=bank?2.1:2.55+(i%3)*.38;
    const roof=(i+(s===1?1:0))%3===1?tile:slate;
    const gap=inn?3.6:0, floor=inn?4.6:3.65;
    box(x,(h+floor)/2,z,depth,h-floor,w,wall);
    box(x+s*.18,(floor+.05)/2,z+gap/2,depth-.36,floor-.05,w-gap,wall);
    shop(s,z+gap/2,w-gap,paint,trade,awning,i%2?1:-1);
    if(inn){
      passage(s,a+1.8,depth);
      box(x,2.32,a-.13,depth,4.54,.26,lime);
      box(x,2.32,a+3.73,depth,4.54,.26,lime);
      box(s*front,3.98,z+1.8,.16,.73,w-gap,lime);
      for(const y of [4.67,7.35,9.87]) box(s*front,y,z,.31,.23,w,dark);
      for(let j=0;j<=4;j++){
        const v=a+j*w/4;
        box(s*front,7.3,v,.27,5.4,.19,dark);
        if(j<4) for(const t of sides)
          beam([s*7.98,7.33,v+1.53],[s*7.98,7.92,v+1.53+t*1.46],.14,.14,dark);
      }
    }
    const bays=Math.round(w/3);
    for(let j=0;j<bays;j++){
      const v=a+(j+.5)*w/bays;
      for(const y of h>9?[inn?6:5.28,h-1.45]:[5.27]){
        sash(s*front,y,v,-s,0,bank?1.52:1.16,bank?1.85:1.47);
        sash(rear,y,v,s,0,1.01,1.29);
      }
      if(j) sash(rear,1.92,v,s,0);
      else if(!inn) box(rear,1.27,v,.14,2.46,1.34,dark);
    }
    if(i===0||i===row.length-1){
      const t=i===0?-1:1;
      for(const y of h>9?[1.93,5.28,h-1.45]:[1.93,5.27])
        for(const u of [-2.85,0,2.85]) sash(x+u,y,z+t*w/2,0,t,1.31);
      sash(x,h+.89,z+t*w/2,0,t,.74,.81);
    }
    prism([[x-depth/2,h],[x+depth/2,h],[x,h+rise]],a,a+w,wall);
    for(const t of sides){
      const e=x+t*(depth/2+.35);
      prism([[x,h+rise],[e,h-.2],[e,h],[x,h+rise+.2]],a,a+w,roof);
      box(e,h-.16,z,.17,.18,w,iron,1);
    }
    box(x,h+rise+.2,z,.26,.16,w,roof);
    const stack=a+w-.76, top=h+rise+1.36;
    box(x,top-1.36,stack,1.26,2.72,.74,brick);
    box(x,top,stack,1.46,.19,.93,stone);
    for(const t of sides) column(x+t*.34,stack,top,top+.64,.18,0xb25d39,.81,7,0);
    if(bank){
      for(let j=0;j<=4;j++){
        const v=a+.31+j*(w-.62)/4;
        box(s*7.56,5.1,v,.46,9.9,.41,ashlar);
        for(const y of [.48,9.62]) box(s*7.56,y,v,.69,.58,.63,cream);
      }
      box(s*7.69,10,z,1.36,.49,w+.5,cream);
      prism([[10.2,a-.19],[10.2,a+w+.19],[12.21,z]],6.99,8.64,ashlar,0,'x');
      for(const t of sides) beam([6.96,10.21,z+t*6.2],[6.96,12.28,z],.32,.24,cream);
      rod([7,10.98,z],[6.89,10.98,z],.55,stone,0,16);
      rod([6.89,10.98,z],[6.83,10.98,z],.38,gold,3,8);
    }
    a+=w;
  });
  assert.equal(a,46);
}
terrace(-1,west);
terrace(1,east);

// Open iron market. The two pitched wings stop at the lantern, leaving
// the clerestory visible from below as well as from the train.
function market(){
  const z=-39.5;
  box(0,.14,z,33,.19,16,ashlar);
  for(const s of sides){
    const edge=z+s*7.6, high=z+s*1.8;
    prism([[5.3,edge],[7.46,high],[7.62,high],[5.46,edge]],-16,16,plate,1,'x');
    box(0,8.12,high,31.8,1.21,.12,glass,2);
    prism([[8.65,z+s*2.13],[9.58,z],[9.71,z],[8.78,z+s*2.13]],-16.1,16.1,glass,2,'x');
    box(0,5.21,z+s*7,31,.36,.28,green,1);
    box(0,5.4,edge,32.2,.18,.21,green,1);
    for(let i=-6;i<=6;i++){
      const x=i*2.5;
      box(x,8.14,high,.12,1.29,.22,green,1);
      beam([x,8.77,z+s*2.13],[x,9.74,z],.11,.13,green,1);
      beam([x,5.49,edge],[x,7.67,high],.1,.13,green,1);
      if(i%2) continue;
      const v=z+s*7;
      column(x,v,.23,5.15,.145,green,.78,8);
      for(const y of [.23,4.75]) column(x,v,y,y+.48,.24,green,1,8);
      for(const t of sides) if(Math.abs(x+t*1.48)<16)
        beam([x,3.95,v],[x+t*1.48,5.11,v],.1,.12,green,1);
      beam([x,4.08,v],[x,5.33,v-s*1.46],.13,.12,green,1);
      beam([x,5.27,v],[x,7.46,high],.14,.17,green,1);
      beam([x,5.25,high],[x,7.55,high],.12,.14,green,1);
      if(s===1) box(x,5.25,z,.18,.18,14,green,1);
    }
  }
  box(0,9.73,z,32.4,.19,.23,green,1);
  for(const s of sides){
    box(s*15.91,8.11,z,.12,1.18,3.6,glass,2);
    box(s*15.91,8.69,z,.2,.16,4.1,green,1);
    for(const x of [-12,-6,0,6,12]){
      const v=z+s*3.35;
      box(x,.71,v,4.29,.96,1.35,oak);
      box(x,1.21,v,4.49,.14,1.52,pine);
      for(let j=-2;j<=2;j++){
        box(x+j*.82,1.4,v,.75,.27,1.23,dark);
        const u=x+j*.82;
        prism([[u-.33,1.53],[u+.33,1.53],[u,1.76]],v-.56,v+.56,
          [sage,ochre,red,stone,green][(j+2+(x+12)/6)%5]);
      }
    }
  }
}
market();

// Four faces beneath a flared copper spire.
function tower(z){
  for(const [y,h,w,c] of [[.2,.3,5,ashlar],[.48,.26,4.32,stone],[.74,.27,3.68,ashlar],
    [4.02,6.32,2.94,brick],[7.13,.38,3.34,cream],[8.66,2.78,3.18,green],[10.08,.28,3.71,gold]])
    box(0,y,z,w,h,w,c);
  for(const s of sides){
    clock(s*1.59,8.66,z,s,0,1.16);
    clock(0,8.66,z+s*1.59,0,s,1.16);
    for(const t of sides) box(s*1.41,4,z+t*1.41,.29,6.23,.29,ashlar);
    box(0,2.2,z+s*1.48,1.21,2.63,.08,dark);
    for(const y of [4.45,5.95]) box(s*1.48,y,z,.1,.93,.47,black);
  }
  for(let i=0;i<4;i++){
    const point=(k,y,r)=>[sides[k===1||k===2?1:0]*r,y,z+sides[k===2||k===3?1:0]*r];
    const j=(i+1)%4;
    face([point(j,10.2,2.1),point(i,10.2,2.1),point(i,11.4,1.18),point(j,11.4,1.18)],teal,1);
    face([point(j,11.4,1.18),point(i,11.4,1.18),[0,15,z]],green,1);
    beam(point(i,11.4,1.18),[0,15,z],.08,.08,teal,1);
  }
  column(0,z,14.88,16.06,.052,gold,1,6,3);
  ball(0,15.24,z,.23,.23,.23,gold,3,8);
}
tower(-27);

function lamp(x,z){
  column(x,z,walk,4.04,.091,green,.62,7);
  column(x,z,walk,.94,.18,green,.74,8);
  column(x,z,3.97,4.13,.24,iron,1,6);
  column(x,z,4.13,4.76,.21,0xffe2a1,1.55,6,4);
  column(x,z,4.76,5.08,.41,green,.15,6);
}
for(const z of [-21,-7,8,23,37,46]) for(const s of sides) lamp(s*5.82,z);
// Pillar box and stone trough with a raised feed end.
column(-6,42,walk,1.48,.31,red,1,12,0);
column(-6,42,walk,.44,.35,black);
column(-6,42,1.48,1.64,.38,red,.68,12,0);
box(-5.69,1.24,42,.045,.085,.36,black);
box(4.67,.47,16,1.07,.82,3.6,ashlar);
box(4.67,.91,16,.9,.08,3.39,0x517378,1);
for(const s of sides){
  box(4.67+s*.5,.97,16,.14,.24,3.6,stone);
  box(4.67,.97,16+s*1.74,1,.24,.13,stone);
}
box(4.67,1.01,17.69,.63,.88,.38,ashlar);
box(4.67,1.28,17.38,.12,.12,.32,iron,1);

// Spoked wheels, with an open tyre made from short iron segments.
function cart(x,z,dray){
  const w=dray?1.65:1.02, l=dray?3.48:1.58, r=dray?.55:.42, y=road+2*r;
  box(x,y,z,w,.16,l,oak);
  for(const s of sides){
    box(x+s*(w/2-.05),y+.24,z,.1,.38,l,pine);
    beam([x+s*.43,y,z+l/2],[x+s*.43,y+.13,z+l/2+2],.09,.09,oak);
  }
  box(x,y+.24,z-l/2,w,.38,.1,pine);
  for(const v of dray?[z-1.08,z+1.08]:[z]){
    box(x,road+r,v,w+.47,.13,.13,iron,1);
    for(const s of sides){
      const u=x+s*(w/2+.14);
      const rim=i=>[u,road+r+r*Math.sin(i*pi/8),v+r*Math.cos(i*pi/8)];
      for(let i=0;i<16;i++) beam(rim(i),rim(i+1),.095,.064,iron,1);
      for(let i=0;i<8;i+=2) beam(rim(i),rim(i+8),.065,.064,oak);
    }
  }
  if(dray) for(const s of sides) for(let i=-1;i<=1;i++) barrel(x+s*.36,y+.08,z+i*.94);
  else crate(x,y+.08,z,ochre);
}
cart(-3.94,3,true);
cart(4.14,29,false);
cart(-11,-26,false);
for(const [x,z,c] of [[-16,-26,red],[10,-26,green],[16,-26,ochre],[-3.95,-15,blue]]){
  box(x,.56,z,3.1,1,1.53,oak);
  for(const s of sides) for(const t of sides) box(x+s*1.5,1.43,z+t*.73,.085,2.74,.085,dark);
  for(let j=-3;j<=3;j++){
    const u=x+j*.5;
    prism([[2.68,z-1.17],[3.32,z],[2.68,z+1.17]],u-.25,u+.25,j%2?c:cream,0,'x');
    for(const s of sides) box(u,2.59,z+s*1.14,.5,.21,.06,j%2?c:cream);
  }
  for(let j=-1;j<=1;j++) crate(x+j*.91,1.06,z,[sage,red,ochre][j+1]);
}

// finish() assumes min Y == 0. save() allows a buried footing and checks the
// reloaded GLB against extentM, as well as checking the mesh and file budgets.
const id='plant-market-street';
await save(id,'Sedgeby Market',
  'Two facing shop terraces with a bank and coaching arch, carts and stalls on setts, a clock tower and an open iron market hall with a glazed lantern.',
  {prop:true,moving:[],smoke:[],vents:[]});
const {prop}=JSON.parse(readFileSync(new URL('../packs/'+id+'/manifest.json',import.meta.url)));
assert.deepEqual(prop.extentM,{min:[-22,-.4,-49],max:[22,prop.heightM,49]});
assert(prop.widthM===44 && prop.lengthM===98 && prop.heightM<=24);
