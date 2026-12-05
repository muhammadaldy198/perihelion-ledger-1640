"use strict";
/* Perihelion Ledger — a complete space exploration game.
   Slingshot a survey brig across 36 systems in 6 regions, chart 144 sites,
   drive a rover on planetary surfaces, fulfil contracts, refit the ship and
   recover 60 relics inside 90 days. Keyboard and mouse, fully offline. */

// Six regions of six systems each make up the Reach.
const REGIONS = [
  { name: "Ember Shoals", color: "#ffb35c", cx: 150, cy: 140 },
  { name: "Glass Meridian", color: "#57d7e8", cx: 400, cy: 105 },
  { name: "Violet Deep", color: "#b78cff", cx: 660, cy: 130 },
  { name: "Verdant Drift", color: "#6fe3a5", cx: 215, cy: 385 },
  { name: "Iron Psalm", color: "#f2c14e", cx: 480, cy: 360 },
  { name: "Far Perihelion", color: "#ff7a7a", cx: 745, cy: 390 }
];
const SYSTEM_NAMES = [
  "Ashfall", "Cinder Gate", "Low Ember", "Sparrow's Rest", "Tallow", "Nine Bells",
  "Glassmere", "Prism Ford", "Clearwater", "Lumen Shelf", "Mirror Fen", "Pale Choir",
  "Violet Maw", "Umbra Hollow", "Night Ledger", "Sable Crown", "Deep Anthem", "Widow's Star",
  "Verdant Knot", "Fernlight", "Moss Cathedral", "Green Static", "Root Harbor", "Pollen Drift",
  "Iron Psalm", "Anvil Reach", "Forge Psalm", "Rust Meridian", "Hammerfall", "Gilded Wreck",
  "Perihelion Gate", "Last Lantern", "Solar Confession", "White Furnace", "Crown of Ash", "The Ledger's End"
];
const STAR_KINDS = ["red dwarf", "amber giant", "blue-white main", "violet binary", "green-tinged sun", "white furnace"];
const SITE_KINDS = ["ruined relay", "crystal forest", "frozen ocean vent", "signal spire", "derelict ark", "geode cavern", "storm shrine", "seed vault"];
const RELIC_NAMES = ["brass astrolabe", "singing shard", "tide compass", "glass heart", "ember key", "choir bell", "star abacus", "void lantern"];
const STORM_NAMES = ["ion squall", "glass hail", "magnetic undertow", "solar confession flare", "ash cyclone"];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20261205);
function randInt(lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
function pick(list) { return list[Math.floor(rng() * list.length)]; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function buildSystems() {
  const systems = [];
  for (let i = 0; i < 36; i++) {
    const region = REGIONS[Math.floor(i / 6)];
    const angle = (i % 6) * (Math.PI * 2 / 6) + rng() * 0.7;
    const radius = 42 + rng() * 62;
    const sites = [];
    for (let s = 0; s < 4; s++) {
      sites.push({
        kind: pick(SITE_KINDS),
        relic: rng() < 0.42 ? pick(RELIC_NAMES) : null,
        science: randInt(4, 14),
        charted: false,
        looted: false
      });
    }
    systems.push({
      id: i,
      name: SYSTEM_NAMES[i],
      region: Math.floor(i / 6),
      x: clamp(region.cx + Math.cos(angle) * radius * 1.25, 46, 874),
      y: clamp(region.cy + Math.sin(angle) * radius * 0.82, 42, 518),
      star: pick(STAR_KINDS),
      giant: rng() < 0.34,
      hazard: randInt(0, 3),
      sites,
      scanned: false,
      visited: false
    });
  }
  return systems;
}

function buildContracts(systems) {
  return [
    { id: 0, text: "Chart 4 systems in the Ember Shoals", region: 0, need: 4, pay: 90, done: false },
    { id: 1, text: "Chart 4 systems in the Glass Meridian", region: 1, need: 4, pay: 110, done: false },
    { id: 2, text: "Recover 8 relics anywhere in the Reach", region: -1, need: 8, pay: 140, done: false },
    { id: 3, text: "Chart 4 systems in the Violet Deep", region: 2, need: 4, pay: 150, done: false },
    { id: 4, text: "Reach the Far Perihelion and chart 3 systems", region: 5, need: 3, pay: 220, done: false },
    { id: 5, text: "Recover 25 relics for the Ledger Archive", region: -2, need: 25, pay: 300, done: false }
  ];
}

const UPGRADES = [
  { id: "tank", name: "Auxiliary fuel tank", desc: "+40 max fuel, refilled on purchase", cost: 80, max: 3 },
  { id: "plating", name: "Ablative hull plating", desc: "+30 max hull, repaired on purchase", cost: 90, max: 3 },
  { id: "scanner", name: "Deep-signal scanner", desc: "Scans also chart 1 site free", cost: 70, max: 2 },
  { id: "battery", name: "Rover battery array", desc: "+14 rover battery per landing", cost: 60, max: 3 },
  { id: "sails", name: "Slingshot sails", desc: "Gravity assists refund +6 more fuel", cost: 75, max: 2 },
  { id: "medbay", name: "Survey medbay", desc: "Every landing restores 6 hull", cost: 85, max: 2 }
];

const state = {
  view: "chart",
  day: 1, dayLimit: 90,
  fuel: 120, fuelMax: 120,
  hull: 100, hullMax: 100,
  credits: 60, science: 0, relics: 0, relicGoal: 60,
  systems: buildSystems(),
  contracts: [],
  upgrades: { tank: 0, plating: 0, scanner: 0, battery: 0, sails: 0, medbay: 0 },
  here: 3, selected: 3,
  paused: false, over: false, sound: true,
  log: [],
  rover: null,
  storms: []
};
state.contracts = buildContracts(state.systems);
state.systems[state.here].visited = true;
state.systems[state.here].scanned = true;

function chartedSystems() { return state.systems.filter((s) => s.visited).length; }
function chartedSites() {
  return state.systems.reduce((n, s) => n + s.sites.filter((x) => x.charted).length, 0);
}
function regionCharted(region) {
  return state.systems.filter((s) => s.region === region && s.visited).length;
}
function logEvent(html) {
  state.log.unshift("<b>Day " + state.day + "</b> — " + html);
  if (state.log.length > 40) state.log.pop();
  renderLog();
}

let audioCtx = null;
function beep(freq, dur) {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = freq;
    osc.type = "sine";
    gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + (dur || 0.14));
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + (dur || 0.14));
  } catch (err) { /* sound is optional */ }
}

function rollStorms() {
  state.storms = [];
  for (let i = 0; i < 3; i++) {
    state.storms.push({
      x: randInt(90, 830), y: randInt(70, 490), r: randInt(52, 96),
      name: pick(STORM_NAMES), power: randInt(4, 11)
    });
  }
}
rollStorms();

function legCost(from, to) {
  const d = dist(from, to);
  const days = Math.max(1, Math.round(d / 130));
  let fuel = Math.round(d / 9) + 4;
  const assist = to.giant ? 10 + state.upgrades.sails * 6 : 0;
  fuel = Math.max(3, fuel - assist);
  const stormHit = state.storms.some((st) =>
    Math.hypot((from.x + to.x) / 2 - st.x, (from.y + to.y) / 2 - st.y) < st.r);
  return { distance: Math.round(d), days, fuel, assist, stormHit };
}
function reachable(system) {
  if (system.id === state.here) return false;
  const leg = legCost(state.systems[state.here], system);
  return leg.fuel <= state.fuel && leg.distance <= 430;
}

function advanceDays(n) {
  state.day += n;
  if (state.day % 6 === 0) rollStorms();
  checkEnd();
}
function checkContracts() {
  for (const c of state.contracts) {
    if (c.done) continue;
    let progress = 0;
    if (c.region >= 0) progress = regionCharted(c.region);
    else if (c.region === -1 || c.region === -2) progress = state.relics;
    c.progress = progress;
    if (progress >= c.need) {
      c.done = true;
      state.credits += c.pay;
      logEvent("Contract fulfilled: <b>" + c.text + "</b> (+" + c.pay + " credits).");
      beep(880, 0.22);
    }
  }
}
function checkEnd() {
  if (state.over) return;
  let verdict = null;
  if (state.relics >= state.relicGoal) verdict = "VICTORY — 60 relics recovered. The Ledger Archive opens its vault and the Reach keeps your name.";
  else if (chartedSystems() >= 36) verdict = "VICTORY — all 36 systems charted. The Perihelion Reach is yours, end to end.";
  else if (state.hull <= 0) verdict = "THE LEDGER IS LOST — hull failure among the " + REGIONS[state.systems[state.here].region].name + ". The log drifts home without you.";
  else if (state.day > state.dayLimit) verdict = "THE REACH CLOSES — day 90 ends with " + state.relics + " relics and " + chartedSystems() + "/36 systems charted.";
  if (verdict) {
    state.over = true;
    const banner = document.getElementById("banner");
    banner.hidden = false;
    banner.innerHTML = "<b>" + verdict + "</b><br>Final tally: " + state.relics + " relics · " +
      chartedSystems() + "/36 systems · " + chartedSites() + "/144 sites · " + state.science +
      " science · " + state.credits + " credits. Press New voyage to sail again.";
    logEvent(verdict);
  }
}

function travelTo(system) {
  if (state.over || state.paused || !reachable(system)) return;
  const from = state.systems[state.here];
  const leg = legCost(from, system);
  state.fuel -= leg.fuel;
  advanceDays(leg.days);
  state.here = system.id;
  state.selected = system.id;
  const firstVisit = !system.visited;
  system.visited = true;
  let note = "Slingshot from <b>" + from.name + "</b> to <b>" + system.name + "</b> (" +
    leg.distance + " ly, " + leg.days + "d, " + leg.fuel + " fuel" +
    (leg.assist ? ", gravity assist refunded " + leg.assist : "") + ").";
  if (leg.stormHit) {
    const dmg = randInt(5, 12) + system.hazard * 2;
    state.hull = Math.max(0, state.hull - dmg);
    note += " Crossed a storm lane: hull -" + dmg + ".";
    beep(160, 0.3);
  } else beep(520, 0.16);
  if (firstVisit) {
    state.science += 6;
    note += " New system charted (+6 science).";
  }
  logEvent(note);
  checkContracts();
  checkEnd();
  renderAll();
}

function scanHere() {
  const system = state.systems[state.here];
  if (state.over || state.paused || system.scanned) return;
  system.scanned = true;
  advanceDays(1);
  const relicSignals = system.sites.filter((s) => s.relic && !s.looted).length;
  let note = "Scanned <b>" + system.name + "</b>: 4 sites, " + relicSignals +
    " relic signal" + (relicSignals === 1 ? "" : "s") + ", hazard " + system.hazard + "/3.";
  if (state.upgrades.scanner > 0) {
    const site = system.sites.find((s) => !s.charted);
    if (site) {
      site.charted = true;
      state.science += site.science;
      note += " Deep scanner charted the " + site.kind + " (+" + site.science + " science).";
    }
  }
  logEvent(note);
  beep(740, 0.18);
  renderAll();
}

/* ---------- Rover surface mode ---------- */
function buildRoverField(system) {
  const cols = 15, rows = 9, cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let kind = "plain";
      const roll = rng();
      if (roll < 0.10) kind = "fissure";
      else if (roll < 0.20) kind = "crystal";
      else if (roll < 0.27) kind = "sample";
      cells.push({ x, y, kind, taken: false });
    }
  }
  const relicSites = system.sites.filter((s) => s.relic && !s.looted);
  relicSites.forEach((site, i) => {
    const cell = cells[randInt(cols * 2, cells.length - 1)];
    cell.kind = "relic";
    cell.site = site;
    cell.taken = false;
  });
  system.sites.forEach((site) => {
    if (!site.charted) {
      const cell = cells[randInt(cols, cells.length - 1)];
      if (cell.kind === "plain") { cell.kind = "site"; cell.site = site; }
    }
  });
  return {
    system: system.id, cols, rows, cells,
    x: 0, y: rows - 1, battery: 34 + state.upgrades.battery * 14,
    collected: 0
  };
}
function landRover() {
  const system = state.systems[state.here];
  if (state.over || state.paused) return;
  if (!system.scanned) { logEvent("Scan <b>" + system.name + "</b> before landing — blind landings wreck rovers."); return; }
  state.rover = buildRoverField(system);
  state.view = "surface";
  if (state.upgrades.medbay > 0) {
    state.hull = Math.min(state.hullMax, state.hull + 6 * state.upgrades.medbay);
  }
  logEvent("Rover <b>Pencil</b> landed on <b>" + system.name + "</b>. Battery " + state.rover.battery +
    ". Drive with WASD, gather relics and samples, return to the lander (bottom-left).");
  beep(440, 0.2);
  renderAll();
}
function launchRover() {
  if (!state.rover) return;
  const system = state.systems[state.rover.system];
  logEvent("Rover recovered from <b>" + system.name + "</b> with " + state.rover.collected + " finds aboard.");
  state.rover = null;
  state.view = "chart";
  advanceDays(1);
  checkContracts();
  renderAll();
}
function moveRover(dx, dy) {
  const r = state.rover;
  if (!r || state.over || state.paused) return;
  const nx = clamp(r.x + dx, 0, r.cols - 1);
  const ny = clamp(r.y + dy, 0, r.rows - 1);
  if (nx === r.x && ny === r.y) return;
  r.x = nx; r.y = ny;
  r.battery -= 1;
  const cell = r.cells[ny * r.cols + nx];
  if (!cell.taken) {
    if (cell.kind === "fissure") {
      cell.taken = true;
      r.battery -= 4;
      state.hull = Math.max(0, state.hull - 3);
      logEvent("Rover cracked a fissure: battery -4, hull -3 from the rescue winch.");
      beep(180, 0.25);
    } else if (cell.kind === "crystal") {
      cell.taken = true; r.collected++;
      state.credits += 12;
      logEvent("Mined a crystal cluster (+12 credits).");
      beep(980, 0.12);
    } else if (cell.kind === "sample") {
      cell.taken = true; r.collected++;
      state.science += 5;
      logEvent("Collected a surface sample (+5 science).");
      beep(820, 0.12);
    } else if (cell.kind === "site" && cell.site && !cell.site.charted) {
      cell.taken = true; r.collected++;
      cell.site.charted = true;
      state.science += cell.site.science;
      logEvent("Charted the <b>" + cell.site.kind + "</b> (+" + cell.site.science + " science).");
      beep(700, 0.16);
    } else if (cell.kind === "relic" && cell.site && !cell.site.looted) {
      cell.taken = true; r.collected++;
      cell.site.looted = true;
      cell.site.charted = true;
      state.relics += 1;
      state.science += cell.site.science;
      logEvent("Recovered a <b>" + cell.site.relic + "</b> from the " + cell.site.kind +
        " — relic " + state.relics + "/" + state.relicGoal + ".");
      beep(1180, 0.24);
    }
  }
  if (r.battery <= 0) {
    logEvent("Rover battery spent — emergency recall to the lander.");
    launchRover();
    return;
  }
  checkContracts();
  checkEnd();
  renderAll();
}

function buyUpgrade(id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up || state.over) return;
  const owned = state.upgrades[id];
  const cost = up.cost + owned * 40;
  if (owned >= up.max || state.credits < cost) return;
  state.credits -= cost;
  state.upgrades[id] += 1;
  if (id === "tank") { state.fuelMax += 40; state.fuel = state.fuelMax; }
  if (id === "plating") { state.hullMax += 30; state.hull = state.hullMax; }
  logEvent("Refit installed: <b>" + up.name + "</b> (level " + state.upgrades[id] + ", -" + cost + " credits).");
  beep(660, 0.2);
  renderAll();
}
function refuelAndRepair() {
  const fuelNeed = state.fuelMax - state.fuel;
  const hullNeed = state.hullMax - state.hull;
  const cost = Math.ceil(fuelNeed / 4) + Math.ceil(hullNeed / 3);
  if (cost <= 0 || state.credits < cost) return;
  state.credits -= cost;
  state.fuel = state.fuelMax;
  state.hull = state.hullMax;
  advanceDays(1);
  logEvent("Docked for fuel and repairs (-" + cost + " credits, 1 day). Tanks and hull full.");
  renderAll();
}

/* ---------- Rendering ---------- */
const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
const starfield = [];
for (let i = 0; i < 340; i++) {
  starfield.push({ x: rng() * W, y: rng() * H, r: rng() * 1.6 + 0.3, a: 0.25 + rng() * 0.75 });
}
function drawBackdrop() {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#081226");
  grad.addColorStop(0.55, "#050914");
  grad.addColorStop(1, "#120a26");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  for (const st of starfield) {
    ctx.globalAlpha = st.a;
    ctx.fillStyle = "#cfe0ff";
    ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawNebula(region) {
  const g = ctx.createRadialGradient(region.cx, region.cy, 8, region.cx, region.cy, 190);
  g.addColorStop(0, region.color + "33");
  g.addColorStop(1, region.color + "00");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(region.cx, region.cy, 190, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = region.color;
  ctx.font = "700 13px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.globalAlpha = 0.85;
  ctx.fillText(region.name.toUpperCase(), region.cx, region.cy - 108);
  ctx.globalAlpha = 1;
}
function drawStorms() {
  for (const st of state.storms) {
    const g = ctx.createRadialGradient(st.x, st.y, 4, st.x, st.y, st.r);
    g.addColorStop(0, "rgba(255,122,122,0.34)");
    g.addColorStop(1, "rgba(255,122,122,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,122,122,0.55)";
    ctx.setLineDash([5, 6]);
    ctx.beginPath(); ctx.arc(st.x, st.y, st.r * 0.72, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ffb3b3";
    ctx.font = "11px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ " + st.name, st.x, st.y + st.r * 0.72 + 14);
  }
}
function drawRoutes() {
  const here = state.systems[state.here];
  for (const s of state.systems) {
    if (!reachable(s)) continue;
    ctx.strokeStyle = s.id === state.selected ? "rgba(242,193,78,0.95)" : "rgba(87,215,232,0.28)";
    ctx.lineWidth = s.id === state.selected ? 2.4 : 1.1;
    ctx.beginPath();
    ctx.moveTo(here.x, here.y);
    const mx = (here.x + s.x) / 2, my = (here.y + s.y) / 2 - 26;
    ctx.quadraticCurveTo(mx, my, s.x, s.y);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}
function drawSystemNode(s) {
  const region = REGIONS[s.region];
  const isHere = s.id === state.here;
  const isSel = s.id === state.selected;
  const canGo = reachable(s);
  if (s.giant) {
    ctx.strokeStyle = "rgba(242,193,78,0.7)";
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 17, 6, -0.4, 0, Math.PI * 2); ctx.stroke();
  }
  const r = isHere ? 11 : 8;
  const g = ctx.createRadialGradient(s.x - 3, s.y - 3, 1, s.x, s.y, r + 4);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.45, region.color);
  g.addColorStop(1, region.color + "22");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
  if (isHere) {
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.x, s.y, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
    drawShip(s.x + 20, s.y - 18);
  }
  if (isSel && !isHere) {
    ctx.strokeStyle = "#f2c14e"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.x, s.y, 15, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
  }
  const relicsLeft = s.scanned ? s.sites.filter((x) => x.relic && !x.looted).length : 0;
  if (relicsLeft > 0) {
    ctx.fillStyle = "#b78cff";
    ctx.save();
    ctx.translate(s.x + 13, s.y + 11);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
    ctx.fillStyle = "#e6dcff";
    ctx.font = "700 10px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(String(relicsLeft), s.x + 20, s.y + 15);
  }
  ctx.fillStyle = s.visited ? "#e8eefc" : (canGo ? "#bcd2f5" : "#7186ad");
  ctx.font = (isHere || isSel ? "700 " : "") + "11.5px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(s.name, s.x, s.y + 27);
  if (s.visited) {
    ctx.fillStyle = "#6fe3a5";
    ctx.font = "10px 'Segoe UI', sans-serif";
    ctx.fillText("✓ charted", s.x, s.y + 39);
  }
}
function drawShip(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.moveTo(12, 0); ctx.lineTo(-8, -6); ctx.lineTo(-4, 0); ctx.lineTo(-8, 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#57d7e8";
  ctx.beginPath(); ctx.arc(2, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawChart() {
  drawBackdrop();
  REGIONS.forEach(drawNebula);
  drawStorms();
  drawRoutes();
  state.systems.forEach(drawSystemNode);
  ctx.fillStyle = "rgba(7,11,24,0.72)";
  ctx.fillRect(14, H - 44, 560, 32);
  ctx.strokeStyle = "#24406e";
  ctx.strokeRect(14, H - 44, 560, 32);
  ctx.fillStyle = "#d7e2f8";
  ctx.font = "12.5px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Cyan lanes = reachable · gold lane = plotted course · ◆ = relic signals · ringed star = gas giant (slingshot refund)", 24, H - 24);
}
function drawSurface() {
  drawBackdrop();
  const system = state.systems[state.here];
  const region = REGIONS[system.region];
  ctx.fillStyle = region.color;
  ctx.font = "700 20px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Surface of " + system.name + " — " + system.star, 28, 40);
  ctx.fillStyle = "#9db2d8";
  ctx.font = "13px 'Segoe UI', sans-serif";
  const battery = state.rover ? state.rover.battery : 0;
  ctx.fillText(state.rover
    ? "Rover Pencil · battery " + battery + " · finds aboard " + state.rover.collected + " · WASD / arrows to drive · L to launch"
    : "No rover deployed. Scan the system, then press Land rover (L).", 28, 62);
  const cols = 15, rows = 9, cw = 56, ch = 48, ox = 40, oy = 84;
  const r = state.rover;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = ox + x * cw, py = oy + y * ch;
      const cell = r ? r.cells[y * cols + x] : null;
      const shade = 18 + ((x * 7 + y * 13) % 22);
      ctx.fillStyle = "rgb(" + (shade + 14) + "," + (shade + 22) + "," + (shade + 44) + ")";
      ctx.fillRect(px + 1, py + 1, cw - 2, ch - 2);
      ctx.strokeStyle = "rgba(87,215,232,0.16)";
      ctx.strokeRect(px + 1, py + 1, cw - 2, ch - 2);
      if (!cell || cell.taken) continue;
      ctx.textAlign = "center";
      if (cell.kind === "fissure") {
        ctx.strokeStyle = "#ff7a7a"; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px + 10, py + ch - 10); ctx.lineTo(px + cw / 2, py + 12); ctx.lineTo(px + cw - 12, py + ch - 14);
        ctx.stroke(); ctx.lineWidth = 1;
      } else if (cell.kind === "crystal") {
        ctx.fillStyle = "#57d7e8";
        ctx.beginPath();
        ctx.moveTo(px + cw / 2, py + 14); ctx.lineTo(px + cw - 18, py + ch - 12); ctx.lineTo(px + 18, py + ch - 12);
        ctx.closePath(); ctx.fill();
      } else if (cell.kind === "sample") {
        ctx.fillStyle = "#6fe3a5";
        ctx.beginPath(); ctx.arc(px + cw / 2, py + ch / 2, 8, 0, Math.PI * 2); ctx.fill();
      } else if (cell.kind === "site") {
        ctx.fillStyle = "#f2c14e";
        ctx.font = "700 17px 'Segoe UI', sans-serif";
        ctx.fillText("⌂", px + cw / 2, py + ch / 2 + 6);
      } else if (cell.kind === "relic") {
        ctx.fillStyle = "#b78cff";
        ctx.save();
        ctx.translate(px + cw / 2, py + ch / 2);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-9, -9, 18, 18);
        ctx.restore();
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 12px 'Segoe UI', sans-serif";
        ctx.fillText("R", px + cw / 2, py + ch / 2 + 4);
      }
    }
  }
  ctx.fillStyle = "#f2c14e";
  ctx.font = "700 12px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("LANDER", ox + cw / 2, oy + (rows - 1) * ch + 16);
  if (r) {
    const px = ox + r.x * cw + cw / 2, py = oy + r.y * ch + ch / 2;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(px - 15, py - 9, 30, 16);
    ctx.fillStyle = "#f2c14e";
    ctx.fillRect(px - 15, py - 15, 18, 8);
    ctx.fillStyle = "#10182e";
    [-10, 0, 10].forEach((o) => { ctx.beginPath(); ctx.arc(px + o, py + 10, 5, 0, Math.PI * 2); ctx.fill(); });
    ctx.strokeStyle = "#57d7e8";
    ctx.beginPath(); ctx.moveTo(px + 8, py - 15); ctx.lineTo(px + 16, py - 28); ctx.stroke();
    ctx.fillStyle = "#57d7e8";
    ctx.beginPath(); ctx.arc(px + 16, py - 29, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "rgba(7,11,24,0.72)";
  ctx.fillRect(28, H - 40, 760, 28);
  ctx.fillStyle = "#d7e2f8";
  ctx.font = "12.5px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("◆ relic   ⌂ site to chart   ● sample (+5 science)   ▲ crystal (+12 credits)   ╱ fissure (battery −4, hull −3)", 40, H - 21);
}

function drawCodex() {
  drawBackdrop();
  ctx.fillStyle = "#f2c14e";
  ctx.font = "700 20px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Atlas & codex — " + chartedSystems() + "/36 systems · " + chartedSites() + "/144 sites · " + state.relics + "/60 relics", 28, 40);
  REGIONS.forEach((region, ri) => {
    const x = 28 + (ri % 3) * 300;
    const y = 66 + Math.floor(ri / 3) * 238;
    ctx.fillStyle = "rgba(14,22,40,0.88)";
    ctx.fillRect(x, y, 282, 224);
    ctx.strokeStyle = region.color;
    ctx.strokeRect(x, y, 282, 224);
    ctx.fillStyle = region.color;
    ctx.font = "700 14px 'Segoe UI', sans-serif";
    ctx.fillText(region.name.toUpperCase() + "  " + regionCharted(ri) + "/6", x + 14, y + 24);
    state.systems.filter((s) => s.region === ri).forEach((s, i) => {
      const ly = y + 52 + i * 28;
      const sites = s.sites.filter((z) => z.charted).length;
      const relics = s.sites.filter((z) => z.looted).length;
      ctx.fillStyle = s.visited ? "#e8eefc" : "#7186ad";
      ctx.font = "13px 'Segoe UI', sans-serif";
      ctx.fillText((s.visited ? "✓ " : "· ") + s.name, x + 14, ly);
      ctx.fillStyle = "#9db2d8";
      ctx.textAlign = "right";
      ctx.fillText(s.scanned ? sites + "/4 sites · " + relics + " relics" : "unscanned", x + 268, ly);
      ctx.textAlign = "left";
    });
  });
}
function drawYard() {
  drawBackdrop();
  ctx.fillStyle = "#f2c14e";
  ctx.font = "700 20px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Refit yard — " + state.credits + " credits · fuel " + state.fuel + "/" + state.fuelMax + " · hull " + state.hull + "/" + state.hullMax, 28, 40);
  ctx.fillStyle = "#9db2d8";
  ctx.font = "13px 'Segoe UI', sans-serif";
  ctx.fillText("Click a card to install. Docking for fuel and repairs costs credits and 1 day.", 28, 62);
  UPGRADES.forEach((up, i) => {
    const x = 28 + (i % 3) * 300;
    const y = 84 + Math.floor(i / 3) * 176;
    const owned = state.upgrades[up.id];
    const cost = up.cost + owned * 40;
    const maxed = owned >= up.max;
    const afford = state.credits >= cost;
    ctx.fillStyle = "rgba(14,22,40,0.92)";
    ctx.fillRect(x, y, 282, 158);
    ctx.strokeStyle = maxed ? "#6fe3a5" : (afford ? "#f2c14e" : "#3a4f78");
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, 282, 158);
    ctx.lineWidth = 1;
    ctx.fillStyle = "#e8eefc";
    ctx.font = "700 15.5px 'Segoe UI', sans-serif";
    ctx.fillText(up.name, x + 16, y + 32);
    ctx.fillStyle = "#9db2d8";
    ctx.font = "13px 'Segoe UI', sans-serif";
    ctx.fillText(up.desc, x + 16, y + 58);
    for (let p = 0; p < up.max; p++) {
      ctx.fillStyle = p < owned ? "#6fe3a5" : "#24365a";
      ctx.fillRect(x + 16 + p * 34, y + 78, 26, 10);
    }
    ctx.fillStyle = maxed ? "#6fe3a5" : (afford ? "#f2c14e" : "#ff7a7a");
    ctx.font = "700 15px 'Segoe UI', sans-serif";
    ctx.fillText(maxed ? "FULLY INSTALLED" : "Install — " + cost + " credits", x + 16, y + 126);
  });
  ctx.fillStyle = "rgba(14,22,40,0.92)";
  ctx.fillRect(28, 452, 864, 84);
  ctx.strokeStyle = "#57d7e8";
  ctx.strokeRect(28, 452, 864, 84);
  ctx.fillStyle = "#e8eefc";
  ctx.font = "700 16px 'Segoe UI', sans-serif";
  ctx.fillText("Dock: refuel + repair to full", 48, 486);
  ctx.fillStyle = "#9db2d8";
  ctx.font = "13px 'Segoe UI', sans-serif";
  const dockCost = Math.ceil((state.fuelMax - state.fuel) / 4) + Math.ceil((state.hullMax - state.hull) / 3);
  ctx.fillText(dockCost > 0 ? "Cost " + dockCost + " credits and 1 day. Click this panel to dock." : "Tanks and hull already full.", 48, 512);
}
function drawStage() {
  if (state.view === "chart") drawChart();
  else if (state.view === "surface") drawSurface();
  else if (state.view === "codex") drawCodex();
  else drawYard();
  if (state.paused && !state.over) {
    ctx.fillStyle = "rgba(3,6,14,0.55)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 34px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", W / 2, H / 2);
  }
}

function resourceCard(label, value, cls) {
  return "<div class='res " + (cls || "") + "'><b>" + value + "</b><span>" + label + "</span></div>";
}
function renderResources() {
  document.getElementById("resources").innerHTML =
    resourceCard("Day", state.day + " / " + state.dayLimit, state.day > 78 ? "warn" : "") +
    resourceCard("Fuel", state.fuel + " / " + state.fuelMax, state.fuel < 24 ? "warn" : "") +
    resourceCard("Hull", state.hull + " / " + state.hullMax, state.hull < 30 ? "warn" : "") +
    resourceCard("Credits", state.credits) +
    resourceCard("Science", state.science) +
    resourceCard("Relics", state.relics + " / " + state.relicGoal, state.relics >= 40 ? "good" : "") +
    resourceCard("Charted", chartedSystems() + "/36 · " + chartedSites() + "/144");
  document.getElementById("objective").innerHTML =
    "Objective: <b>" + state.relics + "/60 relics</b> or chart 36/36 systems<br>" +
    (state.dayLimit - state.day) + " days of Reach left · " + REGIONS[state.systems[state.here].region].name;
}
function renderSystemPanel() {
  const s = state.systems[state.selected];
  const here = state.systems[state.here];
  const leg = legCost(here, s);
  const relicSignals = s.scanned ? s.sites.filter((x) => x.relic && !x.looted).length : null;
  const sitesCharted = s.sites.filter((x) => x.charted).length;
  let html = "<h3>" + (s.id === state.here ? "You are here — " : "Plotted — ") + s.name + "</h3>";
  html += "<span class='pill gold'>" + REGIONS[s.region].name + "</span>";
  html += "<span class='pill'>" + s.star + "</span>";
  if (s.giant) html += "<span class='pill green'>gas giant · slingshot refund</span>";
  if (s.visited) html += "<span class='pill green'>charted</span>";
  if (relicSignals) html += "<span class='pill violet'>◆ " + relicSignals + " relic signals</span>";
  if (s.hazard >= 2) html += "<span class='pill red'>hazard " + s.hazard + "/3</span>";
  html += "<dl class='kv'>" +
    "<dt>Sites charted</dt><dd>" + sitesCharted + " / 4</dd>" +
    "<dt>Relics recovered</dt><dd>" + s.sites.filter((x) => x.looted).length + "</dd>" +
    "<dt>Scanned</dt><dd>" + (s.scanned ? "yes" : "no") + "</dd>";
  if (s.id !== state.here) {
    html += "<dt>Leg from " + here.name + "</dt><dd>" + leg.distance + " ly · " + leg.days + "d</dd>" +
      "<dt>Fuel cost</dt><dd>" + leg.fuel + (leg.assist ? " (assist −" + leg.assist + ")" : "") + "</dd>" +
      "<dt>Storm lane</dt><dd>" + (leg.stormHit ? "⚠ crosses a storm" : "clear") + "</dd>";
  }
  html += "</dl>";
  html += "<div class='meter'><i style='width:" + Math.round(100 * state.fuel / state.fuelMax) + "%'></i></div>";
  html += "<div class='meter hull'><i style='width:" + Math.round(100 * state.hull / state.hullMax) + "%'></i></div>";
  if (s.scanned) {
    html += "<p style='margin:6px 0 0;font-size:12.5px;color:#9db2d8'>" +
      s.sites.map((x) => (x.charted ? "✓ " : "· ") + x.kind + (x.relic && !x.looted ? " ◆" : "")).join("<br>") + "</p>";
  }
  document.getElementById("system-panel").innerHTML = html;
}
function renderContracts() {
  checkContractsSilent();
  let html = "<h3>Contracts</h3>";
  for (const c of state.contracts) {
    html += "<div class='contract'>" + (c.done ? "<span class='done'>✓ PAID</span> " : "") +
      c.text + "<br><b>" + c.pay + " credits</b> · progress " +
      Math.min(c.progress || 0, c.need) + "/" + c.need + "</div>";
  }
  document.getElementById("contracts-panel").innerHTML = html;
}
function checkContractsSilent() {
  for (const c of state.contracts) {
    if (c.region >= 0) c.progress = regionCharted(c.region);
    else c.progress = state.relics;
  }
}
function renderLog() {
  document.getElementById("log").innerHTML = state.log.map((x) => "<li>" + x + "</li>").join("");
}
function renderRouteBar() {
  const bar = document.getElementById("route-bar");
  const here = state.systems[state.here];
  const sel = state.systems[state.selected];
  let html = "";
  if (state.view === "surface") {
    html = "<span class='grow'>" + (state.rover
      ? "Rover on " + here.name + " — battery " + state.rover.battery + ". Gather ◆ relics, then launch."
      : "No rover deployed at " + here.name + ".") + "</span>" +
      (state.rover
        ? "<button id='rb-launch' class='primary' type='button'>Launch rover (L)</button>"
        : "<button id='rb-land' class='primary' type='button'>Land rover (L)</button>");
  } else if (sel.id !== state.here) {
    const leg = legCost(here, sel);
    const can = reachable(sel);
    html = "<span class='grow'>Course " + here.name + " → <b>" + sel.name + "</b>: " + leg.distance +
      " ly, " + leg.days + " days, " + leg.fuel + " fuel" +
      (leg.stormHit ? ", ⚠ storm lane" : "") + (can ? "" : " — out of range or fuel") + "</span>" +
      "<button id='rb-travel' class='primary' type='button' " + (can ? "" : "disabled") + ">Slingshot there</button>";
  } else {
    html = "<span class='grow'>Orbiting <b>" + here.name + "</b>. " +
      (here.scanned ? "Scanned — land the rover or plot the next leg." : "Unscanned — scan before landing.") + "</span>" +
      "<button id='rb-scan' type='button' " + (here.scanned ? "disabled" : "") + ">Scan system (S)</button>" +
      "<button id='rb-land' class='primary' type='button'>Land rover (L)</button>";
  }
  bar.innerHTML = html;
  const travel = document.getElementById("rb-travel");
  if (travel) travel.addEventListener("click", () => travelTo(sel));
  const scan = document.getElementById("rb-scan");
  if (scan) scan.addEventListener("click", scanHere);
  const land = document.getElementById("rb-land");
  if (land) land.addEventListener("click", landRover);
  const launch = document.getElementById("rb-launch");
  if (launch) launch.addEventListener("click", launchRover);
}
const VIEW_TITLES = {
  chart: ["Star chart — the Perihelion Reach", "Click a lit system to plot a slingshot. Gold lane is your course, violet diamonds are relic signals."],
  surface: ["Rover surface — drive, gather, return", "WASD or arrow keys drive the rover. Relics, sites, samples and crystals are marked; fissures bite."],
  codex: ["Atlas & codex — everything charted so far", "Six regions, 36 systems, 144 sites. Green ticks are charted; relic counts are recovered."],
  yard: ["Refit yard — spend contract credits", "Tanks, plating, scanners, batteries, sails and medbay. Docking refuels and repairs for credits and a day."]
};
function renderAll() {
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.view === state.view));
  document.getElementById("stage-title").textContent = VIEW_TITLES[state.view][0];
  document.getElementById("stage-sub").textContent = VIEW_TITLES[state.view][1];
  renderResources();
  renderSystemPanel();
  renderContracts();
  renderLog();
  renderRouteBar();
  drawStage();
}

/* ---------- Input ---------- */
function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * W / rect.width,
    y: (evt.clientY - rect.top) * H / rect.height
  };
}
canvas.addEventListener("click", (evt) => {
  const p = canvasPos(evt);
  if (state.view === "chart") {
    let best = null, bestD = 30;
    for (const s of state.systems) {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (best) {
      if (best.id === state.selected && best.id !== state.here && reachable(best)) travelTo(best);
      else { state.selected = best.id; beep(600, 0.08); renderAll(); }
    }
  } else if (state.view === "yard") {
    UPGRADES.forEach((up, i) => {
      const x = 28 + (i % 3) * 300;
      const y = 84 + Math.floor(i / 3) * 176;
      if (p.x >= x && p.x <= x + 282 && p.y >= y && p.y <= y + 158) buyUpgrade(up.id);
    });
    if (p.x >= 28 && p.x <= 892 && p.y >= 452 && p.y <= 536) refuelAndRepair();
  }
});
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => { state.view = tab.dataset.view; renderAll(); });
});
document.getElementById("btn-help").addEventListener("click", () => {
  document.getElementById("modal").hidden = false;
});
document.getElementById("btn-close-modal").addEventListener("click", () => {
  document.getElementById("modal").hidden = true;
});
document.getElementById("btn-pause").addEventListener("click", (evt) => {
  state.paused = !state.paused;
  evt.target.textContent = state.paused ? "Resume" : "Pause";
  renderAll();
});
document.getElementById("btn-sound").addEventListener("click", (evt) => {
  state.sound = !state.sound;
  evt.target.textContent = state.sound ? "Sound on" : "Sound off";
});
document.getElementById("btn-restart").addEventListener("click", () => { window.location.hash = ""; window.location.reload(); });
window.addEventListener("keydown", (evt) => {
  const key = evt.key.toLowerCase();
  if (key === "1") state.view = "chart";
  else if (key === "2") state.view = "surface";
  else if (key === "3") state.view = "codex";
  else if (key === "4") state.view = "yard";
  else if (key === " ") { state.paused = !state.paused; evt.preventDefault(); }
  else if (key === "m") state.sound = !state.sound;
  else if (key === "s" && state.view !== "surface") scanHere();
  else if (key === "l") { if (state.rover) launchRover(); else landRover(); }
  else if (state.view === "surface") {
    if (key === "w" || key === "arrowup") moveRover(0, -1);
    else if (key === "s" || key === "arrowdown") moveRover(0, 1);
    else if (key === "a" || key === "arrowleft") moveRover(-1, 0);
    else if (key === "d" || key === "arrowright") moveRover(1, 0);
    else return;
    evt.preventDefault();
    return;
  } else return;
  renderAll();
});

/* ---------- Seeded mid-voyage states for screenshots / demo hashes ---------- */
function seedDemo(view) {
  state.day = 34;
  state.fuel = 86; state.fuelMax = 160;
  state.hull = 74; state.hullMax = 130;
  state.credits = 265; state.science = 214; state.relics = 17;
  state.upgrades = { tank: 1, plating: 1, scanner: 1, battery: 1, sails: 1, medbay: 0 };
  const visitedIds = [0, 1, 2, 3, 4, 6, 7, 8, 9, 12, 13, 18, 19, 24, 25];
  for (const id of visitedIds) {
    const s = state.systems[id];
    s.visited = true; s.scanned = true;
    s.sites.forEach((site, i) => {
      if (i < 3) site.charted = true;
      if (site.relic && i < 2) site.looted = true;
    });
  }
  state.here = 8;
  state.selected = 14;
  state.contracts[0].done = true;
  state.contracts[1].done = true;
  state.contracts[2].done = true;
  state.log = [
    "<b>Day 34</b> — Recovered a <b>singing shard</b> from the signal spire — relic 17/60.",
    "<b>Day 33</b> — Contract fulfilled: <b>Chart 4 systems in the Glass Meridian</b> (+110 credits).",
    "<b>Day 32</b> — Slingshot from <b>Prism Ford</b> to <b>Clearwater</b> (212 ly, 2d, 18 fuel, gravity assist refunded 16).",
    "<b>Day 31</b> — Scanned <b>Clearwater</b>: 4 sites, 2 relic signals, hazard 1/3.",
    "<b>Day 29</b> — Rover <b>Pencil</b> mined a crystal cluster (+12 credits) and charted the geode cavern.",
    "<b>Day 27</b> — Crossed a glass hail lane: hull -9. The Ledger held."
  ];
  if (view === "surface") {
    state.view = "surface";
    state.selected = state.here;
    const hereSystem = state.systems[state.here];
    hereSystem.sites.forEach((site) => { if (site.relic) { site.looted = false; site.charted = false; } });
    if (!hereSystem.sites.some((site) => site.relic)) hereSystem.sites[0].relic = "tide compass";
    state.rover = buildRoverField(hereSystem);
    state.rover.x = 6; state.rover.y = 5; state.rover.battery = 31; state.rover.collected = 4;
  } else {
    state.view = view;
  }
}
const hashView = (window.location.hash || "").replace("#", "");
if (["chart", "surface", "codex", "yard"].includes(hashView)) {
  seedDemo(hashView);
} else {
  logEvent("The brig <b>Ledger</b> leaves <b>Sparrow's Rest</b>. Chart 36 systems, recover 60 relics, beat day 90.");
  logEvent("Contracts posted by the Ledger Archive — first payouts in the Ember Shoals and Glass Meridian.");
}
renderAll();
