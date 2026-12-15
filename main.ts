// Deny Everything: The Golden Retriever Sofa Cushion Contest
// Deterministic procedural editorial cartoon -> /output/entry.png (1024x1024).
// Node standard library only: no network, no clock, seeded pseudo-randomness.
//
// The gag, in one glance: a golden retriever sits bolt-upright and proud
// in the crater of a sofa cushion that has plainly just exploded, one paw
// raised in a "stop, wasn't me" gesture, eyes slid sideways, a wig of
// white stuffing on its head, a scrap of cushion fabric still caught at
// the corner of its mouth, and fluff absolutely everywhere. Its speech
// bubble completes the denial: "IT EXPLODED. I SAT ON IT. YOU'RE WELCOME."
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024, H = 1024;
const px = new Uint8ClampedArray(W * H * 4);
type RGB = [number, number, number];
const C = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v;

function blend(x: number, y: number, col: RGB, a: number) {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 4, ia = 1 - a;
  px[i] = col[0] * a + px[i] * ia;
  px[i + 1] = col[1] * a + px[i + 1] * ia;
  px[i + 2] = col[2] * a + px[i + 2] * ia;
  px[i + 3] = 255;
}

// Signed-distance rasteriser: bold editorial shapes with confident outlines.
type Fill = RGB | [RGB, RGB];
interface Opt { a?: number; stroke?: RGB; sw?: number; gradY?: [number, number]; }
function paint(bbox: [number, number, number, number], sdf: (x: number, y: number) => number, fill: Fill, o: Opt = {}) {
  const [x0, y0, x1, y1] = bbox.map(Math.floor) as [number, number, number, number];
  const alpha = o.a ?? 1, sw = o.sw ?? 0;
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++)
    for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
      const d = sdf(x + 0.5, y + 0.5);
      const cov = clamp01(0.5 - d);
      if (cov <= 0) continue;
      let col: RGB;
      if (Array.isArray(fill[0])) {
        const [gy0, gy1] = o.gradY ?? [y0, y1];
        col = mix(fill[0] as RGB, fill[1] as RGB, clamp01((y - gy0) / Math.max(1, gy1 - gy0)));
      } else col = fill as RGB;
      if (o.stroke && d > -sw) col = o.stroke;
      blend(x, y, col, cov * alpha);
    }
}
const ell = (cx: number, cy: number, rx: number, ry: number, rot = 0) => ({
  bbox: (() => { const ex = Math.hypot(rx * Math.cos(rot), ry * Math.sin(rot)) + 2, ey = Math.hypot(rx * Math.sin(rot), ry * Math.cos(rot)) + 2; return [cx - ex, cy - ey, cx + ex, cy + ey] as [number, number, number, number]; })(),
  sdf: (x: number, y: number) => {
    const dx = x - cx, dy = y - cy, cs = Math.cos(rot), sn = Math.sin(rot);
    const u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry;
    return (Math.hypot(u, v) - 1) * Math.min(rx, ry);
  },
});
const rrect = (x: number, y: number, w: number, h: number, r: number) => ({
  bbox: [x - 2, y - 2, x + w + 2, y + h + 2] as [number, number, number, number],
  sdf: (pxx: number, pyy: number) => {
    const qx = Math.abs(pxx - (x + w / 2)) - (w / 2 - r);
    const qy = Math.abs(pyy - (y + h / 2)) - (h / 2 - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  },
});
function segDist(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
  const t = clamp01(((x - ax) * dx + (y - ay) * dy) / L);
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
}
const capsule = (ax: number, ay: number, bx: number, by: number, r: number) => ({
  bbox: [Math.min(ax, bx) - r - 2, Math.min(ay, by) - r - 2, Math.max(ax, bx) + r + 2, Math.max(ay, by) + r + 2] as [number, number, number, number],
  sdf: (x: number, y: number) => segDist(x, y, ax, ay, bx, by) - r,
});
type Pt = [number, number];
const poly = (pts: Pt[]) => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return {
    bbox: [Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) + 2, Math.max(...ys) + 2] as [number, number, number, number],
    sdf: (x: number, y: number) => {
      let inside = false, d = 1e9;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        d = Math.min(d, segDist(x, y, xi, yi, xj, yj));
      }
      return inside ? -d : d;
    },
  };
};
// Smooth closed blob through control points (Catmull-Rom).
function blob(pts: Pt[], seg = 12): Pt[] {
  const out: Pt[] = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let s = 0; s < seg; s++) {
      const t = s / seg, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)) as Pt);
    }
  }
  return out;
}
function draw(s: { bbox: [number, number, number, number]; sdf: (x: number, y: number) => number }, fill: Fill, o: Opt = {}) {
  paint(s.bbox, s.sdf, fill, o);
}
function line(pts: Pt[], r: number, fill: Fill, o: Opt = {}) {
  for (let i = 0; i + 1 < pts.length; i++) draw(capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r), fill, o);
}
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, r: number, fill: Fill, o: Opt = {}) {
  const pts: Pt[] = [];
  for (let i = 0; i <= 28; i++) { const a = a0 + (a1 - a0) * i / 28; pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
  line(pts, r, fill, o);
}
// Seeded RNG for fluff speckles (deterministic).
let seed = 20261215;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

// Tiny 5x7 bitmap font for the speech bubble.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "01010", "00100", "00100", "00100", "01010", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};
function text(s: string, cx: number, y: number, scale: number, col: RGB) {
  const w = s.length * 6 * scale - scale;
  let x = cx - w / 2;
  for (const ch of s) {
    const g = FONT[ch] ?? FONT[" "];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++)
      if (g[r][c] === "1") draw(rrect(x + c * scale, y + r * scale, scale + 0.6, scale + 0.6, scale * 0.3), col);
    x += 6 * scale;
  }
}

// Palette: limited and punchy — cream wall, teal sofa, golden dog, red accents.
const INK = C("#21323a");          // outline ink
const WALL = C("#f6e3bd"), WALL2 = C("#eecf9b");
const SOFA = C("#17807a"), SOFA_D = C("#0f5f5c"), SOFA_L = C("#2a9d94");
const GOLD = C("#eda93c"), GOLD_D = C("#c67c22"), GOLD_L = C("#ffc95e");
const CREAM = C("#fff1d6"), FLUFF = C("#ffffff"), FLUFF_SH = C("#c9d8e2");
const RED = C("#d84a3a");

// One puff of stuffing: overlapping circles, pale blue-grey outline so it
// reads against both the cream wall and the teal sofa.
function puff(cx: number, cy: number, r: number, a = 1) {
  const lobes: [number, number, number][] = [
    [0, 0, 1], [-0.62, 0.22, 0.66], [0.62, 0.2, 0.7], [-0.3, -0.42, 0.62], [0.34, -0.4, 0.66], [0, 0.42, 0.72],
  ];
  for (const [dx, dy, s] of lobes) draw(ell(cx + dx * r, cy + dy * r, r * s, r * s * 0.82), FLUFF, { a, stroke: FLUFF_SH, sw: Math.max(2, r * 0.07) });
  draw(ell(cx - r * 0.25, cy - r * 0.3, r * 0.42, r * 0.26, -0.4), C("#ffffff"), { a: a * 0.9 });
  arc(cx + r * 0.18, cy + r * 0.28, r * 0.4, r * 0.24, Math.PI * 0.15, Math.PI * 0.8, Math.max(2, r * 0.055), FLUFF_SH, { a: a * 0.85 });
}

// ---------- room ----------
draw(rrect(-4, -4, W + 8, H + 8, 0), [WALL, WALL2], { gradY: [0, 800] });
draw(ell(512, 430, 470, 420), C("#fff6dc"), { a: 0.5 }); // halo behind the hero
// floor + rug
draw(rrect(-4, 806, W + 8, 222, 0), [C("#c98a52"), C("#a96f3d")], { gradY: [806, 1024] });
for (let y = 856; y < 1024; y += 54) line([[0, y], [W, y]], 3, C("#8a5a30"), { a: 0.5 });
draw(ell(512, 934, 430, 82), RED, { stroke: C("#a83426"), sw: 6 });
draw(ell(512, 934, 372, 62), C("#e8eef2"), { a: 0.28 });
draw(ell(512, 934, 300, 46), RED, { a: 0.55 });

// crooked picture (left): knocked askew by the blast; a bone, of course
draw(poly([[92, 108], [286, 82], [300, 252], [106, 278]]), C("#8a5636"), { stroke: INK, sw: 5 });
draw(poly([[112, 124], [270, 102], [280, 236], [122, 258]]), C("#fdf3da"));
// a framed paw print, the household's only art
draw(ell(196, 196, 34, 27, -0.15), C("#c9a86f"));
for (const [bx, by] of [[152, 158], [188, 142], [226, 146], [252, 170]] as const)
  draw(ell(bx, by, 15, 20, (bx - 196) * 0.008), C("#c9a86f"));
puff(292, 96, 26); // fluff landed on the frame corner

// ---------- sofa (back + intact side cushions) ----------
draw(ell(512, 838, 452, 40), C("#6e4525"), { a: 0.35 }); // shadow
draw(rrect(96, 372, 832, 330, 64), [SOFA_L, SOFA], { gradY: [372, 702], stroke: INK, sw: 7 });
// back cushions: left and right intact, middle one slumped behind the dog
for (const cx of [252, 772]) {
  draw(rrect(cx - 128, 398, 256, 236, 44), [SOFA_L, SOFA], { gradY: [398, 634], stroke: SOFA_D, sw: 6 });
  draw(ell(cx, 516, 13, 13), SOFA_D); // button
  arc(cx, 516, 62, 52, Math.PI * 0.2, Math.PI * 0.8, 4, SOFA_D, { a: 0.55 });
}
draw(rrect(384, 410, 256, 224, 44), SOFA_D, { a: 0.9, stroke: INK, sw: 5 }); // middle back cushion, in shadow behind dog
// seat base + front rail
draw(rrect(96, 640, 832, 176, 48), [SOFA, SOFA_D], { gradY: [640, 816], stroke: INK, sw: 7 });
// intact seat cushions left/right
for (const cx of [252, 772]) {
  draw(rrect(cx - 130, 624, 260, 104, 36), [SOFA_L, SOFA], { gradY: [624, 728], stroke: INK, sw: 6 });
  line([[cx - 104, 700], [cx + 104, 700]], 4, SOFA_D, { a: 0.7 }); // seam
}
puff(238, 632, 44); puff(788, 626, 50); // fluff drifts on the innocent cushions

// ---------- the explosion: stuffing erupting behind the dog ----------
for (const [cx, cy, r] of [
  [512, 300, 118], [356, 360, 92], [668, 356, 96], [300, 486, 84], [724, 482, 88],
  [404, 238, 76], [622, 232, 80], [512, 196, 70],
] as const) puff(cx, cy, r);
// burst lines radiating from the crater (editorial energy)
for (const [x0, y0, x1, y1] of [
  [322, 292, 272, 240], [272, 440, 204, 424], [752, 436, 822, 416], [398, 188, 362, 130],
] as const) line([[x0, y0], [x1, y1]], 6, INK, { a: 0.55 });

// ---------- the dog: proud, upright, denying everything ----------
// feathery retriever tail sweeping out low on the right, wagging hard
arc(806, 600, 70, 88, Math.PI * 1.3, Math.PI * 1.82, 6, INK, { a: 0.42 }); // wag motion
line([[648, 718], [740, 696], [806, 624], [828, 578]], 33, GOLD);
for (const [tx, ty, tr, ta] of [
  [660, 714, 36, 0.2], [712, 700, 40, 0.45], [762, 670, 42, 0.7], [802, 628, 40, 0.95], [826, 582, 34, 1.15],
] as const) draw(ell(tx, ty, tr, tr * 0.62, -ta), GOLD);
line([[676, 726], [752, 702], [812, 640]], 13, CREAM, { a: 0.55 }); // pale feathering underside
line([[690, 700], [764, 668], [818, 600]], 9, GOLD_L, { a: 0.8 });
puff(838, 566, 26); // fluff stuck to the tail tip

// haunches + splayed hind paws
draw(ell(404, 688, 104, 96, 0.35), GOLD, { stroke: GOLD_D, sw: 5 });
draw(ell(620, 688, 104, 96, -0.35), GOLD, { stroke: GOLD_D, sw: 5 });
for (const s of [-1, 1]) {
  draw(ell(512 + s * 168, 772, 66, 34, s * 0.18), GOLD_L, { stroke: GOLD_D, sw: 5 });
  for (let t = -1; t <= 1; t++) line([[512 + s * 168 + t * 26, 752], [512 + s * 168 + t * 30, 776]], 5, GOLD_D, { a: 0.8 });
}
// torso, chest out
draw(poly(blob([[512, 402], [618, 470], [646, 620], [604, 736], [512, 762], [420, 736], [378, 620], [406, 470]], 10)),
  [GOLD_L, GOLD], { gradY: [402, 762], stroke: GOLD_D, sw: 6 });
// cream chest ruff, zig-zag fluffy edge
draw(poly([
  [512, 448], [588, 502], [552, 528], [592, 578], [552, 604], [582, 656], [536, 684],
  [552, 724], [512, 748], [472, 724], [488, 684], [442, 656], [472, 604], [432, 578],
  [472, 528], [436, 502],
]), CREAM, { a: 0.97 });
// straight front leg (right), planted like a statue, outlined against the torso
line([[596, 560], [610, 724]], 37, GOLD);
line([[566, 566], [578, 720]], 6, GOLD_D, { a: 0.85 });
line([[628, 566], [642, 716]], 6, GOLD_D, { a: 0.85 });
draw(ell(614, 742, 52, 30), GOLD_L, { stroke: GOLD_D, sw: 5 });
for (let t = -1; t <= 1; t++) line([[614 + t * 24, 724], [614 + t * 27, 748]], 5, GOLD_D, { a: 0.8 });
// raised front paw (left): the universal "stop — wasn't me", clear of the ear
line([[438, 540], [316, 452]], 36, GOLD);
line([[438, 540], [316, 452]], 36, GOLD, { a: 0 });
arc(376, 496, 62, 62, Math.PI * 0.95, Math.PI * 1.55, 5, GOLD_D, { a: 0.7 });
draw(ell(282, 410, 56, 64, -0.25), GOLD_L, { stroke: GOLD_D, sw: 6 }); // paw facing viewer
draw(ell(282, 440, 31, 25, -0.2), C("#8a5a44"));                        // main pad
for (const [tx, ty] of [[246, 380], [282, 364], [316, 380]] as const)
  draw(ell(tx, ty, 14, 18, (tx - 282) * 0.01), C("#8a5a44"));           // toe beans
puff(252, 478, 24); // fluff on the raised wrist

// red collar + tag (the one respectable thing left)
arc(512, 446, 100, 62, Math.PI * 0.14, Math.PI * 0.86, 19, RED);
draw(ell(512, 514, 20, 20), C("#ffd76e"), { stroke: C("#b8860b"), sw: 4 });
draw(ell(512, 514, 8, 8), C("#fff3c4"));

// ears: long, darker, flopped — one with fluff in it
draw(poly(blob([[414, 262], [348, 300], [338, 430], [384, 512], [436, 478], [442, 350]], 9)),
  [GOLD_D, C("#a8641c")], { gradY: [262, 512], stroke: C("#8a5414"), sw: 5 });
draw(poly(blob([[610, 262], [676, 300], [686, 430], [640, 512], [588, 478], [582, 350]], 9)),
  [GOLD_D, C("#a8641c")], { gradY: [262, 512], stroke: C("#8a5414"), sw: 5 });
puff(652, 452, 30);
// head, chin up
draw(poly(blob([[512, 196], [614, 240], [634, 348], [580, 448], [512, 472], [444, 448], [390, 348], [410, 240]], 10)),
  [GOLD_L, GOLD], { gradY: [196, 472], stroke: GOLD_D, sw: 6 });
draw(ell(512, 240, 96, 44), C("#ffffff"), { a: 0.22 }); // sheen
// muzzle
draw(ell(512, 404, 96, 66), CREAM, { stroke: C("#e3c491"), sw: 4 });
draw(ell(512, 372, 40, 27), INK);                        // nose
draw(ell(498, 362, 13, 8, -0.4), C("#ffffff"), { a: 0.85 });
line([[512, 398], [512, 420]], 6, INK);
// smug, lopsided closed smile — the face of innocence (allegedly)
arc(486, 416, 30, 20, Math.PI * 0.08, Math.PI * 0.72, 8, INK);
arc(544, 412, 34, 22, Math.PI * 0.28, Math.PI * 0.98, 8, INK);
// scrap of teal cushion fabric caught at the mouth corner: Exhibit A
draw(poly([[566, 428], [618, 452], [600, 500], [572, 470], [552, 486], [552, 444]]), SOFA, { stroke: INK, sw: 4 });
for (let i = 0; i < 4; i++) line([[566 + i * 12, 446 + i * 4], [574 + i * 12, 452 + i * 4]], 3, C("#ffffff"), { a: 0.85 }); // stitching
// eyes slid hard sideways, away from the evidence; half-lidded smugness,
// one brow raised in innocence, the other flat with contempt for the question
for (const s of [-1, 1]) {
  draw(ell(512 + s * 66, 322, 33, 38), C("#ffffff"), { stroke: GOLD_D, sw: 4 });
  draw(ell(512 + s * 66 - 17, 332, 15, 19), INK);        // pupils looking left, away
  draw(ell(512 + s * 66 - 22, 324, 5, 7), C("#ffffff"));
  draw(ell(512 + s * 66, 296, 36, 20), GOLD_L);          // heavy upper lid
  arc(512 + s * 66, 312, 34, 16, Math.PI * 1.05, Math.PI * 1.95, 7, GOLD_D);
}
arc(446, 272, 38, 20, Math.PI * 1.12, Math.PI * 1.88, 10, GOLD_D); // raised brow
line([[542, 276], [614, 268]], 10, GOLD_D);                          // flat brow
draw(ell(424, 386, 26, 15), C("#f2a65a"), { a: 0.75 });  // cheeks
draw(ell(600, 386, 26, 15), C("#f2a65a"), { a: 0.75 });
// wig of stuffing on top of the head, worn like a judge
puff(512, 196, 58); puff(452, 216, 40); puff(574, 214, 42);
puff(512, 366, 17); // one puff balanced on the nose

// ---------- the burst cushion, front and centre ----------
// torn seat cushion: jagged crater rim the dog sits in
draw(poly([
  [330, 726], [382, 692], [424, 726], [470, 694], [512, 728], [556, 694], [602, 726],
  [644, 692], [694, 726], [700, 806], [640, 836], [384, 836], [324, 806],
]), [SOFA, SOFA_D], { gradY: [692, 836], stroke: INK, sw: 7 });
// stuffing mounded out of the crater, around the dog's base
puff(392, 724, 56); puff(632, 720, 60); puff(512, 756, 66); puff(440, 776, 48); puff(588, 778, 50);
// splayed hind paws planted on top of the wreckage, toes out
for (const s of [-1, 1]) {
  draw(ell(512 + s * 196, 764, 62, 32, s * 0.16), GOLD_L, { stroke: GOLD_D, sw: 5 });
  for (let t = -1; t <= 1; t++) line([[512 + s * 196 + t * 24, 744], [512 + s * 196 + t * 28, 768]], 5, GOLD_D, { a: 0.8 });
}
// torn fabric flaps peeled back and drooping, pale lining + stitching showing
draw(poly([[340, 742], [272, 716], [262, 792], [332, 812]]), SOFA_L, { stroke: INK, sw: 5 });
draw(poly([[684, 742], [752, 714], [762, 792], [692, 812]]), SOFA_L, { stroke: INK, sw: 5 });
draw(poly([[338, 756], [294, 740], [290, 784], [334, 798]]), C("#d9ecec"), { a: 0.9 });
draw(poly([[686, 756], [730, 738], [734, 784], [690, 798]]), C("#d9ecec"), { a: 0.9 });
// hind paws again, on top of the flaps so the splayed sit reads
for (const s of [-1, 1]) {
  draw(ell(512 + s * 202, 772, 58, 30, s * 0.16), GOLD_L, { stroke: GOLD_D, sw: 5 });
  for (let t = -1; t <= 1; t++) line([[512 + s * 202 + t * 23, 753], [512 + s * 202 + t * 27, 776]], 5, GOLD_D, { a: 0.8 });
}
for (let i = 0; i < 3; i++) {
  line([[352 + i * 10, 720 + i * 6], [362 + i * 10, 716 + i * 6]], 3.5, C("#ffffff"), { a: 0.75 });
  line([[672 - i * 10, 718 + i * 6], [662 - i * 10, 714 + i * 6]], 3.5, C("#ffffff"), { a: 0.75 });
}
// sprung zipper teeth along the burst seam
for (let i = 0; i < 9; i++) {
  const zx = 392 + i * 30, zy = 822 - Math.abs(i - 4) * 3;
  draw(rrect(zx, zy, 14, 10, 3), C("#d8dee2"), { stroke: INK, sw: 2 });
}
// sofa arms over everything at the sides
for (const s of [-1, 1]) {
  const ax = s < 0 ? 56 : 852;
  draw(rrect(ax, 500, 116, 316, 52), [SOFA_L, SOFA_D], { gradY: [500, 816], stroke: INK, sw: 7 });
  draw(ell(ax + 58, 512, 58, 34), SOFA_L, { stroke: INK, sw: 6 });
}
puff(112, 500, 38); puff(912, 496, 42); // fluff on both armrests

// ---------- fluff everywhere else ----------
// airborne puffs drifting down
for (const [cx, cy, r] of [
  [196, 330, 34], [836, 320, 38], [150, 540, 30], [880, 548, 32],
  [252, 170, 28], [770, 150, 26], [96, 700, 30], [932, 706, 30],
] as const) puff(cx, cy, r, 0.97);
// floor drifts + a trail of fluff pawprints leading to the sofa
puff(196, 892, 62); puff(828, 888, 66); puff(512, 910, 54); puff(330, 934, 44); puff(700, 938, 46);
for (const [fx, fy, fr] of [[150, 962, 0.5], [232, 936, 0.4], [318, 962, 0.5], [402, 934, 0.4]] as const) {
  draw(ell(fx, fy, 17, 13, fr), FLUFF, { a: 0.95, stroke: FLUFF_SH, sw: 2 });
  for (let t = -1; t <= 1; t++) draw(ell(fx + t * 15, fy - 17, 6, 8, fr), FLUFF, { a: 0.95 });
}
// loose speckles in the air
for (let i = 0; i < 110; i++)
  draw(ell(60 + rnd() * 904, 70 + rnd() * 760, 2 + rnd() * 6, 2 + rnd() * 4, rnd() - 0.5), FLUFF, { a: 0.35 + rnd() * 0.6 });

// ---------- speech bubble: the denial, delivered deadpan ----------
draw(poly([[696, 200], [632, 332], [740, 240]]), C("#ffffff"), { stroke: INK, sw: 5 }); // tail to the cheek
draw(rrect(588, 40, 406, 182, 42), C("#ffffff"), { stroke: INK, sw: 7 });
draw(poly([[686, 212], [638, 324], [728, 226]]), C("#ffffff")); // clean tail join
line([[686, 214], [640, 322]], 5, INK); line([[726, 228], [640, 322]], 5, INK);
text("IT EXPLODED.", 791, 66, 4.4, INK);
text("I SAT ON IT.", 791, 112, 4.4, INK);
text("YOU'RE WELCOME.", 791, 158, 4.4, RED);

// gentle vignette + posterise (keeps bands painterly, shrinks the PNG)
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const dx = (x - 512) / 660, dy = (y - 500) / 660;
  const v = clamp01((dx * dx + dy * dy - 0.6) * 0.5);
  const i = (y * W + x) * 4, g = (rnd() - 0.5) * 3;
  px[i] = Math.round((px[i] * (1 - v * 0.26) + g) / 3) * 3;
  px[i + 1] = Math.round((px[i + 1] * (1 - v * 0.28) + g) / 3) * 3;
  px[i + 2] = Math.round((px[i + 2] * (1 - v * 0.24) + g) / 3) * 3;
}

// ---------- PNG encode + gate self-check ----------
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
// Per-row PNG filters (Sub/Up/Paeth, cheapest by signed-byte sum).
const raw = Buffer.alloc(H * (1 + W * 4));
const paeth = (a: number, b: number, c: number) => {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};
for (let y = 0; y < H; y++) {
  const row = y * W * 4, up = row - W * 4, out = y * (1 + W * 4);
  let bestType = 0, bestScore = Infinity;
  const cand = [Buffer.alloc(W * 4), Buffer.alloc(W * 4), Buffer.alloc(W * 4)];
  for (let i = 0; i < W * 4; i++) {
    const v = px[row + i], a = i >= 4 ? px[row + i - 4] : 0, b = y ? px[up + i] : 0, c = y && i >= 4 ? px[up + i - 4] : 0;
    cand[0][i] = (v - a) & 255; cand[1][i] = (v - b) & 255; cand[2][i] = (v - paeth(a, b, c)) & 255;
  }
  [1, 2, 4].forEach((type, k) => {
    let score = 0;
    for (const byte of cand[k]) score += byte < 128 ? byte : 256 - byte;
    if (score < bestScore) { bestScore = score; bestType = type; cand[k].copy(raw, out + 1); }
  });
  raw[out] = bestType;
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
// Gate: whole PNG, 1024x1024, at most 1 MiB.
if (png.readUInt32BE(16) !== 1024 || png.readUInt32BE(20) !== 1024) throw new Error("gate: dimensions");
if (png.length > 1048576) throw new Error(`gate: ${png.length} bytes > 1 MiB`);
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`entry.png ${W}x${H} ${png.length} bytes -> ${join(outDir, "entry.png")}`);
