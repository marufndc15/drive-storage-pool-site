"use strict";

// The moving pictures out of dots, as in the app: app/src/main/kotlin/com/marufndc15/drivepool/ui/dots has
// more of them. Every movement follows from the time in seconds.

const [INK, MAIN, LIGHT, SUN, PALE] = [1, 2, 3, 4, 5];
const TURN = 2 * Math.PI;
const { sin, cos, abs, max, min, floor, trunc, round, hypot, ceil } = Math;

const mod = (value, by) => ((value % by) + by) % by;
const loop = (time, period, shift = 0) => mod((time + shift) / period, 1);
const part = (value, from, to) => min(1, max(0, (value - from) / (to - from)));
const soft = (value) => value * value * (3 - 2 * value);
const thrown = (value) => 4 * value * (1 - value);
const bounce = (time) => abs(sin(time));
const each = (count, draw) => { for (let i = 0; i < count; i++) draw(i); };

/** A sheet of dots that a scene is drawn on. Whatever falls beside it is left out. */
class DotGrid {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.dots = new Uint8Array(width * height);
    this.ground = height - 4;
    this.middle = width / 2;
    this.sky = 0;
  }

  dot(x, y, color) {
    const column = round(x);
    const row = round(y);
    if (column >= 0 && column < this.width && row >= 0 && row < this.height) this.dots[row * this.width + column] = color;
  }

  line(x0, y0, x1, y1, color, thick = 1) {
    const steps = max(1, ceil(hypot(x1 - x0, y1 - y0) * 1.5));
    for (let step = 0; step <= steps; step++) {
      const x = x0 + (x1 - x0) * step / steps;
      const y = y0 + (y1 - y0) * step / steps;
      this.dot(x, y, color);
      if (thick > 1) { this.dot(x + 1, y, color); this.dot(x, y + 1, color); }
      if (thick > 2) { this.dot(x - 1, y, color); this.dot(x, y - 1, color); }
    }
  }

  disc(x, y, radius, color) {
    for (let j = -radius; j <= radius; j++) for (let i = -radius; i <= radius; i++) {
      if (i * i + j * j <= radius * (radius + 0.4)) this.dot(x + i, y + j, color);
    }
  }

  rect(x, y, width, height, color) {
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) this.dot(x + i, y + j, color);
  }

  box(x, y, width, height, color) {
    this.line(x, y, x + width, y, color);
    this.line(x, y + height, x + width, y + height, color);
    this.line(x, y, x, y + height, color);
    this.line(x + width, y, x + width, y + height, color);
  }

  /** The ground, which slips away under somebody who is on the move. */
  floor(moved = 0) {
    each(this.width, (x) => {
      this.dot(x, this.ground + 1, LIGHT);
      if ((x + trunc(moved)) % 9 === 0) this.dot(x, this.ground + 3, PALE);
    });
  }

  stars(time) {
    each(trunc(this.width / 4), (i) => {
      if (sin(time * 1.4 + i * 1.7) <= -0.35) return;
      this.dot((i * 37 + 11) % this.width, (i * i * 7 + i * 5 + 3) % max(8, this.height - 24), i % 5 === 0 ? SUN : LIGHT);
    });
  }

  cloud(x, y) {
    this.disc(x, y, 3, PALE);
    this.disc(x + 5, y - 1, 4, PALE);
    this.disc(x + 10, y, 3, PALE);
  }

  /** The sky and what is far behind: sunny, night or rain. */
  day(time) {
    if (this.sky === 1) {
      this.stars(time);
      const [x, y] = [this.width - 16, 9];
      for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
        if (i * i + j * j <= 27 && (i - 3) ** 2 + (j + 2) ** 2 > 20) this.dot(x + i, y + j, SUN);
      }
      return;
    }
    each(3, (i) => this.cloud(mod(i * (this.width + 30) / 3 - time * (2 + i * 0.6), this.width + 30) - 15, 7 + i * 5));
    if (this.sky === 2) {
      each(trunc(this.width / 3), (i) => {
        const x = (i * 13 + 5) % this.width;
        const y = mod(i * 29 + time * 34, this.ground);
        this.line(x, y, x - 1, y + 2, LIGHT);
      });
      return;
    }
    const [x, y] = [this.width - 18, 10];
    this.disc(x, y, 4, SUN);
    each(8, (ray) => {
      const angle = ray * TURN / 8 + time * 0.25;
      const far = 7 + sin(time * 2 + ray) * 0.8;
      this.dot(x + cos(angle) * far, y + sin(angle) * far, SUN);
      this.dot(x + cos(angle) * (far + 1.4), y + sin(angle) * (far + 1.4), SUN);
    });
  }

  tree(x, time) {
    this.line(x, this.ground, x, this.ground - 8, INK, 2);
    const sway = sin(time * 1.3 + x) * 0.8;
    this.disc(x + sway, this.ground - 12, 5, LIGHT);
    this.disc(x + sway - 3, this.ground - 9, 3, LIGHT);
  }

  passingTrees(moved, time, apart = 40) {
    const count = trunc(this.width / apart) + 2;
    each(count, (i) => this.tree(mod(i * apart - moved, count * apart) - 14, time));
  }

  grass(time) {
    for (let x = 3; x < this.width; x += 11) {
      this.dot(x, this.ground, LIGHT);
      this.dot(x + 1 + sin(time * 2 + x) * 0.6, this.ground - 1, LIGHT);
    }
  }

  /** Somebody with their feet at x, y. A limb is [angle at the top, bend in the middle]. Returns the front hand. */
  person(x, y, size, { frontLeg = [0.08, 0], backLeg = [-0.08, 0], frontArm = [0.2, 0.3], backArm = [-0.2, 0.2], lean = 0 }, hip = size * 0.48) {
    const limb = (x0, y0, [angle, bend], length, color, thick) => {
      const x1 = x0 + sin(angle) * length;
      const y1 = y0 + cos(angle) * length;
      const x2 = x1 + sin(angle + bend) * length;
      const y2 = y1 + cos(angle + bend) * length;
      this.line(x0, y0, x1, y1, color, thick);
      this.line(x1, y1, x2, y2, color, thick);
      return [x2, y2];
    };
    const hipY = y - hip;
    limb(x, hipY, backLeg, size * 0.24, INK, 2);
    limb(x, hipY, frontLeg, size * 0.24, INK, 2);
    const body = size * 0.31;
    const neckX = x + sin(lean) * body;
    const neckY = hipY - cos(lean) * body;
    limb(neckX, neckY + 1, backArm, size * 0.19, MAIN, 1);
    this.line(x, hipY, neckX, neckY, MAIN, 3);
    const hand = limb(neckX, neckY + 1, frontArm, size * 0.19, INK, 2);
    const head = max(2, round(size * 0.12));
    this.disc(neckX + sin(lean) * head + 0.4, neckY - head - 1, head, INK);
    return hand;
  }
}

const scenes = [
  function drone(g, time) {
    const { middle, ground } = g;
    g.day(time);
    g.grass(time);
    g.floor();
    const x = middle + 12 + sin(time * 0.8) * 20;
    const y = ground - 32 + sin(time * 1.6) * 5;
    g.rect(x - 5, y - 2, 11, 5, INK);
    g.dot(x, y + 1, sin(time * 6) > 0 ? SUN : MAIN);
    for (const side of [-1, 1]) {
      g.line(x + side * 5, y, x + side * 11, y - 3, INK);
      const half = abs(cos(time * 25)) * 5 + 1;
      g.line(x + side * 11 - half, y - 4, x + side * 11 + half, y - 4, LIGHT);
      g.line(x + side * 4, y + 3, x + side * 5, y + 5, INK);
    }
    g.rect(x - 3, y + 6, 7, 6, SUN);
    g.line(x, y + 3, x, y + 6, INK);
    const steer = sin(time * 3) * 0.08;
    const [handX, handY] = g.person(middle - 30, ground, 26, { frontArm: [0.9 + steer, 0.8], backArm: [0.8, 0.8], lean: -0.05 });
    g.rect(handX - 1, handY - 1, 5, 3, SUN);
    g.line(handX + 3, handY - 1, handX + 4, handY - 5, INK);
  },

  function laptop(g, time) {
    const { middle, ground } = g;
    g.floor();
    const seatX = middle - 28;
    const size = 26;
    const seat = ground - size * 0.28;
    g.rect(seatX - 5, seat, 9, 1, LIGHT);
    g.line(seatX - 5, ground, seatX - 5, ground - size * 0.7, LIGHT);
    g.line(seatX + 3, ground, seatX + 3, seat, LIGHT);
    g.person(seatX, ground, size, {
      frontLeg: [1.45, -1.4],
      backLeg: [1.3, -1.3],
      frontArm: [1 + sin(time * 14) * 0.08, 0.6],
      backArm: [0.95 + sin(time * 14 + 2) * 0.08, 0.6],
      lean: 0.15,
    }, size * 0.32);
    g.rect(middle - 18, ground - 12, 40, 2, INK);
    g.line(middle - 16, ground - 12, middle - 16, ground, INK);
    g.line(middle + 19, ground - 12, middle + 19, ground, INK);
    const x = middle - 2;
    const y = ground - 14;
    g.line(x - 7, y, x + 4, y, INK, 2);
    g.line(x + 5, y, x + 9, y - 10, INK, 2);
    const left = middle + 6;
    const top = max(3, ground - 42);
    g.box(left, top, 34, 20, MAIN);
    each(5, (row) => {
      const length = 6 + (row * 11 + trunc(time / 5) * 7) % 20;
      const written = part(loop(time, 5) * 6, row, row + 1) * length;
      const begin = left + 3 + row % 3 * 2;
      if (written > 0) g.line(begin, top + 3 + row * 3.4, begin + written, top + 3 + row * 3.4, row % 2 === 0 ? INK : SUN);
    });
    g.dot(left - 3, top + 22, LIGHT);
    g.dot(left - 5, top + 24, LIGHT);
  },

  function satellite(g, time) {
    const { middle, height } = g;
    g.stars(time);
    for (let j = 0; j <= 14; j++) for (let i = -44; i <= 44; i++) {
      if (i * i / 1936 + (j - 14) ** 2 / 196 > 1) continue;
      g.dot(middle + i, height - 14 + j, sin(i * 0.2 + time * 0.8) + sin(j * 0.5 + i * 0.11 + time * 0.8) > 0.4 ? MAIN : PALE);
    }
    const angle = sin(time * 0.4);
    const x = middle + angle * 26;
    const y = 14 + angle * angle * 7;
    g.rect(x - 3, y - 3, 7, 7, SUN);
    g.box(x - 3, y - 3, 6, 6, INK);
    for (const side of [-1, 1]) {
      g.line(x + side * 3, y, x + side * 6, y, INK);
      g.rect(side < 0 ? x - 16 : x + 6, y - 3, 11, 7, LIGHT);
      g.box(side < 0 ? x - 16 : x + 6, y - 3, 10, 6, INK);
    }
    each(3, (i) => {
      const beam = loop(time, 2, i * 0.66);
      const half = 2 + beam * 6;
      g.line(x - half, y + 6 + beam * (height - 34), x + half, y + 6 + beam * (height - 34), i === 0 ? SUN : LIGHT);
    });
  },

  function robot(g, time) {
    const { middle, ground } = g;
    g.day(time);
    g.grass(time);
    g.floor();
    const beat = loop(time, 1.5);
    const kick = max(0, 1 - abs(beat < 0.5 ? beat : beat - 1) * 9);
    const x = middle - 9;
    const y = ground - bounce(time * TURN / 1.5) * 0.7;
    g.line(x - 4, y - 7, x - 4, ground, INK, 2);
    g.line(x + 4, y - 7, x + 5 + kick * 6, ground - kick * 5, INK, 2);
    g.rect(x - 7, y - 19, 15, 12, MAIN);
    g.rect(x - 3, y - 16, 7, 4, PALE);
    each(7, (i) => { if ((i + trunc(time * 6)) % 3 !== 0) g.dot(x - 3 + i, y - 14 - i % 2, SUN); });
    g.rect(x - 6, y - 30, 13, 9, INK);
    g.line(x, y - 31, x, y - 34, INK);
    g.disc(x, y - 35, 1, sin(time * 5) > 0 ? SUN : LIGHT);
    if (loop(time, 3.4) > 0.06) {
      g.rect(x - 3, y - 27, 2, 3, PALE);
      g.rect(x + 3, y - 27, 2, 3, PALE);
    }
    const wave = sin(time * 4) * 2;
    g.line(x - 8, y - 18, x - 12, y - 12 - wave, INK, 2);
    g.line(x + 8, y - 18, x + 13, y - 20 + wave, INK, 2);
    g.disc(x + 15, ground - 5 - 26 * thrown(beat), 3, SUN);
  },

  function crane(g, time) {
    const { middle, ground } = g;
    g.day(time);
    g.floor();
    const x = middle - 26;
    const top = ground - 40;
    for (const side of [0, 5]) g.line(x + side, ground, x + side, top, INK);
    each(8, (i) => g.line(x + i % 2 * 5, ground - i * 5, x + 5 - i % 2 * 5, ground - i * 5 - 5, LIGHT));
    g.line(x - 11, top, x + 56, top, INK, 2);
    g.line(x + 2, top - 5, x + 50, top, LIGHT);
    g.rect(x - 11, top + 1, 7, 5, INK);
    const at = loop(time, 9) * 4;
    const done = trunc(at);
    const lift = at - done;
    each(done, (i) => {
      g.rect(x + 28, ground - 5 - i * 6, 22, 5, i % 2 === 0 ? MAIN : LIGHT);
      each(4, (window) => g.rect(x + 30 + window * 5, ground - 4 - i * 6, 3, 3, SUN));
    });
    const trolley = x + 14 + soft(part(lift, 0.3, 0.7)) * 25;
    const blockY = ground - 5 - soft(part(lift, 0, 0.3)) * 29 + soft(part(lift, 0.7, 1)) * max(0, 29 - done * 6);
    g.line(trolley, top + 1, trolley, blockY - 2, INK);
    g.rect(trolley - 11, blockY - 1, 22, 5, done % 2 === 0 ? MAIN : LIGHT);
  },

  function rocket(g, time) {
    const { middle, ground, height } = g;
    g.stars(time);
    const at = loop(time, 7);
    const flown = part(at, 0.25, 0.9);
    const x = middle + (at > 0.12 && at < 0.3 ? sin(time * 40) * 0.7 : 0);
    const y = ground - flown * flown * (height + 24);
    g.floor();
    if (flown < 0.6) {
      g.line(middle + 15, ground, middle + 15, ground - 28, INK, 2);
      each(4, (i) => g.line(middle + 11, ground - 6 - i * 7, middle + 15, ground - 6 - i * 7, INK));
    }
    if (at > 0.12) {
      each(14, (i) => {
        const fire = loop(time, 0.6, i * 0.17);
        g.disc(x + sin(i * 2.4) * (1 + fire * 3), y + fire * 13, fire < 0.5 ? 1 : 0, i % 3 === 0 ? MAIN : SUN);
      });
      each(8, (i) => {
        const smoke = loop(time, 1.8, i * 0.4);
        if (flown < 0.5) g.disc(middle + (i % 2 === 0 ? 1 : -1) * (4 + smoke * 28), ground - 1 - smoke * 3, 2, PALE);
      });
    }
    each(8, (i) => g.line(x - trunc(i / 2), y - 30 + i, x + trunc(i / 2), y - 30 + i, MAIN));
    g.rect(x - 4, y - 22, 9, 18, PALE);
    g.box(x - 4, y - 22, 8, 18, INK);
    g.disc(x, y - 16, 2, SUN);
    each(6, (i) => {
      g.line(x - 5 - trunc(i / 2), y - 8 + i, x - 5, y - 8 + i, MAIN);
      g.line(x + 5, y - 8 + i, x + 5 + trunc(i / 2), y - 8 + i, MAIN);
    });
  },

  function radioTower(g, time) {
    const { middle, ground } = g;
    g.stars(time);
    g.floor();
    const top = ground - 34;
    g.line(middle, top, middle - 10, ground, INK);
    g.line(middle, top, middle + 10, ground, INK);
    for (let i = 1; i <= 5; i++) {
      const y = top + i * 6.5;
      const half = i * 6.5 / 34 * 10;
      g.line(middle - half, y, middle + half, y, INK);
      g.line(middle - half, y, middle + half - 2, y - 6, LIGHT);
    }
    g.disc(middle, top - 2, 1, sin(time * 5) > 0 ? SUN : MAIN);
    each(3, (i) => {
      const radius = 5 + loop(time, 3, i) * 28;
      const count = trunc(radius * 2);
      for (const side of [0, Math.PI]) for (let step = 0; step <= count; step++) {
        const angle = side - 0.7 + step * 1.4 / count;
        g.dot(middle + cos(angle) * radius, top - 2 + sin(angle) * radius, radius > 26 ? PALE : MAIN);
      }
    });
  },

  function train(g, time) {
    const { middle, ground } = g;
    g.day(time);
    const moved = time * 18;
    g.passingTrees(moved * 0.5, time);
    g.floor(moved);
    each(g.width, (x) => { if ((x + trunc(moved)) % 6 < 3) g.dot(x, ground + 2, INK); });
    const y = ground - 4;
    each(2, (car) => {
      const x = middle - 42 + car * 29;
      g.rect(x, y - 16, 26, 14, car === 0 ? LIGHT : MAIN);
      g.box(x, y - 16, 26, 14, INK);
      each(3, (window) => g.rect(x + 4 + window * 7, y - 13, 5, 5, (window + car + trunc(time * 0.7)) % 3 === 0 ? SUN : PALE));
      g.line(x + 27, y - 3, x + 29, y - 3, INK);
    });
    const x = middle + 16;
    g.rect(x, y - 20, 10, 18, INK);
    g.rect(x + 2, y - 17, 6, 6, PALE);
    g.rect(x + 10, y - 12, 15, 10, INK);
    g.rect(x + 18, y - 18, 4, 6, INK);
    g.line(x + 25, y - 2, x + 30, y + 2, SUN, 2);
    each(5, (i) => {
      const smoke = loop(time, 2, i * 0.4);
      g.disc(x + 20 - smoke * 34, y - 21 - smoke * 12, 1 + trunc(smoke * 3), PALE);
    });
    each(9, (i) => {
      const wheel = middle - 38 + i * 9.5;
      g.disc(wheel, ground - 2, 2, INK);
      g.dot(wheel + cos(moved / 2) * 1.5, ground - 2 + sin(moved / 2) * 1.5, SUN);
    });
  },

  function robotArm(g, time) {
    const { middle, ground, height } = g;
    g.floor();
    each(g.width, (x) => { if ((x + trunc(time * 8)) % 8 !== 0) g.dot(x, ground - 3, INK); });
    each(5, (i) => {
      const x = mod(i * 24 - time * 8, 120) - 12 + middle - 50;
      g.rect(x, ground - 12, 9, 8, i % 2 === 0 ? LIGHT : SUN);
      g.box(x, ground - 12, 9, 8, INK);
    });
    const up = sin(time * 2);
    const base = middle - 4;
    g.rect(base - 5, 0, 11, 3, INK);
    const elbow = [base + 11 + up * 3, height * 0.32];
    const hand = [base + 1 + up * 2, ground - 19 - (1 + up) * 4];
    g.line(base, 3, ...elbow, MAIN, 3);
    g.line(...elbow, ...hand, MAIN, 3);
    g.disc(base, 3, 2, SUN);
    g.disc(...elbow, 2, SUN);
    const grip = up < -0.5 ? 3 : 5;
    g.line(...hand, hand[0] - grip, hand[1] + 4, INK, 2);
    g.line(...hand, hand[0] + grip, hand[1] + 4, INK, 2);
  },
];

// Everything that moves goes by one clock, about 30 times a second, and only while the page is seen.

const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
const moving = new Set();
let lastMoment = 0;

function tick(now) {
  if (now - lastMoment >= 32) {
    lastMoment = now;
    for (const draw of moving) draw(now / 1000);
  }
  requestAnimationFrame(tick);
}
if (!isStill) requestAnimationFrame(tick);

/** Makes the canvas as sharp as the screen. Returns its size in CSS pixels, or null while it is not shown. */
function fit(canvas) {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return null;
  const sharp = min(2, devicePixelRatio || 1);
  if (canvas.width !== round(width * sharp) || canvas.height !== round(height * sharp)) {
    canvas.width = round(width * sharp);
    canvas.height = round(height * sharp);
  }
  canvas.getContext("2d").setTransform(sharp, 0, 0, sharp, 0, 0);
  return { width, height };
}

const styleOf = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const mix = (a, b, share) => `color-mix(in srgb, ${b} ${share * 100}%, ${a})`;
let colorsChanged = 0; // Goes up with every new colour of the page.

function dotColors(isLamp) {
  if (isLamp) return [0.09, 1, 0.7, 0.42, null, 0.24].map((alpha) => (alpha === null ? "#ffc94d" : `rgb(255 255 255 / ${alpha})`));
  const [main, soft, deep, back] = ["--main", "--soft", "--deep", "--page"].map(styleOf);
  return [mix(soft, main, 0.07), deep, main, mix(main, back, 0.5), "#f2a93b", mix(soft, main, 0.13)];
}

/**
 * Shows the scenes on a canvas. A click sends a ripple through the dots and brings the next one; after a
 * while it comes by itself. A lamp scene lies on the colour of the page.
 */
function dotScenes(canvas, { isLamp = false, first = 0 } = {}) {
  const NEXT_SECONDS = 14;
  let shown = first;
  let grid = null;
  let size = null;
  let pitch = 0;
  let colors = null;
  let seen = -1;
  let touch = null;
  let since = null;
  const off = document.createElement("canvas");

  function points(context, spots, color, thickness) {
    context.strokeStyle = color;
    context.lineWidth = pitch * thickness;
    context.lineCap = "round";
    context.beginPath();
    for (const index of spots) {
      const x = (index % grid.width + 0.5) * pitch;
      const y = (trunc(index / grid.width) + 0.5) * pitch;
      context.moveTo(x, y);
      context.lineTo(x + 0.01, y);
    }
    context.stroke();
  }

  function draw(now) {
    const next = fit(canvas);
    if (!next) return;
    if (!size || next.width !== size.width || next.height !== size.height || seen !== colorsChanged) {
      size = next;
      seen = colorsChanged;
      colors = dotColors(isLamp);
      pitch = min(max(size.width / 112, size.height / 58), size.width / 88, size.height / 42, 8);
      grid = new DotGrid(ceil(size.width / pitch), trunc(size.height / pitch));
      off.width = canvas.width;
      off.height = canvas.height;
      const context = off.getContext("2d");
      context.scale(canvas.width / size.width, canvas.height / size.height);
      points(context, grid.dots.keys(), colors[0], 0.4);
    }
    since ??= now;
    if (now - since > NEXT_SECONDS) turn(null, now);
    grid.dots.fill(0);
    grid.sky = shown % 3;
    scenes[shown % scenes.length](grid, now + 0.6);
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, size.width, size.height);
    context.drawImage(off, 0, 0, size.width, size.height);
    const spots = colors.map(() => []);
    const age = touch ? now - touch.time : Infinity;
    grid.dots.forEach((dot, index) => {
      const x = index % grid.width;
      const y = trunc(index / grid.width);
      let color = dot;
      // The new scene fills in dot by dot, while a ring runs away from the pointer.
      if (color && (x * 7 + y * 13) % 23 / 23 > 0.15 + age / 0.6) color = 0;
      if (!color && touch?.x !== undefined && age < 1.3 && abs(hypot(x - touch.x, y - touch.y) - age * 60) < 1.6) color = LIGHT;
      if (color) spots[color].push(index);
    });
    for (let color = 1; color < spots.length; color++) points(context, spots[color], colors[color], 0.86);
  }

  function turn(place, now) {
    shown++;
    since = now;
    touch = { time: now, ...place };
  }

  canvas.addEventListener("click", (event) => {
    if (!pitch) return;
    if (isStill) {
      shown++;
      draw(0);
      return;
    }
    turn({ x: event.offsetX / pitch, y: event.offsetY / pitch }, performance.now() / 1000);
  });
  moving.add(draw);
  if (isStill) new ResizeObserver(() => draw(0)).observe(canvas);
  return { redraw: () => { if (isStill) draw(0); } };
}

/** Quiet squares that drift over the header. */
function drift(canvas) {
  const draw = (time) => {
    const size = fit(canvas);
    if (!size) return;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, size.width, size.height);
    context.fillStyle = "rgb(255 255 255 / .07)";
    each(trunc(size.width / 90) + 1, (i) => {
      const side = 58 * (0.6 + i % 3 * 0.25);
      context.save();
      context.translate((i + 0.5) * 90, size.height * (0.5 + 0.45 * cos(time * 0.25 + i * 1.9)));
      context.rotate((time * (i % 2 ? -5 : 7) + i * 30) * Math.PI / 180);
      context.beginPath();
      context.roundRect(-side / 2, -side / 2, side, side, side / 5);
      context.fill();
      context.restore();
    });
  };
  moving.add(draw);
  if (isStill) new ResizeObserver(() => draw(0)).observe(canvas);
}

const RUNNER_TOP = ["   ##   ", "   ##   ", "  ss    ", "  sss#bb", "  ss  bb", "  ss  bb"];
const RUNNER = [
  ["  ##    ", "  # #   ", " #   #  ", "##   #  ", "      # "],
  ["  ##    ", "  ##    ", "  # #   ", " ## #   ", "    ##  "],
  ["  ##    ", "  ##    ", "  ##    ", "  ##    ", "  ###   "],
  ["  ##    ", "  ##    ", "  # ##  ", " #   #  ", " ##     "],
].map((legs) => [...RUNNER_TOP, ...legs]);

/** Somebody who runs along a bar of dots with a file. [fraction] tells how far, from 0 to 1. */
function runnerBar(canvas, fraction) {
  const ROWS = 14;
  const draw = (time) => {
    const size = fit(canvas);
    if (!size) return;
    const [deep, main, soft] = ["--deep", "--main", "--soft"].map(styleOf);
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, size.width, size.height);
    const pitch = size.height / ROWS;
    const columns = trunc(size.width / pitch);
    const dot = (x, y, color) => {
      context.fillStyle = color;
      context.beginPath();
      context.arc((x + 0.5) * pitch, (y + 0.5) * pitch, pitch * 0.43, 0, TURN);
      context.fill();
    };
    const at = min(1, max(0, fraction())) * (columns - 1);
    for (let x = 0; x < columns; x++) for (const y of [ROWS - 2, ROWS - 1]) {
      dot(x, y, x > at ? soft : sin(x * 0.28 - time * 7) > 0.72 ? "#f8d49d" : "#f2a93b");
    }
    const left = min(max(trunc(at), 4), max(4, columns - 6)) - 3;
    RUNNER[trunc(time * 9) % RUNNER.length].forEach((row, y) => [...row].forEach((sign, x) => {
      const color = { "#": deep, s: main, b: "#f2a93b" }[sign];
      if (color) dot(left + x, y + 1, color);
    }));
  };
  moving.add(draw);
  if (isStill) requestAnimationFrame(() => draw(0));
  return { stop: () => moving.delete(draw), redraw: () => { if (isStill) draw(0); } };
}
