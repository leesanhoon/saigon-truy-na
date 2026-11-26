'use strict';
// entities.js: vehicles, people, traffic, the police and the physics that ties them together.

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // E S W N
const VT = {
  bike: { name: 'Xe máy', len: 20, wid: 7, mass: 1, circles: [[0, 6]], speed: 'bike_speed', accel: 'bike_accel', turn: 'bike_turn', hp: 60, lane: 33 },
  car: { name: 'Ô tô', len: 36, wid: 18, mass: 4, circles: [[-9, 9], [9, 9]], speed: 'car_speed', accel: 'car_accel', turn: 'car_turn', hp: 120, lane: 13 },
  taxi: { name: 'Taxi', len: 36, wid: 18, mass: 4, circles: [[-9, 9], [9, 9]], speed: 'car_speed', accel: 'car_accel', turn: 'car_turn', hp: 120, lane: 13 },
  bus: { name: 'Xe buýt', len: 70, wid: 22, mass: 12, circles: [[-24, 11], [0, 11], [24, 11]], speed: 'bus_speed', accel: 'bus_accel', turn: 'car_turn', hp: 260, lane: 13 },
  police: { name: 'Xe cảnh sát', len: 37, wid: 18, mass: 4.5, circles: [[-9, 9], [9, 9]], speed: 'police_speed', accel: 'police_accel', turn: 'car_turn', hp: 160, lane: 13 },
  sport: { name: 'Siêu xe', len: 38, wid: 17, mass: 3.5, circles: [[-10, 8.5], [10, 8.5]], speed: 'sport_speed', accel: 'sport_accel', turn: 'car_turn', hp: 110, lane: 13 },
};
const CAR_COLORS = ['#d9d9d9', '#f4f4f4', '#2b2b2b', '#7a1f1f', '#1f3f7a', '#8a8f96', '#b5651d', '#2e6b3a', '#c9b48a', '#5a2e6b'];
const BIKE_COLORS = ['#c0392b', '#1f3f7a', '#2b2b2b', '#f4f4f4', '#8a8f96', '#d35400', '#16a085', '#7f8c8d'];
const HELMETS = ['#e74c3c', '#f1c40f', '#3498db', '#ecf0f1', '#2ecc71', '#e84393', '#2c3e50', '#ff7f50'];
const SHIRTS = ['#e74c3c', '#3498db', '#ecf0f1', '#2ecc71', '#f1c40f', '#9b59b6', '#1abc9c', '#e67e22', '#34495e', '#ff9ff3'];
const solidCar = t => t === BLD || t === WATER || t === ALLEY;
const solidBike = t => t === BLD || t === WATER;
const solidPed = t => t === BLD || t === WATER;
const walkable = t => t === WALK || t === PLAZA || t === GRASS || t === PIER;

function makeVehicle(type, x, y, a, opts = {}) {
  const d = VT[type];
  const v = {
    id: ++uid, type, x, y, a, vx: 0, vy: 0, av: 0, throttle: 0, steer: 0, brake: false, hand: false,
    hp: d.hp, maxhp: d.hp, fire: 0, dead: false, driver: null, color: null, rider: null,
    lane: d.lane + (type === 'bike' ? (rng() - 0.5) * 12 : 0), dir: 0, nx: 0, ny: 0, dout: 0, wx: x, wy: y,
    want: 0.85 + rng() * 0.3, stuck: 0, rev: 0, honkT: 0, blockT: 0, siren: false, chase: false, parked: false,
    smokeT: 0, light: 0, mass: d.mass, len: d.len, wid: d.wid, hitCd: 0,
  };
  if (type === 'bike') { v.color = pick(BIKE_COLORS); v.rider = { helmet: pick(HELMETS), shirt: pick(SHIRTS), hat: rng() < 0.12 }; v.pillion = rng() < 0.3 ? { helmet: pick(HELMETS), shirt: pick(SHIRTS) } : null; }
  else if (type === 'car') v.color = pick(CAR_COLORS);
  else if (type === 'taxi') v.color = rng() < 0.5 ? '#1e9e4a' : '#f4f4f4';
  else if (type === 'bus') v.color = '#2f9e5a';
  else if (type === 'police') v.color = '#f4f4f4';
  else if (type === 'sport') v.color = '#ffcc00';
  Object.assign(v, opts);
  return v;
}
function makePed(x, y, opts = {}) {
  return Object.assign({
    id: ++uid, x, y, a: rng() * Math.PI * 2, vx: 0, vy: 0, speed: 26 + rng() * 14, shirt: pick(SHIRTS),
    hair: rng() < 0.85 ? '#1b1410' : '#7a5a3a', hat: rng() < 0.22, walkT: rng() * 5, turnT: 2 + rng() * 5,
    down: 0, flee: 0, fleeX: 0, fleeY: 0, dead: false, cop: false,
  }, opts);
}
let uid = 0;

// ---- Spatial grid -------------------------------------------------------------------
const GRID = 128;
let grid = new Map();
function buildGrid() {
  grid = new Map();
  const add = (o, kind) => {
    const k = Math.floor(o.x / GRID) + ',' + Math.floor(o.y / GRID);
    let a = grid.get(k); if (!a) grid.set(k, a = []);
    a.push(o); o.kind = kind;
  };
  for (const v of S.vehicles) add(v, 'v');
  for (const p of S.peds) add(p, 'p');
  if (!S.player.car) add(S.player, 'pl');
}
function near(x, y, r, fn) {
  const x0 = Math.floor((x - r) / GRID), x1 = Math.floor((x + r) / GRID), y0 = Math.floor((y - r) / GRID), y1 = Math.floor((y + r) / GRID);
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    const a = grid.get(gx + ',' + gy); if (a) for (const o of a) fn(o);
  }
}

// ---- Circles and tile collision -------------------------------------------------------
function vCircles(v) {
  const c = Math.cos(v.a), s = Math.sin(v.a);
  return VT[v.type].circles.map(([o, r]) => [v.x + c * o, v.y + s * o, r]);
}
function pushOutTiles(cx, cy, r, solid) { // returns [dx, dy] to move the circle out of solid tiles
  let ox = 0, oy = 0;
  const tx0 = Math.floor((cx - r) / T), tx1 = Math.floor((cx + r) / T), ty0 = Math.floor((cy - r) / T), ty1 = Math.floor((cy + r) / T);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    if (!solid(tileAt(tx, ty))) continue;
    const px = clamp(cx + ox, tx * T, tx * T + T), py = clamp(cy + oy, ty * T, ty * T + T);
    let dx = cx + ox - px, dy = cy + oy - py, d = Math.hypot(dx, dy);
    if (d >= r) continue;
    if (d < 0.001) { // the centre is inside the tile: push out the shortest way
      const l = cx + ox - tx * T, rr = tx * T + T - (cx + ox), u = cy + oy - ty * T, b = ty * T + T - (cy + oy), m = Math.min(l, rr, u, b);
      if (m === l) ox -= l + r; else if (m === rr) ox += rr + r; else if (m === u) oy -= u + r; else oy += b + r;
      continue;
    }
    ox += dx / d * (r - d); oy += dy / d * (r - d);
  }
  return [ox, oy];
}
function solidFor(v) { return v.type === 'bike' ? solidBike : solidCar; }
function lineOfSight(x0, y0, x1, y1) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 12);
  for (let i = 1; i < n; i++) {
    const t = tileAt(Math.floor(lerp(x0, x1, i / n) / T), Math.floor(lerp(y0, y1, i / n) / T));
    if (t === BLD) return false;
  }
  return true;
}

// ---- Driving ------------------------------------------------------------------------
function driveVehicle(v, dt) {
  const d = VT[v.type], top = tune[d.speed], acc = tune[d.accel];
  const c = Math.cos(v.a), s = Math.sin(v.a);
  let f = v.vx * c + v.vy * s, side = -v.vx * s + v.vy * c;
  if (v.dead) { v.throttle = 0; v.brake = true; }
  const dmgSlow = v.hp < v.maxhp * 0.3 ? 0.7 : 1;
  if (v.throttle > 0) {
    if (f < -5) f = Math.min(0, f + tune.brake * dt);
    else if (f < top * dmgSlow * v.throttle) f = Math.min(top * dmgSlow * v.throttle, f + acc * dt * (1 - 0.5 * f / top));
  } else if (v.throttle < 0) {
    if (f > 5) f = Math.max(0, f - tune.brake * dt);
    else f = Math.max(-top * 0.35, f - acc * 0.6 * dt);
  } else {
    const dr = (v.brake ? tune.brake : tune.drag) * dt;
    f = Math.abs(f) <= dr ? 0 : f - Math.sign(f) * dr;
  }
  if (v.hand) f -= Math.sign(f) * Math.min(Math.abs(f), 160 * dt);
  const sp = Math.abs(f), turnF = Math.min(1, sp / 70) * (sp > top * 0.75 ? 1 - 0.25 * (sp - top * 0.75) / (top * 0.25 + 1) : 1);
  const turn = tune[d.turn] * (v.hand ? 1.35 : 1);
  v.a += v.steer * turn * turnF * Math.sign(f || 1) * dt;
  const grip = v.hand ? tune.handbrake_grip : tune.grip * (v.type === 'bike' ? 1.4 : 1);
  side *= Math.exp(-grip * dt);
  const c2 = Math.cos(v.a), s2 = Math.sin(v.a);
  v.vx = c2 * f - s2 * side; v.vy = s2 * f + c2 * side;
  v.speed = Math.hypot(v.vx, v.vy);
  v.slip = Math.abs(side);
  if ((v.slip > 70 || (v.brake && sp > 120) || (v.hand && sp > 60)) && v.type !== 'bike' && onScreen(v.x, v.y, 60)) addSkid(v);
}
function addSkid(v) {
  const c = Math.cos(v.a), s = Math.sin(v.a), hw = v.wid / 2 - 3, back = -v.len / 2 + 6;
  for (const k of [-1, 1]) {
    const x = v.x + c * back - s * hw * k, y = v.y + s * back + c * hw * k;
    const last = v['sk' + k];
    if (last && Math.hypot(x - last[0], y - last[1]) < 30) S.skids.push([last[0], last[1], x, y]);
    v['sk' + k] = [x, y];
  }
  v.skT = 0.1;
  if (S.skids.length > 700) S.skids.splice(0, S.skids.length - 700);
}

// ---- Road network helpers ----------------------------------------------------------
function rightOf(di) { const [dx, dy] = DIRS[di]; return [-dy, dx]; }
function validDir(ix, iy, di) {
  if (di === 0) return ix < NBX; if (di === 2) return ix > 0;
  if (di === 1) return iy < NBY; return iy > 0;
}
function chooseOut(v, ix, iy, din, target) {
  const opts = [];
  for (let di = 0; di < 4; di++) if (validDir(ix, iy, di) && di !== (din + 2) % 4) opts.push(di);
  if (!opts.length) return (din + 2) % 4;
  if (target) { // head for the target: the step that brings the next node closest
    let best = opts[0], bd = Infinity;
    for (const di of opts) {
      const x = nodeX(ix + DIRS[di][0]), y = nodeY(iy + DIRS[di][1]), dd = Math.hypot(target.x - x, target.y - y) + (di === din ? -40 : 0);
      if (dd < bd) { bd = dd; best = di; }
    }
    const here = Math.hypot(target.x - nodeX(ix), target.y - nodeY(iy));
    if (bd > here + SEG * 0.6) return (din + 2) % 4; // everything leads away: turn around
    return best;
  }
  if (opts.includes(din) && rng() < 0.55) return din;
  return pick(opts);
}
function setWaypoint(v) {
  const [rx, ry] = rightOf(v.dir), [ox, oy] = rightOf(v.dout), L = v.lane;
  let x = nodeX(v.nx) + rx * L, y = nodeY(v.ny) + ry * L;
  if (v.dout !== v.dir && v.dout !== (v.dir + 2) % 4) { x += ox * L; y += oy * L; }
  if (v.dout === (v.dir + 2) % 4) { x += DIRS[v.dir][0] * 20; y += DIRS[v.dir][1] * 20; }
  v.wx = x; v.wy = y;
}
function placeOnRoad(v, ix, iy, di, t) { // on the segment from node (ix,iy) going di, at share t
  const [rx, ry] = rightOf(di), [dx, dy] = DIRS[di];
  v.x = nodeX(ix) + dx * SEG * t + rx * v.lane; v.y = nodeY(iy) + dy * SEG * t + ry * v.lane;
  v.a = Math.atan2(dy, dx); v.dir = di; v.nx = ix + dx; v.ny = iy + dy;
  v.dout = chooseOut(v, v.nx, v.ny, di); setWaypoint(v);
}
function nearestRoad(x, y) { // the segment nearest a point: {ix, iy, di, t}
  const ix = clamp(Math.round((x - nodeX(0)) / SEG), 0, NBX), iy = clamp(Math.round((y - nodeY(0)) / SEG), 0, NBY);
  const dxv = Math.abs(x - nodeX(ix)), dyh = Math.abs(y - nodeY(iy));
  if (dxv < dyh) { // on a north-south road
    const iy0 = clamp(Math.floor((y - nodeY(0)) / SEG), 0, NBY - 1);
    return { ix, iy: iy0, di: 1, t: clamp((y - nodeY(iy0)) / SEG, 0, 1), vert: true };
  }
  const ix0 = clamp(Math.floor((x - nodeX(0)) / SEG), 0, NBX - 1);
  return { ix: ix0, iy, di: 0, t: clamp((x - nodeX(ix0)) / SEG, 0, 1), vert: false };
}
function joinTraffic(v) { // after being driven by someone else: pick up the road again
  const r = nearestRoad(v.x, v.y);
  let di = r.di;
  const fwd = Math.cos(v.a) * DIRS[di][0] + Math.sin(v.a) * DIRS[di][1];
  if (fwd < 0) di = (di + 2) % 4;
  v.dir = di;
  if (di === 0 || di === 1) { v.nx = r.ix + DIRS[di][0]; v.ny = r.iy + DIRS[di][1]; }
  else { v.nx = r.vert ? r.ix : r.ix; v.ny = r.vert ? r.iy : r.iy; }
  if (di === 2) { v.nx = r.ix; v.ny = r.iy; }
  if (di === 3) { v.nx = r.ix; v.ny = r.iy; }
  v.dout = chooseOut(v, v.nx, v.ny, di); setWaypoint(v);
}

// ---- AI drivers ---------------------------------------------------------------------
function aiDrive(v, dt) {
  const chasing = v.type === 'police' && v.chase && !S.busted;
  const P = playerPos();
  let target = null;
  if (chasing) target = P;
  // reached the waypoint: on to the next node
  const dw = Math.hypot(v.wx - v.x, v.wy - v.y);
  if (dw < 14 + v.speed * 0.06) {
    v.dir = v.dout; v.nx += DIRS[v.dir][0]; v.ny += DIRS[v.dir][1];
    if (v.nx < 0 || v.ny < 0 || v.nx > NBX || v.ny > NBY) { v.nx = clamp(v.nx, 0, NBX); v.ny = clamp(v.ny, 0, NBY); v.dir = (v.dir + 2) % 4; }
    v.dout = chooseOut(v, v.nx, v.ny, v.dir, target); setWaypoint(v);
  }
  let tx = v.wx, ty = v.wy;
  const dP = Math.hypot(P.x - v.x, P.y - v.y);
  if (chasing && dP < 260 && lineOfSight(v.x, v.y, P.x, P.y)) { // close: go straight for the player
    const pv = S.player.car || S.player;
    tx = P.x + (pv.vx || 0) * 0.35; ty = P.y + (pv.vy || 0) * 0.35;
  }
  const want = Math.atan2(ty - v.y, tx - v.x), da = angDiff(v.a, want);
  v.steer = clamp(da * 2.2, -1, 1);
  const d = VT[v.type], top = tune[d.speed];
  let cruise = chasing ? 1 : tune.traffic_speed * v.want;
  if (chasing && dP < 110) cruise = S.player.car && S.player.car.speed < 60 ? 0.12 : 0.6;
  cruise *= clamp(1.15 - Math.abs(da) / 1.3, 0.25, 1);
  // something in the way?
  let blocked = false;
  if (!chasing) {
    const c = Math.cos(v.a), s = Math.sin(v.a), reach = v.len / 2 + 12 + v.speed * 0.3;
    near(v.x, v.y, reach + 20, o => {
      if (o === v || blocked || o.dead) return;
      const rx = o.x - v.x, ry = o.y - v.y, fw = rx * c + ry * s, lat = Math.abs(-rx * s + ry * c);
      const orad = o.kind === 'v' ? o.wid / 2 : 5;
      if (fw > 0 && fw < reach + (o.kind === 'v' ? o.len / 2 : 4) && lat < v.wid / 2 + orad + 2) {
        if (o.kind === 'v' && o.type === 'bike' && v.type !== 'bike' && lat > v.wid / 2) return; // bikes beside a car's lane
        blocked = true;
      }
    });
  }
  if (blocked) {
    v.blockT += dt;
    if (v.blockT > 1.5 && v.honkT <= 0 && onScreen(v.x, v.y, 0) && Math.hypot(v.x - P.x, v.y - P.y) < 420) { sfx.honk(); v.honkT = 2 + rng() * 3; v.honking = 0.4; }
    if (v.blockT > 4) blocked = false; // give up waiting and nose through
  } else v.blockT = 0;
  if (v.honkT > 0) v.honkT -= dt;
  if (v.honking > 0) v.honking -= dt;
  // stuck: back off
  if (v.rev > 0) { v.rev -= dt; v.throttle = -0.7; v.steer = -v.steer; v.brake = false; return; }
  if (!blocked && v.speed < 8 && cruise > 0.2) { v.stuck += dt; if (v.stuck > (chasing ? 1 : 2.5)) { v.stuck = 0; v.rev = chasing ? 0.7 : 1; } }
  else v.stuck = 0;
  const fwd = v.vx * Math.cos(v.a) + v.vy * Math.sin(v.a);
  if (blocked) { v.throttle = 0; v.brake = true; }
  else if (fwd > top * cruise + 10) { v.throttle = 0; v.brake = true; }
  else { v.throttle = cruise; v.brake = false; }
  v.hand = chasing && Math.abs(da) > 1.2 && v.speed > 120;
}

// ---- People -------------------------------------------------------------------------
function updatePed(p, dt) {
  if (p.down > 0) {
    p.down -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-5 * dt); p.vy *= Math.exp(-5 * dt);
    if (p.down <= 0) { p.flee = 6; p.fleeX = S.player.x; p.fleeY = S.player.y; }
  } else {
    let sp = p.speed;
    if (p.flee > 0) {
      p.flee -= dt; sp *= 2.6;
      const want = Math.atan2(p.y - p.fleeY, p.x - p.fleeX);
      p.a += angDiff(p.a, want) * Math.min(1, dt * 4);
    } else if (p.target) {
      const want = Math.atan2(p.target.y - p.y, p.target.x - p.x);
      p.a += angDiff(p.a, want) * Math.min(1, dt * 6);
    } else {
      p.turnT -= dt;
      const ahead = tileAt(Math.floor((p.x + Math.cos(p.a) * 10) / T), Math.floor((p.y + Math.sin(p.a) * 10) / T));
      if (!walkable(ahead) || p.turnT <= 0) {
        const opts = [];
        for (let k = 0; k < 4; k++) {
          const a = Math.round(p.a / (Math.PI / 2)) * Math.PI / 2 + k * Math.PI / 2;
          if (walkable(tileAt(Math.floor((p.x + Math.cos(a) * 12) / T), Math.floor((p.y + Math.sin(a) * 12) / T)))) opts.push(a);
        }
        p.a = opts.length ? (opts.length > 1 && rng() < 0.7 ? opts[Math.floor(rng() * opts.length)] : opts[0]) : p.a + Math.PI;
        p.turnT = 3 + rng() * 6;
      }
    }
    p.vx = Math.cos(p.a) * sp; p.vy = Math.sin(p.a) * sp;
    p.x += p.vx * dt; p.y += p.vy * dt; p.walkT += dt * sp / 20;
  }
  const [ox, oy] = pushOutTiles(p.x, p.y, 4.5, solidPed);
  if (ox || oy) { p.x += ox; p.y += oy; if (p.down <= 0 && !p.flee) p.turnT = 0; }
}
function knockPed(p, v, sp) {
  if (p.down > 0) return;
  p.down = 2.5 + rng() * 1.5; p.vx = v.vx * 0.6 + (p.x - v.x) * 2; p.vy = v.vy * 0.6 + (p.y - v.y) * 2;
  if (onScreen(p.x, p.y, 40)) sfx.ped();
  burst(p.x, p.y, '#ffe14a', 6, 50, 0.5);
  if (v === S.player.car) {
    addHeat(tune.heat_hit_ped, 'ped');
    events.push({ type: 'hit_ped' });
    near(p.x, p.y, 120, o => { if (o.kind === 'p' && o !== p && o.down <= 0) { o.flee = 5; o.fleeX = p.x; o.fleeY = p.y; } });
  }
}
