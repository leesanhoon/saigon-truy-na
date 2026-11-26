'use strict';
// game.js: the state, the player, police and wanted level, missions, drawing, HUD, scenes, loop.

let S = null, scene = 'title';
const cam = { x: 0, y: 0, z: 1 };
const MISSIONS = [
  { title: 'Bánh mì Cô Ba', at: 'm1', who: 'Cô Ba (Chợ Bến Thành)',
    say: 'Con ơi, giao giùm cô 20 ổ bánh mì tới Nhà thờ Đức Bà nha, khách đang đợi đói bụng rồi!',
    steps: [{ type: 'goto', to: 'm1to', label: 'Giao bánh mì tới Nhà thờ Đức Bà' }], time: 'm1_time', reward: 'm1_reward' },
  { title: 'Khách Tây vội', at: 'm2', who: 'Anh Tom (Phố Tây Bùi Viện)',
    say: 'Hello bro! Dinh Độc Lập, nhanh nhanh, tour của tôi sắp bắt đầu rồi!',
    steps: [{ type: 'goto', to: 'm2to', needCar: true, label: 'Chở khách tới Dinh Độc Lập' }], time: 'm2_time', reward: 'm2_reward' },
  { title: 'Đua quanh Quận 1', at: 'm3', who: 'Tí Nị (Nhà hát Thành phố)',
    say: 'Một vòng Quận 1, qua đủ 7 trạm. Dưới một phút là tiền về tay, chịu chơi không?',
    steps: [{ type: 'race', label: 'Qua các trạm đua' }], time: 'm3_time', reward: 'm3_reward', needCar: true },
  { title: 'Hàng nóng', at: 'm4', who: 'Anh Hai (Hai Bà Trưng)',
    say: 'Cầm gói này đi... Chết, công an tới kìa! Cắt đuôi rồi đem về gara Nguyễn Thái Học!',
    steps: [{ type: 'lose', label: 'Cắt đuôi cảnh sát' }, { type: 'goto', to: 'garage', label: 'Đem gói hàng về gara' }], reward: 'm4_reward', heat: 3 },
  { title: 'Siêu xe vàng', at: 'm5', who: 'Chị Năm (Bến Bạch Đằng)',
    say: 'Showroom bên Hai Bà Trưng có chiếc siêu xe vàng. Lấy nó, cắt đuôi, đưa về gara cho chị. Đừng để trầy!',
    steps: [{ type: 'steal', label: 'Lấy siêu xe ở showroom' }, { type: 'goto', to: 'garage', withSport: true, needClean: true, label: 'Đưa siêu xe về gara' }], reward: 'm5_reward' },
];

// ---- Setup ---------------------------------------------------------------------------
let worldMade = false;
function reset() {
  seed = Number(params.get('seed')) || CONFIG.seed;
  if (!worldMade) { genWorld(); genLabels(); genMini(); worldMade = true; }
  S = {
    t: 0, money: tune.start_money, heat: 0, stars: 0, maxStars: 0, lastSeen: null, seenT: 0, escapeT: 0, bustT: 0,
    vehicles: [], peds: [], parts: [], skids: [], booms: [], msgs: [],
    player: { x: PLACES.start.x, y: PLACES.start.y, a: -Math.PI / 2, vx: 0, vy: 0, hp: tune.player_hp, car: null, walkT: 0, inv: 0, down: 0 },
    mi: 0, active: null, step: 0, timer: 0, cp: 0, dialog: null, fail: null, won: false, wonT: 0,
    peds_hit: 0, busts: 0, wastes: 0, spawnT: 0, seeT: 0, big: null, sportCar: null, hint: '',
  };
  // a motorbike waiting next to you, more bikes parked on sidewalks, cars in the lots
  const st = PLACES.start;
  S.vehicles.push(makeVehicle('bike', st.x + 20, st.y - 2, -Math.PI / 2, { parked: true, rider: null, pillion: null, color: '#c0392b' }));
  for (let i = 0; i < tune.parked_count; i++) {
    const b = blocks[Math.floor(rng() * blocks.length)];
    if (b.kind !== 'normal' && b.kind !== 'backpack') continue;
    const side = pick(['n', 's', 'w', 'e']), p = sidePoint(b.bx, b.by, side, 0.15 + rng() * 0.7);
    const a = side === 'n' || side === 's' ? Math.PI / 2 : 0;
    for (let k = 0; k < 3; k++) {
      const ox = a === 0 ? 0 : k * 9, oy = a === 0 ? k * 9 : 0;
      S.vehicles.push(makeVehicle('bike', p.x + ox, p.y + oy, a + (rng() < 0.5 ? Math.PI : 0), { parked: true, rider: null, pillion: null }));
    }
  }
  const lot = PLACES.policeLot;
  S.vehicles.push(makeVehicle('police', lot.x + 40, lot.y + 30, 0, { parked: true }));
  S.vehicles.push(makeVehicle('police', lot.x + 40, lot.y + 60, 0, { parked: true }));
  const g = PLACES.garage;
  S.vehicles.push(makeVehicle('car', g.x + 30, g.y - 60, Math.PI / 2, { parked: true }));
  spawnSport();
  fillCity(true);
  cam.x = S.player.x; cam.y = S.player.y; cam.z = zoomFor(0, false);
}
function spawnSport() {
  if (S.sportCar && S.vehicles.includes(S.sportCar)) S.vehicles.splice(S.vehicles.indexOf(S.sportCar), 1);
  S.sportCar = makeVehicle('sport', PLACES.sport.x, PLACES.sport.y, 0, { parked: true });
  S.vehicles.push(S.sportCar);
}
function playerPos() { return S.player.car || S.player; }
function zoomFor(speed, inCar) {
  const base = clamp(Math.min(VW, VH) / 560, 0.85, 2.2);
  return base * (inCar ? lerp(1.35, 0.92, clamp(speed / 320, 0, 1)) : 1.7);
}
function onScreen(x, y, m) {
  const hw = VW / 2 / cam.z + m, hh = VH / 2 / cam.z + m;
  return Math.abs(x - cam.x) < hw && Math.abs(y - cam.y) < hh;
}
function burst(x, y, c, n, sp = 60, life = 0.6, size = 2) {
  for (let i = 0; i < n && S.parts.length < 500; i++) {
    const a = rng() * Math.PI * 2, v = sp * (0.3 + rng());
    S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, t: 0, life: life * (0.6 + rng() * 0.6), size, kind: 'spark' });
  }
}
function smoke(x, y, dark, size = 5) {
  if (S.parts.length < 500) S.parts.push({ x: x + (rng() - 0.5) * 6, y: y + (rng() - 0.5) * 6, vx: (rng() - 0.5) * 10, vy: -12 - rng() * 10, c: dark ? '40,40,44' : '150,150,155', t: 0, life: 1.2 + rng() * 0.8, size, kind: 'smoke' });
}
function msg(s, c = '#ffffff', dur = 2.5) { S.msgs.push({ s, c, t: dur }); if (S.msgs.length > 3) S.msgs.shift(); }
function bigText(s, sub, c, dur = 2.6) { S.big = { s, sub, c, t: dur, dur }; }

// ---- Traffic and people around the player ---------------------------------------------
function fillCity(first) {
  const P = playerPos();
  // despawn far away
  S.vehicles = S.vehicles.filter(v => {
    if (v === S.player.car || v.parked && !v.dead || v === S.sportCar) return true;
    const d = Math.hypot(v.x - P.x, v.y - P.y);
    return d < 1700 || onScreen(v.x, v.y, 40);
  });
  S.peds = S.peds.filter(p => Math.hypot(p.x - P.x, p.y - P.y) < 1150 || onScreen(p.x, p.y, 20));
  let traffic = 0, patrol = 0;
  for (const v of S.vehicles) if (v.driver === 'ai' || (v.driver === 'cop' && !v.chase)) { if (v.type === 'police') patrol++; else traffic++; }
  const want = tune.traffic_count, tries = first ? 2000 : 30;
  let made = 0;
  for (let i = 0; i < tries && (traffic < want || patrol < tune.patrol_cops) && made < (first ? 999 : 8); i++) {
    const cop = patrol < tune.patrol_cops && (traffic >= want || rng() < 0.15);
    const type = cop ? 'police' : rng() < tune.bike_share ? 'bike' : rng() < 0.75 ? (rng() < 0.3 ? 'taxi' : 'car') : rng() < 0.4 ? 'bus' : 'car';
    const v = makeVehicle(type, 0, 0, 0, { driver: cop ? 'cop' : 'ai' });
    let ix, iy, di;
    if (rng() < 0.5) { ix = Math.floor(rng() * NBX); iy = Math.floor(rng() * (NBY + 1)); di = rng() < 0.5 ? 0 : 2; }
    else { ix = Math.floor(rng() * (NBX + 1)); iy = Math.floor(rng() * NBY); di = rng() < 0.5 ? 1 : 3; }
    if (di === 2) ix += 1; if (di === 3) iy += 1;
    placeOnRoad(v, ix, iy, di, 0.12 + rng() * 0.76);
    const d = Math.hypot(v.x - P.x, v.y - P.y);
    if (first ? d < 90 || d > 1500 : d < 600 || d > 1450 || onScreen(v.x, v.y, 80)) continue;
    if (S.vehicles.some(o => Math.hypot(o.x - v.x, o.y - v.y) < (o.len + v.len) / 2 + 6)) continue;
    const sp = tune[VT[type].speed] * tune.traffic_speed * v.want;
    v.vx = Math.cos(v.a) * sp * 0.8; v.vy = Math.sin(v.a) * sp * 0.8;
    S.vehicles.push(v); made++;
    if (cop) patrol++; else traffic++;
  }
  const pedWant = Math.round(tune.ped_per_block * 20);
  for (let i = 0; i < (first ? 3000 : 40) && S.peds.length < pedWant; i++) {
    const a = rng() * Math.PI * 2, r = first ? 60 + rng() * 1000 : 450 + rng() * 600;
    const x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r;
    if (!walkable(tileAt(Math.floor(x / T), Math.floor(y / T)))) continue;
    if (!first && onScreen(x, y, 30)) continue;
    S.peds.push(makePed(x, y));
  }
}

// ---- Wanted level ----------------------------------------------------------------------
function addHeat(n, why) {
  if (n <= 0 || S.fail) return;
  const before = S.stars;
  S.heat = Math.min(5, S.heat + n);
  S.stars = Math.ceil(S.heat - 1e-6);
  S.maxStars = Math.max(S.maxStars, S.stars);
  const P = playerPos(); S.lastSeen = { x: P.x, y: P.y }; S.escapeT = 0;
  if (S.stars > before) { sfx.star(); events.push({ type: 'wanted', stars: S.stars, why }); }
  dispatchCops();
}
function setHeat(h) { S.heat = h; S.stars = Math.ceil(h - 1e-6); if (h <= 0) calmCops(); }
function dispatchCops() {
  const want = Math.min(10, S.stars * tune.cops_per_star), P = playerPos();
  let have = 0;
  for (const v of S.vehicles) if (v.type === 'police' && v.chase && !v.dead) have++;
  for (const v of S.vehicles) { // patrol cars nearby join in
    if (have >= want) break;
    if (v.type === 'police' && v.driver === 'cop' && !v.chase && !v.dead && Math.hypot(v.x - P.x, v.y - P.y) < 900) { v.chase = true; v.siren = true; have++; }
  }
  for (let i = 0; i < 60 && have < want; i++) {
    const v = makeVehicle('police', 0, 0, 0, { driver: 'cop', chase: true, siren: true });
    const ix = Math.floor(rng() * (NBX + 1)), iy = Math.floor(rng() * NBY);
    const di = rng() < 0.5 ? 1 : 0;
    placeOnRoad(v, di === 0 ? Math.min(ix, NBX - 1) : ix, di === 1 ? iy : Math.floor(rng() * (NBY + 1)), di, rng());
    const d = Math.hypot(v.x - P.x, v.y - P.y);
    if (d < 450 || d > 1100 || onScreen(v.x, v.y, 60)) continue;
    if (S.vehicles.some(o => Math.hypot(o.x - v.x, o.y - v.y) < 40)) continue;
    joinTraffic(v);
    S.vehicles.push(v); have++;
  }
}
function calmCops() {
  for (const v of S.vehicles) if (v.type === 'police' && v.chase) { v.chase = false; v.siren = false; if (v.driver === 'cop') joinTraffic(v); }
  S.bustT = 0; S.lastSeen = null;
}
function copSees(x, y) {
  for (const v of S.vehicles) if (v.type === 'police' && v.driver === 'cop' && !v.dead && Math.hypot(v.x - x, v.y - y) < tune.cop_sight && lineOfSight(v.x, v.y, x, y)) return true;
  return false;
}
function updateWanted(dt) {
  if (S.stars <= 0 || S.fail) return;
  const P = playerPos();
  S.seeT -= dt;
  if (S.seeT <= 0) {
    S.seeT = 0.25;
    if (copSees(P.x, P.y)) { S.lastSeen = { x: P.x, y: P.y }; S.escapeT = 0; S.seen = true; }
    else S.seen = false;
    dispatchCops();
  }
  if (!S.seen && S.lastSeen && Math.hypot(P.x - S.lastSeen.x, P.y - S.lastSeen.y) > tune.search_radius) {
    S.escapeT += dt;
    if (S.escapeT >= tune.escape_time) {
      S.escapeT = 0; setHeat(S.stars - 1);
      events.push({ type: 'escape', stars: S.stars });
      if (S.stars <= 0) { msg('Đã cắt đuôi cảnh sát!', '#7dff7a'); sfx.clear(); }
      else { msg('Mất dấu! Còn ' + S.stars + ' sao', '#9fd4ff'); S.lastSeen = { x: P.x, y: P.y }; }
    }
  }
  // busted: slow, next to a chasing cop
  const pv = S.player.car;
  let close = false;
  for (const v of S.vehicles) {
    if (v.type !== 'police' || !v.chase || v.dead) continue;
    const d = Math.hypot(v.x - P.x, v.y - P.y);
    if (pv ? d < 75 + pv.len / 2 && pv.speed < 40 : d < 45 && v.speed < 90) { close = true; break; }
  }
  if (close) S.bustT += dt; else S.bustT = Math.max(0, S.bustT - dt * 0.6);
  if (S.bustT >= tune.bust_time) failPlayer('busted');
}

// ---- Fail, mission flow ------------------------------------------------------------------
function failPlayer(kind) {
  if (S.fail) return;
  S.fail = { kind, t: 3.2 };
  if (kind === 'busted') { S.busts++; sfx.lose(); bigText('BỊ BẮT', 'Nộp phạt ' + money(Math.round(S.money * tune.penalty)), '#5aa9ff', 3); }
  else { S.wastes++; sfx.sting(); bigText('NHẬP VIỆN', 'Viện phí ' + money(Math.round(S.money * tune.penalty)), '#ff5a4a', 3); }
  events.push({ type: kind });
  if (S.active) failMission(kind === 'busted' ? 'bị bắt' : 'nhập viện', true);
}
function respawn() {
  const kind = S.fail.kind;
  S.money = Math.round(S.money * (1 - tune.penalty));
  const p = S.player;
  if (p.car) { p.car.driver = null; p.car.parked = true; p.car = null; }
  const at = kind === 'busted' ? PLACES.police : PLACES.hospital;
  p.x = at.x; p.y = at.y; p.vx = p.vy = 0; p.hp = tune.player_hp; p.inv = 2; p.down = 0;
  setHeat(0); S.fail = null;
  for (const v of S.vehicles) if (v.type === 'police' && v.chase) v.chase = false;
  S.vehicles = S.vehicles.filter(v => Math.hypot(v.x - at.x, v.y - at.y) > 60 || v.parked);
  msg(kind === 'busted' ? 'Được thả ra ở đồn công an' : 'Xuất viện, khỏe re', '#ffffff');
}
function startMission(i) {
  const m = MISSIONS[i];
  S.active = m; S.step = 0; S.cp = 0; S.timer = m.time ? tune[m.time] : 0;
  S.dialog = { who: m.who, s: m.say, t: 6 };
  sfx.start(); events.push({ type: 'mission_start', n: i + 1 });
  if (m.heat) addHeat(m.heat, 'mission');
  if (i === 4) spawnSport();
}
function failMission(why, quiet) {
  if (!S.active) return;
  if (!quiet) { sfx.fail(); bigText('THẤT BẠI', why, '#ff5a4a'); }
  events.push({ type: 'mission_fail', why });
  S.active = null; S.dialog = null;
}
function completeStep() {
  const m = S.active;
  S.step++;
  if (S.step >= m.steps.length) {
    const r = tune[m.reward];
    S.money += r; sfx.done();
    bigText('PHI VỤ HOÀN THÀNH', m.title + '   +' + money(r), '#ffd23a', 3);
    events.push({ type: 'mission_done', n: S.mi + 1, reward: r });
    S.active = null; S.dialog = null; S.mi++;
    if (S.mi >= MISSIONS.length && !S.won) { S.won = true; S.wonT = 3.2; }
  } else { sfx.check(); msg(m.steps[S.step].label, '#ffd23a', 3); }
}
function curTarget() {
  if (!S.active) return S.mi < MISSIONS.length ? PLACES[MISSIONS[S.mi].at] : null;
  const st = S.active.steps[S.step];
  if (st.type === 'goto') return PLACES[st.to];
  if (st.type === 'race') return PLACES.m3cps[S.cp];
  if (st.type === 'steal') return S.sportCar;
  return null;
}
function updateMission(dt) {
  const P = playerPos(), car = S.player.car;
  if (S.dialog && (S.dialog.t -= dt) <= 0) S.dialog = null;
  S.hint = '';
  if (!S.active) {
    if (S.mi >= MISSIONS.length || S.fail) return;
    const at = PLACES[MISSIONS[S.mi].at];
    if (Math.hypot(P.x - at.x, P.y - at.y) < 30) {
      if (MISSIONS[S.mi].needCar && !car) { S.hint = 'Cần có xe để nhận phi vụ này'; return; }
      startMission(S.mi);
    }
    return;
  }
  const m = S.active, st = m.steps[S.step];
  if (m.time) {
    S.timer -= dt;
    if (S.timer <= 0) { failMission('Hết giờ!'); return; }
  }
  if (S.mi === 4 && S.sportCar.hp <= 0) { failMission('Siêu xe đã nát!'); return; }
  if (st.type === 'goto') {
    const to = PLACES[st.to];
    if (Math.hypot(P.x - to.x, P.y - to.y) < 40) {
      if (st.needCar && !car) { S.hint = 'Khách cần đi xe!'; return; }
      if (st.withSport && car !== S.sportCar) { S.hint = 'Phải đem đúng chiếc siêu xe vàng về'; return; }
      if (st.needClean && S.stars > 0) { S.hint = 'Cắt đuôi cảnh sát trước đã!'; return; }
      completeStep();
    } else if (st.needCar && !car) S.hint = 'Lấy một chiếc xe để chở khách';
    else if (st.withSport && car !== S.sportCar) S.hint = 'Quay lại lấy siêu xe vàng';
    else if (st.needClean && S.stars > 0) S.hint = 'Cắt đuôi cảnh sát trước khi vào gara';
  } else if (st.type === 'race') {
    const cp = PLACES.m3cps[S.cp];
    if (!car) S.hint = 'Lên xe mà đua!';
    else if (Math.hypot(P.x - cp.x, P.y - cp.y) < 60) {
      S.cp++; events.push({ type: 'checkpoint', n: S.cp });
      if (S.cp >= PLACES.m3cps.length) completeStep(); else sfx.check();
    }
  } else if (st.type === 'lose') {
    if (S.stars <= 0) completeStep();
  } else if (st.type === 'steal') {
    if (car === S.sportCar) { addHeat(Math.max(0, 2 - S.heat), 'alarm'); sfx.alarm(); msg('Báo động showroom! 2 sao', '#ff7a7a'); completeStep(); }
  }
}

// ---- The player ----------------------------------------------------------------------------
function nearestEnterable() {
  const p = S.player; let best = null, bd = 1e9;
  for (const v of S.vehicles) {
    if (v.dead || v.fire > 0) continue;
    let d = 1e9;
    for (const [cx, cy, r] of vCircles(v)) d = Math.min(d, Math.hypot(cx - p.x, cy - p.y) - r);
    if (d < 16 && d < bd) { bd = d; best = v; }
  }
  return best;
}
function enterVehicle(v) {
  const p = S.player;
  if (v.driver === 'ai' || v.driver === 'cop') { // carjack: the driver is pulled out and runs
    const ped = makePed(v.x - Math.sin(v.a) * 16, v.y + Math.cos(v.a) * 16, { flee: 6, fleeX: v.x, fleeY: v.y, shirt: v.type === 'police' ? '#d9c25a' : v.rider ? v.rider.shirt : pick(SHIRTS), cop: v.type === 'police' });
    S.peds.push(ped); events.push({ type: 'carjack', vehicle: v.type });
    if (v.type !== 'police' && copSees(v.x, v.y)) { addHeat(tune.heat_carjack_seen, 'carjack'); msg('Cảnh sát thấy bạn cướp xe!', '#ff7a7a'); }
  }
  if (v.type === 'police') addHeat(tune.heat_steal_cop, 'cop_car');
  v.driver = 'player'; v.parked = false; v.chase = false; v.siren = false;
  if (v.type === 'bike') { v.rider = { helmet: '#ff8c1a', shirt: '#ff8c1a', hat: false, player: true }; v.pillion = null; }
  p.car = v; sfx.door();
}
function exitVehicle() {
  const p = S.player, v = p.car;
  const sides = [[-Math.sin(v.a), Math.cos(v.a)], [Math.sin(v.a), -Math.cos(v.a)], [-Math.cos(v.a), -Math.sin(v.a)]];
  let placed = false;
  for (const [sx, sy] of sides) {
    const off = v.wid / 2 + 9 + (v.type === 'bike' ? 2 : 0), x = v.x + sx * off, y = v.y + sy * off;
    if (!solidPed(tileAt(Math.floor(x / T), Math.floor(y / T)))) { p.x = x; p.y = y; placed = true; break; }
  }
  if (!placed) { p.x = v.x; p.y = v.y; }
  if (v.type === 'bike') v.rider = null;
  v.driver = null; v.parked = true; v.throttle = 0; p.car = null; p.vx = p.vy = 0;
  sfx.door();
}
function playerControl(dt) {
  const p = S.player, v = p.car;
  if (S.fail) { if (v) { v.throttle = 0; v.brake = true; v.steer = 0; v.hand = false; } return; }
  if (tapped('enter')) {
    if (v) { if (v.speed < 70) exitVehicle(); else msg('Chạy nhanh quá, giảm tốc mới xuống được', '#ffffff', 1.5); }
    else { const t = nearestEnterable(); if (t) enterVehicle(t); }
  }
  if (p.car) {
    const c = p.car;
    let thr = 0, steer = 0;
    if (stick.m > 0.25) {
      const want = Math.atan2(stick.y, stick.x), da = angDiff(c.a, want);
      if (Math.abs(da) < 2.3) { thr = stick.m; steer = clamp(da * 2.2, -1, 1); }
      else { thr = -stick.m; steer = clamp(-angDiff(c.a + Math.PI, want) * 2, -1, 1); }
    } else {
      const fwd = c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a);
      if (held('up')) thr = 1;
      if (held('down')) thr = fwd > 15 ? 0 : -1;
      c.brake = held('down') && fwd > 15;
      steer = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    }
    c.throttle = thr; c.steer = steer; c.hand = held('brake');
    if (thr !== 0) c.brake = false;
    S.horn = held('horn');
    if (S.horn) near(c.x, c.y, 140, o => { if (o.kind === 'p' && o.down <= 0 && !o.flee) { o.flee = 2; o.fleeX = c.x; o.fleeY = c.y; } });
  } else {
    S.horn = false;
    let mx = 0, my = 0;
    if (stick.m > 0.2) { mx = stick.x; my = stick.y; }
    else { mx = (held('right') ? 1 : 0) - (held('left') ? 1 : 0); my = (held('down') ? 1 : 0) - (held('up') ? 1 : 0); }
    const m = Math.hypot(mx, my);
    if (p.down > 0) { p.down -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-6 * dt); p.vy *= Math.exp(-6 * dt); }
    else if (m > 0.05) {
      const sp = (held('sprint') || stick.m > 0.92 ? tune.sprint_speed : tune.walk_speed) * Math.min(1, m);
      p.vx = mx / Math.max(1, m) * sp; p.vy = my / Math.max(1, m) * sp; p.a = Math.atan2(my, mx);
      p.x += p.vx * dt; p.y += p.vy * dt; p.walkT += dt * sp / 18;
    } else { p.vx = p.vy = 0; }
    const [ox, oy] = pushOutTiles(p.x, p.y, 5, solidPed); p.x += ox; p.y += oy;
    p.x = clamp(p.x, 8, WORLD_W - 8); p.y = clamp(p.y, 8, WORLD_H - 8);
  }
  if (p.inv > 0) p.inv -= dt;
}
function hurtPlayer(n) {
  const p = S.player;
  if (S.fail || n <= 0) return;
  p.hp -= n;
  if (n > 4) sfx.hurt();
  if (p.hp <= 0) { p.hp = 0; failPlayer('wasted'); }
}

// ---- Physics step ------------------------------------------------------------------------
function physics(dt) {
  for (const v of S.vehicles) {
    if (v.driver === 'ai' || v.driver === 'cop') aiDrive(v, dt);
    else if (v.driver !== 'player') { v.throttle = 0; v.brake = true; v.steer = 0; v.hand = false; }
    if (v.fire > 0 || v.dead) { v.throttle = 0; if (v.driver !== 'player') v.brake = true; }
    driveVehicle(v, dt);
    v.x += v.vx * dt; v.y += v.vy * dt;
    if (v.hitCd > 0) v.hitCd -= dt;
    // walls
    const solid = solidFor(v);
    for (let k = 0; k < 2; k++) for (const [cx, cy, r] of vCircles(v)) {
      const [ox, oy] = pushOutTiles(cx, cy, r, solid);
      if (!ox && !oy) continue;
      v.x += ox; v.y += oy;
      const l = Math.hypot(ox, oy), nx = ox / l, ny = oy / l, vn = v.vx * nx + v.vy * ny;
      if (vn < 0) {
        v.vx -= vn * nx * 1.3; v.vy -= vn * ny * 1.3;
        if (-vn > 50 && v.hitCd <= 0) { damageVehicle(v, (-vn - 45) * tune.crash_damage * 1.6); v.hitCd = 0.25; if (onScreen(v.x, v.y, 40)) sfx.crash(-vn); burst(cx - nx * r, cy - ny * r, '#ffe9a0', 4, 60, 0.3); }
      }
    }
    v.x = clamp(v.x, 10, WORLD_W - 10); v.y = clamp(v.y, 10, WORLD_H - 10);
  }
  buildGrid();
  // vehicle against vehicle
  for (const v of S.vehicles) {
    near(v.x, v.y, 90, o => {
      if (o.kind !== 'v' || o.id <= v.id) return;
      if (Math.hypot(o.x - v.x, o.y - v.y) > (v.len + o.len) / 2 + 4) return;
      for (const [ax, ay, ar] of vCircles(v)) for (const [bx, by, br] of vCircles(o)) {
        let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
        if (d >= ar + br || d < 0.001) continue;
        const nx = dx / d, ny = dy / d, ov = ar + br - d, im = 1 / v.mass + 1 / o.mass;
        v.x -= nx * ov * (1 / v.mass) / im; v.y -= ny * ov * (1 / v.mass) / im;
        o.x += nx * ov * (1 / o.mass) / im; o.y += ny * ov * (1 / o.mass) / im;
        const rv = (o.vx - v.vx) * nx + (o.vy - v.vy) * ny;
        if (rv < 0) {
          const j = -1.3 * rv / im;
          v.vx -= j / v.mass * nx; v.vy -= j / v.mass * ny; o.vx += j / o.mass * nx; o.vy += j / o.mass * ny;
          const imp = -rv;
          if (imp > 45 && (v.hitCd <= 0 || o.hitCd <= 0)) {
            damageVehicle(v, (imp - 45) * tune.crash_damage * 3 * o.mass / (v.mass + o.mass));
            damageVehicle(o, (imp - 45) * tune.crash_damage * 3 * v.mass / (v.mass + o.mass));
            v.hitCd = o.hitCd = 0.25;
            if (onScreen(ax, ay, 40)) { sfx.crash(imp); burst(ax + nx * ar, ay + ny * ar, '#ffe9a0', 5, 70, 0.3); }
            const pc = S.player.car;
            if (pc && (v === pc || o === pc)) {
              const other = v === pc ? o : v;
              events.push({ type: 'crash', speed: Math.round(imp) });
              if (other.type === 'police' && other.driver === 'cop' && imp > 60) addHeat(tune.heat_ram_cop, 'ram_cop');
              if (other.driver === 'ai') { other.honkT = 0; other.blockT = 2; }
            }
          }
        }
      }
    });
  }
  // people
  for (const p of S.peds) updatePed(p, dt);
  for (const p of S.peds) {
    near(p.x, p.y, 60, o => {
      if (o.kind !== 'v') return;
      for (const [cx, cy, r] of vCircles(o)) {
        const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
        if (d >= r + 4.5 || d < 0.001) continue;
        const nx = dx / d, ny = dy / d, rel = -((o.vx - p.vx) * -nx + (o.vy - p.vy) * -ny);
        if (o.speed > 55 && p.down <= 0) { knockPed(p, o, o.speed); if (o === S.player.car) S.peds_hit++; }
        p.x += nx * (r + 4.5 - d); p.y += ny * (r + 4.5 - d);
        if (rel < 0 && p.down > 0) { p.vx += nx * 40; p.vy += ny * 40; }
      }
    });
  }
  // the player on foot
  const pl = S.player;
  if (!pl.car) {
    near(pl.x, pl.y, 60, o => {
      if (o.kind !== 'v') return;
      for (const [cx, cy, r] of vCircles(o)) {
        const dx = pl.x - cx, dy = pl.y - cy, d = Math.hypot(dx, dy);
        if (d >= r + 5 || d < 0.001) continue;
        const nx = dx / d, ny = dy / d;
        pl.x += nx * (r + 5 - d); pl.y += ny * (r + 5 - d);
        const imp = o.speed;
        if (imp > 70 && pl.inv <= 0 && pl.down <= 0) {
          hurtPlayer((imp - 50) * 0.22); pl.down = 0.9; pl.vx = o.vx * 0.7 + nx * 60; pl.vy = o.vy * 0.7 + ny * 60; pl.inv = 0.8;
          if (onScreen(pl.x, pl.y, 20)) sfx.ped();
          burst(pl.x, pl.y, '#ffe14a', 6, 50, 0.5);
        }
      }
    });
  }
  // fire and explosions
  for (const v of S.vehicles) {
    if (v.dead) continue;
    if (v.hp < v.maxhp * 0.35 && (v.smokeT -= dt) <= 0) { v.smokeT = v.fire > 0 ? 0.04 : 0.12; smoke(v.x + Math.cos(v.a) * v.len * 0.3, v.y + Math.sin(v.a) * v.len * 0.3, v.hp < v.maxhp * 0.15, 4); }
    if (v.fire > 0) {
      v.fire -= dt;
      if (rng() < 0.6) S.parts.push({ x: v.x + (rng() - 0.5) * v.len * 0.5, y: v.y + (rng() - 0.5) * v.wid * 0.5, vx: (rng() - 0.5) * 20, vy: -20 - rng() * 20, c: rng() < 0.5 ? '#ff9a1a' : '#ffd23a', t: 0, life: 0.4, size: 4, kind: 'spark' });
      if (v.fire <= 0) explode(v);
    }
  }
  if (S.player.car && S.player.car.fire > 0) S.hint = 'Xe sắp nổ! Bấm F xuống xe ngay!';
}
function damageVehicle(v, n) {
  if (n <= 0 || v.dead) return;
  v.hp -= n;
  if (v === S.player.car && v.type === 'bike') hurtPlayer(n * 0.25);
  if (v.hp <= 0 && v.fire <= 0) {
    v.hp = 0; v.fire = 3.5;
    if (v.driver === 'ai' || v.driver === 'cop') { // the driver gets out in time
      S.peds.push(makePed(v.x - Math.sin(v.a) * 16, v.y + Math.cos(v.a) * 16, { flee: 6, fleeX: v.x, fleeY: v.y, cop: v.type === 'police', shirt: v.type === 'police' ? '#d9c25a' : pick(SHIRTS) }));
      v.driver = null; v.chase = false; v.siren = false;
    }
  }
}
function explode(v) {
  v.dead = true; v.fire = 0; v.vx *= 0.3; v.vy *= 0.3;
  if (onScreen(v.x, v.y, 200)) sfx.boom();
  S.booms.push({ x: v.x, y: v.y, t: 0 });
  S.shake = Math.max(S.shake || 0, onScreen(v.x, v.y, 0) ? 0.5 : 0.2);
  burst(v.x, v.y, '#ffb21a', 30, 160, 0.8, 3); burst(v.x, v.y, '#ff4a1a', 20, 120, 0.7, 3);
  for (let i = 0; i < 12; i++) smoke(v.x, v.y, true, 8);
  events.push({ type: 'explosion', vehicle: v.type });
  for (const o of S.vehicles) {
    if (o === v || o.dead) continue;
    const d = Math.hypot(o.x - v.x, o.y - v.y);
    if (d < 80) { damageVehicle(o, 70 * (1 - d / 80)); o.vx += (o.x - v.x) / (d + 1) * 120 / o.mass; o.vy += (o.y - v.y) / (d + 1) * 120 / o.mass; }
  }
  for (const p of S.peds) if (Math.hypot(p.x - v.x, p.y - v.y) < 70) knockPed(p, v, 200);
  const pl = S.player;
  if (pl.car === v) { hurtPlayer(80); exitVehicle(); }
  else if (!pl.car && Math.hypot(pl.x - v.x, pl.y - v.y) < 70) { hurtPlayer(45 * (1 - Math.hypot(pl.x - v.x, pl.y - v.y) / 70)); pl.down = 0.8; }
  if (v === S.sportCar && S.active && S.mi === 4) failMission('Siêu xe đã nổ!');
}

// ---- The world step ---------------------------------------------------------------------
function updateWorld(dt) {
  S.t += dt;
  playerControl(dt);
  physics(dt);
  updateWanted(dt);
  updateMission(dt);
  if ((S.spawnT -= dt) <= 0) { S.spawnT = 0.4; fillCity(false); }
  for (const q of S.parts) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.kind === 'smoke') { q.size += dt * 6; } else { q.vx *= Math.exp(-3 * dt); q.vy *= Math.exp(-3 * dt); } }
  S.parts = S.parts.filter(q => q.t < q.life);
  for (const b of S.booms) b.t += dt;
  S.booms = S.booms.filter(b => b.t < 0.7);
  for (const m of S.msgs) m.t -= dt;
  S.msgs = S.msgs.filter(m => m.t > 0);
  if (S.big && (S.big.t -= dt) <= 0) S.big = null;
  if (S.shake > 0) S.shake -= dt;
  if (S.fail && (S.fail.t -= dt) <= 0) respawn();
  // the camera: ahead of the motion, further out at speed
  const P = playerPos(), car = S.player.car, sp = car ? car.speed : 0;
  const lx = car ? car.vx * 0.45 : 0, ly = car ? car.vy * 0.45 : 0;
  cam.x += (P.x + lx - cam.x) * Math.min(1, dt * 4); cam.y += (P.y + ly - cam.y) * Math.min(1, dt * 4);
  cam.z += (zoomFor(sp, !!car) - cam.z) * Math.min(1, dt * 1.5);
  updateSound();
}
function updateSound() {
  if (!audio) return;
  const car = S.player.car, ac = audio.ac;
  const on = car && !car.dead && scene === 'play';
  level(audio.eng.g.gain, on ? (car.type === 'bike' ? 0.05 : 0.07) : 0, 0.1);
  if (on) level(audio.eng.o.frequency, (car.type === 'bike' ? 70 : 45) + car.speed * (car.type === 'bike' ? 0.6 : 0.35) + Math.abs(car.throttle) * 10, 0.05);
  let sd = 1e9; const P = playerPos();
  for (const v of S.vehicles) if (v.siren) sd = Math.min(sd, Math.hypot(v.x - P.x, v.y - P.y));
  const sv = scene === 'play' && sd < 800 ? 0.045 * (1 - sd / 800) : 0;
  level(audio.sir.g.gain, sv, 0.1);
  level(audio.sir.o.frequency, 760 + Math.sin(S.t * 5) * 200, 0.03);
  const hv = S.horn && scene === 'play' ? 0.08 : 0;
  for (const h of audio.horn) level(h.g.gain, hv, 0.01);
  void ac;
}

// ---- Drawing the world --------------------------------------------------------------------
function worldTransform(z = cam.z) {
  const sx = S.shake > 0 ? (rng() - 0.5) * 8 * S.shake : 0, sy = S.shake > 0 ? (rng() - 0.5) * 8 * S.shake : 0;
  ctx.setTransform(DPR * z, 0, 0, DPR * z, DPR * (VW / 2 - cam.x * z + sx), DPR * (VH / 2 - cam.y * z + sy));
}
function drawWorld() {
  screenSpace(); ctx.fillStyle = '#6a6058'; ctx.fillRect(0, 0, VW, VH);
  worldTransform();
  const hw = VW / 2 / cam.z, hh = VH / 2 / cam.z, x0 = cam.x - hw, x1 = cam.x + hw, y0 = cam.y - hh, y1 = cam.y + hh;
  ctx.imageSmoothingEnabled = true;
  for (let cy = Math.floor(y0 / CH); cy <= Math.floor(y1 / CH); cy++) for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) {
    if (cx < 0 || cy < 0 || cx * CH >= WORLD_W || cy * CH >= WORLD_H) continue;
    ctx.drawImage(getChunk(cx, cy), cx * CH, cy * CH, CH, CH);
  }
  // river shimmer
  for (const b of boats) if (b.x > x0 - 60 && b.x < x1 + 60 && b.y > y0 - 60 && b.y < y1 + 60) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let k = 0; k < 3; k++) ctx.fillRect(b.x - b.len / 2 - 6 - k * 7 + Math.sin(S.t * 3 + k) * 2, b.y - 1 + (k - 1) * 4, 5, 1.2);
  }
  // skid marks
  ctx.strokeStyle = 'rgba(25,25,25,0.4)'; ctx.lineWidth = 2.6; ctx.beginPath();
  for (const s of S.skids) { ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); }
  ctx.stroke();
  drawMarkers();
  for (const p of S.peds) if (p.x > x0 - 20 && p.x < x1 + 20 && p.y > y0 - 20 && p.y < y1 + 20) drawPed(ctx, p, false);
  const pl = S.player;
  if (!pl.car && !(pl.inv > 0 && Math.floor(pl.inv * 12) % 2 && !S.fail)) drawPed(ctx, pl, true);
  for (const v of S.vehicles) if (v.x > x0 - 50 && v.x < x1 + 50 && v.y > y0 - 50 && v.y < y1 + 50) drawVehicle(ctx, v);
  drawTrees(ctx, x0, y0, x1, y1);
  for (const q of S.parts) {
    const a = 1 - q.t / q.life;
    if (q.kind === 'smoke') { ctx.fillStyle = `rgba(${q.c},${0.45 * a})`; ctx.beginPath(); ctx.arc(q.x, q.y, q.size, 0, 7); ctx.fill(); }
    else { ctx.globalAlpha = a; ctx.fillStyle = q.c; ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size); ctx.globalAlpha = 1; }
  }
  for (const b of S.booms) {
    const k = b.t / 0.7;
    circle(ctx, b.x, b.y, 20 + k * 60, `rgba(255,${Math.round(220 - k * 160)},60,${0.7 * (1 - k)})`);
    circle(ctx, b.x, b.y, 10 + k * 30, `rgba(255,255,220,${0.9 * (1 - k)})`);
  }
  drawLabels(x0, y0, x1, y1);
}
function drawMarkers() {
  const pulse = 0.5 + 0.5 * Math.sin(S.t * 5);
  const ring = (x, y, r, c, label) => {
    ctx.fillStyle = c.replace('A', String(0.18 + 0.12 * pulse)); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = c.replace('A', '0.95'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r - 1.5 + pulse * 2, 0, 7); ctx.stroke();
    if (label) { ctx.save(); ctx.translate(x, y); text(label, 0, 0, 16, '#fff2a8'); ctx.restore(); }
  };
  if (!S.active && S.mi < MISSIONS.length) { const p = PLACES[MISSIONS[S.mi].at]; ring(p.x, p.y, 24, 'rgba(255,210,40,A)', String(S.mi + 1)); }
  if (S.active) {
    const st = S.active.steps[S.step];
    if (st.type === 'goto') { const p = PLACES[st.to]; ring(p.x, p.y, 36, 'rgba(255,210,40,A)', ''); }
    if (st.type === 'race') {
      const cps = PLACES.m3cps;
      for (let i = S.cp; i < Math.min(cps.length, S.cp + 2); i++) ring(cps[i].x, cps[i].y, 52, i === S.cp ? 'rgba(255,90,200,A)' : 'rgba(255,90,200,0.15)'.replace('0.15', 'A'), String(i + 1));
    }
    if (st.type === 'steal') { const c = S.sportCar; ring(c.x, c.y, 30, 'rgba(255,210,40,A)', ''); }
  }
}
function drawLabels(x0, y0, x1, y1) {
  for (const L of LABELS) {
    const x = L.x + (L.ox || 0);
    const hw = textW(L.s, L.place ? 13 : 11) / 2 + 4, hh = 10;
    const ex = L.v && !L.place ? hh : hw, ey = L.v && !L.place ? hw : hh;
    if (x - ex < x0 || x + ex > x1 || L.y - ey < y0 || L.y + ey > y1) continue; // only labels fully in view
    ctx.save(); ctx.translate(x, L.y);
    if (L.place) text(L.s, 0, 0, 13, '#fff7dc');
    else { if (L.v) ctx.rotate(-Math.PI / 2); ctx.globalAlpha = 0.75; text(L.s, 0, 0, 11, '#f2f2f2', 'center', '600'); ctx.globalAlpha = 1; }
    ctx.restore();
  }
}

// ---- Figures: people and vehicles, drawn from shapes ------------------------------------------
function drawPed(g, p, isPlayer) {
  g.save(); g.translate(p.x, p.y);
  if (p.down > 0 && !isPlayer || (isPlayer && p.down > 0)) {
    g.rotate(p.a + Math.PI / 2);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(1.5, 1.5, 4, 8, 0, 0, 7); g.fill();
    g.fillStyle = p.shirt || '#ff8c1a'; g.beginPath(); g.ellipse(0, 1, 3.8, 6.5, 0, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 0.8; g.stroke();
    circle(g, 0, -6, 2.6, p.hair || '#1b1410', '#111', 0.6);
    g.rotate(-(p.a + Math.PI / 2));
    for (let k = 0; k < 3; k++) { const a = S.t * 4 + k * 2.1; star(g, Math.cos(a) * 7, -9 + Math.sin(a) * 2.5, 2, '#ffe14a'); }
    g.restore(); return;
  }
  if (isPlayer) { g.strokeStyle = `rgba(255,255,255,${0.5 + 0.3 * Math.sin(S.t * 6)})`; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.stroke(); }
  g.rotate(p.a);
  const sw = Math.sin(p.walkT * 2) * 2.5, moving = Math.hypot(p.vx, p.vy) > 4;
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(1.5, 1.5, 4, 5.5, 0, 0, 7); g.fill();
  if (moving) { g.fillStyle = '#2b2b33'; g.fillRect(-1 + sw, -3, 3, 2); g.fillRect(-1 - sw, 1, 3, 2); }
  const shirt = isPlayer ? '#ff8c1a' : p.cop ? '#d9c25a' : p.shirt;
  g.fillStyle = shirt; g.beginPath(); g.ellipse(0, 0, 3.4, 5.4, 0, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 0.8; g.stroke();
  g.fillStyle = '#e8b48a'; g.fillRect(0.5 - sw * 0.4, -5.6, 2.2, 1.6); g.fillRect(0.5 + sw * 0.4, 4, 2.2, 1.6);
  if (isPlayer) { circle(g, 0.3, 0, 2.9, '#1b1410', '#111', 0.6); g.fillStyle = '#d62828'; g.beginPath(); g.arc(0.3, 0, 2.9, -1.2, 1.2); g.fill(); g.fillRect(2.4, -1.4, 2, 2.8); }
  else if (p.cop) { circle(g, 0.3, 0, 3, '#5a6b2e', '#111', 0.6); g.fillStyle = '#d62828'; g.fillRect(-0.5, -0.6, 1.2, 1.2); }
  else if (p.hat) { circle(g, 0.3, 0, 4.6, '#e9d39a', '#8a7440', 0.6); circle(g, 0.3, 0, 2.2, null, '#b89c5a', 0.5); circle(g, 0.3, 0, 0.8, '#b89c5a'); }
  else circle(g, 0.3, 0, 2.7, p.hair, '#111', 0.6);
  g.restore();
}
function star(g, x, y, r, c) {
  g.fillStyle = c; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
  const m = c => Math.round(clamp(f < 0 ? c * (1 + f) : c + (255 - c) * f, 0, 255));
  return `rgb(${m(r)},${m(gg)},${m(b)})`;
}
function drawVehicle(g, v) {
  g.save(); g.translate(v.x, v.y); g.rotate(v.a);
  const L = v.len, W = v.wid, burnt = v.dead;
  const col = burnt ? '#2a2624' : v.color;
  g.fillStyle = 'rgba(0,0,0,0.3)'; rrect(g, -L / 2 + 2.5, -W / 2 + 3, L, W, v.type === 'bike' ? 3 : 5); g.fill();
  if (v.type === 'bike') {
    g.fillStyle = '#151515'; rrect(g, L / 2 - 6, -1.6, 6, 3.2, 1.5); g.fill(); rrect(g, -L / 2, -1.6, 6, 3.2, 1.5); g.fill();
    g.fillStyle = col; rrect(g, -L / 2 + 3, -W / 2 + 0.5, L - 6, W - 1, 3); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 0.8; g.stroke();
    g.fillStyle = '#2b2b2b'; rrect(g, -4, -2.3, 8, 4.6, 2); g.fill();
    g.strokeStyle = '#999'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(5.5, -5); g.lineTo(5.5, 5); g.stroke();
    if (!burnt) { circle(g, L / 2 - 1.5, 0, 1.4, '#fff8c0'); g.fillStyle = '#ff2a2a'; g.fillRect(-L / 2 + 0.5, -1, 1.2, 2); }
    if (v.rider) {
      const r = v.rider;
      if (v.pillion) { g.fillStyle = v.pillion.shirt; g.beginPath(); g.ellipse(-5.5, 0, 3.2, 4.8, 0, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 0.7; g.stroke(); circle(g, -5.5, 0, 2.6, v.pillion.helmet, '#111', 0.6); }
      g.fillStyle = r.shirt; g.beginPath(); g.ellipse(0.5, 0, 3.4, 5.2, 0, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 0.8; g.stroke();
      g.fillStyle = '#e8b48a'; g.fillRect(2, -5.4, 3.5, 1.5); g.fillRect(2, 3.9, 3.5, 1.5);
      if (r.hat) { circle(g, 0.8, 0, 4.5, '#e9d39a', '#8a7440', 0.6); circle(g, 0.8, 0, 0.8, '#b89c5a'); }
      else { circle(g, 0.8, 0, 2.9, r.helmet, '#111', 0.7); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(1.2, -1.5, 1.2, 1.4); }
      if (r.player) { g.strokeStyle = `rgba(255,255,255,${0.5 + 0.3 * Math.sin(S.t * 6)})`; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.stroke(); }
    }
    g.restore(); return;
  }
  // four-wheelers
  g.fillStyle = '#111';
  const wx = L / 2 - 8;
  for (const sx of [wx, -wx]) for (const sy of [-W / 2 - 0.5, W / 2 - 2.5]) g.fillRect(sx - 3.5, sy, 7, 3);
  g.fillStyle = col; rrect(g, -L / 2, -W / 2, L, W, v.type === 'bus' ? 3 : 5); g.fill();
  g.strokeStyle = '#111'; g.lineWidth = 1; g.stroke();
  if (burnt) { g.fillStyle = '#3a3330'; rrect(g, -L / 2 + 5, -W / 2 + 3, L - 10, W - 6, 3); g.fill(); g.restore(); return; }
  g.fillStyle = 'rgba(255,255,255,0.18)'; rrect(g, -L / 2 + 2, -W / 2 + 1.5, L - 4, 3, 1.5); g.fill();
  if (v.type === 'bus') {
    g.fillStyle = '#e9f0f2'; rrect(g, -L / 2 + 4, -W / 2 + 3, L - 12, W - 6, 2); g.fill();
    g.fillStyle = '#9aa6ab'; for (const x of [-20, -2, 16]) rrect(g, x, -5, 10, 10, 1.5), g.fill();
    g.fillStyle = '#16324a'; rrect(g, L / 2 - 7, -W / 2 + 2, 5, W - 4, 1.5); g.fill();
    g.fillStyle = '#ffd23a'; g.fillRect(-L / 2 + 2, W / 2 - 3.5, L - 6, 1.5);
  } else {
    const ws = v.type === 'sport' ? 0.12 : 0.18;
    g.fillStyle = '#1d3346'; rrect(g, L * ws - 2, -W / 2 + 2.2, 7, W - 4.4, 2); g.fill();
    g.fillStyle = '#25405a'; rrect(g, -L / 2 + 4, -W / 2 + 2.5, 5, W - 5, 1.5); g.fill();
    g.fillStyle = shade(col, v.color === '#2b2b2b' ? 0.15 : -0.1); rrect(g, -L / 2 + 9, -W / 2 + 2.5, L * (0.5 + ws) - 11, W - 5, 2.5); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(-L / 2 + 10, -W / 2 + 3, L * (0.5 + ws) - 13, 1.4);
    if (v.type === 'taxi') {
      g.fillStyle = '#ffd23a'; rrect(g, -4, -3.5, 7, 7, 1); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 0.6; g.stroke();
      g.fillStyle = v.color === '#f4f4f4' ? '#1e9e4a' : '#f4f4f4'; g.fillRect(-L / 2 + 2, W / 2 - 3, L - 4, 1.4); g.fillRect(-L / 2 + 2, -W / 2 + 1.6, L - 4, 1.4);
    }
    if (v.type === 'police') {
      g.fillStyle = '#1f4fb0'; g.fillRect(-L / 2 + 1, -W / 2 + 0.5, L - 2, 2.2); g.fillRect(-L / 2 + 1, W / 2 - 2.7, L - 2, 2.2);
      const f = v.siren && Math.floor(S.t * 8) % 2;
      g.fillStyle = f ? '#ff2a2a' : '#6a1a1a'; g.fillRect(-3, -W / 2 + 2.5, 3.5, W / 2 - 2.5);
      g.fillStyle = f ? '#1f3f8a' : '#3a8aff'; g.fillRect(-3, 0, 3.5, W / 2 - 2.5);
      if (v.siren) { g.fillStyle = f ? 'rgba(255,40,40,0.22)' : 'rgba(60,120,255,0.22)'; g.beginPath(); g.arc(-1, 0, 26, 0, 7); g.fill(); }
    }
    if (v.type === 'sport') { g.fillStyle = '#111'; g.fillRect(-L / 2 + 1, -W / 2 + 4, L - 2, 1.6); g.fillRect(-L / 2 + 1, W / 2 - 5.6, L - 2, 1.6); g.fillRect(-L / 2 + 1, -W / 2 + 1, 3, W - 2); }
  }
  g.fillStyle = '#fff6b0'; g.fillRect(L / 2 - 2, -W / 2 + 2, 2, 3.5); g.fillRect(L / 2 - 2, W / 2 - 5.5, 2, 3.5);
  g.fillStyle = v.brake && v.speed > 5 ? '#ff3030' : '#8a1010'; g.fillRect(-L / 2, -W / 2 + 2, 1.8, 3.5); g.fillRect(-L / 2, W / 2 - 5.5, 1.8, 3.5);
  if (v === S.player.car) { g.strokeStyle = `rgba(255,255,255,${0.35 + 0.25 * Math.sin(S.t * 6)})`; g.lineWidth = 1.2; rrect(g, -L / 2 - 4, -W / 2 - 4, L + 8, W + 8, 7); g.stroke(); }
  if (v.honking > 0) { g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1; for (const r of [6, 10]) { g.beginPath(); g.arc(L / 2 + 2, 0, r, -0.6, 0.6); g.stroke(); } }
  g.restore();
}

// ---- HUD ------------------------------------------------------------------------------------
function drawHUD() {
  screenSpace();
  const pad = 12 * U, mm = Math.round(150 * U);
  drawMinimap(pad, pad, mm);
  const P = playerPos();
  // street name under the map
  const sn = streetName(P.x, P.y), sz = 15 * U;
  const tw = textW(sn, sz) + 20 * U;
  panel(pad, pad + mm + 8 * U, Math.max(mm, tw), 26 * U);
  text(sn, pad + 10 * U, pad + mm + 21 * U, sz, '#ffffff', 'left');
  // money, stars, health on the right
  const rx = VW - pad;
  text(money(S.money), rx, pad + 14 * U, 24 * U, '#7dff7a', 'right');
  for (let i = 0; i < 5; i++) {
    const x = rx - 13 * U - i * 27 * U, y = pad + 44 * U, on = 5 - i <= S.stars;
    const flash = on && !S.seen && Math.floor(S.t * 3) % 2;
    star(ctx, x + 1.5 * U, y + 1.5 * U, 12 * U, 'rgba(0,0,0,0.6)');
    star(ctx, x, y, 12 * U, on ? (flash ? '#b8a050' : '#ffd23a') : 'rgba(255,255,255,0.22)');
  }
  const p = S.player, bw = 140 * U, by = pad + 64 * U;
  hbar(rx - bw, by, bw, 10 * U, p.hp / tune.player_hp, '#ff4a4a', 'Máu');
  if (p.car) {
    const c = p.car;
    hbar(rx - bw, by + 20 * U, bw, 10 * U, c.hp / c.maxhp, '#ffb21a', VT[c.type].name);
    text(Math.round(c.speed * 0.36) + ' km/h', rx, by + 46 * U, 14 * U, '#ffffff', 'right');
  }
  if (S.bustT > 0) {
    hbar(rx - bw, by + (p.car ? 62 : 22) * U, bw, 10 * U, S.bustT / tune.bust_time, '#5aa9ff', 'Sắp bị bắt!');
  }
  // the objective at the top
  let obj = '', timer = '';
  if (S.active) {
    const st = S.active.steps[S.step];
    obj = st.label + (st.type === 'race' ? ` (${S.cp}/${PLACES.m3cps.length})` : '');
    if (S.active.time) timer = Math.ceil(S.timer) + 's';
  } else if (S.mi < MISSIONS.length) obj = `Phi vụ ${S.mi + 1}/5: tới vòng vàng ${S.mi + 1} trên bản đồ`;
  else obj = 'Trùm Sài Gòn! Chạy tự do khắp Quận 1';
  if (S.stars > 0 && !(S.active && S.active.steps[S.step].type === 'lose')) obj = S.seen ? 'Cảnh sát đang đuổi! Luồn hẻm để cắt đuôi' : 'Ra khỏi vùng tìm kiếm để cắt đuôi';
  const os = 16 * U, ow = Math.min(VW - 2 * (mm + 40 * U), textW(obj, os) + 30 * U + (timer ? 60 * U : 0));
  const ox = VW / 2 - ow / 2;
  panel(ox, pad, ow, 34 * U);
  text(obj, VW / 2 - (timer ? 28 * U : 0), pad + 17 * U, os, '#ffe9a0');
  if (timer) text(timer, ox + ow - 14 * U, pad + 17 * U, 18 * U, S.timer < 10 ? '#ff6a5a' : '#ffffff', 'right');
  // the arrow to the target
  const tg = curTarget();
  if (tg) {
    const sx = (tg.x - cam.x) * cam.z + VW / 2, sy = (tg.y - cam.y) * cam.z + VH / 2;
    const m = 50 * U;
    if (sx < m || sy < m + 40 * U || sx > VW - m || sy > VH - m) {
      const a = Math.atan2(sy - VH / 2, sx - VW / 2);
      const k = Math.min((VW / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (VH / 2 - m - 20 * U) / Math.abs(Math.sin(a) || 1e-6));
      const ax = VW / 2 + Math.cos(a) * k, ay = VH / 2 + Math.sin(a) * k;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
      ctx.fillStyle = '#ffd23a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(16 * U, 0); ctx.lineTo(-10 * U, -11 * U); ctx.lineTo(-4 * U, 0); ctx.lineTo(-10 * U, 11 * U); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      text(Math.round(Math.hypot(tg.x - P.x, tg.y - P.y) / 10) * 10 + 'm', ax - Math.cos(a) * 30 * U, ay - Math.sin(a) * 30 * U, 13 * U, '#ffe9a0');
    }
  }
  // hints, messages, dialog, big text
  let hint = S.hint;
  if (!hint && !p.car && !S.fail) { const t = nearestEnterable(); if (t) hint = (t.driver ? 'F / nút LÊN XE: cướp ' : 'F / nút LÊN XE: lên ') + VT[t.type].name.toLowerCase(); }
  const baseY = VH - (touchOn ? 190 : 40) * U;
  if (hint) { const hs = 16 * U, w = textW(hint, hs) + 30 * U; panel(VW / 2 - w / 2, baseY - 16 * U, w, 32 * U); text(hint, VW / 2, baseY, hs, '#ffffff'); }
  S.msgs.forEach((m, i) => text(m.s, VW / 2, VH * 0.3 + i * 26 * U, 18 * U, m.c));
  if (S.dialog) {
    const ds = 15 * U, w = Math.min(VW - 40 * U, 560 * U), lines = wrap(S.dialog.s, w - 30 * U, ds);
    const h = (lines.length * 21 + 40) * U, y = baseY - h - 30 * U;
    panel(VW / 2 - w / 2, y, w, h, 0.78);
    ctx.fillStyle = '#ffd23a'; ctx.fillRect(VW / 2 - w / 2, y, 4 * U, h);
    text(S.dialog.who, VW / 2 - w / 2 + 16 * U, y + 15 * U, 14 * U, '#ffd23a', 'left');
    lines.forEach((l, i) => text(l, VW / 2 - w / 2 + 16 * U, y + 38 * U + i * 21 * U, ds, '#ffffff', 'left', 'normal'));
  }
  if (S.big) {
    const a = Math.min(1, (S.big.dur - S.big.t) * 4, S.big.t * 2);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, VH * 0.4 - 46 * U, VW, 92 * U);
    text(S.big.s, VW / 2, VH * 0.4 - 10 * U, 44 * U, S.big.c);
    if (S.big.sub) text(S.big.sub, VW / 2, VH * 0.4 + 26 * U, 18 * U, '#ffffff');
    ctx.globalAlpha = 1;
  }
  if (!touchOn) text('P: dừng · M: tiếng · F: lên/xuống xe · Space: thắng tay · H: còi', VW / 2, VH - 14 * U, 12 * U, 'rgba(255,255,255,0.75)', 'center', 'normal');
}
function hbar(x, y, w, h, f, c, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rrect(ctx, x - 2, y - 2, w + 4, h + 4, 4); ctx.fill();
  ctx.fillStyle = c; rrect(ctx, x, y, Math.max(0, w * clamp(f, 0, 1)), h, 3); ctx.fill();
  text(label, x - 8 * U, y + h / 2, 13 * U, '#ffffff', 'right');
}
function drawMinimap(x, y, size) {
  const P = playerPos(), span = 1400, k = size / span;
  ctx.save();
  rrect(ctx, x, y, size, size, 10 * U); ctx.fillStyle = '#2b2f36'; ctx.fill(); ctx.clip();
  ctx.imageSmoothingEnabled = false;
  const sx = x + size / 2 - P.x * k, sy = y + size / 2 - P.y * k;
  ctx.globalAlpha = 0.92; ctx.drawImage(mini, sx, sy, MAPW * T * k, MAPH * T * k); ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = true;
  const to = (wx, wy) => [sx + wx * k, sy + wy * k];
  if (S.stars > 0 && S.lastSeen) {
    const [cx, cy] = to(S.lastSeen.x, S.lastSeen.y);
    ctx.fillStyle = Math.floor(S.t * 2) % 2 ? 'rgba(255,60,60,0.22)' : 'rgba(60,120,255,0.22)';
    ctx.beginPath(); ctx.arc(cx, cy, tune.search_radius * k, 0, 7); ctx.fill();
  }
  for (const v of S.vehicles) if (v.type === 'police' && !v.dead && v.driver === 'cop') {
    const [cx, cy] = to(v.x, v.y);
    circle(ctx, cx, cy, 3 * U, v.chase ? (Math.floor(S.t * 6) % 2 ? '#ff3a3a' : '#3a7bff') : '#7aa7ff', '#000', 1);
  }
  const blip = (wx, wy, c, label) => {
    let [cx, cy] = to(wx, wy);
    const m = 8 * U; cx = clamp(cx, x + m, x + size - m); cy = clamp(cy, y + m, y + size - m);
    circle(ctx, cx, cy, 6 * U, c, '#000', 1.5);
    if (label) text(label, cx, cy + 0.5, 9 * U, '#000', 'center');
  };
  if (!S.active && S.mi < MISSIONS.length) { const p = PLACES[MISSIONS[S.mi].at]; blip(p.x, p.y, '#ffd23a', String(S.mi + 1)); }
  const tg = S.active ? curTarget() : null;
  if (tg) blip(tg.x, tg.y, S.active.steps[S.step].type === 'race' ? '#ff5ac8' : '#ffd23a');
  blip(PLACES.hospital.x, PLACES.hospital.y, '#ffffff', '+');
  // you
  ctx.save(); ctx.translate(x + size / 2, y + size / 2); ctx.rotate(P.a);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(8 * U, 0); ctx.lineTo(-5 * U, -5.5 * U); ctx.lineTo(-2.5 * U, 0); ctx.lineTo(-5 * U, 5.5 * U); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 2; rrect(ctx, x, y, size, size, 10 * U); ctx.stroke();
  text('B', x + size / 2, y + 10 * U, 11 * U, '#ffffff');
}

// ---- Scenes ---------------------------------------------------------------------------------
let titleT = 0;
const CONTROLS = [
  'WASD / mũi tên: đi bộ, lái xe',
  'F: lên xe, cướp xe, xuống xe',
  'Space: thắng tay (drift) · Shift: chạy · H: còi',
  'P: dừng · M: tắt tiếng',
  'Điện thoại: cần lái bên trái, nút bên phải',
];
const scenes = {
  figures: {
    update(dt) { if (!S) reset(); S.t += dt; },
    draw() {
      if (!S) reset();
      screenSpace(); ctx.fillStyle = '#cbbca8'; ctx.fillRect(0, 0, VW, VH);
      text('NHÂN VẬT VÀ XE', VW / 2, 28 * U, 22 * U, '#ffffff');
      const z = 3 * U;
      const items = [
        ['Bạn', g => drawPed(g, { a: 0, vx: 0, vy: 0, walkT: 0, down: 0 }, true)],
        ['Người đi đường', g => drawPed(g, makePed(0, 0, { a: 0, hat: false, shirt: '#3498db' }), false)],
        ['Nón lá', g => drawPed(g, makePed(0, 0, { a: 0, hat: true, shirt: '#2ecc71' }), false)],
        ['Công an', g => drawPed(g, makePed(0, 0, { a: 0, cop: true }), false)],
        ['Bị tông ngất', g => drawPed(g, makePed(0, 0, { a: 0, down: 2, shirt: '#e74c3c' }), false)],
        ['Xe máy', g => drawVehicle(g, makeVehicle('bike', 0, 0, 0))],
        ['Ô tô', g => drawVehicle(g, makeVehicle('car', 0, 0, 0, { color: '#1f3f7a' }))],
        ['Taxi', g => drawVehicle(g, makeVehicle('taxi', 0, 0, 0, { color: '#1e9e4a' }))],
        ['Xe buýt', g => drawVehicle(g, makeVehicle('bus', 0, 0, 0))],
        ['Xe cảnh sát', g => drawVehicle(g, makeVehicle('police', 0, 0, 0, { siren: true }))],
        ['Siêu xe', g => drawVehicle(g, makeVehicle('sport', 0, 0, 0))],
        ['Xe cháy rụi', g => drawVehicle(g, makeVehicle('car', 0, 0, 0, { dead: true }))],
      ];
      const cols = 4, cw = VW / cols, rh = (VH - 60 * U) / 3;
      items.forEach(([name, fn], i) => {
        const cx = cw * (i % cols + 0.5), cy = 60 * U + rh * (Math.floor(i / cols) + 0.4);
        ctx.setTransform(DPR * z, 0, 0, DPR * z, DPR * cx, DPR * cy); fn(ctx);
        screenSpace(); text(name, cx, cy + 34 * U + (i >= 8 && i <= 8 ? 10 * U : 0), 16 * U, '#ffffff');
      });
    },
  },
  title: {
    update(dt) {
      titleT += dt;
      if (!S) reset();
      S.player.hidden = true;
      cam.x = PLACES.start.x + Math.sin(titleT * 0.1) * 400; cam.y = PLACES.start.y - 200 + Math.cos(titleT * 0.08) * 250; cam.z = zoomFor(0, true) * 0.9;
      physics(dt); S.t += dt;
      if ((S.spawnT -= dt) <= 0) { S.spawnT = 0.4; fillCity(false); }
      if (tapped('ok')) { reset(); scene = 'play'; sfx.start(); events.push({ type: 'start' }); }
    },
    draw() {
      drawWorld(); screenSpace();
      ctx.fillStyle = 'rgba(8,10,20,0.55)'; ctx.fillRect(0, 0, VW, VH);
      text('SÀI GÒN', VW / 2, VH * 0.2, 64 * U, '#ffd23a');
      text('TRUY NÃ', VW / 2, VH * 0.2 + 62 * U, 54 * U, '#ff5ac8');
      text('Thế giới mở · Quận 1 · 5 phi vụ', VW / 2, VH * 0.2 + 112 * U, 18 * U, '#ffffff', 'center', 'normal');
      CONTROLS.forEach((c, i) => text(c, VW / 2, VH * 0.2 + 160 * U + i * 26 * U, 16 * U, '#e8ecf4', 'center', 'normal'));
      if (Math.floor(titleT * 2) % 2) text('Nhấn Enter hoặc chạm màn hình để chơi', VW / 2, VH * 0.2 + 310 * U, 20 * U, '#ffe9a0');
    },
  },
  play: {
    update(dt) {
      if (tapped('pause')) { scene = 'pause'; return; }
      updateWorld(dt);
      if (S.won && S.wonT > 0 && (S.wonT -= dt) <= 0) { scene = 'results'; sfx.done(); events.push({ type: 'won' }); }
    },
    draw() { drawWorld(); drawHUD(); },
  },
  pause: {
    update() { if (tapped('pause') || tapped('ok')) scene = 'play'; },
    draw() {
      drawWorld(); drawHUD(); screenSpace();
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VW, VH);
      text('TẠM DỪNG', VW / 2, VH * 0.25, 44 * U, '#ffffff');
      CONTROLS.forEach((c, i) => text(c, VW / 2, VH * 0.25 + 60 * U + i * 26 * U, 16 * U, '#e8ecf4', 'center', 'normal'));
      text('P / Enter: chơi tiếp', VW / 2, VH * 0.25 + 210 * U, 18 * U, '#ffe9a0');
    },
  },
  results: {
    update() { if (tapped('ok')) { scene = 'play'; S.wonT = 0; } },
    draw() {
      drawWorld(); screenSpace();
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, 0, VW, VH);
      const m = Math.floor(S.t / 60), s = Math.floor(S.t % 60);
      text('TRÙM SÀI GÒN', VW / 2, VH * 0.22, 54 * U, '#ffd23a');
      text(`Xong 5 phi vụ trong ${m} phút ${s} giây`, VW / 2, VH * 0.22 + 56 * U, 20 * U, '#ffffff', 'center', 'normal');
      const rows = [`Tiền: ${money(S.money)}`, `Truy nã cao nhất: ${S.maxStars} sao`, `Bị bắt: ${S.busts} lần · Nhập viện: ${S.wastes} lần`, `Người đi đường bị tông: ${S.peds_hit}`];
      rows.forEach((r, i) => text(r, VW / 2, VH * 0.22 + 100 * U + i * 28 * U, 18 * U, '#e8ecf4', 'center', 'normal'));
      text('Enter / chạm: chạy tiếp tự do', VW / 2, VH * 0.22 + 240 * U, 20 * U, '#ffe9a0');
    },
  },
};

// ---- Loop: fixed step, frame time clamped ----------------------------------------------------
function step() {
  if (pressed('KeyM')) { setMuted(!muted); hit.delete('KeyM'); }
  scenes[scene].update(STEP); hit.clear();
}
let last, acc = 0, ALPHA = 1;
function tick() {
  const now = clock.now();
  acc += Math.min(now - last, 0.25); last = now;
  let n = 0;
  while (acc >= STEP && n < 8) { step(); acc -= STEP; n++; }
  if (n >= 8) acc = 0;
  ALPHA = acc / STEP;
  drawFrame();
}
function drawFrame() {
  scenes[scene].draw();
  touchUI.style.display = touchOn && scene === 'play' ? 'block' : 'none';
}
function frame() { tick(); requestAnimationFrame(frame); }
function timer() { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }

// ---- What a check can read and drive (?manual=1 stops the loop; players never see it) --------
window.game = {
  get scene() { return scene; },
  get state() { return S; },
  press(code) { hit.add(code); },
  hold(code, on) { on ? down.add(code) : down.delete(code); },
  get events() { return events; },
  step(n = 1, draw = true, alpha = 1) {
    for (let i = 0; i < n; i++) step();
    if (draw) { ALPHA = alpha; drawFrame(); }
  },
};

reset();
scene = params.get('scene') || 'title';
if (scene === 'play') events.push({ type: 'start' });
last = clock.now();
if (params.get('manual') === '1') drawFrame();
else { requestAnimationFrame(frame); setInterval(timer, 50); }
