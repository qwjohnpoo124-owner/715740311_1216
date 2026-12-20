/* =========================================================
   bridge.js：任何 H5P 題型 ⇄ p5.js 的橋樑
   ---------------------------------------------------------
   index.html 載入 H5P 後會呼叫 H5PBridge.attach()，
   之後 p5.js 只要用下面這些，不需要知道是哪一種題型：

   事件（H5P → p5.js）
     H5PBridge.on("ready",    info)   載入完成 info = { library, title, kind, pages }
     H5PBridge.on("page",     p)      換頁／換章節／影片到下一段／分支換節點
                                      p = { index, total, label }
     H5PBridge.on("answer",   r)      某一題作答 r = { question, response, correct, score, max, type, id }
     H5PBridge.on("xapi",     st)     原始 xAPI（想自己處理的時候用）
     H5PBridge.on("time",     t)      只有互動影片：t = { now, duration }（每 0.25 秒）

   方法（p5.js → H5P）
     H5PBridge.goTo(i)        跳到第 i 頁／章節／書籤／節點（0 開始）
     H5PBridge.reset()        重新作答
     H5PBridge.showSolutions() 顯示答案
     H5PBridge.score()        { score, max }（同一題只算最後一次）
     H5PBridge.stages()       只有闖關地圖 Game Map：每一站的 { label, x, y, state, open, cleared, neighbors, score, max }
     H5PBridge.prev() / next() 上一站／下一站（Game Map）或上一頁／下一頁
     H5PBridge.records        作答紀錄陣列
     H5PBridge.toCSV()        作答紀錄轉 CSV 文字
   ========================================================= */
const H5PBridge = (() => {
  const handlers = {};
  let H5P = null, inst = null, kind = "other", lib = "", pages = [];
  const records = [];
  const latest = new Map();            // subContentId → 最後一次作答
  let pageIndex = -1;

  const on = (name, fn) => (handlers[name] ||= []).push(fn);
  const emit = (name, data) => (handlers[name] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } });
  const strip = html => (html || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  const pick = obj => (obj ? obj["zh-hant"] || obj["zh-TW"] || obj["en-US"] || Object.values(obj)[0] : "");

  // 這些題型是「容器」：它們自己發出的 answered/completed 不算一題
  const CONTAINERS = ["H5P.CoursePresentation", "H5P.InteractiveBook", "H5P.InteractiveVideo", "H5P.QuestionSet",
    "H5P.BranchingScenario", "H5P.Column", "H5P.SingleChoiceSet", "H5P.GameMap", "H5P.GameMapExerciseBundle"];

  /* ---------- 闖關地圖 Game Map 專用 ---------- */
  // 關卡狀態（H5P.GameMap 1.5 內部數值）：1＝還沒打開、3＝可以進入、其他（4～6）＝已經進入過／過關
  const GM_LOCKED = 1, GM_OPEN = 3;
  let gmOrder = [];                    // 依「第N站」排序後的元素索引
  let gmElements = [];
  const stationNo = label => +((/第\s*(\d+)\s*站/.exec(label) || [])[1] || 999);
  const gmDoc = () => inst && inst.main && inst.main.dom && inst.main.dom.ownerDocument;
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function gmStages() {
    if (kind !== "gm" || !inst.main) return [];
    const m = inst.main;
    return gmOrder.map((ei, i) => {
      const el = gmElements[ei], st = m.stages.stages.find(s => s.getId() === el.id);
      const state = st ? st.getState() : GM_LOCKED;
      let score = 0, max = 0;
      try { const b = m.exerciseBundles.getExerciseBundle(el.id); score = b.getScore(); max = b.getMaxScore(); } catch (e) {}
      return {
        index: i, id: el.id, label: el.label,
        x: parseFloat(el.telemetry.x) + parseFloat(el.telemetry.width) / 2,
        y: parseFloat(el.telemetry.y) + parseFloat(el.telemetry.height) / 2,
        state, locked: state === GM_LOCKED, open: state === GM_OPEN, cleared: state > GM_OPEN,
        neighbors: (el.neighbors || []).map(n => gmOrder.indexOf(+n)).filter(n => n >= 0),
        score, max
      };
    });
  }

  async function gmGoTo(i) {
    const m = inst.main, ei = gmOrder[i];
    if (ei == null) return;
    const doc = gmDoc();
    // 還在開始畫面：先按「開始」
    const startBtn = doc && [...doc.querySelectorAll(".h5p-game-map-screen-button, button")].find(b => b.offsetParent && /開始|Start/.test(b.textContent));
    if (startBtn && !m.stages.stages.some(s => s.getDOM().offsetParent)) { startBtn.click(); await wait(600); }
    const target = gmStages()[i];
    if (target.locked) { emit("locked", target); return; }
    // 已經開著別的關卡：先關掉
    if (m.openExerciseId === target.id) return;
    if (m.openExerciseId) {
      const close = [...doc.querySelectorAll(".h5p-game-map-overlay-dialog-button-close")].find(b => b.offsetParent);
      if (close) close.click();
      // 等關閉動畫結束（地圖上的站可以再點）才打開下一站
      for (let k = 0; k < 40 && (m.openExerciseId || doc.querySelector(".h5p-game-map-overlay-dialog.exercise:not(.display-none)")); k++) await wait(100);
      await wait(200);
    }
    const st = m.stages.stages.find(s => s.getId() === target.id);
    const dom = st && st.getDOM();
    if (dom) dom.click(); else m.handleStageClicked(target.id);
    await wait(500);
    if (m.openExerciseId !== target.id) m.handleStageClicked(target.id);   // 保險：點擊沒反應就直接開
  }
  const libOf = st => {
    const c = st.context && st.context.contextActivities && st.context.contextActivities.category;
    const id = c && c[0] && c[0].id || "";
    return (/library\/(H5P\.[\w.]+)-/.exec(id) || [])[1] || "";
  };

  // 把 xAPI 的作答代碼（例如 "0[,]2"）換成選項文字；填空／拖曳題的 "[,]" 換成「、」
  function readable(def, resp) {
    const parts = String(resp).split("[,]");
    const list = def.choices || def.source || [];
    const names = parts.map(x => {
      const c = list.find(ch => String(ch.id) === x.split("[.]").pop());
      return c ? strip(pick(c.description)) : x;
    });
    return names.filter(Boolean).join("、");
  }

  function setPage(i) {
    if (i === pageIndex || i == null || i < 0) return;
    pageIndex = i;
    emit("page", { index: i, total: pages.length, label: pages[i] || `第 ${i + 1} 頁` });
  }

  /* ---------- index.html 載入完成後呼叫 ---------- */
  function attach(innerH5P, instance, library, title = "") {
    H5P = innerH5P; inst = instance; lib = library;
    kind = { "H5P.CoursePresentation": "cp", "H5P.InteractiveBook": "ib", "H5P.InteractiveVideo": "iv",
             "H5P.BranchingScenario": "bs", "H5P.QuestionSet": "qs", "H5P.GameMap": "gm" }[lib] || "other";
    const p = inst.params || inst.options || {};

    if (kind === "gm") {
      // 每一站 = 一「頁」；依標籤上的「第N站」排序
      gmElements = (((p.gamemapSteps || {}).gamemap || {}).elements || []).filter(e => e.type === "stage");
      gmOrder = gmElements.map((e, i) => i).sort((a, b) => stationNo(gmElements[a].label) - stationNo(gmElements[b].label));
      pages = gmOrder.map(i => gmElements[i].label);
      let lastOpen = null, lastStates = "";
      setInterval(() => {
        const m = inst.main; if (!m) return;
        const open = m.openExerciseId || null;
        if (open !== lastOpen) {
          lastOpen = open;
          const i = gmOrder.findIndex(ei => gmElements[ei].id === open);
          if (i >= 0) setPage(i);
          emit("stage", { index: i, open: !!open, label: i >= 0 ? pages[i] : "" });
        }
        const states = m.stages.stages.map(s => s.getState()).join(",");
        if (states !== lastStates) { lastStates = states; emit("stages", gmStages()); }
      }, 200);
    }

    /* ① 各題型的「頁」是什麼 */
    if (kind === "cp") {
      pages = (inst.slides || p.presentation && p.presentation.slides || []).map((s, i) =>
        strip(s.keywords && s.keywords[0] && s.keywords[0].main) || (i === (inst.slides || []).length - 1 && inst.showSummarySlide !== false ? "總結" : `投影片 ${i + 1}`));
      inst.on("changedSlide", e => setPage(e.data));
      setPage(inst.getCurrentSlideIndex ? inst.getCurrentSlideIndex() : 0);
    } else if (kind === "ib") {
      pages = (p.chapters || []).map((c, i) => (c.metadata && c.metadata.title) || `章節 ${i + 1}`);
      setInterval(() => setPage(inst.getActiveChapter()), 200);   // 互動書換章後才更新編號，用輪詢最穩
    } else if (kind === "iv") {
      const bm = ((p.assets || p.interactiveVideo && p.interactiveVideo.assets || {}).bookmarks || [])
        .slice().sort((a, b) => a.time - b.time);
      pages = bm.map(b => strip(b.label));
      inst._bridgeBookmarks = bm;
      setInterval(() => {
        const v = inst.video;
        if (!v || !v.getCurrentTime) return;
        const now = v.getCurrentTime() || 0, duration = v.getDuration ? v.getDuration() || 0 : 0;
        emit("time", { now, duration });
        let i = -1; bm.forEach((b, k) => { if (now >= b.time) i = k; });
        if (i >= 0) setPage(i);
      }, 250);
    } else if (kind === "bs") {
      const nodes = p.content || (p.branchingScenario && p.branchingScenario.content) || [];
      pages = nodes.map((n, i) => {
        const q = n.type && n.type.params && n.type.params.branchingQuestion;   // 選擇題節點：用題目文字
        return q ? "❓" + strip(q.question) : (n.type && n.type.metadata && n.type.metadata.title) || `節點 ${i}`;
      });
      inst.on("navigated", e => { const id = e.data && e.data.nextContentId; if (id >= 0) setPage(id); });
      inst.on("restarted", () => { pageIndex = -1; setPage(0); });
      setPage(0);
    } else if (kind === "qs") {
      // 題組的設定和「目前第幾題」都沒有公開，改看 iframe 裡的畫面
      const doc = H5P.jQuery ? H5P.jQuery("body")[0].ownerDocument : null;
      inst._bridgeDoc = doc;
      pages = doc ? [...doc.querySelectorAll(".questionset .question-container")].map((q, i) => `第 ${i + 1} 題`) : [];     // iframe 裡的 document
      setInterval(() => {
        if (!doc) return;
        const qs = [...doc.querySelectorAll(".questionset .question-container")];
        const i = qs.findIndex(el => el.offsetParent !== null);
        if (i >= 0) setPage(i);
      }, 200);
    }

    /* ② 作答：所有題型都用 xAPI */
    H5P.externalDispatcher.on("xAPI", e => {
      const st = e.data.statement;
      emit("xapi", st);
      const verb = st.verb.id.split("/").pop();
      const from = libOf(st);
      if (kind === "gm" && verb === "completed" && from === "H5P.GameMapExerciseBundle") {
        const s0 = st.result && st.result.score || {};
        emit("stageDone", { index: pageIndex, label: pages[pageIndex] || "", score: s0.raw || 0, max: s0.max || 0 });
        // 像翻牌記憶這種沒有 answered 事件、但有分數的站：補一筆「整站完成」紀錄
        if (s0.max && !records.some(r => r.page === pageIndex + 1)) {
          const r = {
            time: new Date().toLocaleTimeString("zh-TW", { hour12: false }),
            page: pageIndex + 1, question: (pages[pageIndex] || "") + "（整站完成）", response: "完成",
            correct: s0.raw === s0.max, score: s0.raw || 0, max: s0.max, type: "stage", id: "stage-" + pageIndex
          };
          records.push(r); latest.set(r.id, r); emit("answer", r);
        }
      }
      if (verb !== "answered") return;
      if (CONTAINERS.includes(from)) return;                      // 容器的總結不算一題
      const def = st.object && st.object.definition || {};
      const s = st.result && st.result.score || {};
      const ext = st.object.definition && st.object.definition.extensions || {};
      const id = ext["http://h5p.org/x-api/h5p-subContentId"] || st.object.id;
      const r = {
        time: new Date().toLocaleTimeString("zh-TW", { hour12: false }),
        page: pageIndex + 1,
        question: strip(pick(def.description)) || strip(pick(def.name)) || from,
        response: readable(def, st.result && st.result.response || ""),
        correct: st.result && st.result.success != null ? !!st.result.success : s.max > 0 && s.raw === s.max,
        score: s.raw || 0, max: s.max || 0,
        type: def.interactionType || from, id
      };
      records.push(r);
      latest.set(id, r);
      emit("answer", r);
    });

    emit("ready", { library: lib, kind, title, pages });
  }

  /* ---------- p5.js → H5P ---------- */
  function goTo(i) {
    if (!inst) return;
    if (kind === "gm") return gmGoTo(i);
    if (kind === "cp") inst.jumpToSlide(i);
    else if (kind === "ib") inst.trigger("newChapter", {
      h5pbookid: inst.contentId,
      chapter: "h5p-interactive-book-chapter-" + inst.params.chapters[i].subContentId, section: 0 });
    else if (kind === "iv") { const b = inst._bridgeBookmarks[i]; if (b) { inst.video.seek(b.time); inst.video.play(); } }
    else if (kind === "bs") inst.trigger("navigated", { nextContentId: i });
    else if (kind === "qs") {
      // 題組：按下方的進度點最穩；沒有進度點就用 moveQuestion（往前／往後幾題）
      const dot = inst._bridgeDoc && inst._bridgeDoc.querySelectorAll(".progress-dot")[i];
      if (dot) dot.click(); else inst.moveQuestion(i - Math.max(pageIndex, 0));
    }
    else console.warn("這個題型沒有『頁』可以跳：", lib);
  }
  function reset() {
    if (!inst) return;
    records.length = 0; latest.clear();
    if (kind === "gm") pageIndex = -1;
    emit("reset", {});
    if (kind === "bs") inst.trigger("restarted");
    else if (inst.resetTask) inst.resetTask();
    emit("page", { index: Math.max(pageIndex, 0), total: pages.length, label: pages[pageIndex] || "" });
  }
  const showSolutions = () => inst && inst.showSolutions && inst.showSolutions();
  function score() {
    // 有些題型（互動書、簡報）自己會算總分；沒有就用作答紀錄加總
    let sc = 0, mx = 0;
    latest.forEach(r => { sc += r.score; mx += r.max; });
    if (inst && inst.getMaxScore && inst.getScore) {
      try { const m = inst.getMaxScore(), g = inst.getScore(); if (m && typeof g === "number") { mx = m; sc = g; } } catch (e) {}
    }
    return { score: sc, max: mx };
  }
  function toCSV() {
    const head = ["時間", kind === "gm" ? "站" : "頁", "題目", "作答", "對錯", "得分", "滿分", "題型"];
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    return "﻿" + [head, ...records.map(r => [r.time, r.page, r.question, r.response, r.correct ? "對" : "錯", r.score, r.max, r.type])]
      .map(row => row.map(q).join(",")).join("\n");
  }

  // 上一站／下一站：Game Map 只會跳到「已經打開」的站
  function step(dir) {
    if (kind === "gm") {
      const list = gmStages();
      for (let i = pageIndex + dir; i >= 0 && i < list.length; i += dir) if (!list[i].locked) return goTo(i);
      emit("locked", dir > 0 ? list[Math.min(pageIndex + 1, list.length - 1)] : null);
      return;
    }
    goTo(Math.max(0, Math.min(pages.length - 1, pageIndex + dir)));
  }

  return {
    on, attach, goTo, reset, showSolutions, score, toCSV, records,
    stages: gmStages, prev: () => step(-1), next: () => step(1),
    get kind() { return kind; }, get library() { return lib; }, get pages() { return pages; },
    get page() { return pageIndex; }, get instance() { return inst; }
  };
})();
