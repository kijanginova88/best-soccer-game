// Golden Hour Derby — configuration: pitch, teams, timing, tuning.
// All values are the game's own; nothing here is copied from another game.
export const PITCH = {
  W: 960,
  H: 600,
  GOAL_DEPTH: 26,
  GOAL_HALF: 84, // half-height of the goal mouth
  WALL: 14, // touchline margin inside the canvas
};

export const MATCH_SECONDS = 120;

export const TEAMS = {
  home: {
    name: 'Ember FC',
    short: 'EMB',
    kit: '#ffcf3f', // amber shirts
    kitTrim: '#1d4ed8',
    socks: '#1d4ed8',
    skin: ['#f1c27d', '#c68642', '#8d5524', '#ffdbac'],
  },
  away: {
    name: 'Cinder Rovers',
    short: 'CIN',
    kit: '#e5484d', // cinder red shirts
    kitTrim: '#f5f5f5',
    socks: '#26262b',
    skin: ['#f1c27d', '#c68642', '#8d5524', '#ffdbac'],
  },
};

export const TUNING = {
  playerRadius: 13,
  ballRadius: 9,
  baseSpeed: 3.1,
  sprintSpeed: 4.6,
  accel: 0.35,
  friction: 0.82, // player velocity damping per frame when no input
  ballFriction: 0.988,
  ballBounce: 0.62,
  shootPower: 15.5,
  passPower: 9.5,
  dribblePush: 0.55,
  staminaMax: 100,
  staminaDrain: 0.9, // per frame while sprinting
  staminaRegen: 0.45,
  tackleCooldown: 45, // frames between steal attempts
  aiReaction: 6, // frames between AI decisions
  goalPauseFrames: 150, // celebration length
};

export const FORMATIONS = {
  // Home (left) and away (right) base spots, as fractions of pitch size.
  home: [
    { x: 0.06, y: 0.5, role: 'GK' },
    { x: 0.26, y: 0.26, role: 'DF' },
    { x: 0.26, y: 0.74, role: 'DF' },
    { x: 0.46, y: 0.38, role: 'MF' },
    { x: 0.46, y: 0.62, role: 'FW' },
  ],
  away: [
    { x: 0.94, y: 0.5, role: 'GK' },
    { x: 0.74, y: 0.26, role: 'DF' },
    { x: 0.74, y: 0.74, role: 'DF' },
    { x: 0.54, y: 0.38, role: 'MF' },
    { x: 0.54, y: 0.62, role: 'FW' },
  ],
};
