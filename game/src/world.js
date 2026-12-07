// The game's rules and state, with no drawing and no browser in it: two teams of five, the ball,
// goals, the match clock, kickoffs and the full-time whistle. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react (and play sounds) without the
// world knowing about screens. Nothing here allocates after createWorld returns.
import {
  BALL, FIELD, FORMATION, GOAL, GOAL_CELEBRATION, KICKOFF_COUNTDOWN, MATCH_SECONDS,
  PITCH, PITCH_CX, PITCH_CY, PLAYER, STEP,
} from './config.js';

export const EVENT_KICK = 1;
export const EVENT_GOAL = 2;
export const EVENT_OVER = 4;
export const EVENT_WHISTLE = 8;

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_OVER = 'over';

const TEAM_BLUE = 0;
const TEAM_RED = 1;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < FORMATION.length; index += 1) {
      players.push({
        team, index,
        role: FORMATION[index].role,
        number: index + 1,
        x: 0, y: 0, vx: 0, vy: 0,
        homeX: 0, homeY: 0,
        cooldown: 0,
        // How long this player has owned the dribble (used by the AI to decide a shot).
        touch: 0,
        /** The keeper's committed dive target; null when not diving. */
        diveY: null,
      });
    }
  }
  const ball = { x: PITCH_CX, y: PITCH_CY, vx: 0, vy: 0 };
  const state = {
    players, ball,
    scoreBlue: 0, scoreRed: 0,
    clock: MATCH_SECONDS,
    phase: PHASE_KICKOFF,
    phaseTimer: KICKOFF_COUNTDOWN,
    /** Index into players of the blue player you control (auto-switches to nearest the ball). */
    controlled: 4,
    goalTeam: -1,
    goalScorer: '',
    kickoffTeam: TEAM_BLUE,
    elapsed: 0,
    shots: 0,
    goals: 0,
    /** Where the ball was when the stall watch last reset, and how long it has stayed near it. */
    stallX: PITCH_CX,
    stallY: PITCH_CY,
    stallTimer: 0,
  };

  function formationSpot(player) {
    const spot = FORMATION[player.index];
    const x = player.team === TEAM_BLUE
      ? PITCH.x + spot.fx * PITCH.w
      : PITCH.x + PITCH.w - spot.fx * PITCH.w;
    return { x, y: PITCH.y + spot.fy * PITCH.h };
  }

  function placeForKickoff() {
    for (const player of players) {
      const spot = formationSpot(player);
      player.homeX = spot.x;
      player.homeY = spot.y;
      // The kicking-off team's forward stands beside the ball; the other forward waits.
      if (player.role === 'FW' && player.team === state.kickoffTeam) {
        player.x = PITCH_CX - (player.team === TEAM_BLUE ? 26 : -26);
        player.y = PITCH_CY + 14;
      } else {
        player.x = spot.x;
        player.y = spot.y;
      }
      player.vx = 0;
      player.vy = 0;
      player.cooldown = 0;
      player.touch = 0;
      player.diveY = null;
    }
    ball.x = PITCH_CX;
    ball.y = PITCH_CY;
    ball.vx = 0;
    ball.vy = 0;
    state.stallX = PITCH_CX;
    state.stallY = PITCH_CY;
    state.stallTimer = 0;
    state.phase = PHASE_KICKOFF;
    state.phaseTimer = KICKOFF_COUNTDOWN;
  }

  function reset() {
    state.scoreBlue = 0;
    state.scoreRed = 0;
    state.clock = MATCH_SECONDS;
    state.goalTeam = -1;
    state.goalScorer = '';
    state.kickoffTeam = TEAM_BLUE;
    state.elapsed = 0;
    state.shots = 0;
    state.goals = 0;
    state.controlled = 4;
    placeForKickoff();
  }

  /** Goalmouth of the goal `team` defends: { x, y } of its line centre. */
  function defendedGoal(team) {
    return team === TEAM_BLUE
      ? { x: PITCH.x, y: PITCH_CY }
      : { x: PITCH.x + PITCH.w, y: PITCH_CY };
  }

  /** Goalmouth of the goal `team` attacks. */
  function attackedGoal(team) {
    return defendedGoal(team === TEAM_BLUE ? TEAM_RED : TEAM_BLUE);
  }

  function shoot(player, aimX, aimY, speed) {
    if (player.cooldown > 0) return false;
    const d = dist(player.x, player.y, ball.x, ball.y);
    if (d > PLAYER.shootRange) return false;
    // No shot is perfectly placed: a little spread, so some fly wide or off the post.
    const jx = aimX + (random() - 0.5) * 36;
    const jy = aimY + (random() - 0.5) * 36;
    const dx = jx - ball.x;
    const dy = jy - ball.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    player.cooldown = PLAYER.shootCooldown;
    player.touch = 0;
    state.shots += 1;
    return true;
  }

  function nearestBlueToBall() {
    let best = state.controlled;
    let bestD = Infinity;
    for (let index = 0; index < players.length; index += 1) {
      const player = players[index];
      if (player.team !== TEAM_BLUE) continue;
      const d = dist(player.x, player.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = index;
      }
    }
    return best;
  }

  /** Move one player toward (tx, ty) at `speed`, with a little easing. */
  function seek(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 2) {
      player.vx *= 0.8;
      player.vy *= 0.8;
      return;
    }
    const want = Math.min(speed, len * 6);
    player.vx = (dx / len) * want;
    player.vy = (dy / len) * want;
  }

  function aiMove(player, dt) {
    const goal = defendedGoal(player.team);
    const attack = attackedGoal(player.team);
    const ballD = dist(player.x, player.y, ball.x, ball.y);
    const isClosest = nearestToBall(player.team) === player;
    if (player.role === 'GK') {
      // The keeper guards the line and shades toward the ball's height, rushes out only to
      // smother a slow, close ball — and dives across when a fast ball is heading for the goal,
      // cutting off where it will cross the line.
      const ballSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
      const gx = player.team === TEAM_BLUE ? goal.x + 26 : goal.x - 26;
      const towardGoal = player.team === TEAM_BLUE ? ball.vx < -80 : ball.vx > 80;
      const distToLine = Math.abs(ball.x - goal.x);
      if (towardGoal && ballSpeed > 380 && distToLine < 280) {
        // The keeper commits to one read of the shot — right or a step off — and dives there.
        if (player.diveY === null) {
          const timeToLine = distToLine / Math.max(120, Math.abs(ball.vx));
          const readError = (random() - 0.5) * 64;
          player.diveY = clamp(
            ball.y + ball.vy * timeToLine + readError,
            PITCH_CY - GOAL.halfHeight + 6,
            PITCH_CY + GOAL.halfHeight - 6,
          );
        }
        seek(player, gx, player.diveY, 250, dt);
      } else if (ballD < 110 && ballSpeed < 420) {
        player.diveY = null;
        seek(player, ball.x, ball.y, PLAYER.gkSpeed, dt);
      } else {
        player.diveY = null;
        const gy = PITCH_CY + (ball.y - PITCH_CY) * 0.7;
        seek(player, gx, gy, 230, dt);
      }
      return;
    }
    if (isClosest) {
      // Chase the ball; shoot when close to the goal and roughly in range; clear it long
      // upfield when winning it deep in your own third, so play swings end to end.
      seek(player, ball.x, ball.y, PLAYER.aiSpeed, dt);
      if (ballD < PLAYER.shootRange - 6) {
        const goalD = dist(ball.x, ball.y, attack.x, attack.y);
        if (goalD < 340) {
          const corner = ball.y < PITCH_CY ? attack.y + 42 : attack.y - 42;
          if (shoot(player, attack.x, corner, BALL.aiShotSpeed)) return;
        }
        const ownThird = player.team === TEAM_BLUE
          ? ball.x < PITCH.x + PITCH.w * 0.35
          : ball.x > PITCH.x + PITCH.w * 0.65;
        if (ownThird && player.touch > 0.15) {
          if (shoot(player, attack.x, attack.y, BALL.aiShotSpeed)) return;
        }
      }
      return;
    }
    // Off the ball: hold a shifted formation spot (pushed toward the ball's half).
    const shift = (ball.x - PITCH_CX) * 0.22;
    const dir = player.team === TEAM_BLUE ? 1 : -1;
    seek(player, player.homeX + shift * dir, player.homeY + (ball.y - PITCH_CY) * 0.18, PLAYER.aiSpeed * 0.85, dt);
  }

  function nearestToBall(team) {
    let best = null;
    let bestD = Infinity;
    for (const player of players) {
      if (player.team !== team || player.role === 'GK') continue;
      const d = dist(player.x, player.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = player;
      }
    }
    return best;
  }

  function moveBall(dt) {
    const drag = Math.exp(-BALL.drag * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (speed > BALL.maxSpeed) {
      ball.vx = (ball.vx / speed) * BALL.maxSpeed;
      ball.vy = (ball.vy / speed) * BALL.maxSpeed;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    const top = PITCH.y + BALL.radius;
    const bottom = PITCH.y + PITCH.h - BALL.radius;
    if (ball.y < top) {
      ball.y = top;
      ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
    } else if (ball.y > bottom) {
      ball.y = bottom;
      ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
    }

    // End walls: the goalmouth is open; everywhere else the ball bounces back.
    const inMouth = Math.abs(ball.y - PITCH_CY) < GOAL.halfHeight;
    const left = PITCH.x + BALL.radius;
    const right = PITCH.x + PITCH.w - BALL.radius;
    if (ball.x < left) {
      if (inMouth && ball.vx < 0) return TEAM_RED; // red scores (blue's goal conceded)
      ball.x = left;
      ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
    } else if (ball.x > right) {
      if (inMouth && ball.vx > 0) return TEAM_BLUE; // blue scores
      ball.x = right;
      ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
    }
    return -1;
  }

  function onGoal(team) {
    if (team === TEAM_BLUE) state.scoreBlue += 1;
    else state.scoreRed += 1;
    state.goals += 1;
    state.goalTeam = team;
    // Rest the ball inside the net so the celebration frame shows it there.
    ball.x = team === TEAM_BLUE ? PITCH.x + PITCH.w + 12 : PITCH.x - 12;
    ball.vx = 0;
    ball.vy = 0;
    const scorer = players[state.controlled];
    state.goalScorer = team === TEAM_BLUE && scorer ? `No. ${scorer.number}` : '';
    state.kickoffTeam = team === TEAM_BLUE ? TEAM_RED : TEAM_BLUE;
    state.phase = PHASE_GOAL;
    state.phaseTimer = GOAL_CELEBRATION;
    return EVENT_GOAL;
  }

  /**
   * One fixed step. `input` is { dx, dy, shoot, aimX, aimY } for the controlled blue player.
   * With `attract` set (the title screen's backdrop) the clock never runs and nobody scores.
   */
  function step(dt, input, attract) {
    let events = 0;
    state.elapsed += dt;

    if (state.phase === PHASE_OVER) return 0;

    if (!attract && state.phase === PHASE_PLAY) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = PHASE_OVER;
        state.phaseTimer = 0;
        return EVENT_OVER | EVENT_WHISTLE;
      }
    }

    if (state.phase === PHASE_GOAL) {
      state.phaseTimer -= dt;
      // The ball rests in the net while the crowd cheers; players jog back.
      ball.vx *= 0.9;
      ball.vy *= 0.9;
      if (state.phaseTimer <= 0) placeForKickoff();
      return 0;
    }
    if (state.phase === PHASE_KICKOFF) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = PHASE_PLAY;
        events |= EVENT_WHISTLE;
      } else {
        return events;
      }
    }

    // The controlled player auto-switches to the blue player nearest the ball.
    state.controlled = nearestBlueToBall();
    const controlled = players[state.controlled];

    for (const player of players) {
      if (player.cooldown > 0) player.cooldown -= dt;
      if (player === controlled) {
        const len = Math.sqrt(input.dx * input.dx + input.dy * input.dy) || 1;
        const speed = PLAYER.speed;
        player.vx = (input.dx / len) * speed * (input.dx || input.dy ? 1 : 0);
        player.vy = (input.dy / len) * speed * (input.dx || input.dy ? 1 : 0);
        if (input.shoot) {
          const attack = attackedGoal(TEAM_BLUE);
          const aimX = input.aimX ?? attack.x;
          const aimY = input.aimY ?? (ball.y < PITCH_CY ? attack.y + 40 : attack.y - 40);
          if (shoot(player, aimX, aimY, BALL.shotSpeed)) events |= EVENT_KICK;
        }
      } else {
        aiMove(player, dt);
      }
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.x = clamp(player.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.w - PLAYER.radius);
      player.y = clamp(player.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.h - PLAYER.radius);
      if (dist(player.x, player.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 2) player.touch += dt;
      else player.touch = 0;
    }

    // Players never pile onto one spot: overlapping players push each other apart.
    for (let a = 0; a < players.length; a += 1) {
      for (let b = a + 1; b < players.length; b += 1) {
        const pa = players[a];
        const pb = players[b];
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const min = PLAYER.radius * 2 - 2;
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          pa.x -= nx * push;
          pa.y -= ny * push;
          pb.x += nx * push;
          pb.y += ny * push;
        }
      }
    }

    // Players push the ball: a nudge from their own motion dribbles it along. A fast ball is
    // a shot or a pass, though — it flies past feet, only glancing off, never trapped dead.
    const incomingSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    for (const player of players) {
      const dx = ball.x - player.x;
      const dy = ball.y - player.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const min = PLAYER.radius + BALL.radius;
      if (d > 0 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = player.x + nx * min;
        ball.y = player.y + ny * min;
        if (incomingSpeed < 500) {
          const push = 1.35;
          ball.vx = player.vx * push + nx * 60;
          ball.vy = player.vy * push + ny * 60;
        } else {
          ball.vx = ball.vx * 0.92 + player.vx * 0.25;
          ball.vy = ball.vy * 0.92 + player.vy * 0.25;
        }
      }
    }

    if (attract) return events;
    const goal = moveBall(dt);
    if (goal >= 0) {
      events |= onGoal(goal);
      return events;
    }
    // A ball pinned against the edge — a corner scrum — never frees itself: after a couple of
    // seconds stuck near the line, clear it back toward the middle and let play run on.
    // (Midfield stalls sort themselves out, so only the edges get the clearance.)
    const nearEdge = ball.x < PITCH.x + 90 || ball.x > PITCH.x + PITCH.w - 90
      || ball.y < PITCH.y + 90 || ball.y > PITCH.y + PITCH.h - 90;
    if (nearEdge) {
      if (dist(ball.x, ball.y, state.stallX, state.stallY) > 40) {
        state.stallX = ball.x;
        state.stallY = ball.y;
        state.stallTimer = 0;
      } else {
        state.stallTimer += dt;
        if (state.stallTimer > 2.5) {
          const dx = PITCH_CX - ball.x;
          const dy = PITCH_CY - ball.y;
          const len = Math.sqrt(dx * dx + dy * dy) || 1;
          const angle = (random() - 0.5) * 0.5;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          ball.vx = ((dx / len) * cos - (dy / len) * sin) * 380;
          ball.vy = ((dx / len) * sin + (dy / len) * cos) * 380;
          state.stallTimer = 0;
        }
      }
    } else {
      state.stallTimer = 0;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
