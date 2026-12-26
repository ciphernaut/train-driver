// Original scenery library. Vertex colours, with metal and fire finishes on the machinery.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread } from 'node:worker_threads';
import { once } from 'node:events';
import { AnimationMixer, Box3, IcosahedronGeometry, Matrix4, Object3D, Ray, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeGround, TRACK_Y } from '../src/world.js';
import { DEFAULT_LAYOUT, compile, locate, pose } from '../src/layout.js';
import { node, box, prism, rod, beam, face, sides, pi, save, sceneBudget } from './pack.mjs';

// The same countryside and village can stand on another line: a generator that sets
// globalThis.SCENE_WORLD = { id, name, input, layout, terrain, scale, place, entry } and then
// imports this file gets this scenery on its own layout (scene-thornfield.mjs). The layout must
// have the labels the scenery is set out from: `thornfield`, `ashby` and `millbrook`.
// `scale` multiplies the scatter over the open country (a bigger land), `place` adds
// placements, `entry` is that generator's own file (for the rebuild in a worker).
const W=globalThis.SCENE_WORLD||{};
const id=W.id||'scene-ashby-vale';
const input='Gentle English-style farming countryside in early summer for a steam railway to run through: rolling green hills, a patchwork of hay, pasture and crop fields divided by hedgerows, scattered broadleaf woods and a few dark conifer plantations on the hilltops, lone field trees, lineside wooden post-and-rail fencing and telegraph poles beside the track, a stone farmhouse with a barn and a couple of haystacks, a small group of cottages and a church with a short tower near one station, a few grazing sheep and cows, a windmill on a rise, dry-stone wall sections. '+
  'A quiet English lake and a farm pond in early summer, and broadleaf-and-conifer woodland beside a steam railway. At the water’s edge: clumps of reeds and bulrushes, a short weathered wooden jetty, a willow leaning over the water. On the water: a small wooden rowing boat at rest, a few ducks, a pair of swans, lily pads. In the woods: fallen logs, tree stumps, ferns and bracken, a stack of cut timber. '+
  'Thornfield, about 1880: a cobbled high street from the station forecourt to a market square with a stone cross and horse trough. Brick terraces with slate roofs, sash windows and chimney pots, painted baker, ironmonger, chemist and draper shops with striped awnings, a pub with a hanging sign, town hall with clock turret and airship mast, chapel, workers’ cottages, foundry with tall chimney, brass-banded boiler and copper pipes, gas holder, gas lamps, red pillar box, horse cart, barrels, crates, garden walls, street trees and bandstand park. Brass gear weathervane, copper downpipes and a clockwork street-sweeper. Stationary engines powering the buildings: a mill engine and boiler, line shafts and steam mains, a beam pump, a flame-heated Stirling engine and a sun-and-planet foundry hoist. One of each engine around town with steam pipes to adjacent buildings, gauges, valves and occasional steam venting from cracks. People in the village: Victorian townsfolk at the shops, market, gardens and works.';
const layout=W.layout||(({runs,stops,fast,rejoin,high,yard,shunt,grow})=>({runs,stops,fast,rejoin,high,yard,shunt,grow}))(DEFAULT_LAYOUT);
const {stops}=layout;
const net=compile(layout);
assert(!net.open.length&&!net.misses.length);
assert.equal(net.labels.start.at.seg,net.segments[0]);
const stopBounds=stops.map(({id,at,type})=>{
  assert(net.labels[at],at);
  const {seg,d,dir}=locate(net,at);
  // A stop with no pack (a place to stand in a yard) builds nothing.
  if(!id)return {...pose(seg,d),dir,min:[0,0,0],max:[0,0,0]};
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

const terrain=W.terrain||{reliefM:24,grass:'#78a45b',fields:['#cbbb68','#92b45a','#9da84e','#729949','#d3bb73','#abb961'],fieldSizeM:118,
  lakes:[{near:'thornfield',alongM:-140,offsetM:230,radiusM:120},{near:'ashby',alongM:420,offsetM:-150,radiusM:42}],
  towns:[{near:'thornfield',alongM:23,offsetM:46,radiusM:40},{near:'thornfield',alongM:88,offsetM:78,radiusM:62}],
  forests:[{near:'thornfield',alongM:330,offsetM:-290,radiusM:200},{near:'millbrook',alongM:-80,offsetM:-300,radiusM:170}],
  // Added by the engine's side (2026-12-26): a hill over the corner between Ashby yard and
  // Millbrook, which both lines pass under in a tunnel.
  hills:[{near:'yardOut',alongM:266,offsetM:20,radiusM:150,heightM:26}]};
const leaves=['oak','ash','beech'];
function scatter(props,count,fromTrackM,clump,scale,on){
  return {props,count:on==='grass'||on==='fields'||on==='any'?Math.round(count*(W.scale||1)):count,fromTrackM,clump,scale,on};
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
// Across the railway, between the mill and the station's approach.
put('thornfield','farmhouse',15,-54,-90);
put('thornfield','barn',39,-54,-90);
put('thornfield','haystack',53,-51,0);
put('thornfield','hayrick',58,-53,22);
put('thornfield','windmill',152,-78,-78);
for(const a of [4,12,24,32,40,48,56])put('ashby',a%3?'wall':'wall_old',a,23,0);
for(const a of [6,18,30,42,54])put('thornfield',a===30?'hedge_wild':'hedge',a,-64,0);
for(const a of [6,30,42,54])put('thornfield','hedge_wild',a,-44,0);
// The lake closes the end of the station approach. Turn along the station at
// offset 41, then out again at along 66. Market Place ends at the clock tower.
const village=[];
function street(prop,alongM,offsetM,turnDeg=0){
  const item={prop,near:'thornfield',alongM,offsetM,turnDeg};
  village.push(item);
  place.push(item);
}
for(const [i,p] of ['red','buff','rose','buff','red'].entries())
  street('terrace_'+p,17+i*6,53,90);
for(const [i,p] of ['baker','terrace_rose','chemist','terrace_red'].entries())street(p,55,52+i*6,0);
for(const [i,p] of ['draper','terrace_buff','ironmonger','terrace_rose'].entries())street(p,77,52+i*6,180);
street('public_house',48,81,0);
street('town_hall',66,106,90);
street('market_cross',66,87,90);
street('trough',56,87,0);
street('chapel',92,90,180);

// Back lane parallel to High Street at along 87. Beyond the rear gardens
// a works road at along 111 leads to the foundry gates and gas yard.
for(let i=0;i<6;i++){
  street(i%2?'cottage_sage':'cottage_russet',97,47+i*6,180);
  street('garden_wall',106,47+i*6,90);
}
street('garden_wall',102.7,81);
street('foundry',129,71,180);
street('gasholder',131.3,94,180);

// A walled public garden behind the chapel, open towards the square.
street('bandstand',94,110,180);
for(const a of [91,97]){
  street('park_bench',a,103,-90);
  street('park_bench',a,116,90);
}
for(const a of [81,85,89,93,97,101,105])street('rose_bed',a,100,90);
for(const a of [81,87,93,99,105])street('garden_wall',a,118);
for(const o of [103,109,115])street('garden_wall',108.3,o,90);
for(const [a,o] of [[82,104],[86,114],[102,106],[103,114],[78,93],[47,48],[11.55,47.5],[87,77]])
  street('lime_tree',a,o);
for(const [a,o] of [[-5,36],[5,36],[22,46],[42,46],[60,46],[72,46],[61,58],[71,70],
  [56,77],[76,77],[56,97],[76,97],[91.5,55],[91.5,72],[81,110],[105,102],[120,66]])
  street('gas_lamp',a,o);
street('pillar_box',1,46,90);
street('sweeper',61.8,67,90);
street('horse_cart',72,83,90);
for(const [a,o] of [[55,79],[55,80],[121,74],[121,75]])street('barrel',a,o);
for(const [a,o] of [[55,82],[55,83],[121,71],[121,72]])street('crate',a,o);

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
for(const axis of ['x','y'])assert(Math.max(...samples.map(p=>p[axis]))-Math.min(...samples.map(p=>p[axis]))+1<=(terrain.sizeM?.[axis==='x'?0:1]??2600)-200);   // the line fits on the land
// On this straight, right angles keep even the eaves and projecting signs
// inside simple rectangles in Thornfield's along/right coordinates.
function checkVillage(scene,costs){
  const ground=makeGround(net,stopBounds.map(({x,y},i)=>({
    pos:{x,z:-y},radius:stops[i].clearM||70
  })),terrain);
  // (A small patch of ground of its own kind, under an inn or a ruin, may lie at a wood's edge; a village or anything laid level may not.)
  for(const town of ground.towns)if(!town.ground||town.level)for(const p of [...ground.lakes,...ground.forests])
    assert(Math.hypot(town.cx-p.cx,town.cz-p.cz)>1.3*(town.r+p.r));
  const lots=[],report={triangles:0,points:0,track:Infinity,viaduct:Infinity,station:Infinity,lake:Infinity,maxTown:0};
  const [lake]=terrain.lakes;
  const landmarks=['town_hall','chapel','foundry','gasholder','bandstand'];
  const houses=['public_house','baker','chemist','draper','ironmonger'];
  const gap=(lo,hi,v)=>Math.max(0,lo-v,v-hi);
  function sample(a,o){
    const {x,y}=position('thornfield',a,o),g=ground.at(x,-y);
    assert(g.built&&!g.wet&&!g.wood&&g.y===TRACK_Y,JSON.stringify({a,o,town:g.town,y:g.y}));
    report.maxTown=Math.max(report.maxTown,g.town);
    report.points++;
  }
  function clear(a,b,l,r,name,connections,seat){
    // Pipes terminate inside their host lots. Test each section below
    // instead of reserving the whole empty rectangle inside a bend.
    if(!connections)for(const lot of lots)if(lot!==seat)
      assert(a>=lot.b||b<=lot.a||l>=lot.r||r<=lot.l,name+' overlaps '+JSON.stringify(lot)+' '+a+' '+l);
    for(let i=0;i<=Math.ceil((b-a)*2);i++)for(let j=0;j<=Math.ceil((r-l)*2);j++)
      sample(Math.min(a+i/2,b),Math.min(l+j/2,r));
  }
  const population={people:0,triangles:0,track:Infinity,viaduct:Infinity};
  function checkLot(item){
    const {prop=item.pack,alongM,offsetM,turnDeg,scale=1}=item;
    const model=imports.get(prop);
    const figure=folk.get(prop);
    if(figure){
      population.people+=figure.people;
      population.triangles+=costs.get(prop);
    }else if(!model){
      const cost=costs.get(prop);
      const house=houses.includes(prop)||/^(terrace|cottage)_/.test(prop);
      const limit=machines.has(prop)||services.has(prop)?6000:landmarks.includes(prop)?899:house?449:119;
      assert(cost<=limit,prop+' '+cost);
      report.triangles+=cost;
    }
    const {min,max}=model?.bounds||new Box3().setFromObject(scene.getObjectByName(prop),true);
    assert(figure||turnDeg%90===0);
    const exact=v=>figure?v:Math.round(v);
    const c=exact(Math.cos(turnDeg*pi/180)),s=exact(Math.sin(turnDeg*pi/180));
    const corners=[min.x,max.x].flatMap(x=>[min.z,max.z].map(z=>[alongM+scale*(c*z-s*x),offsetM-scale*(c*x+s*z)]));
    const aa=corners.map(p=>p[0]),oo=corners.map(p=>p[1]);
    const a=Math.min(...aa),b=Math.max(...aa),l=Math.min(...oo),r=Math.max(...oo);
    assert(a>=-30&&b<=260&&l>=34&&r<=175,prop);
    const connections=services.get(prop);
    const seat=prop==='park_reader'&&lots.find(lot=>lot.prop==='park_bench'&&lot.item.alongM===alongM
      &&lot.item.offsetM===offsetM&&lot.item.turnDeg===turnDeg);
    if(prop==='park_reader')assert(seat,'reader needs a matching bench');
    clear(a,b,l,r,prop,connections,seat);
    if(connections)checkService(scene,item,connections,lots);
    lots.push({prop,a,b,l,r,item});
    report.station=Math.min(report.station,Math.hypot(Math.max(0,a-75,-75-b),l-30));
    report.lake=Math.min(report.lake,Math.hypot(gap(a,b,lake.alongM),gap(l,r,lake.offsetM)));
    // Bound continuous track clearance from below as in check().
    // (Measured in Thornfield's own along and right: its line need not lie square to the compass.)
    const o0=position('thornfield',0,0),oa=position('thornfield',1,0),oo1=position('thornfield',0,1);
    // The high line passes through the village on a viaduct: there only its 5.8 m deck must be cleared.
    let track=Infinity,viaduct=Infinity;
    for(const t of samples){
      const ta=(t.x-o0.x)*(oa.x-o0.x)+(t.y-o0.y)*(oa.y-o0.y),to=(t.x-o0.x)*(oo1.x-o0.x)+(t.y-o0.y)*(oo1.y-o0.y);
      const d=Math.hypot(gap(a,b,ta),gap(l,r,to))-.5;
      if(t.h>3)viaduct=Math.min(viaduct,d);else track=Math.min(track,d);
    }
    report.track=Math.min(report.track,track);
    report.viaduct=Math.min(report.viaduct,viaduct);
    if(figure){
      population.track=Math.min(population.track,track);
      population.viaduct=Math.min(population.viaduct,viaduct);
    }
    if(model)console.log(prop,{track,viaduct});
  }
  for(const item of [...village.filter(p=>!services.has(p.prop)),...packs,...village.filter(p=>services.has(p.prop))])checkLot(item);
  // Seven clear metres from the forecourt into Market Place, plus both lanes.
  for(const [a,b,l,r] of [[-3.5,3.5,34,44.5],[0,69.5,37.5,44.5],[62.5,69.5,41,82],
    [83.5,90.5,41,73],[107.5,114.5,48,97]])clear(a,b,l,r,'street');
  // Pedestrians can occupy a street, but need the same clearances as
  // buildings, including the full rotated footprint of a hat or parasol.
  for(const item of crowd)checkLot(item);
  assert(population.people>=60&&population.people<=90);
  for(const [prop,{people}] of folk){
    const copies=crowd.filter(p=>p.prop===prop).length;
    assert(copies>0,prop);
    console.log(prop,{copies,people:people*copies});
  }
  console.log('Townsfolk',population);
  console.log('Thornfield',report);
  assert(report.triangles<45000&&report.lake>=230&&report.track>=12&&report.viaduct>=3.4&&report.station>=4);
}

function position(label,alongM,offsetM){
  if(Array.isArray(label))return {x:label[0],y:label[1]};   // (a place by plan coordinates: `at`)
  assert(net.labels[label],label);
  const {seg,d,dir}=locate(net,label,alongM),{x,y,th}=pose(seg,d);
  return {x:x+dir*offsetM*Math.sin(th),y:y-dir*offsetM*Math.cos(th)};
}
function check({scene,meta,costs}){
  checkVillage(scene,costs);
  assert.deepEqual(meta.layout,layout);
  const total=meta.scatter.reduce((n,r)=>n+r.count*r.props.reduce((s,p)=>s+costs.get(p),0)/r.props.length,0);
  assert(total<=900000*(W.scale||1),String(total));   // to the square kilometre: a bigger land is drawn in the same patches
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
  const radius=b=>Math.hypot(Math.max(-b.min.x,b.max.x),Math.max(-b.min.z,b.max.z));
  for(const {node,heightM} of meta.props){
    const b=new Box3().setFromObject(scene.getObjectByName(node),true);
    radii.set(node,radius(b));
    console.log(node,costs.get(node),heightM);
  }
  let clearance=Infinity,nearest='';
  assert.deepEqual(meta.packs,[...packs,...(W.packs||[])]);
  for(const {pack,prop=pack,near,at,alongM,offsetM,scale=1} of [...meta.place,...packs]){
    const p=position(at||near,alongM,offsetM),r=pack?radius(imports.get(pack).bounds)*scale:radii.get(prop);
    if(pack)for(const other of place){
      if(village.includes(other)||crowd.includes(other))continue; // Checked by rectangles above.
      const q=position(other.at||other.near,other.alongM,other.offsetM);
      assert(Math.hypot(p.x-q.x,p.y-q.y)>r+radii.get(other.prop),pack+' / '+other.prop);
    }
    // Raised track is on a viaduct: keep clear of its deck only (checkVillage has done the village, by rectangles).
    const inVillage=!!pack||folk.has(prop)||village.some(v=>v.prop===prop&&v.alongM===alongM&&v.offsetM===offsetM);
    for(const s of samples){
      const d=Math.hypot(s.x-p.x,s.y-p.y)-r-.5;
      if(s.h>3){if(!inVillage)assert(d>=3.4,prop+' under the viaduct at '+near+' '+alongM+' '+offsetM);}
      else if(d<clearance){clearance=d;nearest=prop+' at '+near+' '+alongM+' '+offsetM;}
    }
    for(const {min,max,x,y,th,dir} of stopBounds){
      const lateral=dir*((p.y-y)*Math.cos(th)-(p.x-x)*Math.sin(th));
      const longitudinal=dir*((p.x-x)*Math.cos(th)+(p.y-y)*Math.sin(th));
      assert(lateral<min[0]-r||lateral>max[0]+r||longitudinal<min[2]-r||longitudinal>max[2]+r,prop);
    }
  }
  assert(clearance>=12,nearest+' stands '+clearance.toFixed(1)+' m from the track');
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
  box(x,y,z+s*.08,.99,1.34,.07,glass,2);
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
    box(s*(w/2+.08),h+.22,centre,.09,1.23,.74,glass,2);
  }
  const z=centre+d/2;
  box(0,1.16,z,1.62,2.62,.27,dressed);
  box(0,1.13,z+.16,1.26,2.32,.14,door);
  box(0,1.8,z+.24,.77,.48,.06,glass,2);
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

// Thornfield. Thin mouldings and sash bars are relief layers facing out of
// the masonry. Save the solid geometry for silhouettes and projecting sills.
const copper=0xbb6941,brass=0xe4ae48,iron=0x253539,verdigris=0x467f76,claret=0x822d38;
function panel(x,y,z,w,h,c){
  const a=w/2,b=h/2;
  const points=[[x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z]];
  face(z<0?points.reverse():points,c,c===glass?2:0);   // windows are the Glass finish: lit at dark
}
function sash(x,y,z,w=1.24,h=1.74){
  const d=Math.sign(z)*.025;
  panel(x,y,z+d,w,h,cream);
  panel(x,y,z+2*d,w-.18,h-.18,glass);
  panel(x,y,z+3*d,w-.12,.088,cream);
  panel(x,y,z+4*d,.055,h-.14,cream);
  panel(x,y+h/2+.12,z+d,w+.32,.21,dressed);
  panel(x,y-h/2,z+2*d,w+.3,.14,dressed);
}
function door(x,z,c){
  box(x,1.32,z,1.53,2.64,.25,dressed);
  panel(x,1.29,z+.14,1.24,2.5,c);
  panel(x,2.27,z+.16,1.03,.35,glass);
  for(const s of sides)panel(x+s*.255,1.36,z+.16,.4,1.08,iron);
  box(x,.215,z+.21,1.7,.28,.6,limestone);
}
function shell(w,h,wall,roof){
  prism([[0,-4],[0,4],[h,4],[h+2.14,0],[h,-4]],-w/2,w/2,wall,0,'x');
  for(const s of sides){
    box(0,h+1.08,s*2.13,w,.21,4.86,roof,0,[s*.491]);
    box(0,h-.055,s*4.21,w,.22,.19,iron);
    box(0,.32,s*4,w,.54,.12,0x674638);
  }
  box(0,h+2.24,0,w,.19,.28,tile);
  chimney(w/2-.76,0,h+3.08);
  box(-w/2+.17,h/2,4.12,.14,h,.16,copper);
}
for(const [name,wall,paint,roof,hand] of [
  ['terrace_red',brick,verdigris,slate,1],['terrace_buff',0xc49569,claret,0x525560,-1],
  ['terrace_rose',0xaf6252,0x344c67,0x3c4855,-1],
  ['cottage_sage',0xb27a59,ivy,slate,1],['cottage_russet',0x954a39,claret,slate,-1]
]){
  node(name);
  const low=name.startsWith('cottage');
  shell(6,low?4.9:6.3,wall,roof);
  door(hand*1.56,4,paint);
  sash(-hand*1.02,1.64,4,1.64);
  for(const s of sides){
    sash(s*1.44,low?3.82:4.68,4,1.23,low?1.32:1.84);
    for(const y of [1.64,low?3.82:4.68])sash(s*1.44,y,-4,1.12,1.38);
  }
  if(!low){
    box(0,3.17,4,6,.18,.21,dressed);
    box(hand*1.56,2.83,4.2,2,.19,.79,roof,0,[.19]);
    if(name==='terrace_rose'){
      // Supply and condensate sockets behind the mill row.
      for(const [x,y,r] of [[.5,3.47,.33],[1.22,2.6,.19]])spindle(x,y,-4,-4.32,r,brass,8);
    }
  }
}
for(const [name,paint,stripe] of [['baker',0x96392a,0xde7639],['chemist',0x195c53,0x329678],
  ['draper',0x344664,0x506daa],['ironmonger',iron,0x9b3734],['public_house',claret,brass]]){
  node(name);
  const pub=name==='public_house',w=pub?10:6;
  shell(w,6.7,pub?0xe1c596:brick,slate);
  for(const x of pub?[-3.3,0,3.3]:[-1.42,1.42]){
    sash(x,5.05,4);
    sash(x,5.05,-4);
    sash(x,1.67,-4);
  }
  box(0,1.87,4.07,w-.08,3.45,.28,paint);
  panel(0,3.21,4.24,w-.33,.52,brass);
  panel(0,3.21,4.26,w-.43,.42,paint);
  door(pub?0:1.92,4.24,oak);
  for(const x of pub?[-3,3]:[-.86]){
    panel(x,1.69,4.23,3.54,1.94,glass);
    for(const i of [-1,0,1])panel(x+i*.88,1.69,4.25,.075,1.94,cream);
    panel(x,2.19,4.27,3.54,.09,cream);
    box(x,.68,4.27,3.72,.14,.24,brass);
  }
  if(pub){
    box(3.8,4.1,5.15,.13,.13,2.4,iron);
    box(3.8,3.28,5.76,.18,1.56,1.18,brass);
    for(const s of sides){
      const x=3.8+s*.1;
      const board=[[x,2.59,5.25],[x,3.97,5.25],[x,3.97,6.27],[x,2.59,6.27]];
      face(s>0?board:board.reverse(),paint);
    }
    rod([3.68,3.28,5.76],[3.92,3.28,5.76],.37,brass,0,6);
  }else{
    for(let i=0;i<11;i++){
      const x=(i-5)*.51,c=i%2?cream:stripe;
      leaf([[x-.255,2.5,5.66],[x+.255,2.5,5.66],[x+.255,2.96,4.2],[x-.255,2.96,4.2]],c);
      panel(x,2.39,5.66,.51,.23,c);
    }
    // Trade emblems on the fascia: loaf, apothecary cross, cloth bolts, hammer.
    if(name==='baker')face([[-.59,3.08,4.29],[.59,3.08,4.29],[.42,3.33,4.29],[0,3.39,4.29],[-.42,3.33,4.29]],cream);
    if(name==='chemist'){
      spindle(2.27,5.35,-4,-4.32,.32,iron,10);
      panel(0,3.21,4.29,.13,.4,cream);
      panel(0,3.21,4.3,.41,.13,cream);
    }
    if(name==='draper')for(const i of [-1,0,1])panel(i*.22,3.21,4.29,.17,.34,i?cream:stripe);
    if(name==='ironmonger'){
      panel(0,3.2,4.29,.08,.34,brass);
      panel(0,3.33,4.3,.46,.12,brass);
    }
  }
}

node('town_hall');
// End journals reach the outer faces of the porch and works eaves.
function journal(x,y,z,length,r,n,axis='z'){
  const ring=d=>Array.from({length:n},(_,i)=>{
    const a=i*2*pi/n,u=r*Math.cos(a),v=r*Math.sin(a);
    return axis==='z'?[x+u,y+v,z+d]:[x+d,y+u,z+v];
  });
  band(ring(0),ring(length),brass);
}
journal(3,4.5,7.38,.54,.31,5);
gable(0,0,16,11,8.6,3.2,0xa34d38,slate);
for(const s of sides){
  for(const x of [-6,-3,0,3,6]){
    sash(x,6.38,s*5.5,1.57,2.32);
    if(x)sash(x,2.37,s*5.5,1.56,2.52);
  }
  for(const y of [.43,4.31,8.4])box(0,y,s*5.52,16.2,.37,.41,dressed);
  for(const z of [-4,4])box(s*8,4.35,z,.46,8.7,.64,limestone);
}
arch(0,0,5.61,2.86,4.05,dressed);
arch(0,0,5.68,2.34,3.73,oak);
for(const x of [-2.5,-1.68,1.68,2.5])rod([x,0,6.82],[x,4.46,6.82],.265,dressed,0,5);
box(0,.23,6.5,6.4,.46,2.86,limestone);
prism([[-3.33,4.26],[3.33,4.26],[0,6.05]],5.5,7.48,dressed);
box(0,12.25,0,4,5.5,4,limestone);
box(0,15,0,4.56,.41,4.56,iron);
for(const s of sides){
  rod([0,13.35,s*1.99],[0,13.35,s*2.12],1.36,iron,0,10);
  rod([0,13.35,s*2.11],[0,13.35,s*2.15],1.16,cream,0,10);
  beam([0,13.35,s*2.2],[.65,14.11,s*2.2],.1,.1,iron);
  beam([0,13.35,s*2.2],[-.58,13.74,s*2.2],.14,.14,iron);
}
rod([0,15.18,0],[0,18.45,0],3.24,verdigris,0,8,.15);
// A gold docking collar on a stayed mast.
rod([0,18,0],[0,23,0],.24,iron,0,6,.67);
for(const s of sides)beam([s*2.1,15.3,0],[0,21,0],.12,.12,brass);
rod([0,22.5,0],[0,23.44,0],.43,brass,0,8,1.64);

node('chapel');
prism([[-4.5,0],[4.5,0],[4.5,6.6],[0,10.62],[-4.5,6.6]],-8,8,0xbd9272);
for(const s of sides){
  box(s*2.38,8.64,0,6.48,.26,16.6,slate,0,[0,0,-s*.73]);
  arch(s*2.93,1.35,7.99,1.54,4.85,dressed);
  arch(s*2.93,1.51,8.04,1.23,4.38,glass);
  for(const z of [-6,-2,2,6]){
    prism([[1.3,z-.97],[1.3,z+.97],[4.47,z+.97],[5.76,z],[4.47,z-.97]],s*4.5-.05,s*4.5+.05,glass,0,'x');
    box(s*4.58,3.27,z,.14,3.95,.1,cream);
    box(s*4.53,3,z+1.6,.79,6,.58,limestone);
  }
}
arch(0,0,8,3.35,4.5,dressed);
arch(0,0,8.06,2.74,4.05,oak);
rod([0,6.82,8],[0,6.82,8.2],1.31,dressed,0,12);
rod([0,6.82,8.2],[0,6.82,8.24],1.09,glass,0,12);
for(let i=0;i<4;i++)box(0,6.82,8.29,.1,2.2,.09,cream,0,[0,0,i*pi/4]);
box(0,10.65,6.7,2.32,3.6,2.32,limestone);
arch(0,10.3,7.83,1.35,1.83,iron);
rod([0,12.4,6.7],[0,16,6.7],1.84,slate,0,8,.04);
box(0,16.27,6.7,.14,1.54,.14,brass);
box(0,16.52,6.7,.93,.14,.14,brass);

node('foundry');
journal(-9.32,3.16,-3.25,.34,.45,3,'x');
gable(0,-2,18,10,6.6,3.25,0x884432,slate);
for(const x of [-7,-4,4,7]){
  for(const z of [3,-7])sash(x,3.54,z,2.22,3.24);
  box(x-1.45,3.25,3,.46,6.5,.58,brick);
}
box(0,2.6,3,4.45,5.2,.36,iron);
for(const s of sides)beam([0,.52,3.2],[s*2,4.91,3.2],.16,.14,copper);
rod([-7,0,-4],[-7,25,-4],1.61,brick,0,12,.56);
for(const y of [20,24,25])rod([-7,y,-4],[-7,y+.45,-4],1.14,0x563635,0,8);
rod([-7,25.45,-4],[-7,25.5,-4],.78,iron,0,10);
// Horizontal boiler in front of the engine room.
rod([3,2,5.27],[8,2,5.27],1.47,iron,0,12);
for(const x of [3.3,5.5,7.7]){
  rod([x,2,5.27],[x+.22,2,5.27],1.53,brass,0,8);
  box(x,.52,5.27,.55,1.04,2.22,limestone);
}
for(const x of [4,7]){
  rod([x,3,5.27],[x,6,5.27],.22,copper,0,5);
  rod([x,5.81,5.47],[x,5.81,3],.22,copper,0,5);
}
// A toothed sun and pinion on the foundry's wind arrow.
box(0,11.28,-2,.15,3.63,.15,brass);
box(0,12.84,-2,4,.14,.17,brass);
prism([[1.6,12.36],[2.61,12.84],[1.6,13.32]],-2.1,-1.9,brass);
for(const [x,r] of [[-.52,.74],[.69,.42]]){
  rod([x,11.68,-2.11],[x,11.68,-1.89],r,brass,0,10);
  for(let i=0;i<10;i++){
    const a=i*pi/5;
    const tooth=(u,v)=>[x+r*(u*Math.sin(a)+v*Math.cos(a)),11.68+r*(u*Math.cos(a)-v*Math.sin(a)),-2];
    leaf([tooth(.9,-.14),tooth(1.18,-.14),tooth(1.18,.14),tooth(.9,.14)],brass);
  }
}
node('gasholder');
rod([0,0,0],[0,9.85,0],7.65,0x526763,0,16);
rod([0,9.85,0],[0,11.11,0],7.65,0x697c78,0,16,.27);
for(const y of [.3,4.9,9.57])rod([0,y,0],[0,y+.24,0],8.1,iron,0,16);
// The guide frame continues above the bell. Only the rim is solid at the top.
for(let i=0;i<12;i++){
  const pt=(j,y)=>[8*Math.sin(j*pi/6),y,8*Math.cos(j*pi/6)];
  beam(pt(i,13.88),pt(i+1,13.88),.28,.26,iron);
  beam(pt(i,0),pt(i,14.42),.26,.26,iron);
  beam(pt(i,9.71),pt(i+1,13.88),.14,.14,iron);
  beam(pt(i,13.88),pt(i+1,9.71),.14,.14,iron);
}

node('bandstand');
rod([0,0,0],[0,.68,0],4.2,limestone,0,8);
rod([0,.68,0],[0,.92,0],4,claret,0,8);
for(let i=0;i<8;i++){
  const pt=(j,y)=>[3.64*Math.sin(j*pi/4),y,3.64*Math.cos(j*pi/4)];
  rod(pt(i,.9),pt(i,4.95),.116,iron,0,5);
  beam(pt(i,4.86),pt(i+1,4.86),.24,.22,brass);
  if(i!==0){
    beam(pt(i,1.87),pt(i+1,1.87),.1,.1,iron);
    for(let j=1;j<=3;j++){
      const [x,,z]=pt(i,0).map((v,k)=>v+(pt(i+1,0)[k]-v)*j/4);
      beam([x,.91,z],[x,1.89,z],.066,.066,iron);
    }
  }
}
rod([0,4.86,0],[0,6.83,0],4.44,verdigris,0,8,.19);
rod([0,6.82,0],[0,8.23,0],.86,brass,0,8,.05);

// Light fittings and yard goods. Open sleeves share their end rings.
function sleeve(x,z,y,h,r,t,c,n=8,cap=false){
  const ring=(level,radius)=>Array.from({length:n},(_,i)=>[x+radius*Math.sin(i*2*pi/n),level,z+radius*Math.cos(i*2*pi/n)]);
  const upper=ring(h,t);
  band(ring(y,r),upper,c);
  if(cap)face(upper,c);
}
node('market_cross');
for(let i=0;i<3;i++)box(0,.15+i*.3,0,3-i*.56,.3,3-i*.56,limestone);
sleeve(0,0,.9,1.76,.84,.62,dressed,8,true);
sleeve(0,0,1.76,5.52,.38,.25,limestone);
box(0,5.63,0,.92,.32,.92,dressed);
box(0,6.58,0,.34,1.74,.34,limestone);
box(0,6.78,0,1.52,.35,.36,limestone);
node('trough');
box(0,.47,0,3.43,.99,1.3,limestone);
box(0,.99,0,3.13,.08,1,0x527a7b);
for(const s of sides){
  box(0,1,s*.6,3.5,.29,.2,dressed);
  box(s*1.65,1,0,.2,.29,1,dressed);
}
box(-1.54,1.16,0,.44,1.63,.44,limestone);
rod([-1.35,1.66,0],[-.97,1.66,0],.095,brass,0,6);
node('gas_lamp');
sleeve(0,0,0,.9,.26,.18,iron);
sleeve(0,0,.9,3.68,.14,.086,iron);
sleeve(0,0,3.59,3.79,.12,.29,brass);
sleeve(0,0,3.79,4.48,.28,.42,0xffe49a,4);
sleeve(0,0,4.48,4.83,.51,.04,iron,4,true);
for(const s of sides)for(const [x,z] of [[s,0],[0,s]])
  beam([x*.28,3.79,z*.28],[x*.42,4.48,z*.42],.04,.04,iron);
node('pillar_box');
sleeve(0,0,0,.38,.35,.35,iron);
sleeve(0,0,.38,1.56,.31,.31,0xc92b26,10);
sleeve(0,0,1.56,1.72,.4,.4,0xa52222,10);
sleeve(0,0,1.72,1.88,.4,.09,0xe13825,10,true);
panel(0,1.33,.317,.39,.1,iron);
panel(0,1.01,.317,.23,.31,cream);
node('garden_wall');
box(0,.66,0,.33,1.32,6,brick);
box(0,1.36,0,.44,.17,6,limestone);
for(const s of sides){
  box(0,.79,s*2.75,.5,1.58,.5,brick);
  box(0,1.63,s*2.75,.56,.14,.5,dressed);
}
node('lime_tree');
sleeve(0,0,0,4.41,.31,.16,bark,6);
for(const s of sides){
  beam([0,2.85,0],[s*1.26,4.7,.4],.2,.19,bark);
  tuft(s*1.09,5.12,.38,1.77,1.97,2.06,s>0?0x698734:0x577631);
}
tuft(.13,6.44,-.4,2.25,2.21,2.14,0x8aa340);
tuft(.16,4.76,-1.28,1.75,1.48,1.47,0x607e33);
node('park_bench');
for(const s of sides){
  box(s*.82,.39,0,.13,.78,.52,iron);
  box(s*.82,.9,-.25,.12,.86,.1,iron);
}
for(const z of [-.19,0,.19])box(0,.77,z,2.18,.085,.17,wood);
for(const y of [1.06,1.28])box(0,y,-.18,2.18,.17,.08,wood);
node('rose_bed');
box(0,.28,0,3.9,.56,1.22,limestone);
box(0,.75,0,3.8,.61,1.13,ivy);
for(const x of [-1.39,-.51,.48,1.33])tuft(x,1.1,.14*Math.sin(x),.46,.28,.44,x>0?claret:0xd46250);
node('barrel');
sleeve(0,0,0,.59,.34,.42,wood);
sleeve(0,0,.59,1.13,.42,.34,wood,8,true);
for(const y of [.31,.88])sleeve(0,0,y,y+.08,.403,.403,iron);
node('crate');
box(0,.53,0,.92,1.06,.9,wood);
for(const s of sides){
  for(const y of [.26,.99])box(0,y,s*.47,.95,.11,.08,0xc99a65);
  beam([-.39,.26,s*.47],[.39,.99,s*.47],.1,.08,0xc99a65);
}

// Silhouettes seen from either side of the cart. Square-section legs
// and shafts have no end caps where they meet the body or the setts.
function spar(a,b,w,c){
  const d=new Vector3(...b).sub(new Vector3(...a)).normalize();
  const u=d.clone().cross(new Vector3(1,0,0)).normalize(),v=d.clone().cross(u);
  const ring=p=>[u,v,u.clone().negate(),v.clone().negate()].map(t=>new Vector3(...p).addScaledVector(t,w).toArray());
  band(ring(a),ring(b),c);
}
node('horse_cart');
box(0,1.07,-1.2,1.48,.67,1.98,0x985633);
for(const s of sides){
  const wheel=Array.from({length:8},(_,i)=>[s*.75,.8+.65*Math.sin(i*pi/4),-1.19+.65*Math.cos(i*pi/4)]);
  face(s>0?wheel.reverse():wheel,iron);
  leaf([[s*.13,1.92,1.62],[s*.16,2.21,1.57],[s*.13,1.94,1.81]],oak);
  spar([s*.43,.98,-.38],[s*.34,1.21,1.43],.064,oak);
  for(const z of [.42,1.46])spar([s*.23,0,z+s*.12],[s*.23,1.19,z],.114,oak);
}
prism([[.93,.19],[1.55,.19],[1.58,1.48],[1.04,1.65]],-.32,.32,0x84452a,0,'x');
prism([[1.15,1.36],[1.51,1.19],[2.06,1.62],[1.82,2.07]],-.19,.19,oak,0,'x');
prism([[1.64,1.81],[1.98,1.74],[1.72,2.34],[1.51,2.24]],-.18,.18,0x975033,0,'x');
leaf([[0,1.52,.23],[0,1.39,-.12],[0,.57,-.1],[0,.83,.12]],iron);

node('sweeper');
for(const s of sides){
  spar([s*.18,0,-s*.11],[s*.12,.91,0],.135,iron);
  spar([s*.32,1.39,0],[.43,1.03+s*.18,.35],.098,copper);
}
sleeve(0,0,.81,1.49,.25,.39,verdigris,5,true);
sleeve(0,0,1.49,1.93,.25,.25,brass,6);
for(const s of sides)panel(s*.09,1.77,.26,.076,.09,iron);
sleeve(0,0,1.93,2.01,.36,.36,iron,5,true);
sleeve(0,0,2.01,2.25,.21,.24,iron,5,true);
// Butterfly winding key projecting from the automaton's back.
leaf([[0,1.18,-.28],[0,1.18,-.7],[0,1.26,-.7],[0,1.26,-.28]],brass);
for(const s of sides)leaf([[0,1.22,-.69],[s*.23,1.06,-.69],[s*.23,1.38,-.69]],brass);
spar([.46,.26,.79],[.41,1.66,.02],.048,wood);
box(.46,.26,.79,.81,.29,.27,0xd7a552);

// The power works. All wheels face +Z. The pack writer checks a flat scenery
// library, so draw each moving mesh standing on its own datum first. At export
// it hangs below a pivot, with this datum subtracted in the mesh translation.
const machines=new Map(), pivots=new Map();
const green=0x155449, gold=0xffcb64, black=0x22232a;
function machine(name,a,o,turn,rpm,smoke){
  street(name,a,o,turn);
  node(name);
  const moving=[];
  machines.set(name,{...(rpm?{moving}:{}),...(smoke?{smoke} : {})});
  return (part,x,y,z,datum,kind='spin',swing,phase=0,axis='z')=>{
    const key=name+'_'+part;
    node(key);
    pivots.set(key,{name,at:[x,y,z],datum});
    moving.push({node:key,kind,axis,perMin:rpm,...(swing===undefined?{}:{swing}),phase});
  };
}
function spindle(x,y,z,end,r,c=iron,n=12){
  rod([x,y,z],[x,y,end],r,c,1,n);
}
function upright(x,z,lo,hi,r,c,n=12){
  rod([x,lo,z],[x,hi,z],r,c,1,n);
}
function bed(w,d,h=.65){
  box(0,h/2,0,w,h,d,brick);
  box(0,h-.06,0,w+.12,.19,d+.12,dressed);
  box(0,h+.09,0,w-.22,.14,d-.22,iron,1);
}
function column(x,z,h,base=0){
  box(x,base+.38,z,.79,.76,.79,limestone);
  rod([x,base+.71,z],[x,h,z],.245,green,1,8,.68);
  for(const y of [base+.85,h-.25])upright(x,z,y-.1,y+.1,.29,brass,8);
  box(x,h,z,.69,.3,.66,green,1);
}
function cylinder(x,z,lo,hi,r,c){
  upright(x,z,lo,hi,r,c,16);
  for(const y of [lo,hi]){
    upright(x,z,y-.085,y+.085,r+.09,iron);
    upright(x,z,y-.035,y+.035,r+.105,brass);
  }
  upright(x,z,hi,hi+.23,r*.45,copper);
}
// Turn a flanged rim with contrasting running surface and painted spokes.
function wheel(r,c,n=32,arms=8){
  const rim=(radius,z)=>Array.from({length:n},(_,i)=>{
    const a=i*2*pi/n;
    return [radius*Math.cos(a),r+radius*Math.sin(a),z];
  });
  const rings=[rim(r,-.16),rim(r,.16),rim(r*.9,.16),rim(r*.9,-.16)];
  for(let k=0;k<4;k++)for(let i=0;i<n;i++){
    const j=(i+1)%n,a=rings[k],b=rings[(k+1)%4];
    face([a[i],a[j],b[j],b[i]],k===0?iron:k===2?c:brass,1);
  }
  for(let i=0;i<arms;i++){
    const a=i*2*pi/arms;
    box(.48*r*Math.cos(a),r+.48*r*Math.sin(a),0,.88*r,.093*r,.21,c,1,[0,0,a]);
  }
  spindle(0,r,-.23,.23,.21*r,c);
  spindle(0,r,.23,.29,.145*r,gold);
  // A heavy crescent opposite the throw makes a turn legible at a distance.
  if(r>1){
    for(let i=-2;i<=2;i++){
      const a=pi+i*.16;
      box(.82*r*Math.cos(a),r+.82*r*Math.sin(a),0,.18*r,.135*r,.26,c,1,[0,0,a]);
      spindle(.82*r*Math.cos(a),r+.82*r*Math.sin(a),.13,.175,.054,gold,6);
    }
  }
}
// Pin at +X: y = R sin(p), x = R sin(p+90). A rectangular Scotch
// yoke takes up the transverse travel without a stretching connecting rod.
function yoke(R,vertical=false,h=vertical ? .25 : R+.3){
  for(const s of sides){
    box(vertical?0:s*.19,h+(vertical ? .19*s : 0),0,vertical?2*R+.6:.12,vertical ? .12 : 2*R+.6,.15,green,1);
    box(vertical?s*(R+.23):0,h+(vertical?0:s*(R+.23)),0,vertical ? .14 : .32,vertical ? .32 : .14,.16,brass,1);
  }
}
function crank(y,R,z=.52){
  box(R/2,y,z-.22,R,.26,.13,claret,1);
  spindle(R,y,z-.3,z+.1,.13,brass);
  spindle(R,y,z+.1,z+.19,.21,gold);
}
function pipe(points,r=.16){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    rod(a,b,r,copper,1,10);
    const d=new Vector3(...b).sub(new Vector3(...a)).normalize();
    for(const p of [a,b])rod(p,new Vector3(...p).addScaledVector(d,p===a ? .12 : -.12).toArray(),r*1.4,brass,1,10);
  }
}
function horizontalCylinder(x,end,y,z,r,base=.75){
  rod([x,y,z],[end,y,z],r,green,1,16);
  for(const a of [x,(x+end)/2,end])rod([a-.09,y,z],[a+.09,y,z],r+.07,brass,1,16);
  for(const a of [x,end])box(a,(base+y-r)/2,z,.48,y-r-base+.2,r*1.6,iron,1);
  // Valve chest with a brass-rimmed pressure dial.
  const mid=(x+end)/2;
  box(mid,y+r,z,1.02,.49,r,claret,1);
  upright(mid,z,y+r+.17,y+r+.68,.092,brass);
  spindle(mid,y+r+.69,z-.08,z+.12,.36,brass,16);
  spindle(mid,y+r+.69,z+.12,z+.14,.295,cream,16);
  beam([mid,y+r+.69,z+.16],[mid+.15,y+r+.86,z+.16],.044,.04,black,1);
}

// Mill yard. Open colonnade on the railway side, windows in the back wall.
{
  const move=machine('mill_engine',39,65,90,42);
  // Two floors put the open engine gallery above the terrace roofs.
  box(0,4.8,0,11.68,9.6,4.46,brick);
  for(const h of [.54,4.88,9.28])box(0,h,0,11.84,.33,4.64,dressed);
  for(const x of [-4.47,-1.67,1.13,3.93]){
    for(const y of [1.13,5.52]){
      arch(x,y,2.24,2.22,3.32,dressed);
      arch(x,y,2.37,1.9,3.13,glass);
      box(x,y+1.57,2.51,.11,3.1,.06,iron);
      for(const dy of [1.11,2.22])box(x,y+dy,2.51,1.9,.09,.06,iron);
      sash(x,y+1.52,-2.24,1.86,2.76);
    }
  }
  box(0,9.58,0,11.84,.46,5.8,iron,1);
  // A belt outside the front wall links the two equal pulleys.
  for(const s of sides)box(4.6+.55*s,9.85,2.7,.06,9,.26,oak);
  spindle(4.6,5.35,2.15,3,.17);
  pipe([[6,4.6,-1.45],[5.68,4.6,-1.45],[5.68,13.6,-1.45]],.22);
  box(0,12.64,-2.53,11.6,6,.35,brick);
  for(const x of [-4,-2,0,2,4])sash(x,12.9,-2.34,1.54,3.88);
  for(const s of sides){
    column(s*5.42,2.48,15.48,9);
    beam([s*5.42,14.25,2.48],[s*4.1,15.48,2.48],.24,.21,green,1);
    box(0,16.09,1.5*s,12,.21,3.06,slate,0,[s*.31]);
  }
  box(0,16.58,0,12,.18,.32,verdigris);
  box(0,15.46,2.48,11.65,.4,.38,green,1);
  box(0,15.46,2.69,11.65,.085,.06,brass,1);
  // Rear steam main from the boiler house, gland and crosshead guides.
  pipe([[5.68,13.6,-1.45],[-4.25,13.6,-1.45],[-4.25,13.6,1.12],[-4.25,12.81,1.12]]);
  horizontalCylinder(-5,-3.12,12.35,1.12,.72,9.75);
  for(const s of sides)box(-1.73,12.35+s*.39,1.12,2.76,.16,.49,iron,1);
  column(2.5,-.71,12.35,9);
  spindle(2.5,12.35,-.8,.6,.19);
  spindle(4.6,14.35,-.7,3,.17);
  beam([4.6,14.35,-.56],[4.6,15.5,-.56],.39,.39,green,1);
  for(const s of sides){
    const dx=s*.7*2/2.9,dy=-s*.7*2.1/2.9;
    beam([2.5+dx,12.35+dy,-.12],[4.6+dx,14.35+dy,-.12],.07,.31,oak);
  }
  for(const [part,x,y] of [['driver',2.5,12.35],['takeoff',4.6,14.35]]){
    move(part,x,y,-.12,.7);
    wheel(.7,claret,20,6);
  }
  for(const [part,y] of [['head',14.35],['foot',5.35]]){
    move(part,4.6,y,2.7,.55);
    wheel(.55,green,20,6);
  }
  const R=.84;
  move('wheel',2.5,12.35,.6,2.38);
  wheel(2.38,green,40,10);
  crank(2.38,R);
  move('crosshead',2.5,12.35,1.12,R+.3,'slide',R,90,'x');
  yoke(R);
  box(-4.16,R+.3,0,.72,.62,.5,claret,1);
  rod([-6.5,R+.3,0],[-.18,R+.3,0],.135,brass,1,10);
}

// The boiler and the two services leaving the mill yard.
{
  machine('boiler_house',28.5,65,90,0,[{at:[2.54,18,-1],perSecond:1.45,sizeM:1.28,shade:.32}]);
  bed(8.6,5.7);
  gable(-1.8,-.78,4.74,3.48,4.85,1.5,brick,slate);
  for(const x of [-3,-.6]){
    arch(x,.72,1,1.95,3.62,dressed);
    arch(x,.72,1.07,1.64,3.39,iron);
    for(let j=0;j<4;j++)box(x,1.18+j*.25,1.19,1.24,.12,.08,0xff8833,5);
    for(const s of sides)box(x+.35*s,1.57,1.26,.08,1.13,.08,iron,1);
  }
  box(2.54,1.73,-1,3.45,3.46,3.45,brick);
  rod([2.54,3,-1],[2.54,17.5,-1],1.59,brick,0,16,.58);
  for(const y of [3.4,7,11,15,17.45]){
    const r=1.86-.046*y;
    upright(2.54,-1,y-.09,y+.09,r,iron,16);
  }
  upright(2.54,-1,17.56,17.98,1.19,claret,16);
  upright(2.54,-1,17.98,18,.83,black,16);
  pipe([[-1.8,5.59,-1.45],[-1.8,4.6,-1.45],[-4.499,4.6,-1.45]],.22);
  pipe([[0,3.47,.91],[0,3.47,3]],.24);
  pipe([[.33,2.6,.91],[.72,2.6,.91],[.72,2.6,3]],.12);
}
{
  machine('steam_main',28.5,59.67,90,0);
  for(const z of [-1.55,1.55]){
    column(0,z,2.96);
    box(.26,3,z,1.65,.25,.42,green,1);
    beam([0,2.06,z],[.78,3,z],.16,.15,green,1);
  }
  for(const [x,y,r] of [[0,3.47,.24],[.72,2.6,.12]]){
    pipe([[x,y,-2.33],[x,y,2.347]],r);
    for(const z of [-1.55,1.55])spindle(x,y,z-.12,z+.12,r+.08,iron);
  }
  upright(0,0,3.52,4.29,.1,brass);
  upright(0,0,4.27,4.41,.44,claret);
}
// The mill's high takeoff enters a right-angle gear case. The shaft runs
// along the back lane into the chemist. Paired leather belts are stationary.
{
  const move=machine('line_shaft',42.5,60,0,42);
  for(const z of [-7.44,-.25,6.99]){
    column(0,z,5.06);
    spindle(0,5.35,z-.26,z+.26,.34,green);
    for(const s of sides)beam([0,3.7,z],[s*.66,5,z],.16,.17,green,1);
    box(0,4.98,z,1.56,.17,.41,green,1);
  }
  box(0,5.35,-8.1,.87,.88,.88,green,1);
  rod([-2,5.35,-8.1],[0,5.35,-8.1],.17,iron,1,10);
  spindle(0,5.35,-8.46,7.63,.14);
  for(const x of [0,-1.73])box(x,5.35,7.63,.53,.56,.56,green,1);
  rod([-1.73,5.35,7.63],[0,5.35,7.63],.14,iron,1,10);
  spindle(-1.73,5.35,7.63,8.17,.14);
  for(const z of [-5.6,4.81]){
    column(0,z-.44,1.72);
    spindle(0,2,z-.62,z+.26,.16);
    for(const s of sides)box(.69*s,3.675,z,.065,3.35,.31,oak);
  }
  for(const z of [-5.6,4.81]){
    for(const y of [2,5.35]){
      move((y===2?'lower':'upper')+(z<0?'_west':'_east'),0,y,z,.7);
      wheel(.7,claret,20,6);
    }
  }
}

// Pump beside the gas bell. With a 3.15 m arm the lateral drift at
// maximum throw is 11 cm, taken up inside the slotted brass end shoes.
{
  const move=machine('beam_pump',141.6,94,0,27);
  bed(10.62,3.88);
  const arm=3.15,R=.81;
  for(const z of [-.9,.44]){
    column(0,z,7.38);
    for(const s of sides)beam([s*1.56,.65,z],[0,5.55,z],.24,.25,green,1);
  }
  spindle(0,7.64,-1.25,1.38,.32);
  cylinder(-arm,1.12,.85,3.93,.8,claret);
  pipe([[-arm,2.21,1.12],[-arm,2.21,-1.36],[0,2.21,-1.36],[0,2.21,-2.139]],.23);
  column(arm,-.41,3.01);
  spindle(arm,3.01,-.81,.81,.21);
  move('wheel',arm,3.01,.6,1.94);
  wheel(1.94,claret);
  crank(1.94,R);
  move('walking_beam',0,7.64,1.12,.42,'rock',Math.asin(R/arm)*180/pi);
  prism([[-3.47,.24],[0,0],[3.47,.24],[3.47,.6],[0,.84],[-3.47,.6]],-.19,.19,green,1);
  for(const s of sides){
    beam([0,.42,.21],[s*arm,.42,.21],.07,.055,brass,1);
    spindle(s*arm,.42,-.33,.33,.3,brass);
  }
  spindle(0,.42,-.32,.34,.42,iron);
  spindle(0,.42,.34,.39,.26,gold);
  move('pitman',arm,3.01,1.12,.25,'slide',R,0,'y');
  yoke(R,true);
  upright(0,0,.44,4.88,.115,brass);
  box(0,4.88,0,.68,.35,.29,claret,1);
  move('plunger',-arm,7.64,1.12,4.94,'slide',-R,0,'y');
  upright(0,0,0,4.94,.155,brass);
  box(0,4.94,0,.68,.35,.29,claret,1);
}

// Market Place caloric engine. Two slots at right angles on successive
// steps of one crank give exactly a quarter cycle between the pistons.
{
  const move=machine('caloric_engine',60.9,94.25,90,51);
  bed(7.9,5.2);
  const x=-2.1,y=4.5,R=.58;
  for(const z of [-1.66,-.5]){
    column(x,z,y-.28);
    for(const s of sides)beam([x+s*1.32,.75,z],[x,y-.52,z],.2,.21,green,1);
  }
  spindle(x,y,-3.81,.46,.21);
  spindle(x,y,-3.81,-3.55,.48,green);
  spindle(x,y,-2.82,-2.61,.34,brass);
  horizontalCylinder(1.45,3.58,y,1.28,.61);
  cylinder(x,.92,1.94,2.79,.79,copper);
  for(const h of [2.45,2.59,2.73])upright(x,.92,h,h+.064,.94,green,16);
  for(const s of sides)upright(x+.96*s,.92,.73,2.83,.13,green);
  upright(x,.92,.77,1.12,.85,iron);
  upright(x,.92,1.11,1.23,.93,brass);
  for(let i=-2;i<=2;i++){
    const a=x+i*.27;
    rod([a,1.23,.97],[a+.12,2.03-.1*Math.abs(i),.94],.23,0xffab24,5,7,.05);
  }
  pipe([[x,2.26,.92],[2.87,2.26,.92],[2.87,2.26,1.28],[2.87,4.08,1.28]],.14);
  move('wheel',x,y,.4,1.89);
  wheel(1.89,claret,36,12);
  crank(1.89,R,.52);
  spindle(R,1.89,.61,1.05,.13,brass);
  spindle(R,1.89,1,1.12,.21,gold);
  move('displacer',x,y,.92,2.21,'slide',R,0,'y');
  yoke(R,true,2.21);
  upright(0,0,0,2.03,.12,brass);
  move('power',x,y,1.28,R+.3,'slide',R,90,'x');
  yoke(R);
  rod([.19,R+.3,0],[4.4,R+.3,0],.13,brass,1);
  box(2.64,R+.3,0,.63,.47,.4,claret,1);
}

// Foundry hoist. The sun, carrier and planet share one turn: the prop
// format has no counter-rotation about a moving centre. Stagger the teeth
// by half a pitch to keep them engaged. The planet pin drives a slotted rod.
function cog(x,y,r,phase,c){
  spindle(x,y,.32,.49,r-.05,c,24);
  spindle(x,y,.49,.51,r*.71,iron,16);
  spindle(x,y,.51,.54,r*.37,brass);
  for(let i=0;i<16;i++){
    const a=(i+phase)*pi/8;
    box(x+r*Math.cos(a),y+r*Math.sin(a),.405,.14,.094,.16,c,1,[0,0,a]);
  }
}
{
  const move=machine('planet_hoist',129.8,55,90,32);
  const x=-2.45,y=3.16,R=1.2;
  bed(10.62,9.5);
  horizontalCylinder(2.63,5,y,3.89,.83);
  for(const s of sides)box(1.2,y+s*.46,3.89,3.26,.16,.5,iron,1);
  spindle(x,y,-6.67,3.2,.23);
  spindle(x,y,-6.67,-6.44,.51,green);
  for(const z of [-4.13,-1.75,2.44])column(x,z,y-.23);
  // The hoisting rope passes over two crown sheaves to a guided skip.
  for(const a of [x,2.7]){
    for(const z of [-3.75,-2.25])column(a,z,7.57);
    spindle(a,7.35,-3.84,-2.16,.13);
  }
  for(const z of [-3.75,-2.25]){
    box(.12,7.81,z,6.8,.28,.36,green,1);
    for(const s of sides)beam([.12+s*2.57,6.14,z],[.12+s,7.7,z],.19,.16,green,1);
  }
  box(.125,7.95,-3,5.15,.075,.08,black);
  upright(x-.6,-3,y,7.35,.044,black);
  upright(3.3,-3,5.32,7.35,.052,black);
  move('flywheel',x,y,3.2,2.31);
  wheel(2.31,green,40,10);
  cog(0,2.31,R/2,0,brass);
  cog(R,2.31,R/2,.5,copper);
  spindle(R,2.31,.54,.86,.13,gold);
  spindle(R,2.31,.82,.91,.21,brass);
  move('rod',x,y,3.89,R+.3,'slide',R,90,'x');
  yoke(R);
  rod([.19,R+.3,0],[6.4,R+.3,0],.14,brass,1);
  box(3.65,R+.3,0,.68,.7,.52,claret,1);
  move('drum',x,y,-3,.78);
  spindle(0,.78,-.69,.69,.6,oak,20);
  for(const s of sides){
    spindle(0,.78,.68*s,.78*s,.781,claret,16);
    box(0,.78,.79*s,.14,1.37,.06,brass,1);
  }
  for(const s of sides){
    move(s<0?'head':'return',s<0?x:2.7,7.35,-3,.6);
    wheel(.6,green,20,6);
  }
  move('skip',3.3,2.48,-3,0,'slide',.91,0,'y');
  box(0,.6,0,1.64,1.2,1.21,claret,1);
  for(const h of [.14,1.12])box(0,h,0,1.76,.13,1.32,iron,1);
  for(const s of sides)beam([s*.7,1.12,0],[0,1.93,0],.09,.09,brass,1);
  upright(0,0,1.9,3.8,.044,black);
}

const modelFile=new URL('../packs/'+id+'/model.glb',import.meta.url);
const metaFile=new URL('manifest.json',modelFile);
async function readModel(){
  const raw=readFileSync(modelFile);
  assert(raw.length<10000000);
  return new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
}
// pack.mjs saves one prop per mesh. Reparent the moving meshes without
// touching the binary geometry chunk, then measure the complete assemblies.
async function assembleWorks(){
  const raw=readFileSync(modelFile);
  const end=20+raw.readUInt32LE(12);
  const doc=JSON.parse(raw.subarray(20,end)),roots=doc.scenes[0];
  const index=new Map(doc.nodes.map((n,i)=>[n.name,i]));
  roots.nodes=roots.nodes.filter(i=>!pivots.has(doc.nodes[i].name));
  for(const [key,{name,at,datum}] of pivots){
    const mesh=index.get(key),child=doc.nodes[mesh],parent=doc.nodes[index.get(name)];
    child.name=key+'_casting';
    child.translation=[0,-datum,0];
    (parent.children??=[]).push(doc.nodes.push({name:key,translation:at,children:[mesh]})-1);
  }
  const json=Buffer.from(JSON.stringify(doc)),pad=Buffer.alloc((4-json.length%4)%4,32);
  const glb=Buffer.concat([raw.subarray(0,20),json,pad,raw.subarray(end)]);
  glb.writeUInt32LE(glb.length,8);
  glb.writeUInt32LE(json.length+pad.length,12);
  writeFileSync(modelFile,glb);
  const manifest=JSON.parse(readFileSync(metaFile));
  const {scene,parser}=await readModel();
  manifest.scene.props=manifest.scene.props.filter(p=>!pivots.has(p.node));
  for(const prop of manifest.scene.props){
    if(prop.node==='foundry')prop.smoke=[{at:[-7,25.5,-4],perSecond:1.1,sizeM:1.48,shade:.24}];
    if(services.has(prop.node))prop.vents=services.get(prop.node).vents;
    if(folk.get(prop.node)?.moving)prop.moving=folk.get(prop.node).moving;
    if(!machines.has(prop.node))continue;
    const b=new Box3().setFromObject(scene.getObjectByName(prop.node),true);
    prop.heightM=Number((b.max.y-b.min.y).toFixed(5));
    Object.assign(prop,machines.get(prop.node));
  }
  writeFileSync(metaFile,JSON.stringify(manifest,null,2)+'\n');
  const meta=JSON.parse(readFileSync(metaFile)).scene;
  const costs=new Map(),moving=new Set(meta.props.flatMap(p=>(p.moving||[]).map(m=>m.node)));
  assert.equal(new Set(parser.json.nodes.map(n=>n.name)).size,parser.json.nodes.length);
  assert.deepEqual(scene.children.map(o=>o.name),meta.props.map(p=>p.node));
  let triangles=0,chimneys=0,leaks=0;
  for(const {node:name,heightM,moving:parts=[],smoke=[],vents=[]} of meta.props){
    const prop=scene.getObjectByName(name),b=new Box3().setFromObject(prop,true);
    assert(b.min.y>=-.5&&b.min.y<=0&&Math.abs(b.max.y-b.min.y-heightM)<.00001,name);
    let count=0;
    prop.traverse(o=>{if(o.isMesh)count+=o.geometry.index.count/3});
    assert(count>0&&count<=6000,name);
    costs.set(name,count);
    triangles+=count;
    for(const part of parts){
      const o=prop.getObjectByName(part.node);
      assert(o&&o!==prop&&o.children.length,part.node);
      assert.deepEqual(o.quaternion.toArray(),[0,0,0,1]);
      assert.deepEqual(o.scale.toArray(),[1,1,1]);
      for(let p=o.parent;p!==prop;p=p.parent)assert(!moving.has(p.name),part.node);
      assert(part.perMin===parts[0].perMin&&part.perMin>=25&&part.perMin<=60);
      // Prove the XZ rectangles checked against the railway still contain
      // the whole stroke. A full disk also bounds the walking beam's arc.
      const v=new Vector3();
      o.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const pos=mesh.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){
          v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
          let x=v.x,reach=0;
          if(part.kind==='slide'){
            assert(['x','y'].includes(part.axis));
            if(part.axis==='x')reach=Math.abs(part.swing);
          }else{
            assert.equal(part.axis,'z');
            x=o.position.x;
            reach=Math.hypot(v.x-x,v.y-o.position.y);
          }
          assert(x-reach>=b.min.x-1e-5&&x+reach<=b.max.x+1e-5,part.node);
        }
      });
    }
    for(const {at:[x,,z],perSecond} of smoke)
      assert(x>=b.min.x&&x<=b.max.x&&z>=b.min.z&&z<=b.max.z&&perSecond<=2,name);
    for(const vent of vents){
      assert(b.containsPoint(new Vector3(...vent.at))&&vent.everyS>=20&&vent.everyS<=60,name);
      assert(new Vector3(...vent.dir).lengthSq()>0);
    }
    if(parts.length||smoke.length||vents.length){
      const copies=meta.place.filter(p=>p.prop===name).length;
      assert(copies>0&&copies<=12);
      chimneys+=smoke.length*copies;
      leaks+=vents.length*copies;
    }
    if(machines.has(name)||services.has(name))console.log(name,count,b.getSize(new Vector3()).toArray().map(v=>v.toFixed(2)),parts.length);
  }
  const materials=parser.json.materials.length;
  assert(triangles<=60000+(W.buildTriangles||0)&&materials<=8&&chimneys<=6&&moving.size===pivots.size);
  assert(leaks>=8&&leaks<=14);
  console.log({triangles,materials,bytes:glb.length,chimneys,moving:moving.size,leaks});
  check({scene,meta,costs});
}
// Third-party models (see assets/CREDITS.md). Both are long on X.
const packs=[
  {pack:'prop-stirling-engine',near:'thornfield',alongM:98,offsetM:39,turnDeg:90,scale:1},
  {pack:'prop-geared-steam-engine',near:'thornfield',alongM:5.5,offsetM:46.6,turnDeg:90,scale:.82},
  // A steam hammer of 1907 (a museum's scan), stood on open ground at the east end of the village. It does not move.
  {pack:'prop-steam-hammer',near:'thornfield',alongM:120,offsetM:60,turnDeg:0,scale:1,still:true},
];
// The scene loader sinks placed geometry 15 cm but stands imported models
// on the surface. Work in (along, height above the sunk datum, offset).
function townFrame({alongM,offsetM,turnDeg,scale=1,pack}){
  return new Matrix4().makeRotationY((turnDeg+90)*pi/180)
    .scale(new Vector3(scale,scale,scale)).setPosition(alongM,pack ? .15 : 0,offsetM);
}
const imports=new Map();
for(const item of packs){
  assert(item.scale>=.8&&item.scale<=1.25);
  if(item.still){
    // A textured model that does not move: its size is in its manifest (this script cannot load textures).
    const {lengthM,widthM,heightM}=JSON.parse(readFileSync(new URL('../packs/'+item.pack+'/manifest.json',import.meta.url))).prop;
    imports.set(item.pack,{scene:new Object3D(),bounds:new Box3(new Vector3(-lengthM/2,0,-widthM/2),new Vector3(lengthM/2,heightM,widthM/2)),moving:[]});
    continue;
  }
  const bytes=readFileSync(new URL('../packs/'+item.pack+'/model.glb',import.meta.url));
  const {scene,animations}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const mixer=new AnimationMixer(scene),bounds=new Box3(),swept=new Map();
  const driven=new Set(animations.flatMap(c=>c.tracks.map(t=>t.name.split('.')[0])));
  for(const clip of animations)mixer.clipAction(clip).play();
  // Include the swept rods, not just the extents of the first frame.
  for(let step=0;step<=120;step++){
    mixer.setTime(step*Math.max(0,...animations.map(c=>c.duration))/120);
    scene.updateMatrixWorld(true);
    bounds.expandByObject(scene,true);
    scene.traverse(o=>{
      if(!o.isMesh)return;
      for(let p=o;p;p=p.parent)if(driven.has(p.name)){
        if(!swept.has(o))swept.set(o,new Box3());
        swept.get(o).expandByObject(o,true);
        break;
      }
    });
  }
  const moving=[...swept.values()].map(b=>b.applyMatrix4(townFrame(item)).expandByScalar(.005));
  assert(moving.length);
  imports.set(item.pack,{scene,bounds,moving});
  console.log(item.pack,bounds.getSize(new Vector3()).toArray(),moving.length);
}
const services=new Map();

// Sweep an octagonal tube, carrying its cross section around radiused
// elbows. A separate flange, wheel and gauge on every service use the same
// patterns, but each route has its own supports, bends and leak intervals.
function steamTube(points){
  const path=points.map(p=>new Vector3(...p));
  let normal,previous;
  function section(p,d){
    if(!normal)normal=new Vector3(d.y===0?0:1,d.y===0?1:0,0);
    const side=d.clone().cross(normal).normalize();
    normal=side.clone().cross(d);
    const ring=Array.from({length:8},(_,i)=>p.clone().addScaledVector(normal,.142*Math.cos(i*pi/4))
      .addScaledVector(side,.142*Math.sin(i*pi/4)).toArray());
    if(previous)band(previous,ring,copper);
    previous=ring;
  }
  const dir=i=>path[i+1].clone().sub(path[i]).normalize();
  section(path[0],dir(0));
  for(let i=1;i<path.length-1;i++){
    const a=dir(i-1),b=dir(i),p=path[i],r=.24;
    assert(Math.abs(a.dot(b))<1e-6&&p.distanceTo(path[i-1])>.49);
    const centre=p.clone().addScaledVector(a,-r).addScaledVector(b,r);
    for(let j=0;j<=3;j++){
      const u=Math.sin(j*pi/6),v=Math.cos(j*pi/6);
      section(centre.clone().addScaledVector(a,r*u).addScaledVector(b,-r*v),
        a.clone().multiplyScalar(v).addScaledVector(b,u));
    }
  }
  const tip=path.at(-1),d=dir(path.length-2);
  section(tip,d);
  // Wall escutcheon and the engine-side union.
  for(const [p,n] of [[path[0],dir(0)],[tip,d.negate()]])
    rod(p.clone().addScaledVector(n,.12).toArray(),p.clone().addScaledVector(n,.29).toArray(),.23,brass,1,10);
}
function fittings(x,y,z,front,delay){
  // Cast shutoff body and a four-spoke red handwheel.
  const valve=x-.36,gauge=x+.35,relief=x+.97,split=x-1;
  upright(valve,z,y-.17,y+.29,.212,green,8);
  upright(valve,z,y+.29,y+.71,.065,brass,6);
  const ring=(r,h)=>Array.from({length:12},(_,i)=>[valve+r*Math.sin(i*pi/6),y+h,z+r*Math.cos(i*pi/6)]);
  const rim=[ring(.37,.61),ring(.37,.69),ring(.29,.69),ring(.29,.61)];
  for(let i=0;i<4;i++)band(rim[i],rim[(i+1)%4],0xc33928);
  for(const a of [0,pi/2])box(valve,y+.65,z,.64,.048,.06,claret,1,[0,a,0]);
  // Enamel dial, warning sector, ticks, needle and brass bezel.
  upright(gauge,z,y,y+.73,.064,copper,6);
  const h=y+.65;
  spindle(gauge,h,z-.12,z+.12,.352,brass,16);
  spindle(gauge,h,z+.12*front,z+.14*front,.3,cream,16);
  for(let i=-4;i<=4;i++){
    const a=i*.54,r=.24;
    box(gauge+r*Math.sin(a),h+r*Math.cos(a),z+.15*front,.027,.074,.018,i*front>=3?claret:iron,0,[0,0,-a]);
  }
  const angle=(delay%11-5)*.24;
  beam([gauge,h,z+.17*front],[gauge+.21*Math.sin(angle),h+.21*Math.cos(angle),z+.17*front],.038,.025,black);
  // Weighted relief lever and a split in the face of a paired flange.
  upright(relief,z,y,y+.52,.11,brass,8);
  upright(relief,z,y+.48,y+.59,.15,iron,8);
  beam([relief-.18,y+.4,z],[relief+.43,y+.46,z],.08,.09,green,1);
  box(relief+.39,y+.36,z,.16,.24,.15,iron,1);
  for(const s of sides)rod([split+s*.01,y,z],[split+s*.11,y,z],.26,brass,1,10);
  box(split,y,z+.25*front,.037,.19,.034,black,0,[0,0,-.22]);
  for(const s of sides)for(const t of sides)
    box(split,y+s*.145,z+t*.145,.28,.06,.06,iron,1);
  for(const dx of [-.83,.85]){
    box(x+dx,.27,z,.51,.54,.55,limestone);
    box(x+dx,(y+.36)/2,z,.19,y-.36,.21,green,1);
    box(x+dx,y-.18,z,.41,.13,.48,iron,1);
  }
  return [
    {at:[relief,y+.59,z],dir:[0,1,0],everyS:delay,sizeM:.32},
    {at:[split,y,z+.27*front],dir:[0,.25,front],everyS:delay+19,sizeM:.24}
  ];
}
function service(name,engine,building,route,run,front,delay,port){
  const box=new Box3().setFromPoints(route.map(p=>new Vector3(...p)));
  const centre=box.getCenter(new Vector3());
  street(name,+centre.x.toFixed(4),+centre.z.toFixed(4),route[run][0]===route[run+1][0]?180:route[run+1][0]>route[run][0]?-90:90);   // the fitted run always lies along the prop's +X
  const item=village.at(-1),inverse=townFrame(item).invert();
  const local=route.map(p=>new Vector3(...p).applyMatrix4(inverse).toArray());
  node(name);
  steamTube(local);
  // Iron saddles tie the vertical legs to the brickwork. The upper-floor
  // mill drop needs two more at the string courses.
  function bracket(p,wall,h){
    const [x,,z]=p;
    upright(x,z,h-.09,h+.09,.192,green,8);
    beam([x,h,z],[wall[0],h,wall[2]],.12,.12,iron,1);
    beam([x,h,z],[wall[0],h-.35,wall[2]],.081,.081,brass,1);
  }
  bracket(local.at(-2),local.at(-1),local.at(-1)[1]-.59);
  if(engine==='mill_engine')for(const h of [4.88,9.28])bracket(local[1],local[0],h);
  const [x,y,z]=local[run],end=local[run+1][0];
  assert(end-x>=2.85,name);
  const vents=fittings((x+end)/2,y,z,front,delay);
  services.set(name,{engine,building,route,port,vents});
}

// Surveyed centrelines [along, height, offset]. Each tube starts inside
// the casting and ends just inside the wall.
service('mill_supply','mill_engine','chemist',[
  [43.92,12.35,63.88],[45.45,12.35,63.88],[45.45,1.72,63.88],
  [50.43,1.72,63.88],[50.43,3.4,63.88],[51.17,3.4,63.88]
],2,-1,23);
service('pump_return','beam_pump','gasholder',[
  [142.72,2.21,97.83],[142.72,2.21,99.2],[137.6,2.21,99.2],
  [137.6,3.78,99.2],[136.67,3.78,99.2]
],1,-1,29);
service('hall_supply','caloric_engine','town_hall',[
  [57.75,4.5,93.47],[57.75,4.5,95.3],[57.75,1.65,95.3],
  [57.75,1.65,99.87],[59.6,1.65,99.87],[59.6,3.74,99.87],[59.6,3.74,100.7]
],2,-1,38);
service('hoist_supply','planet_hoist','foundry',[
  [125.18,3.16,51.79],[125.18,3.16,53.18],[125.18,1.68,53.18],
  [125.18,1.68,60.86],[128,1.68,60.86],[128,4.18,60.86],[128,4.18,62.18]
],2,1,21);
// The glass hot cap ends at X=3.792; even at full stroke the plunger
// stops short of 3.70. The steam chest is the square block behind the bore.
service('cottage_supply','prop-stirling-engine','cottage_russet',[
  [94.26,5.15,39.62],[91.8,5.15,39.62],[91.8,1.6,39.62],
  [91.8,1.6,43.35],[96.6,1.6,43.35],[96.6,3.5,43.35],[96.6,3.5,44.18]
],3,-1,35,'glass_tube001');
service('terrace_supply','prop-geared-steam-engine','terrace_red',[
  [7.427,2.1508,46.72],[7.427,2.1508,51.45],[13.44,2.1508,51.45],
  [13.44,4.25,51.45],[14.15,4.25,51.45]
],1,-1,41,'Cube002');

// Walk the actual exported triangles, including multi-finish GLTF groups.
function trianglesOf(root,item,visit){
  const frame=townFrame(item),vertices=[new Vector3(),new Vector3(),new Vector3()];
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh)return;
    const {index,attributes:{position}}=o.geometry,m=frame.clone().multiply(o.matrixWorld);
    for(let i=0;i<(index?.count??position.count);i+=3){
      for(let j=0;j<3;j++)vertices[j].fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(m);
      visit(vertices,o);
    }
  });
}
function checkService(scene,item,{engine,building,route,port},lots){
  const model=imports.get(engine),name=item.prop;
  const host=lots.find(l=>l.prop===engine);
  const wall=lots.find(l=>l.prop===building&&route.at(-1)[0]>=l.a&&route.at(-1)[0]<=l.b
    &&route.at(-1)[2]>=l.l&&route.at(-1)[2]<=l.r);
  assert(host&&wall,name+' missing host');
  // Cast along the exported tube's eight outer edges as well as its
  // centreline. All nine rays must have entered the casting or masonry.
  function joint(lot,from,to,mesh){
    const a=new Vector3(...from),b=new Vector3(...to);
    const d=b.clone().sub(a).normalize(),hit=new Vector3(),ends=[b];
    trianglesOf(scene.getObjectByName(name),item,points=>{
      for(const v of points)if(Math.abs(v.distanceTo(b)-.142)<1e-5&&!ends.some(e=>e.distanceTo(v)<1e-5))
        ends.push(v.clone());
    });
    assert.equal(ends.length,9,name);
    const rays=ends.map(p=>new Ray(p.clone().addScaledVector(d,-.5),d));
    const depths=rays.map(()=>-Infinity);
    const target=imports.get(lot.prop)?.scene||scene.getObjectByName(lot.prop);
    trianglesOf(target,lot.item,([p,q,r],o)=>{
      if(mesh&&o.name!==mesh)return;
      rays.forEach((ray,i)=>{
        if(ray.intersectTriangle(p,q,r,false,hit))depths[i]=Math.max(depths[i],.5-ray.origin.distanceTo(hit));
      });
    });
    const depth=Math.min(...depths);
    assert(depth>.005&&depth<.5,name+' / '+lot.prop+' penetration '+depth);
    return depth;
  }
  const depths=[joint(host,route[1],route[0],port),joint(wall,route.at(-2),route.at(-1))];
  console.log(name,'joint depths (m)',depths.map(v=>v.toFixed(3)));
  const bounds=new Box3();
  trianglesOf(scene.getObjectByName(name),item,points=>{
    bounds.setFromPoints(points);
    for(const swept of model?.moving||[])assert(!bounds.intersectsBox(swept),name+' crosses moving gear');
    for(const lot of lots)if(lot!==host&&lot!==wall)
      assert(bounds.min.x>=lot.b||bounds.max.x<=lot.a||bounds.min.z>=lot.r||bounds.max.z<=lot.l,name+' crosses '+lot.prop);
  });
}

// Thornfield's people. Heights here are above the setts, apart from
// the concealed soles extending down to the placed prop's datum.
const folk=new Map(),crowd=[];
const ink=0x242433,navy=0x203754,umber=0x57362a,tweed=0x806047,russet=0xa64430,
  wine=0x782949,moss=0x386350,honey=0xeab541,lace=0xfff0ce;
function figure(prop,people=1){
  node(prop);
  folk.set(prop,{people});
}
// Oval sections give the tailcoats, fitted bodices, skirts and faces
// distinct silhouettes. Knees and elbows can be posed independently.
function person({x=0,z=0,size=1,coat,trim=lace,hat='cap',skin=0xd69264,hair=umber,
  skirt=false,seated=false,apron=false,stride=.055,arms=[],beard=false}){
  const P=(a,h,b)=>[x+a*size,.15+h*size,z+b*size];
  const block=(a,h,b,w,t,d,c)=>box(...P(a,h,b),w*size,t*size,d*size,c);
  // Open sleeves and trouser legs. Their ends are inside other parts of
  // the figure. Carry a little extra length through the elbow or knee.
  function limb(a,b,r,c,t=.83){
    const p=new Vector3(...P(...a)),q=new Vector3(...P(...b)),d=q.clone().sub(p).normalize();
    const u=d.clone().cross(new Vector3(0,0,1)).normalize(),v=d.clone().cross(u);
    const ring=(o,w)=>Array.from({length:6},(_,i)=>o.clone()
      .addScaledVector(u,w*Math.cos(i*pi/3)).addScaledVector(v,w*Math.sin(i*pi/3)).toArray());
    band(ring(p.addScaledVector(d,-r*size*.38),r*size),ring(q.addScaledVector(d,r*size*.38),r*size*t),c);
  }
  function profile(c,rows,n=8,closed=false){
    const rings=rows.map(([h,w,d,b=0])=>Array.from({length:n},(_,i)=>{
      const a=i*pi*2/n;
      return P(w*Math.sin(a),h,b+d*Math.cos(a));
    }));
    for(let j=1;j<rings.length;j++)band(rings[j-1],rings[j],c);
    if(closed)face(rings.at(-1),c);
  }
  const hip=seated ? .77 : .91,dy=hip-.91;
  for(const s of sides){
    const foot=seated ? .49 : s*stride,knee=[s*.115,seated ? .69 : .47,seated ? .43 : foot*.6];
    block(s*.115,.04,foot+.046,.151,.129,.282,ink);
    box(x+s*.115*size,.08,z+foot*size,.124*size,.16,.14*size,ink);
    if(!skirt){
      const cloth=apron?navy:0x43404a;
      limb([s*.105,hip,.006],knee,.117,cloth);
      limb(knee,[s*.115,.068,foot],.095,cloth,.84);
    }
  }
  if(skirt){
    profile(coat,[[.1,.367,.34,-.04],[.4,.321,.302,-.052],[.86,.231,.22,-.05],[1.08,.16,.127]]);
    profile(trim,[[.153,.365,.341,-.04],[.2,.36,.338,-.04]]);
    if(apron)face([P(-.23,.21,.302),P(.23,.21,.302),P(.126,1.04,.147),P(-.126,1.04,.147)],lace);
  }else{
    const hem=hat==='top' ? .64 : hat==='helmet' ? .76 : hip-.074;
    profile(coat,[[hem,.227,.173],[hip+.16,.183,.142]]);
  }
  profile(coat,[[hip,.203,.142],[hip+.16,.172,.134],[hip+.453,.246,.152],[hip+.542,.144,.118]],8,true);
  // Shirt triangle and contrasting neckcloth.
  face([P(0,1.15+dy,.156),P(.116,1.436+dy,.145),P(-.116,1.436+dy,.145)],lace);
  block(0,1.41+dy,.149,.148,.058,.047,trim);
  if(apron){
    block(0,1.183+dy,.157,.237,.29,.032,skirt?lace:navy);
    for(const s of sides)limb([s*.092,1.27+dy,.167],[s*.152,1.412+dy,.077],.026,skirt?lace:navy);
  }
  if(hat==='helmet'||hat==='top'){
    for(const h of [1.09,1.18,1.27])block(0,h,.161,.038,.038,.023,brass);
    if(hat==='helmet')profile(ink,[[.99,.21,.159],[1.056,.203,.16]]);
  }
  for(const [i,s] of sides.entries()){
    const [elbow,hand]=arms[i]||[[s*.278,1.091+dy,-s*stride],[s*.273,.865+dy,.08-s*stride]];
    limb([s*.191,1.35+dy,0],elbow,.096,coat);
    limb(elbow,hand,.079,coat,.71);
    tuft(...P(...hand),.072*size,.091*size,.071*size,skin);
  }
  limb([0,1.414+dy,0],[0,1.578+dy,0],.082,skin);
  const head=1.613+dy;
  profile(skin,[[head-.134,.082,.083,.029],[head-.026,.13,.126,.013],[head+.098,.132,.12]]);
  tuft(...P(0,head+.047,-.068),.164*size,.164*size,.11*size,hair);
  block(0,head-.017,.146,.042,.055,.044,skin);
  for(const s of sides)block(.055*s,head+.012,.13,.024,.021,.018,hair);
  if(beard)profile(hair,[[head-.189,.058,.062,.063],[head-.084,.123,.111,.042]]);
  const h=head+.097;
  if(hat==='bonnet'){
    tuft(...P(0,head+.073,-.09),.212*size,.242*size,.16*size,trim);
    profile(coat,[[h,.19,.182],[h+.086,.164,.154,-.024]],8,true);
    for(const s of sides)limb([s*.148,h,.054],[s*.05,head-.15,.106],.021,trim);
    block(0,head-.154,.125,.174,.06,.04,trim);
    tuft(...P(.123,h+.065,.081),.06*size,.058*size,.058*size,trim);
  }else{
    const crown=hat==='top' ? .234 : hat==='helmet' ? .21 : hat==='bowler' ? .134 : .084;
    const c=hat==='cap'||hat==='sailor'?coat:ink;
    if(hat==='cap')block(0,h,.129,.24,.039,.183,ink);
    else profile(c,[[h-.019,.207,.211],[h+.01,.212,.216]],10,true);
    profile(c,[[h,.147,.15],[h+crown*.69,hat==='helmet' ? .11 : .16,.147],
      [h+crown,hat==='top' ? .17 : .087,hat==='top' ? .17 : .095]],8,true);
    if(hat==='helmet'){
      block(0,h+.085,.15,.071,.086,.03,brass);
      block(0,h+.225,0,.066,.048,.07,brass);
    }else profile(trim,[[h+.008,.161,.162],[h+.041,.164,.164]]);
  }
}

figure('alderman');
person({coat:0x333040,hat:'top',trim:claret,beard:true,arms:[null,[[.31,1.14,.02],[.291,1.004,.29]]]});
rod([.29,.13,.31],[.29,1.21,.29],.024,oak,0,5);
box(.29,1.214,.29,.07,.047,.15,brass);
figure('clerk');
person({coat:0x475760,hat:'bowler',trim:verdigris,stride:.133,skin:0xad6748,
  arms:[[[ -.3,1.11,.018],[-.32,.863,.015]],[[.29,1.101,.09],[.12,1.188,.25]]]});
box(-.32,.805,.015,.14,.295,.42,oak);
for(const s of sides)box(-.32,.805,s*.124,.15,.3,.041,brass);
box(-.32,.972,.015,.052,.12,.166,ink);
figure('carter');
person({coat:tweed,trim:russet,skin:0xb67852,hair:ink,beard:true,
  arms:[[[-.31,1.12,.04],[-.092,1.04,.24]],[[.342,1.13,.055],[.417,1.29,.26]]]});
figure('basket_lady');
person({coat:moss,trim:honey,skirt:true,hat:'bonnet',skin:0xc48153,
  arms:[null,[[.357,1.085,.035],[.38,1.052,.242]]]});
sleeve(.38,.23,.833,1.04,.145,.206,0xc7904c,8,true);
for(const s of sides)beam([.38,1.037,.23+s*.18],[.38,1.23,.23],.025,.024,oak);
for(const s of sides)tuft(.38+s*.077,1.056,.23,.084,.073,.089,s<0?russet:ivy);
figure('shawl_lady');
person({coat:wine,trim:0xe7b8a4,hat:'bonnet',skirt:true,skin:0xefbb93,
  arms:sides.map(s=>[[s*.31,1.135,.02],[s*.062,1.075,.254]])});
for(const s of sides)leaf([[0,1.258,.199],[s*.268,1.474,.085],[s*.12,1.591,.102]],0xe7b8a4);
figure('parasol_lady');
person({coat:0x58558a,trim:lace,hat:'bonnet',skirt:true,skin:0x8d543a,hair:ink,
  arms:[[[ -.34,1.132,.105],[-.379,1.26,.206]]]});
rod([-.382,1.247,.21],[-.466,2.458,-.05],.02,oak,0,5);
for(let i=0;i<10;i++){
  const rim=j=>[-.46+.59*Math.cos(j*pi/5),2.138,-.05+.59*Math.sin(j*pi/5)];
  leaf([rim(i),rim(i+1),[-.46,2.411,-.05]],i%2?0xc25b62:lace);
}
figure('schoolboy');
person({size:.71,coat:navy,trim:lace,hat:'sailor',stride:.14,
  arms:[null,[[.34,1.34,.048],[.6,1.58,.28]]]});
figure('schoolgirl');
person({size:.675,coat:russet,trim:0xf6cf80,skirt:true,apron:true,hat:'bonnet',hair:0x903c21});
figure('constable');
person({coat:navy,hat:'helmet',trim:ink,skin:0xd59868,arms:[[[ -.31,1.094,-.07],[-.21,.927,-.167]],
  [[.306,1.153,-.074],[.184,1.065,.118]]]});
rod([-.218,.648,-.276],[-.215,1.16,-.141],.033,oak,0,6);
figure('chimney_sweep');
person({coat:0x484144,trim:russet,size:.95,skin:0xa66646,hair:ink,
  arms:[[[-.31,1.068,.08],[-.105,.93,.283]],[[.329,1.177,.02],[.021,1.39,.29]]]});
rod([-.344,.133,.265],[.368,2.75,.284],.029,oak,0,6);
for(let i=0;i<6;i++)box(.346,2.68,.284,.572,.128,.068,ink,0,[0,i*pi/6,-.25]);
figure('park_reader');
person({coat:0x70473a,hat:'bowler',trim:oak,seated:true,z:.031,hair:0xaca69c,beard:true,
  arms:sides.map(s=>[[s*.278,.953,.091],[s*.23,1.004,.373]])});
for(const s of sides){
  leaf([[0,1.066,.435],[s*.296,1.066,.387],[s*.313,1.386,.493],[0,1.39,.551]],lace);
  for(let j=0;j<3;j++)box(.151*s,1.308-j*.034,.491-j*.011,.203,.012,.014,slate,0,[0,s*.18,0]);
}

// Small spoked wheels on a shared axle. Unpainted hubs and iron tyres.
function cartAxle(z,r,gauge){
  const y=.15+r;
  rod([-gauge,y,z],[gauge,y,z],.033,oak,0,6);
  for(const s of sides){
    const x=s*gauge;
    const rim=(a,w)=>Array.from({length:10},(_,i)=>[a,y+w*Math.cos(i*pi/5),z+w*Math.sin(i*pi/5)]);
    const outer=rim(x+s*.032,r),inner=rim(x-s*.032,r);
    band(s>0?inner:outer,s>0?outer:inner,iron);
    const inside=rim(x+s*.032,r-.043);
    band(s>0?outer:inside,s>0?inside:outer,iron);
    const back=rim(x-s*.032,r-.043);
    band(s>0?back:inner,s>0?inner:back,iron);
    band(s>0?inside:back,s>0?back:inside,iron);
    for(let i=0;i<3;i++)box(x,y,z,.037,.03,2*r-.038,wood,0,[i*pi/3]);
  }
}
figure('porter');
person({z:-.779,coat:navy,trim:brass,skin:0x9b5a3d,stride:.134,
  arms:sides.map(s=>[[s*.273,1.102,.08],[s*.272,.945,.312]])});
cartAxle(.471,.328,.416);
for(const s of sides)beam([s*.27,1.1,-.55],[s*.27,.427,.561],.065,.072,oak);
box(0,.701,.363,.748,.093,1.071,wood);
box(0,.931,.386,.637,.41,.789,0xb57545);
box(0,1.288,.394,.465,.309,.67,0x643f30);
for(const s of sides)box(0,1.1,.396+s*.19,.656,.723,.045,ink);

figure('greengrocer');
person({z:-.491,coat:0x587869,trim:russet,hat:'cap',apron:true,
  arms:[[[ -.33,1.138,.036],[-.348,1.023,.367]],[[.314,1.187,.043],[.42,1.354,.257]]]});
for(const s of sides){
  for(const t of sides){
    const h=2.383-.066*t;
    box(s*1.11,h/2,.444*t,.072,h,.072,oak);
  }
  box(0,1.161,.398+s*.34,2.331,.169,.058,wood);
  box(s*1.129,1.161,.398,.068,.169,.679,wood);
}
box(0,1.079,.398,2.3,.13,.764,oak);
box(0,.623,.711,2.2,.829,.064,0x346256);
for(let i=0;i<9;i++){
  const x=(i-4)*.299,c=i%2?0xa14338:lace;
  box(x,2.383,0,.3,.055,1.888,c,0,[.149]);
  box(x,2.149,.927,.3,.22,.056,c);
}
for(const s of sides)for(let i=0;i<7;i++)
  tuft((i-3)*.308,1.246,.4+.147*s,.166,.144,.148,i<2?0x9ab340:i<5?0xd64923:honey);

figure('perambulator',2);
person({x:-.316,z:-.543,coat:0x33626a,hat:'bonnet',trim:lace,skirt:true,
  arms:sides.map(s=>[[s*.265,1.157,.04],[s*.234,1.015,.347]])});
person({x:.424,z:-.35,coat:0x595044,hat:'bowler',trim:claret,beard:true,stride:.107});
for(const z of [.183,.864])cartAxle(z,.222,.344);
for(const s of sides){
  beam([-.316+s*.232,1.173,-.237],[s*.222,.369,.864],.041,.042,iron);
  beam([s*.221,.37,.183],[s*.223,.786,.899],.044,.044,iron);
}
box(-.316,1.172,-.217,.575,.044,.048,oak);
box(0,.77,.512,.62,.38,1.103,navy);
box(0,.941,.512,.663,.071,1.14,brass);
box(0,.983,.36,.554,.09,.73,lace);
prism([[.97,.524],[.97,1.076],[1.292,1.043],[1.451,.832],[1.447,.548]],-.31,.31,moss,0,'x');

figure('engine_man');
person({coat:0x678295,apron:true,trim:russet,beard:true,skin:0xbd8057,
  arms:[[[ -.289,1.062,.069],[-.036,1.094,.38]],[[.314,1.166,-.036],[.242,1.016,-.099]]]});
// Pivot the whole can at the grip, keeping its spout inside the arm span.
const oilKey='engine_man_can';
folk.get('engine_man').moving=[{node:oilKey,kind:'rock',axis:'z',perMin:26,swing:17}];
pivots.set(oilKey,{name:'engine_man',at:[-.036,1.244,.38],datum:.267});
node(oilKey);
sleeve(0,0,0,.159,.119,.105,0xc34820,8,true);
sleeve(0,0,.159,.193,.109,.065,brass,8,true);
for(const s of sides)beam([s*.084,.155,0],[s*.068,.269,0],.025,.031,iron);
box(0,.268,0,.163,.028,.031,iron);
rod([.07,.087,0],[.286,.245,0],.038,brass,0,6,.33);

// Directions omitted in a conversation face the centre of the group.
// A positive turn looks back towards the railway from this side of town.
function gather(a,o,...group){
  for(const [prop,alongM,offsetM,turnDeg=Math.round(Math.atan2(offsetM-o,a-alongM)*180/pi)] of group){
    assert(folk.has(prop),prop);
    const item={prop,near:'thornfield',alongM,offsetM,turnDeg};
    crowd.push(item);
    place.push(item);
  }
}
// Forecourt, parcels and the terrace end of the station approach.
gather(0,39,['porter',-.8,37.2,-79],['clerk',1.13,39.7,108],['constable',-1.9,41.5,-11]);
gather(4,42,['basket_lady',3.15,42.15],['carter',4.66,41.8],['schoolboy',3.98,43.07, -61]);
gather(18,45,['shawl_lady',17.41,44.86],['alderman',18.6,45.35],['schoolgirl',16.4,45.76,23]);
gather(34,45,['chimney_sweep',33,45.58,9],['clerk',36.31,44.19,178]);

// Looking in the bakery, calling across the shop doors and delivering goods.
gather(61,51,['basket_lady',61.36,51.19],['schoolgirl',61.64,52.21,159],['shawl_lady',62.56,50.63]);
gather(70,53,['alderman',69.26,53.34],['clerk',70.37,52.55],['carter',70.08,54.42]);
gather(65,57,['perambulator',65.36,57,-82],['schoolboy',64.03,56.55,-105]);
gather(63,62,['parasol_lady',62.08,61.92],['basket_lady',63.82,62.32]);
gather(70,64,['porter',69.78,63.12,-90],['carter',70.08,64.82,83]);
gather(65,68,['schoolboy',64.39,68.06,145],['schoolgirl',65.36,67.57,163],['constable',66.32,68.88]);
gather(69,73,['shawl_lady',68.19,73.22],['clerk',69.63,73.69],['alderman',68.93,72.29]);

// Produce stalls face inwards from opposite edges of Market Place.
gather(59,81,['greengrocer',57.43,81,0],['basket_lady',59.14,81.44,165],
  ['schoolgirl',59.06,80.44,178],['carter',60.51,81.72,153]);
gather(72,78,['greengrocer',73.89,78,180],['shawl_lady',72.32,77.64,-165],
  ['clerk',71.97,78.75,24],['schoolboy',70.98,78.19,-28]);
gather(55,85,['porter',55.81,84.69,2],['carter',57.75,84.74,132]);
gather(68,86,['constable',68.86,86.13,-154],['alderman',69.99,87.21,135]);
gather(61,93,['schoolboy',61.67,90.96],['schoolgirl',60.83,90.71],['basket_lady',59.51,90.53],
  ['clerk',63.52,90.49],['carter',65.83,92.61],['shawl_lady',66.11,93.63]);
gather(66,96,['parasol_lady',66.38,96.12,-33],['alderman',67.96,97.08,141],
  ['clerk',68.37,95.81,163]);

// After the chapel service and among the bandstand audience.
gather(81,90,['alderman',81.88,90.08],['shawl_lady',80.64,89.42],
  ['basket_lady',81.03,90.87],['schoolgirl',81.96,91.64,107]);
gather(80,86,['perambulator',79.48,86.04,64],['clerk',81.43,85.36, -151]);
gather(94,110,['park_reader',91,103,-90],['park_reader',97,116,90],
  ['parasol_lady',87.52,109.58],['alderman',88.96,110.81],
  ['schoolboy',99.44,109.93],['schoolgirl',100.29,110.55],['shawl_lady',99.43,111.87]);
gather(86,69,['chimney_sweep',86.48,69.45,-74],['carter',88.49,70.13,169]);
gather(95,43,['schoolboy',98.01,42.31,90],['clerk',99.09,42.51,118]);
// Oilers face the mill wall, walking beam and hoist respectively.
gather(0,0,['engine_man',45.81,65.22,175],['engine_man',144.67,91.43,180],
  ['engine_man',132.13,49.43,-90]);

if(W.build){W.build();sceneBudget(60000+(W.buildTriangles||0));}        // more props of that world's own, and room for them
if(W.place)place.push(...W.place);
// On another world's line a hedge or a field wall gives way where a track now passes (the check
// below would refuse it: nothing within 12 m of a track).
if(W.layout){
  const gone=place.filter(({prop,near,alongM,offsetM})=>near&&/^(hedge|wall)/.test(prop)&&!village.some(v=>v.prop===prop&&v.alongM===alongM&&v.offsetM===offsetM)
    &&(p=>samples.some(s=>s.h<=3&&Math.hypot(s.x-p.x,s.y-p.y)<21))(position(near,alongM,offsetM)));
  for(const item of gone)place.splice(place.indexOf(item),1);
  console.log('gave way to the line:',gone.map(g=>g.prop+' '+g.near+' '+g.alongM+' '+g.offsetM).join(', ')||'nothing');
}
await save(id,W.name||'Ashby Vale',W.input||input,{layout,terrain,scatter:rules,along,place,packs:[...packs,...(W.packs||[])],...(W.more||{}),
  edges:[{props:['hedge','hedge','hedge_wild'],everyM:12,share:.7,maxFromTrackM:380}]});
await assembleWorks();
// Rebuild with independent module state, including the writer's geometry batches.
if(isMainThread){
  const files=['model.glb','manifest.json'].map(f=>new URL('../packs/'+id+'/'+f,import.meta.url));
  const first=files.map(f=>readFileSync(f));
  const worker=new Worker(W.entry||new URL(import.meta.url),{stdout:true});
  worker.stdout.resume();
  const [code]=await once(worker,'exit');
  assert.equal(code,0);
  files.forEach((f,i)=>assert(first[i].equals(readFileSync(f)),f.href));
  console.log('Both files byte-identical on rebuild');
}
