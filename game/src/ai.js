// Golden Hour Derby — AI: opponents press and shoot, teammates hold shape,
// goalkeepers guard their line. Decisions happen every few frames; movement
// and dribbling run every frame so the play stays smooth.
import { PITCH, TUNING } from './config.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// Where a player should stand when their team does not have the ball:
// their home spot, shifted toward the ball — a simple zonal shape.
function shapeSpot(p, ball) {
  const shift = 0.32;
  const x = p.home.x + (ball.x - PITCH.W / 2) * shift * (p.role === 'GK' ? 0.12 : 1);
  const y = p.home.y + (ball.y - PITCH.H / 2) * 0.45;
  return { x: clamp(x, 20, PITCH.W - 20), y: clamp(y, 20, PITCH.H - 20) };
}

function setTarget(p, tx, ty, sprint = false) {
  p.aiTarget = { x: tx, y: ty, sprint };
}

// Decisions: who chases, who shoots, who passes. Runs every few frames.
export function stepAI(world) {
  const b = world.ball;
  if (world.frame % TUNING.aiReaction !== 0) return;
  for (const p of world.players) {
    if (p.id === world.controlledId) continue;
    const hasBall = world.touchBall(p) && b.lastTouch === p.id;
    const myBall = world.possession === p.team;

    if (p.role === 'GK') { decideKeeper(world, p, b); continue; }

    if (hasBall) {
      decideWithBall(world, p, b);
    } else if (myBall) {
      // Support run: push up-field toward the attack, off the ball.
      const goal = world.goalFor(p.team);
      const tx = p.home.x + (goal.x - PITCH.W / 2) * 0.45;
      const ty = p.home.y + (b.y - PITCH.H / 2) * 0.5;
      setTarget(p, clamp(tx, 30, PITCH.W - 30), clamp(ty, 30, PITCH.H - 30), false);
    } else {
      // Defend: the closest outfield player presses, the rest hold shape.
      const chaser = world.nearestToBall(p.team);
      if (chaser && chaser.id === p.id) {
        setTarget(p, b.x, b.y, true);
        world.tryTackle(p);
      } else {
        const spot = shapeSpot(p, b);
        setTarget(p, spot.x, spot.y, false);
      }
    }
  }
}

function decideKeeper(world, p, b) {
  const goalX = p.team === 'home' ? 18 : PITCH.W - 18;
  const danger = Math.abs(b.x - goalX) < 260 && Math.abs(b.vx) > 2;
  if (danger && world.touchBall(p)) {
    // Smother it: clear up-field.
    const dir = p.team === 'home' ? 1 : -1;
    world.pass(p, p.x + dir * 300, PITCH.H / 2 + (Math.random() - 0.5) * 200);
    return;
  }
  if (danger) { setTarget(p, b.x, b.y, true); return; }
  const tx = goalX + (p.team === 'home' ? 14 : -14);
  const ty = clamp(PITCH.H / 2 + (b.y - PITCH.H / 2) * 0.55, PITCH.H / 2 - 70, PITCH.H / 2 + 70);
  setTarget(p, tx, ty, false);
}

function decideWithBall(world, p, b) {
  const goal = world.goalFor(p.team);
  const distGoal = Math.hypot(goal.x - b.x, goal.y - b.y);
  const nearestFoe = world.players
    .filter((q) => q.team !== p.team)
    .reduce((best, q) => {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      return d < best.d ? { q, d } : best;
    }, { q: null, d: Infinity });

  if (p.team === 'away' && distGoal < 250 && Math.random() < 0.5) {
    world.shoot(p, TUNING.shootPower * (0.9 + Math.random() * 0.25));
    setTarget(p, goal.x, goal.y, false);
    return;
  }
  // Pressed hard: lay it off to a teammate instead of losing it.
  if (nearestFoe.q && nearestFoe.d < 46 && Math.random() < 0.6) {
    const mates = world.players.filter((q) => q.team === p.team && q.id !== p.id && q.role !== 'GK');
    if (mates.length > 0) {
      const mate = mates[Math.floor(Math.random() * mates.length)];
      world.pass(p, mate.x, mate.y);
      setTarget(p, p.x, p.y, false);
      return;
    }
  }
  // Dribble at the goal, steering around the nearest defender.
  let ax = goal.x - p.x;
  let ay = goal.y - p.y;
  if (nearestFoe.q && nearestFoe.d < 70) {
    const away = Math.atan2(p.y - nearestFoe.q.y, p.x - nearestFoe.q.x);
    ax += Math.cos(away) * 90;
    ay += Math.sin(away) * 90;
  }
  const d = Math.hypot(ax, ay) || 1;
  setTarget(p, p.x + (ax / d) * 60, p.y + (ay / d) * 60, distGoal > 320);
}

// Movement + dribbling, every frame, for every player the human is not
// controlling. The ball carrier drags the ball with them.
export function applyAI(world) {
  for (const p of world.players) {
    if (p.id === world.controlledId) continue;
    const t = p.aiTarget;
    if (t) {
      const dx = t.x - p.x;
      const dy = t.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 4) world.movePlayer(p, 0, 0, false);
      else world.movePlayer(p, dx / d, dy / d, t.sprint);
    }
    if (world.ball.lastTouch === p.id) world.dribble(p);
  }
}

// ---- the human side: move the controlled player, shoot, pass, switch ----
export function stepHuman(world, input) {
  const p = world.controlled();
  if (!p) return;
  const mv = input.moveVector();
  world.movePlayer(p, mv.x, mv.y, input.sprint);
  world.dribble(p);

  // Auto-switch control to the blue outfield player nearest the ball when
  // the other side has it and someone else is clearly closer.
  const nearest = world.nearestToBall('home');
  if (nearest && world.possession === 'away' && nearest.id !== p.id) {
    if (Math.hypot(nearest.x - world.ball.x, nearest.y - world.ball.y) <
        Math.hypot(p.x - world.ball.x, p.y - world.ball.y) - 40) {
      world.controlledId = nearest.id;
    }
  }

  if (world.touchBall(p) && world.ball.lastTouch === p.id && input.shoot) {
    const goal = world.goalFor('home');
    const dist = Math.hypot(goal.x - world.ball.x, goal.y - world.ball.y);
    world.shoot(p, TUNING.shootPower * (dist < 200 ? 0.85 : 1.1), 5);
  }
  // Defenders press the carrier when they get close.
  world.tryTackle(p);
}

export function humanPass(world, input) {
  const p = world.controlled();
  if (!p || world.state !== 'play') return;
  if (!world.touchBall(p) || world.ball.lastTouch !== p.id) return;
  // Pass to the teammate best aligned with where the mouse points.
  const mx = input.mouse.x;
  const my = input.mouse.y;
  const mates = world.players.filter((q) => q.team === 'home' && q.id !== p.id);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - p.x;
    const dy = m.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const px = mx - p.x;
    const py = my - p.y;
    const pd = Math.hypot(px, py) || 1;
    const align = (dx / d) * (px / pd) + (dy / d) * (py / pd);
    const score = align * 2 - d / 400;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (best) {
    world.pass(p, best.x + best.vx * 10, best.y + best.vy * 10);
    // Control follows the pass receiver.
    if (best.role !== 'GK') world.controlledId = best.id;
  }
}
