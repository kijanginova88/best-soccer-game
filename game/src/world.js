// Golden Hour Derby — world: players, ball, physics, goals and the clock.
// One World owns the whole match; the AI and the renderer read it, never copy it.
import { PITCH, MATCH_SECONDS, TUNING, FORMATIONS, TEAMS } from './config.js';

let nextId = 1;

export function makePlayer(team, spot, index) {
  const skin = TEAMS[team].skin[index % TEAMS[team].skin.length];
  return {
    id: nextId++,
    team,
    role: spot.role,
    home: { x: spot.x * PITCH.W, y: spot.y * PITCH.H },
    x: spot.x * PITCH.W,
    y: spot.y * PITCH.H,
    vx: 0,
    vy: 0,
    r: TUNING.playerRadius,
    stamina: TUNING.staminaMax,
    tackleAt: -999,
    kickAt: -999,
    facing: team === 'home' ? 0 : Math.PI,
    sprinting: false,
    number: index + 1,
    skin,
  };
}

export class World {
  constructor(sounds) {
    this.sounds = sounds;
    this.frame = 0;
    this.state = 'title'; // title | play | goal | fulltime
    this.paused = false;
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.lastScorer = null;
    this.goalTimer = 0;
    this.message = '';
    this.messageTimer = 0;
    this.possession = 'home';
    this.players = [];
    this.ball = this.freshBall();
    this.particles = [];
    this.crowdExcite = 0;
    this.controlledId = null;
    this.shotFlash = 0;
    this.resetPositions('home');
  }

  freshBall() {
    return { x: PITCH.W / 2, y: PITCH.H / 2, vx: 0, vy: 0, z: 0, vz: 0, r: TUNING.ballRadius, lastTouch: null };
  }

  resetPositions(kickoffTeam) {
    this.players = [];
    FORMATIONS.home.forEach((spot, i) => this.players.push(makePlayer('home', spot, i)));
    FORMATIONS.away.forEach((spot, i) => this.players.push(makePlayer('away', spot, i)));
    this.ball = this.freshBall();
    // Kickoff team lines up around the centre spot; the other side holds shape.
    const takers = this.players.filter((p) => p.team === kickoffTeam && p.role !== 'GK');
    const fw = takers.find((p) => p.role === 'FW') ?? takers[0];
    if (fw) { fw.x = PITCH.W / 2 - (kickoffTeam === 'home' ? 22 : -22); fw.y = PITCH.H / 2; }
    const mf = takers.find((p) => p.role === 'MF');
    if (mf) { mf.x = PITCH.W / 2 - (kickoffTeam === 'home' ? 46 : -46); mf.y = PITCH.H / 2 + 26; }
    this.ball.lastTouch = fw ? fw.id : null;
    this.controlledId = this.players.find((p) => p.team === 'home' && p.role === 'FW')?.id ?? null;
    this.possession = kickoffTeam;
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.frame = 0;
    this.state = 'play';
    this.resetPositions('home');
    this.say('KICK OFF!', 90);
    this.sounds.ensure();
    this.sounds.whistle();
  }

  say(text, frames = 90) {
    this.message = text;
    this.messageTimer = frames;
  }

  controlled() {
    return this.players.find((p) => p.id === this.controlledId) ?? null;
  }

  homeGoal() { return { x: 0, y: PITCH.H / 2 }; }
  awayGoal() { return { x: PITCH.W, y: PITCH.H / 2 }; }

  goalFor(team) {
    // The goal the team attacks.
    return team === 'home' ? this.awayGoal() : this.homeGoal();
  }

  nearestToBall(team, excludeGk = true) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== team) continue;
      if (excludeGk && p.role === 'GK') continue;
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  burst(x, y, n, color, speed = 3) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1,
        life: 30 + Math.random() * 30, max: 60, color, size: 2 + Math.random() * 3,
      });
    }
  }

  confetti() {
    const colors = ['#ffcf3f', '#e5484d', '#ffffff', '#1d4ed8', '#34d399'];
    for (let i = 0; i < 90; i++) {
      this.particles.push({
        x: PITCH.W / 2 + (Math.random() - 0.5) * 500,
        y: -10 - Math.random() * 60,
        vx: (Math.random() - 0.5) * 1.2,
        vy: 1 + Math.random() * 2.2,
        life: 90 + Math.random() * 60, max: 150,
        color: colors[i % colors.length], size: 3 + Math.random() * 3,
      });
    }
  }

  scoreGoal(team) {
    this.score[team]++;
    this.state = 'goal';
    this.goalTimer = TUNING.goalPauseFrames;
    this.lastScorer = team;
    this.crowdExcite = 1;
    this.confetti();
    this.burst(this.ball.x, this.ball.y, 40, '#ffffff', 4);
    this.sounds.cheer();
    this.say(team === 'home' ? 'GOAL! EMBER FC!' : 'GOAL! CINDER ROVERS!', TUNING.goalPauseFrames);
  }

  endMatch() {
    this.state = 'fulltime';
    this.sounds.whistle(true);
    const { home, away } = this.score;
    this.say(
      home > away ? 'FULL TIME — EMBER FC WIN!' : away > home ? 'FULL TIME — CINDER WIN!' : 'FULL TIME — A DRAW!',
      Infinity,
    );
  }

  // ---- physics, one fixed step ----
  step() {
    this.frame++;
    if (this.messageTimer > 0 && this.messageTimer !== Infinity) this.messageTimer--;
    if (this.crowdExcite > 0) this.crowdExcite = Math.max(0, this.crowdExcite - 0.004);
    if (this.shotFlash > 0) this.shotFlash--;
    this.updateParticles();

    if (this.state === 'goal') {
      this.goalTimer--;
      this.updateBallOnly();
      if (this.goalTimer <= 0) {
        this.state = 'play';
        this.resetPositions(this.lastScorer === 'home' ? 'away' : 'home');
        this.say('KICK OFF!', 70);
        this.sounds.whistle();
      }
      return;
    }
    if (this.state !== 'play' || this.paused) return;

    // Clock: one second per 60 frames.
    if (this.frame % 60 === 0) {
      this.clock = Math.max(0, this.clock - 1);
      if (this.clock === 30) this.say('30 SECONDS LEFT!', 120);
      if (this.clock === 0) { this.endMatch(); return; }
    }

    this.updateBallOnly();
    this.checkGoal();
  }

  updateParticles() {
    for (const pt of this.particles) {
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.06;
      pt.life--;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0 && pt.y < PITCH.H + 40);
  }

  updateBallOnly() {
    const b = this.ball;
    b.x += b.vx;
    b.y += b.vy;
    b.vx *= TUNING.ballFriction;
    b.vy *= TUNING.ballFriction;
    if (Math.abs(b.vx) < 0.05) b.vx = 0;
    if (Math.abs(b.vy) < 0.05) b.vy = 0;
    // Fake height: a shot rises, then gravity brings it back down.
    if (b.z > 0 || b.vz !== 0) {
      b.z += b.vz;
      b.vz -= 0.35;
      if (b.z <= 0) { b.z = 0; b.vz = 0; this.sounds.bounce(); }
    }
    // Touchlines: bounce, except through a goal mouth.
    const inMouth = Math.abs(b.y - PITCH.H / 2) < PITCH.GOAL_HALF;
    if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy) * TUNING.ballBounce; }
    if (b.y + b.r > PITCH.H) { b.y = PITCH.H - b.r; b.vy = -Math.abs(b.vy) * TUNING.ballBounce; }
    if (b.x - b.r < 0) {
      if (inMouth && b.x < -PITCH.GOAL_DEPTH) return; // inside the net
      b.x = b.r; b.vx = Math.abs(b.vx) * TUNING.ballBounce;
    }
    if (b.x + b.r > PITCH.W) {
      if (inMouth && b.x > PITCH.W + PITCH.GOAL_DEPTH) return;
      b.x = PITCH.W - b.r; b.vx = -Math.abs(b.vx) * TUNING.ballBounce;
    }
  }

  checkGoal() {
    const b = this.ball;
    const inMouth = Math.abs(b.y - PITCH.H / 2) < PITCH.GOAL_HALF - 4;
    if (inMouth && b.x - b.r <= -2) this.scoreGoal('away');
    else if (inMouth && b.x + b.r >= PITCH.W + 2) this.scoreGoal('home');
  }

  movePlayer(p, mx, my, sprint) {
    const wantSprint = sprint && p.stamina > 5 && (mx !== 0 || my !== 0);
    const speed = wantSprint ? TUNING.sprintSpeed : TUNING.baseSpeed;
    p.sprinting = wantSprint;
    if (wantSprint) p.stamina = Math.max(0, p.stamina - TUNING.staminaDrain);
    else p.stamina = Math.min(TUNING.staminaMax, p.stamina + TUNING.staminaRegen);
    p.vx += mx * TUNING.accel;
    p.vy += my * TUNING.accel;
    const sp = Math.hypot(p.vx, p.vy);
    const cap = speed;
    if (sp > cap) { p.vx = (p.vx / sp) * cap; p.vy = (p.vy / sp) * cap; }
    p.vx *= 0.9;
    p.vy *= 0.9;
    p.x += p.vx;
    p.y += p.vy;
    if (mx !== 0 || my !== 0) p.facing = Math.atan2(my, mx);
    // Keep players on the pitch (goalkeepers may step into the mouth).
    p.x = Math.max(p.r, Math.min(PITCH.W - p.r, p.x));
    p.y = Math.max(p.r, Math.min(PITCH.H - p.r, p.y));
    // Sprinting kicks up grass.
    if (wantSprint && this.frame % 4 === 0) {
      this.particles.push({
        x: p.x - p.vx * 3, y: p.y + p.r * 0.6, vx: (Math.random() - 0.5), vy: -0.5 - Math.random(),
        life: 14, max: 14, color: '#7ec850', size: 2,
      });
    }
  }

  // Dribble: a player touching a grounded ball carries it; a shot or pass
  // launches it. Returns true when this player currently owns the ball.
  touchBall(p) {
    const b = this.ball;
    if (b.z > 14) return false; // a high ball sails over everyone
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    return d < p.r + b.r + 2;
  }

  dribble(p) {
    const b = this.ball;
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d > p.r + b.r + 4) return;
    // Nudge the ball along with the carrier, slightly ahead of their run.
    const tx = p.x + Math.cos(p.facing) * (p.r + b.r - 2);
    const ty = p.y + Math.sin(p.facing) * (p.r + b.r - 2);
    b.x += (tx - b.x) * TUNING.dribblePush;
    b.y += (ty - b.y) * TUNING.dribblePush;
    b.vx = p.vx * 0.7;
    b.vy = p.vy * 0.7;
    b.lastTouch = p.id;
    this.possession = p.team;
  }

  shoot(p, power = TUNING.shootPower, lift = 5) {
    if (this.frame - p.kickAt < 18) return false;
    p.kickAt = this.frame;
    const goal = this.goalFor(p.team);
    const spread = (Math.random() - 0.5) * 46;
    const aimY = goal.y + spread;
    const a = Math.atan2(aimY - this.ball.y, goal.x - this.ball.x);
    const b = this.ball;
    b.vx = Math.cos(a) * power;
    b.vy = Math.sin(a) * power;
    b.vz = lift + Math.random() * 2;
    b.lastTouch = p.id;
    this.possession = p.team;
    this.shotFlash = 6;
    this.sounds.kick(1);
    this.burst(b.x, b.y, 8, '#ffffff', 2);
    return true;
  }

  pass(p, tx, ty) {
    if (this.frame - p.kickAt < 18) return false;
    p.kickAt = this.frame;
    const b = this.ball;
    const d = Math.hypot(tx - b.x, ty - b.y);
    const a = Math.atan2(ty - b.y, tx - b.x);
    const power = Math.min(TUNING.passPower, 5 + d * 0.02);
    b.vx = Math.cos(a) * power;
    b.vy = Math.sin(a) * power;
    b.vz = 1.5;
    b.lastTouch = p.id;
    this.sounds.pass();
    return true;
  }

  // A defender close to the ball carrier can win it, on a cooldown so a
  // steal is a moment, not a magnet.
  tryTackle(defender) {
    if (this.frame - defender.tackleAt < TUNING.tackleCooldown) return false;
    const b = this.ball;
    const carrier = this.players.find((p) => p.id === b.lastTouch);
    if (!carrier || carrier.team === defender.team) return false;
    const d = Math.hypot(defender.x - carrier.x, defender.y - carrier.y);
    if (d > defender.r + carrier.r + 10) return false;
    defender.tackleAt = this.frame;
    if (Math.random() < 0.55) {
      // Poke the ball loose in front of the tackler.
      const a = Math.atan2(b.y - defender.y, b.x - defender.x) + (Math.random() - 0.5);
      b.vx = Math.cos(a) * 6;
      b.vy = Math.sin(a) * 6;
      b.lastTouch = defender.id;
      this.possession = defender.team;
      this.sounds.kick(0.5);
      return true;
    }
    return false;
  }
}
