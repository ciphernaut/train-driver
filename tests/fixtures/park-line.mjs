// A loop worked clockwise with a station, and outside it a short siding to buffers where an
// engine waits to be taken out (`waits` on its train; the stop that serves its service is home).
const s = n => `S16*${n}`, corner = 'R144R*8';
export const PARK_LINE = {
  runs: [
    { pieces: ['S16:start', s(20), 'SW144L:parkIn', s(36), 'S16:station', s(39), corner, s(40), corner, s(100), corner, s(40), corner].join(' ') },
    { from: 'parkIn.branch', pieces: 'S16*7 TT96:park S16*2 BUF' },        // it waits on a turntable the player works
  ],
  stops: [
    { name: 'Station', type: 'station', serves: ['passenger'], at: 'station' },
    { name: 'The park', type: 'park', serves: ['park'], at: 'park', offsetM: 13.8, lengthM: 30 },
  ],
  trains: [
    { name: 'Passenger', service: 'passenger', locos: ['train-loco-pacific'], rake: ['train-coach-teak'], at: 'start', alongM: 900 },
    { name: 'Waiting', service: 'park', locos: ['train-loco-steampunk'], rake: [], at: 'park', waits: true },
  ],
};
