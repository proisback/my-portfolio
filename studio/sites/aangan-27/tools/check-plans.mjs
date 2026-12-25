// Fails (exit 1) if any plan's rooms are more than 1% off the stated carpet area, do not tile the
// outline, leave a room with no way in, put a bath on the kitchen or living room, or route a
// bedroom through another bedroom. Run: node sites/aangan-27/tools/check-plans.mjs
import { planCheck, lightNote } from '../src/draw.js';
let bad = 0;
for (const l of ['A', 'B', 'C', 'D']) {
  const c = planCheck(l, 0.01);
  console.log(`${l}: rooms ${c.total} sq ft, outline ${c.outline}, stated ${c.carpet} (${(c.off * 100).toFixed(2)}%)${c.problems.length ? ' FAIL: ' + c.problems.join('; ') : ' ok'}`);
  console.log(`   ${lightNote(l)}`);
  bad += c.problems.length;
}
process.exit(bad ? 1 : 0);
