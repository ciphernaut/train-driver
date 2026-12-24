// Original scenery library. All colour changes are vertex colours on one matte finish.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Worker, isMainThread } from 'node:worker_threads';
import { once } from 'node:events';
import { Box3, IcosahedronGeometry, Vector3 } from 'three';
import { DEFAULT_LAYOUT, compile, locate, pose } from '../src/layout.js';
import { node, box, prism, rod, beam, face, sides, pi, save } from './pack.mjs';

const id='scene-ashby-vale';
const input='Gentle English-style farming countryside in early summer for a steam railway to run through: rolling green hills, a patchwork of hay, pasture and crop fields divided by hedgerows, scattered broadleaf woods and a few dark conifer plantations on the hilltops, lone field trees, lineside wooden post-and-rail fencing and telegraph poles beside the track, a stone farmhouse with a barn and a couple of haystacks, a small group of cottages and a church with a short tower near one station, a few grazing sheep and cows, a windmill on a rise, dry-stone wall sections. '+
  'A quiet English lake and a farm pond in early summer, and broadleaf-and-conifer woodland beside a steam railway. At the water’s edge: clumps of reeds and bulrushes, a short weathered wooden jetty, a willow leaning over the water. On the water: a small wooden rowing boat at rest, a few ducks, a pair of swans, lily pads. In the woods: fallen logs, tree stumps, ferns and bracken, a stack of cut timber.';
const {runs,stops,fast,rejoin}=DEFAULT_LAYOUT;
const layout={runs,stops,fast,rejoin};
const net=compile(layout);
assert(!net.open.length&&!net.misses.length);
assert.equal(net.labels.start.at.seg,net.segments[0]);
const stopBounds=stops.map(({id,at,type})=>{
  assert(net.labels[at],at);
  const {seg,d,dir}=locate(net,at);
  const pack=JSON.parse(readFileSync(new URL('../packs/'+id+'/manifest.json',import.meta.url)));
  assert.equal(pack.kind,'stop');
  assert.equal(pack.stop.type,type);
  if(type==='station'){
    // Check the contiguous straight for 70 m either side of the stop centre.
    for(const sign of sides){
      let s=seg,room=sign>0?s.len-d:d;
      assert.equal(s.k,0);
      let end=sign>0?1:0;
      while(room<70){
        const next=s.ends[end][0];
        s=next.seg;
        assert.equal(s.k,0,at);
        end=1-next.end;
        room+=s.len;
      }
    }
  }
  return {...pose(seg,d),dir,...pack.stop.extentM};
});

const terrain={reliefM:24,grass:'#78a45b',fields:['#cbbb68','#92b45a','#9da84e','#729949','#d3bb73','#abb961'],fieldSizeM:118,
  lakes:[{near:'thornfield',alongM:-140,offsetM:230,radiusM:120},{near:'ashby',alongM:420,offsetM:-150,radiusM:42}],
  forests:[{near:'thornfield',alongM:330,offsetM:-290,radiusM:200},{near:'millbrook',alongM:-80,offsetM:-300,radiusM:170}]};
const leaves=['oak','ash','beech'];
function scatter(props,count,fromTrackM,clump,scale,on){
  return {props,count,fromTrackM,clump,scale,on};
}
// Append these after the existing scatter so its seeded placements stay the same.
const watersideAndFloor=[
  // With this many clumps the next seeded spot straddles the pond's bank.
  scatter(['reeds','bulrushes'],215,[20,900],0,[.8,1.35],'shore'),
  scatter(['jetty'],1,[20,900],0,[1,1],'shore'),
  scatter(['willow'],7,[20,900],0,[.85,1.25],'shore'),
  scatter(['rowing_boat'],1,[20,900],0,[1,1],'water'),
  scatter(['duck','drake'],8,[20,900],0,[.9,1.15],'water'),
  scatter(['swan_pair'],1,[20,900],0,[1,1],'water'),
  scatter(['lilies','lilies_bloom'],60,[20,900],0,[.8,1.4],'water'),
  scatter(['fallen_log'],54,[20,900],0,[.9,1.4],'forest'),
  scatter(['stump'],74,[20,900],0,[.8,1.35],'forest'),
  scatter(['fern','bracken'],440,[20,900],0,[.8,1.5],'forest'),
  scatter(['timber_stack'],4,[20,900],0,[.9,1.1],'forest'),
];
const rules=[
  scatter(leaves,1300,[25,840],.94,[.75,1.32],'grass'),
  scatter(['spruce','fir'],600,[125,865],1,[.8,1.42],'grass'),
  scatter(leaves,1500,[20,900],0,[1,1.6],'forest'),
  scatter(['spruce','fir'],450,[20,900],0,[1,1.7],'forest'),
  scatter(['hazel','thorn'],500,[20,900],0,[.8,1.5],'forest'),
  scatter(leaves,135,[18,240],0,[.8,1.23],'fields'),
  scatter(['hazel','thorn'],500,[13,275],.45,[.65,1.4],'any'),
  scatter(['wall','wall_old'],62,[20,160],.22,[.87,1.08],'fields'),
  scatter(['haystack','hayrick'],34,[26,120],.76,[.8,1.12],'fields'),
  scatter(['sheep','ewe'],60,[18,78],.94,[.87,1.07],'fields'),
  scatter(['cow','heifer'],32,[20,85],.91,[.92,1.08],'fields'),
  ...watersideAndFloor,
];
const along=[
  {prop:'fence_panel',everyM:3,offsetM:5.2,side:'both'},
  {prop:'telegraph_pole',everyM:48,offsetM:7.6,side:'left'},
];
const place=[];
function put(near,prop,alongM,offsetM,turnDeg){
  place.push({prop,near,alongM,offsetM,turnDeg});
}
// +90 turns the front to the left, towards the line from the platform side.
put('ashby','cottage_rose',1,34,97);
put('ashby','cottage_flint',15,32,88);
put('ashby','cottage_rose',29,33,78);
put('ashby','church',53,35,94);
put('thornfield','farmhouse',15,33,82);
put('thornfield','barn',39,33,95);
put('thornfield','haystack',53,30,0);
put('thornfield','hayrick',58,32,22);
put('thornfield','windmill',102,-68,-78);
for(const a of [4,12,24,32,40,48,56])put('ashby',a%3?'wall':'wall_old',a,23,0);
for(const a of [6,18,30,42,54])put('thornfield',a===30?'hedge_wild':'hedge',a,43,0);
for(const a of [6,30,42,54])put('thornfield','hedge_wild',a,25.5,0);
// Follow the bend between the pale crop and pasture on the Thornfield straight.
// These surveyed positions, like the mill and the plantations, depend on today's terrain.
for(let i=0;i<16;i++){
  const a=170+i*11;
  const offset=38+.31*(a-170)+.14*Math.max(0,a-270);
  put('thornfield',i%3?'hedge':'hedge_wild',a,Math.round(offset*10)/10,a<270?-17:-24);
}
for(const [label,a,b] of [['start',630,260],['thornfield',17,254]]){
  for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
    if(Math.abs(i)+Math.abs(j)>4)continue;
    put(label,(i+j)%3?'spruce':'fir',(a*10+i*54+j*7)/10,(b*10+j*56-i*7)/10,i*19+j*41);
  }
}

// Bound the distance to the continuous line from below. On each primitive every point
// is within 0.5 m of a sample, including on arcs. Enclose the entire rotated prop in a disk.
const samples=net.segments.flatMap(seg=>{
  const n=Math.ceil(seg.len);
  return Array.from({length:n+1},(_,i)=>pose(seg,i*seg.len/n));
});
for(const axis of ['x','y'])assert(Math.max(...samples.map(p=>p[axis]))-Math.min(...samples.map(p=>p[axis]))+1<=2400);
function position(label,alongM,offsetM){
  assert(net.labels[label]&&alongM>=0,label);
  const {seg,d,dir}=locate(net,label,alongM),{x,y,th}=pose(seg,d);
  return {x:x+dir*offsetM*Math.sin(th),y:y-dir*offsetM*Math.cos(th)};
}
function check({scene,meta,costs}){
  assert.deepEqual(meta.layout,layout);
  const total=meta.scatter.reduce((n,r)=>n+r.count*r.props.reduce((s,p)=>s+costs.get(p),0)/r.props.length,0);
  assert(total<=900000,String(total));
  // Budget for the most expensive variant at every spot, regardless of the seed.
  const added=watersideAndFloor.reduce((n,r)=>n+r.count*Math.max(...r.props.map(p=>costs.get(p))),0);
  assert(added<60000,String(added));
  const small=new Set(['reeds','bulrushes','lilies','lilies_bloom','fern','bracken']);
  for(const {props,on} of watersideAndFloor)for(const name of props){
    assert(costs.get(name)<(small.has(name)?60:150),name);
    if(on==='water')assert(new Box3().setFromObject(scene.getObjectByName(name),true).min.y<0,name);
  }
  assert(costs.get('fence_panel')<60&&costs.get('telegraph_pole')<150);
  for(const r of meta.along)assert(r.offsetM>=4.5);
  const radii=new Map();
  for(const {node,heightM} of meta.props){
    const b=new Box3().setFromObject(scene.getObjectByName(node),true);
    radii.set(node,Math.hypot(Math.max(-b.min.x,b.max.x),Math.max(-b.min.z,b.max.z)));
    console.log(node,costs.get(node),heightM);
  }
  let clearance=Infinity;
  for(const {prop,near,alongM,offsetM} of meta.place){
    const p=position(near,alongM,offsetM),r=radii.get(prop);
    for(const s of samples)clearance=Math.min(clearance,Math.hypot(s.x-p.x,s.y-p.y)-r-.5);
    for(const {min,max,x,y,th,dir} of stopBounds){
      const lateral=dir*((p.y-y)*Math.cos(th)-(p.x-x)*Math.sin(th));
      const longitudinal=dir*((p.x-x)*Math.cos(th)+(p.y-y)*Math.sin(th));
      assert(lateral<min[0]-r||lateral>max[0]+r||longitudinal<min[2]-r||longitudinal>max[2]+r,prop);
    }
  }
  assert(clearance>=12);
  console.log({expectedScatterTriangles:total,maxAddedTriangles:added,minClearanceM:clearance});
}

// Twenty facets per tuft. Turn each independently to break up repeated highlights.
const up=new Vector3(0,1,0);
const ico=new IcosahedronGeometry(1).attributes.position;
function tuft(x,y,z,w,h,l,c,angle=x+z){
  const v=new Vector3();
  for(let i=0;i<ico.count;i+=3){
    face([0,1,2].map(j=>{
      v.fromBufferAttribute(ico,i+j).applyAxisAngle(up,angle);
      return [x+w*v.x,y+h*v.y,z+l*v.z];
    }),c);
  }
}

const bark=0x66503c,wood=0x876345,post=0x72543b;
for(const [name,h,w,trunk,palette] of [
  ['oak',10,4.7,bark,[0x47672d,0x658534,0x78983d,0x587736]],
  ['ash',13,3.35,0x918372,[0x56753d,0x79a14d,0x97b854,0x739749]],
  ['beech',11.7,4.2,0x796b59,[0x365e34,0x537e3b,0x719745,0x416931]],
]){
  node(name);
  rod([0,-.4,0],[.27,h*.64,.14],w*.11,trunk,0,6,.42);
  for(let i=0;i<5;i++){
    const a=i*2*pi/5+h,x=w*.56*Math.cos(a),z=w*.56*Math.sin(a);
    const y=h*(.49+i*.045);
    if(i<3)rod([.14,h*.26,0],[x,y,z],.2,trunk,0,4,.45);
    tuft(x,y,z,w*.63,h*.22,w*.56,palette[i%4]);
  }
  tuft(-.3,h*.74,.4,w*.77,h*.3,w*.74,palette[1]);
  tuft(w*.32,h*.81,-.4,w*.55,h*.21,w*.55,palette[2]);
}
for(const [name,h,w,colors] of [
  ['spruce',14,2.7,[0x224835,0x29543c,0x345e41,0x466f47]],
  ['fir',11,3.2,[0x203e34,0x29503b,0x326142,0x45744c]],
]){
  node(name);
  rod([0,-.4,0],[0,h*.56,0],.27,bark,0,5,.5);
  colors.forEach((c,i)=>{
    const base=h*(.14+i*.168);
    rod([0,base,0],[0,base+h*.356,0],w*(1-i*.17),c,0,7,0);
  });
}
for(const [name,n,c] of [['hazel',3,0x668c37],['thorn',4,0x456937]]){
  node(name);
  for(let i=0;i<n;i++)tuft(Math.cos(i*2)*.73,.55,Math.sin(i*2)*.58,1.12,i===1?1.21:.84,1.04,i===1?0x809e45:c);
}
for(const wild of [false,true]){
  node(wild?'hedge_wild':'hedge');
  box(0,.56,0,1.22,1.96,12,0x445d29);
  for(let i=0;i<7;i++)tuft(0,1.16,-5.2+i*1.73,1.1,wild&&i%3===0?1.55:.94,1.48,
    (wild?[0x5d7c38,0x73933c,0x53762f]:[0x536e2b,0x62802f,0x688335])[i%3]);
}
node('fence_panel');
box(0,.52,0,.16,1.5,.16,post);
for(const y of [.47,1.04])box(.105,y,0,.09,.145,3,wood);
node('telegraph_pole');
rod([0,-.35,0],[0,7.9,0],.175,post,0,6,.68);
for(const y of [6.7,7.46]){
  box(0,y,.14,2.58,.14,.135,bark);
  for(const x of [-1,-.46,.46,1])box(x,y+.17,.14,.135,.24,.135,0xb1cebf);
}
for(const old of [false,true]){
  node(old?'wall_old':'wall');
  const stone=[0x978a72,0xb2a389,0x867e6b,0x9c927e,0xbfb195];
  box(0,.3,0,.5,1.4,8,0x645f51);
  for(let row=0;row<4;row++){
    const n=[8,9,7,14][row],l=8/n;
    for(let j=0;j<n;j++){
      const k=(j*3+row+(old?2:0))%5;
      const cap=row===3,h=cap ? .27 +.03*k:.326;
      box(0,.34*row+h/2,-4+l*(j+.5),.69-row*.047+k*.018,h,l-.022,stone[k],0,[cap?(k-2)*.044:0,0,0]);
    }
  }
}
for(const tall of [false,true]){
  node(tall?'hayrick':'haystack');
  const y=tall?2.4:1.65,r=tall?1.57:1.9;
  rod([0,-.28,0],[0,y,0],r*.89,0xc69742,0,9,1.11);
  rod([0,y-.16,0],[0,y+.18,0],r*1.1,0xe4b958,0,9,.93);
  rod([0,y+.18,0],[0,y+1.51,0],r*1.024,0xeac666,0,9,.21);
  rod([0,y+1.48,0],[0,y+1.77,0],.064,wood,0,5);
}
for(const [name,cow,coat,skin] of [
  ['sheep',false,0xfff2d1,0x554535],['ewe',false,0xe4d8bd,0x746654],
  ['cow',true,0xfff1d8,0x453830],['heifer',true,0xf5e2ba,0x924830],
]){
  node(name);
  const k=cow?1.67:1;
  for(const x of sides)for(const z of sides)box(x*k*.175,k*.26,z*k*.33,k*.09,k*.6,k*.104,skin);
  tuft(0,k*.64,-k*.06,k*.355,k*.346,k*.736,coat,0);
  if(cow){
    tuft(.02,1.12,-.59,.6,.52,.51,skin,0);
    tuft(-.05,1.1,.37,.58,.5,.55,skin,0);
    beam([0,1.29,-1.04],[.11,.48,-1.2],.065,.065,skin);
  }
  beam([0,k*.68,k*.36],[0,k*.38,k*.72],k*.27,k*.27,skin);
  tuft(0,k*.36,k*.771,k*.188,k*.236,k*.218,skin,0);
  box(0,k*.236,k*.894,k*.254,k*.144,k*.204,cow?0xda9980:skin);
  for(const s of sides)box(s*k*.198,k*.48,k*.75,k*.179,k*.065,k*.11,skin,0,[0,0,s*.26]);
}

const slate=0x475060,tile=0x984839,cream=0xffedc7,brick=0xa0533c,glass=0x2e4851;
const limestone=0xc4b69c,dressed=0xe1d3b4,oak=0x623f2c,ivy=0x42603d;
function gable(x,z,w,d,h,rise,wall,roof){
  const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2;
  prism([[-.43,b],[-.43,f],[h,f],[h+rise,z],[h,b]],l,r,wall,0,'x');
  const run=d/2+.36,drop=rise*run*2/d;
  for(const s of sides){
    box(x,h+rise-drop/2+.08,z+s*run/2,w+.52,.26,Math.hypot(run,drop),roof,0,[s*Math.atan2(drop,run)]);
    box(x,h+rise-drop,z+s*run,w+.58,.19,.14,oak);
  }
  box(x,h+rise+.2,z,w+.64,.22,.28,roof);
}
function window(x,y,z,s,frame=cream){
  box(x,y,z,1.18,1.54,.14,frame);
  box(x,y,z+s*.08,.99,1.34,.07,glass);
  box(x,y,z+s*.13,.064,1.35,.06,frame);
  box(x,y+.12,z+s*.13,1,.066,.06,frame);
  box(x,y-.78,z+s*.06,1.36,.13,.3,dressed);
}
function chimney(x,z,top){
  box(x,top-1.12,z,1.06,2.24,.83,brick);
  box(x,top,z,1.21,.22,.98,0x763e32);
  for(const s of sides)rod([x+s*.27,top,z],[x+s*.27,top+.55,z],.183,0xc67350,0,7,.81);
}
function residence(name,w,d,h,rise,wall,roof,door){
  node(name);
  const farm=name==='farmhouse',centre=farm?1.05:0;
  gable(0,centre,w,d,h,rise,wall,roof);
  box(0,.04,centre,w+.12,.92,d+.12,0x918372);
  for(const s of sides){
    for(const t of sides){
      for(let j=0;j<Math.floor(h/.45)-1;j++)
        box(t*(w/2-.19),.25+j*.45,centre+s*(d/2-.15),j%2 ? .48 :.7,.414,.42,j%2?dressed:limestone);
      window(t*w*.32,1.63,centre+s*d/2,s);
      if(h>5)window(t*w*.32,4.23,centre+s*d/2,s);
    }
    if(h>5)window(0,4.23,centre+s*d/2,s);
    if(s===1||farm)chimney(s*(w/2-.87),centre,h+rise+1.08);
    box(s*w/2,h+.22,centre,.15,1.44,.92,dressed);
    box(s*(w/2+.08),h+.22,centre,.09,1.23,.74,glass);
  }
  const z=centre+d/2;
  box(0,1.16,z,1.62,2.62,.27,dressed);
  box(0,1.13,z+.16,1.26,2.32,.14,door);
  box(0,1.8,z+.24,.77,.48,.06,glass);
  box(.4,1.13,z+.28,.1,.1,.09,0xd7ad57);
  box(0,2.62,z+.44,2.15,.17,1.2,roof,0,[.23]);
  box(0,0,z+.42,2,.35,.93,0xa6977e);
  for(const s of sides){
    beam([s*.74,1.98,z+.2],[s*.74,2.54,z+.8],.1,.12,oak);
    box(s*w*.32,.76,z+.22,1.47,.25,.35,oak);
    for(let j=-2;j<=2;j++)tuft(s*w*.32+j*.27,.97,z+.24,.22,.19,.24,j%2?ivy:0xc75251);
  }
  if(farm){
    // A low dairy against the back wall.
    gable(-2,centre-d/2-1.25,6,3,2.6,1.08,limestone,tile);
    for(const x of [-3.6,-.5])window(x,1.37,centre-d/2-2.75,-1);
  }
}
residence('farmhouse',13,8,5.9,2.7,0xb9ab8d,slate,0x445f59);
residence('cottage_rose',8.6,6,3.35,2.55,0xffe3b6,tile,0x407372);
residence('cottage_flint',9.8,6.5,5.6,2,0xb3a894,slate,0x913e30);

node('barn');
gable(0,0,15,8,4.8,3.3,0x884532,0x554b4a);
box(0,.14,0,15.12,1.2,8.13,0x9c8973);
for(const s of sides){
  for(let i=-12;i<=12;i++)box(i*.59,2.57,s*4.05,.083,3.81,.11,0x703e30);
  for(const t of sides){
    const x=t*1.37;
    box(x,1.94,s*4.16,2.72,4.18,.16,oak);
    for(const y of [.37,2,3.73])box(x,y,s*4.27,2.64,.15,.12,0xba9060);
    beam([x-t*1.2,.39,s*4.28],[x+t*1.2,3.7,s*4.28],.155,.155,0xba9060);
    box(t*2.87,2.08,s*4.19,.2,4.54,.27,cream);
  }
  box(0,4.29,s*4.22,6.22,.23,.27,cream);
  box(s*7.51,5.48,0,.14,1.56,1.72,0x302a27);
  for(let j=-2;j<=2;j++)box(s*7.61,5.48+j*.28,0,.13,.12,1.77,wood);
}

// Pointed tracery, a squat castellated west tower and a porch.
node('church');
const nave=1.9;
prism([[nave-4,-.43],[nave+4,-.43],[nave+4,5.6],[nave,8.6],[nave-4,5.6]],-7.5,5.5,limestone);
for(const s of sides)box(nave+s*2.2,7.06,-1,5.5,.26,13.58,slate,0,[0,0,-s*Math.atan(.75)]);
box(nave,8.75,-1,.32,.29,13.75,slate);
gable(nave,6.2,4.7,3.1,3.05,1.92,0xb6a88e,slate);
function arch(x,y,z,w,h,c){
  prism([[x-w/2,y],[x+w/2,y],[x+w/2,y+h*.73],[x,y+h],[x-w/2,y+h*.73]],z,z+.12,c);
}
arch(nave,0,7.74,2.35,3.46,dressed);
arch(nave,0,7.78,1.96,3.18,oak);
for(const s of sides){
  for(const z of [-6,-2.8,.4,3.6]){
    for(const [width,x,col] of [[.91,4,dressed],[.72,4.1,glass]])
      prism([[1,z-width],[1,z+width],[3.67,z+width],[4.85,z],[3.67,z-width]],nave+s*x-.084,nave+s*x+.084,col,0,'x');
    box(nave+s*4.2,2.76,z,.11,3.52,.11,dressed);
    box(nave+s*4.2,3.35,z,.11,.11,1.51,dressed);
    box(nave+s*4.13,2.18,z+1.51,.84,4.99,.6,0xb4a78f);
  }
}
const tx=nave-5.45,tz=2.43;
box(tx,5.8,tz,5.5,12.5,5.5,0xad9f87);
for(const y of [1,6.3,11.89])box(tx,y,tz,5.81,.32,5.81,dressed);
for(const s of sides){
  for(let i=-2;i<=2;i++){
    box(tx+i*1.15,12.44,tz+s*2.5,.69,.92,.52,limestone);
    if(Math.abs(i)<2)box(tx+s*2.5,12.44,tz+i*1.15,.52,.92,.69,limestone);
  }
  for(const t of sides){
    box(tx+s*2.54,6.05,tz+t*2.54,.68,12.93,.68,0xc8bb9f);
    box(tx+s*.77,9.6,tz+t*2.78,.89,2.36,.1,0x443e37);
    box(tx+t*2.78,9.6,tz+s*.77,.1,2.36,.89,0x443e37);
    for(let j=-2;j<=2;j++){
      box(tx+s*.77,9.6+j*.4,tz+t*2.85,.89,.1,.12,wood);
      box(tx+t*2.85,9.6+j*.4,tz+s*.77,.12,.1,.89,wood);
    }
  }
}
rod([tx,4.65,5.16],[tx,4.65,5.38],1.18,slate,0,16);
rod([tx,4.65,5.38],[tx,4.65,5.41],1,cream,0,16);
beam([tx,4.65,5.45],[tx-.63,5.1,5.45],.09,.09,oak);
beam([tx,4.65,5.45],[tx+.44,4.89,5.45],.11,.11,oak);
box(nave,8.94,5.48,.17,1.87,.16,oak);
box(nave,9.34,5.48,1.07,.16,.16,oak);

node('windmill');
rod([0,-.45,0],[0,12.2,0],3.52,0xf7e9cb,0,16,.59);
rod([0,12.14,0],[0,12.63,0],2.65,oak,0,16);
rod([0,12.63,0],[0,15.34,0],2.7,slate,0,16,.13);
box(0,1.28,3.36,1.62,2.88,.32,oak);
for(let i=0;i<12;i++){
  const a=2*pi*i/12,x=Math.sin(a),z=Math.cos(a);
  if(i%3===0)for(const y of [5.6,9.2]){
    const r=3.5-y*.115;
    box(x*r,y,z*r,.97,1.52,.29,glass,0,[0,a]);
    box(x*(r+.15),y,z*(r+.15),1.16,.13,.29,wood,0,[0,a]);
  }
  const point=(b,y,r)=>[r*Math.sin(b),y,r*Math.cos(b)];
  beam(point(a,4,4.04),point(a+pi/6,4,4.04),.2,.2,oak);
  beam(point(a,5,4.04),point(a+pi/6,5,4.04),.1,.1,oak);
  beam(point(a,4,4.04),point(a,5,4.04),.11,.11,oak);
  beam(point(a,2.37,3.1),point(a,4,4.04),.17,.17,oak);
}
rod([0,3.91,0],[0,4.07,0],4.04,wood,0,12);
rod([0,11.97,1.8],[0,11.97,4.98],.54,oak,0,10);
for(let i=0;i<4;i++){
  const a=.56+i*pi/2;
  function sail(r,t,w,h,d,c,z){
    box(t*Math.cos(a)-r*Math.sin(a),11.97+t*Math.sin(a)+r*Math.cos(a),z,w,h,d,c,0,[0,0,a]);
  }
  sail(4.93,0,.29,10.1,.29,oak,4.65);
  sail(6.31,.9,1.67,7.25,.09,cream,4.61);
  sail(6.31,1.74,.125,7.43,.13,wood,4.7);
  for(let j=0;j<=9;j++)sail(2.71+j*.8,.9,2.04,.096,.14,wood,4.73);
}

// The matte finish culls back faces. Give thin blades and fronds a reverse face.
function leaf(points,c){
  face(points,c);
  face([...points].reverse(),c);
}
for(const tall of [false,true]){
  node(tall?'bulrushes':'reeds');
  for(let i=0;i<8;i++){
    const a=i*2.4,x=Math.sin(a),z=Math.cos(a),r=.12+.09*(i%4);
    const head=i===0||i===5;
    const h=(tall?1.88:1.42)-.13*(i%5)+(head ? .48 : 0);
    const tip=r+(head ? .13 : tall ? .33 : .65);
    const point=(d,y,w)=>[x*d+z*w,y,z*d-x*w];
    const c=[0x83963c,0x667d32,0xa6ad50,0x516934][i%4];
    const left=point(r+.1,h*.57,-.073),right=point(r+.1,h*.57,.073);
    leaf([point(r,-.18,0),left,right],c);
    leaf([left,point(tip,h,0),right],c);
    if(head)rod(point(tip,h-.04,0),point(tip+.03,h+.29,0),.062,tall?0x69452e:0xb3914d,0,3,.78);
  }
}

// A symmetric little landing with paired bearers and four mooring posts.
node('jetty');
for(const s of sides){
  box(s*.57,.53,0,.16,.2,2.76,bark);
  for(const t of sides)box(s*.81,.32,t*1.14,.18,1.54,.18,post);
}
for(let i=0;i<6;i++)box(0,.69,(i-2.5)*.46,1.49+.04*(i%3),.13,.443,
  [0x99866d,0xb09c80,0x887763,0xa39279][i%4]);

node('willow');
rod([-.48,-.27,0],[1.21,5.47,.23],.65,bark,0,5,.54);
tuft(1.14,6.33,0,3.5,2.25,3.28,0x88a54a);
for(let i=0;i<4;i++){
  const a=i*pi/2,x=Math.sin(a),z=Math.cos(a);
  const c=[0x77933e,0x688645,0x98ae54,0x597b3e][i];
  tuft(1+2.1*x,4.56+.3*(i%2),2.14*z,1.95,3.21,1.93,c);
  // Tapering curtains hanging from the outer edge of each bough.
  for(let j=-2;j<=2;j++){
    const b=a+j*.185,u=Math.sin(b),v=Math.cos(b);
    face([[1+3.21*u-.46*v,4.98,3.21*v+.46*u],[1+3.68*u,.72+.33*((j+i+2)%4),3.68*v],
      [1+3.21*u+.46*v,4.98,3.21*v-.46*u]],c);
  }
}

// Join corresponding corners of two rings, wound counterclockwise from the far end.
function band(lower,upper,c){
  lower.forEach((p,i)=>{
    const j=(i+1)%lower.length;
    face([p,lower[j],upper[j],upper[i]],c);
  });
}

node('rowing_boat');
// Flared clinker hull, pointed bow, square transom and a raised sole above the water.
const outline=[[0,1.87],[.53,1.08],[.75,.13],[.68,-1.12],[.49,-1.78],
  [-.49,-1.78],[-.68,-1.12],[-.75,.13],[-.53,1.08]];
const hull=(w,l,h,rise=0)=>outline.map(([x,z])=>[x*w,h+rise*z*z,z*l]);
const keel=hull(.54,.84,-.21),chine=hull(.89,.96,.16),rim=hull(1,1,.32,.04);
const inside=hull(.9,.955,.32,.04),sole=hull(.63,.82,.055);
face([...keel].reverse(),bark);
band(keel,chine,0x82452e);
band(chine,rim,0xb16c40);
band(rim,inside,0xe3b875);
band(inside,sole,wood);
face(sole,0x604334);
for(const z of [-.85,.52])box(0,.255,z,1.29,.071,.29,0xc6945a);
for(const s of sides){
  beam([s*.35,.31,-1.13],[s*.47,.31,1.06],.052,.055,0xe4c08c);
  leaf([[s*.32,.31,-1.04],[s*.24,.31,-1.49],[s*.41,.31,-1.49],[s*.39,.31,-1.04]],0xc6945a);
}

// The two swans share one origin so scatter can't split the pair.
node('swan_pair');
for(const s of sides){
  const x=s*.57,z=s*.27,white=0xfffae7;
  tuft(x,.14,z,.39,.32,.75,white,0);
  // Four-sided sections trace the S of the neck into the head and bill.
  const neck=(y,d,r)=>[[x,y,z+d+r],[x+r,y,z+d],[x,y,z+d-r],[x-r,y,z+d]];
  const rings=[neck(.23,.39,.16),neck(.47,.55,.092),neck(.7,.42,.072),
    neck(.92,.43,.075),neck(1.04,.55,.12)];
  for(let i=1;i<rings.length;i++)band(rings[i-1],rings[i],white);
  const crown=neck(1.15,.57,.08);
  band(rings.at(-1),crown,white);
  face(crown,white);
  rod([x,1.065,z+.63],[x,1.02,z+.82],.067,0xdb772e,0,3,.36);
}
for(const male of [false,true]){
  node(male?'drake':'duck');
  tuft(0,.071,-.035,.183,.158,.36,male?0xb2a899:0x956e49,0);
  tuft(0,.145,.139,.147,.155,.15,male?0x783e2c:0xb68a55,0);
  tuft(0,.312,.217,.118,.125,.136,male?0x235447:0x785334,0);
  box(0,.293,.365,.116,.044,.146,0xe3a33f);
  for(const s of sides)tuft(s*.113,.122,-.087,.073,.086,.234,male?0x535c63:0x614d38,0);
}

for(const bloom of [false,true]){
  node(bloom?'lilies_bloom':'lilies');
  // Leave a wedge out of each pad. The petioles dip below the surface.
  for(let i=0;i<(bloom?4:5);i++){
    const a=i*2.4,r=.18+.036*(i%3),d=i===0?0:.51+.06*(i%2);
    const x=d*Math.sin(a),z=d*Math.cos(a),y=.023+i*.006;
    const edge=j=>[x+r*Math.sin(a+j*.72),y,z+r*Math.cos(a+j*.72)];
    for(let j=0;j<8;j++)face([[x,y+.012,z],edge(j),edge(j+1)],i%2?0x558341:0x386a40);
    leaf([[x-.02,y+.012,z],[x+.02,y+.012,z],[x,-.14,z+.03]],0x416331);
  }
  if(bloom)rod([0,.032,0],[0,.138,0],.045,0xfff2cd,0,4,2.2);
}

// Bark sleeve with pale sawn ends. The hexagons lie flat on a stack.
function log(x,y,z,r,length,c){
  const end=t=>Array.from({length:6},(_,i)=>[x+r*Math.cos(i*pi/3),y+r*Math.sin(i*pi/3),z+t*length/2]);
  const back=end(-1),front=end(1);
  band(back,front,c);
  face(back.reverse(),0xc49761);
  face(front,0xe1b878);
}
node('timber_stack');
for(let row=0;row<3;row++)for(let j=0;j<3-row;j++)
  log((j-1+row*.5)*.58,.25+row*.5,.07*(j-row),.29,3.6+.13*j,(row+j)%2?wood:bark);

node('fallen_log');
log(0,.34,0,.42,4.35,bark);
rod([0,.4,-.7],[.65,.88,-.56],.16,post,0,5,.55);
rod([0,.43,1.23],[-.33,1.08,1.06],.19,bark,0,5,.52);
tuft(-.08,.68,.23,.33,.15,.84,0x70823c);

node('stump');
rod([0,-.21,0],[0,.93,0],.57,bark,0,8,.69);
rod([0,.929,0],[0,.95,0],.34,0xd2a66b,0,7);
for(let i=0;i<5;i++){
  const a=i*2*pi/5;
  rod([.93*Math.sin(a),.01,.93*Math.cos(a)],[0,.68,0],.19,post,0,4,.78);
}

for(const high of [false,true]){
  node(high?'bracken':'fern');
  for(let i=0;i<4;i++){
    const a=i*pi/2+.21*(i%2),x=Math.sin(a),z=Math.cos(a);
    const h=(high?1.32:.91)-i*.071,l=high ? .82 : 1.07;
    const point=(d,y,w=0)=>[x*d*l+z*w,y*h,z*d*l-x*w];
    const c=(high?[0x82973a,0xa1ad49]:[0x39723b,0x65963e])[i%2];
    const base=point(0,-.09),knee=point(.48,1),end=point(1,high ? .93 : .63);
    const left=point(.48,1,-.081),right=point(.48,1,.081);
    leaf([base,left,right],c);
    leaf([left,end,right],c);
    for(const s of sides){
      leaf([point(.24,.455),point(.53,.82,s*.29),knee],c);
      leaf([knee,point(.87,.74,s*.23),point(.74,high ? .965 : .815)],c);
    }
  }
}

const result=await save(id,'Ashby Vale',input,{layout,terrain,scatter:rules,along,place,
  edges:[{props:['hedge','hedge','hedge_wild'],everyM:12,share:.7,maxFromTrackM:380}]});
check(result);
// Rebuild with independent module state, including the writer's geometry batches.
if(isMainThread){
  const files=['model.glb','manifest.json'].map(f=>new URL('../packs/'+id+'/'+f,import.meta.url));
  const first=files.map(f=>readFileSync(f));
  const worker=new Worker(new URL(import.meta.url),{stdout:true});
  worker.stdout.resume();
  const [code]=await once(worker,'exit');
  assert.equal(code,0);
  files.forEach((f,i)=>assert(first[i].equals(readFileSync(f)),f.href));
  console.log('Both files byte-identical on rebuild');
}
