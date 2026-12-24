import {box,face,beam,prism,rod,ball,sides,pi,save} from './pack.mjs';
import {platform,roof,stairs} from './platform.mjs';
const green=0x24534e,iron=0x203b38,cream=0xf2dfb6,stone=0xc3ae89,glass=0x314959,slate=0x4c5865,
  oak=0xa1512d,black=0x252b2c;
platform(-1,120,9);
// Street entrance, with stone nosings and flanking handrails.
box(-15.72,.19,0,1.46,1.08,7.9,0x81766a);
box(-15.72,.709,0,1.49,.095,7.94,stone);
stairs(-1,16.46,0,7.8);
for(const t of sides){
  const z=t*3.82;
  for(const [x,y] of [[-15.35,.756],[-16.39,.756],[-18.13,-.193]])
    rod([x,y,z],[x,y+.92,z],.042,green);
  rod([-15.35,1.676,z],[-16.39,1.676,z],.052,green);
  rod([-16.39,1.676,z],[-18.13,.727,z],.052,green);
}
box(-12,.31,0,6.14,1.32,18.14,0x716963);
box(-12,2.82,0,6,3.74,18,0xaf8b73);
prism([[-15,4.68],[-12,6.59],[-9,4.68]],-9,9,0x99523b);
// Stretcher bond on all four elevations, clipped at the gables.
const brick=[0x9e503a,0xad6046,0x944733,0xa95337,0x98452f,0xb26648,0xa7553c];
for(const s of sides)for(const end of [true,false]){
  for(let j=0;j<(end?45:30);j++){
    const y=.96+.124*j, width=end?Math.min(3,(6.59-y-.12)*1.57):9;
    for(let i=0;i<60;i++){
      const a=-9+i*.31-(j%2)*.155,l=Math.max(-width,a),r=Math.min(width,a+.297);
      if(r-l<.02)continue;
      const p=[[l,y],[r,y],[r,y+.111],[l,y+.111]].map(([u,v])=>end?[-12+u,v,s*9.003]:[-12+s*3.003,v,u]);
      face((end?s>0:s<0)?p:p.reverse(),brick[(i*i+13*j+i*j+45)%7]);
    }
  }
}
for(const s of sides){
  for(const y of [1,4.5,4.69]){
    box(-12,y,s*9,6.22,.11,.16,stone);
    box(-12+s*3,y,0,.175,.11,18,stone);
  }
  for(const t of sides)for(let i=0;i<14;i++)
    box(-12+s*2.94,1.175+i*.246,t*8.94,i%2?.24:.45,.22,i%2?.45:.24,stone);
  for(const z of [-7.32,-5,-2.6,0,2.6,5,7.32]){
    const door=Math.abs(z)===2.6||z===0;
    const wall=(d,y,u,w,h,l,c,m=0)=>box(-12+s*(3+d),y,z+u,w,h,l,c,m);
    wall(.025,door?2.05:2.59,0,.04,door?2.6:1.52,1.49,black);
    if(door){
      wall(.069,2.05,0,.065,2.58,1.36,green);
      for(const t of sides){
        wall(.104,1.35,t*.32,.023,.83,.55,iron);
        wall(.12,1.35,t*.32,.021,.736,.456,green);
        wall(.111,2.4,t*.32,.025,1.065,.526,glass,2);
        wall(.13,2.42,t*.32,.02,.038,.52,cream);
      }
      wall(.155,1.815,.135,.088,.061,.22,0xc6a059,3);
    }else{
      wall(.055,2.59,0,.035,1.43,1.34,glass,2);
      wall(.08,3.05,0,.02,.45,1.33,0x587586,2);
      for(const u of [-.34,0,.34])wall(.113,2.59,u,.063,1.48,u===0?.082:.037,cream);
      for(const y of [2.32,2.81])wall(.117,y,0,.065,.05,1.35,cream);
      wall(.109,1.806,0,.32,.147,1.79,stone);
    }
    for(const t of sides)wall(.1,door?2.05:2.59,t*.71,.205,door?2.6:1.56,.115,cream);
    wall(.116,3.336,0,.18,.112,1.52,cream);
    wall(.087,3.485,0,.22,.18,1.777,stone);
    wall(.12,3.493,0,.23,.23,.234,cream);
  }
  for(const x of [-13.38,-10.62]){
    box(x,2.61,s*9.05,1.28,1.67,.105,cream);
    box(x,2.61,s*9.117,1.1,1.48,.04,glass,2);
    box(x,2.61,s*9.15,.064,1.5,.045,cream);
    for(const y of [2.37,2.865])box(x,y,s*9.15,1.14,.052,.052,cream);
    box(x,1.76,s*9.1,1.53,.14,.29,stone);
  }
  for(const [r,d,c,m] of [[.647,.095,stone,0],[.539,.14,iron,1],[.465,.155,cream,0]])
    rod([-12,5.395,s*9],[-12,5.395,s*(9+d)],r,c,m,32);
  for(let i=0;i<12;i++){
    const a=i*pi/6;
    box(-12+.393*Math.sin(a),5.395+.393*Math.cos(a),s*9.17,.04,.088,.023,black,0,[0,0,-a]);
  }
  for(const [dx,dy] of [[-.205,.136],[.155,.289]])
    beam([-12,5.395,s*9.19],[-12+dx,5.395+dy,s*9.19],.044,.039,black);
  box(-12,6.26,s*5.94,.7,2.25,.87,0x984731);
  for(const y of [7.12,7.393])box(-12,y,s*5.94,.845,.127,1.01,stone);
  for(const t of sides)rod([-12,7.45,s*5.94+t*.2],[-12,7.76,s*5.94+t*.2],.145,0x81432f,0);
}
roof(-12,4.514,0,2.16,3.435,19,slate,cream,15);
// Cast-iron canopy, timber boarding and pierced brackets.
beam([-8.99,4.447,0],[-2.57,3.914,0],.138,25,0x5f736f,1);
for(let i=0;i<=24;i++)beam([-8.99,4.52,i-12],[-2.57,3.99,i-12],.035,.048,0x96a49d,1);
box(-2.578,3.814,0,.164,.236,25,green);
for(let i=0;i<100;i++){
  const z=-12.5+i*.25;
  prism([[3.73,z],[3.73,z+.25],[3.591,z+.18],[3.591,z+.07]],-2.63,-2.526,cream,0,'x');
}
for(const z of [-12,-8,-4,0,4,8,12]){
  beam([-8.98,4.311,z],[-2.62,3.77,z],.142,.133,cream);
  for(const x of Math.abs(z)>9?[-8.72,-3.265]:[-3.265]){
    const h=x<-5?4.18:3.78;
    for(const [a,b,r,c] of [[.76,1.01,.195,iron],[1.01,1.54,.128,green],[1.54,1.63,.144,cream],[1.63,h-.225,.083,green],[h-.225,h,.143,green]])
      rod([x,a,z],[x,b,z],r,c,1,10);
    for(const t of sides){
      beam([x,h-.886,z],[x,h-.042,z+t*.942],.072,.078,green,1);
      beam([x,h-.471,z+t*.43],[x,h-.06,z+t*.43],.04,.04,green,1);
    }
    beam([x,h-.84,z],[x+(x<-5?1:-1),h,z],.086,.075,green,1);
  }
}
box(-3.265,3.743,0,.148,.152,25,green);
// Enamel sign with an empty inset for future lettering.
for(const t of sides){
  box(-5.93,1.942,16+t*1.56,.134,2.36,.134,green);
  ball(-5.93,3.15,16+t*1.56,.105,.13,.105,cream);
}
box(-5.84,2.55,16,.137,.88,3.22,green);
box(-5.84,2.55,16,.168,.734,3.07,cream);
for(const z of [-36,-19,-6.32,6.32,23,37]){
  const x=Math.abs(z)<9?-7.83:-6.54;
  for(let j=0;j<5;j++)box(x+j*.118,1.253,z,.105,.073,2.26,oak);
  for(let j=0;j<3;j++)box(x-.073-j*.026,1.445+j*.138,z,.07,.115,2.26,oak);
  for(const t of sides){
    const a=z+t*.876;
    box(x+.21,1.19,a,.72,.086,.088,green,1);
    for(const d of [-.033,.467])beam([x+d,.76,a],[x+d*.8,1.2,a],.082,.08,green,1);
    beam([x,1.18,a],[x-.176,1.8,a],.079,.087,green,1);
    box(x+.193,1.484,a,.585,.059,.062,green,1);
    box(x+.452,1.366,a,.051,.235,.059,green,1);
  }
}
for(const z of [-52,-39,-26,-14,14,26,39,52]){
  const x=-4.21;
  for(const [a,b,r,t,c,m] of [[.76,.95,.224,.85,iron,1],[.95,1.58,.151,.65,green,1],[1.58,4.09,.092,.62,green,1],[4.09,4.235,.085,2.52,iron,1],[4.235,4.796,.188,1.41,0xffe4a3,4],[4.796,5.02,.344,.15,green,1]])
    rod([x,a,z],[x,b,z],r,c,m,8,t);
  for(const s of sides)for(const t of sides)beam([x+s*.135,4.222,z+t*.135],[x+s*.19,4.8,z+t*.19],.033,.032,iron,1);
  ball(x,5.055,z,.066,.1,.066,0xbe9951,3);
}
for(const s of sides){
  for(const [a,b] of [[9.24,54.46],[57.54,59.9]]){
    for(const y of [1.014,1.512])box(-8.812,y,s*(a+b)/2,.088,.099,b-a,0xcdbf9f);
    for(let z=a+.1;z<b;z+=.225)
      prism([[.76,s*z-.068],[.76,s*z+.068],[1.704,s*z+.068],[1.822,s*z],[1.704,s*z-.068]],-8.79,-8.72,cream,0,'x');
    for(let z=a;z<=b;z+=2.25)box(-8.81,1.311,s*z,.164,1.101,.164,stone);
  }
}
await save('stop-country-station','Country station',
 'small country station: one platform 120 m long on the right, brick station building with pitched slate roof and a canopy over the platform, a few benches and lamp posts, a name board left blank, picket fence behind the platform',
 {type:'station',serves:['passenger'],lengthM:120,platformSide:'right'});
