// Play styles and modifiers, shared by the game, the menus and the results screen.

export const STYLES = {
  saber: { label: 'SLICE', desc: 'Sabers: slash cubes the way the arrow points, avoid mines, dodge walls' },
  ride: { label: 'SURF', desc: 'Orbs: touch notes with the matching hand, ride the light rails, dodge walls' },
  shoot: { label: 'SHOOT', desc: 'Pistols: shoot enemies on the beat, dodge their bullets, whip close ones' },
  still: { label: 'STASIS', desc: 'Time moves when you move: grab weapons from your table, throw them when spent, block bullets' },
  drums: { label: 'SNARE', desc: 'Drums: hit the pads and cymbals as notes reach the line, either trigger is the kick, fills and surge' },
  tap: { label: 'SPOT', desc: 'Aim with the right controller, tap circles on the beat with either trigger, follow sliders, spin spinners' },
  viz: { label: 'SPECTRUM', desc: 'Visualizer: no notes, just the song on a retro player screen. Triggers flip through the looks' },
};

// mult: score multiplier while the modifier is on. only: styles it applies to (others ignore it).
// off: modifiers it can't be combined with (turning this on turns those off).
export const MODS = {
  noFail: { label: 'NO FAIL', mult: 1, desc: 'Keep playing at zero energy. Score from then on is halved.', off: ['oneLife'] },
  oneLife: { label: 'ONE LIFE', mult: 1.1, desc: 'Any miss or hit ends the song.', off: ['noFail'] },
  fast: { label: 'FASTER', mult: 1.08, desc: 'Everything comes at you 25% faster.', off: ['slow'] },
  slow: { label: 'SLOWER', mult: 0.8, desc: 'Everything comes at you 25% slower.', off: ['fast'] },
  ghost: { label: 'GHOST NOTES', mult: 1.1, desc: 'Notes fade out before they reach you.', only: ['saber', 'ride', 'tap', 'drums'] },
  noArrows: { label: 'NO ARROWS', mult: 0.7, desc: 'Slice cubes any way you like.', only: ['saber'] },
  strict: { label: 'STRICT', mult: 1.12, desc: 'Tighter angles and aim, and mistakes drain more energy.' },
  noMines: { label: 'NO MINES', mult: 0.95, desc: 'No mines.', only: ['saber'] },
  noWalls: { label: 'NO WALLS', mult: 0.9, desc: 'No walls to dodge.', only: ['saber', 'ride', 'shoot', 'still'] },
  twoHands: { label: 'SWITCH HANDS', mult: 1, desc: 'About every 30 s, a count-in (tap this hand twice, then the other hand twice) passes aiming to your other arm so one can rest.', only: ['tap'], off: ['mouse'] },
  mouse: { label: 'MOUSE', mult: 1, desc: 'Rest the right controller on a table and slide it like a mouse to move the cursor; lift it to reposition. Triggers tap as usual.', only: ['tap'], off: ['twoHands'] },
  noBullets: { label: 'BULLETPROOF', mult: 0.85, desc: 'Enemies never shoot back.', only: ['shoot', 'still'] },
  bigTargets: { label: 'BIG TARGETS', mult: 0.85, desc: 'Bigger notes, wider aim assist (bigger pads in SNARE).', only: ['ride', 'shoot', 'still', 'tap', 'drums'] },
  proDrums: { label: 'PRO CYMBALS', mult: 1.1, desc: 'Round notes need a cymbal, bar notes need a drum (either counts without this).', only: ['drums'] },
};

export const MOD_ORDER = Object.keys(MODS);

/** The modifiers that are on and apply to this style. */
export function activeMods(mods, style) {
  const out = {};
  for (const k of MOD_ORDER) if (mods && mods[k] && (!MODS[k].only || MODS[k].only.includes(style))) out[k] = true;
  return out;
}
export function modMultiplier(mods, style) {
  let m = 1;
  for (const k of Object.keys(activeMods(mods, style))) m *= MODS[k].mult;
  return Math.round(m * 100) / 100;
}
export function modLabels(mods, style) { return Object.keys(activeMods(mods, style)).map((k) => MODS[k].label); }
/** Toggle a modifier, turning off the ones it conflicts with. Returns a new object. */
export function toggleMod(mods, key) {
  const m = { ...(mods || {}) };
  m[key] = !m[key];
  if (m[key]) for (const o of MODS[key].off || []) m[o] = false;
  return m;
}
