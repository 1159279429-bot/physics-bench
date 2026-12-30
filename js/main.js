/* ==========================================================================
   物理实验台 · Physics Bench — 界面与主循环
   固定步长（1/120 s）确定性推进 + 时间轴关键帧，支持回看任意时刻的状态。
   作者：B站 UP主 善恶潮汐（原创）
   ========================================================================== */
(function () {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const CATS = ['力学', '波与振动', '电磁', '光学', '热与统计'];
  const CAT_COLOR = {
    '力学': '#5dd0ff',
    '波与振动': '#5ef0ae',
    '电磁': '#ffb454',
    '光学': '#ffe066',
    '热与统计': '#ff8f6e',
  };

  const cv = $('#cv');
  const ctx = cv.getContext('2d', { alpha: false });
  cv.style.touchAction = 'none';

  let cur = null;        // 当前实验定义
  let S = null;          // 当前实验状态
  let cw = 800, ch = 600; // 逻辑（CSS）像素尺寸
  let dpr = 1;
  let paused = false;
  let timeScale = 1;
  let lastROHtml = '';
  let lastROTime = 0;
  let lastClockAt = 0;
  let rafLast = performance.now();

  /* ---------------------------- 时间轴引擎 --------------------------------
     物理步长固定为 H，每一帧按累积时间推进整数个 H。
     每 KEY_EVERY 步保存一份状态快照（关键帧），回看任意时刻时：
       从「不晚于目标时刻的最近关键帧」恢复，再确定性重放剩余的几步。
     所有实验的随机数都来自 S.rngState（见 core.js 的 PB.rng），
     因此重放得到的状态与最初实时运行到那一刻时逐位一致。 */
  const H = 1 / 120;                      // 固定物理步长（秒）
  const KEY_EVERY = 120;                  // 每 1 s 存一个关键帧
  const KEY_MAX = 600;                    // 最多保留 600 个关键帧（约 10 分钟）
  const MAX_BATCH = 24;                   // 单帧最多推进的步数（防止卡顿后猛追）
  const STEP_BTN = Math.round(0.1 / H);   // −0.1 s / +0.1 s 按钮 = 12 步

  let acc = 0;            // 未满一步的累积时间
  let stepIdx = 0;        // 当前状态距时间轴起点的步数
  let stepMax = 0;        // 已模拟到的最远步数（时间轴右端）
  let hist = [];          // 关键帧 [{ n, S }]，按 n 递增
  let histT0 = 0;         // 时间轴起点对应的 S.t（重置时为 0；改实时参数后为当时的 S.t）
  let tlDragging = false;

  const tlRange = $('#tl-range');
  const tlMin = $('#tl-min');
  const tlMax = $('#tl-max');
  const tlCur = $('#tl-cur');
  const tlLive = $('#tl-live');
  const tlPrev = $('#tl-prev');
  const tlNext = $('#tl-next');
  const tlInput = $('#tl-input');
  const tlGo = $('#tl-go');

  const tAt = (n) => histT0 + n * H;

  function histReset() {
    acc = 0;
    stepIdx = 0;
    stepMax = 0;
    histT0 = S.t || 0;
    hist = [{ n: 0, S: PB.cloneState(S) }];
    syncTimeline(true);
  }

  function stepOnce() {
    if (cur.step) cur.step(S, H);
    S.t = (S.t || 0) + H;
  }

  // 推进 k 步；record=true 时在当前状态之后记录关键帧并扩展时间轴右端
  function advance(k, record) {
    const high = stepMax;
    for (let i = 0; i < k; i++) {
      stepOnce();
      stepIdx++;
      if (stepIdx > stepMax) stepMax = stepIdx;
      if (record && stepIdx > high && stepIdx % KEY_EVERY === 0) {
        hist.push({ n: stepIdx, S: PB.cloneState(S) });
        if (hist.length > KEY_MAX) hist.shift();
      }
    }
  }

  // 跳到第 target 步（确定性重放）
  function seek(target) {
    if (!cur) return;
    target = Math.round(target);
    const lo0 = hist.length ? hist[0].n : 0;
    if (target < lo0) target = lo0;
    if (target > stepMax) target = stepMax;
    if (target !== stepIdx) {
      if (target > stepIdx) {
        advance(target - stepIdx, false);
      } else {
        // 二分找 ≤ target 的最近关键帧
        let lo = 0, hi = hist.length - 1;
        while (lo < hi) {
          const mid = (lo + hi + 1) >> 1;
          if (hist[mid].n <= target) lo = mid; else hi = mid - 1;
        }
        S = PB.cloneState(hist[lo].S);
        stepIdx = hist[lo].n;
        if (target > stepIdx) advance(target - stepIdx, false);
      }
      lastROHtml = '';
      updateReadouts(true);
      updateClock();
    }
    syncTimeline(true);
  }

  function setText(el, txt) {
    if (el && el.textContent !== txt) el.textContent = txt;
  }

  function syncTimeline(force) {
    if (!tlRange) return;
    const lo = hist.length ? hist[0].n : 0;
    const wantMin = String(lo), wantMax = String(stepMax), wantVal = String(stepIdx);
    if (tlRange.min !== wantMin) tlRange.min = wantMin;
    if (tlRange.max !== wantMax) tlRange.max = wantMax;
    if (!tlDragging && tlRange.value !== wantVal) tlRange.value = wantVal;
    const empty = stepMax <= lo;
    if (tlRange.disabled !== empty) tlRange.disabled = empty;
    setText(tlMin, tAt(lo).toFixed(2) + ' s');
    setText(tlMax, tAt(stepMax).toFixed(2) + ' s');
    const back = stepIdx < stepMax;
    setText(tlCur, back ? `回看 ${tAt(stepIdx).toFixed(2)} s / 最新 ${tAt(stepMax).toFixed(2)} s`
      : `t = ${tAt(stepMax).toFixed(2)} s`);
    if (tlCur.classList.contains('back') !== back) tlCur.classList.toggle('back', back);
    if (tlLive.disabled !== !back) tlLive.disabled = !back;
    if (tlPrev.disabled !== (empty || stepIdx <= lo)) tlPrev.disabled = empty || stepIdx <= lo;
    if (tlNext.disabled !== (empty || stepIdx >= stepMax)) tlNext.disabled = empty || stepIdx >= stepMax;
    // 手动输入时刻的数值框：范围跟随时间轴，显示当前所处的时刻（正在输入时不打断）
    if (tlInput) {
      const mn = tAt(lo).toFixed(2), mx = tAt(stepMax).toFixed(2);
      if (tlInput.min !== mn) tlInput.min = mn;
      if (tlInput.max !== mx) tlInput.max = mx;
      if (document.activeElement !== tlInput) {
        const tv = tAt(stepIdx).toFixed(2);
        if (tlInput.value !== tv) tlInput.value = tv;
      }
    }
  }

  /* ------------------------------- 侧栏 --------------------------------- */
  function buildNav() {
    const nav = $('#sidebar');
    nav.innerHTML = '';
    for (const cat of CATS) {
      const sims = PB.list.filter((d) => d.cat === cat);
      if (!sims.length) continue;
      const grp = document.createElement('div');
      grp.className = 'nav-group';
      const title = document.createElement('div');
      title.className = 'nav-group-title';
      title.textContent = cat;
      grp.appendChild(title);
      for (const d of sims) {
        const b = document.createElement('button');
        b.className = 'nav-item';
        b.dataset.id = d.id;
        b.style.setProperty('--dot', CAT_COLOR[cat] || '#5dd0ff');
        b.innerHTML = `<span class="dot"></span><span>${d.title}</span>`;
        b.addEventListener('click', () => { location.hash = d.id; });
        grp.appendChild(b);
      }
      nav.appendChild(grp);
    }
  }

  function highlightNav(id) {
    const nav = $('#sidebar');
    document.querySelectorAll('.nav-item').forEach((b) => {
      const on = b.dataset.id === id;
      b.classList.toggle('active', on);
      if (on && nav) {
        // 只滚动侧栏自身，避免 scrollIntoView 连带滚动整页（会把顶栏顶出视口）
        const br = b.getBoundingClientRect();
        const nr = nav.getBoundingClientRect();
        if (br.top < nr.top + 10) nav.scrollTop -= (nr.top + 10 - br.top);
        else if (br.bottom > nr.bottom - 10) nav.scrollTop += (br.bottom - nr.bottom + 10);
      }
    });
  }

  /* ------------------------------- 尺寸 --------------------------------- */
  function resize() {
    const r = $('#stage-body').getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(10, Math.round(r.width * dpr));
    const h = Math.max(10, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    cw = w / dpr;
    ch = h / dpr;
    if (cur && cur.onResize) cur.onResize(S, cw, ch);
  }

  /* --------------------------- 参数面板构建 ------------------------------ */
  function decimalsOf(step) {
    const s = String(step);
    if (s.indexOf('.') < 0) return 0;
    return s.split('.')[1].length;
  }
  function fmtParam(v, p) {
    const d = p.digits !== undefined ? p.digits : decimalsOf(p.step);
    return Number(v).toFixed(d);
  }

  // 参数变化后的统一处理：写回 S.p → 通知实验 → 重置或重设时间轴 → 刷新读数
  function applyParam(def, p, v) {
    S.p[p.key] = v;
    if (def.onParam) def.onParam(S, p.key);
    if (p.reset) resetSim();
    else histReset();          // 实时参数（不重置）：过去的轨迹不再可复现，时间轴从此刻重新累计
    updateReadouts(true);
  }

  function buildParams(def) {
    const box = $('#params');
    box.innerHTML = '';
    if (!def.params.length) {
      box.innerHTML = '<div style="color:var(--dim);font-size:12.5px">这个实验没有可调参数，直接看它动起来吧。</div>';
      return;
    }
    for (const p of def.params) {
      const row = document.createElement('div');
      row.className = 'param';
      if (p.kind === 'choice') {
        row.innerHTML = `<div class="param-top"><label>${p.label}</label><output></output></div><div class="chip-row"></div>`;
        const chips = row.querySelector('.chip-row');
        const out = row.querySelector('output');
        const sync = () => {
          [...chips.children].forEach((b) => b.classList.toggle('on', b.dataset.v === String(S.p[p.key])));
          const c = p.choices.find((c) => String(c.v) === String(S.p[p.key]));
          out.innerHTML = c ? (c.tag || '') : '';
        };
        for (const c of p.choices) {
          const b = document.createElement('button');
          b.className = 'chip';
          b.dataset.v = String(c.v);
          b.textContent = c.label;
          b.addEventListener('click', () => {
            applyParam(def, p, c.v);
            sync();
          });
          chips.appendChild(b);
        }
        sync();
      } else {
        // 滑块参数：滑块拖动 + 右侧数值框手动输入（两者双向同步）
        row.innerHTML = `<div class="param-top"><label>${p.label}</label><span class="pval"><input type="number" class="pnum" inputmode="decimal" aria-label="${p.label}（可手动输入）"><i>${p.unit || ''}</i></span></div>`;
        const num = row.querySelector('.pnum');
        num.min = p.min; num.max = p.max; num.step = p.step;
        const inp = document.createElement('input');
        inp.type = 'range';
        inp.min = p.min; inp.max = p.max; inp.step = p.step; inp.value = S.p[p.key];
        let syncPre = null;
        const show = () => {
          num.value = fmtParam(S.p[p.key], p);
          if (syncPre) syncPre();
        };
        const commit = () => {
          let v = parseFloat(String(num.value).replace(',', '.'));
          if (!isFinite(v)) { show(); return; }                 // 留空 / 乱输：恢复当前值
          v = Math.min(p.max, Math.max(p.min, v));              // 超出范围：夹到区间端点
          const d = p.digits !== undefined ? p.digits : decimalsOf(p.step);
          // 对齐到滑块的步长网格（与拖动滑块得到的是同一组取值，滑块与数值框始终一致）
          const q = p.min + Math.round((v - p.min) / p.step) * p.step;
          v = parseFloat(Math.min(p.max, q).toFixed(d));
          if (Math.abs(v - S.p[p.key]) > 1e-12) {
            inp.value = v;
            applyParam(def, p, v);
            show();
          } else {
            show();
          }
        };
        num.addEventListener('change', commit);
        num.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); commit(); num.blur(); }
          else if (e.key === 'Escape') { show(); num.blur(); }
        });
        // 鼠标滚轮在数值框上不做任何事，避免滚动面板时误改参数
        num.addEventListener('wheel', (e) => { if (document.activeElement === num) e.preventDefault(); }, { passive: false });
        inp.addEventListener('input', () => {
          applyParam(def, p, parseFloat(inp.value));
          show();
        });
        row.appendChild(inp);
        // 可选：快捷预设按钮（例如重力加速度的「月球 / 火星 / 地球 / 木星」）
        if (p.presets && p.presets.length) {
          const chips = document.createElement('div');
          chips.className = 'chip-row preset-row';
          syncPre = () => {
            [...chips.children].forEach((b) => b.classList.toggle('on', Math.abs(parseFloat(b.dataset.v) - S.p[p.key]) < 1e-9));
          };
          for (const c of p.presets) {
            const b = document.createElement('button');
            b.className = 'chip';
            b.dataset.v = c.v;
            b.textContent = c.label;
            b.addEventListener('click', () => {
              inp.value = c.v;
              applyParam(def, p, c.v);
              show();
            });
            chips.appendChild(b);
          }
          row.appendChild(chips);
        }
        show();
      }
      box.appendChild(row);
    }
  }

  function buildInfo(def) {
    const info = def.info || {};
    let html = '';
    if (info.formula) html += `<div class="formula">${info.formula}</div>`;
    if (info.points && info.points.length) {
      html += '<ul>' + info.points.map((t) => `<li>${t}</li>`).join('') + '</ul>';
    }
    $('#info').innerHTML = html || '<ul><li>—</li></ul>';
  }

  /* ------------------------------ 读数 ---------------------------------- */
  function updateReadouts(force) {
    if (!cur || !cur.readouts) return;
    const arr = cur.readouts(S) || [];
    const html = arr.map((r) => {
      if (Array.isArray(r)) {
        return `<div class="ro"><small>${r[0]}</small><b>${r[1]}</b></div>`;
      }
      return `<div class="ro ${r.c || ''}"><small>${r.l}</small><b>${r.v}</b></div>`;
    }).join('');
    if (force || html !== lastROHtml) {
      $('#readouts').innerHTML = html;
      lastROHtml = html;
    }
  }

  function updateClock() {
    // 与时间轴共用同一时间换算，避免 2.325 这类舍入边界上两处显示差 0.01 s
    const txt = tAt(stepIdx).toFixed(2) + ' s';
    if ($('#clock').textContent !== txt) $('#clock').textContent = txt;
  }

  /* ------------------------------ 打开实验 ------------------------------- */
  function openSim(id, syncHash = true) {
    const def = PB.byId[id] || PB.list[0];
    if (!def) return;
    cur = def;
    setPaused(false);

    S = { p: {}, t: 0 };
    for (const p of def.params) S.p[p.key] = p.value;
    lastROHtml = '';

    $('#sim-cat').textContent = def.cat;
    $('#sim-cat').style.color = CAT_COLOR[def.cat] || '';
    $('#sim-cat').style.borderColor = U_rgba(CAT_COLOR[def.cat] || '#5dd0ff', .4);
    $('#sim-cat').style.background = U_rgba(CAT_COLOR[def.cat] || '#5dd0ff', .09);
    $('#sim-title').textContent = def.title;
    $('#sim-desc').textContent = def.desc || '';
    document.title = `${def.title} · 物理实验台`;
    highlightNav(def.id);
    if (syncHash && location.hash.slice(1) !== def.id) history.replaceState(null, '', '#' + def.id);

    buildParams(def);
    buildInfo(def);

    // 尺寸与初始化
    const r = $('#stage-body').getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.max(10, Math.round(r.width * dpr));
    cv.height = Math.max(10, Math.round(r.height * dpr));
    cw = cv.width / dpr;
    ch = cv.height / dpr;

    if (def.init) def.init(S, cw, ch);
    cv.style.cursor = def.pointer ? 'crosshair' : 'default';
    histReset();
    updateReadouts(true);
    updateClock();
  }

  function U_rgba(hex, a) {
    if (!hex) return '#5dd0ff';
    return PB.U.rgba(hex, a);
  }

  function resetSim() {
    if (!cur) return;
    const p = S.p;
    S = { p, t: 0 };
    lastROHtml = '';
    if (cur.init) cur.init(S, cw, ch);
    histReset();
    updateReadouts(true);
    updateClock();
  }

  /* ------------------------------ 主循环 -------------------------------- */
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - rafLast) / 1000, 0.05);
    rafLast = now;
    if (!cur) return;

    if (!paused) {
      acc += dt * timeScale;
      let steps = Math.floor(acc / H + 1e-9);
      if (steps > 0) {
        acc -= steps * H;
        if (steps > MAX_BATCH) { steps = MAX_BATCH; acc = 0; }
        advance(steps, true);
      }
    } else {
      acc = 0;
    }

    const g = new PB.G(ctx, cw, ch, dpr);
    try {
      cur.draw(g, S, S.t);
    } catch (err) {
      // 避免单帧异常刷屏
      if (!cur._errShown) { console.error(err); cur._errShown = true; }
    }

    if (now - lastROTime > 85) {
      lastROTime = now;
      updateReadouts(false);
      syncTimeline(false);
    }
    if (now - lastClockAt > 100) {
      lastClockAt = now;
      updateClock();
    }
  }

  /* ------------------------------ 事件绑定 ------------------------------- */
  function setPaused(v) {
    paused = v;
    $('#btn-play').textContent = paused ? '继续' : '暂停';
    $('#btn-play').classList.toggle('paused', paused);
    $('#paused-flag').classList.toggle('show', paused);
  }

  function togglePlay() { setPaused(!paused); }

  // 用户拖动/点击时间轴或步进按钮：自动暂停并跳到目标时刻
  function scrubTo(target) {
    if (!cur) return;
    if (!paused) setPaused(true);
    seek(target);
  }

  // 在时间轴右侧的数值框里手动输入时刻（秒），回车 / 失焦 / 点「跳转」生效
  function jumpToInput() {
    if (!cur || !tlInput) return;
    let t = parseFloat(String(tlInput.value).replace(',', '.'));
    if (!isFinite(t)) { syncTimeline(true); return; }
    const lo = hist.length ? hist[0].n : 0;
    const tMin = tAt(lo), tMax = tAt(stepMax);
    t = Math.min(tMax, Math.max(tMin, t));                 // 超出时间轴范围：夹到两端
    const target = Math.round((t - histT0) / H);
    scrubTo(target);
    tlInput.value = tAt(stepIdx).toFixed(2);               // 回填实际到达的时刻（按步长取整后）
  }

  let noteTimer = 0;
  function flashNote(msg) {
    const el = $('#top-note');
    if (!el) return;
    if (!el.dataset.base) el.dataset.base = el.textContent;
    el.textContent = msg;
    el.classList.add('flash');
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      el.textContent = el.dataset.base;
      el.classList.remove('flash');
    }, 3200);
  }

  function savePNG() {
    if (!cur) return;
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const fname = `物理实验台_${cur.title}_${stamp}.png`;
    const url = cv.toDataURL('image/png');
    // 浏览器：<a download> 直接下载
    const browserSave = () => {
      const a = document.createElement('a');
      a.download = fname;
      a.href = url;
      a.click();
    };
    // 桌面版（打包 EXE，pywebview 内核）：页面里的 <a download> 不会触发保存，改走原生「另存为」对话框。
    // 注意 pywebview 的 api 在页面加载后约 1–3 秒才注入完，期间点按钮就稍等重试，注入好了再调。
    const tryDesktop = (tries) => {
      const api = window.pywebview && window.pywebview.api;
      if (api && typeof api.save_png === 'function') {
        api.save_png(url, fname).then((res) => {
          if (res && res.ok) flashNote(`已保存：${res.name}`);
        }).catch(() => {});
        return;
      }
      if (window.pywebview && tries > 0) { setTimeout(() => tryDesktop(tries - 1), 200); return; }
      browserSave();
    };
    tryDesktop(25);
  }

  function setProject(on) {
    document.body.classList.toggle('projecting', on);
    $('#btn-project').classList.toggle('on', on);
    setTimeout(resize, 30);
    setTimeout(resize, 200);
  }

  function packEv(e) {
    const r = cv.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * cw) / r.width,
      y: ((e.clientY - r.top) * ch) / r.height,
    };
  }

  let dragging = false;
  cv.addEventListener('pointerdown', (e) => {
    if (!cur || !cur.pointer) return;
    dragging = true;
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    cur.pointer(S, Object.assign({ type: 'down', ev: e }, packEv(e)), cw, ch);
    histReset();               // 手动拖动改动了状态：以新状态为时间轴起点
    updateReadouts(true);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!cur || !cur.pointer) return;
    const type = dragging ? 'drag' : 'move';
    cur.pointer(S, Object.assign({ type, ev: e }, packEv(e)), cw, ch);
    if (type === 'drag') { histReset(); updateReadouts(true); }
  });
  cv.addEventListener('pointerup', (e) => {
    if (!cur || !cur.pointer) return;
    dragging = false;
    cur.pointer(S, Object.assign({ type: 'up', ev: e }, packEv(e)), cw, ch);
    histReset();
    updateReadouts(true);
  });
  cv.addEventListener('pointercancel', () => { dragging = false; });

  window.addEventListener('keydown', (e) => {
    const el = e.target || {};
    const tag = (el.tagName || '').toUpperCase();
    const isText = tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable || (tag === 'INPUT' && el.type !== 'range');
    if (e.key === 'Escape') {
      if (document.body.classList.contains('projecting')) setProject(false);
      $('#about-mask').hidden = true;
      return;
    }
    // 空格：焦点在按钮上时交给按钮的原生激活，避免切换两次
    if (e.code === 'Space') {
      if (tag === 'BUTTON' || isText) return;
      e.preventDefault();
      togglePlay();
      return;
    }
    if (tag === 'INPUT' || isText) return;
    if (e.key === 'r' || e.key === 'R') { resetSim(); }
    else if (e.key === 'f' || e.key === 'F') { setProject(!document.body.classList.contains('projecting')); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const order = PB.list;
      const i = order.findIndex((d) => d.id === (cur && cur.id));
      const ni = (i + (e.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length;
      location.hash = order[ni].id;
    }
  });

  window.addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (PB.byId[id] && (!cur || cur.id !== id)) openSim(id, false);
  });

  $('#btn-play').addEventListener('click', togglePlay);
  $('#btn-reset').addEventListener('click', resetSim);
  $('#sel-speed').addEventListener('change', (e) => { timeScale = parseFloat(e.target.value); });
  $('#btn-png').addEventListener('click', savePNG);
  $('#btn-project').addEventListener('click', () => setProject(!document.body.classList.contains('projecting')));
  $('#btn-about').addEventListener('click', () => { $('#about-mask').hidden = false; });
  $('#brand-credit').addEventListener('click', () => { $('#about-mask').hidden = false; });
  $('#about-close').addEventListener('click', () => { $('#about-mask').hidden = true; });
  $('#about-mask').addEventListener('click', (e) => { if (e.target.id === 'about-mask') $('#about-mask').hidden = true; });

  // 时间轴交互
  if (tlRange) {
    tlRange.addEventListener('pointerdown', () => { tlDragging = true; });
    tlRange.addEventListener('input', () => { scrubTo(parseInt(tlRange.value, 10)); });
    tlRange.addEventListener('change', () => { tlDragging = false; });
    window.addEventListener('pointerup', () => { tlDragging = false; });
    window.addEventListener('pointercancel', () => { tlDragging = false; });
    tlPrev.addEventListener('click', () => scrubTo(stepIdx - STEP_BTN));
    tlNext.addEventListener('click', () => scrubTo(stepIdx + STEP_BTN));
    tlLive.addEventListener('click', () => { if (cur) seek(stepMax); });
    if (tlInput) {
      tlInput.addEventListener('change', jumpToInput);        // 回车 / 失焦 / 点微调箭头
      tlInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); jumpToInput(); tlInput.blur(); }   // 失焦后空格等快捷键可继续用
        else if (e.key === 'Escape') { syncTimeline(true); tlInput.blur(); }
      });
    }
    if (tlGo) tlGo.addEventListener('click', jumpToInput);
  }

  new ResizeObserver(() => resize()).observe($('#stage-body'));

  /* ------------------------------ 启动 ---------------------------------- */
  function boot() {
    buildNav();
    const n = PB.list.length;
    $('#top-note').textContent = `${n} 个交互实验 · 完全离线`;
    // 投影模式退出提示
    const tip = document.createElement('div');
    tip.id = 'project-exit-hint';
    tip.textContent = '按 Esc 或 F 退出投影模式';
    $('#stage-body').appendChild(tip);

    const id = location.hash.slice(1);
    openSim(PB.byId[id] ? id : PB.list[0].id, true);
    resize();

    // 调试/截图用：?t=6 表示打开后先把当前实验快进 6 秒（不影响正常使用）
    const ff = parseFloat(new URLSearchParams(location.search).get('t'));
    if (ff > 0 && cur && cur.step) {
      advance(Math.round(Math.min(ff, 180) / H), true);
      updateReadouts(true);
      updateClock();
      syncTimeline(true);
    }
    requestAnimationFrame(frame);
  }

  /* 调试接口（自动化测试用；日常使用不需要） */
  PB.app = {
    info: () => ({ id: cur && cur.id, t: S.t, stepIdx, stepMax, keys: hist.length, histT0, paused }),
    advanceSec: (sec) => { advance(Math.round(sec / H), true); updateReadouts(true); updateClock(); syncTimeline(true); },
    seekSec: (t) => { scrubTo(Math.round((t - histT0) / H)); },
    state: () => S,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();