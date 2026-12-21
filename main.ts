// Rain Starts the Second the Laundry Goes Out
// One wordless 1024x1024 PNG, drawn by hand-coded raster shapes.
// Node stdlib only; PNG encoder built on zlib.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";

const W = 1024, H = 1024, SS = 2; // supersample 2x then box-downsample
const w = W * SS, h = H * SS;
const px = new Uint8Array(w * h * 3);

type C = [number, number, number];
const hex = (s: string): C => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const INK = hex("#22304a");

function set(x: number, y: number, c: C) {
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const i = (y * w + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function blend(x: number, y: number, c: C, a: number) {
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const i = (y * w + x) * 3;
  px[i] = px[i] * (1 - a) + c[0] * a;
  px[i + 1] = px[i + 1] * (1 - a) + c[1] * a;
  px[i + 2] = px[i + 2] * (1 - a) + c[2] * a;
}
// all coords below are in 1024-space; helpers scale by SS
function rect(x: number, y: number, rw: number, rh: number, c: C) {
  for (let j = Math.floor(y * SS); j < (y + rh) * SS; j++)
    for (let i = Math.floor(x * SS); i < (x + rw) * SS; i++) set(i, j, c);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: C, a = 1) {
  for (let j = Math.floor((cy - ry) * SS); j < (cy + ry) * SS; j++)
    for (let i = Math.floor((cx - rx) * SS); i < (cx + rx) * SS; i++) {
      const dx = (i / SS - cx) / rx, dy = (j / SS - cy) / ry;
      if (dx * dx + dy * dy <= 1) { if (a >= 1) set(i, j, c); else blend(i, j, c, a); }
    }
}
const circle = (cx: number, cy: number, r: number, c: C, a = 1) => ellipse(cx, cy, r, r, c, a);
function poly(pts: [number, number][], c: C, a = 1) {
  const ys = pts.map(p => p[1]);
  const y0 = Math.floor(Math.min(...ys) * SS), y1 = Math.ceil(Math.max(...ys) * SS);
  for (let j = y0; j < y1; j++) {
    const y = j / SS, xs: number[] = [];
    for (let k = 0; k < pts.length; k++) {
      const [x1, yy1] = pts[k], [x2, yy2] = pts[(k + 1) % pts.length];
      if ((yy1 <= y && yy2 > y) || (yy2 <= y && yy1 > y))
        xs.push(x1 + (y - yy1) / (yy2 - yy1) * (x2 - x1));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let i = Math.floor(xs[k] * SS); i < xs[k + 1] * SS; i++)
        { if (a >= 1) set(i, j, c); else blend(i, j, c, a); }
  }
}
function line(x1: number, y1: number, x2: number, y2: number, thick: number, c: C, a = 1) {
  const d = Math.hypot(x2 - x1, y2 - y1), steps = Math.max(2, Math.ceil(d * SS));
  for (let s = 0; s <= steps; s++)
    circle(x1 + (x2 - x1) * s / steps, y1 + (y2 - y1) * s / steps, thick / 2, c, a);
}
function strokePoly(pts: [number, number][], thick: number, c: C) {
  for (let k = 0; k < pts.length; k++) {
    const [x1, y1] = pts[k], [x2, y2] = pts[(k + 1) % pts.length];
    line(x1, y1, x2, y2, thick, c);
  }
}
function shape(pts: [number, number][], fill: C, outline = 7) {
  poly(pts, fill);
  strokePoly(pts, outline, INK);
}
function drop(cx: number, cy: number, s: number, c: C) {
  // fat teardrop with a dark rim: readable against sky and clothes alike
  const rim = hex("#0b4f86");
  circle(cx, cy, s * 0.66, rim);
  poly([[cx - s * 0.6, cy - s * 0.12], [cx + s * 0.16, cy - s * 1.45], [cx + s * 0.62, cy - s * 0.08]], rim);
  circle(cx, cy, s * 0.55, c);
  poly([[cx - s * 0.5, cy - s * 0.15], [cx + s * 0.14, cy - s * 1.25], [cx + s * 0.52, cy - s * 0.1]], c);
  circle(cx - s * 0.18, cy + s * 0.12, s * 0.16, hex("#eaf7ff"));
}
function splash(cx: number, cy: number, s: number) {
  const c = hex("#2f9be8");
  for (const [dx, dy] of [[-1, -0.5], [-0.45, -1], [0.1, -1.15], [0.65, -0.85], [1, -0.35]] as const) {
    line(cx, cy, cx + dx * s, cy + dy * s, 6, c);
    circle(cx + dx * s, cy + dy * s, 6, c);
  }
  ellipse(cx, cy + 3, s * 0.75, s * 0.2, c);
}
function pin(x: number, y: number, c: C) {
  shape([[x - 8, y - 6], [x + 8, y - 6], [x + 6, y + 30], [x - 6, y + 30]], c, 4);
}

// ---------- sky: sunny left, grey only where the cloud sits ----------
for (let j = 0; j < h; j++) {
  const t = j / h;
  for (let i = 0; i < w; i++) {
    const x = i / SS;
    const grey = Math.min(1, Math.max(0, (x - 430) / 260)); // 0 sunny -> 1 overcast
    const top: C = [86 + grey * 40, 190 - grey * 55, 245 - grey * 45];
    const bot: C = [205 - grey * 25, 242 - grey * 35, 255 - grey * 30];
    set(i, j, [top[0] + (bot[0] - top[0]) * t, top[1] + (bot[1] - top[1]) * t, top[2] + (bot[2] - top[2]) * t]);
  }
}
// sun, top-left, still shining
for (let k = 0; k < 12; k++) {
  const a = k / 12 * Math.PI * 2;
  line(155 + Math.cos(a) * 98, 150 + Math.sin(a) * 98, 155 + Math.cos(a) * 138, 150 + Math.sin(a) * 138, 15, hex("#ffb703"));
}
circle(155, 150, 92, hex("#ffd60a"));
circle(155, 150, 92, hex("#ffd60a"));
ellipse(155, 150, 92, 92, hex("#ffe45e"), 0.0);
for (let k = 0; k < 140; k++) { const a = k / 140 * Math.PI * 2; circle(155 + Math.cos(a) * 92, 150 + Math.sin(a) * 92, 5, hex("#f59e0b")); }
// smug sun face: closed happy eyes, small smile (it is not raining on the sun)
line(118, 140, 140, 140, 8, INK); line(172, 140, 194, 140, 8, INK);
for (let k = 0; k <= 12; k++) { const a = Math.PI * (0.15 + 0.7 * k / 12); circle(156 + Math.cos(a) * 30, 158 + Math.sin(a) * 22, 5, INK); }
// little white clouds on the sunny side only
for (const [cx, cy, s] of [[330, 120, 1], [120, 330, 0.8]] as const) {
  ellipse(cx, cy, 78 * s, 34 * s, hex("#ffffff"));
  circle(cx - 38 * s, cy - 16 * s, 34 * s, hex("#ffffff"));
  circle(cx + 30 * s, cy - 24 * s, 42 * s, hex("#ffffff"));
}

// ---------- the one dark cloud, parked exactly over the line ----------
const cloud: [number, number, number][] = [
  [470, 205, 78], [560, 160, 98], [665, 140, 112], [775, 158, 100], [865, 205, 80], [640, 215, 120],
];
for (const [cx, cy, r] of cloud) circle(cx, cy + 10, r, hex("#3d4a63"));
for (const [cx, cy, r] of cloud) circle(cx, cy, r, hex("#54637f"));
for (const [cx, cy, r] of cloud) ellipse(cx - r * 0.25, cy - r * 0.35, r * 0.55, r * 0.34, hex("#71809c"), 0.85);
rect(430, 205, 480, 62, hex("#54637f"));
ellipse(670, 268, 245, 26, hex("#46536d"));
// angry cloud brow, eyes glaring down at the laundry it waited for
line(578, 182, 648, 208, 16, INK);
line(762, 182, 692, 208, 16, INK);
ellipse(622, 232, 22, 26, hex("#ffffff")); ellipse(718, 232, 22, 26, hex("#ffffff"));
circle(620, 246, 11, INK); circle(712, 246, 11, INK); // pupils down at the laundry
circle(624, 242, 4, hex("#ffffff")); circle(716, 242, 4, hex("#ffffff"));
// lopsided smirk under the eyes
for (let k = 0; k <= 14; k++) { const t = k / 14; circle(628 + t * 92, 282 + Math.sin(t * Math.PI) * 13 - t * 9, 6, INK); }

// ---------- ground ----------
rect(0, 792, 1024, 232, hex("#57b84a"));
ellipse(512, 800, 620, 60, hex("#6fce5e"));
rect(0, 940, 1024, 84, hex("#479c3d"));
for (let k = 0; k < 52; k++) { // deterministic grass tufts, sunny side taller
  const x = (k * 173) % 1024, y = 830 + (k * 97) % 170;
  line(x, y, x - 6, y - 20, 5, hex("#3d9142")); line(x + 8, y, x + 14, y - 22, 5, hex("#3d9142"));
}
ellipse(680, 908, 336, 82, hex("#2e7d46"), 0.3); // cloud shadow, hard edge at the sunny half
// puddle ONLY under the laundry
ellipse(628, 976, 232, 30, hex("#2f9be8"));
ellipse(628, 970, 204, 22, hex("#63c3f5"));
ellipse(545, 966, 66, 8, hex("#bdeaff"), 0.85);
ellipse(712, 978, 52, 7, hex("#bdeaff"), 0.7);

// faint rain curtain, strictly under the cloud (sunny side stays dry)
for (let k = 0; k < 20; k++) {
  const x = 420 + (k * 53) % 470, y = 305 + (k * 131) % 400;
  line(x + 14, y, x, y + 52, 6, hex("#cdeeff"), 0.5);
}

// ---------- clothesline ----------
const sag = (x: number) => 368 + Math.sin((x - 96) / (928 - 96) * Math.PI) * 34;
for (const x of [96, 928]) { // poles
  rect(x - 11, 330, 22, 500, hex("#8a5a33"));
  strokePoly([[x - 11, 330], [x + 11, 330], [x + 11, 830], [x - 11, 830]], 6, INK);
  line(x - 52, 362, x + 52, 362, 14, hex("#8a5a33"));
  line(x - 52, 362, x + 52, 362, 5, INK);
}
for (let x = 96; x < 928; x += 8) line(x, sag(x), x + 8, sag(x + 8), 7, INK);

// ---------- fresh laundry (big, colourful, just hung) ----------
// white shirt, centre-left, already spotted
{
  const x = 300, y = sag(x) + 6;
  shape([[x - 90, y + 34], [x - 48, y], [x + 48, y], [x + 90, y + 34], [x + 60, y + 90], [x + 60, y + 208], [x - 60, y + 208], [x - 60, y + 90]], hex("#ffffff"));
  ellipse(x, y + 8, 30, 16, hex("#dbeafe"));
  // dark wet spots blooming on the white shirt, with drips running down
  for (const [dx, dy, r] of [[-18, 64, 34], [24, 126, 40], [-12, 174, 27]] as const) {
    ellipse(x + dx, y + dy, r * 1.15, r * 0.72, hex("#7fb2dd"), 0.88);
    ellipse(x + dx + r * 0.62, y + dy + r * 0.34, r * 0.62, r * 0.5, hex("#7fb2dd"), 0.75);
    ellipse(x + dx - r * 0.62, y + dy + r * 0.28, r * 0.52, r * 0.44, hex("#93c2e6"), 0.75);
    ellipse(x + dx + r * 0.08, y + dy + r * 0.52, r * 0.66, r * 0.42, hex("#93c2e6"), 0.65);
  }
  drop(x - 34, y + 214, 14, hex("#1d8fe0")); // drip off the hem
  pin(x - 38, y - 14, hex("#ef476f")); pin(x + 38, y - 14, hex("#ffd166"));
}
// red dress
{
  const x = 478, y = sag(x) + 6;
  shape([[x - 38, y], [x + 38, y], [x + 29, y + 80], [x + 88, y + 222], [x - 88, y + 222], [x - 29, y + 80]], hex("#ef476f"));
  for (const [dx, dy] of [[-30, 150], [18, 120], [38, 175], [-8, 185]] as const) circle(x + dx, y + dy, 13, hex("#ffffff"));
  ellipse(x + 8, y + 92, 30, 24, hex("#c9184a"), 0.55);
  pin(x - 30, y - 14, hex("#06d6a0")); pin(x + 30, y - 14, hex("#118ab2"));
}
// blue jeans
{
  const x = 648, y = sag(x) + 4;
  shape([[x - 62, y], [x + 62, y], [x + 54, y + 218], [x + 11, y + 218], [x, y + 98], [x - 11, y + 218], [x - 54, y + 218]], hex("#2b6cb0"));
  rect(x - 62, y, 124, 32, hex("#1d4e79"));
  line(x, y + 30, x, y + 92, 6, hex("#f6c453"));
  line(x - 28, y + 96, x - 32, y + 196, 20, hex("#1d4e79"), 0.45);
  pin(x - 46, y - 14, hex("#ffd166")); pin(x + 46, y - 14, hex("#ef476f"));
}
// yellow towel, far right, still dry-ish
{
  const x = 812, y = sag(x) + 6;
  shape([[x - 64, y], [x + 64, y], [x + 64, y + 184], [x - 64, y + 184]], hex("#ffd60a"));
  rect(x - 64, y + 130, 128, 19, hex("#ff8fa3"));
  rect(x - 64, y + 156, 128, 13, hex("#118ab2"));
  pin(x - 44, y - 14, hex("#118ab2")); pin(x + 44, y - 14, hex("#06d6a0"));
}
// one small striped sock at the left end, just clipped
{
  const x = 172, y = sag(x) + 8;
  shape([[x - 24, y], [x + 24, y], [x + 24, y + 62], [x + 46, y + 92], [x + 34, y + 122], [x - 24, y + 108]], hex("#06d6a0"));
  rect(x - 24, y + 16, 48, 13, hex("#ffffff"));
  pin(x, y - 14, hex("#ef476f"));
}

// ---------- rain: fat drops, only over the line ----------
const rainC = hex("#1d8fe0");
const drops: [number, number, number][] = [
  [300, 338, 34], // hero drop, one breath above the white shirt
  [462, 336, 27], [548, 352, 28], [790, 330, 26], [862, 352, 24],
  [430, 535, 23], [742, 552, 24], [858, 530, 21], [512, 688, 22],
];
for (const [x, y, s] of drops) {
  line(x + 13, y - 58, x + 4, y - 24, 7, hex("#8fd0f7"), 0.9); // streak
  drop(x, y, s, rainC);
}
splash(300, 404, 34); splash(812, 582, 24);

// ---------- owner: just hung it, palm out, betrayed ----------
const ox = 696, oy = 686; // head centre
// legs + shoes (mid-step, about to sprint back)
line(ox - 18, 858, ox - 62, 962, 44, hex("#33415c"));
line(ox + 26, 858, ox + 84, 940, 44, hex("#33415c"));
for (const [sx, sy] of [[ox - 80, 970], [ox + 102, 948]] as const) {
  ellipse(sx, sy, 44, 19, hex("#ef476f"));
  for (let k = 0; k < 90; k++) { const a = k / 90 * Math.PI * 2; circle(sx + Math.cos(a) * 44, sy + Math.sin(a) * 19, 4, INK); }
  ellipse(sx, sy + 15, 40, 5, hex("#ffffff"));
}
// torso: teal tee, already getting wet spots
shape([[ox - 78, 742], [ox + 82, 742], [ox + 66, 884], [ox - 62, 884]], hex("#06a8a0"));
ellipse(ox - 28, 800, 26, 20, hex("#047a73"), 0.7);
ellipse(ox + 34, 842, 20, 16, hex("#047a73"), 0.7);
// left arm reaching up to the line, last pin still in hand
line(ox - 66, 768, ox - 150, 660, 40, hex("#f2b183"));
line(ox - 66, 768, ox - 118, 700, 52, hex("#06a8a0")); // sleeve
circle(ox - 156, 650, 27, hex("#f2b183"));
shape([[ox - 186, 574], [ox - 142, 574], [ox - 153, 616], [ox - 175, 616]], hex("#ffd166"), 5);
shape([[ox - 177, 614], [ox - 166, 614], [ox - 171, 654], [ox - 184, 652]], hex("#ffd166"), 4);
shape([[ox - 162, 614], [ox - 151, 614], [ox - 144, 652], [ox - 157, 654]], hex("#ffd166"), 4);
rect(ox - 181, 594, 34, 11, hex("#ef476f"));
// right arm out, palm up catching the first drop
line(ox + 70, 772, ox + 146, 726, 40, hex("#f2b183"));
line(ox + 70, 772, ox + 116, 752, 52, hex("#06a8a0"));
ellipse(ox + 164, 718, 36, 19, hex("#f2b183"));
for (let k = 0; k < 4; k++) line(ox + 182, 708 + k * 9, ox + 204, 702 + k * 10, 11, hex("#f2b183"));
drop(ox + 166, 664, 23, rainC);
splash(ox + 166, 708, 20);
// head
circle(ox, oy, 80, hex("#f2b183"));
for (let k = 0; k < 160; k++) { const a = k / 160 * Math.PI * 2; circle(ox + Math.cos(a) * 80, oy + Math.sin(a) * 80, 5, INK); }
// hair, wet fringe sticking down
ellipse(ox, oy - 56, 82, 44, hex("#3b2a20"));
for (const dx of [-58, -28, 2, 32, 60]) poly([[ox + dx - 14, oy - 66], [ox + dx + 14, oy - 66], [ox + dx, oy - 34]], hex("#3b2a20"));
circle(ox - 80, oy + 6, 19, hex("#f2b183")); circle(ox + 80, oy + 6, 19, hex("#f2b183")); // ears
// wide eyes staring up at the cloud
for (const dx of [-36, 36]) {
  ellipse(ox + dx, oy - 2, 24, 30, hex("#ffffff"));
  for (let k = 0; k < 90; k++) { const a = k / 90 * Math.PI * 2; circle(ox + dx + Math.cos(a) * 24, oy - 2 + Math.sin(a) * 30, 4, INK); }
  circle(ox + dx - 7, oy - 18, 11, INK); // pupils up-left, locked on the cloud
  circle(ox + dx - 11, oy - 23, 4, hex("#ffffff"));
}
// raised betrayed brows, clear of the hairline
line(ox - 62, oy - 34, ox - 14, oy - 56, 11, INK);
line(ox + 62, oy - 44, ox + 14, oy - 50, 11, INK);
// nose with a drop landing on it + O mouth
line(ox, oy + 16, ox - 8, oy + 36, 7, hex("#d98d5f"));
drop(ox + 2, oy + 30, 15, rainC);
ellipse(ox, oy + 64, 20, 26, hex("#7c2d3e"));
ellipse(ox, oy + 76, 13, 12, hex("#ef8fa3"));
for (let k = 0; k < 90; k++) { const a = k / 90 * Math.PI * 2; circle(ox + Math.cos(a) * 20, oy + 64 + Math.sin(a) * 26, 4, INK); }
ellipse(ox - 58, oy + 44, 18, 12, hex("#ff9e8a"), 0.8);
ellipse(ox + 58, oy + 44, 18, 12, hex("#ff9e8a"), 0.8);

// empty basket tipped at the feet, one sock escaping
{
  const bx = 520, by = 918;
  shape([[bx - 86, by - 58], [bx + 86, by - 58], [bx + 64, by + 52], [bx - 64, by + 52]], hex("#e07a3f"));
  for (const dy of [-28, 2, 30]) line(bx - 78, by + dy, bx + 78, by + dy, 8, hex("#b85c28"));
  for (const dx of [-48, -16, 16, 48]) line(bx + dx, by - 54, bx + dx * 0.8, by + 48, 7, hex("#b85c28"));
  ellipse(bx, by - 58, 86, 18, hex("#8a451f"));
  ellipse(bx, by - 60, 70, 12, hex("#5f2f14"));
  // last striped cloth flopped over the rim, already catching drops
  shape([[bx + 26, by - 74], [bx + 66, by - 70], [bx + 64, by - 6], [bx + 92, by + 22], [bx + 76, by + 44], [bx + 30, by + 18]], hex("#ffffff"));
  line(bx + 28, by - 50, bx + 65, by - 47, 11, hex("#ef476f"));
  line(bx + 29, by - 28, bx + 65, by - 25, 9, hex("#118ab2"));
  drop(bx + 52, by - 88, 13, hex("#1d8fe0"));
}

// ---------- cat: bone dry in the sun, watching ----------
{
  const cx = 205, cy = 905;
  ellipse(cx, cy + 42, 74, 52, hex("#f4a259")); // body
  circle(cx + 8, cy - 28, 52, hex("#f4a259")); // head
  poly([[cx - 38, cy - 62], [cx - 30, cy - 108], [cx + 2, cy - 72]], hex("#f4a259"));
  poly([[cx + 22, cy - 72], [cx + 52, cy - 106], [cx + 56, cy - 58]], hex("#f4a259"));
  poly([[cx - 30, cy - 70], [cx - 27, cy - 94], [cx - 8, cy - 72]], hex("#ffd6ba"));
  poly([[cx + 32, cy - 72], [cx + 47, cy - 92], [cx + 48, cy - 66]], hex("#ffd6ba"));
  for (const dx of [-40, 0, 40]) line(cx + dx, cy + 30, cx + dx, cy + 56, 9, hex("#d97c36")); // stripes
  line(cx - 66, cy + 66, cx - 118, cy + 10, 22, hex("#f4a259")); // tail up
  circle(cx - 120, cy + 4, 15, hex("#d97c36"));
  ellipse(cx - 24, cy + 88, 30, 15, hex("#f4a259")); ellipse(cx + 44, cy + 88, 30, 15, hex("#f4a259"));
  // smug closed eyes + tiny smile, looking toward the rain
  line(cx - 26, cy - 32, cx - 2, cy - 26, 7, INK);
  line(cx + 22, cy - 32, cx + 46, cy - 26, 7, INK);
  poly([[cx + 6, cy - 14], [cx + 18, cy - 14], [cx + 12, cy - 5]], hex("#ef476f"));
  for (let k = 0; k <= 10; k++) { const a = Math.PI * (0.1 + 0.8 * k / 10); circle(cx + 12 + Math.cos(a) * 16, cy - 6 + Math.sin(a) * 10, 4, INK); }
  for (const dy of [-8, 4]) { line(cx + 34, cy + dy, cx + 78, cy + dy - 6, 4, INK); line(cx - 12, cy + dy, cx - 52, cy + dy - 6, 4, INK); }
}

// ---------- downsample + PNG encode ----------
const out = new Uint8Array(W * H * 3);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  let r = 0, g = 0, b = 0;
  for (let dj = 0; dj < SS; dj++) for (let di = 0; di < SS; di++) {
    const p = ((j * SS + dj) * w + i * SS + di) * 3;
    r += px[p]; g += px[p + 1]; b += px[p + 2];
  }
  const o = (j * W + i) * 3, n = SS * SS;
  out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c; }
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), Buffer.from(data)]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const raw = Buffer.alloc(H * (1 + W * 3));
for (let j = 0; j < H; j++) {
  raw[j * (1 + W * 3)] = 0;
  Buffer.from(out.buffer, j * W * 3, W * 3).copy(raw, j * (1 + W * 3) + 1);
}
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", new Uint8Array(0)),
]);
mkdirSync("output", { recursive: true });
writeFileSync("output/entry.png", png);
if (existsSync("/output")) writeFileSync("/output/entry.png", png);
console.log(`wrote output/entry.png ${png.length} bytes ${W}x${H}`);
