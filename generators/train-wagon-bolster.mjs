import {Vector3} from 'three';
import {axleTruck,beam,box,face,node,pi,prism,rod,save,sides} from './pack.mjs';
import {bogie,bolt,dark,edge,headstock,iron,shaft,steel,wheelset} from './wagon-parts.mjs';

const input='Long 14 m bogie bolster wagon with four transverse bolsters, tall stanchions and chained stacks of steel rails. British-flavoured steam-era works stock, sooty and weathered.';
const lengthM=14,e=lengthM/2-.6,paint=0x664339,oxide=0x8d523b;
const stations=[-4.94,-1.74,1.74,4.94];
for(const s of sides){
  headstock(e,s,true);
  box(0,1.125,s*(e-.025),2.82,.36,.05,iron,1);
  // Open, hog-backed underframe with a pair of underslung tension bars.
  const x=s*1.123;
  box(x,1.259,0,.098,.231,12.7,paint,1);
  for(const y of [1.154,1.365])box(x,y,0,.245,.058,12.7,dark,1);
  for(const t of sides){
    beam([x,1.195,t*2.146],[x,.671,t*1.49],.122,.127,paint,1);
    box(x,.911,t*1.49,.145,.519,.182,iron,1);
    shaft(x,.694,t*1.49,.207,.089,edge);
    box(x,1.258,t*2.066,.193,.208,.48,iron,1);
    for(let j=-1;j<=1;j++)bolt(s*1.23,1.26,t*2.066+j*.147);
    beam([x,1.23,t*5.1],[0,1.23,t*6.31],.132,.105,iron,1);
    beam([x,1.23,t*1.7],[0,1.23,0],.124,.105,iron,1);
  }
  rod([x,.687,-1.51],[x,.687,1.51],.057,iron);
  rod([x,.687,-.28],[x,.687,.28],.085,edge,1,8);
  for(let j=-8;j<=8;j++){
    const z=j*.74;
    box(s*1.196,1.261,z,.062,.162,.102,iron,1);
    for(const y of [1.214,1.308])bolt(s*1.239,y,z);
  }
  box(0,1.261,s*4.2,2.258,.222,.36,iron,1);
  for(let j=0;j<5;j++)box(0,1.413,s*(5.45+.207*j),2.663,.087,.2,j%2?0x655042:0x715846);
}
box(0,1.241,0,.409,.199,12.71,dark,1);
for(const z of stations){
  box(0,1.436,z,2.834,.203,.348,paint,1);
  box(0,1.551,z,2.887,.044,.407,edge,1);
  box(0,1.61,z,2.33,.078,.316,0x866143);
  for(const s of sides){
    // Tapered stake, socket cheek, locking pin and worn pale tip.
    box(s*1.283,1.56,z,.265,.427,.414,dark,1);
    prism([[s*1.189,1.68],[s*1.378,1.68],[s*1.312,3.004],[s*1.189,3.004]],z-.083,z+.083,oxide,1);
    box(s*1.247,3.044,z,.124,.12,.173,0xc8b792);
    for(const y of [1.484,1.67]){
      shaft(s*1.417,y,z,.115,.061,edge,8);
      box(s*1.471,y,z,.026,.029,.097,iron,1);
    }
    for(const t of sides)beam([s*1.174,1.358,z+t*.424],[s*1.307,1.49,z+t*.16],.09,.092,paint,1);
    // Lashing eyes just inboard of each bolster.
    const d=z-Math.sign(z)*.39;
    box(s*1.244,1.306,d,.303,.171,.284,paint,1);
    for(const t of sides)box(s*1.32,1.414,d+t*.104,.134,.204,.053,iron,1);
    rod([s*1.322,1.45,d-.167],[s*1.322,1.45,d+.167],.04,edge);
  }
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
      for(let k=0;k<4;k++){
        const l=(k+1)%4;
        face([p[k],q[k],q[l],p[l]],k===1?edge:iron,1);
      }
    }
  }
}

node('load');
// Rolled flat-bottom profile. Build the ends as three convex sections and
// run the mill scale, head and lower flange uninterrupted between them.
const step=.194,foot=1.649,layer=.253;
for(let k=0;k<3;k++){
  const y=foot+k*layer;
  for(let j=-5;j<=5;j++){
    const x=j*step,offset=.021*((j*7+k*3)%5);
    const start=-5.998+offset,end=5.998+offset;
    const section=(pts,c)=>prism(pts.map(([u,v])=>[x+u,y+v]),start,end,c,1);
    const patina=[0x64524b,0x574b48,0x69544a,0x564947][(j+5+k)%4];
    section([[-.076,0],[.076,0],[.076,.023],[.014,.044],[-.014,.044],[-.076,.023]],patina);
    section([[-.014,.044],[.014,.044],[.014,.138],[-.014,.138]],0x443e3d);
    section([[-.014,.138],[.014,.138],[.041,.15],[.041,.18],[.033,.189],[-.033,.189],[-.041,.18],[-.041,.15]],0x777372);
    for(const s of sides)for(const d of [.105,.267])
      shaft(x,y+.089,s*5.998+offset-s*d,.03,.019,dark,10);
  }
  if(k<2)for(const z of stations){
    box(0,y+.221,z,2.247,.064,.189,0x765439);
  }
}
for(const z of stations){
  const d=z-Math.sign(z)*.39;
  // A timber batten spreads the chain pressure across all eleven heads.
  box(0,2.376,d,2.265,.064,.184,0x8c6947);
  for(const s of sides)box(s*1.084,2.422,d,.108,.028,.178,edge,1);
  chain([[-1.322,1.45,d],[-1.138,2.41,d],[-1.078,2.457,d],
    [1.078,2.457,d],[1.138,2.41,d],[1.322,1.45,d]],new Vector3(0,0,1));
}

const restsOnZM=[4.2,-4.2],wheelsets=[];
const trucks=restsOnZM.map((z,i)=>{
  const end=i?'rear':'front',frame='bogie_'+end;
  const axles=bogie(frame,z).reverse().map((zM,j)=>
    wheelset('wheelset_'+(2*i+j+1),Number(zM.toFixed(3)),true));
  wheelsets.push(...axles);
  return axleTruck(end+' bogie',frame,...axles);
});
await save('train-wagon-bolster','Four-bolster rail wagon',input,{
  role:'wagon',service:'freight',gaugeM:1.435,lengthM,widthM:2.98,heightM:3.104,railheadYM:0,
  bogieCentresZM:[...restsOnZM].reverse(),restsOnZM,trucks,wheelsets,load:'load',
  animation:'wheels',scaleSource:'authored'
});
