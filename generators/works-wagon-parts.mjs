// Running gear for the long works rakes. Keep the original axle centres,
// flange profile and spring locations. Revolve only the exposed surfaces.
import {Vector3} from 'three';
import {beam,box,face,node,pi,rod,sides} from './pack.mjs';
import {dark,edge,iron,steel,shaft} from './wagon-parts.mjs';
export {dark,edge,iron,steel,headstock,runningGear,shaft} from './wagon-parts.mjs';

export function bolt(x,y,z){
  const s=Math.sign(x);
  const ring=[[0,.024],[-.024,0],[0,-.024],[.024,0]].map(([u,v])=>[x-s*.01,y+u,z+s*v]);
  for(let j=0;j<4;j++)face([ring[j],ring[(j+1)%4],[x+s*.014,y,z]],edge,1);
}

export function wheelset(name,zM){
  node(name,[0,.45,zM]);
  shaft(0,0,0,2.02,.082,iron,8);
  for(const s of sides){
    const profile=[[.635,.082,edge],[.635,.475,edge],[.665,.475,edge],[.665,.45,steel],
      [.77,.45,dark],[.77,.35,iron],[.803,.335,iron],[.803,.137,edge],[.909,.137,edge],[.909,.082]];
    const at=([x,r],a)=>[s*x,r*Math.cos(a),s*r*Math.sin(a)];
    for(let i=0;i<20;i++){
      const a=i*pi/10,b=a+pi/10;
      for(let j=1;j<profile.length;j++){
        const p=profile[j-1],q=profile[j];
        face([at(p,a),at(p,b),at(q,b),at(q,a)],p[2],j===4?3:1);
      }
    }
    for(let j=0;j<8;j++){
      const a=j*pi/4;
      face(Array.from({length:6},(_,k)=>[s*.805,.247*Math.sin(a)+.054*Math.cos(k*pi/3),
        .247*Math.cos(a)+s*.054*Math.sin(k*pi/3)]),dark,1);
    }
  }
  return {node:name,zM,radiusM:.45};
}

export function bogie(name,z){
  node(name);
  box(0,.835,z,2.17,.18,.55,dark,1);
  for(const s of sides){
    const x=s*1.03;
    box(x,.858,z,.17,.135,3.04,iron,1);
    box(x,.49,z,.2,.09,.69,iron,1);
    for(const t of sides){
      beam([x,.49,z+t*.29],[x,.8,z+t*.76],.11,.09,dark,1);
      rod([x,.53,z+t*.14],[x,.806,z+t*.14],.089,dark,1,6);
      for(let i=0;i<3;i++)rod([x,.536+i*.091,z+t*.14],[x,.588+i*.091,z+t*.14],.106,edge,1,6);
      const d=z+t;
      box(x,.315,d,.12,.055,.44,iron,1);
      box(x,.461,d,.34,.28,.293,dark,1);
      shaft(s*1.19,.45,d,.105,.151,iron,10);
      shaft(s*1.25,.45,d,.034,.108,edge,8);
      box(s*1.26,.545,d,.07,.05,.21,iron,1);
      for(const u of sides){
        bolt(s*1.27,.425,d+u*.067);
        box(x,.62,d+u*.17,.11,.59,.052,edge,1);
        beam([x,.34,d+u*.17],[x,.872,d+u*.56],.09,.095,iron,1);
        shaft(x,.8,d+u*.42,.21,.065,dark,6);
        for(let i=0;i<4;i++)beam([x,.751-i*.042,d],[x,.813-i*.049,d+u*(.42-i*.069)],.145,.035,i%2?iron:edge,1);
        box(s*.719,.45,d+u*.495,.111,.293,.068,0x594940,1);
        beam([s*.8,.36,d+u*.53],[s*.8,.88,d+u*.65],.045,.06,iron,1);
        if(s>0)shaft(0,.44,d+u*.54,1.8,.034,iron,6);
      }
    }
  }
  return [z-1,z+1];
}

// Lay out alternating oval links by distance along the taut chain. The
// path is planar, so its normal is one of the two link orientations.
export function chain(path,normal){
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
    for(const s of sides)for(let j=-2;j<=2;j+=2){
      const theta=j*pi/4;
      ring.push([[-1,-1],[1,-1],[1,1]].map(([dr,dw])=>{
        const r=.035+dr*.009;
        return mid.clone().addScaledVector(u,s*(step/2-.025+r*Math.cos(theta)))
          .addScaledVector(v,s*r*Math.sin(theta)).addScaledVector(w,dw*.009).toArray();
      }));
    }
    for(let j=0;j<ring.length;j++){
      const p=ring[j],q=ring[(j+1)%ring.length];
      for(const vertex of p)top=Math.max(top,vertex[1]);
      for(let k=0;k<3;k++){
        const l=(k+1)%3;
        face([p[k],q[k],q[l],p[l]],k===1?edge:iron,1);
      }
    }
  }
  return top;
}

