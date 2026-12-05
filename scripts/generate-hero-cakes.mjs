/**
 * Generates the four hero cake illustrations as transparent SVGs.
 *
 *   node scripts/generate-hero-cakes.mjs
 *
 * Output: public/images/hero/{pistachio-velvet,vanilla-blossom,hazelnut-dream,mango-eclat}.svg
 * Every file is 1600x1600, the whole cake and its stand sit inside the frame with clear margins,
 * and the background is transparent so the hero's colour glow shows through.
 * When you have real product photos, drop them in the same folder as .webp and change the hero's IMG_EXT.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'images', 'hero');

/* ------------------------------ helpers ------------------------------ */
const f = (n) => Math.round(n * 10) / 10;
const rng = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (r, a) => a[Math.floor(r() * a.length)];

const lin = (id, stops, vertical = false) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops
    .map((c, i) => `<stop offset="${f((i / (stops.length - 1)) * 100)}%" stop-color="${c}"/>`)
    .join('')}</linearGradient>`;
const rad = (id, inner, outer, cx = 50, cy = 45) =>
  `<radialGradient id="${id}" cx="${cx}%" cy="${cy}%" r="68%"><stop offset="0" stop-color="${inner}"/><stop offset="1" stop-color="${outer}"/></radialGradient>`;

/* ------------------------------ geometry ------------------------------ */
// Cake: top ellipse centre (800,640), rx 430, ry 96; sides down to y 1010.
const BODY = 'M370 640 V1010 A430 96 0 0 0 1230 1010 V640 Z';
const rimY = (x) => 640 + 96 * Math.sqrt(Math.max(0, 1 - ((x - 800) / 430) ** 2));

/* ------------------------------ shared stand ------------------------------ */
const commonDefs = () => `
${lin('plateSide', ['#bdae98', '#e9dfcd', '#fbf6ea', '#e3d8c5', '#b8aa93'])}
${lin('stemSide', ['#b3a58d', '#e2d7c3', '#faf4e6', '#ddd1bc', '#a89a83'])}
<radialGradient id="plateTop" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="#fffbf3"/><stop offset=".7" stop-color="#f1e8d7"/><stop offset="1" stop-color="#d9cdb8"/></radialGradient>
${lin('gold', ['#8a5d1c', '#e8c885', '#b07a2a', '#f3dda8', '#8a5d1c'])}
<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
<filter id="b14" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="b5" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
<clipPath id="plateClip"><ellipse cx="800" cy="1040" rx="580" ry="104"/></clipPath>
<clipPath id="bodyClip"><path d="${BODY}"/></clipPath>`;

const stand = () => `
<ellipse cx="800" cy="1466" rx="330" ry="16" fill="#3b1119" opacity=".22" filter="url(#b14)"/>
<path d="M550 1400 V1432 A250 44 0 0 0 1050 1432 V1400 Z" fill="url(#stemSide)"/>
<path d="M550 1432 A250 44 0 0 0 1050 1432" fill="none" stroke="url(#gold)" stroke-width="3" opacity=".85"/>
<ellipse cx="800" cy="1400" rx="250" ry="44" fill="url(#plateTop)"/>
<ellipse cx="800" cy="1400" rx="236" ry="40" fill="none" stroke="url(#gold)" stroke-width="2.5" opacity=".75"/>
<path d="M716 1130 C 724 1230 704 1310 692 1394 A108 20 0 0 0 908 1394 C 896 1310 876 1230 884 1130 Z" fill="url(#stemSide)"/>
<path d="M708 1300 A92 14 0 0 0 892 1300" fill="none" stroke="url(#gold)" stroke-width="4" opacity=".9"/>
<path d="M220 1040 V1076 A580 104 0 0 0 1380 1076 V1040 Z" fill="url(#plateSide)"/>
<path d="M220 1076 A580 104 0 0 0 1380 1076" fill="none" stroke="url(#gold)" stroke-width="3" opacity=".9"/>
<ellipse cx="800" cy="1040" rx="580" ry="104" fill="url(#plateTop)"/>
<g clip-path="url(#plateClip)" fill="none" stroke="#9c8c76" stroke-linecap="round" stroke-width="1.6" opacity=".32">
  <path d="M240 1010 C 380 1040, 470 1000, 600 1070"/>
  <path d="M1010 950 C 1090 1010, 1180 990, 1340 1066"/>
  <path d="M300 1092 C 420 1060, 520 1100, 650 1130"/>
  <path d="M960 1134 C 1080 1100, 1200 1124, 1300 1090"/>
  <path d="M600 962 C 640 990, 700 976, 760 1004"/>
</g>
<ellipse cx="800" cy="1040" rx="566" ry="98" fill="none" stroke="url(#gold)" stroke-width="2" opacity=".7"/>
<ellipse cx="800" cy="1050" rx="470" ry="96" fill="#3b1119" opacity=".3" filter="url(#b14)"/>`;

/* ------------------------------ cake parts ------------------------------ */
const body = () =>
  `<path d="${BODY}" fill="url(#side)"/><path d="${BODY}" fill="url(#shade)"/>`;

const topSurface = (stroke = '#ffffff') =>
  `<ellipse cx="800" cy="640" rx="430" ry="96" fill="url(#top)"/><ellipse cx="800" cy="640" rx="430" ry="96" fill="none" stroke="${stroke}" stroke-opacity=".5" stroke-width="3"/>`;

const band = (fill, h = 26) =>
  `<path d="M370 640 A430 96 0 0 0 1230 640 V${640 + h} A430 96 0 0 1 370 ${640 + h} Z" fill="${fill}"/>`;

const dripSet = (r, fill, hi, minL = 50, maxL = 150) => {
  let d = '';
  let h = '';
  let x = 405 + r() * 20;
  while (x < 1195) {
    const w = 26 + r() * 14;
    const l = minL + r() * (maxL - minL);
    const ym = rimY(x);
    const y1 = rimY(x - w / 2);
    const y2 = rimY(x + w / 2);
    d += `<path d="M${f(x - w / 2)} ${f(y1 - 6)} V${f(ym + l - w / 2)} A${f(w / 2)} ${f(w / 2)} 0 0 0 ${f(x + w / 2)} ${f(ym + l - w / 2)} V${f(y2 - 6)} Z"/>`;
    h += `<path d="M${f(x - w * 0.18)} ${f(ym + 14)} V${f(ym + l - w * 0.9)}"/>`;
    x += w + 14 + r() * 26;
  }
  return `<g fill="${fill}">${d}</g><g fill="none" stroke="${hi}" stroke-width="4" stroke-linecap="round" opacity=".5">${h}</g>`;
};

// Pieces scattered along the front of the cake's bottom edge
const crumbs = (r, colors, count, [smin, smax], lift = 26) => {
  const out = [];
  for (let i = 0; i < count; i++) {
    const t = Math.PI * (0.03 + 0.94 * r());
    const x = 800 + 430 * Math.cos(t);
    const y = 1010 + 96 * Math.sin(t) - r() * lift;
    const w = smin + r() * (smax - smin);
    const h = w * (0.55 + r() * 0.4);
    out.push({
      y,
      svg: `<rect x="${f(-w / 2)}" y="${f(-h / 2)}" width="${f(w)}" height="${f(h)}" rx="${f(h * 0.3)}" transform="translate(${f(x)} ${f(y)}) rotate(${f(r() * 180)})" fill="${pick(r, colors)}"/>`,
    });
  }
  return out.sort((a, b) => a.y - b.y).map((o) => o.svg).join('');
};

// A mound of small pieces on top of the cake
const mound = (r, n, colors, { rx = 300, ry = 55, h = 70, cy = 625, size = [14, 24] } = {}) => {
  const items = [];
  for (let i = 0; i < n; i++) {
    const u = Math.sqrt(r());
    const th = r() * Math.PI * 2;
    const x = 800 + rx * u * Math.cos(th);
    const y = cy + ry * u * Math.sin(th) - h * (1 - u * u);
    const w = size[0] + r() * (size[1] - size[0]);
    const hh = w * (0.55 + r() * 0.35);
    items.push({
      y,
      svg: `<rect x="${f(-w / 2)}" y="${f(-hh / 2)}" width="${f(w)}" height="${f(hh)}" rx="${f(hh * 0.3)}" transform="translate(${f(x)} ${f(y)}) rotate(${f(r() * 180)})" fill="${pick(r, colors)}" stroke="#000" stroke-opacity=".14" stroke-width="1"/>`,
    });
  }
  return items.sort((a, b) => a.y - b.y).map((o) => o.svg).join('');
};

const leaf = (x, y, len, ang, fill = '#587f3d') =>
  `<g transform="translate(${x} ${y}) rotate(${ang})"><path d="M0 0 C ${f(len * 0.25)} ${f(-len * 0.28)}, ${f(len * 0.75)} ${f(-len * 0.28)}, ${len} 0 C ${f(len * 0.75)} ${f(len * 0.28)}, ${f(len * 0.25)} ${f(len * 0.28)}, 0 0 Z" fill="${fill}"/><path d="M4 0 H${f(len * 0.92)}" stroke="#fff" stroke-opacity=".28" stroke-width="2.2" stroke-linecap="round"/></g>`;

const blossom = (x, y, r, petal = '#fffaf0', centre = '#e6b85a', rot = 0) => {
  let s = `<g transform="translate(${x} ${y}) rotate(${rot})">`;
  for (let i = 0; i < 5; i++) {
    s += `<ellipse cx="0" cy="${f(-r * 0.62)}" rx="${f(r * 0.42)}" ry="${f(r * 0.62)}" transform="rotate(${i * 72})" fill="${petal}" stroke="#d6c59c" stroke-width="1" stroke-opacity=".7"/>`;
  }
  return `${s}<circle r="${f(r * 0.26)}" fill="${centre}"/></g>`;
};

// Baby's-breath style twig
const twig = (r, x, y, len, ang, dots = 8) => {
  const a = (ang * Math.PI) / 180;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const nx = -dy;
  const ny = dx;
  let s = `<path d="M${x} ${y} Q ${f(x + dx * len * 0.5 + nx * 22)} ${f(y + dy * len * 0.5 + ny * 22)} ${f(x + dx * len)} ${f(y + dy * len)}" fill="none" stroke="#8a7a50" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>`;
  for (let i = 1; i <= dots; i++) {
    const t = i / (dots + 1);
    const side = i % 2 ? 1 : -1;
    const bx = x + dx * len * t + nx * 22 * Math.sin(Math.PI * t);
    const by = y + dy * len * t + ny * 22 * Math.sin(Math.PI * t);
    const ex = bx + nx * side * (16 + r() * 16);
    const ey = by + ny * side * (16 + r() * 16);
    s += `<path d="M${f(bx)} ${f(by)} L${f(ex)} ${f(ey)}" stroke="#8a7a50" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>`;
    s += `<circle cx="${f(ex)}" cy="${f(ey)}" r="${f(6 + r() * 4)}" fill="#fffaf0" stroke="#e4d6b0" stroke-width="1"/>`;
  }
  return s;
};

const rose = (x, y, r, [dark, mid, light], rot = 0) => {
  let s = `<g transform="translate(${x} ${y}) rotate(${rot})"><circle r="${r}" fill="${dark}"/>`;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const px = Math.cos(a) * r * 0.56;
    const py = Math.sin(a) * r * 0.56;
    s += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(r * 0.46)}" ry="${f(r * 0.4)}" transform="rotate(${f((a * 180) / Math.PI)} ${f(px)} ${f(py)})" fill="${mid}" stroke="${dark}" stroke-width="1.5" stroke-opacity=".45"/>`;
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const px = Math.cos(a) * r * 0.3;
    const py = Math.sin(a) * r * 0.3;
    s += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(r * 0.32)}" ry="${f(r * 0.27)}" transform="rotate(${f((a * 180) / Math.PI)} ${f(px)} ${f(py)})" fill="${light}" stroke="${dark}" stroke-width="1.2" stroke-opacity=".4"/>`;
  }
  return `${s}<circle r="${f(r * 0.17)}" fill="${dark}" opacity=".55"/><path d="M${f(-r * 0.12)} 0 a${f(r * 0.12)} ${f(r * 0.12)} 0 1 1 ${f(r * 0.2)} ${f(r * 0.08)}" fill="none" stroke="${light}" stroke-width="2" opacity=".8"/></g>`;
};

const floret = (x, y, r, fill = '#f8f0da', line = '#e0cfa2') =>
  `<g><circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${line}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="${f(r * 0.7)}" fill="none" stroke="${line}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${f(r * 0.42)}" fill="none" stroke="${line}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${f(r * 0.16)}" fill="${line}"/></g>`;

const flake = (x, y, s = 1) =>
  `<polygon points="${f(x)},${f(y)} ${f(x + 12 * s)},${f(y - 5 * s)} ${f(x + 20 * s)},${f(y + 4 * s)} ${f(x + 9 * s)},${f(y + 12 * s)} ${f(x - 3 * s)},${f(y + 8 * s)}" fill="#e6c27d" stroke="#b98a30" stroke-width=".8" stroke-opacity=".6"/>`;

/* ------------------------------ file wrapper ------------------------------ */
const svg = (title, defs, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1600" width="1600" height="1600" role="img" aria-labelledby="t">
<title id="t">${title}</title>
<defs>${commonDefs()}${defs}</defs>
${stand()}
${inner}
</svg>
`;

/* ============================== 1. Pistachio Velvet ============================== */
const pistachio = () => {
  const r = rng(7);
  const defs =
    lin('side', ['#87933e', '#a5b357', '#c6d27c', '#adbc5f', '#838f3d']) +
    rad('top', '#dde8a0', '#c9d57d') +
    lin('white', ['#fffdf6', '#f0e6cf']);
  let s = body();
  s += band('#c9d57d', 26) + dripSet(r, '#c9d57d', '#f4f9cf', 50, 150);
  s += topSurface('#f4f8d0');
  s += crumbs(r, ['#6f8a2f', '#8aa63c', '#a9c05a', '#556b22', '#dcdca4'], 190, [11, 22], 32);
  s += mound(r, 190, ['#6e8b2e', '#8ba83d', '#a8c058', '#5a7424', '#c9876f'], { rx: 300, ry: 55, h: 78 });
  // white chocolate shards
  s += `<g stroke="#d6c8a4" stroke-width="1.5" stroke-linejoin="round">
    <polygon points="690,566 722,338 774,560" fill="url(#white)"/>
    <polygon points="792,560 852,252 904,548" fill="url(#white)"/>
    <polygon points="884,556 984,334 966,560" fill="url(#white)"/></g>
    <g stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"><path d="M728 372 L752 520"/><path d="M856 292 L884 500"/><path d="M972 372 L956 520"/></g>`;
  s += twig(r, 612, 580, 230, -118, 9) + twig(r, 990, 574, 240, -62, 9) + twig(r, 700, 560, 170, -100, 6);
  s += leaf(640, 590, 90, -150, '#7f9a3c') + leaf(960, 590, 96, -32, '#7f9a3c');
  s += floret(600, 608, 28) + floret(668, 648, 24) + floret(930, 652, 24) + floret(1000, 606, 28) + floret(800, 668, 24);
  s += blossom(652, 548, 22, '#fffaf0', '#e6b85a', 10) + blossom(956, 528, 24, '#fffaf0', '#e6b85a', -8) + blossom(742, 498, 17, '#fffaf0', '#e6b85a', 20);
  // pistachios resting on the stand
  for (const [x, y, rot] of [[300, 1072, 20], [350, 1102, -30], [1296, 1082, 35], [1250, 1110, -15]]) {
    s += `<g transform="translate(${x} ${y}) rotate(${rot})"><ellipse rx="22" ry="14" fill="#8aa63c" stroke="#556b22" stroke-width="2"/><ellipse cx="-6" cy="-4" rx="8" ry="4" fill="#fff" opacity=".3"/></g>`;
  }
  return svg('Pistachio Velvet cake on a marble stand', defs, s);
};

/* ============================== 2. Vanilla Blossom ============================== */
const vanilla = () => {
  const r = rng(21);
  const defs =
    lin('side', ['#e2cf9b', '#f1e3bf', '#fdf6e0', '#f2e4c1', '#dfcb96']) + rad('top', '#fffaf0', '#f5e8c8');
  let s = body();
  // diagonal buttercream swoops
  s += '<g clip-path="url(#bodyClip)" fill="none" stroke-linecap="round">';
  for (let i = 0; i < 9; i++) {
    const x0 = 300 + i * 118;
    const d = `M${x0} 640 C ${x0 + 90} 720, ${x0 + 210} 800, ${x0 + 270} 1010`;
    s += `<path d="${d}" stroke="#dcc58c" stroke-width="9" opacity=".75"/><path d="${d}" stroke="#ffffff" stroke-width="4" opacity=".7" transform="translate(-5 -4)"/>`;
  }
  s += '</g>';
  s += topSurface('#ffffff');
  // piped pearls on the rim and along the base
  for (let i = 0; i < 34; i++) {
    const t = Math.PI * (0.035 + (0.93 * i) / 33);
    s += `<circle cx="${f(800 + 430 * Math.cos(t))}" cy="${f(1010 + 96 * Math.sin(t) - 6)}" r="12" fill="#fbf0d6" stroke="#dcc68f" stroke-width="1.5"/>`;
  }
  for (let i = 0; i < 28; i++) {
    const t = Math.PI * (0.03 + (0.94 * i) / 27);
    s += `<circle cx="${f(800 + 412 * Math.cos(t))}" cy="${f(644 + 90 * Math.sin(t))}" r="9" fill="#fffaf0" stroke="#e6d6a8" stroke-width="1.2"/>`;
  }
  // flowers
  s += leaf(620, 575, 150, -152, '#4f7a3a') + leaf(980, 575, 160, -28, '#4f7a3a') + leaf(740, 440, 110, -102, '#5f8a45') + leaf(870, 430, 120, -68, '#5f8a45') + leaf(560, 620, 110, -172, '#5f8a45') + leaf(1040, 625, 112, -8, '#5f8a45');
  s += twig(r, 600, 580, 240, -126, 9) + twig(r, 1000, 580, 250, -54, 9) + twig(r, 800, 520, 200, -92, 8);
  const pink = ['#c75a76', '#e78aa1', '#f6b6c4'];
  const cream = ['#d9b894', '#f3d9c2', '#fdf0e4'];
  const deep = ['#b84a69', '#d96f8c', '#f09db3'];
  s += rose(868, 452, 88, cream, 12) + rose(702, 474, 76, pink, -20) + rose(966, 546, 58, pink, 30) + rose(790, 576, 66, deep, 8) + rose(618, 584, 46, cream, -10);
  s += blossom(580, 520, 22) + blossom(1016, 476, 24, '#fffaf0', '#e6b85a', 14) + blossom(900, 600, 20, '#fffaf0', '#e6b85a', 30) + blossom(700, 610, 18);
  for (const [x, y] of [[560, 470], [1040, 540], [760, 400], [930, 380], [680, 420]]) s += flake(x, y, 0.9);
  // petals resting on the stand
  for (const [x, y, rot] of [[320, 1070, 25], [372, 1100, -40], [1290, 1078, 30], [1236, 1108, -20]]) {
    s += `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0 0 C 12 -16, 34 -16, 40 0 C 34 14, 12 14, 0 0 Z" fill="#ec9bb0" stroke="#c75a76" stroke-width="1.5" stroke-opacity=".6"/></g>`;
  }
  return svg('Vanilla Blossom cake on a marble stand', defs, s);
};

/* ============================== 3. Hazelnut Dream ============================== */
const curl = (x, y, len, rot) =>
  `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="${-len / 2}" y="-30" width="${len}" height="60" rx="30" fill="url(#curl)" stroke="#2b1208" stroke-opacity=".5" stroke-width="1.5"/><ellipse cx="${len / 2 - 6}" cy="0" rx="18" ry="30" fill="#3a1a0e"/><path d="M${len / 2 - 6} -17 a10 16 0 1 1 -3 30" fill="none" stroke="#a9693f" stroke-width="3.5" stroke-linecap="round"/><path d="M${-len / 2 + 22} -14 H${len / 2 - 26}" stroke="#e0a874" stroke-width="4" opacity=".6" stroke-linecap="round"/></g>`;

const hazelnut = (x, y, s = 1, rot = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M0 -46 C 34 -40, 46 -8, 36 22 C 26 46, -26 46, -36 22 C -46 -8, -34 -40, 0 -46 Z" fill="url(#nut)" stroke="#5a3012" stroke-width="2"/><path d="M-13 -44 Q0 -58 13 -44 Z" fill="#4b2610"/><ellipse cx="-13" cy="-12" rx="8" ry="14" fill="#fff" opacity=".3" transform="rotate(-20 -13 -12)"/></g>`;

const hazel = () => {
  const r = rng(33);
  const defs =
    lin('side', ['#37190d', '#63361f', '#8a5236', '#683922', '#35170b']) +
    rad('top', '#52291a', '#2c1209') +
    lin('curl', ['#c98f62', '#7d4829', '#3e1d0f'], true) +
    `<radialGradient id="nut" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#e8b57a"/><stop offset=".55" stop-color="#a8692a"/><stop offset="1" stop-color="#6b3b16"/></radialGradient>`;
  let s = body();
  // glossy streaks on the side
  s += `<g clip-path="url(#bodyClip)"><path d="M470 700 Q440 860 480 990 L520 990 Q492 860 522 700 Z" fill="#fff" opacity=".16"/><path d="M1090 690 Q1070 820 1096 960 L1118 960 Q1100 820 1112 690 Z" fill="#fff" opacity=".1"/></g>`;
  s += band('#3a1b0e', 26) + dripSet(r, '#3a1b0e', '#b57a52', 56, 160);
  s += topSurface('#c58a5e');
  s += `<ellipse cx="620" cy="620" rx="120" ry="14" fill="#fff" opacity=".1"/>`;
  s += crumbs(r, ['#c58a3a', '#a8692a', '#e0b062', '#7a4a22', '#d99a4a'], 190, [11, 22], 30);
  s += curl(680, 548, 150, -24) + curl(930, 520, 160, 16) + curl(790, 440, 150, -6) + curl(1010, 580, 130, 30) + curl(620, 600, 120, -34);
  s += hazelnut(760, 600, 1.05, -10) + hazelnut(880, 606, 1, 12) + hazelnut(840, 520, 0.9, 5) + hazelnut(970, 560, 0.9, 25) + hazelnut(690, 590, 0.85, -25);
  for (const [x, y, k] of [[700, 450, 1.1], [860, 410, 1], [940, 460, 0.9], [1040, 600, 1], [600, 540, 0.9], [770, 640, 1], [840, 660, 0.9], [680, 640, 0.8]]) s += flake(x, y, k);
  // hazelnuts and chocolate on the stand
  s += hazelnut(318, 1068, 0.7, 20) + hazelnut(376, 1098, 0.6, -40) + hazelnut(1296, 1082, 0.7, -15);
  s += `<g transform="translate(1236 1104) rotate(-14)"><rect x="-34" y="-20" width="68" height="40" rx="5" fill="#4a2515" stroke="#2b1208" stroke-width="2"/><path d="M-34 0H34M0 -20V20" stroke="#8a5236" stroke-width="2"/></g>`;
  return svg('Hazelnut Dream cake on a marble stand', defs, s);
};

/* ============================== 4. Mango Éclat ============================== */
const cube = (x, y, s) => {
  const p = (dx, dy) => `${f(x + dx * s)},${f(y + dy * s)}`;
  return `<g stroke="#b9700a" stroke-width="1.5" stroke-linejoin="round" stroke-opacity=".6">
    <polygon points="${p(0, -0.55)} ${p(0.62, -0.25)} ${p(0, 0.05)} ${p(-0.62, -0.25)}" fill="#ffcb47"/>
    <polygon points="${p(-0.62, -0.25)} ${p(0, 0.05)} ${p(0, 0.75)} ${p(-0.62, 0.45)}" fill="#f5a312"/>
    <polygon points="${p(0, 0.05)} ${p(0.62, -0.25)} ${p(0.62, 0.45)} ${p(0, 0.75)}" fill="#e18a0c"/></g>`;
};

const mango = () => {
  const r = rng(45);
  const defs =
    lin('side', ['#cc800b', '#ee9f1a', '#ffd26a', '#f3af29', '#c77c0a']) + rad('top', '#ffe28f', '#f6b02a');
  let s = body();
  s += `<g clip-path="url(#bodyClip)"><path d="M474 700 Q442 860 484 1000 L528 1000 Q494 860 526 700 Z" fill="#fff" opacity=".34"/><path d="M1100 690 Q1082 820 1104 960 L1126 960 Q1108 820 1120 690 Z" fill="#fff" opacity=".18"/></g>`;
  s += topSurface('#fff1c4');
  s += `<ellipse cx="650" cy="618" rx="150" ry="16" fill="#fff" opacity=".28"/>`;
  s += crumbs(r, ['#fff6e2', '#f3dfb4', '#e8c98a', '#fffaf0', '#f6e7c4'], 200, [8, 17], 28);
  // mango cubes, back to front
  const cubes = [[730, 540, 62], [830, 520, 66], [930, 545, 60], [680, 590, 60], [780, 575, 64], [880, 590, 62], [980, 600, 56], [740, 632, 58], [840, 638, 60], [930, 642, 54]];
  s += cubes.sort((a, b) => a[1] - b[1]).map(([x, y, k]) => cube(x, y, k)).join('');
  // dark chocolate curls
  s += `<g fill="none" stroke-linecap="round"><path d="M800 520 C 800 420, 760 350, 720 300" stroke="#3a1a0e" stroke-width="22"/><path d="M794 520 C 794 430, 758 362, 722 316" stroke="#8b5a38" stroke-width="4" opacity=".8"/><path d="M866 520 C 880 420, 930 350, 984 292" stroke="#3a1a0e" stroke-width="22"/><path d="M860 520 C 874 430, 926 364, 980 308" stroke="#8b5a38" stroke-width="4" opacity=".8"/></g>`;
  s += leaf(640, 600, 80, -160, '#4f9a5a') + leaf(1010, 610, 84, -20, '#4f9a5a') + leaf(780, 480, 70, -110, '#5aa866');
  s += blossom(652, 596, 22) + blossom(1008, 566, 24, '#fffaf0', '#e6b85a', 12) + blossom(820, 470, 16, '#fffaf0', '#e6b85a', 30);
  s += flake(700, 470, 1) + flake(930, 480, 1) + flake(580, 620, 0.9);
  // fruit and leaves on the stand
  s += cube(328, 1046, 46) + cube(382, 1076, 38) + cube(1276, 1056, 44);
  s += leaf(258, 1040, 80, -30, '#4f9a5a') + leaf(1330, 1052, 80, -150, '#4f9a5a');
  return svg('Mango Éclat cake on a marble stand', defs, s);
};

/* ------------------------------ write files ------------------------------ */
mkdirSync(OUT, { recursive: true });
const files = {
  'pistachio-velvet.svg': pistachio(),
  'vanilla-blossom.svg': vanilla(),
  'hazelnut-dream.svg': hazel(),
  'mango-eclat.svg': mango(),
};
for (const [name, data] of Object.entries(files)) {
  writeFileSync(join(OUT, name), data);
  console.log(`wrote public/images/hero/${name}  (${Math.round(data.length / 1024)} KB)`);
}