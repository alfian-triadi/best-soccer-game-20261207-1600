// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (chase the ball,
// shoot at the far corner when in range), so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { PITCH, PITCH_CX, PITCH_CY, PLAYER, STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER, PHASE_GOAL, PHASE_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 19;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 400;
const SAMPLE = 1 / 30;

/** Steer the controlled player: run at the ball, shoot at the far corner when close enough. */
function autopilot(state) {
  const controlled = state.players[state.controlled];
  const ball = state.ball;
  const dx = ball.x - controlled.x;
  const dy = ball.y - controlled.y;
  const len = Math.hypot(dx, dy) || 1;
  const goalX = PITCH.x + PITCH.w;
  const goalD = Math.hypot(goalX - ball.x, PITCH_CY - ball.y);
  const shoot = Math.hypot(ball.x - controlled.x, ball.y - controlled.y) < PLAYER.shootRange - 4 && goalD < 380;
  return {
    dx: dx / len,
    dy: dy / len,
    shoot,
    aimX: goalX,
    aimY: ball.y < PITCH_CY ? PITCH_CY + 46 : PITCH_CY - 46,
  };
}

/** Step the world with the autopilot until `stop` returns true, or the step budget runs out. */
function simulate(world, seconds, stop) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(STEP, autopilot(world.state), false);
    if (stop && stop(events, world.state)) return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { dx: 0, dy: 0, shoot: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    // Step on until the match is live with the ball moving in open play — not parked in a
    // corner scrum — so the frame shows the game at its best.
    const corners = [
      { x: PITCH.x, y: PITCH.y },
      { x: PITCH.x + PITCH.w, y: PITCH.y },
      { x: PITCH.x, y: PITCH.y + PITCH.h },
      { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h },
    ];
    let extra = 0;
    while (extra < 40 / STEP) {
      const s = world.state;
      const moving = Math.hypot(s.ball.vx, s.ball.vy) > 150;
      const nearCorner = corners.some((c) => Math.hypot(s.ball.x - c.x, s.ball.y - c.y) < 130);
      if (s.phase === 'play' && moving && !nearCorner) break;
      world.step(STEP, autopilot(world.state), false);
      extra += 1;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    let scored = false;
    simulate(world, GOAL_LIMIT_SECONDS, (events) => {
      if (events & EVENT_GOAL) {
        scored = true;
        return true;
      }
      return false;
    });
    if (!scored) {
      // The pilot never broke through: restart from a breakaway, then let the real rules finish it.
      // The keeper is caught on the wrong side, as a beaten keeper is. The clock keeps its time.
      const clock = world.state.clock;
      world.reset();
      // A goal needs a match still running: keep the time that was left, at least a minute.
      world.state.clock = Math.max(clock, 60);
      world.state.phase = 'play';
      world.state.phaseTimer = 0;
      const keeper = world.state.players.find((p) => p.team === 1 && p.role === 'GK');
      if (keeper) keeper.y = PITCH_CY + 58;
      world.state.ball.x = PITCH.x + PITCH.w - 110;
      world.state.ball.y = PITCH_CY - 52;
      world.state.ball.vx = 720;
      world.state.ball.vy = -30;
      simulate(world, 5, (events) => Boolean(events & EVENT_GOAL));
    }
    // A few frames into the celebration, so the banner and the ball in the net are visible.
    for (let index = 0; index < 12; index += 1) world.step(STEP, { dx: 0, dy: 0, shoot: false }, false);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: play the whole match out. Goals and kickoffs eat wall-clock steps without moving the
  // match clock, so the budget is generous and the loop only stops at the whistle.
  let over = false;
  simulate(world, END_LIMIT_SECONDS, (events, state) => {
    if (events & EVENT_OVER || state.phase === PHASE_OVER) {
      over = true;
      return true;
    }
    return false;
  });
  let extra = 0;
  while (!over && extra < 400 / STEP) {
    const events = world.step(STEP, autopilot(world.state), false);
    if (events & EVENT_OVER || world.state.phase === PHASE_OVER) over = true;
    extra += 1;
  }
  return { screen: SCREEN_OVER, best: world.state.scoreBlue };
}
