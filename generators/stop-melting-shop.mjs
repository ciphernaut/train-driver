import {box,beam,rod,sides} from './pack.mjs';
import {iron,plate,rust,brick,ochre,black,column} from './plant-parts.mjs';
import {yard,bay,ladle,bridge,rail,ladder,wheel,lamp,finish} from './works-stop-parts.mjs';

yard(-10.62,-2,96);
yard(2,12.84,96,0x554946);
bay(-9.19,11.6,0,83,23.49,9);
for(const x of [-8.68,11.09]){
  box(x,15.53,0,.711,.896,82,iron,1);
  box(x,16.04,0,.249,.155,82,plate,1);
  for(let i=0;i<=9;i++)beam([x,15.54,-41.5+i*83/9],[x-Math.sign(x)*.481,13.4,-41.5+i*83/9],.29,.298,iron,1);
}
// The transfer ladle hangs clear of the charging road.
bridge(-8.68,11.09,-13,17.113,4.829,5.383);
ladle(4.829,5.808,-13,1.82,true);

// Horizontal mixer barrel on end trunnions, flared charging mouth,
// bands, bearings, discharge snout and a hand-operated sector drive.
const x=7.594,y=5.857;
rod([x,y,4],[x,y,22],3.266,0x693e30,1,24);
for(const z of [4.32,8.4,12.6,16.8,21.69]){
  rod([x,y,z-.169],[x,y,z+.169],3.382,iron,1,24);
  for(let j=0;j<24;j++){
    const p=r=>[x+r*Math.cos(j*Math.PI/12),y+r*Math.sin(j*Math.PI/12),z];
    rod(p(3.34),p(3.457),.091,rust,1,5);
  }
}
column(x,13,8.48,10.66,1.532,iron,1.419,16);
column(x,13,10.659,10.7,1.88,black,1,16);
for(const z of [2.61,23.39]){
  box(x,.326,z,8.32,1.259,2.236,brick);
  for(const s of sides)beam([x+3.15*s,.869,z],[x+s*.54,y,z],.81,1.286,iron,1);
  rod([x,y,z-1.932],[x,y,z+1.932],.579,plate,1,16);
  box(x,y,z,2.215,1.544,1.561,iron,1);
}
wheel(4.223,4.987,23.4,1.73,.38,ochre,22);
rod([3.83,4.987,23.4],[7.82,4.987,23.4],.23,iron);
beam([5.641,6.6,8.156],[2.294,5.328,8.156],.713,2.343,rust,1);
beam([5.641,6.975,8.156],[2.294,5.707,8.156],.085,1.557,black,1);
// Charging floor and the return ladles.
box(-5.682,1.244,0,6.04,3.037,66,brick);
box(-5.682,2.82,0,6.124,.23,66.234,plate,1);
rail(-8.596,2.943,0,65.76,26);
for(const z of [-26,-9,8,25])ladle(-5.62,2.931,z,1.679);
ladder(-2.482,29,-.27,3.96);
for(const z of [-44,44])lamp(4.231,z);
await finish('stop-melting-shop','Melting shop charging bay','A high charging aisle with an overhead ladle crane, slung transfer ladle, riveted cylindrical mixer and return ladles.',['hot'],96,[-11,13]);
