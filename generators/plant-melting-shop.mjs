import {box,prism,rod} from './pack.mjs';
import {brick,iron,plate,hall,chimney,gantry,finish} from './plant-parts.mjs';

box(0,.1,0,79,.2,178,0x554d49);
hall(-19,0,36,168,32,15,true);
// Charging aisle, flue uptakes, and separate mixer bay at the end.
box(5,7,-16,12,14,132,brick);
prism([[-1,14],[12,14],[-1,20]],-82,50,plate,1);
for(let i=0;i<8;i++){
  const z=-74+16*i;
  chimney(7,z,42,2.8);
  rod([7,23,z],[-2,23,z],1.7,iron);
  box(11,7,z,1,14,1,iron,1);
}
hall(8,68,18,32,21,4);
gantry(26,-8,20,138,15);
for(let i=0;i<8;i++) for(let j=0;j<4;j++)
  box(22+2.5*j,1+(i+j)%3/2,-64+i*16,2,2+(i+j)%3,12,0x61463c,1);
await finish('plant-melting-shop','Corvane open hearths','Monitor-roofed melting hall with recessed -X doors, charging aisle, mixer bay and stock crane.',80,180);
