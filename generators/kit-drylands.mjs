// Original dry-country scenery. One matte finish, flat normals and vertex colours.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {Worker,isMainThread} from 'node:worker_threads';
import {once} from 'node:events';
import {Box3,Vector3,IcosahedronGeometry} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {node,box,beam,rod,prism,face,pi,sides,save} from './pack.mjs';

const id='kit-drylands';
const input='Dry country a steam railway crosses between green valleys: sand and stony ground, cactus, sagebrush, bare rock, a few buttes, and little adobe settlements round a halt, with a mission chapel, a water tower and a windpump. Steam-age, nobody’s particular country, original shapes.';
const path=file=>new URL('../packs/'+id+'/'+file,import.meta.url);
const model=path('model.glb'),manifest=path('manifest.json');
const hamlet={
  houses:['adobe_porch','adobe_steps','adobe_court'],
  landmark:['mission_bell'],
  yard:['dry_water_tower','dry_windpump'],
  small:['dry_well','dry_cart','corral_rails']
};
function rule(props,perKm2,fromTrackM,clump,scale){
  return {props,perKm2,fromTrackM,clump,scale};
}
const scatter=[
  rule(['cactus_flute','cactus_fork'],150,[18,800],.53,[.75,1.18]),
  rule(['cactus_barrels','cactus_pads'],220,[16,560],.72,[.85,1.26]),
  rule(['dry_slab','dry_boulders','dry_outcrop'],520,[19,950],.66,[.65,1.42]),
  rule(['sage_silver','sage_ochre','sage_low'],1300,[16,800],.76,[.78,1.42]),
  rule(['dry_snag','dry_thorn'],29,[23,670],.32,[.81,1.17]),
  rule(['desert_rosette','desert_spear'],220,[16,470],.63,[.77,1.27]),
  rule(['straw_tuft','straw_seed'],900,[15,360],.82,[.87,1.3]),
  rule(['sun_log','sun_branch'],27,[19,500],.37,[.84,1.19]),
  rule(['butte_steps','butte_spire','butte_twins'],4,[185,1150],.18,[.92,1.04])
];
const kit={country:'dry',ground:['#d6b37f','#ba8d62'],scatter,hamlet};
const {sin,cos}=Math,turn=2*pi;
const clay=0xb45d41,brick=0x93452d,sand=0xe0b686,cream=0xffebbd,plaster=0xecc795;
const oak=0x6e4530,cedar=0xa06843,wood=0xbe8855,bleached=0xd4b890,iron=0x323636,
  bronze=0xce883e,teal=0x276664,indigo=0x34546b,red=0xa24030,glass=0x283d41;
const ring=(x,y,z,w,d,n,a=0)=>Array.from({length:n},(_,i)=>[x+w*sin(a+i*turn/n),y,z+d*cos(a+i*turn/n)]);
function band(a,b,c){
  a.forEach((p,i)=>{
    const j=(i+1)%a.length;
    face([p,a[j],b[j],b[i]],Array.isArray(c)?c[i%c.length]:c);
  });
}
function double(points,c){
  face(points,c);
  face([...points].reverse(),c);
}
function turned(x,z,rows,n=10){
  let prev;
  for(const [y,r,c] of rows){
    const next=ring(x,y,z,r,r,n);
    if(prev)band(prev,next,c);
    prev=next;
  }
  face(prev,rows.at(-1)[2]);
}
// A scattering of little faceted heads, as in the valley hedgerows.
const ico=new IcosahedronGeometry(1).attributes.position;
function tuft(x,y,z,w,h,d,c,a=x+z){
  for(let i=0;i<ico.count;i+=3){
    face([0,1,2].map(j=>{
      const u=ico.getX(i+j),v=ico.getZ(i+j);
      return [x+w*(u*cos(a)-v*sin(a)),y+h*ico.getY(i+j),z+d*(u*sin(a)+v*cos(a))];
    }),c);
  }
}

// Fluted columns: odd vertices sit in the furrows. Cross sections turn
// through the elbow from the horizontal root of an arm to its upright tip.
const greens=[0x45794e,0x68934f,0x386e54,0x69945c],bloom=0xe25432,lemon=0xf4c454;
function stalk(x,z,base,top,r,arm=0,n=12){
  const rows=[];
  if(arm){
    const s=Math.sign(arm),reach=Math.abs(arm),bend=r*1.75;
    for(let j=0;j<=3;j++){
      const a=pi*j/6;
      rows.push([x+s*(reach-bend+bend*sin(a)),base+bend*(1-cos(a)),r,s*(pi/2-a)]);
    }
    rows.unshift([x,base,r,Math.sign(arm)*pi/2]);
    x+=arm;
  }else rows.push([x,base,r*.81,0],[x,base+(top-base)*.32,r,0]);
  rows.push([x,top-r*.85,r*.92,0],[x,top-r*.24,r*.66,0],[x,top,r*.26,0]);
  let prev;
  for(const [cx,y,w,tilt] of rows){
    const next=Array.from({length:n},(_,i)=>{
      const a=i*turn/n,rad=w*(i%2 ? .83 : 1);
      return [cx+rad*sin(a)*cos(tilt),y-rad*sin(a)*sin(tilt),z+rad*cos(a)];
    });
    if(prev)band(prev,next,greens);
    prev=next;
  }
  face(prev,greens[1]);
}
node('cactus_flute');
stalk(.04,0,-.32,6.46,.39,0,16);
stalk(-.52,.16,-.21,3.23,.238);
stalk(.5,-.22,-.24,1.91,.215);
for(const x of [-.12,.12])tuft(x,6.49,.06,.106,.14,.119,lemon);

node('cactus_fork');
stalk(0,0,-.3,5.78,.342);
stalk(0,0,1.92,4.87,.233,-1.07,10);
stalk(0,0,2.83,4.28,.249,1.24,10);
stalk(0,.028,1.31,2.45,.171,.72,8);
for(const [x,y] of [[-1.07,4.91],[.72,2.51],[1.24,4.32]])tuft(x,y,0,.12,.144,.123,bloom);

node('cactus_barrels');
for(const [x,z,h,r] of [[0,.22,1.4,.51],[-.63,-.16,1.01,.33],[.59,-.19,.83,.36],[.13,-.45,.72,.227]]){
  let prev;
  for(const [y,k] of [[-.15,.55],[h*.56,1],[h*.84,.87],[h,.42]]){
    const next=Array.from({length:16},(_,i)=>{
      const a=i*pi/8,w=k*r*(i%2 ? .79 : 1);
      return [x+sin(a)*w,y,z+cos(a)*w];
    });
    if(prev)band(prev,next,[0x7d9947,0xa5ae53]);
    prev=next;
  }
  face(prev,0xbb8d33);
  tuft(x,h+.043,z,.148,.112,.14,lemon);
}

node('cactus_pads');
// Flattened pears carried in two spreading fans, fruit at the upper edges.
function pad(x,y,z,h,a,yaw,c,fruit=false){
  const p=(u,v,w)=>{
    const dx=u*cos(a)+v*sin(a);
    return [x+dx*cos(yaw)-w*sin(yaw),y+v*cos(a)-u*sin(a),z+dx*sin(yaw)+w*cos(yaw)];
  };
  const rim=Array.from({length:9},(_,i)=>{
    const t=i*turn/9;
    return p(.31*h*sin(t)*(1+.18*cos(t)),h*(.5+.5*cos(t)),0);
  });
  for(const s of sides)for(let i=0;i<9;i++){
    const j=(i+1)%9;
    face([rim[s>0?j:i],rim[s>0?i:j],p(0,h*.53,s*.11)],s>0?c:0x578766);
  }
  if(fruit)tuft(...p(0,h,0),.104,.152,.113,bloom);
}
pad(0,-.22,0,1.24,.04,0,0x55794e);
pad(-.12,.65,0,1.01,-.82,.11,0x7b9c59);
pad(-.77,1.2,-.07,.84,-.33,-.17,0x93ae63,true);
pad(.11,.64,0,1.21,.72,-.14,0x68925a);
pad(.82,1.41,-.095,.76,.99,.3,0x98b064,true);
pad(.59,1.32,-.06,1,-.29,.38,0x789d60,true);
pad(0,.8,0,1.05,-.2,1.26,0x84a95e,true);
pad(-.04,.42,.03,.94,1.15,1.18,0x587f4e);
pad(.26,.72,.77,.77,.06,1.28,0x809f60,true);


// A common bedding plane ties the wayside fragments to the distant cliffs.
// Keep the same fractures through successive beds, undercut the hard cap.
function strata(x,z,w,d,h,n,seed,beds){
  let prev;
  for(const [level,k,c,lean=0] of beds){
    const next=Array.from({length:n},(_,i)=>{
      const a=turn*i/n+seed,rad=k*(1+.106*sin(3*a+seed)+.062*cos(7*a-seed));
      const y=level<0?level:h*(level+.018*sin(2*a+seed)+.009*cos(5*a));
      return [x+w*(lean+rad*sin(a)),y,z+d*(rad*cos(a)+.04*level)];
    });
    if(prev)for(let i=0;i<n;i++){
      const j=(i+1)%n,colour=Array.isArray(c)?c[i%c.length]:c;
      face([prev[i],prev[j],next[j]],colour);
      face([prev[i],next[j],next[i]],colour);
    }
    prev=next;
  }
  const centre=[x+w*(beds.at(-1)[3]||0),h,z];
  const cap=beds.at(-1)[2];
  prev.forEach((p,i)=>face([centre,p,prev[(i+1)%n]],Array.isArray(cap)?cap[0]:cap));
}
const rust=[0xad5d40,0xbb7050,0xb86b4a,0x995737],dust=[0xcb895f,0xda996d,0xca855f,0xcd9069],
  shale=[0x956e58,0x89634c,0xa1775e];
function fragment(x,z,w,d,h,seed,colour=dust){
  strata(x,z,w,d,h,7,seed,[[-.28,1],[.61,.88,colour,.063],[1,.58,colour,-.08]]);
}
node('dry_slab');
fragment(.14,0,1.48,.947,1.08,.22,shale);
fragment(-1.09,.27,.54,.64,.63,1.61);
node('dry_boulders');
fragment(-.66,-.38,1.17,1.28,2.19,.12,rust);
fragment(.94,-.11,.942,.806,1.54,2.01);
fragment(.21,.96,.93,.62,.88,.68,shale);
node('dry_outcrop');
strata(0,0,2.68,1.63,2.83,10,.97,[[-.33,1],[.46,.88,rust],[.55,.91,sand],[.66,.78,shale],[1,.61,dust,.208]]);
fragment(-1.91,.343,1.21,1,1.49,.51);
fragment(1.32,1.39,.71,.6,.89,.32,rust);

const scarp=[[-.47,1],[.21,.75,dust],[.31,.61,rust],[.35,.62,sand],[.39,.56,shale],
  [.74,.52,rust,.04],[.77,.53,dust,.04],[.82,.47,brick,.04],[.93,.46,rust,.05],
  [.944,.51,shale,.05],[1,.49,dust,.05]];
node('butte_steps');
strata(0,0,21,15,21.7,15,.28,scarp);
strata(-10,1,10,9,12.2,8,.37,scarp);
fragment(13,7,4.7,3.8,5.14,.45,rust);
node('butte_spire');
strata(0,0,13,11,27.5,12,1.23,[[-.49,1],[.19,.62,dust],[.24,.54,rust],[.3,.5,sand],
  [.33,.4,shale],[.64,.324,rust,.04],[.68,.33,dust,.04],[.72,.261,brick,.06],
  [.865,.226,rust,.08],[.88,.35,shale,.09],[.97,.36,rust,.08],[1,.25,dust,.10]]);
strata(3,-2,6,5,14.4,8,1.5,scarp);
fragment(-5,3,3.7,3.44,3.74,.19);
node('butte_twins');
for(const s of sides)strata(s*5.9,s*1.46,9.6,10.5,16+s*1.89,11,.38*s,scarp);
fragment(-2,7,4.67,3.2,4.55,.78,rust);
fragment(9,-5,3.6,3.17,5.41,.42);

// Grey sage, ochre seed heads, and a wind-pruned, spreading bush.
for(const [name,h,r,n,c,light] of [
  ['sage_silver',1.54,.87,7,0x849378,0xa4ac87],
  ['sage_ochre',1.21,.65,5,0x888341,0xb9a656],
  ['sage_low',.96,1.05,6,0x79805a,0x959361]
]){
  node(name);
  for(let i=0;i<n;i++){
    const a=2.4*i+h,k=.25+.68*i/n,x=r*k*sin(a),z=r*k*cos(a),y=h*(.91-.46*k+.07*sin(i*1.2));
    rod([.17*x,-.12,.17*z],[x,y,z],.063,oak,0,4,.45);
    tuft(x,y,z,r*.48,h*.257,r*.387,i%3?c:light);
    if(name==='sage_ochre')tuft(x+.049,y+.257,z,.122,.18,.13,0xd3ae57);
  }
}
for(const [name,h,lean] of [['dry_snag',5.55,.27],['dry_thorn',3.62,-.53]]){
  node(name);
  const fork=[lean*.45,h*.366,0],c=name==='dry_snag'?0x896350:0x725642;
  rod([0,-.29,0],fork,.238,c,0,7,.76);
  for(let i=0;i<(h>4?4:5);i++){
    const a=i*2.41+lean,k=i===0 ? .37 : 1;
    const tip=(length,y,angle=0)=>[lean+sin(a+angle)*length*k,h*y,cos(a+angle)*length*k];
    const joint=tip(1.18,.71-i*.084),end=tip(1.71,1-i*.085,.21);
    rod(fork,joint,.154,c,0,6,.66);
    rod(joint,end,.103,c,0,5,.36);
    rod(joint,tip(2.09,.759-i*.071,-.37),.086,c,0,5,.23);
    rod(end,tip(2.11,1.06-i*.09,.39),.042,bleached,0,4,.18);
  }
}
for(const [name,n,r] of [['desert_rosette',24,1.07],['desert_spear',17,.73]]){
  node(name);
  // Each blade has two faces down either side of a stiff central fold.
  for(let i=0;i<n;i++){
    const a=i*2.4,k=i/n;
    const pt=(d,h,s=0)=>[d*sin(a)+s*cos(a),h,d*cos(a)-s*sin(a)];
    const start=pt(0,-.053),ridge=pt(r*(.55-.44*k),.41+.53*k),
      tip=pt(r*(1.17-k),.54+1.16*k+.08*cos(i));
    for(const s of sides){
      const edge=pt(r*(.53-.41*k),.53+.52*k,.129*s);
      const c=s<0?0x577a69:i%2?0x7d9a78:0x98aa7a;
      double([start,edge,ridge],c);
      double([ridge,edge,tip],c);
    }
  }
  if(n===17){
    rod([0,0,0],[0,2.97,0],.074,0x798049,0,6,.34);
    for(let i=0;i<6;i++)tuft(.134*sin(i*2.4),2.16+i*.143,.134*cos(i*2.4),.17,.19,.149,0xf0c063);
  }
}
for(const [name,h] of [['straw_tuft',.946],['straw_seed',1.27]]){
  node(name);
  for(let i=0;i<18;i++){
    const a=i*2.4,r=.24+.447*(i%5)/4,x=r*sin(a),z=r*cos(a),y=h*(1.11-r*.63);
    const c=[0xb08b4f,0xd7ad61,0xe6c783][i%3];
    double([[x*.24-.07*cos(a),-.12,z*.24+.07*sin(a)],[x*.24+.07*cos(a),-.12,z*.24-.07*sin(a)],[x,y,z]],c);
    if(i%4===0&&h>1)rod([x*.89,y*.84,z*.89],[x*1.16,y+.154,z*1.16],.049,0xd2a151,0,4,.32);
  }
}
for(const [name,len,r] of [['sun_log',2.13,.338],['sun_branch',1.54,.229]]){
  node(name);
  const mid=[.19,.269,.19];
  for(const s of sides){
    const p=[s*len,.18,-.126];
    rod(mid,p,r,bleached,0,7,s<0 ? .74 : .83);
    rod(p,[p[0]+s*.03,.18,-.126],r*.66,wood,0,7);
    const a=[s*.56,.31,.123],b=[s*1.02,.75,s*.68];
    rod(a,b,.139,0xc29c70,0,6,.55);
    if(len>2)rod(b,[s*.91,.98,s*.97],.074,bleached,0,5,.46);
  }
}


// Adobe with a chalk wash, parapets, roof beams showing through the wall,
// deep shutter reveals and a darker splash course. The road is on +Z.
function adobe(x,z,w,d,h,c){
  box(x,h/2-.15,z,w,h+.3,d,c);
  box(x,.343,z,w+.06,.715,d+.06,0xb67a55);
  box(x,h-.037,z,w-.22,.116,d-.22,0x986246);
  for(const s of sides){
    box(x,h+.137,z+s*(d/2-.092),w,.283,.19,c);
    box(x+s*(w/2-.09),h+.134,z,.18,.279,d-.23,c);
    box(x,h+.294,z+s*(d/2-.093),w+.071,.091,.26,cream);
    box(x+s*(w/2-.09),h+.293,z,.249,.089,d-.21,cream);
    const n=Math.floor(w/.99);
    for(let i=0;i<n;i++){
      const t=x+((i+.5)/n-.5)*w;
      rod([t,h-.261,z+s*(d/2-.02)],[t,h-.261,z+s*(d/2+.26)],.105,oak,0,7);
    }
  }
}
function window(x,z,y,colour){
  box(x,y,z,1.21,1.56,.159,cream);
  box(x,y,z+.09,.964,1.31,.099,glass);
  box(x,y-.804,z,1.405,.159,.351,wood);
  for(const s of sides){
    box(x+s*.671,y,z+.171,.34,1.35,.117,colour,0,[0,s*.24]);
    for(const k of sides)box(x+s*.67,y+k*.49,z+.24,.342,.072,.05,oak);
  }
  box(x,y,z+.159,.07,1.32,.065,cedar);
  box(x,y+.13,z+.159,.99,.073,.065,cedar);
}
function door(x,z,colour,base=0){
  box(x,base+.254,z+.186,1.8,.508,.68,0xc19971);
  box(x,base+1.492,z,1.57,2.52,.215,cream);
  box(x,base+1.47,z+.124,1.24,2.29,.122,oak);
  for(let i=-2;i<=2;i++)box(x+i*.233,base+1.492,z+.198,.217,2.158,.059,colour);
  for(const y of [.72,2.27])box(x,base+y,z+.234,1.21,.107,.073,oak);
  box(x+.39,base+1.439,z+.271,.1,.169,.087,bronze);
  box(x,base+2.777,z,1.901,.192,.473,oak);
}
// Smaller side lights under projecting timber lintels. These face down
// the street, visible before the train draws level with each front door.
function sideLight(x,z,y,s){
  box(x,y,z,.115,1.368,1.021,cream);
  box(x+s*.069,y,z,.046,1.153,.829,glass);
  for(const dz of [-.226,0,.226])box(x+s*.115,y,z+dz,.058,1.21,.046,iron);
  for(const dy of [-.695,.695])box(x+s*.054,y+dy,z,.303,.117,1.215,oak);
}
function chimney(x,z,h){
  box(x,h+.44,z,.69,1.36,.69,plaster);
  box(x,h+1.02,z,.84,.147,.84,clay);
  box(x,h+1.123,z,.447,.026,.447,iron);
}
function jar(x,z,y=.13){
  turned(x,z,[[y,.199],[y+.15,.329,brick],[y+.531,.377,clay],[y+.68,.307,cream],
    [y+.791,.163,clay],[y+.88,.205,brick]],10);
  rod([x,y+.878,z],[x,y+.886,z],.148,oak,0,10);
}
function porch(x,z,w,d,h){
  for(const s of sides){
    const u=x+s*(w/2-.27);
    box(u,h/2,z+d-.197,.184,h,.186,oak);
    beam([u,h-.671,z+d-.197],[u-s*.59,h-.062,z+d-.197],.112,.108,cedar);
    box(u,.332,z+d-.197,.348,.666,.348,sand);
  }
  box(x,h,z+d-.196,w,.195,.199,cedar);
  for(let i=0;i<12;i++)box(x+(i-5.5)*w/12,h+.219,z+d/2,w/12-.014,.138,d+.207,i%2?clay:0xc16a48,0,[.105]);
}
node('adobe_porch');
adobe(0,-.834,8.72,5.726,3.78,plaster);
door(-.45,2.029,teal);
for(const x of [-2.93,2.516])window(x,2.029,1.846,teal);
for(const s of sides)for(const z of [-2.084,.544])sideLight(s*4.36,z,1.907,s);
porch(0,2.04,8.65,1.822,2.926);
chimney(3.333,-2.62,3.78);
jar(3.23,2.71);
jar(2.593,3.12);

node('adobe_steps');
adobe(-.884,0,7.32,6.21,3.87,0xe6a66c);
adobe(-1.86,-.807,4.68,4.103,6.998,plaster);
door(-2.613,3.105,indigo);
window(.855,3.105,1.84,indigo);
door(-1.885,1.245,indigo,3.67);
sideLight(-4.544,-1.519,1.935,-1);
for(const s of sides)sideLight(-1.86+s*2.34,-.853,5.54,s);
chimney(-3.48,-2.14,7.08);
for(let i=0;i<13;i++){
  const h=.153+.313*(i+1);
  box(3.431,h/2,2.84-i*.446,1.33,h,.447,0xbf7851);
  box(3.431,h,2.84-i*.446,1.383,.083,.461,cream);
}
for(const z of [2.84,.164,-1.62,-2.51])box(4.047,2.83-z*.703,z,.134,1.087,.134,oak);
beam([4.047,1.32,2.84],[4.047,5.081,-2.51],.128,.127,oak);
for(const x of [-3.95,-.087,2.43])box(x,4.519,2.89,.107,1.26,.107,oak);
box(-.75,4.99,2.89,6.59,.13,.129,cedar);
// Woven cloth draped over the terrace railing.
box(-1.56,4.273,3.282,1.945,1.53,.069,red);
box(-1.56,5.04,3.08,1.945,.066,.476,red);
for(const h of [3.71,3.819,4.667,4.799])box(-1.56,h,3.32,1.946,.067,.026,cream);
jar(2.013,2.19,3.938);

node('adobe_court');
adobe(0,-1.659,9.488,4.248,3.765,0xf4d6a9);
adobe(3.126,.836,3.214,5.49,4.54,0xd69662);
door(-1.12,.465,red);
window(-3.43,.465,1.72,red);
window(3.16,3.581,1.933,teal);
sideLight(-4.744,-1.632,1.815,-1);
sideLight(4.733,1.61,2.047,1);
chimney(3.78,-1.239,4.586);
box(-4.59,.702,1.98,.31,1.412,3.266,plaster);
for(const x of [-3.415,.63]){
  box(x,.583,3.462,2.025,1.198,.322,plaster);
  box(x,1.202,3.462,2.129,.123,.393,clay);
}
porch(-1.487,.482,5.361,1.6,2.881);
jar(-3.77,2.698);
jar(.633,2.573);
for(const s of sides)box(-1.39+s*1.071,1.112,3.462,.445,2.251,.441,cream);
box(-1.39,2.256,3.462,2.991,.183,.37,cedar);

// Mission. Tile ends on the roof, stepped buttresses and an open bell
// arch. Its curved opening is cut into the wall by individual spandrels.
function archPanel(x,base,spring,z,r,c){
  const pts=[[x-r,base],[x+r,base]];
  for(let i=0;i<=12;i++)pts.push([x+r*cos(i*pi/12),spring+r*sin(i*pi/12)]);
  prism(pts,z,z+.09,c);
}
node('mission_bell');
prism([[-3.63,-.33],[3.63,-.33],[3.63,5.22],[0,6.94],[-3.63,5.22]],-6.046,5.45,plaster);
for(const s of sides){
  box(s*1.945,6.099,-.329,4.373,.194,11.776,brick,0,[0,0,-s*.444]);
  for(let i=0;i<12;i++){
    const x=.207+i*.336,y=7.087-.475*x;
    rod([s*x,y,-6.236],[s*x,y,5.456],.116,i%3?clay:0xcd7651,0,6);
  }
  for(const z of [-5.36,-1.78,1.8,5.08]){
    box(s*3.667,2.193,z,.717,4.43,.694,cream);
    box(s*3.839,.981,z,.988,2.03,.852,sand);
  }
  for(const z of [-3.58,0,3.52]){
    box(s*3.645,3.027,z,.154,2.217,1.132,cream);
    box(s*3.74,3.027,z,.083,1.873,.861,glass);
    box(s*3.79,3.027,z,.061,1.881,.095,oak);
    box(s*3.79,3.233,z,.06,.085,.86,oak);
  }
}
rod([0,7.086,-6.238],[0,7.086,5.51],.186,clay,0,8);
box(0,2.762,5.58,7.537,5.634,.68,cream);
prism([[-3.769,5.5],[3.769,5.5],[1.752,7.73],[-1.752,7.73]],5.24,5.92,cream);
archPanel(0,.16,2.838,5.92,1.546,sand);
archPanel(0,.16,2.838,6.014,1.256,oak);
for(const s of sides){
  box(s*.603,1.79,6.118,1.178,2.32,.067,teal);
  for(const y of [1.13,2.623])box(s*.609,y,6.178,1.168,.124,.094,iron);
  box(s*.201,1.921,6.216,.122,.22,.092,bronze);
  box(s*1.319,8.818,5.58,1.026,2.524,.68,cream);
  box(s*1.319,9.075,5.58,1.09,.152,.807,sand);
}
for(let i=0;i<12;i++){
  const x=t=>.806*cos(t*pi/12),h=t=>9.075+.806*sin(t*pi/12);
  prism([[x(i),h(i)],[x(i+1),h(i+1)],[x(i+1),10.07],[x(i),10.07]],5.24,5.92,cream);
}
box(0,10.047,5.58,3.664,.048,.68,cream);
box(0,10.147,5.58,3.995,.203,.863,clay);
box(0,10.934,5.58,.18,1.564,.168,oak);
box(0,11.167,5.58,.982,.165,.168,oak);
box(0,9.339,5.58,1.991,.149,.199,oak);
turned(0,5.58,[[8.194,.59],[8.331,.532,bronze],[8.53,.397,0xac692d],[9.047,.289,bronze],[9.143,.121,bronze]],12);
rod([0,8.061,5.58],[0,9.348,5.58],.081,iron,0,7);
tuft(0,8.009,5.58,.15,.17,.15,bronze);
rod([0,5.503,5.91],[0,5.503,6.014],.79,sand,0,16);
rod([0,5.503,6.012],[0,5.503,6.056],.611,glass,0,16);
for(let i=0;i<4;i++)box(0,5.503,6.081,1.224,.085,.062,cream,0,[0,0,i*pi/4]);
for(let i=0;i<3;i++)box(0,.191+i*.143,6.36-i*.19,3.76-i*.34,.295,1.43-i*.28,sand);


// Tapered trestle shared by the water tank and the light iron windpump.
function trestle(base,top,h,levels,thick,c){
  const at=y=>base+(top-base)*y/h;
  for(const s of sides)for(const t of sides){
    box(s*base,.315,t*base,thick*2.1,.69,thick*2.1,sand);
    beam([s*base,.34,t*base],[s*top,h,t*top],thick,thick,c);
    const post=(y,k)=>[s*at(y),y,k*at(y)];
    for(let i=0;i<levels;i++){
      const a=.55+i*(h-.55)/levels,b=.55+(i+1)*(h-.55)/levels;
      const ab=post(a,t),ba=post(b,-t);
      // One pair of diagonals on each face of the tower.
      beam(ab,ba,thick*.51,thick*.49,c);
      beam([...ab].reverse(),[...ba].reverse(),thick*.51,thick*.49,c);
      if(t>0){
        box(s*at(b),b,0,thick*.89,thick*.89,at(b)*2,c);
        box(0,b,s*at(b),at(b)*2,thick*.89,thick*.89,c);
      }
    }
  }
}
node('dry_water_tower');
trestle(2.46,2.004,6.872,2,.368,oak);
for(let i=-6;i<=6;i++)box(.457*i,7.034,0,.447,.306,5.877,i%2?cedar:wood);
rod([0,.1,0],[0,7.54,0],.233,iron,0,10);
// The tank's staves are flush, with a narrow contrasting seam at each joint.
const stave=ring(0,7.18,0,2.487,2.487,32);
band(stave,ring(0,11.414,0,2.487,2.487,32),[cedar,0x95552e,wood,0xb37244,0xa4603a]);
for(const [x,,z] of stave)box(x,9.299,z,.041,4.233,.041,oak);
for(const y of [7.31,7.739,8.55,9.85,10.936,11.359])rod([0,y-.075,0],[0,y+.075,0],2.534,iron,0,32);
rod([0,11.43,0],[0,11.579,0],2.822,oak,0,24);
rod([0,11.579,0],[0,12.841,0],2.87,0x586264,0,24,.084);
rod([0,12.839,0],[0,13.04,0],.286,bronze,0,10);
for(const x of [-1.41,-.684])box(x,4.518,2.887,.095,8.827,.118,oak);
for(let i=0;i<22;i++)box(-1.047,.499+i*.397,2.91,.854,.069,.113,wood);
for(const y of [8.739,9.341])box(-1.048,y,2.559,.959,.11,.869,iron);
// Delivery pipe, suspended spout and counterweight.
rod([1.03,7.69,1.314],[1.03,5.152,1.314],.189,iron,0,10);
rod([1.03,5.19,1.314],[1.03,4.965,4.233],.181,iron,0,10);
rod([1.03,5.136,4.233],[1.03,4.448,4.233],.225,iron,0,10);
for(const z of [2.24,3.844])rod([1.03,4.921+(4.233-z)*.077,z],[1.03,4.921+(4.233-z)*.077,z+.12],.246,bronze,0,10);
beam([1.03,5.088,3.979],[1.03,7.624,2.486],.055,.055,oak);
box(1.03,6.56,1.977,.343,.739,.346,iron);
beam([1.03,6.83,1.977],[1.03,7.624,2.486],.06,.06,oak);

const pump='dry_windpump',rotor=pump+'_wheel',hubY=9.735,hubZ=1.164,radius=2.61;
node(pump);
trestle(1.635,.363,9.289,3,.152,iron);
box(0,9.32,0,1.33,.189,1.19,cedar);
box(0,9.64,0,.72,.619,.899,red);
rod([0,hubY,-.71],[0,hubY,hubZ],.15,iron,0,12);
rod([0,.174,0],[0,9.52,0],.074,0x80847b,0,8);
rod([0,.1,0],[0,1.361,0],.263,teal,0,9);
rod([0,1.205,0],[0,1.205,1.04],.088,teal,0,8);
box(0,.52,1.088,1.732,.88,.737,wood);
box(0,.971,1.088,1.559,.033,.611,0x628887);
for(const s of sides){
  beam([s*.22,hubY,0],[0,hubY+.27,-3.124],.091,.102,iron);
  beam([0,hubY-.224,0],[0,hubY-.391,-3.214],.067,.069,iron);
}
prism([[9.44,-2.4],[8.974,-4.21],[10.832,-4.21],[10.174,-2.4]],-.066,.066,red,0,'x');
box(0,9.91,-3.913,.145,1.667,.19,cream);

// The flat writer wants every standalone mesh on the ground. Give the
// rotor a temporary local datum at the lower tip, then mount it on the hub.
node(rotor);
const polar=(a,r,z)=>[r*cos(a),radius+r*sin(a),z];
for(let i=0;i<18;i++){
  const a=i*turn/18+pi/2+.128;
  const p=polar(a-.119,1.023,.075),q=polar(a-.128,radius,.133),
    r=polar(a+.143,radius,-.132),s=polar(a+.091,1.023,-.063);
  const c=i===1||i===10?red:i%3?0xc0c9c2:0xe6debf;
  double([p,q,r],c);
  double([p,r,s],c);
  if(i%3===0)beam([0,radius,-.127],polar(a,2.375,-.127),.097,.09,iron);
}
for(const r of [1.124,2.321])for(let i=0;i<36;i++)
  beam(polar(i*turn/36,r,-.12),polar((i+1)*turn/36,r,-.12),.061,.056,iron);
rod([0,radius,-.22],[0,radius,.162],.321,red,0,14);
rod([0,radius,.162],[0,radius,.415],.268,bronze,0,12,.49);

node('dry_well');
// Open masonry ring, deep shadow, two-course stone coping and winding drum.
function curb(y,h,r,w,c,n){
  const a=ring(0,y,0,r,r,n),b=ring(0,h,0,r,r,n);
  const d=ring(0,y,0,r-w,r-w,n),e=ring(0,h,0,r-w,r-w,n);
  band(a,b,c);band(b,e,c);band(e,d,oak);
}
curb(-.16,.978,1.032,.24,[sand,0xcb9565,plaster],12);
curb(.978,1.162,1.103,.317,cream,12);
face(ring(0,.369,0,.811,.811,12),glass);
for(const s of sides){
  box(s*.893,1.709,0,.164,3.419,.175,oak);
  box(0,3.337,s*.533,2.874,.145,1.306,clay,0,[s*.53]);
  beam([s*.893,2.731,0],[s*.893,3.045,s*.806],.096,.101,cedar);
}
box(0,3.631,0,2.932,.166,.166,brick);
rod([-1.129,2.326,0],[1.501,2.326,0],.086,iron,0,8);
rod([-.594,2.326,0],[.594,2.326,0],.213,cedar,0,12);
for(let i=-2;i<=2;i++)rod([i*.123-.057,2.326,0],[i*.123+.057,2.326,0],.234,wood,0,10);
box(1.46,2.142,0,.109,.511,.105,iron);
rod([1.46,1.921,0],[1.794,1.921,0],.055,oak,0,6);
rod([0,1.544,.217],[0,2.352,.217],.027,wood,0,5);
turned(0,.217,[[1.144,.187],[1.564,.236,cedar],[1.639,.236,iron]],8);

node('dry_cart');
// Open sides, a braced tailgate, long shafts and ochre-spoked wheels.
rod([-1.128,.783,-.49],[1.128,.783,-.49],.089,iron,0,8);
for(const s of sides){
  const x=s*.966;
  for(let i=0;i<16;i++){
    const pt=j=>[x,.783+.65*cos(j*pi/8),-.49+.65*sin(j*pi/8)];
    beam(pt(i),pt(i+1),.115,.092,iron);
  }
  for(let i=0;i<5;i++)box(x,.783,-.49,.085,1.29,.07,wood,0,[i*pi/5]);
  rod([x-.172,.783,-.49],[x+.172,.783,-.49],.177,brick,0,8);
  beam([s*.491,.823,-1.63],[s*.387,.23,2.966],.109,.112,oak);
  box(s*.39,.135,2.876,.146,.27,.223,iron);
  for(const z of [-1.627,-.468,.46])box(s*.723,1.245,z,.083,.952,.084,oak);
  for(const y of [1.133,1.448])box(s*.729,y,-.589,.102,.221,2.212,cedar);
}
box(0,.889,-.568,1.549,.144,2.239,wood);
box(0,1.302,-1.66,1.455,.728,.091,cedar);
beam([-.61,1.013,-1.728],[.642,1.608,-1.728],.083,.096,oak);

node('corral_rails');
for(let i=0;i<4;i++){
  const z=i*2-3;
  rod([0,-.194,z],[.04*sin(i),1.68-.117*(i%2),z],.142,oak,0,6,.78);
  if(i<3)for(const y of [.57,1.239])beam([.119,y,z-.083],[.119,y+.073*sin(i+1),z+2.082],.114,.176,i%2?cedar:wood);
}
beam([.174,.427,-.991],[.174,1.392,.997],.104,.147,cedar);


// pack.mjs writes flat scene libraries. Use that path for the geometry,
// then attach the moving casting, centre the footprints and emit a kit.
// Only the JSON chunk changes. The vertex and index buffers stay intact.
async function exportKit(){
  const flat=await save(id,'Drylands',input,{layout:{},scatter,along:[],place:[]});
  const raw=readFileSync(model),end=20+raw.readUInt32LE(12);
  const doc=JSON.parse(raw.subarray(20,end)),roots=doc.scenes[0];
  const wheel=doc.nodes.findIndex(o=>o.name===rotor);
  const pivot=doc.nodes.push({name:rotor,translation:[0,hubY,hubZ],children:[wheel]})-1;
  doc.nodes[wheel].name=rotor+'_casting';
  doc.nodes[wheel].translation=[0,-radius,0];
  roots.nodes=roots.nodes.filter(i=>i!==wheel).map(i=>{
    const part=doc.nodes[i],name=part.name;
    const bounds=new Box3().setFromObject(flat.scene.getObjectByName(name),true);
    if(name===pump){
      bounds.union(new Box3().setFromObject(flat.scene.getObjectByName(rotor),true)
        .translate(new Vector3(0,hubY-radius,hubZ)));
      part.children=[pivot];
    }
    const centre=bounds.getCenter(new Vector3());
    part.name=name+'_body';
    part.translation=[-centre.x,0,-centre.z];
    return doc.nodes.push({name,children:[i]})-1;
  });
  const json=Buffer.from(JSON.stringify(doc)),padding=Buffer.alloc((4-json.length%4)%4,32);
  const glb=Buffer.concat([raw.subarray(0,20),json,padding,raw.subarray(end)]);
  glb.writeUInt32LE(glb.length,8);
  glb.writeUInt32LE(json.length+padding.length,12);
  writeFileSync(model,glb);
  const {scene}=await readModel();
  const meta=JSON.parse(readFileSync(manifest));
  delete meta.scene;
  meta.kind='kit';
  meta.kit={...kit,props:scene.children.map(o=>{
    const b=new Box3().setFromObject(o,true);
    const prop={node:o.name,heightM:+(b.max.y-b.min.y).toFixed(5)};
    if(o.name===pump)prop.moving=[{node:rotor,kind:'spin',axis:'z',perMin:32}];
    return prop;
  })};
  writeFileSync(manifest,JSON.stringify(meta,null,2)+'\n');
}
async function readModel(){
  const b=readFileSync(model);
  assert(b.length<8000000&&b.length===b.readUInt32LE(8));
  return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');
}
async function check(){
  const {scene,parser}=await readModel(),doc=parser.json;
  const meta=JSON.parse(readFileSync(manifest)),data=meta.kit;
  assert(meta.kind==='kit'&&meta.id===id&&meta.files.model==='model.glb');
  assert(!meta.scene&&!data.layout&&!data.terrain&&!data.stops&&data.country==='dry');
  assert(data.ground.length===2&&data.ground.every(c=>/^#[0-9a-f]{6}$/i.test(c)));
  assert.deepEqual(scene.children.map(o=>o.name),data.props.map(p=>p.node));
  assert.equal(new Set(doc.nodes.map(n=>n.name)).size,doc.nodes.length);
  const valley=JSON.parse(readFileSync(new URL('../packs/scene-ashby-vale/manifest.json',import.meta.url))).scene;
  const taken=new Set(valley.props.flatMap(p=>[p.node,...(p.moving||[]).map(m=>m.node)]));
  for(const n of doc.nodes)assert(!taken.has(n.name),n.name);
  const scattered=new Set(data.scatter.flatMap(r=>r.props)),placed=Object.values(data.hamlet).flat();
  for(const k of ['houses','landmark','yard','small'])assert(data.hamlet[k].length);
  assert.deepEqual(new Set([...scattered,...placed]),new Set(data.props.map(p=>p.node)));
  const costs=new Map();
  let total=0,instances=0,worst=0,mean=0;
  for(const {node:name,heightM,moving=[]} of data.props){
    const o=scene.getObjectByName(name),bounds=new Box3().setFromObject(o,true);
    assert.deepEqual(o.position.toArray(),[0,0,0]);
    assert.deepEqual(o.quaternion.toArray(),[0,0,0,1]);
    assert.deepEqual(o.scale.toArray(),[1,1,1]);
    const {min,max}=bounds;
    assert(Math.abs(max.x+min.x)<1e-5&&Math.abs(max.z+min.z)<1e-5,name);
    assert(min.y>=-.5&&min.y<=0&&Math.abs(max.y-min.y-heightM)<.00001,name);
    let count=0;
    const finishes=new Set();
    o.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const g=mesh.geometry;
      assert(g.attributes.color&&g.attributes.normal);
      finishes.add(mesh.material);
      count+=g.index.count/3;
    });
    const limit=scattered.has(name)?600:data.hamlet.small.includes(name)?900:6000;
    assert(count>0&&count<=limit&&(!scattered.has(name)||finishes.size<=2),name+' '+count);
    if(name.startsWith('butte_'))assert(heightM>=12&&heightM<=30);
    if(name===pump){
      assert.equal(moving.length,1);
      const part=o.getObjectByName(moving[0].node);
      assert(part&&part!==o&&part.name===rotor&&moving[0].kind==='spin'&&moving[0].axis==='z');
      assert.deepEqual(part.quaternion.toArray(),[0,0,0,1]);
      assert.deepEqual(part.scale.toArray(),[1,1,1]);
      const centre=part.getWorldPosition(new Vector3());
      const wheelBox=new Box3().setFromObject(part,true);
      assert(Math.abs(centre.y-hubY)<1e-6&&wheelBox.min.y>7);
      // The swept blades clear the tapering tower and its head gearbox.
      const bladeBack=wheelBox.min.z-o.children[0].position.z;
      const postFront=.363+(1.635-.363)*(1-(hubY-radius)/9.289)+.152;
      assert(bladeBack>Math.max(postFront,1.19/2));
    }else assert.equal(moving.length,0);
    costs.set(name,count);
    total+=count;
    console.log(name,count,heightM,finishes.size);
  }
  for(const r of data.scatter){
    const {props,perKm2,fromTrackM,clump,scale}=r;
    assert(props.length&&perKm2>0&&!('count' in r)&&!('on' in r)&&clump>=0&&clump<=1);
    assert(scale[0]>0&&scale[1]>=scale[0]&&fromTrackM[1]>fromTrackM[0]);
    const counts=props.map(p=>costs.get(p));
    for(const name of props){
      const b=new Box3().setFromObject(scene.getObjectByName(name),true);
      const reach=Math.hypot(b.max.x,b.max.z)*scale[1];
      assert(fromTrackM[0]-reach>=(name.startsWith('butte_')?150:12),name);
    }
    instances+=perKm2;
    worst+=perKm2*Math.max(...counts);
    mean+=perKm2*counts.reduce((a,b)=>a+b,0)/counts.length;
  }
  assert(total<=45000&&doc.materials.length<=6&&instances<=3500&&worst<=900000);
  console.log({total,materials:doc.materials.length,bytes:readFileSync(model).length,
    props:costs.size,instances,mean,worst});
}
await exportKit();
await check();
if(isMainThread){
  const files=[manifest,model],first=files.map(f=>readFileSync(f));
  const worker=new Worker(new URL(import.meta.url),{stdout:true});
  worker.stdout.resume();
  const [code]=await once(worker,'exit');
  assert.equal(code,0);
  files.forEach((file,i)=>assert(first[i].equals(readFileSync(file)),file.href));
  console.log('Manifest and GLB byte-identical on rebuild');
}
