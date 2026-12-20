<script setup lang="ts">
// Pista del Hipódromo Rapidash en canvas. Sin repetición: los 8 en sus cajones (Idle).
// Con repetición: la carrera que calculó el servidor, sincronizada con `t0` (hora local de la
// largada): todos la ven igual y al mismo tiempo. Sprites: PMD SpriteCollab (Rapidash 0078).
import type { EstRace, EstReplay } from "~/composables/useEstadio";

const props = defineProps<{ race: EstRace; replay: EstReplay | null; t0: number | null }>();
const emit = defineEmits<{ (e: "finished"): void }>();

const wrap = ref<HTMLDivElement | null>(null);
const cv = ref<HTMLCanvasElement | null>(null);
const lines = ref<{ id: number; text: string; hot: boolean }[]>([]);
const order = ref<string[]>([]);
const clock = ref<number | null>(null);   // segundos de carrera (null = antes de largar)
const toStart = ref(0);

const byId = computed(() => Object.fromEntries(props.race.field.map((h, i) => [h.id, { ...h, i }])));
const meters = computed(() => props.replay?.distance ?? props.race.meters);

// ── Sprites ──────────────────────────────────────────────────
type Anim = { w: number; h: number; d: number[]; rows: number };
const ANIMS: Record<string, Anim> = {
  Walk: { w: 40, h: 56, d: [8, 10, 8, 10], rows: 8 },
  Idle: { w: 40, h: 56, d: [60, 10, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 10], rows: 8 },
  Hurt: { w: 56, h: 64, d: [2, 8], rows: 8 },
  RearUp: { w: 40, h: 72, d: [4, 4, 3, 3, 3, 3, 3, 3, 3, 3, 4], rows: 8 },
  Sleep: { w: 32, h: 40, d: [30, 35], rows: 1 },
  Charge: { w: 40, h: 56, d: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2], rows: 8 },
};
const imgs: Record<string, HTMLImageElement> = {};
function loadSprites() {
  for (const kind of ["normal", "shiny"]) for (const a of Object.keys(ANIMS)) {
    const im = new Image();
    im.src = `/estadio/${kind}/${a}-Anim.png`;
    imgs[`${kind}/${a}`] = im;
  }
}
function frameOf(a: Anim, ticks: number, once = false) {
  const tot = a.d.reduce((x, y) => x + y, 0);
  let t = once ? Math.min(ticks, tot - 1) : ((ticks % tot) + tot) % tot;
  for (let i = 0; i < a.d.length; i++) { if (t < a.d[i]) return i; t -= a.d[i]; }
  return a.d.length - 1;
}

// ── Decorado ─────────────────────────────────────────────────
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const SURF: Record<string, { a: string; b: string; fleck: string }> = {
  pasto: { a: "#1F6B45", b: "#24784E", fleck: "rgba(255,255,255,0.05)" },
  arena: { a: "#B98A55", b: "#C49461", fleck: "rgba(90,55,25,0.25)" },
  ceniza: { a: "#3A3442", b: "#423B4B", fleck: "rgba(255,140,60,0.55)" },
  barro: { a: "#5B4030", b: "#654735", fleck: "rgba(160,190,230,0.25)" },
};
const surface = computed(() => SURF[props.race.rain ? "barro" : props.race.track] ?? SURF.pasto);

// ── Relator ──────────────────────────────────────────────────
const SAY: Record<string, string[]> = {
  false: ["¡{h} se quedó pegado en el cajón!", "¡Salida en falso de {h}!"],
  sleep: ["¿Y {h}? ¡Se quedó dormido en el cajón!", "¡Despierten a {h}!"],
  trip: ["¡{h} tropieza!", "¡Uy! {h} pierde el paso", "¡{h} trastabilla y se va atrás!"],
  flare: ["¡Llamarada de {h}!", "¡{h} enciende la crin y acelera!", "¡Fuego en las patas de {h}!"],
  tired: ["{h} se empieza a quedar sin aire", "A {h} le pesan los metros"],
  lead: ["¡{h} toma la punta!", "¡{h} pasa adelante!", "¡Ahora manda {h}!"],
};
let lineId = 0;
function say(text: string, hot = false) {
  lines.value = [...lines.value.slice(-2), { id: ++lineId, text, hot }];
}

// ── Estado de la animación ───────────────────────────────────
let raf = 0, last = 0, cam = 0, W = 0, H = 0, dpr = 1, visible = true, zoom = 1;
let evIdx = 0, said200 = false, saidStart = false, finishedSent = false, finishSeen = 0;
let parts: { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; r: number }[] = [];
const rain: { x: number; y: number; s: number }[] = [];

function reset() {
  evIdx = 0; said200 = false; saidStart = false; finishedSent = false; finishSeen = 0;
  lines.value = []; parts = [];
  zoom = 1;
  cam = -viewM() * 0.3;
}
watch(() => [props.t0, props.replay, props.race.id], reset);

const viewM = () => (W < 640 ? 42 : 66);
const name = (id: string) => byId.value[id]?.name ?? id;

/** Posición (m), estado y velocidad de cada Rapidash en el segundo t */
function sample(t: number) {
  const rp = props.replay!;
  const fr = rp.frames;
  const n = fr.pos.length;
  const f = Math.max(0, t / fr.dt);
  const i0 = Math.min(n - 1, Math.floor(f)), i1 = Math.min(n - 1, i0 + 1), a = Math.min(1, f - i0);
  return props.race.field.map((h, k) => {
    let p = (fr.pos[i0][k] + (fr.pos[i1][k] - fr.pos[i0][k]) * a) / 10;
    const v = i1 > i0 ? (fr.pos[i1][k] - fr.pos[i0][k]) / 10 / fr.dt : 6;
    if (f > n - 1) p += (f - (n - 1)) * fr.dt * 6;   // después del último cuadro: trotan
    return { id: h.id, p, v, st: fr.st[i0][k] };
  });
}

function emitFlame(x: number, y: number, s: number, shiny: boolean) {
  for (let i = 0; i < 2; i++) parts.push({
    x: x - 10 * s + Math.random() * 6, y: y - 12 * s + Math.random() * 10 * s,
    vx: -40 - Math.random() * 60, vy: -20 - Math.random() * 30, life: 0, max: 0.35 + Math.random() * 0.25,
    c: shiny ? "#9FD4FF" : Math.random() < 0.5 ? "#FFB13B" : "#FF5A36", r: (2 + Math.random() * 3) * s / 2,
  });
}
function emitDust(x: number, y: number, s: number, n = 1, c = "rgba(210,190,160,0.7)") {
  for (let i = 0; i < n; i++) parts.push({
    x: x - 8 * s, y: y + 12 * s, vx: -30 - Math.random() * 40, vy: -10 - Math.random() * 20,
    life: 0, max: 0.5 + Math.random() * 0.4, c, r: (1.5 + Math.random() * 2.5) * s / 2,
  });
}

function draw(now: number) {
  const c = cv.value; if (!c) return;
  const g = c.getContext("2d")!;
  const realDt = Math.min(2, (now - (last || now)) / 1000); last = now;
  const dt = Math.min(0.05, realDt);   // partículas: paso acotado · cámara y zoom: tiempo real
  const rp = props.replay;
  const tRace = rp && props.t0 != null ? (Date.now() - props.t0) / 1000 : null;
  const live = tRace != null && tRace >= 0;
  clock.value = live ? tRace : null;
  toStart.value = tRace != null && tRace < 0 ? Math.ceil(-tRace) : 0;
  const D = meters.value;

  // Posiciones
  const S = live ? sample(tRace!) : props.race.field.map((h) => ({ id: h.id, p: -1.2, v: 0, st: -1 }));
  let lead = S[0];
  for (const h of S) if (h.p > lead.p) lead = h;
  // Zoom: se abre si el grupo se estira (hasta 1,8×), para no dejar a casi nadie fuera de cuadro
  const ps = S.map((h) => h.p).sort((a, b) => b - a);
  const want = live && lead.p < D + 6 ? Math.min(1.8, Math.max(1, (ps[0] - ps[5] + 22) / viewM())) : 1;
  zoom += (want - zoom) * (1 - Math.exp(-realDt * 1.5));
  const V = viewM() * zoom, ppm = W / V;
  if (live) order.value = [...S].sort((a, b) => b.p - a.p).map((h) => h.id);
  else if (props.race.result?.order && !rp) order.value = props.race.result.order;
  else order.value = [];

  // Cámara: sigue al puntero; cuando cruza la meta, se queda mirando la llegada
  let target = -V * 0.3;
  if (live) target = lead.p > D + 6 ? D - V * 0.55 : Math.max(-V * 0.3, lead.p - V * 0.62);
  cam += (target - cam) * (1 - Math.exp(-realDt * 3.2));
  const X = (m: number, par = 1) => (m * par - cam * par) * ppm;

  g.clearRect(0, 0, W, H);
  // Cielo
  const skyH = H * 0.26;
  const sky = g.createLinearGradient(0, 0, 0, skyH);
  sky.addColorStop(0, "#0B0A22"); sky.addColorStop(0.7, "#24185C"); sky.addColorStop(1, "#4A2560");
  g.fillStyle = sky; g.fillRect(0, 0, W, skyH);
  for (let i = 0; i < 70; i++) {
    const sx = ((hash(i) * 3000 - cam * ppm * 0.05) % W + W) % W, sy = hash(i + 99) * skyH * 0.75;
    g.fillStyle = `rgba(255,255,255,${0.25 + 0.5 * hash(i + 7)})`;
    g.fillRect(sx, sy, hash(i + 3) > 0.85 ? 2 : 1, hash(i + 3) > 0.85 ? 2 : 1);
  }
  // Torres de focos (lejos)
  const towerEvery = 120;
  for (let k = Math.floor((cam * 0.35 - 40) / towerEvery); k <= Math.ceil((cam * 0.35 + V) / towerEvery) + 1; k++) {
    const x = X(k * towerEvery / 0.35, 0.35);
    if (x < -80 || x > W + 80) continue;
    g.fillStyle = "#1A1440"; g.fillRect(x - 2, skyH * 0.18, 4, skyH * 0.82);
    const glow = g.createRadialGradient(x, skyH * 0.16, 2, x, skyH * 0.16, 70);
    glow.addColorStop(0, "rgba(255,236,190,0.55)"); glow.addColorStop(1, "rgba(255,236,190,0)");
    g.fillStyle = glow; g.fillRect(x - 70, skyH * 0.16 - 70, 140, 140);
    g.fillStyle = "#FFF4D6"; g.fillRect(x - 10, skyH * 0.13, 20, 6);
  }
  // Tribuna con público
  const standTop = skyH * 0.5, standBot = H * 0.33;
  g.fillStyle = "#1B1446"; g.fillRect(0, standTop, W, standBot - standTop);
  g.fillStyle = "#2C2180"; g.fillRect(0, standTop - 6, W, 6);
  const cheer = live ? 1 : 0.3;
  const step = 7;
  for (let x = -((cam * ppm * 0.6) % step) - step; x < W + step; x += step) {
    const col = Math.round((x + cam * ppm * 0.6) / step);
    for (let r = 0; r < 4; r++) {
      const hy = standTop + 6 + r * ((standBot - standTop - 8) / 4);
      const hv = hash(col * 13 + r);
      if (hv < 0.12) continue;
      const bob = Math.sin(now / 140 + col * 0.7 + r) * cheer * (hv > 0.6 ? 1.5 : 0.6);
      g.fillStyle = ["#FF5A36", "#FFB13B", "#5FE3D2", "#7A68F2", "#EEEAE3", "#FF4F6D"][Math.floor(hv * 6)];
      g.globalAlpha = 0.5 + hv * 0.4;
      g.fillRect(x + hv * 2, hy + bob, 3, 3);
    }
  }
  g.globalAlpha = 1;
  // Carteles en la tribuna
  const signEvery = 260;
  g.font = `800 ${Math.round(H * 0.035)}px "Barlow Condensed", sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle";
  for (let k = Math.floor((cam * 0.6) / signEvery) - 1; k <= Math.ceil((cam * 0.6 + V) / signEvery) + 1; k++) {
    const x = X(k * signEvery / 0.6 + 30, 0.6);
    if (x < -120 || x > W + 120) continue;
    const txt = k % 2 ? "NEOTCG" : "HIPÓDROMO RAPIDASH";
    const tw = g.measureText(txt).width + 24;
    g.fillStyle = k % 2 ? "#FF5A36" : "#FFB13B";
    g.fillRect(x - tw / 2, standBot - H * 0.062, tw, H * 0.048);
    g.fillStyle = "#100D26";
    g.fillText(txt, x, standBot - H * 0.037);
  }

  // Seto entre la tribuna y la pista
  const trackTop = H * 0.36, trackBot = H * 0.965;
  g.fillStyle = "#123527"; g.fillRect(0, standBot, W, trackTop - standBot);
  for (let m = Math.floor(cam * 0.85 / 2) * 2; m < cam * 0.85 + V + 2; m += 2) {
    const x = X(m / 0.85, 0.85), hv = hash(m * 5);
    g.fillStyle = hv > 0.5 ? "#18432F" : "#0F2C20";
    g.beginPath(); g.arc(x, standBot + 3, 4 + hv * 5, 0, Math.PI * 2); g.fill();
  }
  // Pista
  const laneH = (trackBot - trackTop) / 8;
  const sf = surface.value;
  g.fillStyle = sf.a; g.fillRect(0, trackTop, W, trackBot - trackTop);
  // Franjas de corte (pasto) o vetas, ancladas al suelo
  const stripe = 10;
  for (let m = Math.floor(cam / stripe) * stripe; m < cam + V + stripe; m += stripe) {
    if ((m / stripe) % 2 === 0) { g.fillStyle = sf.b; g.fillRect(X(m), trackTop, stripe * ppm, trackBot - trackTop); }
  }
  for (let m = Math.floor(cam); m < cam + V + 1; m++) {
    for (let q = 0; q < 3; q++) {
      const hv = hash(m * 7 + q);
      if (hv > 0.55) continue;
      g.fillStyle = sf.fleck;
      const fx = X(m + hv * 2), fy = trackTop + hash(m * 3 + q) * (trackBot - trackTop);
      if (props.race.track === "ceniza" && !props.race.rain) g.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(now / 400 + m));
      g.fillRect(fx, fy, 2, 2);
      g.globalAlpha = 1;
    }
  }
  // Charcos con lluvia
  if (props.race.rain) for (let m = Math.floor(cam / 23) * 23; m < cam + V + 23; m += 23) {
    const hv = hash(m);
    g.fillStyle = "rgba(170,200,255,0.18)";
    g.beginPath(); g.ellipse(X(m + hv * 10), trackTop + (0.2 + hv * 0.7) * (trackBot - trackTop), 30 + hv * 30, 5, 0, 0, Math.PI * 2); g.fill();
  }
  // Líneas de carril
  g.strokeStyle = "rgba(255,255,255,0.07)"; g.lineWidth = 1;
  for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(0, trackTop + i * laneH); g.lineTo(W, trackTop + i * laneH); g.stroke(); }
  // Baranda lejana
  g.fillStyle = "#EDE7DA"; g.fillRect(0, trackTop - 4, W, 3);
  for (let m = Math.floor(cam / 4) * 4; m < cam + V + 4; m += 4) g.fillRect(X(m), trackTop - 10, 2, 8);
  // Marcas de distancia (lo que falta)
  g.font = `800 ${Math.round(H * 0.04)}px "Barlow Condensed", sans-serif`;
  for (let m = Math.ceil(cam / 100) * 100; m < cam + V + 100; m += 100) {
    if (m <= 0 || m >= D) continue;
    const x = X(m);
    g.fillStyle = "#EDE7DA"; g.fillRect(x - 1, trackTop - 28, 3, 26);
    g.fillStyle = "#FF5A36"; g.fillRect(x - 16, trackTop - 44, 32, 18);
    g.fillStyle = "#FFF"; g.fillText(String(D - m), x, trackTop - 35);
  }
  // Meta
  const fx = X(D);
  if (fx > -40 && fx < W + 40) {
    const sq = laneH / 3;
    for (let r = 0; r < 24; r++) for (let q = 0; q < 2; q++) {
      g.fillStyle = (r + q) % 2 ? "#111" : "#F5F5F5";
      g.fillRect(fx + q * sq * 0.6, trackTop + r * sq, sq * 0.6, sq);
    }
    g.fillStyle = "#EDE7DA"; g.fillRect(fx, trackTop - 70, 4, 70);
    g.fillStyle = "#FFB13B"; g.fillRect(fx - 30, trackTop - 86, 64, 22);
    g.fillStyle = "#100D26"; g.font = `900 ${Math.round(H * 0.045)}px "Barlow Condensed", sans-serif`;
    g.fillText("META", fx + 2, trackTop - 75);
  }
  // Partidores
  const gx = X(0);
  if (gx > -80 && gx < W + 80) {
    g.fillStyle = "rgba(220,220,235,0.9)";
    for (let i = 0; i <= 8; i++) g.fillRect(gx, trackTop + i * laneH - 2, 14, 3);
    g.fillRect(gx + 12, trackTop - 30, 4, trackBot - trackTop + 30);
    g.fillStyle = "#2C2180"; g.fillRect(gx - 4, trackTop - 34, 24, 8);
    if (!live) {
      g.font = `800 ${Math.round(laneH * 0.55)}px "Barlow Condensed", sans-serif`;
      for (let i = 0; i < 8; i++) {
        const h = props.race.field[i];
        g.fillStyle = h.color; g.fillRect(gx + 18, trackTop + i * laneH + laneH * 0.18, laneH * 0.62, laneH * 0.62);
        g.fillStyle = ["#F4F1EA", "#F5C518"].includes(h.color) ? "#100D26" : "#FFF";
        g.fillText(String(h.gate), gx + 18 + laneH * 0.31, trackTop + i * laneH + laneH * 0.5);
      }
    }
  }

  // Los Rapidash (de atrás hacia adelante)
  const finishT = (id: string) => props.race.result?.times?.[id] ?? Infinity;
  const winner = props.race.result?.order?.[0];
  const sc = (laneH * 1.7) / 44;   // el cuerpo ocupa ~1,7 carriles: se superponen un poco, como en perspectiva
  for (let i = 0; i < 8; i++) {
    const h = props.race.field[i];
    const s = S[i];
    const scale = sc * (0.92 + i * 0.025);
    const laneY = trackTop + (i + 1) * laneH - 17 * scale;   // centro del sprite: las patas tocan el fondo del carril
    const x = X(s.p) - 6 * scale;
    if (x < -60 || x > W + 60) continue;
    const kind = h.shiny ? "shiny" : "normal";
    let anim = "Idle", ticks = now / 16.7 + i * 37, once = false, row = 2;
    if (live) {
      if (s.st === 3) { anim = "Sleep"; ticks = now / 16.7; row = 0; }
      else if (s.st === 6) { anim = "Idle"; }
      else if (s.st === 1) { anim = "Hurt"; }
      else if (h.id === winner && tRace! > finishT(h.id) + 1.2) { anim = "RearUp"; ticks = (tRace! - finishT(h.id) - 1.2) * 60; once = true; }
      else { anim = "Walk"; ticks = (tRace! * 60) * Math.max(0.8, s.v / 7); }
    }
    const A = ANIMS[anim];
    const im = imgs[`${kind}/${anim}`];
    // Sombra
    g.fillStyle = "rgba(0,0,0,0.28)";
    g.beginPath(); g.ellipse(x, laneY + 15 * scale, 14 * scale, 3.5 * scale, 0, 0, Math.PI * 2); g.fill();
    if (im?.complete && im.naturalWidth) {
      const f = frameOf(A, ticks, once);
      const r = Math.min(row, A.rows - 1);
      if (live && s.st === 2) { g.save(); g.shadowColor = h.shiny ? "#9FD4FF" : "#FF7A2F"; g.shadowBlur = 18; }
      g.drawImage(im, f * A.w, r * A.h, A.w, A.h, Math.round(x - (A.w / 2) * scale), Math.round(laneY - (A.h / 2) * scale), A.w * scale, A.h * scale);
      if (live && s.st === 2) g.restore();
    }
    // Mantilla con el número
    if (anim === "Walk" || anim === "Idle") {
      const cw = 9 * scale, ch = 7 * scale;
      g.fillStyle = h.color; g.fillRect(x - cw / 2 - 1 * scale, laneY - 1 * scale, cw, ch);
      g.fillStyle = ["#F4F1EA", "#F5C518"].includes(h.color) ? "#100D26" : "#FFF";
      g.font = `900 ${Math.round(ch * 0.95)}px "Barlow Condensed", sans-serif`;
      g.fillText(String(h.gate), x - 1 * scale, laneY + ch / 2 - 0.5 * scale);
    }
    // Efectos
    if (live) {
      if (s.st === 2 && Math.random() < 0.9) emitFlame(x, laneY, scale, h.shiny);
      if (s.st === 1 && Math.random() < 0.5) emitDust(x, laneY, scale, 2);
      if (s.v > 10 && Math.random() < 0.25) emitDust(x, laneY, scale, 1, props.race.rain ? "rgba(120,90,60,0.6)" : "rgba(210,190,160,0.45)");
      if (s.st === 3 && Math.random() < 0.02) parts.push({ x: x + 6 * scale, y: laneY - 14 * scale, vx: 8, vy: -14, life: 0, max: 1.6, c: "Z", r: 10 * scale / 2 });
    }
    if (h.shiny && Math.random() < 0.08) parts.push({ x: x + (Math.random() - 0.5) * 30 * scale, y: laneY - Math.random() * 26 * scale, vx: 0, vy: -10, life: 0, max: 0.8, c: "*", r: 3 });
  }

  // Partículas
  parts = parts.filter((p) => (p.life += dt) < p.max);
  for (const p of parts) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    const k = 1 - p.life / p.max;
    if (p.c === "Z") { g.globalAlpha = k; g.fillStyle = "#EEEAE3"; g.font = `800 ${p.r * 2}px "Barlow Condensed"`; g.fillText("z", p.x, p.y); continue; }
    if (p.c === "*") { g.globalAlpha = k; g.fillStyle = "#FFF6C8"; g.fillRect(p.x - 1, p.y - 3, 2, 6); g.fillRect(p.x - 3, p.y - 1, 6, 2); continue; }
    g.globalAlpha = k * 0.9; g.fillStyle = p.c;
    g.beginPath(); g.arc(p.x, p.y, p.r * (0.6 + k * 0.6), 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // Baranda cercana (pasa más rápido: profundidad)
  g.fillStyle = "#EDE7DA"; g.fillRect(0, trackBot, W, 3);
  for (let m = Math.floor(cam * 1.15 / 3) * 3; m < cam * 1.15 + V * 1.2; m += 3) g.fillRect(X(m / 1.15, 1.15), trackBot - 8, 3, 18);
  g.fillStyle = "#151033"; g.fillRect(0, trackBot + 3, W, H - trackBot);
  // Lluvia
  if (props.race.rain) {
    if (!rain.length) for (let i = 0; i < 140; i++) rain.push({ x: Math.random() * W, y: Math.random() * H, s: 0.6 + Math.random() * 0.8 });
    g.strokeStyle = "rgba(190,210,255,0.35)"; g.lineWidth = 1;
    g.beginPath();
    for (const d of rain) {
      d.y += 620 * d.s * dt; d.x -= 140 * d.s * dt;
      if (d.y > H) { d.y = -10; d.x = Math.random() * W * 1.2; }
      g.moveTo(d.x, d.y); g.lineTo(d.x + 4 * d.s, d.y - 14 * d.s);
    }
    g.stroke();
  }

  // Relator
  if (live && rp) {
    if (!saidStart && tRace! >= 0) { saidStart = true; say("¡Y largaron!", true); }
    while (evIdx < rp.events.length && rp.events[evIdx].t <= tRace!) {
      const e = rp.events[evIdx++];
      if (e.k === "finish") {
        finishSeen++;
        if (finishSeen === 1) say(`¡${name(e.h)} gana la carrera!`, true);
        else if (finishSeen <= 3) say(`${finishSeen}º ${name(e.h)}`);
        continue;
      }
      const opts = SAY[e.k];
      if (opts) say(opts[Math.floor(hash(e.t * 10 + e.h.length) * opts.length)].replace("{h}", name(e.h)), e.k === "trip" || e.k === "flare");
    }
    if (!said200 && lead.p >= D - 200 && D > 300) { said200 = true; say(`¡Últimos 200 metros y adelante va ${name(lead.id)}!`, true); }
    if (!finishedSent && tRace! > rp.duration) { finishedSent = true; emit("finished"); }
  }
}

function loop(t: number) {
  if (visible && !document.hidden) draw(t);
  raf = requestAnimationFrame(loop);
}
function resize() {
  const el = wrap.value, c = cv.value; if (!el || !c) return;
  W = el.clientWidth;
  H = Math.round(Math.max(340, Math.min(560, W * 0.46)));
  dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = W * dpr; c.height = H * dpr;
  c.style.height = `${H}px`;
  const g = c.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.imageSmoothingEnabled = false;
  rain.length = 0;
}

let ro: ResizeObserver | null = null, io: IntersectionObserver | null = null;
onMounted(() => {
  loadSprites();
  resize();
  cam = -viewM() * 0.3;
  ro = new ResizeObserver(resize); ro.observe(wrap.value!);
  io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(wrap.value!);
  raf = requestAnimationFrame(loop);
});
onBeforeUnmount(() => { cancelAnimationFrame(raf); ro?.disconnect(); io?.disconnect(); });

const fmtClock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const progress = computed(() => order.value);
</script>

<template>
  <div ref="wrap" class="track">
    <canvas ref="cv" class="block w-full" role="img" :aria-label="`Pista del hipódromo: ${race.dist_name} de ${race.meters} metros`" />

    <!-- Orden en carrera -->
    <ol v-if="progress.length" class="order" aria-label="Orden de la carrera">
      <li v-for="(id, i) in progress" :key="id" class="order-row">
        <span class="order-pos">{{ i + 1 }}</span>
        <span class="cloth" :style="{ background: byId[id]?.color, color: ['#F4F1EA', '#F5C518'].includes(byId[id]?.color) ? '#100D26' : '#fff' }">{{ byId[id]?.gate }}</span>
        <span class="order-name">{{ byId[id]?.name }}</span>
      </li>
    </ol>

    <div v-if="clock != null" class="clock">{{ fmtClock(clock) }}</div>
    <div v-if="toStart > 0" class="gate-count" aria-live="polite">
      <span>Largada en</span>
      <strong>{{ toStart }}</strong>
    </div>

    <ul class="caller" aria-live="polite">
      <li v-for="l in lines" :key="l.id" :class="{ hot: l.hot }">{{ l.text }}</li>
    </ul>
  </div>
</template>

<style scoped>
.track { position: relative; overflow: hidden; border-radius: 22px; background: #151033; box-shadow: 0 30px 80px -30px rgba(255, 90, 54, 0.35); }
.order { position: absolute; top: 12px; right: 12px; display: grid; gap: 3px; padding: 8px 10px; border-radius: 12px; background: rgba(16, 13, 38, 0.72); backdrop-filter: blur(6px); font-size: 12.5px; }
.order-row { display: grid; grid-template-columns: 14px 20px auto; align-items: center; gap: 6px; }
.order-pos { color: rgba(255, 255, 255, 0.55); font-variant-numeric: tabular-nums; text-align: right; }
.order-name { max-width: 150px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cloth { display: inline-grid; place-items: center; width: 20px; height: 16px; border-radius: 3px; font: 800 12px/1 "Barlow Condensed", sans-serif; }
.clock { position: absolute; top: 12px; left: 14px; font: 800 26px/1 "Barlow Condensed", sans-serif; color: #FFB13B; font-variant-numeric: tabular-nums; text-shadow: 0 0 12px rgba(255, 177, 59, 0.6); }
.gate-count { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; pointer-events: none; background: radial-gradient(circle, rgba(16, 13, 38, 0.55), transparent 60%); }
.gate-count span { font: 700 18px/1 "Barlow Condensed", sans-serif; letter-spacing: 0.04em; color: rgba(255, 255, 255, 0.8); }
.gate-count strong { font: 900 italic 96px/0.9 "Barlow Condensed", sans-serif; color: #FFB13B; text-shadow: 0 0 30px rgba(255, 90, 54, 0.7); }
.caller { position: absolute; left: 14px; top: 50px; display: grid; gap: 4px; max-width: min(460px, 55%); pointer-events: none; }
.caller li { padding: 5px 10px; border-radius: 8px; background: rgba(16, 13, 38, 0.78); font-size: 14px; animation: in 0.25s ease-out; }
.caller li.hot { color: #FFB13B; font-weight: 600; }
@keyframes in { from { opacity: 0; transform: translateY(6px); } }
@media (max-width: 640px) {
  .order { font-size: 11px; padding: 6px 8px; }
  .order-name { max-width: 90px; }
  .caller li { font-size: 12.5px; }
  .clock { font-size: 20px; }
}
@media (prefers-reduced-motion: reduce) { .caller li { animation: none; } }
</style>
