// "I Quit — Love, the Cat" — a cat drawn entirely with code.
// One frozen moment: an orange tabby sits bolt upright ON a laptop keyboard,
// one paw still planted on the keys (pressing them down), the other paw raised
// mid-air in a "halt — I can explain" gesture, wide innocent eyes staring
// straight out at the viewer, ears slightly back, tiny shocked "o" mouth.
// Behind it the laptop screen glows with the crime already committed: a sent
// email — TO: BOSS, SUBJECT: I QUIT, body full of gibberish — with a big green
// "SENT" badge. One keycap is flying off mid-air. The cat resigned its owner
// from their job and denies everything. No image assets, no network: every
// pixel is computed here from shapes, gradients and seeded strokes, then
// written as PNG. Text on the screen is rendered with a tiny 5x7 bitmap font
// built into this file, so it stays legible at thumbnail size.
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

// Which candidate variant to render (edit between runs, then pick by eye).
const VARIANT = 3;

const W = 1024, H = 1024, SS = 2; // 2x supersampling for soft edges
const BW = W * SS, BH = H * SS;
const buf = new Float32Array(BW * BH * 3);

type RGB = [number, number, number];
const hex = (s: string): RGB => [
  parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16),
];
const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t,
];

// Deterministic RNG: the same variant always draws the identical picture.
let seed = 20261217 + VARIANT * 7919;
const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

function blend(x: number, y: number, c: RGB, alpha: number) {
  if (x < 0 || y < 0 || x >= BW || y >= BH || alpha <= 0) return;
  const i = (y * BW + x) * 3, a = Math.min(1, alpha);
  buf[i] = buf[i] * (1 - a) + c[0] * a;
  buf[i + 1] = buf[i + 1] * (1 - a) + c[1] * a;
  buf[i + 2] = buf[i + 2] * (1 - a) + c[2] * a;
}

// Fill an axis-aligned rectangle (1024-space).
function rect(x: number, y: number, w: number, h: number, c: RGB, alpha = 1) {
  const x0 = Math.max(0, Math.floor(x * SS)), x1 = Math.min(BW - 1, Math.ceil((x + w) * SS));
  const y0 = Math.max(0, Math.floor(y * SS)), y1 = Math.min(BH - 1, Math.ceil((y + h) * SS));
  for (let yy = y0; yy <= y1; yy++)
    for (let xx = x0; xx <= x1; xx++) blend(xx, yy, c, alpha);
}

// Fill a polygon (points in 1024-space). Colour may vary with y (0..1 of bbox).
function poly(pts: [number, number][], colour: RGB | ((t: number, x: number, y: number) => RGB), alpha = 1) {
  const P = pts.map(([x, y]) => [x * SS, y * SS] as [number, number]);
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [x, y] of P) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const x0 = Math.max(0, Math.floor(minX)), x1 = Math.min(BW - 1, Math.ceil(maxX));
  const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(BH - 1, Math.ceil(maxY));
  for (let y = y0; y <= y1; y++) {
    const xs: number[] = [];
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if ((yi > y) !== (yj > y)) xs.push(xi + ((y - yi) / (yj - yi)) * (xj - xi));
    }
    xs.sort((a, b) => a - b);
    const t = (y - minY) / Math.max(1, maxY - minY);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(x0, Math.ceil(xs[k])), xb = Math.min(x1, Math.floor(xs[k + 1]));
      for (let x = xa; x <= xb; x++) {
        const c = typeof colour === "function" ? colour(t, x / SS, y / SS) : colour;
        blend(x, y, c, alpha);
      }
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, rot = 0, n = 72): [number, number][] {
  const pts: [number, number][] = [], cr = Math.cos(rot), sr = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
    pts.push([cx + ex * cr - ey * sr, cy + ex * sr + ey * cr]);
  }
  return pts;
}

// Smooth closed blob through anchor points (Catmull-Rom -> cubic bezier).
function blob(anchors: [number, number][], bulge = 0.22): [number, number][] {
  const pts: [number, number][] = [], n = anchors.length;
  for (let i = 0; i < n; i++) {
    const p0 = anchors[(i - 1 + n) % n], p1 = anchors[i], p2 = anchors[(i + 1) % n], p3 = anchors[(i + 2) % n];
    const c1: [number, number] = [p1[0] + (p2[0] - p0[0]) * bulge, p1[1] + (p2[1] - p0[1]) * bulge];
    const c2: [number, number] = [p2[0] - (p3[0] - p1[0]) * bulge, p2[1] - (p3[1] - p1[1]) * bulge];
    for (let s = 0; s < 16; s++) {
      const t = s / 16, u = 1 - t;
      pts.push([
        u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0],
        u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1],
      ]);
    }
  }
  return pts;
}

// Thick stroked path (round caps/joins via stamped discs).
function stroke(path: [number, number][], width: number, colour: RGB, alpha = 1) {
  const r = (width / 2) * SS;
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, ay] = path[i], [bx, by] = path[i + 1];
    const steps = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) * SS / 2));
    for (let s = 0; s <= steps; s++) {
      const cx = (ax + (bx - ax) * (s / steps)) * SS, cy = (ay + (by - ay) * (s / steps)) * SS;
      for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++)
          if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) blend(x, y, colour, alpha);
    }
  }
}
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 40): [number, number][] => {
  const p: [number, number][] = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
  return p;
};
const grad = (top: string, bottom: string) => (t: number) => mix(hex(top), hex(bottom), t);

// Rounded-rectangle outline points.
function rrect(x: number, y: number, w: number, h: number, r: number): [number, number][] {
  const pts: [number, number][] = [];
  const corners: [number, number, number, number][] = [
    [x + w - r, y + r, 0, -Math.PI / 2], [x + w - r, y + h - r, 0, 0],
    [x + r, y + h - r, Math.PI / 2, Math.PI], [x + r, y + r, Math.PI, Math.PI * 1.5],
  ];
  // Walk corners in order: top-right, bottom-right, bottom-left, top-left.
  const seq: [number, number, number, number][] = [
    [x + w - r, y + r, -Math.PI / 2, 0], [x + w - r, y + h - r, 0, Math.PI / 2],
    [x + r, y + h - r, Math.PI / 2, Math.PI], [x + r, y + r, Math.PI, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0, a1] of seq)
    for (let i = 0; i <= 10; i++) {
      const a = a0 + (a1 - a0) * (i / 10);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  void corners;
  return pts;
}

// ---------- tiny 5x7 bitmap font (7 rows of 5 bits) ----------
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11], B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e], D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f], F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f], H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e], J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11], L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11], N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e], P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d], R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e], T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e], V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x15, 0x0a], X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04], Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e], "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f], "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02], "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e], "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e], "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  ":": [0x00, 0x04, 0x00, 0x00, 0x00, 0x04, 0x00], ";": [0x00, 0x04, 0x00, 0x00, 0x04, 0x04, 0x08],
  ".": [0x00, 0x00, 0x00, 0x00, 0x00, 0x04, 0x04], ",": [0x00, 0x00, 0x00, 0x00, 0x04, 0x04, 0x08],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04], "?": [0x0e, 0x11, 0x01, 0x06, 0x04, 0x00, 0x04],
  "@": [0x0e, 0x11, 0x17, 0x15, 0x16, 0x10, 0x0e], "/": [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  "-": [0x00, 0x00, 0x00, 0x0e, 0x00, 0x00, 0x00], " ": [0, 0, 0, 0, 0, 0, 0],
};
function drawText(x: number, y: number, str: string, scale: number, colour: RGB, alpha = 1) {
  let cx = x;
  for (const ch of str.toUpperCase()) {
    const g = FONT[ch] ?? FONT["?"];
    for (let row = 0; row < 7; row++)
      for (let col = 0; col < 5; col++)
        if ((g[row] >> (4 - col)) & 1)
          rect(cx + col * scale, y + row * scale, scale, scale, colour, alpha);
    cx += 6 * scale;
  }
}
const textWidth = (str: string, scale: number) => str.length * 6 * scale - scale;

// ---------- background: dark warm room + teal screen glow ----------
for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
  const px = x / SS, py = y / SS;
  const base = mix(hex("#241610"), hex("#0e0805"), py / BH);
  const dScreen = Math.hypot(px - 512, (py - 300) * 1.15) / 620;
  const glow = Math.max(0, 1 - dScreen);
  const c = mix(base, hex("#1d5c4a"), glow * glow * 0.5);
  const i = (y * BW + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
// warm bokeh dots, low in the room, kept faint and out of the face zone
for (let i = 0; i < 12; i++) {
  const cx = rand() * 1024, cy = 700 + rand() * 260, r = 10 + rand() * 30;
  poly(ellipse(cx, cy, r, r), hex(i % 3 ? "#ffdf9e" : "#ffb066"), 0.03 + rand() * 0.03);
}

// ---------- the laptop screen: the crime, already committed ----------
poly(rrect(64, 40, 896, 540, 26), hex("#0d2b23")); // screen glow halo
poly(rrect(72, 48, 880, 524, 22), hex("#0a1f1a")); // screen face
stroke(rrect(72, 48, 880, 524, 22), 5, hex("#3fe8a8"), 0.75); // glowing bezel edge
// title bar dots + app label
for (let i = 0; i < 3; i++) poly(ellipse(104 + i * 30, 82, 8, 8), hex(["#ff5f57", "#febc2e", "#28c840"][i]));
drawText(210, 68, "MAIL - INBOX", 2, hex("#7fe8c0"), 0.85);
// the email itself
drawText(110, 108, "TO: BOSS@WORK.COM", 4, hex("#8ff5cd"), 0.95);
drawText(110, 164, "SUBJECT: I QUIT", 5, hex("#fff3c4"), 1);
stroke([[110, 216], [914, 216]], 3, hex("#2a7a5e"), 0.8); // divider
drawText(110, 236, "ASDFGHJKL; QWERTYUIOP!!!", 3, hex("#5fe8b0"), 0.9);
drawText(110, 274, "ZXCVBNM", 3, hex("#5fe8b0"), 0.75);
// big green SENT badge (right side, clear of the ears)
poly(rrect(706, 372, 224, 84, 18), hex("#1fae62"));
stroke(rrect(706, 372, 224, 84, 18), 4, hex("#7dffb0"), 0.9);
// white check mark inside the badge
stroke([[730, 414], [748, 432], [782, 392]], 9, hex("#ffffff"));
drawText(796, 392, "SENT", 5, hex("#ffffff"));
drawText(770, 470, "SENT 09:41", 2, hex("#7fe8c0"), 0.85);

// ---------- the keyboard: bottom band, perspective rows ----------
const kbTop = 830, kbBot = 1024;
const kbLeftAt = (y: number) => 84 - 84 * ((y - kbTop) / (kbBot - kbTop));
const kbRightAt = (y: number) => 940 + 84 * ((y - kbTop) / (kbBot - kbTop));
poly([[kbLeftAt(kbTop), kbTop], [kbRightAt(kbTop), kbTop], [1024, kbBot], [0, kbBot]], grad("#3a3a42", "#1c1c22"));
stroke([[kbLeftAt(kbTop), kbTop], [kbRightAt(kbTop), kbTop]], 4, hex("#55555f"), 0.8);
// key rows (top row narrow, bottom row tall — perspective)
const rows = [
  { y: 842, h: 38, n: 13, labels: "QWERTYUIOPASD" },
  { y: 888, h: 40, n: 12, labels: "FGHJKLZXCVBN" },
  { y: 936, h: 42, n: 11, labels: "M,.;/SHIFT" },
  { y: 984, h: 38, n: 1, labels: "" },
];
const planted = { x0: 640, x1: 800, y0: 920, y1: 1010 }; // paw presses these keys down
for (const row of rows) {
  const l = kbLeftAt(row.y) + 10, r = kbRightAt(row.y) - 10;
  const kw = (r - l) / row.n;
  for (let k = 0; k < row.n; k++) {
    const kx0 = l + k * kw + 3, kx1 = l + (k + 1) * kw - 3;
    const ky0 = row.y, ky1 = row.y + row.h;
    const depressed = kx0 < planted.x1 && kx1 > planted.x0 && ky0 < planted.y1 && ky1 > planted.y0;
    const drop = depressed ? 5 : 0;
    const shade = depressed ? hex("#14141a") : hex("#2e2e36");
    poly([[kx0, ky0 + drop], [kx1, ky0 + drop], [kx1 + 2, ky1 + drop], [kx0 - 2, ky1 + drop]], shade);
    if (!depressed) stroke([[kx0 + 4, ky0 + 5], [kx1 - 4, ky0 + 5]], 3, hex("#4d4d58"), 0.7);
    // key legend (one letter per key, from the row label string)
    if (row.labels[k] && !depressed)
      drawText(kx0 + kw / 2 - 6, ky0 + row.h / 2 - 8, row.labels[k], 2, hex("#9a9aa8"), 0.8);
  }
}
// spacebar
poly([[390, 988], [634, 988], [640, 1018], [384, 1018]], hex("#2e2e36"));
stroke([[396, 993], [628, 993]], 3, hex("#4d4d58"), 0.7);

// ---------- the cat: bolt upright, denying everything ----------
// tail curled around the base (behind body)
stroke(arc(512, 950, 250, 84, Math.PI * 1.08, Math.PI * 1.92), 52, hex("#d98a3e"));
stroke(arc(512, 950, 250, 84, Math.PI * 1.08, Math.PI * 1.92), 36, hex("#eda95e"));

// body: upright sitting loaf, haunches wide, chest cream
poly(blob([[512, 690], [676, 740], [716, 850], [690, 950], [512, 978], [334, 950], [308, 850], [348, 740]]),
  grad("#eda95e", "#d98a3e"));
poly(ellipse(512, 830, 132, 120), grad("#fff3df", "#ffe3ba")); // cream chest
// tabby stripes on the body sides
for (const sx of [-1, 1])
  for (let i = 0; i < 3; i++)
    stroke([[512 + sx * (132 + i * 8), 760 + i * 52], [512 + sx * (172 + i * 6), 776 + i * 52]], 11, hex("#c97e3f"), 0.5);

// ears — POINTED triangles, slightly flattened back (the caught look), tips
// angled outward. Round mouse-ears lost the "cat" read in v1.
for (const sx of [-1, 1]) {
  const ex = 512 + sx * 168;
  poly(blob([
    [ex - sx * 6, 408], [ex - sx * 108, 262], [ex - sx * 128, 330],
    [ex - sx * 96, 404], [ex + sx * 52, 410],
  ]), grad("#eda95e", "#d98a3e"));
  poly(blob([
    [ex - sx * 12, 388], [ex - sx * 84, 292], [ex - sx * 96, 336],
    [ex - sx * 74, 384], [ex + sx * 34, 390],
  ]), hex("#e8a0a8"), 0.55); // inner ear
}

// head
poly(blob([[512, 356], [692, 404], [752, 540], [692, 680], [512, 724], [332, 680], [272, 540], [332, 404]]),
  grad("#fbd9a0", "#f2b96e"));
// forehead tabby stripes
for (const [dx, lean] of [[-72, -0.25], [0, 0], [72, 0.25]] as [number, number][])
  stroke([[512 + dx, 388], [512 + dx + lean * 40, 448]], 12, hex("#c97e3f"), 0.55);
// muzzle + cheeks
poly(ellipse(512, 648, 152, 84), grad("#fff6e6", "#ffe9c9"));
for (const sx of [-1, 1]) poly(ellipse(512 + sx * 178, 622, 42, 24, sx * 0.2), hex("#f4b0a0"), 0.45); // blush

// eyes: WIDE and innocent — big round whites, dark pupils looking up-left,
// raised brows. The whole gag lives here.
for (const sx of [-1, 1]) {
  const ex = 512 + sx * 104, ey = 528;
  poly(ellipse(ex, ey, 58, 64), hex("#fffdf6")); // white, wide open
  poly(ellipse(ex - 8, ey + 6, 34, 38), hex("#5a3a1e")); // iris
  poly(ellipse(ex - 12, ey - 2, 17, 21), hex("#140c06")); // pupil, looking up
  poly(ellipse(ex - 24, ey - 18, 13, 14), hex("#ffffff"), 0.95); // highlight
  // raised innocent brow, high above the eye
  stroke(arc(ex, ey - 84, 62, 30, Math.PI * 1.15, Math.PI * 1.85), 8, hex("#a06a34"));
}
// nose + tiny shocked "o" mouth
poly(blob([[488, 612], [536, 612], [526, 644], [512, 652], [498, 644]]), grad("#d96a7a", "#b84a5e"));
poly(ellipse(500, 622, 12, 6, -0.4), hex("#ffffff"), 0.7);
stroke(arc(512, 684, 17, 21, 0, Math.PI * 2, 24), 6, hex("#6a3a22")); // the little "o"
// whiskers
for (const sx of [-1, 1])
  for (let w = -1; w <= 1; w++) {
    const y0 = 640 + w * 16;
    stroke([[512 + sx * 128, y0], [512 + sx * 268, y0 + w * 20]], 4, hex("#fff1dc"), 0.8);
  }

// ---------- paws: one planted (the crime), one raised (the denial) ----------
// forelegs reaching out from the body so the paws sit ON the keyboard, not
// floating on the belly (v1 bug)
stroke([[620, 860], [700, 930]], 46, hex("#e29a4e"));
stroke([[620, 860], [700, 930]], 32, hex("#eda95e"));
stroke([[400, 830], [310, 760]], 42, hex("#e29a4e"));
stroke([[400, 830], [310, 760]], 28, hex("#eda95e"));
// planted paw — big, pressing the keys down, toe beans visible
poly(ellipse(724, 946, 76, 48), grad("#f6c98a", "#eda95e"));
poly(ellipse(724, 960, 54, 28), hex("#fff1dc"));
for (let tIdx = -1; tIdx <= 1; tIdx++)
  stroke([[724 + tIdx * 30, 934], [724 + tIdx * 30, 960]], 4, hex("#c97e3f"), 0.5);
// raised paw — mid-air "halt, I can explain", clear of the body, with motion arcs
poly(ellipse(296, 742, 68, 48, -0.35), grad("#f6c98a", "#eda95e"));
poly(ellipse(288, 754, 46, 26, -0.35), hex("#fff1dc"));
for (let tIdx = -1; tIdx <= 1; tIdx++)
  stroke([[288 + tIdx * 26, 724], [288 + tIdx * 26, 748]], 4, hex("#c97e3f"), 0.5);
stroke(arc(296, 660, 88, 54, -0.6, 0.8), 6, hex("#ffe9b0"), 0.6);
stroke(arc(296, 626, 120, 74, -0.5, 0.7), 6, hex("#ffe9b0"), 0.32);

// ---------- the frozen moment: one keycap flying off ----------
const kc: [number, number][] = [[812, 706], [872, 688], [892, 742], [830, 762]];
poly(kc, hex("#3a3a44"));
stroke([[820, 714], [864, 700]], 3, hex("#5a5a66"), 0.8);
drawText(834, 712, "X", 3, hex("#c9c9d4"), 0.9);
stroke(arc(892, 686, 62, 38, -0.7, 0.6), 6, hex("#ffe9b0"), 0.6);
stroke(arc(906, 660, 88, 52, -0.6, 0.5), 6, hex("#ffe9b0"), 0.32);

// ---------- fur strokes (seeded, kept off the clean face areas) ----------
const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 0.92;
for (let i = 0; i < 380; i++) {
  const onHead = rand() < 0.55;
  const cx = 512, cy = onHead ? 540 : 840;
  const rx = onHead ? 228 : 190, ry = onHead ? 190 : 120;
  const x = cx + (rand() * 2 - 1) * rx, y = cy + (rand() * 2 - 1) * ry;
  if (!inEllipse(x, y, cx, cy, rx, ry)) continue;
  if (onHead && inEllipse(x, y, 512, 648, 158, 90)) continue; // muzzle
  if (onHead && (inEllipse(x, y, 408, 528, 74, 80) || inEllipse(x, y, 616, 528, 74, 80))) continue; // eyes
  if (!onHead && inEllipse(x, y, 512, 830, 136, 122)) continue; // chest
  const len = 8 + rand() * 11, ang = Math.PI / 2 + (rand() - 0.5) * 1.1;
  stroke([[x, y], [x + Math.cos(ang) * len, y + Math.sin(ang) * len]], 2.6,
    hex(rand() < 0.5 ? "#c97e3f" : "#fff1dc"), 0.08 + rand() * 0.09);
}

// ---------- screen glow washing the cat's face + warm rim light + vignette ----------
poly(ellipse(512, 470, 260, 220), hex("#7fe8c0"), 0.1); // teal wash on the face
stroke(arc(512, 560, 252, 222, -0.9, 0.9), 14, hex("#ffd97a"), 0.22); // warm rim, right side
for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
  const dx = x / SS - 512, dy = y / SS - 512;
  const d = Math.hypot(dx, dy) / 724;
  if (d > 0.82) {
    const a = (d - 0.82) * 2.2;
    const i = (y * BW + x) * 3;
    buf[i] = buf[i] * (1 - a); buf[i + 1] = buf[i + 1] * (1 - a); buf[i + 2] = buf[i + 2] * (1 - a);
  }
}

// ---------- downsample + PNG encode ----------
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0; // filter: none
  for (let x = 0; x < W; x++) {
    for (let ch = 0; ch < 3; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++)
        sum += buf[((y * SS + dy) * BW + x * SS + dx) * 3 + ch];
      raw[y * (1 + W * 3) + 1 + x * 3 + ch] = Math.round(sum / (SS * SS));
    }
  }
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c; }
const crc32 = (b: Buffer) => {
  let c = 0xffffffff;
  for (const byte of b) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolour
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || process.env.OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`wrote ${join(outDir, "entry.png")} (${W}x${H}, ${png.length} bytes)`);
