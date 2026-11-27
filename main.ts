// news-image-20261126 — front page of 26 November 2026 world news.
// Draws a 1024x1024 PNG in pure Node (standard library only): a hand-rolled
// rasteriser + 5x7 bitmap font + a from-scratch PNG encoder (zlib + CRC32).
// Deterministic: no clock, no randomness, no network. Two runs must be
// byte-identical.

import { writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

// ---------------------------------------------------------------- PNG ----

const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width: number, height: number, rgb: Uint8Array): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type 2 = RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0; // filter: none
    Buffer.from(rgb.buffer, rgb.byteOffset + y * width * 3, width * 3).copy(
      raw,
      y * (1 + width * 3) + 1,
    );
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------- font ------
// 5x7 bitmap font, uppercase only. Each glyph is 7 rows of 5 bits.
const GLYPHS: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
};

type RGB = [number, number, number];

// ----------------------------------------------------------- raster ------

class Canvas {
  readonly w = 1024;
  readonly h = 1024;
  readonly px = new Uint8Array(1024 * 1024 * 3);

  constructor() {
    this.fillAll(247, 243, 234); // paper
  }

  fillAll(r: number, g: number, b: number): void {
    for (let i = 0; i < this.px.length; i += 3) {
      this.px[i] = r;
      this.px[i + 1] = g;
      this.px[i + 2] = b;
    }
  }

  set(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 3;
    this.px[i] = c[0];
    this.px[i + 1] = c[1];
    this.px[i + 2] = c[2];
  }

  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(this.w, x + w);
    const y1 = Math.min(this.h, y + h);
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) this.set(xx, yy, c);
    }
  }

  hline(x0: number, x1: number, y: number, c: RGB): void {
    if (y < 0 || y >= this.h) return;
    const a = Math.max(0, Math.min(x0, x1));
    const b = Math.min(this.w - 1, Math.max(x0, x1));
    for (let x = a; x <= b; x++) this.set(x, y, c);
  }

  line(x0: number, y0: number, x1: number, y1: number, c: RGB, thick = 1): void {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (let guard = 0; guard < 4096; guard++) {
      for (let ty = 0; ty < thick; ty++)
        for (let tx = 0; tx < thick; tx++) this.set(x + tx, y + ty, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }

  circle(cx: number, cy: number, rad: number, c: RGB): void {
    for (let y = -rad; y <= rad; y++) {
      const half = Math.floor(Math.sqrt(rad * rad - y * y));
      for (let x = -half; x <= half; x++) this.set(cx + x, cy + y, c);
    }
  }

  // Filled triangle by scanline edge walk.
  triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
    const pts = [
      [x0, y0],
      [x1, y1],
      [x2, y2],
    ].sort((a, b) => a[1] - b[1]);
    const [ax, ay] = pts[0];
    const [bx, by] = pts[1];
    const [cx, cy] = pts[2];
    const interp = (xa: number, ya: number, xb: number, yb: number, y: number): number =>
      yb === ya ? xa : xa + ((xb - xa) * (y - ya)) / (yb - ya);
    for (let y = Math.max(0, ay); y <= Math.min(this.h - 1, cy); y++) {
      let xa: number;
      let xb: number;
      if (y < by) {
        xa = interp(ax, ay, bx, by, y);
        xb = interp(ax, ay, cx, cy, y);
      } else {
        xa = interp(bx, by, cx, cy, y);
        xb = interp(ax, ay, cx, cy, y);
      }
      this.hline(Math.round(Math.min(xa, xb)), Math.round(Math.max(xa, xb)), y, c);
    }
  }

  textWidth(s: string, scale: number): number {
    return s.length * 6 * scale - scale;
  }

  text(s: string, x: number, y: number, scale: number, c: RGB): void {
    let cx = x;
    for (const ch of s.toUpperCase()) {
      const g = GLYPHS[ch] ?? GLYPHS[" "];
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 5; col++) {
          if (g[row][col] === "1") {
            for (let sy = 0; sy < scale; sy++)
              for (let sx = 0; sx < scale; sx++)
                this.set(cx + col * scale + sx, y + row * scale + sy, c);
          }
        }
      }
      cx += 6 * scale;
    }
  }

  textCentred(s: string, cx: number, y: number, scale: number, c: RGB): void {
    this.text(s, cx - Math.floor(this.textWidth(s, scale) / 2), y, scale, c);
  }

  // Greedy word wrap into lines no wider than maxW pixels.
  wrap(s: string, maxW: number, scale: number): string[] {
    const words = s.split(" ");
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const next = cur ? cur + " " + w : w;
      if (this.textWidth(next, scale) <= maxW) {
        cur = next;
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }
}

// ------------------------------------------------------------ icons ------
// Small pictograms drawn from primitives, one per story.

function iconFlame(cv: Canvas, x: number, y: number): void {
  const orange: RGB = [232, 93, 4];
  const red: RGB = [200, 29, 37];
  const yellow: RGB = [255, 183, 3];
  const dark: RGB = [60, 50, 45];
  // road
  cv.rect(x, y + 150, 190, 14, dark);
  cv.rect(x + 20, y + 156, 30, 3, [255, 255, 255]);
  cv.rect(x + 80, y + 156, 30, 3, [255, 255, 255]);
  cv.rect(x + 140, y + 156, 30, 3, [255, 255, 255]);
  // tanker truck
  cv.rect(x + 18, y + 108, 118, 42, [120, 130, 140]);
  cv.rect(x + 136, y + 118, 40, 32, [70, 90, 110]);
  cv.rect(x + 142, y + 122, 26, 18, [180, 220, 235]);
  cv.circle(x + 45, y + 152, 12, [30, 30, 30]);
  cv.circle(x + 45, y + 152, 5, [200, 200, 200]);
  cv.circle(x + 145, y + 152, 12, [30, 30, 30]);
  cv.circle(x + 145, y + 152, 5, [200, 200, 200]);
  // flame above the tanker
  cv.triangle(x + 55, y + 105, x + 95, y + 105, x + 75, y + 30, orange);
  cv.triangle(x + 45, y + 105, x + 75, y + 105, x + 58, y + 55, red);
  cv.triangle(x + 80, y + 105, x + 110, y + 105, x + 96, y + 60, red);
  cv.circle(x + 75, y + 88, 13, yellow);
}

function iconPort(cv: Canvas, x: number, y: number): void {
  const sea: RGB = [30, 90, 140];
  const hull: RGB = [120, 40, 30];
  const smoke: RGB = [90, 90, 90];
  const burst: RGB = [255, 170, 0];
  // sea
  cv.rect(x, y + 140, 190, 24, sea);
  cv.rect(x, y + 140, 190, 4, [120, 190, 230]);
  // ship hull + containers
  cv.rect(x + 25, y + 118, 140, 24, hull);
  cv.triangle(x + 25, y + 118, x + 165, y + 118, x + 150, y + 142, hull);
  cv.rect(x + 40, y + 92, 34, 26, [200, 60, 40]);
  cv.rect(x + 78, y + 92, 34, 26, [40, 120, 80]);
  cv.rect(x + 116, y + 92, 34, 26, [220, 160, 40]);
  // explosion starburst above the ship
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const ex = Math.round(x + 95 + Math.cos(a) * 34);
    const ey = Math.round(y + 52 + Math.sin(a) * 34);
    cv.line(x + 95, y + 52, ex, ey, burst, 4);
  }
  cv.circle(x + 95, y + 52, 14, burst);
  cv.circle(x + 95, y + 52, 7, [255, 230, 120]);
  // smoke
  cv.circle(x + 60, y + 70, 12, smoke);
  cv.circle(x + 130, y + 66, 10, smoke);
}

function iconStorm(cv: Canvas, x: number, y: number): void {
  const cloud: RGB = [70, 80, 95];
  const rain: RGB = [60, 120, 200];
  const bolt: RGB = [255, 200, 0];
  // cloud
  cv.circle(x + 60, y + 70, 34, cloud);
  cv.circle(x + 105, y + 58, 38, cloud);
  cv.circle(x + 140, y + 76, 30, cloud);
  cv.rect(x + 30, y + 66, 140, 30, cloud);
  // rain
  for (let k = 0; k < 5; k++) {
    const rx = x + 40 + k * 28;
    cv.line(rx, y + 108, rx - 8, y + 140, rain, 4);
  }
  // lightning bolt
  cv.triangle(x + 118, y + 96, x + 140, y + 96, x + 124, y + 128, bolt);
  cv.triangle(x + 124, y + 128, x + 138, y + 128, x + 118, y + 158, bolt);
  // postponed parade balloon, deflated on the ground
  cv.circle(x + 45, y + 152, 14, [200, 60, 80]);
  cv.line(x + 45, y + 152, x + 45, y + 128, [120, 40, 50], 2);
}

function iconTrade(cv: Canvas, x: number, y: number): void {
  // rising chart arrow
  const ink: RGB = [30, 60, 110];
  const green: RGB = [30, 140, 70];
  cv.line(x + 25, y + 140, x + 70, y + 105, ink, 5);
  cv.line(x + 70, y + 105, x + 110, y + 118, ink, 5);
  cv.line(x + 110, y + 118, x + 165, y + 62, green, 6);
  cv.triangle(x + 165, y + 62, x + 138, y + 62, x + 165, y + 88, green);
  // Japan flag
  cv.rect(x + 25, y + 30, 56, 36, [255, 255, 255]);
  cv.circle(x + 53, y + 48, 11, [190, 0, 40]);
  // US flag, simplified stripes
  cv.rect(x + 105, y + 30, 60, 36, [255, 255, 255]);
  for (let s = 0; s < 4; s++) cv.rect(x + 105, y + 30 + s * 9, 60, 5, [180, 30, 40]);
  cv.rect(x + 105, y + 30, 26, 20, [30, 50, 110]);
}

function iconDrone(cv: Canvas, x: number, y: number): void {
  const body: RGB = [50, 55, 65];
  const rotor: RGB = [150, 160, 170];
  const burst: RGB = [255, 140, 0];
  // arms
  cv.line(x + 45, y + 60, x + 145, y + 130, body, 5);
  cv.line(x + 145, y + 60, x + 45, y + 130, body, 5);
  // rotors
  cv.circle(x + 45, y + 60, 16, rotor);
  cv.circle(x + 145, y + 60, 16, rotor);
  cv.circle(x + 45, y + 130, 16, rotor);
  cv.circle(x + 145, y + 130, 16, rotor);
  // body
  cv.rect(x + 78, y + 78, 34, 34, body);
  cv.circle(x + 95, y + 95, 8, [255, 60, 60]);
  // blast below
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + 0.3;
    const ex = Math.round(x + 95 + Math.cos(a) * 26);
    const ey = Math.round(y + 158 + Math.sin(a) * 14);
    cv.line(x + 95, y + 158, ex, ey, burst, 3);
  }
  cv.circle(x + 95, y + 158, 9, burst);
}

function iconColumns(cv: Canvas, x: number, y: number): void {
  const stone: RGB = [150, 140, 120];
  const dark: RGB = [90, 80, 65];
  // pediment + dome
  cv.triangle(x + 15, y + 55, x + 175, y + 55, x + 95, y + 18, stone);
  cv.circle(x + 95, y + 22, 12, stone);
  cv.rect(x + 15, y + 55, 160, 10, dark);
  // columns
  for (let k = 0; k < 4; k++) {
    const cx = x + 28 + k * 42;
    cv.rect(cx, y + 65, 14, 78, stone);
    cv.rect(cx - 3, y + 65, 20, 6, dark);
    cv.rect(cx - 3, y + 137, 20, 6, dark);
  }
  // base
  cv.rect(x + 15, y + 143, 160, 10, dark);
  cv.rect(x + 8, y + 153, 174, 8, stone);
}

// -------------------------------------------------------- composition ----

const NAVY: RGB = [20, 33, 61];
const GOLD: RGB = [212, 175, 55];
const INK: RGB = [25, 25, 25];
const PAPER: RGB = [247, 243, 234];
const WHITE: RGB = [255, 255, 255];
const RED: RGB = [178, 34, 34];

interface Story {
  kicker: string;
  headline: string;
  body: string;
  accent: RGB;
  icon: (cv: Canvas, x: number, y: number) => void;
}

const STORIES: Story[] = [
  {
    kicker: "EGYPT",
    headline: "FIRE ON CAIRO RING ROAD KILLS 31",
    body: "A FUEL TANKER OVERTURNED AND CAUGHT FIRE ON THE CROWDED HIGHWAY. 21 INJURED. THE HEALTH MINISTER VISITED THE WOUNDED IN GIZA HOSPITALS.",
    accent: [200, 60, 20],
    icon: iconFlame,
  },
  {
    kicker: "MIDDLE EAST",
    headline: "HOUTHIS STRIKE SAUDI PORT",
    body: "A PROJECTILE HIT JIZAN PORT ON THE RED SEA. THE COALITION INTERCEPTED A DRONE NEAR JEDDAH AND MISSILES OVER RIYADH.",
    accent: [120, 40, 30],
    icon: iconPort,
  },
  {
    kicker: "UNITED STATES",
    headline: "STORM STOPS THE PARADE",
    body: "MACY'S THANKSGIVING PARADE POSTPONED FOR THE FIRST TIME EVER. 800,000 HOMES WITHOUT POWER. 2,200 FLIGHTS DISRUPTED.",
    accent: [30, 70, 120],
    icon: iconStorm,
  },
  {
    kicker: "TRADE",
    headline: "TRUMP ANNOUNCES JAPAN DEAL",
    body: "A NEW TRADE DEAL WITH TOKYO. THE NIKKEI LED AN ASIAN RALLY AFTER THE ANNOUNCEMENT.",
    accent: [30, 110, 60],
    icon: iconTrade,
  },
  {
    kicker: "KUWAIT",
    headline: "DRONE ATTACK KILLS TWO IN KUWAIT",
    body: "AN IRANIAN DRONE KILLED TWO ITALIAN TECHNICIANS SERVICING AIR-DEFENCE EQUIPMENT.",
    accent: [140, 40, 90],
    icon: iconDrone,
  },
  {
    kicker: "INDIA",
    headline: "INDIA MARKS 77TH CONSTITUTION DAY",
    body: "THE SUPREME COURT GAVE RAHUL GANDHI RELIEF IN THE ASSETS CASE AS THE BJP AND CONGRESS CLASHED OVER THE CONSTITUTION.",
    accent: [150, 110, 20],
    icon: iconColumns,
  },
];

function drawMasthead(cv: Canvas): void {
  cv.rect(0, 0, 1024, 112, NAVY);
  cv.rect(0, 112, 1024, 4, GOLD);
  cv.textCentred("THE WORLD TODAY", 512, 16, 5, WHITE);
  cv.textCentred("THURSDAY 26 NOVEMBER 2026", 512, 62, 3, GOLD);
  cv.textCentred("SIX STORIES THAT SHAPED THE DAY", 512, 90, 2, [200, 205, 220]);
}

function drawLead(cv: Canvas, s: Story): void {
  const x = 16;
  const y = 128;
  const w = 992;
  const h = 296;
  cv.rect(x, y, w, h, WHITE);
  cv.rect(x, y, w, 6, s.accent);
  cv.rect(x, y, 6, h, s.accent);
  // icon on the left
  s.icon(cv, x + 24, y + 52);
  // kicker + headline + body on the right
  const tx = x + 250;
  cv.text(s.kicker, tx, y + 26, 2, s.accent);
  const headLines = cv.wrap(s.headline, w - 290, 3);
  let hy = y + 58;
  for (const ln of headLines) {
    cv.text(ln, tx, hy, 3, INK);
    hy += 26;
  }
  const bodyLines = cv.wrap(s.body, w - 290, 2);
  let by = hy + 14;
  for (const ln of bodyLines) {
    cv.text(ln, tx, by, 2, [70, 70, 70]);
    by += 20;
  }
}

function drawPanel(cv: Canvas, s: Story, x: number, y: number, w: number, h: number): void {
  cv.rect(x, y, w, h, WHITE);
  cv.rect(x, y, w, 5, s.accent);
  // icon on the left, text on the right
  s.icon(cv, x + 12, y + 36);
  const tx = x + 214;
  const tw = w - 214 - 16;
  cv.text(s.kicker, tx, y + 18, 2, s.accent);
  const headLines = cv.wrap(s.headline, tw, 3);
  let hy = y + 46;
  for (const ln of headLines) {
    cv.text(ln, tx, hy, 3, INK);
    hy += 26;
  }
  const bodyLines = cv.wrap(s.body, tw, 2);
  let by = hy + 10;
  for (const ln of bodyLines) {
    cv.text(ln, tx, by, 2, [70, 70, 70]);
    by += 20;
  }
  void h;
}

function drawBottomStrip(cv: Canvas, s: Story): void {
  const x = 16;
  const y = 934;
  const w = 992;
  const h = 74;
  cv.rect(x, y, w, h, NAVY);
  cv.rect(x, y, w, 4, s.accent);
  cv.text(s.kicker + "  —  ", x + 24, y + 26, 2, GOLD);
  const after = x + 24 + cv.textWidth(s.kicker + "  —  ", 2);
  const lines = cv.wrap(s.headline + "  " + s.body, w - (after - x) - 24, 2);
  let ly = y + 12;
  for (const ln of lines.slice(0, 3)) {
    cv.text(ln, after, ly, 2, WHITE);
    ly += 20;
  }
  void h;
}

function buildFrontPage(): Canvas {
  const cv = new Canvas();
  drawMasthead(cv);
  drawLead(cv, STORIES[0]);
  // 2x2 grid for stories 2-5
  const gx = 16;
  const gy = 436;
  const gw = 488;
  const gh = 238;
  const gap = 16;
  drawPanel(cv, STORIES[1], gx, gy, gw, gh);
  drawPanel(cv, STORIES[2], gx + gw + gap, gy, gw, gh);
  drawPanel(cv, STORIES[3], gx, gy + gh + gap, gw, gh);
  drawPanel(cv, STORIES[4], gx + gw + gap, gy + gh + gap, gw, gh);
  drawBottomStrip(cv, STORIES[5]);
  return cv;
}

// Validate the encoded PNG before writing: correct signature, the size the
// gate allows, and the exact dimensions the front page was drawn at.
function validatePng(png: Buffer): void {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < sig.length; i++) {
    if (png[i] !== sig[i]) throw new Error("bad PNG signature");
  }
  if (png.length > 1048576) throw new Error("PNG over 1 MiB: " + png.length);
  const w = png.readUInt32BE(16);
  const h = png.readUInt32BE(20);
  if (w !== 1024 || h !== 1024) throw new Error("bad PNG size " + w + "x" + h);
}

// ---------------------------------------------------------------- main ---

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  // Clear only the output dir's children — never the dir itself (it may be
  // a bind mount on the grader; removing it throws EBUSY).
  if (existsSync(outDir)) {
    for (const child of readdirSync(outDir)) {
      rmSync(join(outDir, child), { recursive: true, force: true });
    }
  }
  const cv = buildFrontPage();
  const png = encodePng(cv.w, cv.h, cv.px);
  validatePng(png);
  writeFileSync(join(outDir, "entry.png"), png);
}

main();
