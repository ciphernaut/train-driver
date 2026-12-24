import {box,beam,rod,prism,sides,pi} from './pack.mjs';
import {shaft,finish,dark,iron,edge} from './wagon-parts.mjs';
const black=0x202226,Y=2.49;
const barrel=(a,b,r,c,k=48,f=1)=>rod([0,Y,a],[0,Y,b],r,c,1,k,f);
barrel(-3.84,3.84,1.22,black);
for(const s of sides){
  let last=1.22;
  for(let i=1;i<=6;i++){
    const r=1.22*Math.cos(i*pi/13);
    barrel(s*(3.84+.39*Math.sin((i-1)*pi/13)),s*(3.84+.39*Math.sin(i*pi/13)),last,black,48,r/last);
    last=r;
  }
  for(const z of [1.28,3.81])barrel(s*z-.024,s*z+.024,1.235,0x343436);
  for(const z of [1.84,3.23]){
    barrel(s*z-.063,s*z+.063,1.253,iron);
    for(const t of sides){
      const saddle=[[0,1.28],[.39,1.34],[.78,1.59],[1.18,1.99]];
      for(let i=1;i<saddle.length;i++){
        const [a,h]=saddle[i-1],[b,k]=saddle[i];
        prism([[t*a,1.19],[t*b,1.19],[t*b,k],[t*a,h]],s*z-.155,s*z+.155,0x594539);
      }
      box(t*1.235,1.83,s*z,.043,1.32,.126,iron,1);
      box(t*1.235,1.36,s*z,.14,.09,.21,edge,1);
      rod([t*1.235,1.39,s*z],[t*1.235,1.49,s*z],.048,dark,1,6);
    }
  }
  // Perforated-looking slatted catwalk and curved ladder returns
  for(let i=0;i<5;i++)box(s*(.52+i*.121),3.664,0,.105,.052,3.15,0x62615b,1);
  for(const z of [-1.45,0,1.45]){
    box(s*.704,3.59,z,.85,.105,.08,iron,1);
    beam([s*1.03,3.56,z],[s*.825,3.34,z],.062,.07,iron,1);
  }
  for(const t of sides){
    const z=t*.254;
    for(const [a,b] of [[[1.378,.83],[1.378,3.81]],[[1.378,3.81],[1.245,4.02]],[[1.245,4.02],[1.076,4.02]],[[1.076,4.02],[1.02,3.68]]])
      rod([s*a[0],a[1],z],[s*b[0],b[1],z],.027,edge);
    for(const y of [1.07,2.49])shaft(s*1.28,y,z,.226,.029,iron);
    for(const u of [.41,1.49])rod([s*1.01,3.67,t*u],[s*1.01,4.25,t*u],.021,iron);
    rod([s*1.01,4.25,t*.41],[s*1.01,4.25,t*1.49],.025,edge);
  }
  for(let i=0;i<11;i++)rod([s*1.378,.91+i*.264,-.26],[s*1.378,.91+i*.264,.26],.021,edge);
  for(let j=0;j<24;j++){
    const a=j*pi/12,x=1.19*Math.cos(a),y=Y+1.19*Math.sin(a);
    rod([x,y,s*3.84],[x,y,s*3.948],.021,iron,1,6);
  }
}
for(const [a,b,r,c] of [[3.59,3.76,.473,iron],[3.75,4.07,.405,black],[4.06,4.13,.465,edge],[4.13,4.18,.359,dark]])
  rod([0,a,0],[0,b,0],r,c,1,32);
for(let i=0;i<12;i++){
  const x=.414*Math.cos(i*pi/6),z=.414*Math.sin(i*pi/6);
  rod([x,4.12,z],[x,4.17,z],.029,dark,1,6);
}
await finish('tank','Black tank wagon','tank wagon, about 10 m, two axles, black cylindrical tank with dome, ladder, walkway and strapping, no lettering',10,4.275,2.62);
