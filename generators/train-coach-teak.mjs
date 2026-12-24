import {box,prism,face,beam,rod,node,sides,save,pi,axleTruck} from './pack.mjs';
const green=0x184437,trim=0x31604c,deep=0x102f29,cream=0xebdbac,gold=0xc39a51,
  black=0x202127,iron=0x383940,edge=0x596067,steel=0xadb2af,roof=0x777d80;
const axle=(x,y,z,len,r,c,m=1,k=12)=>rod([x-len/2,y,z],[x+len/2,y,z],r,c,m,k);
box(0,1.185,0,2.73,.11,20.8,black,1);
box(0,1.05,0,2.73,.16,11.2,black,1);
box(0,2.38,0,2.776,2.3,20.7,green);
box(0,2.75,0,2.79,1.31,20.72,cream);
// Cambered sheet roof with standing seams and rain gutters.
function curve(i,extra=0){
  const a=pi*i/24;
  return [(1.44+extra)*Math.cos(a),3.53+(.55+extra)*Math.sin(a)];
}
prism(Array.from({length:25},(_,i)=>curve(i)),-10.43,10.43,roof,1);
for(let j=-6;j<=6;j++)for(let i=0;i<24;i++)
  face([...[-.02,.02].map(d=>[...curve(i,.009),j*1.58+d]),
    ...[.02,-.02].map(d=>[...curve(i+1,.009),j*1.58+d])].reverse(),0x949a9b,1);
for(let i=-5;i<=5;i++){
  const z=1.58*i;
  rod([0,4.05,z],[0,4.12,z],.205,edge,1,16,.78);
  rod([0,4.12,z],[0,4.21,z],.123,black,1,16);
  rod([0,4.19,z],[0,4.26,z],.22,0x94989a,1,16,.55);
}
function pane(s,z,w,i){
  const y=2.755,h=1.04;
  function rim(inset,x){
    const points=[];
    for(let j=0;j<4;j++)for(let k=0;k<=4;k++){
      const a=(j+k/4)*pi/2;
      points.push([s*x,y+(j===0||j===3?1:-1)*(h/2-.09)+(.09-inset)*Math.cos(a),
        z+(j<2?1:-1)*(w/2-.09)+(.09-inset)*Math.sin(a)]);
    }
    return points;
  }
  let last=rim(0,1.396);
  for(const [d,x,c,m] of [[.012,1.425,deep,0],[.043,1.426,0xb29560,3],[.06,1.401,black,0]]){
    const r=rim(d,x);
    r.forEach((p,k)=>{
      const n=(k+1)%r.length,quad=[last[k],last[n],r[n],p];
      face(s===1?quad:quad.reverse(),c,m);
    });
    last=r;
  }
  face(s===1?last:last.reverse(),[0x263942,0x344953,0x24353b][i%3],2);
  box(s*1.404,y+.33,z,.006,.22,w-.16,0x58717b,2);
  box(s*1.418,y+.21,z,.028,.037,w-.09,0x998465,3);
  if(w>1)for(const t of sides){
    const u=z+t*(w/2-.09),d=-t*(.09+.047*((i+(t+1))%4));
    const pts=[[.18,0],[.18,d],[-.21,d*.35],[-.42,d*.58],[-.42,0]]
      .map(([v,b])=>[s*1.409,y+v,u+b]);
    for(const q of [[0,1,2],[0,2,4],[4,2,3]]){
      const p=q.map(k=>pts[k]);face(s*t>0?p.reverse():p,0xb59769);
    }
  }
}
for(const s of sides){
  const panel=(x,y,z,w,h,l,c,m=0)=>box(s*x,y,z,w,h,l,c,m);
  for(const [y,h,c] of [[1.25,.075,deep],[1.34,.018,gold],[2.06,.024,gold],[2.11,.04,trim],[3.39,.04,trim],[3.45,.021,gold],[3.52,.064,edge]])
    panel(y>3.5?1.437:1.399,y,0,.032,h,20.78,c);
  for(let i=0;i<11;i++)pane(s,(i-5)*1.58,1.26,i);
  for(let i=-5.5;i<=5.5;i++){
    const z=i*1.58;
    panel(1.394,1.7,z,.018,.69,.024,trim);
    for(const y of [1.39,1.99,3.47])axle(s*1.406,y,z,.018,.016,0x71816b,1,6);
  }
  for(const t of sides){
    const z=t*9.51;
    panel(1.404,2.3,z,.03,2.14,1.015,deep);
    panel(1.425,2.3,z,.023,2.08,.95,trim);
    panel(1.441,2.76,z,.014,1.18,.79,black);
    panel(1.45,2.76,z,.01,1.09,.706,0x38505b,2);
    panel(1.454,3.15,z,.012,.23,.705,0x63808a,2);
    panel(1.438,1.67,z,.012,.57,.765,deep);
    panel(1.446,1.67,z,.012,.51,.7,green);
    panel(1.46,2.06,z-t*.29,.045,.04,.2,gold,3);
    for(const u of sides){
      const a=z+u*.569;
      rod([s*1.47,1.3,a],[s*1.47,2.44,a],.019,gold,3);
      for(const y of [1.3,2.44])axle(s*1.43,y,a,.084,.023,gold,3);
    }
    for(let k=0;k<3;k++){
      // Keep the low treads beyond the bogie sweep. The landing reaches the door.
      const stepZ=t*(k===2?9.73:10.28),length=k===2?1.56:.43;
      panel(1.29,k*.234+.695,stepZ,.4,.056,length,iron,1);
      panel(1.478,k*.234+.72,stepZ,.024,.025,length,steel,3);
    }
    for(const u of sides)panel(1.21,.945,t*10.28+u*.165,.055,.52,.055,black,1);
  }
  // Underslung battery lockers, air receivers and truss rods.
  panel(.98,.75,-s*2.97,.6,.66,2.58,iron,1);
  for(let j=-1;j<=1;j++){
    panel(1.294,.75,-s*2.97+j*.845,.03,.56,.81,edge,1);
    panel(1.316,.89,-s*2.97+j*.845,.025,.04,.2,black,1);
  }
  rod([s*.75,.72,s*1.6],[s*.75,.72,s*4.67],.266,iron,1,16);
  for(const t of sides){
    beam([s*1.08,1.16,t*5.6],[s*1.08,.38,t*1.61],.062,.06,black,1);
    panel(1.08,.68,t*1.61,.068,.61,.063,iron,1);
  }
  panel(1.08,.38,0,.055,.06,3.25,iron,1);
  // End vestibules and buffer gear.
  box(0,2.39,s*10.39,1.34,2.27,.1,deep);
  box(0,2.39,s*10.45,1.07,2.15,.05,trim);
  box(0,2.75,s*10.49,.74,.87,.04,0x283942,2);
  for(let j=0;j<7;j++){
    const z=s*(10.48+j*.075);
    for(const t of sides)box(t*.604,2.35,z,.13,2.33,.054,j===6?edge:black);
    box(0,3.49,z,1.3,.137,.054,black);
  }
  box(0,1.238,s*10.69,1.23,.07,.583,iron,1);
  for(const t of sides){
    for(const [a,b,r,c] of [[10.38,10.71,.135,iron],[10.71,10.94,.09,steel],[10.94,11,.202,black]])
      rod([t*.875,1.04,s*a],[t*.875,1.04,s*b],r,c,1,20);
    rod([t*1.21,2.09,s*10.34],[t*1.21,2.09,s*10.43],.078,0x881e14,2,12);
    rod([t*.32,.99,s*10.45],[t*.24,.56,s*10.76],.04,black);
  }
  box(0,.93,s*10.62,.17,.17,.5,iron,1);
}
const bogies=[-7.92,7.92],wheelsets=[];
const bogieNode=z=>z>0?'bogie_front':'bogie_rear';
for(const z of bogies){
  node(bogieNode(z));
  box(0,.78,z,1.87,.24,1.08,black,1);
  for(const s of sides){
    const x=s*1.04;
    box(x,.74,z,.17,.2,3.47,iron,1);
    for(const t of sides){
      const a=z+t*1.185;
      box(x,.57,a,.26,.362,.38,black,1);
      axle(s*1.19,.47,a,.15,.181,iron,1,16);
      axle(s*1.27,.47,a,.045,.118,edge,1,12);
      for(let i=0;i<4;i++)axle(s*1.3,.47+.078*Math.cos(i*pi/2),a+.078*Math.sin(i*pi/2),.024,.022,steel,3,6);
      beam([x,.68,a],[x,.394,z+t*.575],.14,.11,iron,1);
      for(let i=0;i<5;i++)rod([x,.46+i*.062,z+t*.46],[x,.495+i*.062,z+t*.46],.127,edge,1,10);
      box(s*.88,.454,a+t*.506,.102,.29,.081,iron,1);
    }
    box(x,.36,z,.27,.089,1.29,black,1);
    for(let i=0;i<5;i++)for(const t of sides)
      beam([s*1.183,.45+i*.044,z],[s*1.183,.53+i*.044,z+t*(.63-i*.07)],.046,.03,edge,1);
    box(s*1.19,.561,z,.076,.266,.128,iron,1);
  }
}
for(const b of bogies)for(const t of sides){
  const zM=Number((b+t*1.185).toFixed(3)),name='wheelset_'+(wheelsets.length+1);
  wheelsets.push({node:name,zM,radiusM:.47});
  node(name,[0,.47,zM]);
  axle(0,0,0,2.12,.084,iron,1,16);
  for(const s of sides){
    axle(s*.65,0,0,.03,.495,edge,1,40);
    axle(s*.7175,0,0,.105,.47,steel,3,40);
    axle(s*.779,0,0,.023,.42,black,1,40);
    axle(s*.79,0,0,.03,.356,iron,1,32);
    axle(s*.855,0,0,.13,.151,edge,1,20);
    for(let k=0;k<8;k++)axle(s*.808,.28*Math.cos(k*pi/4),.28*Math.sin(k*pi/4),.014,.048,black,1,8);
  }
}
const trucks=bogies.map((z,i)=>axleTruck(z>0?'front bogie':'rear bogie',bogieNode(z),
  wheelsets[2*i],wheelsets[2*i+1])).reverse();
await save('train-coach-teak','Express corridor coach',
 '1930s European express passenger coach, about 22 m, dark green with a cream band at window height, rows of windows, end doors, grey curved roof with ventilators, two 4-wheel bogies, buffers',
 {role:'coach',service:'passenger',gaugeM:1.435,lengthM:22,widthM:2.98,heightM:4.26,railheadYM:0,bogieCentresZM:bogies,
  restsOnZM:[...bogies].reverse(),trucks,wheelsets,animation:'wheels',scaleSource:'authored'});
