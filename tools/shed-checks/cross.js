// A train with wagons takes the road on shed with the table at rest: over it and out on the south line.
const h = await import('/tools/shed-checks/helper.mjs'), t = h.game.train;
h.stand(t, 40);
const rest = h.atRest();
h.set('branch');
const crossed = h.run(400, () => h.away(t), t, 4);
return { ok: rest && crossed && h.clean(), rest, crossed, lengthM: t.length, heldAfter: h.yard.held?.name || null, status: t.status, shortM: h.short(t), ...h.facts() };
