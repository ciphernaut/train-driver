import {box,beam,rod,node,sides,save,pi,axleTruck} from './pack.mjs';
export const dark=0x242527,iron=0x404144,edge=0x696965,steel=0xa6a59c;
export const shaft=(x,y,z,l,r,c,k=12,m=1)=>rod([x-l/2,y,z],[x+l/2,y,z],r,c,m,k);
export const bolt=(x,y,z)=>shaft(x,y,z,.026,.023,edge,6);
export function runningGear(z,bogie){
  for(const t of sides)shaft(0,.44,z+t*.54,1.8,.034,iron,8);
  for(const s of sides){
    const x=s*1.02, span=bogie?.42:1.04;
    // Paired guides, tie bar and hung laminated spring
    for(const t of sides){
      beam([x,.34,z+t*.17],[x,bogie?.872:.98,z+t*.56],.09,.095,iron,1);
      box(x,bogie?.62:.64,z+t*.17,.11,.59,.052,edge,1);
      box(x,bogie?.845:.885,z+t*span,.13,bogie?.15:.23,.09,iron,1);
      shaft(x,.8,z+t*span,.21,.065,dark,10);
      bolt(s*1.13,.8,z+t*span);
      for(let i=0;i<6;i++){
        const f=1-i*.118;
        beam([x,.753-i*.028,z],[x,.753-i*.028+.063*f,z+t*span*f],.145,.022,i%2?iron:edge,1);
      }
      // Brake block follows tyre, with hanging linkage
      for(let i=-1;i<=1;i++){
        const a=i*.22;
        box(s*.719,.45+.49*Math.sin(a),z+t*.49*Math.cos(a),.103,.109,.055,0x594940,1,[-t*a]);
      }
      beam([s*.8,.36,z+t*.53],[s*.8,bogie?.88:.95,z+t*.65],.045,.06,iron,1);
      shaft(s*.78,.45,z+t*.524,.18,.039,edge,8);
    }
    box(x,.315,z,.12,.055,.44,iron,1);
    box(x,.692,z,.18,.22,.126,dark,1);
    box(x,.461,z,.34,.28,.293,dark,1);
    shaft(s*1.19,.45,z,.105,.151,iron,16);
    shaft(s*1.25,.45,z,.034,.108,edge,12);
    box(s*1.26,.545,z,.07,.05,.21,iron,1);
    for(const t of sides)bolt(s*1.27,.425,z+t*.067);
    box(s*.856,.39,z,.038,.036,1.13,iron,1);
  }
}
const bogieNodeLabel=z=>z>0?'bogie_front':'bogie_rear';
// One complete 2-axle bogie frame, centred on z; returns the two axle Z values.
export function bogie(nodeName,z){
  node(nodeName);
  for(const t of sides)runningGear(z+t,true);
  box(0,.835,z,2.17,.18,.55,dark,1);
  for(const s of sides){
    box(s*1.03,.858,z,.17,.135,3.04,iron,1);
    box(s*1.04,.49,z,.2,.09,.69,iron,1);
    for(const t of sides){
      beam([s*1.04,.49,z+t*.29],[s*1.04,.8,z+t*.76],.11,.09,dark,1);
      for(let i=0;i<5;i++)rod([s*1.05,.53+i*.053,z+t*.14],[s*1.05,.567+i*.053,z+t*.14],.104,edge,1,8);
    }
  }
  return [z-1,z+1];
}
// Buffer beam, buffers, hook and coupling at one end (s=1 front, -1 rear) of a body with
// half-length e; bogie selects shallow solebars and no low crossmembers over the trucks.
export function headstock(e,s,bogie){
  for(const t of sides){
    const x=t*.89;
    box(x,1,s*e,.36,.34,.06,dark,1);
    for(const u of sides)for(const v of sides)
      rod([x+u*.14,1+v*.13,s*e],[x+u*.14,1+v*.13,s*(e+.06)],.025,edge,1,6);
    for(const [a,b,r,c,k] of [[0,.29,.139,iron,16],[.26,.32,.15,edge,16],[.32,.56,.094,steel,16],[.53,.6,.213,dark,24]])
      rod([x,1,s*(e+a)],[x,1,s*(e+b)],r,c,1,k);
  }
  box(0,1,s*e,.35,.25,.096,dark,1);
  const hook=[[1,0],[1,.21],[.92,.31],[.94,.39],[1.055,.44]];
  hook.slice(1).forEach(([y,z],i)=>rod([0,hook[i][0],s*(e+hook[i][1])],[0,y,s*(e+z)],.046,edge,1,8));
  for(const t of sides)rod([t*.077,.93,s*(e+.32)],[t*.077,.66,s*(e+.26)],.021,iron,1,8);
  for(const [y,z] of [[.93,.32],[.66,.26]])shaft(0,y,s*(e+z),.19,.031,edge,8);
  const step=e+(bogie?.22:-.38);
  if(bogie)box(s*1.26,.924,s*(e+.19),.05,.05,.42,iron,1);
  box(s*1.34,.686,s*step,.3,.048,bogie?.414:.63,edge,1);
  for(const t of sides)box(s*1.26,.804,s*(step+t*(bogie?.16:.23)),.04,.24,.05,iron,1);
}
function frame(L,centres,axles){
  const hasBogies=axles.length===4;
  const e=L/2-.6;
  box(0,1.135,0,2.74,.11,2*e,dark);
  // The bogie wagon needs shallow solebars and no low crossmembers over the trucks.
  const bays=hasBogies?1:3,half=hasBogies?centres[1]-2.1:e;
  for(let j=-bays;j<=bays;j++)box(0,1.015,j*e/4,2.47,.13,.12,iron,1);
  for(const s of sides){
    box(s*1.22,1,0,.08,.21,2*half,iron,1);
    for(const y of [.9,1.1])box(s*1.22,y,0,.2,.03,2*(y===1.1?e:half),edge,1);
    for(let i=-6;i<=6;i++){
      const z=i*e/7;
      if(Math.abs(z)>half)continue;
      box(s*1.27,1,z,.03,.17,.09,dark,1);
      for(const y of [.95,1.05])bolt(s*1.29,y,z);
    }
    box(0,.994,s*(e-(hasBogies?.02:.075)),2.74,.26,hasBogies?.04:.15,iron,1);
    headstock(e,s,hasBogies);
    // Handbrake lever and ratchet
    beam([s*1.32,.92,0],[s*1.32,.6,s*1.66],.044,.052,iron,1);
    box(s*1.32,.6,s*1.76,.056,.052,.27,0xd7cbb0);
    box(s*1.31,.73,s*1.54,.095,.41,.055,edge,1);
    shaft(s*1.31,.92,0,.13,.072,edge);
    beam([s*.44,.88,0],[s*.44,.55,0],.065,.075,iron,1);
    beam([s*.44,.55,0],[s*.44,.42,s*(hasBogies?half:Math.abs(axles.at(-1))-.54)],.043,.045,iron,1);
  }
  shaft(0,.88,0,2.64,.043,iron);
  rod([0,.69,-.69],[0,.69,.69],.205,iron,1,20);
  for(const t of sides)rod([0,.69,t*.54],[0,.69,t*.61],.222,dark,1,20);
  if(!hasBogies){
    for(const z of axles)runningGear(z,false);
    return;
  }
  for(const z of centres)bogie(bogieNodeLabel(z),z);
}
// One wheelset as an independently spinning node named `name`, axles at [0,.45,zM].
// `bogie` only picks slimmer tyre/axle spokes for wheels inside a bogie.
export function wheelset(name,zM,bogie=false){
  node(name,[0,.45,zM]);
  shaft(0,0,0,2.02,.082,iron,16);
  for(const s of sides){
    shaft(s*.65,0,0,.03,.475,edge,40);
    shaft(s*.7175,0,0,.105,.45,steel,40,3);
    shaft(s*.778,0,0,.025,.408,dark,bogie?28:40);
    shaft(s*.793,0,0,.021,.339,iron,bogie?24:32);
    shaft(s*.846,0,0,.125,.137,edge,20);
    for(let j=0;j<8;j++){
      const a=j*pi/4;
      shaft(s*.805,.247*Math.sin(a),.247*Math.cos(a),.014,.054,dark,8);
    }
  }
  return {node:name,zM,radiusM:.45};
}
// Save a wagon pack; undefined trucks/exhausts keep the keys out of the manifest.
export async function saveWagon(id,title,input,{lengthM,widthM=2.98,heightM,wheelsets,trucks,restsOnZM,bogieCentresZM,exhausts,animation='wheels'}){
  await save('train-wagon-'+id,title,input,{role:'wagon',service:'freight',gaugeM:1.435,lengthM,widthM,heightM,
    railheadYM:0,bogieCentresZM,restsOnZM,...(trucks?{trucks}:{}),...(exhausts?{exhausts}:{}),
    wheelsets,animation,scaleSource:'authored'});
}
export async function finish(id,title,input,L,H,centre,bogie=false,extra={}){
  const centres=[-centre,centre],axles=bogie?centres.flatMap(z=>sides.map(t=>Number((z+t).toFixed(3)))):centres;
  frame(L,centres,axles);
  const wheelsets=axles.map((zM,i)=>wheelset('wheelset_'+(i+1),zM,bogie));
  const trucks=bogie?centres.map((z,i)=>axleTruck(z>0?'front bogie':'rear bogie',bogieNodeLabel(z),
    wheelsets[2*i],wheelsets[2*i+1])).reverse():undefined;
  const {widthM,exhausts}=extra;
  await saveWagon(id,title,input,{lengthM:L,widthM,heightM:H,wheelsets,trucks,restsOnZM:[centre,-centre],
    bogieCentresZM:centres,...(exhausts?{exhausts}:{})});
}
