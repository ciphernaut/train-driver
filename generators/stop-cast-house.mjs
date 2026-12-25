import {beam,box,rod,sides} from './pack.mjs';
import {brick,black,iron,rust,plate,column} from './plant-parts.mjs';
import {yard,bay,ladle,office,pillar,ladder,rail,lamp,finish} from './works-stop-parts.mjs';

yard(-10.76,-1.91,88,0x584946);
yard(1.91,19.69,88,0x524844);
bay(-9.41,17.91,0,73,14.8,8);
// Three tapping stations fed from the furnace side. Firebrick lips
// protect a narrow incandescent stream right up to the train envelope.
for(const [j,z] of [-19,0,19].entries()){
  const hot=j!==0;
  for(const x of [-8.24,-5.4,-2.81]){
    const h=4.22-.132*(x+2.81);
    pillar(x,z,-.35,h,.644);
    box(x,h-.18,z,.64,.414,3.09,iron,1);
  }
  beam([-10.61,5.26,z],[-2.07,4.13,z],.51,2.483,brick);
  for(const s of sides){
    beam([-10.61,5.61,z+s*.96],[-2.07,4.48,z+s*.96],.583,.549,0x733e2f);
    beam([-10.61,5.91,z+s*.96],[-2.07,4.78,z+s*.96],.113,.62,black,1);
    for(let i=0;i<4;i++)box(-3.02-i*2.287,4.535+i*.302,z+s*1.256,.186,.977,.137,iron,1);
  }
  beam([-10.59,5.572,z],[-2.078,4.451,z],.169,1.393,hot?0xf48219:black,hot?5:0);
  // Fume hood with a flared skirt and a bent uptake.
  column(-4.911,z,7.444,9.44,2.49,iron,.368,12);
  column(-4.911,z,9.44,11.43,.84,rust);
  rod([-4.91,11.314,z],[-10.827,11.314,z],.811,plate);
  for(const x of [-5.96,-8.62])rod([x,11.314,z],[x-.191,11.314,z],.889,iron);
}
box(5.33,1.109,-4,6.47,2.758,52,brick);
box(5.33,2.549,-4,6.573,.191,52.17,0x735f51);
rail(8.47,2.65,-4,51.84,19);
for(let j=0;j<6;j++){
  const z=-25.52+j*8.47;
  ladle(5.64,2.645,z,1.368,j===3);
  box(2.28,2.871,z,.179,.45,5.961,iron,1);
}
ladder(8.674,19,-.27,3.62);
office(12.86,29,6.85,11,-.27,4.119,4);
for(const z of [-38,38])lamp(3.17,z);
await finish('stop-cast-house','Furnace cast house','An open-sided, ventilated cast house with refractory runners, glowing iron, fume hoods and a line of transfer ladles.',['hot','slag'],88,[-11,20]);
