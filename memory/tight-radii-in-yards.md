---
name: tight-radii-in-yards
description: Tight standard L-gauge radii (R104 and below) are fine in low-speed areas such as sheds and yards; wide radii are for the running lines
metadata:
  type: feedback
---

On 2026-12-25, about joining the engine shed's turntable to the running lines, the user said:
"ok to use tighter turn radius as it is low speed area".

**Why:** the wide invented radii (R144 and up, see [[track-is-l-gauge]]) are wanted for realism
where trains run at speed; a shed road or siding is taken at a crawl, and tight curves let a yard
fit beside the line with standard pieces.

**How to apply:** in sheds, yards and sidings use the standard tighter pieces already in
`src/pieces.js` (R104 points and curves, down to R40 if needed) rather than inventing wide ones or
moving the running line. Keep the running lines on the wide radii. (Which radius counts as too
tight for a given engine is an agent's judgement; the user gave no figure.)
