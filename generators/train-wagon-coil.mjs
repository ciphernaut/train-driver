import {Vector3} from 'three';
import {axleTruck,beam,box,face,node,pi,prism,rod,save,sides} from './pack.mjs';
import {bogie,bolt,dark,edge,headstock,iron,shaft,steel,wheelset} from './wagon-parts.mjs';

const input='Low 11 m bogie cradle wagon with three chained rolls of steel on timber chocks. Sooty British-flavoured steam-era works stock with worn paint and bare steel edges.';
const lengthM=11,e=lengthM/2-.6,paint=0x545d56;
// Flanged solebars, riveted gussets and a plank deck clear of the bogies.
for(const s of sides){
  headstock(e,s,true);
  box(0,1.121,s*(e-.025),2.82,.352,.05,iron,1);
  box(s*1.215,1.223,0,.123,.18,2*e-.1,paint,1);
  for(const y of [1.147,1.302])box(s*1.215,y,0,.289,.043,2*e-.1,dark,1);
  for(let j=-8;j<=8;j++){
    const z=j*(e-.209)/8;
    box(s*1.297,1.225,z,.063,.137,.151,iron,1);
    for(const t of sides)bolt(s*1.339,1.222,z+t*.043);
  }
  for(let j=-4;j<=4;j++)box(s*.638,1.216,j*(e-.32)/4,1.25,.152,.125,iron,1);
}
const boards=Math.round(2*e/.215),pitch=2*e/boards;
for(let j=0;j<boards;j++){
  const z=(j+.5)*pitch-e;
  box(0,1.337,z,2.71,.07,pitch-.006,[0x675144,0x5d493c,0x735b46,0x624f41,0x79604c][j%5]);
  for(const s of sides)rod([s*1.212,1.37,z],[s*1.212,1.378,z],.022,dark,1,6);
}

const bays=[-2.94,0,2.94],y=2.55,r=1.06;
const {cos,sin}=Math;
for(const z of bays)for(const s of sides){
  // Oak wedges tangent to the roll at 30 degrees, through-bolted to shoes.
  const seat=d=>y-r/cos(pi/6)+d*Math.tan(pi/6);
  const profile=[[1.372,.18],[seat(.18),.18],[seat(.86),.86],[seat(.86),.945],[1.372,.945]];
  for(const t of sides){
    const x=t*.631;
    prism(profile.map(([h,d])=>[h,z+s*d]),x-.208,x+.208,t>0?0x97683f:0x895c38,0,'x');
    box(x,1.605,z+s*.983,.512,.474,.076,paint,1);
    box(x,1.405,z+s*1.036,.51,.068,.192,dark,1);
    beam([x,1.418,z+s*1.176],[x,1.766,z+s*.997],.079,.071,edge,1);
    for(const d of [.337,.78]){
      const h=seat(d)-.102;
      shaft(x,h,z+s*d,.459,.047,iron,8);
      shaft(x+t*.22,h,z+s*d,.047,.032,steel,6);
    }
  }
  // Chain lugs stay behind on the empty deck.
  box(0,1.407,z+s*1.297,.38,.068,.246,iron,1);
  for(const t of sides)box(t*.104,1.476,z+s*1.297,.058,.168,.146,paint,1);
  shaft(0,1.511,z+s*1.297,.324,.039,edge);
}

// Lay out alternating oval links by distance along the taut chain. The
// path is planar, so its normal is one of the two link orientations.
function chain(path,normal){
  const points=path.map(p=>new Vector3(...p)),dist=[0];
  for(let i=1;i<points.length;i++)dist.push(dist[i-1]+points[i].distanceTo(points[i-1]));
  const n=Math.round(dist.at(-1)/.107),step=dist.at(-1)/n;
  function at(d){
    const j=dist.findIndex((v,i)=>i>0&&v>=d-1e-8);
    return points[j-1].clone().lerp(points[j],(d-dist[j-1])/(dist[j]-dist[j-1]));
  }
  let top=0;
  for(let i=0;i<n;i++){
    const a=at(step*i),b=at(step*(i+1)),mid=a.clone().lerp(b,.5);
    const u=b.sub(a).normalize(),v=i%2?normal:normal.clone().cross(u),w=u.clone().cross(v);
    const ring=[];
    for(const s of sides)for(let j=-2;j<=2;j++){
      const theta=j*pi/4;
      ring.push([[-1,-1],[1,-1],[1,1],[-1,1]].map(([dr,dw])=>{
        const r=.035+dr*.009;
        return mid.clone().addScaledVector(u,s*(step/2-.025+r*Math.cos(theta)))
          .addScaledVector(v,s*r*Math.sin(theta)).addScaledVector(w,dw*.009).toArray();
      }));
    }
    for(let j=0;j<ring.length;j++){
      const p=ring[j],q=ring[(j+1)%ring.length];
      for(const vertex of p)top=Math.max(top,vertex[1]);
      for(let k=0;k<4;k++){
        const l=(k+1)%4;
        face([p[k],q[k],q[l],p[l]],k===1?edge:iron,1);
      }
    }
  }
  return top;
}

node('load');
let height=0;
for(const [i,z] of bays.entries()){
  const half=[.963,1.017,.926][i],bore=.363;
  const rolled=[0x67727a,0x71797d,0x616d76][i];
  const p=(x,r,a)=>[x,y+r*cos(a),z+r*sin(a)];
  // Steel ribbon with a through bore. Slightly proud cut edges at each
  // end trace the spiral back to the first turn on the mandrel.
  function band(l,h,inner,outer,color,finish){
    for(let j=0;j<56;j++){
      const a=j*pi/28,b=(j+1)*pi/28;
      face([p(l,outer,a),p(l,outer,b),p(h,outer,b),p(h,outer,a)],color,finish);
      face([p(l,inner,b),p(l,inner,a),p(h,inner,a),p(h,inner,b)],dark,1);
      for(const s of sides){
        const x=s>0?h:l;
        const quad=[p(x,inner,a),p(x,outer,a),p(x,outer,b),p(x,inner,b)];
        face(s>0?quad:quad.reverse(),finish===3?color:0x90979a,finish);
      }
    }
  }
  band(-half,half,bore,r,rolled,1);
  for(const s of sides){
    const x=s*(half+.002);
    for(let j=0;j<560;j++){
      const a=j*pi/28,b=(j+1)*pi/28,d=(r-bore-.015)/560;
      const u=bore+j*d,v=u+d;
      const line=[p(x,u,a),p(x,u+.014,a),p(x,v+.014,b),p(x,v,b)];
      face(s>0?line:line.reverse(),0x505860,1);
    }
    // Two narrow steel binding hoops and their folded clasps.
    const c=s*half*.684;
    band(c-.041,c+.041,r-.004,r+.012,0x42484b,3);
    box(c,y+r+.017,z,.124,.026,.195,edge,1);
    for(const d of [-.062,.062])box(c,y+r+.036,z+d,.107,.014,.026,steel,3);
  }
  const a=.54+i*.18;
  beam(p(-half,r,a),p(half,r,a),.019,.026,dark,1);
  // The two straight legs leave the circular part at its tangencies.
  const radius=r+.031,d=1.297,h=1.511-y;
  const angle=Math.atan2(d,h)-Math.acos(radius/Math.hypot(d,h));
  const path=[[0,y+h,z-d]];
  for(let j=-16;j<=16;j++)path.push(p(0,radius,j*angle/16));
  path.push([0,y+h,z+d]);
  height=Math.max(height,chain(path,new Vector3(1,0,0)));
}

// At 15 degrees the outer brake hangers reach 1.835 m from each pivot.
// Leave 2.11 m to each headstock for the swing and its clearance.
const restsOnZM=[2.79,-2.79],wheelsets=[];
const trucks=restsOnZM.map((z,i)=>{
  const end=i?'rear':'front',frame='bogie_'+end;
  const axles=bogie(frame,z).reverse().map((zM,j)=>
    wheelset('wheelset_'+(2*i+j+1),Number(zM.toFixed(3)),true));
  wheelsets.push(...axles);
  return axleTruck(end+' bogie',frame,...axles);
});
await save('train-wagon-coil','Steel coil cradle wagon',input,{
  role:'wagon',service:'freight',gaugeM:1.435,lengthM,widthM:2.98,heightM:Number(height.toFixed(5)),railheadYM:0,
  bogieCentresZM:[...restsOnZM].reverse(),restsOnZM,trucks,wheelsets,load:'load',
  animation:'wheels',scaleSource:'authored'
});
