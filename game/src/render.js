// Golden Hour Derby — renderer: a dusk-lit street stadium drawn on canvas.
// Pitch, stands and crowd, goals, kits, the ball with its shadow, particles,
// the scoreboard and every screen overlay, all in one place.
import { PITCH, TEAMS } from './config.js';

const VIEW_W = 960;
const VIEW_H = 600;
const HUD_H = 64;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowd = [];
    // A fixed crowd: each fan a seat, a colour and a jump phase.
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < 220; i++) {
        this.crowd.push({
          x: 14 + Math.random() * (VIEW_W - 28),
          y: side === 0 ? 8 + Math.random() * 16 : VIEW_H - 24 + Math.random() * 16,
          c: ['#ffcf3f', '#e5484d', '#f5f5f5', '#34d399', '#60a5fa', '#f472b6'][i % 6],
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  draw(world) {
    const ctx = this.ctx;
    const t = world.frame;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H + HUD_H);
    this.drawSky(ctx, t);
    this.drawCrowd(ctx, world, t);
    this.drawPitch(ctx, t);
    this.drawGoals(ctx);
    this.drawParticles(ctx, world, true);
    for (const p of world.players) this.drawPlayer(ctx, world, p);
    this.drawBall(ctx, world);
    this.drawParticles(ctx, world, false);
    this.drawHUD(ctx, world);
    if (world.state === 'title') this.drawTitle(ctx, world);
    if (world.state === 'fulltime') this.drawFullTime(ctx, world);
    if (world.paused && world.state === 'play' && !world.staged) this.drawPaused(ctx);
    if (world.messageTimer > 0 && world.message && world.state !== 'fulltime') this.drawBanner(ctx, world);
    if (world.shotFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${world.shotFlash * 0.05})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H + HUD_H);
    }
  }

  drawSky(ctx, t) {
    // Dusk gradient: the "golden hour" the game is named for.
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H + HUD_H);
    g.addColorStop(0, '#2b1a4d');
    g.addColorStop(0.45, '#7c3a5c');
    g.addColorStop(0.75, '#e07a4f');
    g.addColorStop(1, '#f7b733');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H + HUD_H);
    // A low sun and a few early stars.
    ctx.fillStyle = 'rgba(255,214,120,0.9)';
    ctx.beginPath();
    ctx.arc(830, 52, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 24; i++) {
      const x = (i * 173) % VIEW_W;
      const y = (i * 47) % 46;
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.01 + i));
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  drawCrowd(ctx, world, t) {
    const jump = world.crowdExcite > 0.25 ? 5 : 1.5;
    for (const fan of this.crowd) {
      const y = fan.y - Math.abs(Math.sin(t * 0.08 + fan.phase)) * jump * world.crowdExcite * 4
        - Math.abs(Math.sin(t * 0.02 + fan.phase)) * 0.8;
      ctx.fillStyle = fan.c;
      ctx.beginPath();
      ctx.arc(fan.x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stand rails.
    ctx.fillStyle = 'rgba(20,16,40,0.55)';
    ctx.fillRect(0, 28, VIEW_W, 3);
    ctx.fillRect(0, VIEW_H - 31, VIEW_W, 3);
  }

  drawPitch(ctx, t) {
    const x0 = 0;
    const y0 = 34;
    const w = VIEW_W;
    const h = VIEW_H - 68;
    // Mowing stripes.
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
      ctx.fillRect(x0 + (i * w) / 10, y0, w / 10 + 1, h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    // Boundary.
    ctx.strokeRect(x0 + 8, y0 + 8, w - 16, h - 16);
    // Halfway line and centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(VIEW_W / 2, y0 + 8);
    ctx.lineTo(VIEW_W / 2, y0 + h - 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, y0 + h / 2, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, y0 + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? 8 : VIEW_W - 8;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 118), y0 + h / 2 - 130, 118, 260);
      ctx.strokeRect(Math.min(gx, gx + dir * 46), y0 + h / 2 - 78, 46, 156);
      ctx.beginPath();
      ctx.arc(gx + dir * 78, y0 + h / 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx + dir * 118, y0 + h / 2, 58, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [[8, y0 + 8, 0], [VIEW_W - 8, y0 + 8, Math.PI / 2], [8, y0 + h - 8, -Math.PI / 2], [VIEW_W - 8, y0 + h - 8, Math.PI]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  drawGoals(ctx) {
    const y0 = 34;
    const cy = y0 + (VIEW_H - 68) / 2;
    for (const side of [0, 1]) {
      const x = side === 0 ? 2 : VIEW_W - 2;
      const dir = side === 0 ? 1 : -1;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(Math.min(x, x + dir * PITCH.GOAL_DEPTH), cy - PITCH.GOAL_HALF, PITCH.GOAL_DEPTH, PITCH.GOAL_HALF * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(Math.min(x, x + dir * PITCH.GOAL_DEPTH) + (i * PITCH.GOAL_DEPTH) / 5, cy - PITCH.GOAL_HALF);
        ctx.lineTo(Math.min(x, x + dir * PITCH.GOAL_DEPTH) + (i * PITCH.GOAL_DEPTH) / 5, cy + PITCH.GOAL_HALF);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, cy - PITCH.GOAL_HALF - 3, 6, 8);
      ctx.fillRect(x - 3, cy + PITCH.GOAL_HALF - 5, 6, 8);
      ctx.fillRect(Math.min(x, x + dir * 4) - 2, cy - PITCH.GOAL_HALF - 3, 4, PITCH.GOAL_HALF * 2 + 6);
    }
  }

  drawPlayer(ctx, world, p) {
    const team = TEAMS[p.team];
    const isControlled = p.id === world.controlledId && world.state === 'play';
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + p.r * 0.85, p.r * 0.95, p.r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Control ring.
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 5 + Math.sin(world.frame * 0.15) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.r - 14);
      ctx.lineTo(p.x - 6, p.y - p.r - 24);
      ctx.lineTo(p.x + 6, p.y - p.r - 24);
      ctx.closePath();
      ctx.fill();
    }
    // Legs (two little strides that swing with movement).
    const speed = Math.hypot(p.vx, p.vy);
    const swing = Math.sin(world.frame * 0.45 + p.id * 2) * Math.min(5, speed * 1.6);
    const px = Math.cos(p.facing);
    const py = Math.sin(p.facing);
    ctx.strokeStyle = '#20202a';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - py * 4, p.y + px * 4);
    ctx.lineTo(p.x - py * 4 + px * swing, p.y + px * 4 + py * swing);
    ctx.moveTo(p.x + py * 4, p.y - px * 4);
    ctx.lineTo(p.x + py * 4 - px * swing, p.y - px * 4 - py * swing);
    ctx.stroke();
    // Body: kit with trim, head, hair.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.kitTrim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 3, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#26262b';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 5, 6.5, Math.PI, Math.PI * 2);
    ctx.fill();
    // Shirt number.
    ctx.fillStyle = team.kitTrim === '#f5f5f5' ? '#26262b' : '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 6);
    // Stamina arc over the controlled player.
    if (isControlled && p.stamina < 99) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 10, -Math.PI / 2, Math.PI * 1.5);
      ctx.stroke();
      ctx.strokeStyle = p.stamina > 30 ? '#34d399' : '#f87171';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 10, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
      ctx.stroke();
    }
  }

  drawBall(ctx, world) {
    const b = world.ball;
    const lift = b.z * 0.9;
    // Shadow stays on the ground and shrinks as the ball rises.
    const shScale = Math.max(0.4, 1 - b.z / 90);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + b.r * 0.8, b.r * shScale, b.r * 0.45 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - lift;
    // Classic panelled ball: white with black pentagons (drawn as dots).
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, by, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#26262b';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    const spin = world.frame * 0.06 + b.x * 0.01;
    ctx.fillStyle = '#26262b';
    for (let i = 0; i < 5; i++) {
      const a = spin + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 5, by + Math.sin(a) * 5, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(b.x, by, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  drawParticles(ctx, world, behind) {
    for (const pt of world.particles) {
      if (behind && pt.vy < 1.5) continue;
      if (!behind && pt.vy >= 1.5) continue;
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  drawHUD(ctx, world) {
    const y = VIEW_H + 8;
    ctx.fillStyle = 'rgba(12,10,28,0.88)';
    roundRect(ctx, 8, y, VIEW_W - 16, HUD_H - 16, 10);
    ctx.fill();
    ctx.textBaseline = 'middle';
    // Home side.
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAMS.home.kit;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('EMBER FC', 28, y + 24);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(String(world.score.home), 150, y + 24);
    // Clock in the middle.
    ctx.textAlign = 'center';
    ctx.fillStyle = world.clock <= 30 && world.state === 'play' ? '#f87171' : '#fff';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText(fmtClock(world.clock), VIEW_W / 2, y + 24);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(world.state === 'fulltime' ? 'FULL TIME' : world.state === 'goal' ? 'GOAL' : 'UNDER THE LIGHTS', VIEW_W / 2, y + 44);
    // Away side.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(String(world.score.away), VIEW_W - 185, y + 24);
    ctx.fillStyle = TEAMS.away.kit;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('CINDER ROVERS', VIEW_W - 28, y + 24);
  }

  drawBanner(ctx, world) {
    const alpha = world.messageTimer === Infinity ? 1 : Math.min(1, world.messageTimer / 30);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(20,10,40,0.85)';
    ctx.strokeText(world.message, VIEW_W / 2, 200);
    ctx.fillStyle = '#ffcf3f';
    ctx.fillText(world.message, VIEW_W / 2, 200);
    ctx.restore();
  }

  drawTitle(ctx, world) {
    ctx.fillStyle = 'rgba(12,8,28,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H + HUD_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('GOLDEN HOUR', VIEW_W / 2, 168);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('DERBY', VIEW_W / 2, 238);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('5-a-side street soccer under the lights  ·  first to the final whistle wins', VIEW_W / 2, 292);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    const blink = Math.sin(world.frame * 0.08) > -0.2;
    if (blink) ctx.fillText('Press ENTER or click to kick off', VIEW_W / 2, 360);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Move  WASD / Arrows      Shoot  Space      Pass  X or click      Sprint  Shift      Mute  M', VIEW_W / 2, 412);
    ctx.fillText('You are Ember FC (amber). Beat Cinder Rovers in 2 minutes.', VIEW_W / 2, 440);
  }

  drawFullTime(ctx, world) {
    ctx.fillStyle = 'rgba(12,8,28,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H + HUD_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const { home, away } = world.score;
    const result = home > away ? 'EMBER FC WIN THE DERBY!' : away > home ? 'CINDER ROVERS TAKE IT' : 'DEAD LEVEL — SHARE OF THE SPOILS';
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText(result, VIEW_W / 2, 200);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText(`${home}  —  ${away}`, VIEW_W / 2, 300);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press ENTER to play again', VIEW_W / 2, 390);
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(12,8,28,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H + HUD_H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED — press P to resume', VIEW_W / 2, 300);
  }
}
