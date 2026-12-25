// The consist case of tools/check-alone.sh, run twice through tools/page-eval.sh: once with the
// vehicle that does not couple asked for in ?consist= (so it must be left out and the wagons
// around it kept), and once with it as the engine (so nothing may be put behind it; the wagons
// are left out and its own service stands). Returns what the followed train is made of:
// { vehicles: [pack ids], hasAlone, couples }.
const t = game.train;
return {
  vehicles: t.vehicles.map(v => v.userData.meta?.id),
  hasAlone: t.vehicles.some(v => v.userData.meta?.train?.couples === false),
  couples: t.couples,
};
