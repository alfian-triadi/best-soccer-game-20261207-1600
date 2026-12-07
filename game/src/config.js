// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
// "Gol Kilat" — a fast 5v5 arcade soccer match: blue (you) attacks right, red attacks left.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The pitch rectangle, inside the stadium stands. */
export const PITCH = { x: 72, y: 108, w: 1136, h: 504 };
export const PITCH_CX = PITCH.x + PITCH.w / 2;
export const PITCH_CY = PITCH.y + PITCH.h / 2;

/** Goal mouth: half-height of the opening, and how deep the net sticks out past the line. */
export const GOAL = { halfHeight: 68, depth: 24, post: 6 };

/** One match lasts two minutes of play. */
export const MATCH_SECONDS = 120;

export const PLAYER = {
  radius: 14,
  speed: 265,
  aiSpeed: 232,
  gkSpeed: 250,
  /** How close the controlled player must be to the ball to shoot. */
  shootRange: 42,
  /** Seconds between two shots from the same player. */
  shootCooldown: 0.45,
};

export const BALL = {
  radius: 9,
  /** Rolling drag, per second (exponential). */
  drag: 0.55,
  /** Bounce kept when the ball hits a wall. */
  wallBounce: 0.62,
  shotSpeed: 830,
  aiShotSpeed: 760,
  maxSpeed: 950,
};

/** Seconds the "GOOOL!" banner stays up, and the kickoff countdown, after a goal. */
export const GOAL_CELEBRATION = 2.6;
export const KICKOFF_COUNTDOWN = 1.4;

/** 5v5. Formation spots are fractions of the pitch, measured from the team's own goal. */
export const FORMATION = [
  { role: 'GK', fx: 0.045, fy: 0.5 },
  { role: 'DF', fx: 0.22, fy: 0.28 },
  { role: 'DF', fx: 0.22, fy: 0.72 },
  { role: 'MF', fx: 0.42, fy: 0.5 },
  { role: 'FW', fx: 0.6, fy: 0.5 },
];

export const TEAMS = {
  blue: { name: 'BIRU FC', short: 'BIRU', color: '#2f6df6', dark: '#1d4ed8', light: '#93c5fd', number: '#ffffff' },
  red: { name: 'MERAH FC', short: 'MERAH', color: '#e11d48', dark: '#9f1239', light: '#fda4af', number: '#ffffff' },
};

export const PALETTE = {
  backdrop: '#0b1020',
  stand: '#141b33',
  standLine: '#1e2a4d',
  board: '#0f2a4a',
  boardText: '#ffd166',
  pitchA: '#2fa055',
  pitchB: '#2a944d',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  net: 'rgba(255,255,255,0.85)',
  post: '#ffffff',
  ball: '#ffffff',
  ballMark: '#1f2937',
  panel: 'rgba(10,16,32,0.92)',
  panelEdge: '#ffd166',
  text: '#f4f6fb',
  muted: '#aab4c8',
  gold: '#ffd166',
  green: '#4ade80',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (most goals by blue in one match) is kept between visits. */
export const BEST_KEY = 'gol-kilat.best';
