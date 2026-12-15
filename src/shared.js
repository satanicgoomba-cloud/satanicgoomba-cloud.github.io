// Constants shared by the game and its play styles.
export const COLORS = { L: 0xff2d6f, R: 0x00e5ff };
export const SPAWN_DIST = 16;       // notes appear this far down the track

// Energy (the fail bar): starts half full; hits fill it, mistakes drain it, empty = song failed.
// Hits give back more while the bar is low (see Game.energy): up to 4× the listed gain near empty.
export const ENERGY = {
  saber: { start: 0.5, hit: 0.01, miss: -0.14, bad: -0.1, wrongWay: -0.04, mine: -0.15, wall: -0.12, wallPerSec: -0.5 },
  ride: { start: 0.5, hit: 0.012, miss: -0.12, bad: -0.08, rail: 0.04, railMiss: -0.12, wall: -0.12, wallPerSec: -0.5 },
  shoot: { start: 1, hit: 0.03, whip: 0.25, bullet: -0.4, wall: -0.15, wallPerSec: -0.5, miss: 0 },
};
ENERGY.still = ENERGY.shoot;
ENERGY.viz = { start: 1, hit: 0, miss: 0, wall: 0, wallPerSec: 0 };
ENERGY.drums = { start: 0.6, hit: 0.015, miss: -0.045, wall: 0, wallPerSec: 0 };
ENERGY.tap = { start: 1, hit: 0.03, tick: 0.008, miss: -0.1, drain: -0.012, wall: 0, wallPerSec: 0 };

/** Taps a player's output for SPECTRUM: `an` hears the middle of the stereo mix (where the singer usually is),
 *  `anS` hears only what differs between left and right (guitars and effects panned to the sides). */
export function listenTap(ctx, node) {
  const mk = () => { const a = ctx.createAnalyser(); a.fftSize = 1024; a.smoothingTimeConstant = 0.4; a.minDecibels = -90; a.maxDecibels = -10; return a; };
  const an = mk(), anS = mk(), split = ctx.createChannelSplitter(2), l = ctx.createGain(), r = ctx.createGain();
  const st = ctx.createGain(); st.channelCount = 2; st.channelCountMode = 'explicit'; st.channelInterpretation = 'speakers'; // mono songs: the same in both ears, so nothing to the sides
  node.connect(an); node.connect(st).connect(split); l.gain.value = 0.5; r.gain.value = -0.5;
  split.connect(l, 0); split.connect(r, 1); l.connect(anS); r.connect(anS);
  const anL = mk(), anR = mk(); split.connect(anL, 0); split.connect(anR, 1); // each ear on its own, for L-R Stereo
  return { an, anS, anL, anR };
}
