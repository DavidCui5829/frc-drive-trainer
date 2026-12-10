// The generic robots pipeline/build_archetypes.mjs makes (robot types from docs/FRC_GAME_HISTORY.md, 2026 REBUILT).
// Model coordinates are the robot editor's: x forward (intake side), y up, z right, metres. Frames are 27 x 27 in
// (0.686 m) unless said; the trench's opening is 22.25 in (0.565 m), so a "short" robot stays under 0.555 m.
const FX = 0.343, IN = 0.0254;
export const ARCHETYPES = [
  { key: 'tall', n: 1, label: 'Tall', name: 'Tall dumper', kind: 'dumper', loc: 'Generic robot · over the bump only',
    tags: ['Generic', 'Dumper', 'Tall', '90 fuel'],
    about: 'A tall, wide dumper: a hopper for about 90 fuel and a four-lane shooter. Too tall for the trench, so it crosses over the bump.',
    model: { frame: [FX, FX], hopper: { x0: -0.20, x1: 0.30, w: FX + 0.012, y0: 0.14, y1: 0.745, walls: 'lr', backFrom: 0.44 },
      backShooter: { x: -0.255, y: 0.26, width: 0.62 }, slap: { width: 0.62, hingeY: 0.30, len: 0.34 } },
    mechs: [{ type: 'hood', pivot: [-0.255, 0.26, 0] }, { type: 'slap', pivot: [FX - 0.02, 0.30, 0], travel: 145 }],
    vals: { cap: 70, fireRate: 34, intakeRate: 45, mass: 61, top: 'net', shotY: 0, shotWidth: 0.62, hopFloor: 0.14, hopTop: 0.74 },
    // cap 70 under the rim, plus about 20 the net holds above it (applyNet): 90. The rollers hand fuel in half way up this tall hopper (at the editor's 0.305 the pile under the top row blocked it half full)
    // and the hopper starts at its back wall, not the frame's back (the spot search put fuel up on the hood behind it)
    patch: P => { P.hop.entry.z = 0.5; P.hop.x0 = -0.20; } },
  { key: 'bigshort', n: 2, label: 'Big', name: 'Short dumper, big hopper', kind: 'dumper', loc: 'Generic robot · fits under the trench',
    tags: ['Generic', 'Dumper', 'Trench', '85 fuel'],
    about: 'A common top design of 2026: low enough for the trench, with a hopper that slides out over the intake to hold about 85 fuel with its net, and a four-lane shooter.',
    model: { frame: [FX, FX], hopper: { x0: -0.21, x1: 0.09, w: FX + 0.012, y0: 0.11, y1: 0.545, walls: 'lr' },
      backShooter: { x: -0.265, y: 0.30, width: 0.62 }, slide: { width: 0.62, y0: 0.03, y1: 0.21 },
      hopperSlide: { x0: 0.09, x1: 0.33, y0: 0.22, y1: 0.545 } },
    mechs: [{ type: 'hood', pivot: [-0.265, 0.30, 0], travel: 32 }, { type: 'slide', travel: 0.28 }, { type: 'hopper', travel: 0.28 }],
    vals: { cap: 75, fireRate: 34, intakeRate: 45, mass: 58, top: 'net', shotY: 0, shotWidth: 0.62, hopFloor: 0.11, hopTop: 0.535 },
    // handed in over the sliding section's floor (0.22 + a fuel's radius): at the editor's 0.27 each fuel was pushed up 3 cm
    patch: P => { P.hop.entry.z = 0.30; } },
  { key: 'twinturret', n: 3, label: '2T', name: 'Double turret', kind: 'turret', loc: 'Generic robot · fits under the trench',
    tags: ['Generic', 'Turret', 'Two turrets', 'Trench'],
    about: 'Two turrets, each with its own hood, so it shoots on the move from either side. Low enough for the trench.',
    model: { frame: [FX, FX], hopper: { x0: -0.33, x1: FX - 0.02, w: 0.32, y0: 0.10, y1: 0.50, walls: 'lr' },
      turrets: [{ x: -0.20, y: 0.215, z: -0.18 }, { x: -0.20, y: 0.215, z: 0.18 }], slide: { width: 0.62, y0: 0.03, y1: 0.37, floor: 0.10, open: true } },
    mechs: [{ type: 'turret' }, { type: 'hood', pivot: [-0.20, 0.345, -0.18] }, { type: 'turret' }, { type: 'hood', pivot: [-0.20, 0.345, 0.18] }, { type: 'slide', travel: 0.28 }],
    vals: { cap: 50, fireRate: 12, intakeRate: 40, mass: 59, top: 'net', hopWidth: 0.58, hopFloor: 0.10, hopTop: 0.50 },
    // handed in low, under the intake's top roller (0.34): at the editor's 0.26 it met the intake's top and was knocked up onto it
    patch: P => { P.hop.entry.z = 0.20; } },
  { key: 'kitbot', n: 4, label: 'Kit', name: 'Kitbot, single lane', kind: 'dumper', loc: 'Generic robot · kit chassis',
    tags: ['Generic', 'Kitbot', 'Tank drive', 'One lane'],
    about: 'The simple robot most teams start from: the kit tank-drive chassis, a small hopper and a one-lane shooter with a fixed hood.',
    model: { frame: [FX, FX], drive: 'tank', hopper: { x0: -0.17, x1: 0.28, w: 0.30, y0: 0.13, y1: 0.52, walls: 'lr', funnel: { lane: 0.09, h: 0.12 } },
      backShooter: { x: -0.24, y: 0.25, width: 0.17 }, slap: { width: 0.50, hingeY: 0.25, len: 0.29 } },   // stowed intake 0.54 m: under the trench with the sim's half-cell margin (0.56 measured 0.57)
    mechs: [{ type: 'hood', pivot: [-0.24, 0.25, 0], travel: 12 }, { type: 'slap', pivot: [FX - 0.02, 0.25, 0], travel: 140 }],
    drive: { type: 'tank', mod: 'kitbot' },
    vals: { cap: 25, fireRate: 6, intakeRate: 25, mass: 50, top: 'open', hopWidth: 0.60, shotY: 0, shotWidth: 0.17, hopFloor: 0.13, hopTop: 0.52, hubMin: 0.3, hubMax: 2.5 } },
  { key: 'blocker', n: 5, label: 'Block', name: 'Blocker', kind: 'dumper', loc: 'Generic robot · raises a wall to block shots',
    tags: ['Generic', 'Dumper', 'Blocker', 'Trench'],
    about: 'A short dumper with a polycarbonate wall on a lift: raise it in front of an opponent to block their shots, as the alliance that won the 2026 Championship did on Einstein.',
    model: { frame: [FX, FX], hopper: { x0: -0.20, x1: 0.22, w: 0.30, y0: 0.12, y1: 0.53, walls: 'lr' },
      backShooter: { x: -0.255, y: 0.23, width: 0.47 }, slap: { width: 0.56, hingeY: 0.22, len: 0.30 },
      blocker: { x: -0.30, w: 0.62, y0: 0.55 } },   // at the back, over the shooter's feed: clear of the intake's hand-off (at the front it held the hopper to 31 of 50)
    mechs: [{ type: 'hood', pivot: [-0.255, 0.23, 0] }, { type: 'slap', pivot: [FX - 0.02, 0.22, 0], travel: 150 }, { type: 'elevator', travel: 0.375, drive: 'block' }, { type: 'elevator', travel: 0.75, drive: 'block' }],
    vals: { cap: 40, fireRate: 25, intakeRate: 40, mass: 60, top: 'net', hopWidth: 0.60, shotY: 0, shotWidth: 0.47, hopFloor: 0.12, hopTop: 0.53 } },
];
