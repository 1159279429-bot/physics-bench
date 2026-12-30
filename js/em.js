/* ==========================================================================
   物理实验台 · 电磁 Electromagnetism —— 4 个实验
   电场线与等势面 / 磁场中的带电粒子 / 交流发电机 / RC 充放电
   作者：B站 UP主 善恶潮汐（原创）
   ========================================================================== */
(function () {
  'use strict';
  const U = PB.U, TAU = U.TAU;
  const BG = '#070b16';
  const TOP = 100;

  /* =====================================================================
     12. 电场线与等势面
     ===================================================================== */
  function fieldAt(px, py, charges) {
    let ex = 0, ey = 0;
    for (let i = 0; i < charges.length; i++) {
      const c = charges[i];
      const dx = px - c.x, dy = py - c.y;
      const r2 = dx * dx + dy * dy;
      if (r2 < 4) continue;
      const r = Math.sqrt(r2);
      const k = c.q / (r2 * r);
      ex += k * dx; ey += k * dy;
    }
    return [ex, ey];
  }

  function traceFieldLine(x, y, dir, charges, W, H) {
    const pts = [[x, y]];
    for (let n = 0; n < 2200; n++) {
      const e = fieldAt(x, y, charges);
      const em = Math.hypot(e[0], e[1]);
      if (em < 1e-12) break;
      // 自适应步长：离电荷越近步子越小
      let dmin = 1e9;
      for (const c of charges) dmin = Math.min(dmin, Math.hypot(x - c.x, y - c.y));
      const h = U.clamp(dmin * 0.28, 0.7, 6);
      x += (dir * e[0] / em) * h;
      y += (dir * e[1] / em) * h;
      pts.push([x, y]);
      if (x < -30 || x > W + 30 || y < -30 || y > H + 30) break;
      let hit = false;
      for (const c of charges) {
        if (Math.hypot(x - c.x, y - c.y) < Math.max(4, c.r * 0.7)) { pts.push([c.x, c.y]); hit = true; break; }
      }
      if (hit) break;
    }
    return pts;
  }

  // 等值线（marching squares 的简化实现）
  function contourSegments(V, gw, gh, level) {
    const segs = [];
    for (let j = 0; j < gh - 1; j++) {
      for (let i = 0; i < gw - 1; i++) {
        const a = V[j * gw + i], b = V[j * gw + i + 1];
        const c = V[(j + 1) * gw + i + 1], d = V[(j + 1) * gw + i];
        const ba = a > level, bb = b > level, bc = c > level, bd = d > level;
        if (ba === bb && bb === bc && bc === bd) continue;
        const pts = [];
        if (ba !== bb) pts.push([i + (level - a) / (b - a), j]);
        if (bb !== bc) pts.push([i + 1, j + (level - b) / (c - b)]);
        if (bc !== bd) pts.push([i + (level - d) / (c - d), j + 1]);
        if (bd !== ba) pts.push([i, j + (level - a) / (d - a)]);
        if (pts.length === 2) segs.push([pts[0], pts[1]]);
        else if (pts.length === 4) { segs.push([pts[0], pts[1]]); segs.push([pts[2], pts[3]]); }
      }
    }
    return segs;
  }

  PB.add({
    id: 'efield',
    cat: '电磁',
    title: '电场线与等势面',
    desc: '两个点电荷的电场。可以拖动电荷：橙色是正电荷，蓝色是负电荷；曲线是电场线，细线是等势面。',
    params: [
      { key: 'q1', label: '电荷 1 电量 q₁', min: -3, max: 3, step: 1, value: 1, unit: 'e' },
      { key: 'q2', label: '电荷 2 电量 q₂', min: -3, max: 3, step: 1, value: -1, unit: 'e' },
    ],
    init(S) {
      S.time = 0;
      S.u1 = [0.36, 0.58];
      S.u2 = [0.64, 0.58];
      S.drag = -1;
      S.cache = null;
    },
    step(S, dt) { S.time += dt; },
    pointer(S, e, W, H) {
      if (e.type === 'down') {
        let best = -1, bd = 30;
        [[S.u1[0] * W, S.u1[1] * H], [S.u2[0] * W, S.u2[1] * H]].forEach((p, i) => {
          const d = Math.hypot(e.x - p[0], e.y - p[1]);
          if (d < bd) { bd = d; best = i; }
        });
        S.drag = best;
      } else if (e.type === 'drag' && S.drag >= 0) {
        const u = S.drag === 0 ? S.u1 : S.u2;
        u[0] = U.clamp(e.x / W, 0.04, 0.96);
        u[1] = U.clamp(e.y / H, TOP / H + 0.02, 0.96);
      } else if (e.type === 'up') {
        S.drag = -1;
      }
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);

      const mk = (u, q) => ({ x: u[0] * W, y: u[1] * H, q, r: 11 + 4.5 * Math.sqrt(Math.abs(q)) });
      const charges = [];
      if (S.p.q1 !== 0) charges.push(mk(S.u1, S.p.q1));
      if (S.p.q2 !== 0) charges.push(mk(S.u2, S.p.q2));

      const key = [S.p.q1, S.p.q2, Math.round(S.u1[0] * 2000), Math.round(S.u1[1] * 2000),
        Math.round(S.u2[0] * 2000), Math.round(S.u2[1] * 2000), W, H].join('|');

      if (!S.cache || S.cache.key !== key) {
        const cache = { key, lines: [], cums: [], contours: [], img: null, cvs: null };

        // 电场线
        const posC = charges.filter((c) => c.q > 0), negC = charges.filter((c) => c.q < 0);
        const seeds = [];
        const from = posC.length ? posC : negC;
        const dir = posC.length ? 1 : -1;
        for (const c of from) {
          const n = Math.round(Math.abs(c.q) * 8 + 6);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + 0.15;
            seeds.push([c.x + Math.cos(a) * (c.r + 3), c.y + Math.sin(a) * (c.r + 3)]);
          }
        }
        for (const s of seeds) {
          const ln = traceFieldLine(s[0], s[1], dir, charges, W, H);
          if (ln.length < 4) continue;
          const cum = new Float32Array(ln.length);
          for (let i = 1; i < ln.length; i++) {
            cum[i] = cum[i - 1] + Math.hypot(ln[i][0] - ln[i - 1][0], ln[i][1] - ln[i - 1][1]);
          }
          cache.lines.push(ln);
          cache.cums.push(cum);
        }

        // 势能底图（低分辨率）
        const RW = 260, RH = Math.max(120, Math.round(RW * H / W));
        const off = document.createElement('canvas');
        off.width = RW; off.height = RH;
        const octx = off.getContext('2d');
        const img = octx.createImageData(RW, RH);
        const data = img.data;
        for (let j = 0; j < RH; j++) {
          for (let i = 0; i < RW; i++) {
            const x = (i + 0.5) / RW * W, y = (j + 0.5) / RH * H;
            let v = 0;
            for (const c of charges) v += c.q / Math.max(Math.hypot(x - c.x, y - c.y), 16);
            const idx = (j * RW + i) * 4;
            if (v > 0) {
              const a = Math.min(0.42, Math.sqrt(v * 6) * 0.42);
              data[idx] = 255; data[idx + 1] = 120; data[idx + 2] = 70; data[idx + 3] = a * 255;
            } else if (v < 0) {
              const a = Math.min(0.42, Math.sqrt(-v * 6) * 0.42);
              data[idx] = 70; data[idx + 1] = 150; data[idx + 2] = 255; data[idx + 3] = a * 255;
            } else { data[idx + 3] = 0; }
          }
        }
        octx.putImageData(img, 0, 0);
        cache.cvs = off;

        // 等势线
        const gw = 150, gh = Math.max(60, Math.round((150 * H) / W));
        const V = new Float32Array(gw * gh);
        for (let j = 0; j < gh; j++) {
          for (let i = 0; i < gw; i++) {
            const x = (i / (gw - 1)) * W, y = (j / (gh - 1)) * H;
            let v = 0;
            for (const c of charges) v += (c.q / Math.max(Math.hypot(x - c.x, y - c.y), 16)) * 100;
            V[j * gw + i] = v;
          }
        }
        const levels = [0.3, 0.55, 0.85, 1.3, 2.0, 3.0, 4.5];
        for (const lv of levels) {
          for (const sgn of [1, -1]) {
            const segs = contourSegments(V, gw, gh, sgn * lv);
            cache.contours.push({ level: sgn * lv, segs });
          }
        }
        S.cache = cache;
      }

      const cache = S.cache;

      // 电势底图
      if (cache.cvs) {
        g.raw.save();
        g.raw.globalAlpha = 0.9;
        g.raw.drawImage(cache.cvs, 0, 0, W, H);
        g.raw.restore();
      }

      // 等势线
      for (const ct of cache.contours) {
        const a = 0.14 + Math.min(0.26, 0.06 * Math.log2(1 + Math.abs(ct.level) * 2));
        for (const s of ct.segs) {
          const x1 = (s[0][0] / 149) * W, y1 = (s[0][1] / (Math.max(60, Math.round((150 * H) / W)) - 1)) * H;
          const x2 = (s[1][0] / 149) * W, y2 = (s[1][1] / (Math.max(60, Math.round((150 * H) / W)) - 1)) * H;
          g.line(x1, y1, x2, y2, { c: `rgba(210,230,255,${a})`, w: 1 });
        }
      }

      // 电场线
      for (let li = 0; li < cache.lines.length; li++) {
        const ln = cache.lines[li];
        g.path(ln, { c: 'rgba(255,196,110,.62)', w: 1.5 });
      }
      // 沿电场线流动的光点
      const SP = 78;
      const off = (S.time * 42) % SP;
      for (let li = 0; li < cache.lines.length; li++) {
        const ln = cache.lines[li], cum = cache.cums[li];
        const total = cum[cum.length - 1];
        for (let d = off; d < total; d += SP) {
          // 二分查找
          let lo = 0, hi = cum.length - 1;
          while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < d) lo = mid + 1; else hi = mid; }
          const p = ln[lo];
          g.circle(p[0], p[1], 2.3, { fill: 'rgba(255,225,150,.95)' });
        }
      }

      // 电荷本体
      charges.forEach((c, i) => {
        const col = c.q > 0 ? '#ff8a5c' : '#5aa9ff';
        const col2 = c.q > 0 ? '#ffd7b8' : '#c9e4ff';
        const raw = g.raw;
        const gr = raw.createRadialGradient(c.x - c.r * 0.3, c.y - c.r * 0.35, 1, c.x, c.y, c.r);
        gr.addColorStop(0, col2); gr.addColorStop(1, col);
        raw.save(); raw.fillStyle = gr; raw.beginPath(); raw.arc(c.x, c.y, c.r, 0, TAU); raw.fill(); raw.restore();
        g.circle(c.x, c.y, c.r, { c: 'rgba(255,255,255,.55)', w: 1.6 });
        g.circle(c.x, c.y, c.r + 7, { c: U.rgba(col, 0.3), w: 2 });
        g.text((c.q > 0 ? '+' : '−') + Math.abs(c.q), c.x, c.y + 1, { s: c.r * 1.15, c: '#122032', align: 'center', baseline: 'middle', w: 800 });
        g.text(`q${i + 1} = ${c.q > 0 ? '+' : ''}${c.q}`, c.x, c.y + c.r + 22, { s: 12, c: 'rgba(230,240,255,.9)', align: 'center', mono: true, bg: 'rgba(7,11,22,.6)' });
      });

      // 图例
      g.rect(18, TOP + 6, 186, 98, { fill: 'rgba(9,15,30,.78)', c: 'rgba(140,170,255,.22)', w: 1, r: 10 });
      g.line(30, TOP + 26, 58, TOP + 26, { c: 'rgba(255,196,110,.8)', w: 2 });
      g.text('电场线（从 + 出发）', 66, TOP + 30, { s: 11.5, c: 'rgba(220,232,255,.9)' });
      g.line(30, TOP + 46, 58, TOP + 46, { c: 'rgba(210,230,255,.7)', w: 1 });
      g.text('等势面（V 相等）', 66, TOP + 50, { s: 11.5, c: 'rgba(220,232,255,.9)' });
      g.text('电场线 ⊥ 等势面', 30, TOP + 70, { s: 11.5, c: 'rgba(160,185,230,.8)' });
      g.text('可拖动电荷（⊕ 正，⊖ 负）', 30, TOP + 90, { s: 11.5, c: 'rgba(160,185,230,.8)' });
    },
    readouts(S) {
      const q1 = S.p.q1, q2 = S.p.q2;
      const W = 1000, H = 700; // 仅用于比例（世界无关）
      const u1 = S.u1, u2 = S.u2;
      const dx = (u2[0] - u1[0]) * W, dy = (u2[1] - u1[1]) * H;
      const rpx = Math.hypot(dx, dy);
      const r = rpx / 120; // 归一化距离
      const F = q1 * q2 / Math.max(r * r, 1e-3);
      let kind = '无相互作用';
      if (q1 * q2 < 0) kind = '相互吸引';
      else if (q1 * q2 > 0) kind = '相互排斥';
      // 中点电场方向
      let dirTxt = '—';
      if (W && (q1 !== 0 || q2 !== 0)) {
        // 用单位坐标直接算：E 在两点连线方向的分量
        const mx = (u1[0] + u2[0]) / 2, my = (u1[1] + u2[1]) / 2;
        let ex = 0, ey = 0;
        [[u1, q1], [u2, q2]].forEach(([u, q]) => {
          if (!q) return;
          const ddx = mx - u[0], ddy = my - u[1];
          const d2 = ddx * ddx + ddy * ddy;
          if (d2 < 1e-6) return;
          ex += q * ddx / d2; ey += q * ddy / d2;
        });
        if (Math.hypot(ex, ey) > 1e-9) {
          const ang = Math.atan2(-ey, ex) * 180 / Math.PI;
          dirTxt = `${ang.toFixed(0)}°`;
        }
      }
      return [
        { l: '电荷 1 (q₁)', v: `${q1 > 0 ? '+' : ''}${q1} <em>e</em>`, c: q1 > 0 ? 'warn' : '' },
        { l: '电荷 2 (q₂)', v: `${q2 > 0 ? '+' : ''}${q2} <em>e</em>` },
        { l: '电荷间距 r', v: `${r.toFixed(2)} <em>单位</em>` },
        { l: '相互作用', v: kind, c: 'hi' },
        { l: '静电力 ∝ q₁q₂/r²', v: F === 0 ? '0' : `${F >= 0 ? '+' : ''}${F.toFixed(2)}` },
        { l: '中点电场方向', v: dirTxt },
      ];
    },
    info: {
      formula: '<i>E</i> = <i>k</i> <span class="frac"><span><i>q</i></span><span><i>r</i>²</span></span> &nbsp;·&nbsp; <i>V</i> = <i>k</i> <span class="frac"><span><i>q</i></span><span><i>r</i></span></span> &nbsp;·&nbsp; 电场线 ⊥ 等势面',
      points: [
        '电场线从正电荷出发，指向负电荷（或伸向无穷远）；线上密集处场强大。',
        '<b>等势面</b>是电势相同的点的集合：越靠近电荷，等势面围成的「圈」越小；沿电场线方向电势降低。',
        '电场线处处垂直于等势面——这是「场强 = 电势梯度的负值」的几何图像。',
        '把 q₂ 拖到 q₁ 附近，或改电荷量：异号→偶极子（对称的蝴蝶形），同号→中垂线上的场强为零。',
      ],
    },
  });

  /* =====================================================================
     13. 磁场中的带电粒子
     ===================================================================== */
  PB.add({
    id: 'lorentz',
    cat: '电磁',
    title: '磁场中的带电粒子',
    desc: '洛伦兹力始终垂直于速度：只改变方向、不改变大小，粒子做匀速圆周运动。',
    params: [
      { key: 'v0', label: '初速度 v₀', min: 0.5, max: 5, step: 0.1, value: 2, unit: 'm/s', reset: true },
      { key: 'B', label: '磁感应强度 B', min: 0.1, max: 2.5, step: 0.1, value: 0.8, unit: 'T', reset: true },
      {
        key: 'sign', label: '电荷', kind: 'choice', value: 1, reset: true, choices: [
          { v: 1, label: '正电荷 +q' }, { v: -1, label: '负电荷 −q' }],
      },
      {
        key: 'bdir', label: '磁场方向', kind: 'choice', value: 1, reset: true, choices: [
          { v: 1, label: '垂直纸面向外 ⊙' }, { v: -1, label: '垂直纸面向里 ⊗' }],
      },
      { key: 'theta', label: '初速度方向', min: 0, max: 360, step: 15, value: 30, unit: '°', reset: true },
    ],
    init(S) {
      S.time = 0;
      S.x = 0; S.y = 0;
      const th = (S.p.theta * Math.PI) / 180;
      S.vx = S.p.v0 * Math.cos(th);
      S.vy = S.p.v0 * Math.sin(th);
      S.trail = [];
      S.m = 1; S.q = 1;
    },
    step(S, dt) {
      const Bz = S.p.bdir * S.p.B;      // 带符号的磁场（+z 出纸面）
      const qm = S.p.sign / S.m;        // q/m
      // RK4：dx=vx, dy=vy, dvx=qm*vy*Bz, dvy=-qm*vx*Bz
      const f = (s) => [s[2], s[3], qm * s[3] * Bz, -qm * s[2] * Bz];
      const st = [S.x, S.y, S.vx, S.vy];
      const k1 = f(st);
      const k2 = f(st.map((v, i) => v + k1[i] * dt / 2));
      const k3 = f(st.map((v, i) => v + k2[i] * dt / 2));
      const k4 = f(st.map((v, i) => v + k3[i] * dt));
      for (let i = 0; i < 4; i++) st[i] += (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
      S.x = st[0]; S.y = st[1]; S.vx = st[2]; S.vy = st[3];
      S.time += dt;
      S.trail.push([S.x, S.y]);
      if (S.trail.length > 2600) S.trail.shift();
      const r = S.p.v0 / (S.p.B + 1e-9);
      const lim = r * 1.6 + 1;
      if (Math.abs(S.x) > lim || Math.abs(S.y) > lim) {
        // 画外 → 重新开始
        const th = (S.p.theta * Math.PI) / 180;
        S.x = 0; S.y = 0;
        S.vx = S.p.v0 * Math.cos(th); S.vy = S.p.v0 * Math.sin(th);
        S.trail = [];
      }
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const v0 = S.p.v0, B = S.p.B, sign = S.p.sign, bdir = S.p.bdir;
      const omega = B;                    // qB/m，m=1, |q|=1
      const r = v0 / omega;               // 回旋半径（米）
      const T = TAU / omega;

      const viewR = Math.max(1.5, 2.4 * r);
      const sc = (Math.min(W, H) * 0.36) / viewR;
      const cx = W * 0.5, cy = H * 0.54;
      const X = (x) => cx + x * sc;
      const Y = (y) => cy - y * sc;

      g.dots(20, TOP, W - 20, H - 16, 36);

      // 磁场符号（背景格子 ⊙ 或 ⊗）
      const stepB = 88;
      for (let bx = 60; bx < W - 40; bx += stepB) {
        for (let by = TOP + 30; by < H - 40; by += stepB) {
          if (bdir === 1) {
            g.circle(bx, by, 7, { c: 'rgba(140,170,255,.13)', w: 1.5 });
            g.circle(bx, by, 1.8, { fill: 'rgba(140,170,255,.22)' });
          } else {
            g.circle(bx, by, 7, { c: 'rgba(140,170,255,.13)', w: 1.5 });
            g.line(bx - 4, by - 4, bx + 4, by + 4, { c: 'rgba(140,170,255,.22)', w: 1.5 });
            g.line(bx + 4, by - 4, bx - 4, by + 4, { c: 'rgba(140,170,255,.22)', w: 1.5 });
          }
        }
      }

      // 轨迹
      if (S.trail.length > 1) {
        g.path(S.trail.map((p) => [X(p[0]), Y(p[1])]), { c: 'rgba(93,208,255,.5)', w: 1.8 });
      }

      // 圆心与半径
      const ax = (sign * bdir) * S.vy * B;  // q(v×B) 的 x 分量 = qm*vy*Bz
      const ay = -(sign * bdir) * S.vx * B;
      const am = Math.hypot(ax, ay) || 1;
      const cxp = S.x + (ax / am) * r, cyp = S.y + (ay / am) * r;
      g.circle(X(cxp), Y(cyp), r * sc, { c: 'rgba(255,255,255,.16)', w: 1.2, dash: [5, 7] });
      g.line(X(cxp), Y(cyp), X(S.x), Y(S.y), { c: 'rgba(255,255,255,.4)', w: 1.4, dash: [4, 4] });
      g.line(X(cxp) - 7, Y(cyp), X(cxp) + 7, Y(cyp), { c: 'rgba(255,255,255,.6)', w: 1.4 });
      g.line(X(cxp), Y(cyp) - 7, X(cxp), Y(cyp) + 7, { c: 'rgba(255,255,255,.6)', w: 1.4 });
      // r 标注（沿半径中点的垂直方向放置，避免压住粒子）
      {
        const mx0 = X(cxp) + (X(S.x) - X(cxp)) * 0.22, my0 = Y(cyp) + (Y(S.y) - Y(cyp)) * 0.22;
        let nx = -(Y(S.y) - Y(cyp)), ny = X(S.x) - X(cxp);
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl; ny /= nl;
        if (ny > 0) { nx = -nx; ny = -ny; }
        g.text(`r = ${r.toFixed(2)} m`, mx0 + nx * 22, my0 + ny * 22, { s: 11.5, c: 'rgba(220,235,255,.85)', mono: true, align: 'center', baseline: 'middle' });
      }

      // 粒子
      const px = X(S.x), py = Y(S.y);
      const col = sign > 0 ? '#ff8a5c' : '#5aa9ff';
      const col2 = sign > 0 ? '#ffe0cc' : '#cfe6ff';
      const raw = g.raw;
      const gr = raw.createRadialGradient(px - 4, py - 5, 1, px, py, 18);
      gr.addColorStop(0, col2); gr.addColorStop(1, col);
      raw.save(); raw.fillStyle = gr; raw.beginPath(); raw.arc(px, py, 10, 0, TAU); raw.fill(); raw.restore();
      g.circle(px, py, 10, { c: 'rgba(255,255,255,.6)', w: 1.5 });
      g.circle(px, py, 16, { c: U.rgba(col, .35), w: 2 });
      g.text(sign > 0 ? '+' : '−', px, py + 1, { s: 15, c: '#1a2636', align: 'center', baseline: 'middle', w: 800 });

      // 速度矢量（黄色）与洛伦兹力（红色）
      const vm = Math.hypot(S.vx, S.vy) || 1;
      const vlen = 78;
      g.arrow(px, py, px + (S.vx / vm) * vlen, py - (S.vy / vm) * vlen, { c: '#ffe066', w: 2.6, head: 11 });
      g.text('v', px + (S.vx / vm) * vlen + 10, py - (S.vy / vm) * vlen - 6, { s: 13, c: '#ffe066', mono: true, w: 700 });
      const flen = 58;
      g.arrow(px, py, px + (ax / am) * flen, py - (ay / am) * flen, { c: '#ff6b81', w: 2.6, head: 11 });
      g.text('F', px + (ax / am) * flen + 10, py - (ay / am) * flen - 6, { s: 13, c: '#ff6b81', mono: true, w: 700 });

      // 角速度方向提示 + 公式（左下角，避开底部工具栏）
      const cw = (sign * bdir) > 0 ? '顺时针' : '逆时针';
      g.text(`旋转方向：${cw}`, 24, H - 46, { s: 13, c: 'rgba(190,215,255,.85)', align: 'left', bg: 'rgba(7,11,22,.5)' });
      g.text(`r = mv/(qB) = ${r.toFixed(2)} m   T = 2πm/(qB) = ${T.toFixed(2)} s`, 24, H - 20, { s: 13, c: '#9fe4ff', align: 'left', mono: true, bg: 'rgba(7,11,22,.5)' });

      // 左上角小图例
      g.rect(18, TOP + 6, 196, 46, { fill: 'rgba(9,15,30,.72)', c: 'rgba(140,170,255,.2)', w: 1, r: 10 });
      g.text(`B = ${B.toFixed(1)} T ${bdir === 1 ? '⊙ 向外' : '⊗ 向里'}`, 30, TOP + 34, { s: 12.5, c: 'rgba(190,215,255,.9)', mono: true });
    },
    readouts(S) {
      const v0 = S.p.v0, B = S.p.B;
      const r = v0 / B, T = TAU / B, f = 1 / T;
      return [
        { l: '回旋半径 r = mv/(qB)', v: `${r.toFixed(2)} <em>m</em>`, c: 'hi' },
        { l: '回旋周期 T = 2πm/(qB)', v: `${T.toFixed(2)} <em>s</em>` },
        { l: '回旋频率 f = 1/T', v: `${f.toFixed(3)} <em>Hz</em>` },
        { l: '角频率 ω = qB/m', v: `${B.toFixed(2)} <em>rad/s</em>` },
        { l: '速度大小 v（恒定）', v: `${Math.hypot(S.vx, S.vy).toFixed(2)} <em>m/s</em>` },
        { l: '洛伦兹力 F = qvB', v: `${(v0 * B).toFixed(2)} <em>N</em>` },
        { l: '旋转方向', v: (S.p.sign * S.p.bdir) > 0 ? '顺时针' : '逆时针', c: 'wide' },
      ];
    },
    info: {
      formula: '<i>F</i> = <i>qvB</i> = <span class="frac"><span><i>mv</i>²</span><span><i>r</i></span></span> &nbsp;→&nbsp; <i>r</i> = <span class="frac"><span><i>mv</i></span><span><i>qB</i></span></span>, &nbsp; <i>T</i> = <span class="frac"><span>2π<i>m</i></span><span><i>qB</i></span></span>',
      points: [
        '洛伦兹力 <code>F = qv×B</code> 始终垂直于速度 → 不做功、速率不变，只把轨迹掰成圆周。',
        '半径 <code>r = mv/(qB)</code>：速度越大半径越大，磁场越强半径越小。',
        '<b>周期与速度无关</b>——回旋加速器正是利用这一点：每一圈用时相同，才能用固定频率的交变电场反复加速它。',
        '换电荷符号或翻转磁场方向，粒子会沿相反方向画出同一个圆（顺时针 ↔ 逆时针）。',
      ],
    },
  });

  /* =====================================================================
     14. 交流发电机
     ===================================================================== */
  PB.add({
    id: 'induction',
    cat: '电磁',
    title: '交流发电机',
    desc: '线圈在匀强磁场里匀速转动：磁通量按余弦变化，感应电动势按正弦变化。',
    params: [
      { key: 'om', label: '角速度 ω', min: 0.5, max: 6, step: 0.1, value: 2, unit: 'rad/s' },
      { key: 'B', label: '磁感应强度 B', min: 0.2, max: 2, step: 0.1, value: 1, unit: 'T' },
      { key: 'N', label: '线圈匝数 N', min: 1, max: 50, step: 1, value: 20, unit: '匝' },
    ],
    init(S) {
      S.time = 0;
      S.A = 0.02;              // 线圈面积 0.02 m²
      S.trace = [];            // [t, phi, emf]
      S.lastRec = -1;
    },
    step(S, dt) {
      S.time += dt;
      if (S.time - S.lastRec >= 0.02) {
        const t = S.time;
        const phi = S.p.N * S.p.B * S.A * Math.cos(S.p.om * t);
        const emf = S.p.N * S.p.B * S.A * S.p.om * Math.sin(S.p.om * t);
        S.trace.push([t, phi, emf]);
        S.lastRec = t;
        if (S.trace.length > 4000) S.trace.shift();
      }
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const { om, B, N } = S.p;
      const A = S.A;
      const PhiM = N * B * A;
      const Em = PhiM * om;
      const t = S.time;
      const phase = om * t;

      // ---------- 左侧：发电机模型 ----------
      const cx = W * 0.235, cy = H * 0.56;
      const R = Math.min(W * 0.095, H * 0.21);

      // 磁极
      const poleW = R * 0.5, poleH = R * 2.2;
      const gap = R * 1.8;
      g.rect(cx - gap - poleW, cy - poleH / 2, poleW, poleH, { fill: 'rgba(190,70,70,.85)', c: 'rgba(255,150,150,.7)', w: 1.5, r: 8 });
      g.rect(cx + gap, cy - poleH / 2, poleW, poleH, { fill: 'rgba(60,110,200,.85)', c: 'rgba(140,190,255,.7)', w: 1.5, r: 8 });
      g.text('N', cx - gap - poleW / 2, cy + 8, { s: 24, c: '#ffe3e3', align: 'center', w: 800 });
      g.text('S', cx + gap + poleW / 2, cy + 8, { s: 24, c: '#dbeaff', align: 'center', w: 800 });

      // 磁场线（从 N 指向 S → 向右）
      for (let k = -2; k <= 2; k++) {
        const yy = cy + k * R * 0.55;
        const xa = cx - gap, xb = cx + gap;
        g.line(xa, yy, xb, yy, { c: 'rgba(140,170,255,.16)', w: 1.2, dash: [3, 5] });
        for (let xx = xa + 26; xx < xb - 10; xx += 62) {
          g.arrow(xx, yy, xx + 18, yy, { c: 'rgba(140,170,255,.3)', w: 1.4, head: 6 });
        }
      }

      // 线圈旋转轨迹（虚圆）
      g.circle(cx, cy, R, { c: 'rgba(255,255,255,.14)', w: 1.2, dash: [4, 6] });

      // 线圈的两条边（截面）
      const x1 = cx + R * Math.cos(phase), y1 = cy - R * Math.sin(phase);
      const x2 = cx - R * Math.cos(phase), y2 = cy + R * Math.sin(phase);
      // 连接线（线圈平面）
      const grd = g.raw.createLinearGradient(x1, y1, x2, y2);
      grd.addColorStop(0, '#ffb454'); grd.addColorStop(1, '#5dd0ff');
      g.raw.save(); g.raw.strokeStyle = grd; g.raw.lineWidth = 4; g.raw.globalAlpha = 0.75;
      g.raw.beginPath(); g.raw.moveTo(x1, y1); g.raw.lineTo(x2, y2); g.raw.stroke(); g.raw.restore();
      g.circle(cx, cy, 4, { fill: 'rgba(255,255,255,.7)' });

      // 导线截面 + 电流方向符号（⊙ 出纸面 / ⊗ 入纸面）
      const drawWire = (wx, wy, outOfPage, col) => {
        g.circle(wx, wy, 11, { fill: '#0e1a30', c: col, w: 2.4 });
        if (outOfPage) g.circle(wx, wy, 3.4, { fill: col });
        else {
          g.line(wx - 5, wy - 5, wx + 5, wy + 5, { c: col, w: 2.2 });
          g.line(wx + 5, wy - 5, wx - 5, wy + 5, { c: col, w: 2.2 });
        }
      };
      // 用 v×B 判定：v 的 y 分量 > 0（向上）→ F_z<0（入纸面）
      // 位置 (cosφ, -sinφ)：v = ωR(-sinφ, -cosφ)（屏幕 y 向下）→ 屏幕向上分量 = -v_y = ωR cosφ
      const vyUp1 = om * R * Math.cos(phase);     // 边 1 的向上速度
      drawWire(x1, y1, vyUp1 < 0, '#ffb454');
      drawWire(x2, y2, vyUp1 > 0, '#5dd0ff');

      g.text('线圈截面（⊙ 电流出纸面，⊗ 电流入纸面）', cx, cy + R + 46, { s: 11.5, c: 'rgba(160,185,230,.8)', align: 'center' });
      g.text(`ω = ${om.toFixed(1)} rad/s   N = ${N} 匝   A = ${A} m²`, cx, cy + R + 68, { s: 11.5, c: 'rgba(160,185,230,.85)', align: 'center', mono: true });

      // ---------- 右侧：Φ–t 与 ε–t 两张曲线 ----------
      const gx = W * 0.49, gw = W * 0.48;
      const t1 = Math.max(8, t), t0 = t1 - 8;
      const pts = S.trace.filter((p) => p[0] >= t0);
      const h1 = Math.min(180, (H - TOP - 130) * 0.5);
      const y0 = TOP + 16;

      g.chart({
        x: gx, y: y0, w: gw, h: h1,
        xmin: t0, xmax: t1, ymin: -PhiM * 1.25, ymax: PhiM * 1.25,
        series: [{ pts: pts.map((p) => [p[0], p[1]]), c: '#5dd0ff', w: 2.2, fill: 'rgba(93,208,255,.12)' }],
        xlabel: 'Φ–t：磁通量  Φ = NBA cos(ωt)',
        ylabel: 'Φ / Wb',
      });
      g.chart({
        x: gx, y: y0 + h1 + 16, w: gw, h: h1,
        xmin: t0, xmax: t1, ymin: -Em * 1.25, ymax: Em * 1.25,
        series: [{ pts: pts.map((p) => [p[0], p[2]]), c: '#ffb454', w: 2.4, fill: 'rgba(255,180,84,.14)' }],
        xlabel: 'ε–t：感应电动势  ε = NBAω sin(ωt)',
        ylabel: 'ε / V',
      });

      const phiNow = PhiM * Math.cos(phase);
      const emfNow = Em * Math.sin(phase);
      g.text(`Φ = ${phiNow.toFixed(3)} Wb`, gx + gw - 12, y0 + 22, { s: 12.5, c: '#9fe4ff', mono: true, align: 'right' });
      g.text(`ε = ${emfNow.toFixed(3)} V`, gx + gw - 12, y0 + h1 + 38, { s: 12.5, c: '#ffcf8a', mono: true, align: 'right' });
    },
    readouts(S) {
      const { om, B, N } = S.p;
      const PhiM = N * B * S.A;
      const Em = PhiM * om;
      const t = S.time;
      const phiNow = PhiM * Math.cos(om * t);
      const emfNow = Em * Math.sin(om * t);
      const f = om / TAU;
      return [
        { l: '当前磁通量 Φ', v: `${phiNow.toFixed(3)} <em>Wb</em>` },
        { l: '当前电动势 ε', v: `${emfNow.toFixed(3)} <em>V</em>`, c: 'hi' },
        { l: '电动势峰值 εm = NBAω', v: `${Em.toFixed(3)} <em>V</em>` },
        { l: '有效值 εrms = εm/√2', v: `${(Em / Math.SQRT2).toFixed(3)} <em>V</em>` },
        { l: '频率 f = ω/2π', v: `${f.toFixed(2)} <em>Hz</em>` },
        { l: '周期 T = 2π/ω', v: `${(TAU / om).toFixed(2)} <em>s</em>` },
        { l: '转速 n = 60f', v: `${(f * 60).toFixed(0)} <em>r/min</em>` },
        { l: '磁通量峰值 Φm = NBA', v: `${PhiM.toFixed(3)} <em>Wb</em>` },
      ];
    },
    info: {
      formula: 'Φ = <i>NBA</i> cos ω<i>t</i> &nbsp;→&nbsp; ε = −<span class="frac"><span>dΦ</span><span>d<i>t</i></span></span> = <i>NBAω</i> sin ω<i>t</i> &nbsp;·&nbsp; ε<sub>m</sub> = <i>NBAω</i>',
      points: [
        '线圈平面与磁感线垂直时（Φ 最大），两边的速度方向与磁场平行 → 不切割磁感线，<b>ε 为零</b>。',
        '线圈平面与磁感线平行时（Φ = 0），切割速度最大 → <b>ε 达到峰值</b>。Φ 与 ε 恰好相差 90°。',
        '峰值为 <code>εm = NBAω</code>：转得越快、磁场越强、匝数越多，电压越高。',
        '中性面：线经过这里时 Φ 最大、ε = 0，且电流方向在此刻改变。',
      ],
    },
  });

  /* =====================================================================
     15. RC 充放电
     ===================================================================== */
  PB.add({
    id: 'circuit',
    cat: '电磁',
    title: 'RC 充放电电路',
    desc: '合上开关，电容器如何被「灌满」？时间常数 τ = RC 决定了充电的快慢。',
    params: [
      { key: 'E', label: '电源电动势 E', min: 1, max: 12, step: 0.5, value: 6, unit: 'V', reset: true },
      { key: 'R', label: '电阻 R', min: 0.5, max: 5, step: 0.1, value: 2, unit: 'kΩ', reset: true },
      { key: 'C', label: '电容 C', min: 0.1, max: 2, step: 0.1, value: 1, unit: 'mF', reset: true },
      {
        key: 'mode', label: '过程', kind: 'choice', value: 'charge', reset: true, choices: [
          { v: 'charge', label: '充电（电容从 0 开始）' }, { v: 'discharge', label: '放电（电容充满后）' }],
      },
    ],
    init(S) {
      S.time = 0;
      S.trace = [];
      S.lastRec = -1;
      S.flow = 0;
    },
    step(S, dt) {
      const tau = S.p.R * S.p.C;
      if (S.time < 5.2 * tau) {
        S.time = Math.min(5.2 * tau, S.time + dt);
        if (S.time - S.lastRec >= 0.02) {
          const t = S.time;
          const vc = S.p.mode === 'charge' ? S.p.E * (1 - Math.exp(-t / tau)) : S.p.E * Math.exp(-t / tau);
          const ur = S.p.mode === 'charge' ? S.p.E - vc : vc;
          S.trace.push([t, vc, ur]);
          S.lastRec = t;
        }
      }
      // 电流（mA）
      const e = Math.exp(-S.time / tau);
      const I = S.p.mode === 'charge' ? (S.p.E / S.p.R) * e : -(S.p.E / S.p.R) * e;
      S.flow += I * dt * 26;
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const { E, R, C } = S.p;
      const tau = R * C;
      const t = S.time;
      const vc = S.p.mode === 'charge' ? E * (1 - Math.exp(-t / tau)) : E * Math.exp(-t / tau);
      const frac = U.clamp(vc / E, 0, 1);
      const I = S.p.mode === 'charge' ? (E / R) * Math.exp(-t / tau) : -(E / R) * Math.exp(-t / tau);

      // ---------- 电路图 ----------
      const x0 = W * 0.055, x1 = W * 0.40;
      const y0 = TOP + 66, y1 = H * 0.74;
      const mx = x1, my = (y0 + y1) / 2;
      const LW = 2.6;
      const wire = { c: 'rgba(190,215,255,.85)', w: LW };

      // 导线（四条边，留出元件位置）
      g.line(x0, y0, x1, y0, wire);            // 上
      g.line(x1, y0, x1, my - 34, wire);       // 右上半（到电容上极板）
      g.line(x1, my + 34, x1, y1, wire);       // 右下半
      g.line(x0, y1, x1, y1, wire);            // 下
      g.line(x0, y0, x0, my - 42, wire);       // 左上半
      g.line(x0, my + 42, x0, y1, wire);       // 左下半

      // 电源（左侧，长线为正极在上）
      const batY = my;
      g.line(x0 - 26, batY - 22, x0 + 26, batY - 22, { c: '#ffe066', w: 3.4 });  // 长线 +
      g.line(x0 - 14, batY - 8, x0 + 14, batY - 8, { c: '#ffe066', w: 3.4 });
      g.line(x0 - 26, batY + 8, x0 + 26, batY + 8, { c: '#ffe066', w: 3.4 });
      g.line(x0 - 14, batY + 22, x0 + 14, batY + 22, { c: '#ffe066', w: 3.4 });
      g.text('E = ' + E.toFixed(1) + ' V', x0 + 44, batY - 12, { s: 12.5, c: '#ffe066', align: 'left', mono: true });
      g.text('+', x0 + 12, batY - 36, { s: 15, c: '#ffe066', align: 'center', w: 700 });
      g.text('−', x0 + 12, batY + 42, { s: 15, c: '#ffe066', align: 'center', w: 700 });

      // 电阻（上边中间）
      const rxC = (x0 + x1) / 2;
      g.rect(rxC - 38, y0 - 12, 76, 24, { fill: 'rgba(30,48,86,.95)', c: '#5dd0ff', w: 2, r: 5 });
      g.text(`R = ${R.toFixed(1)} kΩ`, rxC, y0 - 24, { s: 12.5, c: '#9fe4ff', align: 'center', mono: true });

      // 电容（右边中间，两块水平极板）
      g.line(x1 - 34, my - 14, x1 + 34, my - 14, { c: '#5ef0ae', w: 4 });
      g.line(x1 - 34, my + 14, x1 + 34, my + 14, { c: '#5ef0ae', w: 4 });
      g.text(`C = ${C.toFixed(1)} mF`, x1 - 44, my + 4, { s: 12.5, c: '#5ef0ae', mono: true, align: 'right' });

      // 极板电荷符号（数量随电压变化）
      const nCh = Math.round(frac * 8);
      for (let i = 0; i < 8; i++) {
        const on = i < nCh;
        const px2 = x1 - 30 + i * 8.6;
        g.text('+', px2, my - 22, { s: 12, c: on ? 'rgba(255,180,84,.95)' : 'rgba(255,180,84,.14)', align: 'center', w: 700 });
        g.text('−', px2, my + 34, { s: 12, c: on ? 'rgba(93,208,255,.95)' : 'rgba(93,208,255,.14)', align: 'center', w: 700 });
      }

      // 电流小点（沿回路流动）
      const perim = 2 * ((x1 - x0) + (y1 - y0));
      const ND = 34;
      const gap = perim / ND;
      const ptAt = (d) => {
        d = ((d % perim) + perim) % perim;
        const wTop = x1 - x0, hSide = y1 - y0;
        if (d < wTop) return [x0 + d, y0];                       // 上 → 右
        d -= wTop;
        if (d < hSide) return [x1, y0 + d];                       // 右 ↓
        d -= hSide;
        if (d < wTop) return [x1 - d, y1];                        // 下 ←
        d -= wTop;
        return [x0, y1 - d];                                      // 左 ↑
      };
      const dotCol = S.p.mode === 'charge' ? 'rgba(255,224,102,.95)' : 'rgba(93,208,255,.95)';
      for (let i = 0; i < ND; i++) {
        const p = ptAt(S.flow + i * gap);
        // 避开元件区域
        const nearBat = Math.abs(p[0] - x0) < 4 && Math.abs(p[1] - my) < 52;
        const nearCap = Math.abs(p[0] - x1) < 4 && Math.abs(p[1] - my) < 40;
        const nearRes = Math.abs(p[1] - y0) < 4 && Math.abs(p[0] - rxC) < 44;
        if (nearBat || nearCap || nearRes) continue;
        g.circle(p[0], p[1], 2.6, { fill: dotCol });
      }

      // 电路标注
      g.text(S.p.mode === 'charge' ? '闭合开关：电源给电容充电' : '断开电源：电容通过 R 放电', (x0 + x1) / 2, y1 + 30, { s: 13, c: 'rgba(190,215,255,.85)', align: 'center' });

      // ---------- 右侧曲线 ----------
      const gx = W * 0.47, gw = W * 0.50;
      const gy = TOP + 20;
      const gh = Math.min(285, (H - TOP - 170) * 0.5);
      const xmax = 5 * tau;
      const pts = S.trace;
      g.chart({
        x: gx, y: gy, w: gw, h: gh,
        xmin: 0, xmax, ymin: 0, ymax: E * 1.08,
        series: [
          { pts: pts.map((p) => [p[0], p[1]]), c: '#5ef0ae', w: 2.4, fill: 'rgba(94,240,174,.10)' },
          { pts: pts.map((p) => [p[0], p[2]]), c: '#ffb454', w: 1.8, dash: [5, 4] },
        ],
        hlines: [{ v: 0.632 * E, c: 'rgba(255,255,255,.35)', dash: [3, 5], label: '0.632E' }],
        vlines: [{ v: tau, c: 'rgba(255,224,102,.5)', dash: [4, 4] }],
        xlabel: 't / s（青：Vc，橙虚线：UR）',
        ylabel: 'U / V',
      });
      // τ 标注
      const sxTau = gx + (tau / xmax) * gw;
      g.text('τ', sxTau, gy + 14, { s: 12, c: '#ffe066', align: 'center', mono: true });

      g.chart({
        x: gx, y: gy + gh + 18, w: gw, h: gh,
        xmin: 0, xmax, ymin: -(E / R) * 1.15, ymax: (E / R) * 1.15,
        series: [{ pts: pts.map((p) => [p[0], S.p.mode === 'charge' ? (E / R) * Math.exp(-p[0] / tau) : -(E / R) * Math.exp(-p[0] / tau)]), c: '#5dd0ff', w: 2.2 }],
        xlabel: 'i / mA（充电为正，放电为负）',
        ylabel: 'i / mA',
      });

      // 进度读数
      g.text(`Vc = ${vc.toFixed(2)} V   (${(frac * 100).toFixed(0)}%)`, gx + gw - 12, gy + 26, { s: 13, c: '#5ef0ae', align: 'right', mono: true, bg: 'rgba(7,11,22,.6)' });
    },
    readouts(S) {
      const { E, R, C, mode } = S.p;
      const tau = R * C;
      const t = S.time;
      const vc = mode === 'charge' ? E * (1 - Math.exp(-t / tau)) : E * Math.exp(-t / tau);
      const I = mode === 'charge' ? (E / R) * Math.exp(-t / tau) : -(E / R) * Math.exp(-t / tau);
      const Q = C * vc;
      const frac = (vc / E) * 100;
      return [
        { l: '时间常数 τ = RC', v: `${tau.toFixed(2)} <em>s</em>`, c: 'hi' },
        { l: '时间 t', v: `${t.toFixed(2)} <em>s</em>` },
        { l: '电容电压 Vc', v: `${vc.toFixed(2)} <em>V</em>`, c: 'ok' },
        { l: '电流 i', v: `${Math.abs(I).toFixed(2)} <em>mA</em>` },
        { l: '电容电荷 Q = CVc', v: `${Q.toFixed(2)} <em>mC</em>` },
        { l: '已充 / 剩余', v: `${frac.toFixed(1)}<em>%</em>` },
        { l: '经过 τ 时：充到 63.2%', v: 't = τ', c: 'wide' },
        { l: '经过 5τ 时：完成 99.3%', v: 't = 5τ', c: 'wide' },
      ];
    },
    info: {
      formula: '充电：<i>V</i><sub>C</sub>(<i>t</i>) = <i>E</i>(1 − e<sup>−<i>t</i>/τ</sup>) &nbsp;·&nbsp; 放电：<i>V</i><sub>C</sub>(<i>t</i>) = <i>E</i> e<sup>−<i>t</i>/τ</sup> &nbsp;·&nbsp; τ = <i>RC</i>',
      points: [
        '充电最开始时电流最大（<code>E/R</code>），随着电容电压升高，电流指数衰减。',
        '时间常数 <code>τ = RC</code>：经过 τ 时电压充到 63.2%，经过 5τ 达到 99.3%——工程上认为「充满」。',
        '增大 R 或 C 都会让充电变慢：τ 变大，曲线被「拉长」。',
        '切换到「放电」：把电容当作电源，电压从 E 开始按同样的指数规律衰减。',
      ],
    },
  });
})();