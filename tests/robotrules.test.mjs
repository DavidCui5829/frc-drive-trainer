// The game's size rules for an imported robot (RobotCAD.ruleCheck in src/robot_cad.js; 2026 game manual R102-R107): a legal
// robot passes every rule, and each rule fails on its own when its limit is passed, with what was found.
//   node tests/robotrules.test.mjs
import assert from 'node:assert/strict';
import '../src/robot_cad.js';
const { ruleCheck, RULE } = globalThis.RobotCAD, IN = 0.0254;
assert.ok(Math.abs(RULE.perimeter - 2.794) < 1e-9 && Math.abs(RULE.height - 0.762) < 1e-9 && Math.abs(RULE.reach - 0.3048) < 1e-9);
const box = (x0, x1, y1, z0, z1) => ({ x0, x1, y1, z0, z1 });
const rule = (r, id, what) => r.rows.find(x => x.rule === id && (!what || x.what === what));
const failed = r => r.rows.filter(x => !x.ok).map(x => x.rule + (x.what ? ' ' + x.what : '')).join('; ');
// A 27 x 27 in frame (108 in around), 22 in tall as it starts. A slapdown intake reaches 10 in out the front within the
// frame's width (measured at three points of its swing), and the hood tilts up to 24 in.
const frame = { hx: 13.5 * IN, hy: 13.5 * IN }, out = 10 * IN;
const intake = (reach = out, z = 0.3, rest = 0.33) => ({ name: 'Slapdown intake', poses: [{ u: 0, box: box(0.1, rest, 0.4, -z, z) },
  { u: 0.5, box: box(0.1, 0.3429 + reach / 2, 0.35, -z, z) }, { u: 1, box: box(0.1, 0.3429 + reach, 0.2, -z, z) }] });
const hood = (top = 24 * IN) => ({ name: 'Hood', poses: [{ u: 0, box: box(-0.2, 0, 0.55, -0.1, 0.1) }, { u: 1, box: box(-0.2, 0, top, -0.1, 0.1) }] });

const legal = ruleCheck(frame, 22 * IN, [intake(), hood()]);
assert.ok(legal.ok, failed(legal));
assert.ok(Math.abs(legal.perimeter - 108 * IN) < 1e-9);
assert.ok(Math.abs(legal.top - 24 * IN) < 1e-9);assert.equal(legal.topBy, 'Hood');
assert.equal(legal.sides.join(), 'front');assert.equal(legal.by.front, 'Slapdown intake');
assert.ok(Math.abs(legal.reach.front - (0.3429 + out - 13.5 * IN)) < 1e-9);
assert.equal(rule(legal, 'R105').side, 'front');

// R104: a frame 30 x 29 in is 118 in around; a robot 31 in tall as it starts
const wide = ruleCheck({ hx: 15 * IN, hy: 14.5 * IN }, 22 * IN, [hood()]);
assert.equal(failed(wide), 'R104 frame perimeter');assert.ok(Math.abs(wide.perimeter - 118 * IN) < 1e-9);
const tall = ruleCheck(frame, 31 * IN, [hood()]);
assert.equal(failed(tall), 'R104 height as it starts; R107 highest at any time');

// R107: the hood tilts up to 31 in during play (the robot starts within 30 in)
const hoodHigh = ruleCheck(frame, 22 * IN, [hood(31 * IN)]);
assert.equal(failed(hoodHigh), 'R107 highest at any time');assert.equal(rule(hoodHigh, 'R107').by, 'Hood');

// R105: the intake reaches 13 in beyond the frame
const far = ruleCheck(frame, 22 * IN, [intake(13 * IN)]);
assert.equal(failed(far), 'R105 farthest beyond the frame');assert.equal(rule(far, 'R105').by, 'Slapdown intake');

// R106: an intake out the front and a hopper out the back (the sim slides a hopper out with the intake); an intake wider
// than the frame while it is out the front (it reaches over the sides too)
const hopper = { name: 'Hopper slide', poses: [{ u: 0, box: box(-0.34, 0, 0.5, -0.3, 0.3) }, { u: 1, box: box(-0.34 - 0.2, 0, 0.5, -0.3, 0.3) }] };
const twoWays = ruleCheck(frame, 22 * IN, [intake(), hopper]);
assert.equal(failed(twoWays), 'R106 sides it goes beyond the frame');assert.equal(twoWays.sides.join(), 'front,back');
const widerThanFrame = ruleCheck(frame, 22 * IN, [intake(out, 0.37, 0.33)]);
assert.equal(failed(widerThanFrame), 'R106 sides it goes beyond the frame; R102 inside the frame as it starts');
assert.deepEqual(rule(widerThanFrame, 'R106').twoSides.map(x => x.name + ': ' + x.sides.join()), ['Slapdown intake: front,right,left']);

// R102: stowed, the intake already sticks 2.5 cm out of the frame
const stowedOut = ruleCheck(frame, 22 * IN, [intake(out, 0.3, 13.5 * IN + 0.025)]);
assert.equal(failed(stowedOut), 'R102 inside the frame as it starts');assert.deepEqual(rule(stowedOut, 'R102').out, ['Slapdown intake']);

// within 1.5 cm of the frame counts as inside it (minor protrusions, the measured frame's few mm); a mechanism with no
// parts adds nothing
const flush = ruleCheck(frame, 22 * IN, [intake(out, 13.5 * IN + 0.012, 13.5 * IN + 0.012), { name: 'Empty', poses: [] }]);
assert.ok(flush.ok, failed(flush));
// a frame given side by side (from the bumpers' inner faces): an off-centre frame, 26 + 28 in long and 27 in wide
const offCentre = ruleCheck({ front: 12 * IN, back: 14 * IN, right: 13.5 * IN, left: 13.5 * IN }, 22 * IN, [intake(10 * IN + 0.4 * IN)]);
assert.ok(Math.abs(offCentre.perimeter - 106 * IN) < 1e-9);
assert.ok(Math.abs(offCentre.reach.front - (0.3429 + 10.4 * IN - 12 * IN)) < 1e-9, 'reach measured from that side of the frame');
console.log('PASS game size rules R102-R107: a legal robot passes, and each rule fails alone past its limit');
