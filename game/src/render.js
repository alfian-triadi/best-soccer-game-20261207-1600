// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred. A night stadium around the pitch: stands full of
// supporters, ad boards, floodlit grass with mowing stripes, white line markings, two goals with
// nets, the players with their numbers, the ball, and a scoreboard bar with the clock.
import { FIELD, FONT, GOAL, MATCH_SECONDS, PALETTE, PITCH, PITCH_CX, PITCH_CY, TEAMS } from './config.js';
import { PHASE_GOAL, PHASE_KICKOFF, PHASE_OVER, PHASE_PLAY } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#fb923c', '#a78bfa'];
const BOARDS = ['KILAT COLA', 'MAKEFUN FC', 'GOOOL ENERGY', 'NUSANTARA SPORT', 'SEPAK BOLA KILAT', 'STADION SENJA'];

function mulberry32(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { dpr: 1, scale: 1, x: 0, y: 0, cssW: FIELD.width, cssH: FIELD.height };
  const fonts = new Map();

  // The crowd, placed once with a fixed seed so every frame (and every screenshot) agrees.
  const crowd = [];
  {
    const random = mulberry32(20261207);
    const bands = [
      { x0: 8, y0: 66, x1: FIELD.width - 8, y1: 100 },
      { x0: 8, y0: 622, x1: FIELD.width - 8, y1: 712 },
      { x0: 8, y0: 112, x1: 60, y1: 608 },
      { x0: FIELD.width - 60, y0: 112, x1: FIELD.width - 8, y1: 608 },
    ];
    for (const band of bands) {
      const count = Math.floor(((band.x1 - band.x0) * (band.y1 - band.y0)) / 260);
      for (let index = 0; index < count; index += 1) {
        crowd.push({
          x: band.x0 + random() * (band.x1 - band.x0),
          y: band.y0 + random() * (band.y1 - band.y0),
          r: 2.4 + random() * 2.2,
          color: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)],
          wave: random() * Math.PI * 2,
        });
      }
    }
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    view.dpr = dpr;
    view.cssW = cssW;
    view.cssH = cssH;
    view.scale = Math.min(cssW / FIELD.width, cssH / FIELD.height);
    view.x = (cssW - FIELD.width * view.scale) / 2;
    view.y = (cssH - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight = 400) {
    const key = `${weight}:${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawStands(state) {
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Floodlight glow in the corners.
    const glow = context.createRadialGradient(40, 20, 4, 40, 20, 220);
    glow.addColorStop(0, 'rgba(255,244,200,0.20)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, 260, 240);
    const glow2 = context.createRadialGradient(FIELD.width - 40, 20, 4, FIELD.width - 40, 20, 220);
    glow2.addColorStop(0, 'rgba(255,244,200,0.20)');
    glow2.addColorStop(1, 'rgba(255,244,200,0)');
    context.fillStyle = glow2;
    context.fillRect(FIELD.width - 260, 0, 260, 240);
    // Supporters. During a goal they jump.
    const cheering = state.phase === PHASE_GOAL;
    for (const person of crowd) {
      const lift = cheering ? -Math.abs(Math.sin(state.elapsed * 7 + person.wave)) * 7 : 0;
      context.fillStyle = person.color;
      context.beginPath();
      context.arc(person.x, person.y + lift, person.r, 0, Math.PI * 2);
      context.fill();
    }
    // Ad boards hugging the pitch.
    context.fillStyle = PALETTE.board;
    context.fillRect(PITCH.x - 4, PITCH.y - 22, PITCH.w + 8, 18);
    context.fillRect(PITCH.x - 4, PITCH.y + PITCH.h + 4, PITCH.w + 8, 18);
    context.fillStyle = PALETTE.boardText;
    context.font = `700 11px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (let index = 0; index < BOARDS.length; index += 1) {
      const cx = PITCH.x + ((index + 0.5) * PITCH.w) / BOARDS.length;
      context.fillText(BOARDS[index], cx, PITCH.y - 13);
      context.fillText(BOARDS[(index + 3) % BOARDS.length], cx, PITCH.y + PITCH.h + 13);
    }
  }

  function drawPitch() {
    // Mowing stripes.
    const stripes = 12;
    for (let index = 0; index < stripes; index += 1) {
      context.fillStyle = index % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      context.fillRect(PITCH.x + (index * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line, centre circle and spot.
    context.beginPath();
    context.moveTo(PITCH_CX, PITCH.y);
    context.lineTo(PITCH_CX, PITCH.y + PITCH.h);
    context.stroke();
    context.beginPath();
    context.arc(PITCH_CX, PITCH_CY, 72, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, goal areas and spots, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const bx = left ? PITCH.x : PITCH.x + PITCH.w - 150;
      context.strokeRect(bx, PITCH_CY - 128, 150, 256);
      const gx = left ? PITCH.x : PITCH.x + PITCH.w - 62;
      context.strokeRect(gx, PITCH_CY - 82, 62, 164);
      const spotX = left ? PITCH.x + 108 : PITCH.x + PITCH.w - 108;
      context.beginPath();
      context.arc(spotX, PITCH_CY, 4, 0, Math.PI * 2);
      context.fill();
      // Corner arcs.
      const cx = left ? PITCH.x : PITCH.x + PITCH.w;
      const cyTop = PITCH.y;
      const cyBottom = PITCH.y + PITCH.h;
      context.beginPath();
      context.arc(cx, cyTop, 16, left ? 0 : Math.PI / 2, left ? Math.PI / 2 : Math.PI);
      context.stroke();
      context.beginPath();
      context.arc(cx, cyBottom, 16, left ? -Math.PI / 2 : Math.PI, left ? 0 : Math.PI * 1.5);
      context.stroke();
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const left = side === 0;
      const lineX = left ? PITCH.x : PITCH.x + PITCH.w;
      const netX = left ? lineX - GOAL.depth : lineX;
      // Net.
      context.fillStyle = 'rgba(255,255,255,0.10)';
      context.fillRect(netX, PITCH_CY - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 1;
      for (let gx = 0; gx <= GOAL.depth; gx += 6) {
        context.beginPath();
        context.moveTo(netX + gx, PITCH_CY - GOAL.halfHeight);
        context.lineTo(netX + gx, PITCH_CY + GOAL.halfHeight);
        context.stroke();
      }
      for (let gy = -GOAL.halfHeight; gy <= GOAL.halfHeight; gy += 8) {
        context.beginPath();
        context.moveTo(netX, PITCH_CY + gy);
        context.lineTo(netX + GOAL.depth, PITCH_CY + gy);
        context.stroke();
      }
      // Posts and crossbar.
      context.strokeStyle = PALETTE.post;
      context.lineWidth = GOAL.post;
      context.beginPath();
      context.moveTo(lineX, PITCH_CY - GOAL.halfHeight);
      context.lineTo(lineX, PITCH_CY + GOAL.halfHeight);
      context.stroke();
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(ball.x + 3, ball.y + 4, 10, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(15,23,42,0.65)';
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = PALETTE.ballMark;
    context.beginPath();
    context.arc(ball.x, ball.y, 3.2, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(ball.x - 5.5, ball.y - 4, 1.8, 0, Math.PI * 2);
    context.arc(ball.x + 5.5, ball.y - 3, 1.8, 0, Math.PI * 2);
    context.arc(ball.x + 1, ball.y + 6, 1.8, 0, Math.PI * 2);
    context.fill();
  }

  function drawPlayers(state, screen) {
    for (const player of state.players) {
      const team = player.team === 0 ? TEAMS.blue : TEAMS.red;
      const isControlled = screen === SCREEN_PLAY && state.players[state.controlled] === player;
      context.fillStyle = 'rgba(0,0,0,0.28)';
      context.beginPath();
      context.ellipse(player.x + 2, player.y + 11, 13, 5, 0, 0, Math.PI * 2);
      context.fill();
      if (isControlled) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(player.x, player.y, 20, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = PALETTE.gold;
        context.beginPath();
        context.moveTo(player.x, player.y - 30);
        context.lineTo(player.x - 7, player.y - 40);
        context.lineTo(player.x + 7, player.y - 40);
        context.closePath();
        context.fill();
      }
      context.fillStyle = team.color;
      context.beginPath();
      context.arc(player.x, player.y, 14, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = team.dark;
      context.lineWidth = 2;
      context.stroke();
      text(String(player.number), player.x, player.y + 5, 13, team.number, 'center', 700);
    }
  }

  function drawScoreboard(state) {
    const barW = 460;
    const barH = 52;
    const x = (FIELD.width - barW) / 2;
    const y = 8;
    context.fillStyle = 'rgba(8,12,26,0.88)';
    roundRect(x, y, barW, barH, 10);
    context.fill();
    context.strokeStyle = 'rgba(255,209,102,0.55)';
    context.lineWidth = 1.5;
    context.stroke();
    text(TEAMS.blue.short, x + 18, y + 33, 20, TEAMS.blue.light, 'left', 800);
    text(String(state.scoreBlue), x + 132, y + 36, 30, PALETTE.text, 'center', 800);
    text(':', x + barW / 2 - 52, y + 36, 30, PALETTE.muted, 'center', 800);
    text(':', x + barW / 2 + 52, y + 36, 30, PALETTE.muted, 'center', 800);
    text(String(state.scoreRed), x + barW - 132, y + 36, 30, PALETTE.text, 'center', 800);
    text(TEAMS.red.short, x + barW - 18, y + 33, 20, TEAMS.red.light, 'right', 800);
    // Clock pill in the middle.
    context.fillStyle = PALETTE.gold;
    roundRect(x + barW / 2 - 46, y + 8, 92, 36, 8);
    context.fill();
    text(formatClock(state.clock), x + barW / 2, y + 33, 22, '#1a1200', 'center', 800);
  }

  function drawBanner(state) {
    if (state.phase === PHASE_GOAL) {
      const team = state.goalTeam === 0 ? TEAMS.blue : TEAMS.red;
      context.fillStyle = 'rgba(8,12,26,0.82)';
      roundRect(FIELD.width / 2 - 300, 250, 600, 130, 16);
      context.fill();
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2;
      context.stroke();
      text('GOOOL!', FIELD.width / 2, 312, 64, PALETTE.gold, 'center', 900);
      text(`${team.name} mencetak gol${state.goalScorer ? ` — ${state.goalScorer}` : ''}`, FIELD.width / 2, 352, 22, PALETTE.text, 'center', 600);
    } else if (state.phase === PHASE_KICKOFF) {
      const left = Math.max(1, Math.ceil(state.phaseTimer));
      text('KICK-OFF', FIELD.width / 2, 300, 44, PALETTE.text, 'center', 900);
      text(left > 1 ? 'Siap...' : 'Mulai!', FIELD.width / 2, 344, 24, PALETTE.gold, 'center', 700);
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const lineH = 34;
    const height = 150 + lines.length * lineH + 64;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 18);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text(title, FIELD.width / 2, y + 76, 52, accent ?? PALETTE.gold, 'center', 900);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 132 + index * lineH, 21, PALETTE.muted, 'center', 500);
    }
    text(prompt, FIELD.width / 2, y + height - 36, 23, PALETTE.gold, 'center', 700);
  }

  function resultText(state) {
    if (state.scoreBlue > state.scoreRed) return { title: 'MENANG!', accent: PALETTE.green };
    if (state.scoreBlue < state.scoreRed) return { title: 'KALAH', accent: '#fb7185' };
    return { title: 'SERI', accent: PALETTE.gold };
  }

  /** Paint one frame: the stadium, the pitch, the players, then the HUD or a panel. */
  function draw(state, screen, best) {
    const { dpr } = view;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, view.cssW, view.cssH);
    context.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.x, dpr * view.y);
    drawStands(state);
    drawPitch();
    drawGoals();
    drawPlayers(state, screen);
    drawBall(state);
    if (screen === SCREEN_TITLE) {
      drawScoreboard(state);
      drawPanel(
        'GOL KILAT',
        [
          'Sepak bola 5 lawan 5 yang cepat — kamu tim BIRU, serang gawang kanan.',
          'Gerak: WASD atau tombol panah. Tembak: Spasi, atau klik titik di lapangan.',
          'Pemain yang kamu kendalikan berganti otomatis ke yang terdekat dengan bola.',
          'Pertandingan 2 menit. Gol terbanyak menang. Jeda: P.',
          best > 0 ? `Rekor gol kamu dalam satu laga: ${best}` : 'Stadion Senja sudah penuh — 2 menit, gol terbanyak menang.',
        ],
        'Tekan Spasi atau klik untuk mulai',
      );
      return;
    }
    drawScoreboard(state);
    if (screen === SCREEN_PLAY) {
      drawBanner(state);
      text('WASD / panah: gerak   •   Spasi / klik: tembak   •   P: jeda', FIELD.width / 2, FIELD.height - 14, 14, 'rgba(255,255,255,0.55)', 'center', 500);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('JEDA', ['Istirahat sebentar — bola menunggu.', `Skor ${state.scoreBlue} : ${state.scoreRed} — sisa ${formatClock(state.clock)}`], 'Tekan P untuk lanjut');
    } else if (screen === SCREEN_OVER) {
      const result = resultText(state);
      drawPanel(
        result.title,
        [
          `${TEAMS.blue.name} ${state.scoreBlue} : ${state.scoreRed} ${TEAMS.red.name}`,
          `Total gol di laga ini: ${state.goals}`,
          best > 0 ? `Rekor gol kamu dalam satu laga: ${best}` : '',
        ].filter((line) => line !== ''),
        'Tekan Spasi atau klik untuk main lagi',
        result.accent,
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Convert a pointer position in client pixels to pitch coordinates. */
    fieldPoint(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - view.x) / view.scale,
        y: (clientY - rect.top - view.y) / view.scale,
      };
    },
  };
}
