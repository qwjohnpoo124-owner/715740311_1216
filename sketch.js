/* =========================================================
   sketch.js：p5.js「探險小地圖」（配合 H5P 闖關地圖 Game Map）
   ---------------------------------------------------------
   H5P → p5.js
     - 每一站的狀態：🔒 還沒打開（灰）、可以進入（藍色閃爍）、已過關（綠色＋得分）
     - 小探險家會走到目前打開的那一站
     - 作答時在那一站冒出「答對 +分數」或「再試試看」；整站滿分會放星星
   p5.js → H5P
     - 點小地圖上的站 → H5P 打開那一站（還沒打開的站會提示）
     - 下方按鈕：◀ 上一站、下一站 ▶、看答案、重新開始
   ========================================================= */
let info = { kind: "", library: "等待 H5P 載入…", title: "", pages: [] };
let stages = [];
let current = -1;                // 目前打開的站（0 開始），-1 表示在地圖上
let bg = null;
let explorer = { x: 0, y: 0, tx: 0, ty: 0, ready: false };
let floaters = [], stars = [], toast = null;
let buttons = [], mapBox = { x: 0, y: 0, w: 0, h: 0 };
const C = {};

function setup() {
  const holder = document.getElementById("p5-holder");
  createCanvas(holder.clientWidth || 400, canvasH(holder.clientWidth || 400)).parent(holder);
  textFont("sans-serif");
  Object.assign(C, {
    navy: color(31, 59, 87), locked: color(150, 150, 160), open: color(30, 110, 230),
    cleared: color(40, 160, 90), ok: color(40, 160, 90), ng: color(220, 70, 80), gold: color(255, 190, 40)
  });

  H5PBridge.on("ready", d => {
    info = d;
    stages = H5PBridge.stages();
    const p = H5PBridge.instance && H5PBridge.instance.params;
    const img = p && p.gamemapSteps && p.gamemapSteps.backgroundImageSettings && p.gamemapSteps.backgroundImageSettings.backgroundImage;
    if (img && img.path) loadImage("h5p/main/content/" + img.path, i => { bg = i; });
  });
  H5PBridge.on("stages", s => {
    const before = stages;
    stages = s;
    s.forEach((st, i) => { if (before[i] && before[i].locked && !st.locked) say(`🔓 ${short(st.label)} 打開了！`, C.open); });
  });
  H5PBridge.on("stage", s => { current = s.open ? s.index : -1; });
  H5PBridge.on("answer", r => {
    const at = nodePos(current >= 0 ? current : 0);
    floaters.push({ x: at.x, y: at.y - 18, t: millis(), ok: r.correct,
      text: r.correct ? `答對 +${r.score}` : `再試試看 ${r.score}/${r.max}` });
  });
  H5PBridge.on("stageDone", d => {
    if (d.max && d.score === d.max) {
      const at = nodePos(d.index);
      for (let k = 0; k < 14; k++) stars.push({ x: at.x, y: at.y, vx: random(-3, 3), vy: random(-4, -1), t: millis() });
      say(`⭐ ${short(d.label)} 滿分過關！`, C.ok);
    }
  });
  H5PBridge.on("locked", st => say(st ? `🔒 ${short(st.label)} 還沒打開，先完成前一站！` : "已經是第一站了", C.ng));
  H5PBridge.on("reset", () => { floaters = []; stars = []; current = -1; say("重新開始探險！", C.navy); });
}

const canvasH = w => Math.round(Math.min(560, (w - 20) * 1737 / 3000 + 130));

function windowResized() {
  const holder = document.getElementById("p5-holder");
  resizeCanvas(holder.clientWidth || 400, canvasH(holder.clientWidth || 400));
}

function draw() {
  background(248, 250, 255);
  if (info.kind && info.kind !== "gm") { drawMessage(`這個畫面是為「闖關地圖 Game Map」設計的，目前內容是 ${info.library}`); return; }
  drawHeader();
  drawMap();
  drawEffects();
  drawButtons();
  drawToast();
}

/* ---------- 上方：進度 ---------- */
function drawHeader() {
  const done = stages.filter(s => s.cleared).length;
  const sc = H5PBridge.score();
  noStroke(); fill(C.navy); rect(0, 0, width, 56, 8, 8, 0, 0);
  fill(255); textAlign(LEFT, CENTER); textSize(16);
  text(`🧭 探險進度：${done} / ${stages.length || 8} 站`, 14, 18);
  fill(190, 215, 240); textSize(13);
  text(current >= 0 ? `目前在：${stages[current] ? stages[current].label : ""}` : "點地圖上的站開始挑戰", 14, 40);
  // 右邊：得分條
  const bw = min(160, width * 0.32), bx = width - bw - 14;
  fill(255, 255, 255, 60); rect(bx, 30, bw, 10, 5);
  if (sc.max) { fill(C.gold); rect(bx, 30, bw * sc.score / sc.max, 10, 5); }
  fill(255); textAlign(RIGHT, CENTER); textSize(13);
  text(`得分 ${sc.score} / ${sc.max}`, width - 14, 16);
}

/* ---------- 中間：小地圖 ---------- */
function nodePos(i) {
  const s = stages[i];
  if (!s) return { x: mapBox.x + mapBox.w / 2, y: mapBox.y + mapBox.h / 2 };
  return { x: mapBox.x + mapBox.w * s.x / 100, y: mapBox.y + mapBox.h * s.y / 100 };
}

function drawMap() {
  const top = 64, bottom = height - 60;
  let w = width - 20, h = w * 1737 / 3000;
  if (h > bottom - top) { h = bottom - top; w = h * 3000 / 1737; }
  mapBox = { x: (width - w) / 2, y: top, w, h };

  if (bg) { tint(255, 150); image(bg, mapBox.x, mapBox.y, w, h); noTint(); }
  else { noStroke(); fill(214, 236, 250); rect(mapBox.x, mapBox.y, w, h, 8); }
  noFill(); stroke(220); strokeWeight(1); rect(mapBox.x, mapBox.y, w, h, 8);

  // 路線
  stages.forEach((s, i) => s.neighbors.forEach(j => {
    if (j < i) return;
    const a = nodePos(i), b = nodePos(j);
    const done = s.cleared && stages[j].cleared;
    stroke(done ? C.cleared : color(60, 60, 70, 150)); strokeWeight(done ? 4 : 2);
    drawingContext.setLineDash(done ? [] : [5, 6]);
    line(a.x, a.y, b.x, b.y);
    drawingContext.setLineDash([]);
  }));

  // 每一站
  let hover = null;
  const r = constrain(w * 0.028, 11, 20);
  stages.forEach((s, i) => {
    const p = nodePos(i);
    const pulse = s.open ? 1 + 0.12 * sin(millis() / 200) : 1;
    if (i === current) { noFill(); stroke(C.gold); strokeWeight(4); circle(p.x, p.y, r * 2.9); }
    noStroke(); fill(s.cleared ? C.cleared : s.open ? C.open : C.locked);
    circle(p.x, p.y, r * 2 * pulse);
    fill(255); textAlign(CENTER, CENTER); textSize(r * 0.95);
    text(s.locked ? "🔒" : s.cleared ? "✔" : i + 1, p.x, p.y + 1);
    if (s.cleared && s.max) {
      fill(40); textSize(11); text(`${s.score}/${s.max}`, p.x, p.y + r + 9);
    }
    if (dist(mouseX, mouseY, p.x, p.y) < r * 1.3) hover = { s, p };
  });

  // 小探險家（走向目前的站）
  if (stages.length) {
    const target = nodePos(current >= 0 ? current : max(0, lastReachable()));
    if (!explorer.ready) { explorer.x = target.x; explorer.y = target.y; explorer.ready = true; }
    explorer.x = lerp(explorer.x, target.x - r * 1.6, 0.08);
    explorer.y = lerp(explorer.y, target.y - r * 1.4, 0.08);
    drawExplorer(explorer.x, explorer.y, r);
  }

  if (hover) {
    const s = hover.s;
    const label = `${s.label}｜${s.locked ? "還沒打開" : s.cleared ? (s.max ? `已過關 ${s.score}/${s.max}` : "已讀完") : "點我進入"}`;
    textSize(13);
    const tw = textWidth(label) + 16, bx = constrain(hover.p.x - tw / 2, 4, width - tw - 4), by = hover.p.y - r - 34;
    noStroke(); fill(30, 30, 30, 220); rect(bx, by, tw, 24, 6);
    fill(255); textAlign(LEFT, CENTER); text(label, bx + 8, by + 12);
    cursor(HAND);
  } else if (!overButton()) cursor(ARROW);
}

function lastReachable() {
  let k = 0; stages.forEach((s, i) => { if (!s.locked) k = i; }); return k;
}

function drawExplorer(x, y, r) {
  const bob = sin(millis() / 180) * 2;
  push(); translate(x, y + bob);
  noStroke(); fill(0, 0, 0, 40); ellipse(0, r * 0.95, r * 1.2, r * 0.35);
  fill(240, 140, 40); rect(-r * 0.35, -r * 0.1, r * 0.7, r * 0.9, 4);          // 身體
  fill(255, 220, 180); circle(0, -r * 0.45, r * 0.75);                          // 頭
  fill(120, 80, 40); arc(0, -r * 0.6, r * 0.95, r * 0.6, PI, TWO_PI);           // 帽子
  stroke(80); strokeWeight(2); line(r * 0.45, -r * 0.2, r * 0.45, -r * 1.3);   // 旗桿
  noStroke(); fill(C.ng); triangle(r * 0.45, -r * 1.3, r * 1.05, -r * 1.1, r * 0.45, -r * 0.9);
  pop();
}

/* ---------- 回饋動畫 ---------- */
function drawEffects() {
  const now = millis();
  floaters = floaters.filter(f => now - f.t < 1800);
  floaters.forEach(f => {
    const k = (now - f.t) / 1800;
    textSize(16); textAlign(CENTER, CENTER);
    const tw = textWidth(f.text) + 14;
    noStroke(); fill(f.ok ? color(40, 160, 90, 255 * (1 - k)) : color(220, 70, 80, 255 * (1 - k)));
    rect(f.x - tw / 2, f.y - 40 * k - 12, tw, 24, 12);
    fill(255, 255 * (1 - k)); text(f.text, f.x, f.y - 40 * k);
  });
  stars = stars.filter(s => now - s.t < 1500);
  stars.forEach(s => {
    s.vy += 0.12; s.x += s.vx; s.y += s.vy;
    noStroke(); fill(255, 200, 40, 255 * (1 - (now - s.t) / 1500));
    drawStar(s.x, s.y, 4, 9);
  });
}

function drawStar(x, y, r1, r2) {
  beginShape();
  for (let a = -HALF_PI, k = 0; k < 10; k++, a += PI / 5) vertex(x + cos(a) * (k % 2 ? r1 : r2), y + sin(a) * (k % 2 ? r1 : r2));
  endShape(CLOSE);
}

function say(text, col) { toast = { text, col, t: millis() }; }

function drawToast() {
  if (!toast || millis() - toast.t > 2600) return;
  textSize(14); textAlign(CENTER, CENTER);
  const tw = min(width - 20, textWidth(toast.text) + 28), x = width / 2 - tw / 2, y = 70;
  noStroke(); fill(toast.col); rect(x, y, tw, 30, 15);
  fill(255); text(toast.text, width / 2, y + 15);
}

/* ---------- 下方：控制 H5P 的按鈕 ---------- */
function drawButtons() {
  buttons = [
    { label: "◀ 上一站", fn: () => H5PBridge.prev() },
    { label: "下一站 ▶", fn: () => H5PBridge.next() },
    { label: "看答案", fn: () => { H5PBridge.showSolutions(); say("顯示所有站的答案", C.navy); } },
    { label: "重新開始", fn: () => H5PBridge.reset() }
  ];
  const gap = 8, bw = min(110, (width - 20 - gap * 3) / 4), total = bw * 4 + gap * 3;
  buttons.forEach((b, i) => {
    b.x = (width - total) / 2 + i * (bw + gap); b.y = height - 48; b.w = bw; b.h = 36;
    const hover = inside(b);
    noStroke(); fill(hover ? color(45, 85, 125) : C.navy); rect(b.x, b.y, b.w, b.h, 8);
    fill(255); textSize(width < 420 ? 12 : 14); textAlign(CENTER, CENTER); text(b.label, b.x + b.w / 2, b.y + b.h / 2);
  });
}

function drawMessage(msg) {
  fill(80); textAlign(CENTER, CENTER); textSize(14); text(msg, 20, 0, width - 40, height);
}

function mousePressed(e) {
  if (e && e.target && e.target.tagName !== "CANVAS") return;   // 只處理點在畫布上的
  for (const b of buttons) if (inside(b)) { b.fn(); return false; }
  const r = constrain(mapBox.w * 0.028, 11, 20);
  for (let i = 0; i < stages.length; i++) {
    const p = nodePos(i);
    if (dist(mouseX, mouseY, p.x, p.y) < r * 1.3) { H5PBridge.goTo(i); return false; }
  }
}
const inside = r => mouseX > r.x && mouseX < r.x + r.w && mouseY > r.y && mouseY < r.y + r.h;
const overButton = () => buttons.some(b => inside(b)) && (cursor(HAND), true);
const short = s => String(s || "").replace(/^第\d+站：/, "");
