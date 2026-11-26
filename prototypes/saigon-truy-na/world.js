'use strict';
// world.js: the tile map of Quận 1, its landmarks, and the cached ground drawing.

const T = 16, BLK = 24, RW = 6, NBX = 8, NBY = 6, MW = 10, MN = 10, ME = 16, MS = 14;
const MAPW = MW + NBX * BLK + RW + ME, MAPH = MN + NBY * BLK + RW + MS;
const WORLD_W = MAPW * T, WORLD_H = MAPH * T;
const SEG = BLK * T; // px between two intersections
const ROAD = 0, WALK = 1, BLD = 2, WATER = 3, ALLEY = 4, GRASS = 5, PLAZA = 6, PIER = 7;
const tiles = new Uint8Array(MAPW * MAPH);
const RIVER_X = MW + NBX * BLK + RW + 2;   // first river column (tiles)
const CANAL_Y = MN + NBY * BLK + RW + 2;   // first canal row (tiles)
const V_NAMES = ['Cống Quỳnh', 'Nguyễn Thái Học', 'Nam Kỳ Khởi Nghĩa', 'Pasteur', 'Hai Bà Trưng', 'Đồng Khởi', 'Nguyễn Huệ', 'Hồ Tùng Mậu', 'Tôn Đức Thắng'];
const H_NAMES = ['Điện Biên Phủ', 'Nguyễn Thị Minh Khai', 'Lê Duẩn', 'Lý Tự Trọng', 'Lê Lợi', 'Hàm Nghi', 'Võ Văn Kiệt'];
const nodeX = ix => (MW + ix * BLK + RW / 2) * T;
const nodeY = iy => (MN + iy * BLK + RW / 2) * T;
const blockX0 = bx => MW + bx * BLK + RW;  // tile of the block's west sidewalk
const blockY0 = by => MN + by * BLK + RW;
function tileAt(tx, ty) { return tx < 0 || ty < 0 || tx >= MAPW || ty >= MAPH ? BLD : tiles[ty * MAPW + tx]; }
function setT(tx, ty, v) { if (tx >= 0 && ty >= 0 && tx < MAPW && ty < MAPH) tiles[ty * MAPW + tx] = v; }
function fillT(x, y, w, h, v) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setT(i, j, v); }

const SPECIAL = {
  '2,1': 'palace', '4,2': 'cathedral', '5,3': 'opera', '2,4': 'market', '6,5': 'bitexco',
  '0,4': 'park', '1,4': 'park', '3,3': 'hospital', '6,1': 'police', '0,1': 'garage', '6,2': 'showroom',
  '0,5': 'backpack', '1,5': 'backpack',
};
const PLACE_NAMES = {
  palace: 'Dinh Độc Lập', cathedral: 'Nhà thờ Đức Bà', opera: 'Nhà hát Thành phố', market: 'Chợ Bến Thành',
  bitexco: 'Tháp Bitexco', park: 'Công viên 23/9', hospital: 'Bệnh viện Quận 1', police: 'Đồn công an',
  garage: 'Gara Nguyễn Thái Học', showroom: 'Showroom siêu xe', backpack: 'Phố Tây Bùi Viện',
};
const ROOFS = ['#c96a4a', '#d9825b', '#e0b25b', '#e8d7b0', '#bfc7cc', '#9fb7c9', '#d98f8f', '#b6c98a', '#e6a3b5', '#c2a37a', '#f0e2c8', '#8fa9a6', '#d4c06a', '#a7c4d8'];
const SIGNS = ['#c0392b', '#2471a3', '#f1c40f', '#27ae60', '#e67e22', '#8e44ad', '#ecf0f1', '#e84393'];
const NEON = ['#ff3db5', '#2ff0ff', '#ffe94a', '#7dff4a', '#ff7a2f'];
const lots = [], specials = [], blocks = [], boats = [];
const treeGrid = new Map(); // chunk key -> trees
const PLACES = {};
const CH = 512, CS = 2;      // ground chunk size (world px) and its pixels per world px

function rowLots(x, y, w, h, face, kind) {
  let cx = x;
  while (cx < x + w) {
    let lw = [2, 3, 3, 4, 5][Math.floor(rng() * 5)];
    if (x + w - cx - lw < 2) lw = x + w - cx;
    fillT(cx, y, lw, h, BLD);
    lots.push({
      x: cx, y, w: lw, h, face, kind,
      color: pick(ROOFS), sign: kind === 'backpack' ? pick(NEON) : pick(SIGNS),
      tall: rng() < (kind === 'backpack' ? 0.04 : kind === 'margin' ? 0.2 : 0.1),
      tank: rng() < 0.6, solar: rng() < 0.12, garden: rng() < 0.12, ac: Math.floor(rng() * 3),
    });
    cx += lw;
  }
}
function colLots(x, y, w, h, face) { // a strip split along y
  let cy = y;
  while (cy < y + h) {
    let lh = [2, 3, 3, 4, 5][Math.floor(rng() * 5)];
    if (y + h - cy - lh < 2) lh = y + h - cy;
    fillT(x, cy, w, lh, BLD);
    lots.push({ x, y: cy, w, h: lh, face, kind: 'margin', color: pick(ROOFS), sign: pick(SIGNS), tall: rng() < 0.2, tank: rng() < 0.6, solar: rng() < 0.12, garden: rng() < 0.1, ac: Math.floor(rng() * 3) });
    cy += lh;
  }
}
function genLots(ix0, iy0, kind) {
  const r = rng();
  const at = kind === 'backpack' ? 'x' : r < 0.28 ? '' : r < 0.58 ? 'v' : r < 0.88 ? 'h' : 'x';
  const av = at === 'v' || at === 'x', ah = at === 'h' || at === 'x';
  if (av) fillT(ix0 + 7, iy0, 1, 14, ALLEY);
  if (ah) fillT(ix0, iy0 + 7, 14, 1, ALLEY);
  const xs = av ? [[ix0, 7], [ix0 + 8, 6]] : [[ix0, 14]];
  const ys = ah ? [[iy0, 7, 'n'], [iy0 + 8, 6, 's']] : [[iy0, 7, 'n'], [iy0 + 7, 7, 's']];
  for (const [x, w] of xs) for (const [y, h, f] of ys) rowLots(x, y, w, h, f, kind);
  return { av, ah };
}
function genSpecial(kind, x, y, bx, by) {
  specials.push({ kind, x, y, bx, by });
  const P = (a, b, w, h) => fillT(x + a, y + b, w, h, PLAZA);
  const B = (a, b, w, h) => fillT(x + a, y + b, w, h, BLD);
  const G = (a, b, w, h) => fillT(x + a, y + b, w, h, GRASS);
  switch (kind) {
    case 'park': G(0, 0, 14, 14); P(6, 0, 2, 14); P(0, 6, 14, 2); break;
    case 'palace': G(0, 0, 14, 14); B(3, 3, 8, 5); P(3, 8, 8, 1); P(6, 9, 2, 5); break;
    case 'cathedral': P(0, 0, 14, 14); B(5, 3, 4, 10); B(3, 8, 8, 2); B(4, 2, 2, 2); B(8, 2, 2, 2); break;
    case 'opera': P(0, 0, 14, 14); B(2, 3, 10, 8); break;
    case 'market': P(0, 0, 14, 14); B(1, 2, 12, 11); B(6, 1, 2, 1); break;
    case 'bitexco':
      P(0, 0, 14, 14);
      for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) {
        if (((i + 0.5 - 7) / 3.3) ** 2 + ((j + 0.5 - 7) / 4.3) ** 2 < 1) setT(x + i, y + j, BLD);
      }
      break;
    case 'hospital': P(0, 0, 14, 14); B(1, 3, 12, 10); break;
    case 'police': P(0, 0, 14, 14); B(2, 5, 10, 8); break;
    case 'garage': P(0, 0, 14, 14); B(0, 1, 8, 12); break;
    case 'showroom': P(0, 0, 14, 14); B(1, 6, 12, 7); break;
  }
}
function addTree(x, y, r) {
  const k = Math.floor(x / CH) + ',' + Math.floor(y / CH);
  let a = treeGrid.get(k); if (!a) treeGrid.set(k, a = []);
  a.push({ x, y, r });
}
function sidePoint(bx, by, s, along = 0.5) { // a point on a block's sidewalk, in the middle of side s
  const x0 = blockX0(bx) * T, y0 = blockY0(by) * T, S = 18 * T;
  if (s === 'n') return { x: x0 + S * along, y: y0 + 16 };
  if (s === 's') return { x: x0 + S * along, y: y0 + S - 16 };
  if (s === 'w') return { x: x0 + 16, y: y0 + S * along };
  return { x: x0 + S - 16, y: y0 + S * along };
}

function genWorld() {
  tiles.fill(BLD);
  const netW = NBX * BLK + RW, netH = NBY * BLK + RW;
  fillT(MW - 2, MN - 2, netW + 4, netH + 4, WALK);
  for (let iy = 0; iy <= NBY; iy++) fillT(MW, MN + iy * BLK, netW, RW, ROAD);
  for (let ix = 0; ix <= NBX; ix++) fillT(MW + ix * BLK, MN, RW, netH, ROAD);
  for (let by = 0; by < NBY; by++) for (let bx = 0; bx < NBX; bx++) {
    const kind = SPECIAL[bx + ',' + by] || 'normal';
    const x0 = blockX0(bx), y0 = blockY0(by);
    const b = { bx, by, kind, x0, y0, av: false, ah: false };
    if (kind === 'normal' || kind === 'backpack') Object.assign(b, genLots(x0 + 2, y0 + 2, kind));
    else genSpecial(kind, x0 + 2, y0 + 2, bx, by);
    blocks.push(b);
  }
  rowLots(0, 0, RIVER_X - 2, MN - 2, 's', 'margin');
  colLots(0, MN - 2, MW - 2, CANAL_Y - (MN - 2), 'e');
  rowLots(0, CANAL_Y + 8, RIVER_X, MAPH - CANAL_Y - 8, 'n', 'margin');
  fillT(RIVER_X, 0, MAPW - RIVER_X, MAPH, WATER);
  fillT(0, CANAL_Y, RIVER_X, 8, WATER);
  const pierY = Math.round(nodeY(5) / T) - 4;
  fillT(RIVER_X, pierY, 9, 8, PIER);
  // places
  const mk = blocks.find(b => b.kind === 'market');
  PLACES.start = sidePoint(mk.bx, mk.by, 'n', 0.3);
  PLACES.m1 = sidePoint(mk.bx, mk.by, 'n', 0.62);
  PLACES.m1to = sidePoint(4, 2, 'n', 0.5);
  PLACES.m2 = sidePoint(1, 5, 'n', 0.5);
  PLACES.m2to = sidePoint(2, 1, 's', 0.5);
  PLACES.m3 = sidePoint(5, 3, 's', 0.5);
  PLACES.m3cps = [[6, 4], [8, 4], [8, 1], [4, 0], [1, 1], [1, 4], [5, 4]].map(([ix, iy]) => ({ x: nodeX(ix), y: nodeY(iy) }));
  PLACES.m4 = sidePoint(5, 2, 's', 0.5);
  PLACES.pier = { x: (RIVER_X + 4) * T, y: (pierY + 4) * T };
  PLACES.m5 = { x: (RIVER_X + 1.5) * T, y: (pierY + 1.5) * T };
  PLACES.sport = { x: (blockX0(6) + 9) * T, y: (blockY0(2) + 4.9) * T };
  PLACES.garage = { x: (blockX0(0) + 2 + 11) * T, y: (blockY0(1) + 9) * T };
  PLACES.hospital = sidePoint(3, 3, 'n', 0.5);
  PLACES.police = sidePoint(6, 1, 's', 0.5);
  PLACES.policeLot = { x: (blockX0(6) + 2) * T, y: (blockY0(1) + 2) * T };
  // trees along the curbs, in the parks, on the river walk
  for (const b of blocks) {
    const X0 = b.x0 * T, Y0 = b.y0 * T, S = 18 * T;
    for (let k = 40; k <= S - 40; k += 46) {
      const pts = [[X0 + k, Y0 + 5, 0, 1], [X0 + k, Y0 + S - 5, 0, -1], [X0 + 5, Y0 + k, 1, 0], [X0 + S - 5, Y0 + k, -1, 0]];
      for (const [x, y, nx, ny] of pts) {
        if (tileAt(Math.floor((x + nx * 30) / T), Math.floor((y + ny * 30) / T)) === ALLEY) continue;
        addTree(x, y, 8 + vhash(x, y) * 4);
      }
    }
  }
  for (let ty = 0; ty < MAPH; ty++) for (let tx = 0; tx < MAPW; tx++) {
    if (tiles[ty * MAPW + tx] === GRASS && vhash(tx, ty) < 0.14) addTree(tx * T + 8 + (vhash(ty, tx) - 0.5) * 8, ty * T + 8, 9 + vhash(tx + 1, ty) * 6);
  }
  for (let y = 40; y < CANAL_Y * T - 20; y += 58) {
    const x = (RIVER_X - 1) * T + 4;
    if (Math.abs(y - PLACES.pier.y) > 90) addTree(x, y, 8 + vhash(3, y) * 3);
  }
  for (let x = 40; x < (RIVER_X - 2) * T; x += 58) addTree(x, (CANAL_Y - 1) * T + 4, 8 + vhash(x, 5) * 3);
  // boats on the river
  for (let i = 0; i < 9; i++) {
    const near = i < 3;
    boats.push({
      x: near ? (RIVER_X + 10.5) * T + i * 2 : (RIVER_X + 3 + vhash(i, 1) * 10) * T,
      y: near ? (pierY + 1 + i * 2.8) * T : 200 + vhash(i, 2) * (WORLD_H - 400),
      a: near ? 0 : Math.PI / 2 + (vhash(i, 4) - 0.5) * 0.3,
      len: near ? 40 : 46 + vhash(i, 3) * 40, kind: near ? 'tour' : vhash(i, 6) < 0.5 ? 'barge' : 'tour',
    });
  }
}

// ---- Places and street names -----------------------------------------------------------
function blockAt(x, y) {
  const bx = Math.floor((x / T - MW - RW) / BLK), by = Math.floor((y / T - MN - RW) / BLK);
  if (bx < 0 || by < 0 || bx >= NBX || by >= NBY) return null;
  const lx = x / T - blockX0(bx), ly = y / T - blockY0(by);
  if (lx < 0 || ly < 0 || lx >= 18 || ly >= 18) return null;
  return blocks[by * NBX + bx];
}
function streetName(x, y) {
  if (x >= RIVER_X * T) return Math.abs(y - PLACES.pier.y) < 70 && x < (RIVER_X + 9) * T ? 'Bến Bạch Đằng' : 'Sông Sài Gòn';
  if (y >= CANAL_Y * T) return 'Kênh Bến Nghé';
  const ix = clamp(Math.round((x - nodeX(0)) / SEG), 0, NBX), iy = clamp(Math.round((y - nodeY(0)) / SEG), 0, NBY);
  const inNet = x > nodeX(0) - 60 && x < nodeX(NBX) + 60 && y > nodeY(0) - 60 && y < nodeY(NBY) + 60;
  const onV = inNet && Math.abs(x - nodeX(ix)) <= 50, onH = inNet && Math.abs(y - nodeY(iy)) <= 50;
  if (onV && onH) return V_NAMES[ix] + ' × ' + H_NAMES[iy];
  if (onV) return V_NAMES[ix];
  if (onH) return H_NAMES[iy];
  const b = blockAt(x, y);
  if (b && b.kind !== 'normal') return PLACE_NAMES[b.kind];
  if (tileAt(Math.floor(x / T), Math.floor(y / T)) === ALLEY) return 'Hẻm ' + (Math.abs(x - nodeX(ix)) < Math.abs(y - nodeY(iy)) ? V_NAMES[ix] : H_NAMES[iy]);
  return Math.abs(x - nodeX(ix)) < Math.abs(y - nodeY(iy)) ? V_NAMES[ix] : H_NAMES[iy];
}
const LABELS = [];
function genLabels() {
  for (let iy = 0; iy <= NBY; iy++) for (let ix = 0; ix < NBX; ix++) LABELS.push({ x: (nodeX(ix) + nodeX(ix + 1)) / 2, y: nodeY(iy), s: H_NAMES[iy], v: false });
  for (let ix = 0; ix <= NBX; ix++) for (let iy = 0; iy < NBY; iy++) LABELS.push({ x: nodeX(ix), y: (nodeY(iy) + nodeY(iy + 1)) / 2, s: V_NAMES[ix], v: true });
  for (const S of specials) if (S.kind !== 'park' || S.bx === 0) LABELS.push({ x: (S.x + 7) * T, y: (S.y + 7) * T + (S.kind === 'park' ? 0 : 0), s: S.kind === 'park' ? PLACE_NAMES.park : PLACE_NAMES[S.kind], place: true, ox: S.kind === 'park' ? SEG / 2 : 0 });
  LABELS.push({ x: (RIVER_X + 8) * T, y: 900, s: 'Sông Sài Gòn', place: true, ox: 0 });
  LABELS.push({ x: 1500, y: (CANAL_Y + 4) * T, s: 'Kênh Bến Nghé', place: true, ox: 0 });
  LABELS.push({ x: 1200, y: (CANAL_Y + 11) * T, s: 'Quận 4', place: true, ox: 0 });
  LABELS.push({ x: blockX0(0) * T + SEG, y: (blockY0(5) + 9) * T, s: PLACE_NAMES.backpack, place: true, ox: 0 });
}

// ---- The minimap image: one pixel a tile -------------------------------------------------
const mini = document.createElement('canvas');
function genMini() {
  mini.width = MAPW; mini.height = MAPH;
  const g = mini.getContext('2d'), img = g.createImageData(MAPW, MAPH);
  const C = [[205, 209, 214], [128, 134, 142], [58, 64, 74], [46, 106, 150], [100, 106, 116], [64, 128, 60], [150, 156, 164], [138, 106, 74]];
  for (let i = 0; i < tiles.length; i++) {
    const c = C[tiles[i]];
    img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

// ---- Ground drawing, cached in chunks --------------------------------------------------
const TILE_COL = ['#4a4e57', '#cbbca8', '#6a6058', '#2c78a4', '#978c7c', '#5c9e45', '#d9d1c3', '#a87c50'];
const chunkCache = new Map();
let chunkTick = 0;
function getChunk(cx, cy) {
  const key = cx + ',' + cy;
  let c = chunkCache.get(key);
  if (!c) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = CH * CS;
    const g = cv.getContext('2d');
    g.scale(CS, CS); g.translate(-cx * CH, -cy * CH);
    drawGround(g, cx * CH, cy * CH, CH, CH);
    c = { cv, used: 0 };
    chunkCache.set(key, c);
    if (chunkCache.size > 40) {
      let oldK = null, oldU = Infinity;
      for (const [k, v] of chunkCache) if (v.used < oldU) { oldU = v.used; oldK = k; }
      chunkCache.delete(oldK);
    }
  }
  c.used = ++chunkTick;
  return c.cv;
}
function line(g, x0, y0, x1, y1) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
function drawGround(g, X, Y, W, H) {
  const tx0 = Math.max(0, Math.floor(X / T) - 1), ty0 = Math.max(0, Math.floor(Y / T) - 1);
  const tx1 = Math.min(MAPW - 1, Math.floor((X + W) / T) + 1), ty1 = Math.min(MAPH - 1, Math.floor((Y + H) / T) + 1);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const t = tiles[ty * MAPW + tx], x = tx * T, y = ty * T;
    g.fillStyle = TILE_COL[t]; g.fillRect(x, y, T, T);
    if (t === ROAD) {
      for (let k = 0; k < 4; k++) {
        g.fillStyle = vhash(tx * 4 + k, ty) < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.13)';
        g.fillRect(x + vhash(tx, ty * 7 + k) * 15, y + vhash(tx * 5 + k, ty) * 15, 1.3, 1.3);
      }
    } else if (t === WALK) {
      g.fillStyle = 'rgba(90,70,50,0.16)';
      g.fillRect(x, y + 7.6, T, 0.8); g.fillRect(x, y + 15.6, T, 0.4);
      g.fillRect(x + (ty % 2 ? 4 : 12), y, 0.8, 7.6); g.fillRect(x + (ty % 2 ? 12 : 4), y + 8, 0.8, 8);
      if (vhash(tx, ty) < 0.06) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x + 3, y + 3, 4, 3); }
    } else if (t === PLAZA) {
      g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 0.6; g.strokeRect(x + 0.3, y + 0.3, T - 0.6, T - 0.6);
    } else if (t === GRASS) {
      g.fillStyle = 'rgba(30,80,20,0.35)';
      for (let k = 0; k < 4; k++) g.fillRect(x + vhash(tx + k, ty * 3) * 14, y + vhash(tx * 3, ty + k) * 14, 1.4, 2);
    } else if (t === WATER) {
      if (vhash(tx, ty) < 0.3) { g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x + 3, y + 7, 8, 1.2); }
      if (vhash(ty, tx) < 0.2) { g.fillStyle = 'rgba(0,30,60,0.15)'; g.fillRect(x + 1, y + 12, 11, 1.5); }
    } else if (t === ALLEY) {
      g.fillStyle = 'rgba(0,0,0,0.13)';
      for (let k = 0; k < 3; k++) g.fillRect(x + vhash(tx + k, ty) * 14, y + vhash(tx, ty + k) * 14, 1.5, 1.5);
      if (vhash(tx * 3, ty * 5) < 0.12) { g.fillStyle = '#3f8a35'; g.beginPath(); g.arc(x + 4, y + 4, 3, 0, 7); g.fill(); }
    } else if (t === PIER) {
      g.fillStyle = 'rgba(60,35,15,0.35)';
      for (let k = 0; k < 4; k++) g.fillRect(x, y + k * 4 + 3.4, T, 0.6);
    }
    // curbs and embankments
    if (t === WALK || t === PLAZA || t === GRASS) {
      g.fillStyle = '#8d8172';
      if (tileAt(tx, ty - 1) === ROAD) g.fillRect(x, y, T, 1.8);
      if (tileAt(tx, ty + 1) === ROAD) g.fillRect(x, y + T - 1.8, T, 1.8);
      if (tileAt(tx - 1, ty) === ROAD) g.fillRect(x, y, 1.8, T);
      if (tileAt(tx + 1, ty) === ROAD) g.fillRect(x + T - 1.8, y, 1.8, T);
    }
    if (t === WATER) {
      g.fillStyle = '#8f949a';
      if (tileAt(tx, ty - 1) !== WATER && ty > 0) g.fillRect(x, y, T, 2.5);
      if (tileAt(tx, ty + 1) !== WATER && ty < MAPH - 1) g.fillRect(x, y + T - 2.5, T, 2.5);
      if (tileAt(tx - 1, ty) !== WATER && tx > 0) g.fillRect(x, y, 2.5, T);
    }
  }
  // road markings
  for (let iy = 0; iy <= NBY; iy++) for (let ix = 0; ix < NBX; ix++) {
    const xa = nodeX(ix) + 48, xb = nodeX(ix + 1) - 48, cy = nodeY(iy);
    if (xb < X - 10 || xa > X + W + 10 || cy < Y - 60 || cy > Y + H + 60) continue;
    g.fillStyle = '#e3bd36'; g.fillRect(xa + 16, cy - 3, xb - xa - 32, 1.6); g.fillRect(xa + 16, cy + 1.4, xb - xa - 32, 1.6);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (let x = xa + 22; x < xb - 30; x += 26) { g.fillRect(x, cy - 25, 13, 1.4); g.fillRect(x, cy + 23.6, 13, 1.4); }
    g.fillStyle = 'rgba(245,245,245,0.85)';
    for (let y = cy - 44; y < cy + 40; y += 9) { g.fillRect(xa + 2, y, 11, 5); g.fillRect(xb - 13, y, 11, 5); }
  }
  for (let ix = 0; ix <= NBX; ix++) for (let iy = 0; iy < NBY; iy++) {
    const ya = nodeY(iy) + 48, yb = nodeY(iy + 1) - 48, cx = nodeX(ix);
    if (yb < Y - 10 || ya > Y + H + 10 || cx < X - 60 || cx > X + W + 60) continue;
    g.fillStyle = '#e3bd36'; g.fillRect(cx - 3, ya + 16, 1.6, yb - ya - 32); g.fillRect(cx + 1.4, ya + 16, 1.6, yb - ya - 32);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (let y = ya + 22; y < yb - 30; y += 26) { g.fillRect(cx - 25, y, 1.4, 13); g.fillRect(cx + 23.6, y, 1.4, 13); }
    g.fillStyle = 'rgba(245,245,245,0.85)';
    for (let x = cx - 44; x < cx + 40; x += 9) { g.fillRect(x, ya + 2, 5, 11); g.fillRect(x, yb - 13, 5, 11); }
  }
  const inR = (x, y, w, h, m) => x < X + W + m && x + w > X - m && y < Y + H + m && y + h > Y - m;
  // tree shadows
  for (let cy = Math.floor(Y / CH) - 1; cy <= Math.floor((Y + H) / CH); cy++) for (let cx = Math.floor(X / CH) - 1; cx <= Math.floor((X + W) / CH); cx++) {
    const a = treeGrid.get(cx + ',' + cy); if (!a) continue;
    g.fillStyle = 'rgba(0,0,0,0.2)';
    for (const t of a) if (inR(t.x - 20, t.y - 20, 40, 40, 0)) { g.beginPath(); g.arc(t.x + 5, t.y + 6, t.r, 0, 7); g.fill(); }
  }
  // buildings: shadows first, then roofs
  g.fillStyle = 'rgba(0,0,0,0.28)';
  for (const L of lots) {
    const x = L.x * T, y = L.y * T, w = L.w * T, h = L.h * T;
    if (!inR(x, y, w, h, 20)) continue;
    const o = L.tall ? 13 : 5; g.fillRect(x + o, y + o, w, h);
  }
  for (const L of lots) if (inR(L.x * T, L.y * T, L.w * T, L.h * T, 2)) drawLot(g, L);
  for (const b of blocks) if (b.kind === 'backpack' && inR(b.x0 * T, b.y0 * T, 18 * T, 18 * T, 4)) drawLights(g, b);
  for (const S of specials) if (inR(S.x * T - 40, S.y * T - 40, 14 * T + 80, 14 * T + 80, 0)) drawSpecial(g, S);
  for (const b of boats) if (inR(b.x - 60, b.y - 60, 120, 120, 0)) drawBoat(g, b);
}
function drawLot(g, L) {
  const x = L.x * T + 0.5, y = L.y * T + 0.5, w = L.w * T - 1, h = L.h * T - 1;
  const hx = vhash(L.x * 7, L.y * 3);
  if (L.tall) {
    g.fillStyle = '#9fb0bf'; g.fillRect(x, y, w, h);
    g.fillStyle = '#b9c8d4'; g.fillRect(x + 3, y + 3, w - 6, h - 6);
    g.strokeStyle = 'rgba(40,60,80,0.35)'; g.lineWidth = 0.7;
    for (let k = x + 8; k < x + w - 4; k += 8) line(g, k, y + 4, k, y + h - 4);
    g.fillStyle = '#7d8c99'; g.fillRect(x + w / 2 - 6, y + h / 2 - 5, 12, 10);
  } else {
    g.fillStyle = L.color; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h);
    g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 2, y, 2, h);
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
  }
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1; g.strokeRect(x, y, w, h);
  // sign strip on the street side
  const neon = L.kind === 'backpack';
  if (neon) g.globalAlpha = 0.35;
  for (let pass = neon ? 0 : 1; pass < 2; pass++) {
    const e = pass === 0 ? 2 : 0;
    g.fillStyle = L.sign;
    if (L.face === 'n') g.fillRect(x + 1 - e, y + 1 - e, w - 2 + 2 * e, 3.5 + 2 * e);
    else if (L.face === 's') g.fillRect(x + 1 - e, y + h - 4.5 - e, w - 2 + 2 * e, 3.5 + 2 * e);
    else if (L.face === 'e') g.fillRect(x + w - 4.5 - e, y + 1 - e, 3.5 + 2 * e, h - 2 + 2 * e);
    else g.fillRect(x + 1 - e, y + 1 - e, 3.5 + 2 * e, h - 2 + 2 * e);
    g.globalAlpha = 1;
  }
  if (L.tall) return;
  const back = L.face === 'n' ? 0.68 : L.face === 's' ? 0.32 : 0.5;
  if (L.tank) {
    const tx = x + w * (0.28 + 0.44 * hx), ty = y + h * back;
    circle(g, tx + 1.5, ty + 2, 4.5, 'rgba(0,0,0,0.3)');
    circle(g, tx, ty, 4.5, '#d9dfe4', '#6f7b85', 0.8);
    circle(g, tx - 1.3, ty - 1.3, 1.6, '#ffffff');
  }
  if (L.solar && w > 30) {
    const sx = x + w * 0.5 - 7, sy = y + h * (1 - back) - 5;
    g.fillStyle = '#2a3f6e'; g.fillRect(sx, sy, 14, 9);
    g.strokeStyle = '#8aa0c8'; g.lineWidth = 0.5; line(g, sx + 7, sy, sx + 7, sy + 9); line(g, sx, sy + 4.5, sx + 14, sy + 4.5);
  }
  if (L.garden) for (let k = 0; k < 5; k++) circle(g, x + 5 + vhash(L.x + k, L.y) * (w - 10), y + 5 + vhash(L.x, L.y + k) * (h - 10), 2.2, k % 2 ? '#3f8a35' : '#5aa847');
  for (let i = 0; i < L.ac && 8 + i * 7 < w; i++) {
    g.fillStyle = '#ececec'; g.fillRect(x + 4 + i * 7, y + h * (1 - back) - 2, 5, 4);
    g.strokeStyle = '#8a8a8a'; g.lineWidth = 0.5; g.strokeRect(x + 4 + i * 7, y + h * (1 - back) - 2, 5, 4);
  }
}
function drawLights(g, b) { // string lights over the backpacker alleys
  const ix0 = (b.x0 + 2) * T, iy0 = (b.y0 + 2) * T;
  for (let k = 0; k < 14 * T; k += 6) {
    circle(g, ix0 + 7 * T + 8, iy0 + k, 1.3, NEON[(k / 6) % 5]);
    circle(g, ix0 + k, iy0 + 7 * T + 8, 1.3, NEON[(k / 6 + 2) % 5]);
  }
}
function pyramid(g, x, y, w, h, cols) {
  const cx = x + w / 2, cy = y + h / 2;
  const tri = (ax, ay, bx, by, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.closePath(); g.fill(); };
  tri(x, y, x + w, y, cols[0]); tri(x + w, y, x + w, y + h, cols[1]); tri(x + w, y + h, x, y + h, cols[2]); tri(x, y + h, x, y, cols[3]);
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1; g.strokeRect(x, y, w, h);
}
function drawSpecial(g, S) {
  const X = S.x * T, Y = S.y * T;
  const shadow = (x, y, w, h, o) => { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + o, y + o, w, h); };
  const box = (x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); };
  switch (S.kind) {
    case 'park': {
      circle(g, X + 112, Y + 112, 21, '#e8e2d4'); circle(g, X + 112, Y + 112, 16, '#5db6e3'); circle(g, X + 112, Y + 112, 4, '#e9f7ff');
      for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; circle(g, X + 112 + Math.cos(a) * 28, Y + 112 + Math.sin(a) * 28, 2.4, k % 2 ? '#ff5d8f' : '#ffd23a'); }
      g.fillStyle = '#7a4f2a';
      for (const [bx, by, bw, bh] of [[20, 90, 14, 4], [190, 90, 14, 4], [90, 20, 4, 14], [90, 190, 4, 14], [60, 128, 14, 4], [150, 128, 14, 4]]) g.fillRect(X + bx, Y + by, bw, bh);
      break;
    }
    case 'palace': {
      for (let k = 0; k < 14; k += 2) { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(X, Y + k * T, 224, T); }
      circle(g, X + 112, Y + 178, 17, '#efe9dc'); circle(g, X + 112, Y + 178, 12, '#5db6e3'); circle(g, X + 112, Y + 178, 3.5, '#e9f7ff');
      shadow(X + 48, Y + 48, 128, 80, 10); box(X + 48, Y + 48, 128, 80, '#f2f1ec');
      g.fillStyle = '#cfd3d8'; g.fillRect(X + 58, Y + 58, 108, 60);
      g.strokeStyle = '#b3b8be'; g.lineWidth = 1;
      for (let x = X + 51; x < X + 175; x += 5) { line(g, x, Y + 49, x, Y + 56); line(g, x, Y + 120, x, Y + 127); }
      box(X + 98, Y + 74, 28, 28, '#e7e9ec');
      g.fillStyle = '#d0021b'; g.fillRect(X + 108, Y + 82, 10, 7); g.fillStyle = '#ffd400'; g.fillRect(X + 112, Y + 84.5, 2, 2);
      g.strokeStyle = '#2d3238'; g.lineWidth = 1.5; g.strokeRect(X + 1, Y + 1, 222, 222);
      break;
    }
    case 'cathedral': {
      g.fillStyle = '#5c9e45'; g.beginPath(); g.ellipse(X + 112, Y + 14, 36, 10, 0, 0, 7); g.fill();
      circle(g, X + 112, Y + 14, 5, '#f4f4f4', '#777');
      for (const [x, y, w, h] of [[80, 48, 64, 160], [48, 128, 128, 32], [64, 32, 32, 32], [128, 32, 32, 32]]) shadow(X + x, Y + y, w, h, 11);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(X + 123, Y + 219, 32, 0, Math.PI); g.fill();
      g.fillStyle = '#b4553e'; g.beginPath(); g.arc(X + 112, Y + 206, 32, 0, Math.PI); g.fill();
      box(X + 80, Y + 48, 64, 160, '#b4553e'); box(X + 48, Y + 128, 128, 32, '#b4553e');
      g.fillStyle = '#8a3a2b'; g.fillRect(X + 84, Y + 52, 56, 152); g.fillRect(X + 52, Y + 132, 120, 24);
      g.fillStyle = '#5d2418'; g.fillRect(X + 111, Y + 52, 2, 152); g.fillRect(X + 52, Y + 143, 120, 2);
      for (const tx of [64, 128]) {
        box(X + tx, Y + 32, 32, 32, '#b4553e');
        pyramid(g, X + tx + 3, Y + 35, 26, 26, ['#9aa3ab', '#6f7880', '#7d868e', '#8b949c']);
        g.strokeStyle = '#2b2b2b'; g.lineWidth = 1.2; line(g, X + tx + 16, Y + 42, X + tx + 16, Y + 54); line(g, X + tx + 11, Y + 46, X + tx + 21, Y + 46);
      }
      break;
    }
    case 'opera': {
      shadow(X + 32, Y + 48, 160, 128, 9); box(X + 32, Y + 48, 160, 128, '#efe4cc');
      g.fillStyle = '#d8c49c'; rrect(g, X + 44, Y + 60, 136, 96, 12); g.fill();
      g.strokeStyle = '#b9a27a'; g.lineWidth = 1; for (let y = Y + 70; y < Y + 150; y += 10) line(g, X + 50, y, X + 174, y);
      for (let k = 0; k < 5; k++) { g.fillStyle = '#f6eedb'; g.beginPath(); g.arc(X + 56 + k * 28, Y + 176, 10, 0, Math.PI); g.fill(); g.strokeStyle = '#a8916a'; g.stroke(); }
      circle(g, X + 40, Y + 170, 11, '#a8916a', '#6e5b3a'); circle(g, X + 184, Y + 170, 11, '#a8916a', '#6e5b3a');
      circle(g, X + 112, Y + 108, 16, '#c9b083', '#8a744c', 1.2);
      break;
    }
    case 'market': {
      const um = ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#e67e22'];
      for (let k = 0; k < 14; k++) {
        circle(g, X + 10 + k * 15.5, Y + 216, 6, um[k % 5], 'rgba(0,0,0,0.4)');
        if (k > 1 && k < 13) { circle(g, X + 6, Y + 10 + k * 15, 5.5, um[(k + 2) % 5], 'rgba(0,0,0,0.4)'); circle(g, X + 218, Y + 10 + k * 15, 5.5, um[(k + 1) % 5], 'rgba(0,0,0,0.4)'); }
      }
      shadow(X + 16, Y + 32, 192, 176, 9); box(X + 16, Y + 32, 192, 176, '#e7dbc1');
      for (let k = 0; k < 5; k++) {
        g.fillStyle = '#b5563e'; g.fillRect(X + 24 + k * 37, Y + 42, 32, 158);
        g.fillStyle = '#7f3527'; g.fillRect(X + 24 + k * 37 + 15, Y + 42, 2, 158);
        g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(X + 24 + k * 37, Y + 42, 15, 158);
        if (k < 4) { g.fillStyle = '#c9d3d8'; g.fillRect(X + 24 + k * 37 + 32, Y + 42, 5, 158); }
      }
      shadow(X + 96, Y + 10, 32, 36, 12); box(X + 96, Y + 10, 32, 36, '#efe6cf');
      pyramid(g, X + 99, Y + 13, 26, 26, ['#a14a34', '#8a3d2b', '#953f2d', '#b3563e']);
      circle(g, X + 112, Y + 26, 6.5, '#ffffff', '#333', 1);
      g.strokeStyle = '#222'; g.lineWidth = 1; line(g, X + 112, Y + 26, X + 112, Y + 21.5); line(g, X + 112, Y + 26, X + 115.5, Y + 26);
      break;
    }
    case 'bitexco': {
      g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 1;
      for (let r = 80; r < 120; r += 12) { g.beginPath(); g.arc(X + 112, Y + 112, r, 0, 7); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.32)'; g.beginPath(); g.ellipse(X + 146, Y + 150, 54, 70, 0, 0, 7); g.fill();
      const gr = g.createLinearGradient(X + 60, Y + 44, X + 164, Y + 180);
      gr.addColorStop(0, '#d8eef9'); gr.addColorStop(0.5, '#7fb2d3'); gr.addColorStop(1, '#2f5f86');
      g.fillStyle = gr; g.beginPath(); g.ellipse(X + 112, Y + 112, 53, 69, 0, 0, 7); g.fill();
      g.strokeStyle = '#1c3550'; g.lineWidth = 1.5; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1;
      for (let k = 1; k <= 3; k++) { g.beginPath(); g.ellipse(X + 112 - k * 2, Y + 112 - k * 3, 53 - k * 12, 69 - k * 15, 0, 0, 7); g.stroke(); }
      circle(g, X + 152, Y + 62, 22, '#3b4148', '#1b1f24', 1.2);
      circle(g, X + 152, Y + 62, 17, null, '#ffd23a', 2);
      g.fillStyle = '#ffffff'; g.fillRect(X + 145, Y + 54, 3, 16); g.fillRect(X + 156, Y + 54, 3, 16); g.fillRect(X + 145, Y + 60.5, 14, 3);
      break;
    }
    case 'hospital': {
      g.strokeStyle = '#e03a3a'; g.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) line(g, X + 30 + k * 30, Y + 4, X + 30 + k * 30, Y + 40);
      shadow(X + 16, Y + 48, 192, 160, 9); box(X + 16, Y + 48, 192, 160, '#f3f4f2');
      g.fillStyle = '#dfe3e6'; g.fillRect(X + 26, Y + 58, 172, 140);
      g.fillStyle = '#e03a3a'; g.fillRect(X + 90, Y + 121, 44, 14); g.fillRect(X + 105, Y + 106, 14, 44);
      for (let k = 0; k < 6; k++) { g.fillStyle = '#c4c9cd'; g.fillRect(X + 36 + k * 26, Y + 180, 10, 8); }
      break;
    }
    case 'police': {
      g.fillStyle = 'rgba(255,255,255,0.8)';
      for (let k = 0; k < 7; k++) g.fillRect(X + 12 + k * 33, Y + 12, 1.5, 50);
      shadow(X + 32, Y + 80, 160, 128, 9); box(X + 32, Y + 80, 160, 128, '#e7c246');
      g.fillStyle = '#d9b23a'; g.fillRect(X + 42, Y + 96, 140, 102);
      g.fillStyle = '#1f4fb0'; g.fillRect(X + 32, Y + 80, 160, 9);
      circle(g, X + 112, Y + 147, 14, '#c0392b', '#7a1f16'); circle(g, X + 112, Y + 147, 6, '#ffd400');
      break;
    }
    case 'garage': {
      g.fillStyle = 'rgba(0,0,0,0.25)';
      for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(X + 150 + vhash(k, 1) * 60, Y + 30 + vhash(k, 2) * 160, 9, 5, 0, 0, 7); g.fill(); }
      for (let k = 0; k < 4; k++) { circle(g, X + 208, Y + 20 + k * 11, 5.5, '#1b1b1b', '#000'); circle(g, X + 208, Y + 20 + k * 11, 2.2, '#555'); }
      shadow(X, Y + 16, 128, 192, 8); box(X, Y + 16, 128, 192, '#9aa4ad');
      g.fillStyle = '#87919a'; for (let x = X + 4; x < X + 124; x += 5) g.fillRect(x, Y + 18, 1.5, 188);
      for (let k = 0; k < 16; k++) { g.fillStyle = k % 2 ? '#111' : '#f1c40f'; g.fillRect(X + 122, Y + 80 + k * 4, 6, 4); }
      break;
    }
    case 'showroom': {
      g.fillStyle = 'rgba(255,255,255,0.75)';
      for (let k = 0; k < 4; k++) { g.fillRect(X + 14 + k * 30, Y + 8, 1.5, 34); g.fillRect(X + 210 - k * 30, Y + 8, 1.5, 34); }
      circle(g, X + 112, Y + 78, 30, '#efefef', '#b5b5b5', 2);
      shadow(X + 16, Y + 96, 192, 112, 9);
      const gr = g.createLinearGradient(X + 16, Y + 96, X + 208, Y + 208);
      gr.addColorStop(0, '#cfe6f3'); gr.addColorStop(1, '#6f9cbc');
      g.fillStyle = gr; g.fillRect(X + 16, Y + 96, 192, 112);
      g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 0.8;
      for (let x = X + 32; x < X + 208; x += 16) line(g, x, Y + 96, x, Y + 208);
      for (let y = Y + 112; y < Y + 208; y += 16) line(g, X + 16, y, X + 208, y);
      g.strokeStyle = '#2d4b63'; g.lineWidth = 1.5; g.strokeRect(X + 16, Y + 96, 192, 112);
      break;
    }
  }
}
function drawBoat(g, b) {
  g.save(); g.translate(b.x, b.y); g.rotate(b.a);
  const L = b.len, W = b.kind === 'barge' ? 16 : 13;
  g.fillStyle = 'rgba(0,0,0,0.25)'; rrect(g, -L / 2 + 3, -W / 2 + 4, L, W, W / 2); g.fill();
  g.fillStyle = b.kind === 'barge' ? '#6b4a2b' : '#f4f4f4'; rrect(g, -L / 2, -W / 2, L, W, W / 2); g.fill();
  g.strokeStyle = '#222'; g.lineWidth = 1; g.stroke();
  if (b.kind === 'barge') { g.fillStyle = '#c2a36b'; g.fillRect(-L / 2 + 6, -W / 2 + 3, L - 18, W - 6); }
  else { g.fillStyle = '#1f6fb2'; rrect(g, -L / 2 + 8, -W / 2 + 2, L - 18, W - 4, 3); g.fill(); }
  g.restore();
}
function drawTrees(g, x0, y0, x1, y1) {
  for (let cy = Math.floor(y0 / CH); cy <= Math.floor(y1 / CH); cy++) for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) {
    const a = treeGrid.get(cx + ',' + cy); if (!a) continue;
    for (const t of a) {
      if (t.x < x0 - 20 || t.x > x1 + 20 || t.y < y0 - 20 || t.y > y1 + 20) continue;
      circle(g, t.x, t.y, t.r, '#2c6a28');
      circle(g, t.x - 0.5, t.y - 0.5, t.r - 1.6, '#3e8a34');
      circle(g, t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.45, '#5aa847');
    }
  }
}
