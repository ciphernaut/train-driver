import {beam,box,prism,rod,sides} from './pack.mjs';
import {iron,rust,plate,brick,ochre,black,hall} from './plant-parts.mjs';
import {yard,rail,ladder,lamp,heap,gallery,office,wheel,pillar,finish} from './works-stop-parts.mjs';

yard(1.94,29.5,88,0x534c46);
const coal=[0x292829,0x211f20,black,0x393639];
// A side tippler. The clamp beams reach over the wagon from the works
// side. The two quadrants roll towards the receiving hopper on the left.
for(const z of [-17,-5]){
  pillar(2.83,z,-.35,8.61,.71);
  box(.49,7.745,z,5.41,.586,.716,ochre,1);
  for(const x of [-1.57,1.58]){
    box(x,7.046,z,.415,1.414,.614,iron,1);
    box(x,6.379,z,.816,.242,.791,plate,1);
  }
  beam([2.81,9.689,z],[-2.04,7.817,z],.217,.289,rust,1);
  const p=(r,i)=>[2.83+r*Math.sin(i*Math.PI/24),5.6+r*Math.cos(i*Math.PI/24)];
  for(let i=0;i<22;i++){
    prism([p(4,i),p(4.48,i),p(4.48,i+1),p(4,i+1)],z-.254,z+.254,ochre,1);
    if(i%3===0)beam([2.83,5.6,z],[...p(4.22,i),z],.231,.294,iron,1);
    box(...p(4.313,i+.5),z,.242,.242,.581,rust,1);
  }
  rod([2.83,5.6,z-.592],[2.83,5.6,z+.592],.528,plate,1,16);
  beam([2.87,.12,z],[5.89,2.349,z],.473,.492,iron,1);
  rod([5.71,1.514,z-.436],[5.71,1.514,z+.436],.52,iron,1,12);
  box(5.71,.64,z,1.563,1.953,.834,rust,1);
}
for(const [x,h] of [[2.52,1.05],[2.52,4.527],[2.52,7.65],[7.057,5.53]])
  box(x,h,-11,.425,.35,12.53,iron,1);
for(const d of [-15,-11,-7])beam([2.52,1.04,d-1.948],[2.52,4.53,d+1.948],.205,.172,plate,1);
prism([[3.13,1.43],[9.31,1.43],[7.81,.04],[4.36,.04]],-16.49,-5.51,plate,1);
heap(6.13,-11,3.1,5.63,1.425,1.107,coal,139);
// A high coaling stage, with a row of hinged delivery spouts.
for(const z of [5,12,19,26]){
  for(const x of [4.64,12.16])pillar(x,z,-.35,10,.573);
  box(8.4,6.87,z,8.6,.58,.473,iron,1);
}
for(const z of [8.5,15.5,22.5]){
  prism([[4,7.3],[12.85,7.3],[10.4,4.25],[6.2,4.25]],z-3.32,z+3.32,rust,1);
  box(8.413,8.38,z,8.89,2.46,6.71,brick);
  heap(8.34,z,4.158,3.39,9.6,1.947,coal,z*4);
  beam([7.19,4.476,z],[2.44,3.37,z],.751,1.751,iron,1);
  for(const s of sides)rod([4.4,6.81,z+s*.862],[2.52,3.55,z+s*.83],.057,black,1,6);
  wheel(3.683,5.83,z,.612,.138,ochre,12);
  rod([3.5,5.83,z],[5.37,5.83,z],.114,iron);
}
box(8.4,9.681,15.5,9.33,.196,21.86,iron,1);
rail(3.91,9.79,15.5,21.69,10);
ladder(3.816,25.59,-.31,10.83);
hall(18,-9,9,18,11,4);
box(18,-.12,-9,9.96,.42,19,iron);
gallery(8.24,16,2.41,8.4,-11);
beam([15,9,-2],[11.19,10.6,10],2.574,2.491,plate,1);
office(20,26,8,12,-.27,4.53,4);
heap(18,-32,10,9,-.27,4.496,coal,267);
for(const z of [-38,34])lamp(3.76,z);
await finish('stop-power-stage','Power station coal stage','Side tippler with twin rolling quadrants and clamps, receiving hopper, coal conveyors, coaling stage and delivery spouts on the left.',['coal'],88,[-2.3,30],{adjacent:-4.59});
