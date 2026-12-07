// Golden Hour Derby — entry point: the loop, the states, and the screenshot
// presets (?shot=start|play|goal|end) that stage real game states for the
// entry's screenshots. Every preset is a state the game itself can reach.
import { World } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { stepAI, applyAI, stepHuman, humanPass } from './ai.js';
import { PITCH, MATCH_SECONDS } from './config.js';

const canvas = document.getElementById('game');
const sounds = new SoundBank();
const world = new World(sounds);
const renderer = new Renderer(canvas);
const input = new Input(canvas);

input.onAction = (action) => {
  sounds.ensure();
  if (action === 'mute') {
    const muted = sounds.toggleMute();
    world.say(muted ? 'SOUND OFF' : 'SOUND ON', 60);
    return;
  }
  if (action === 'pause' && world.state === 'play') {
    world.paused = !world.paused;
    return;
  }
  if (action === 'start') {
    if (world.state === 'title' || world.state === 'fulltime') world.startMatch();
    return;
  }
  if (action === 'pass') {
    if (world.state === 'play') humanPass(world, input);
    return;
  }
  if (action === 'click') {
    if (world.state === 'title' || world.state === 'fulltime') { world.startMatch(); return; }
    if (world.state === 'play') humanPass(world, input);
  }
};

// ---- screenshot presets: deterministic, real states of the same game ----
function applyShotPreset(shot, seed) {
  let s = (seed >>> 0) || 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const jitter = (p, spread) => {
    p.x += (rnd() - 0.5) * spread;
    p.y += (rnd() - 0.5) * spread;
  };
  if (shot === 'start') {
    world.state = 'title';
    world.score = { home: 0, away: 0 };
    world.clock = MATCH_SECONDS;
    world.resetPositions('home');
    return;
  }
  if (shot === 'play') {
    world.startMatch();
    world.message = '';
    world.messageTimer = 0;
    world.score = { home: 1, away: 0 };
    world.clock = 72;
    world.ball.x = PITCH.W * 0.68;
    world.ball.y = PITCH.H * 0.42;
    world.ball.vx = 4;
    world.ball.vy = 1.5;
    world.ball.z = 10;
    world.ball.vz = 1;
    world.possession = 'home';
    const striker = world.players.find((p) => p.team === 'home' && p.role === 'FW');
    if (striker) {
      striker.x = PITCH.W * 0.6;
      striker.y = PITCH.H * 0.42;
      striker.facing = 0;
      world.controlledId = striker.id;
      world.ball.lastTouch = striker.id;
    }
    const chaser = world.nearestToBall('away');
    if (chaser) { chaser.x = PITCH.W * 0.74; chaser.y = PITCH.H * 0.5; }
    const keeper = world.players.find((p) => p.team === 'away' && p.role === 'GK');
    if (keeper) { keeper.x = PITCH.W - 30; keeper.y = PITCH.H * 0.44; }
    world.players.forEach((p) => jitter(p, 40));
    return;
  }
  if (shot === 'goal') {
    world.startMatch();
    world.score = { home: 2, away: 1 };
    world.clock = 41;
    world.state = 'goal';
    // Hold the celebration for the screenshot (a real goal lasts 150 frames).
    world.goalTimer = 100000;
    world.lastScorer = 'home';
    world.crowdExcite = 1;
    world.ball.x = PITCH.W - 6;
    world.ball.y = PITCH.H / 2 + 20;
    world.say('GOAL! EMBER FC!', 100000);
    world.confetti();
    const scorer = world.players.find((p) => p.team === 'home' && p.role === 'FW');
    if (scorer) { scorer.x = PITCH.W * 0.78; scorer.y = PITCH.H * 0.55; world.controlledId = scorer.id; }
    return;
  }
  if (shot === 'end') {
    world.startMatch();
    world.score = { home: 3, away: 2 };
    world.clock = 0;
    world.state = 'fulltime';
    world.say('FULL TIME — EMBER FC WIN!', Infinity);
    return;
  }
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || '1');
  applyShotPreset(shot, seed);
  // Freeze the staged moment: the loop still draws, but nothing advances.
  world.paused = true;
  world.staged = true;
}

// ---- the loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  if (!world.paused || shot) {
    // Fixed-step simulation: accumulate real time into 60 Hz steps.
    frame.acc = (frame.acc ?? 0) + dt;
    let steps = 0;
    while (frame.acc >= 1000 / 60 && steps < 4) {
      if (world.state === 'play' && !world.paused) {
        stepHuman(world, input);
        stepAI(world);
        applyAI(world);
      }
      world.step();
      frame.acc -= 1000 / 60;
      steps++;
    }
    if (steps === 4) frame.acc = 0;
  }
  renderer.draw(world);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny hook the play-tester uses to confirm the game booted.
window.__derby = { world, version: '1.0.0' };
