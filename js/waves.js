/* ==========================================================================
   物理实验台 · 波与振动 Waves —— 4 个实验
   波的叠加与拍频 / 双源水波干涉 / 受迫振动与共振 / 多普勒效应
   作者：B站 UP主 善恶潮汐（原创）
   ========================================================================== */
(function () {
  'use strict';
  const U = PB.U, TAU = U.TAU;
  const BG = '#070b16';
  const TOP = 100;

  /* =====================================================================
     8. 波的叠加与拍频
     ===================================================================== */
  PB.add({
    id: 'wave',
    cat: '波与振动',
    title: '波的叠加与拍频',
    desc: '两列同向传播的波叠在一起：频率相同看相位，频率接近就出现「一拍一拍」的包络。',
    params: [
      { key: 'f1', label: '波 1 频率 f₁', min: 0.5, max: 4, step: 0.05, value: 1.0, unit: 'Hz' },
      { key: 'f2', label: '波 2 频率 f₂', min: 0.5, max: 4, step: 0.05, value: 1.2, unit: 'Hz' },
      { key: 'a2', label: '振幅比 A₂ / A₁', min: 0, max: 1.5, step: 0.05, value: 1, digits: 2 },
      { key: 'phi', label: '波 2 相位差 φ', min: 0, max: 360, step: 5, value: 0, unit: '°' },
    ],
    init(S) { S.time = 0; },
    step(S, dt) { S.time += dt; },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const { f1, f2, a2, phi } = S.p;
      const c = 2;              // 波速 2 m/s（固定）
      const xmax = 12;          // 屏幕显示 12 m
      const t = S.time;
      const ph = (phi * Math.PI) / 180;
      const k1 = (TAU * f1) / c, k2 = (TAU * f2) / c;
      const w1 = TAU * f1, w2 = TAU * f2;

      const top = TOP + 12, bot = H - 34;
      const laneH = (bot - top) / 3;
      const x0 = 24, x1 = W - 24;
      const A1 = laneH * 0.205;
      const N = 380;

      const lanes = [
        { cy: top + laneH * 0.5, label: '波 1', col: '#5dd0ff', sub: `y₁ = A₁ sin(2πf₁t − k₁x)   f₁ = ${f1.toFixed(2)} Hz` },
        { cy: top + laneH * 1.5, label: '波 2', col: '#ffb454', sub: `y₂ = A₂ sin(2πf₂t − k₂x + φ)   f₂ = ${f2.toFixed(2)} Hz` },
        { cy: top + laneH * 2.5, label: '合成', col: '#ffe066', sub: 'y = y₁ + y₂' },
      ];

      lanes.forEach((ln, li) => {
        g.line(x0, ln.cy, x1, ln.cy, { c: 'rgba(140,170,255,.18)', w: 1, dash: [3, 6] });
        g.text(ln.label, x0 + 4, ln.cy - laneH * 0.34, { s: 13, c: ln.col, w: 700 });
        g.text(ln.sub, x0 + 44, ln.cy - laneH * 0.34, { s: 11, c: 'rgba(150,170,210,.75)', mono: true });
      });

      // 合成波包络线（±(A1+A2)）
      {
        const cy = lanes[2].cy;
        const env = A1 * (1 + a2);
        g.line(x0, cy - env, x1, cy - env, { c: 'rgba(255,224,102,.22)', w: 1, dash: [4, 5] });
        g.line(x0, cy + env, x1, cy + env, { c: 'rgba(255,224,102,.22)', w: 1, dash: [4, 5] });
      }

      // 采样并绘制三条曲线
      const p1 = [], p2 = [], ps = [];
      for (let i = 0; i <= N; i++) {
        const f = i / N;
        const x = f * xmax;
        const px = x0 + f * (x1 - x0);
        const y1 = Math.sin(k1 * x - w1 * t);
        const y2 = a2 * Math.sin(k2 * x - w2 * t + ph);
        p1.push([px, lanes[0].cy - y1 * A1]);
        p2.push([px, lanes[1].cy - y2 * A1]);
        ps.push([px, lanes[2].cy - (y1 + y2) * A1]);
      }
      g.path(p1, { c: lanes[0].col, w: 2.2 });
      g.path(p2, { c: lanes[1].col, w: 2.2 });
      // 合成波：填充到中线
      const cyc = lanes[2].cy;
      const fillPts = [[ps[0][0], cyc]].concat(ps, [[ps[ps.length - 1][0], cyc]]);
      g.path(fillPts, { close: true, fill: 'rgba(255,224,102,.10)', noStroke: true });
      g.path(ps, { c: lanes[2].col, w: 2.8 });

      // 底部说明
      const df = Math.abs(f1 - f2);
      const txt = df < 0.02
        ? (ph === 0 ? '同频同相：处处相长，合成波振幅加倍' : (Math.abs(phi - 180) < 6 ? '同频反相：处处相消' : '同频、相位差固定：合成波仍是同频正弦波'))
        : `拍频 Δf = |f₁ − f₂| = ${df.toFixed(2)} Hz → 每 ${(1 / df).toFixed(2)} s 出现一次「拍」`;
      g.text(txt, 24, H - 24, { s: 12.5, c: 'rgba(190,215,255,.85)', align: 'left', bg: 'rgba(7,11,22,.55)' });
    },
    readouts(S) {
      const { f1, f2, a2, phi } = S.p;
      const df = Math.abs(f1 - f2);
      // 当前显示范围内合成波的峰值
      const c = 2, t = S.time, ph = (phi * Math.PI) / 180;
      let peak = 0;
      for (let i = 0; i < 300; i++) {
        const x = (i / 300) * 12;
        const y = Math.sin((TAU * f1 / c) * x - TAU * f1 * t) + a2 * Math.sin((TAU * f2 / c) * x - TAU * f2 * t + ph);
        if (Math.abs(y) > peak) peak = Math.abs(y);
      }
      return [
        { l: '拍频 |f₁ − f₂|', v: df < 0.02 ? '0（同频）' : `${df.toFixed(2)} <em>Hz</em>`, c: 'hi' },
        { l: '拍周期 1/Δf', v: df < 0.02 ? '—' : `${(1 / df).toFixed(2)} <em>s</em>` },
        { l: '最大振幅 A₁ + A₂', v: `${(1 + a2).toFixed(2)} <em>（A₁=1）</em>` },
        { l: '当前合成峰值', v: `${peak.toFixed(2)} <em>（A₁=1）</em>`, c: 'ok' },
        { l: '波长 λ₁ = c/f₁', v: `${(c / f1).toFixed(2)} <em>m</em>` },
        { l: '波长 λ₂ = c/f₂', v: `${(c / f2).toFixed(2)} <em>m</em>` },
        { l: '相位差 φ', v: `${phi}°`, c: 'wide' },
      ];
    },
    info: {
      formula: '当 <i>f</i><sub>1</sub> ≈ <i>f</i><sub>2</sub>：&nbsp; <i>y</i> = 2<i>A</i> cos(2π·<span class="frac"><span>Δ<i>f</i></span><span>2</span></span><i>t</i>) · sin(2π<span class="frac"><span><i>f</i><sub>1</sub>+<i>f</i><sub>2</sub></span><span>2</span></span><i>t</i>)',
      points: [
        '两列波在同一点相加：<b>同相叠加振幅变大（相长），反相叠加振幅变小（相消）</b>。',
        '频率接近的两列波叠加，会产生「拍」：合成振幅慢慢变大又变小，<b>拍频 = |f₁ − f₂|</b>。',
        '把 f₂ 调成和 f₁ 一样，再拖相位差 φ：φ = 0° 相长（振幅加倍），φ = 180° 相消。',
        '调音师给钢琴调音时，就是靠听两个音的「拍」来把频率调到一致。',
      ],
    },
  });

  /* =====================================================================
     9. 双源水波干涉
     ===================================================================== */
  PB.add({
    id: 'ripple',
    cat: '波与振动',
    title: '双源水波干涉',
    desc: '两个点波源同时振动——两列波在水面上叠加，形成稳定的加强条纹与减弱条纹。',
    params: [
      { key: 'lam', label: '波长 λ', min: 6, max: 26, step: 1, value: 13, unit: 'cm' },
      { key: 'd', label: '双源间距 d', min: 4, max: 120, step: 2, value: 56, unit: 'cm' },
      {
        key: 'phi', label: '相位关系', kind: 'choice', value: 0, choices: [
          { v: 0, label: '同相' }, { v: 180, label: '反相' }],
      },
      { key: 'spd', label: '时间流速', min: 0.2, max: 2, step: 0.1, value: 1, unit: '×', digits: 1 },
    ],
    init(S) {
      S.time = 0;
      S.RW = 300; S.RH = 0;
      S.off = document.createElement('canvas');
      S.off.width = S.RW;
      S.octx = S.off.getContext('2d');
      S.img = null;
      S.grid = null;
      S.gridD = null;
      // 调色板查找表：深蓝 → 青 → 近白
      S.lut = new Uint8ClampedArray(256 * 3);
      for (let i = 0; i < 256; i++) {
        const v = i / 255;
        S.lut[i * 3] = 6 + 110 * Math.pow(v, 2.4);
        S.lut[i * 3 + 1] = 14 + 196 * Math.pow(v, 1.55);
        S.lut[i * 3 + 2] = 40 + 205 * Math.pow(v, 0.95);
      }
    },
    step(S, dt) { S.time += dt * S.p.spd; },
    draw(g, S) {
      const W = g.W, H = g.H;
      const RW = 300;
      const RH = Math.max(130, Math.round(RW * H / W));
      if (S.RH !== RH) {
        S.RH = RH;
        S.off.height = RH;
        S.img = S.octx.createImageData(RW, RH);
        S.grid = null;
      }
      const WORLD_W = 2.4;                     // 视场宽 2.4 m
      const WORLD_H = (WORLD_W * RH) / RW;
      const lam = S.p.lam / 100;               // m
      const d = S.p.d / 100;                   // m
      const phi = (S.p.phi * Math.PI) / 180;
      const k = TAU / lam;
      const cWave = 0.55;                      // m/s
      const w = TAU * cWave / lam;

      // 预计算每个像素到两个波源的距离（只在 d 改变时重建）
      if (!S.grid || S.gridD !== S.p.d) {
        S.gridD = S.p.d;
        const N = RW * RH;
        const r1 = new Float32Array(N), r2 = new Float32Array(N);
        const e1 = new Float32Array(N), e2 = new Float32Array(N);
        const sx1 = -d / 2, sx2 = d / 2;
        for (let j = 0; j < RH; j++) {
          const y = ((j + 0.5) / RH) * WORLD_H - WORLD_H / 2;
          for (let i = 0; i < RW; i++) {
            const x = ((i + 0.5) / RW) * WORLD_W - WORLD_W / 2;
            const rr1 = Math.hypot(x - sx1, y), rr2 = Math.hypot(x - sx2, y);
            const idx = j * RW + i;
            r1[idx] = rr1; r2[idx] = rr2;
            e1[idx] = 1 / Math.sqrt(0.45 + rr1 * 1.25);
            e2[idx] = 1 / Math.sqrt(0.45 + rr2 * 1.25);
          }
        }
        S.grid = { r1, r2, e1, e2 };
      }
      const { r1, r2, e1, e2 } = S.grid;
      const data = S.img.data;
      const lut = S.lut;
      const N = RW * RH;
      const t = S.time;
      const wt = w * t;
      for (let i = 0; i < N; i++) {
        const z = Math.sin(k * r1[i] - wt) * e1[i] + Math.sin(k * r2[i] - wt + phi) * e2[i];
        let v = z * 0.37 + 0.5;           // 约 −1..1 → 0..1
        if (v < 0) v = 0; else if (v > 1) v = 1;
        const li = (v * 255) | 0;
        const o = i * 4;
        data[o] = lut[li * 3];
        data[o + 1] = lut[li * 3 + 1];
        data[o + 2] = lut[li * 3 + 2];
        data[o + 3] = 255;
      }
      S.octx.putImageData(S.img, 0, 0);
      g.raw.imageSmoothingEnabled = true;
      g.raw.drawImage(S.off, 0, 0, W, H);

      // 顶部柔和暗角，保证标题可读
      const c = g.raw;
      const grd = c.createLinearGradient(0, 0, 0, TOP + 30);
      grd.addColorStop(0, 'rgba(5,9,20,.82)');
      grd.addColorStop(1, 'rgba(5,9,20,0)');
      c.save(); c.fillStyle = grd; c.fillRect(0, 0, W, TOP + 30); c.restore();

      // 波源
      const sc = W / WORLD_W;
      const X = (x) => W / 2 + x * sc;
      const Y = (y) => H / 2 + y * sc;
      const s1x = X(-d / 2), s2x = X(d / 2);
      const phase = Math.sin(-wt) ; // 只为视觉脉动
      [s1x, s2x].forEach((sx, i) => {
        g.circle(sx, Y(0), 15, { c: 'rgba(255,255,255,.35)', w: 2 });
        g.circle(sx, Y(0), 7, { fill: '#ffffff' });
        g.circle(sx, Y(0), 7 + 5 * Math.abs(Math.sin(wt + (i ? phi : 0))), { c: 'rgba(255,255,255,.3)', w: 1.5 });
      });
      // 间距标注
      if (d > 0.12) {
        g.line(s1x, Y(0) + 34, s2x, Y(0) + 34, { c: 'rgba(255,255,255,.7)', w: 1.3 });
        g.line(s1x, Y(0) + 28, s1x, Y(0) + 40, { c: 'rgba(255,255,255,.7)', w: 1.3 });
        g.line(s2x, Y(0) + 28, s2x, Y(0) + 40, { c: 'rgba(255,255,255,.7)', w: 1.3 });
        g.text(`d = ${S.p.d} cm`, (s1x + s2x) / 2, Y(0) + 36, { s: 12.5, c: '#fff', align: 'center', mono: true, bg: 'rgba(5,10,22,.68)' });
      }
      g.text(`λ = ${S.p.lam} cm`, W - 24, TOP + 26, { s: 12.5, c: '#fff', align: 'right', mono: true, bg: 'rgba(5,10,22,.6)' });
      g.text('亮纹：两列波同相加强　　暗纹：反相抵消', 20, H - 20, { s: 12.5, c: 'rgba(220,240,255,.9)', bg: 'rgba(5,10,22,.5)' });
    },
    readouts(S) {
      const lam = S.p.lam / 100, d = S.p.d / 100;
      const lambdas = d / lam;
      return [
        { l: '波长 λ', v: `${S.p.lam} <em>cm</em>` },
        { l: '双源间距 d', v: `${S.p.d} <em>cm</em>` },
        { l: 'd / λ', v: `${lambdas.toFixed(2)}` },
        { l: '相位关系', v: S.p.phi === 0 ? '同相' : '反相' },
        { l: '加强条件（同相）', v: '|Δr| = nλ', c: 'wide' },
        { l: '减弱条件（同相）', v: '|Δr| = (n+½)λ', c: 'wide' },
      ];
    },
    info: {
      formula: '路径差 Δ<i>r</i> = |<i>r</i><sub>1</sub> − <i>r</i><sub>2</sub>| = <i>nλ</i> → 加强 &nbsp;·&nbsp; (2<i>n</i>+1)<span class="frac"><span>λ</span><span>2</span></span> → 减弱',
      points: [
        '空间中每一点到两个波源的距离差 Δr 决定了它「加强」还是「减弱」：Δr 是波长整数倍则加强。',
        '这些加强点和减弱点连起来，就是画面上那些从两源之间向外辐射的亮带和暗带——<b>干涉条纹</b>。',
        '把 d 调大（例如 100 cm 以上）或者 λ 调小，条纹会变得更密。',
        '切换到「反相」：两个波源初始反着动，整个图样的明暗会对调。',
      ],
    },
  });

  /* =====================================================================
     10. 受迫振动与共振
     ===================================================================== */
  PB.add({
    id: 'resonance',
    cat: '波与振动',
    title: '受迫振动与共振',
    desc: '驱动力频率接近固有频率时，振幅急剧增大——这就是共振。右边是振幅-频率响应曲线。',
    params: [
      { key: 'f0', label: '固有频率 f₀', min: 0.3, max: 2, step: 0.05, value: 1, unit: 'Hz' },
      { key: 'gam', label: '阻尼 γ', min: 0.05, max: 1, step: 0.05, value: 0.2, unit: 's⁻¹', digits: 2 },
      { key: 'f', label: '驱动频率 f', min: 0.2, max: 2.6, step: 0.01, value: 1, unit: 'Hz' },
    ],
    init(S) { S.time = 0; S.trace = []; S.lastRec = -1; },
    step(S, dt) {
      S.time += dt;
      const { f0, gam, f } = S.p;
      const w0 = TAU * f0, w = TAU * f;
      const A = 1 / Math.sqrt(Math.pow(w0 * w0 - w * w, 2) + Math.pow(2 * gam * w, 2));
      const x = A * Math.cos(w * S.time - Math.atan2(2 * gam * w, w0 * w0 - w * w));
      if (S.time - S.lastRec >= 0.02) {
        S.trace.push([S.time, x]);
        S.lastRec = S.time;
        if (S.trace.length > 2400) S.trace.shift();
      }
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const { f0, gam, f } = S.p;
      const w0 = TAU * f0, w = TAU * f;
      const A = 1 / Math.sqrt(Math.pow(w0 * w0 - w * w, 2) + Math.pow(2 * gam * w, 2));
      const phi = Math.atan2(2 * gam * w, w0 * w0 - w * w);
      const xnow = A * Math.cos(w * S.time - phi);

      g.dots(20, TOP, W - 20, H - 16, 36);

      // ------- 左侧：受迫振子动画 -------
      const yMid = H * 0.60;
      const wallX = Math.max(40, W * 0.045);
      const xEq = W * 0.27;
      const pxA = Math.min(120, 46 * A);   // 视觉振幅（压缩显示）
      const bx = xEq + (xnow * pxA);
      const BW = 68;

      // 墙
      g.rect(wallX - 14, yMid - 74, 14, 148, { fill: 'rgba(40,60,110,.75)', c: 'rgba(140,170,255,.35)', w: 1, r: 3 });

      // 弹簧
      const x0 = wallX, x1 = bx - BW / 2;
      const coils = 14, NP = coils * 10;
      const pts = [];
      for (let i = 0; i <= NP; i++) {
        const fr = i / NP;
        const env = Math.min(1, fr * 12, (1 - fr) * 12);
        pts.push([x0 + (x1 - x0) * fr, yMid + Math.sin(fr * coils * TAU) * 12 * env]);
      }
      g.path(pts, { c: '#5dd0ff', w: 2.4 });

      // 质量块
      g.rect(bx - BW / 2, yMid - BW / 2, BW, BW, { fill: 'rgba(36,64,111,.95)', c: '#5dd0ff', w: 2.2, r: 12 });
      g.text('m', bx, yMid + 2, { s: 22, c: '#eaf5ff', align: 'center', baseline: 'middle', w: 700 });

      // 平衡位置
      g.line(xEq, yMid - 80, xEq, yMid + 86, { c: 'rgba(140,170,255,.3)', w: 1, dash: [4, 6] });

      // 驱动力箭头（周期性向右/左）
      const Fdir = Math.cos(w * S.time);
      const fy = yMid + BW / 2 + 26;
      const fl = 46 * Fdir;
      g.line(bx, fy, bx + fl, fy, { c: '#ffb454', w: 2.6 });
      if (Math.abs(fl) > 4) {
        const dir = Math.sign(fl);
        g.arrow(bx + fl - dir * 8, fy, bx + fl + dir * 2, fy, { c: '#ffb454', w: 2.6, head: 10 });
      }
      g.text('驱动力 F = cos(2πft)', bx, fy + 20, { s: 11.5, c: '#ffb454', align: 'center', mono: true });

      // 振幅标注
      const ax = xEq, ay = yMid - BW / 2 - 22;
      g.line(ax - pxA, ay, ax + pxA, ay, { c: 'rgba(94,240,174,.75)', w: 1.5 });
      g.line(ax - pxA, ay - 4, ax - pxA, ay + 4, { c: 'rgba(94,240,174,.75)', w: 1.5 });
      g.line(ax + pxA, ay - 4, ax + pxA, ay + 4, { c: 'rgba(94,240,174,.75)', w: 1.5 });
      g.text(`稳态振幅 A = ${A.toFixed(2)} m`, ax, ay - 10, { s: 12.5, c: '#5ef0ae', align: 'center', mono: true });

      // ------- 右侧：共振曲线 -------
      const cx = W * 0.50, cw = W * 0.46;
      const cy = TOP + 14, chh = Math.min(290, H * 0.44);
      const curve = [];
      let amax = 0;
      for (let i = 0; i <= 260; i++) {
        const ff = 0.03 + (2.6 * i) / 260;
        const ww = TAU * ff;
        const AA = 1 / Math.sqrt(Math.pow(w0 * w0 - ww * ww, 2) + Math.pow(2 * gam * ww, 2));
        if (AA > amax) amax = AA;
        curve.push([ff, AA]);
      }
      const ymax = amax * 1.1;
      g.chart({
        x: cx, y: cy, w: cw, h: chh,
        xmin: 0, xmax: 2.6, ymin: 0, ymax,
        series: [
          { pts: curve, c: '#5dd0ff', w: 2.4, fill: 'rgba(93,208,255,.10)', dot: [[f, Math.min(A, ymax), 5.5, '#ffb454']] },
        ],
        vlines: [{ v: f0, c: 'rgba(255,224,102,.55)', dash: [4, 4] }],
        xlabel: '驱动频率 f / Hz',
        ylabel: '振幅 A',
      });
      g.text('f₀', cx + (f0 / 2.6) * cw, cy + 16, { s: 12, c: '#ffe066', align: 'center', mono: true });
      g.text(`当前 f = ${f.toFixed(2)} Hz → A = ${A.toFixed(2)} m`, cx + cw - 10, cy + chh + 22, { s: 12.5, c: '#ffb454', align: 'right', mono: true });

      // 底部：x–t（最近 12 s）
      const ty = cy + chh + 40;
      const th = Math.min(320, H - 72 - ty);
      if (th > 70) {
        const t1 = Math.max(12, S.time), t0 = t1 - 12;
        const tpts = S.trace.filter((p) => p[0] >= t0);
        const yA = Math.max(A, 0.2) * 1.2;
        g.chart({
          x: cx, y: ty, w: cw, h: th, xmin: t0, xmax: t1, ymin: -yA, ymax: yA,
          series: [{ pts: tpts, c: '#ffb454', w: 1.8 }],
          xlabel: 'x–t（稳态）',
        });
      }
    },
    readouts(S) {
      const { f0, gam, f } = S.p;
      const w0 = TAU * f0, w = TAU * f;
      const A = 1 / Math.sqrt(Math.pow(w0 * w0 - w * w, 2) + Math.pow(2 * gam * w, 2));
      const phi = Math.atan2(2 * gam * w, w0 * w0 - w * w);
      const wr = Math.sqrt(Math.max(0, w0 * w0 - 2 * gam * gam));
      const fres = wr / TAU;
      const Ares = fres > 0 ? 1 / Math.sqrt(Math.pow(w0 * w0 - wr * wr, 2) + Math.pow(2 * gam * wr, 2)) : A;
      const Q = w0 / (2 * gam);
      return [
        { l: '固有频率 f₀', v: `${f0.toFixed(2)} <em>Hz</em>` },
        { l: '驱动频率 f', v: `${f.toFixed(2)} <em>Hz</em>` },
        { l: '频率比 f / f₀', v: `${(f / f0).toFixed(2)}`, c: 'hi' },
        { l: '稳态振幅 A', v: `${A.toFixed(2)} <em>m</em>`, c: 'ok' },
        { l: '相位滞后 φ', v: `${((phi * 180) / Math.PI).toFixed(0)}<em>°</em>` },
        { l: '共振频率 f_res', v: `${fres.toFixed(2)} <em>Hz</em>` },
        { l: '共振峰值振幅', v: `${Ares.toFixed(2)} <em>m</em>` },
        { l: '品质因数 Q = ω₀/2γ', v: `${Q.toFixed(1)}` },
      ];
    },
    info: {
      formula: '<i>A</i>(<i>ω</i>) = <span class="frac"><span><i>F</i><sub>0</sub> / <i>m</i></span><span>√[(<i>ω</i><sub>0</sub>² − <i>ω</i>²)² + (2<i>γ</i><i>ω</i>)²]</span></span>',
      points: [
        '受迫振动稳定后，振子以<b>驱动频率</b>振动。频率越接近固有频率，振幅越大。',
        '共振时振幅的「尖锐」程度由阻尼决定：<b>γ 越小，峰越尖</b>，品质因数 Q 越高。',
        '当 f = f₀ 时相位滞后恰好 90°——驱动力的节奏与振子的速度同步，每次推都在「使劲」。',
        '把 f 拖到共振峰附近，再看左上角的质量块——它的振幅会明显变大（动画已自动压缩显示）。',
      ],
    },
  });

  /* =====================================================================
     11. 多普勒效应
     ===================================================================== */
  PB.add({
    id: 'doppler',
    cat: '波与振动',
    title: '多普勒效应',
    desc: '声源边跑边发声：前方的波前被挤密（频率变高），后方被拉疏（频率变低）。',
    params: [
      { key: 'vs', label: '声源速度 v_s', min: 0, max: 420, step: 5, value: 90, unit: 'm/s' },
      { key: 'f0', label: '声源频率 f₀', min: 200, max: 500, step: 10, value: 340, unit: 'Hz' },
    ],
    init(S) {
      S.time = 0;
      S.simT = 0;
      S.x = -2;              // 声源在 38 m 宽的世界里的位置
      S.crests = [];
      S.emitAcc = 0;
      S.worldW = 38;
      S.c = 340;             // 声速 m/s
    },
    step(S, dt) {
      const dtS = dt * 0.05;      // 时间缩放：看慢一点才看得清
      S.time += dt;
      S.simT += dtS;
      const c = S.c, f0 = S.p.f0;
      S.x += S.p.vs * dtS;
      // 每过一个周期发射一个波前
      S.emitAcc += dtS;
      const T = 1 / f0;
      let guard = 0;
      while (S.emitAcc >= T && guard < 20) {
        S.emitAcc -= T;
        S.crests.push([S.x, S.simT]);
        guard++;
      }
      // 丢弃跑出画面的波前
      S.crests = S.crests.filter((cr) => c * (S.simT - cr[1]) < 46);
      // 声源跑出右侧 → 从头再来
      if (S.x > S.worldW + 2) {
        S.simT = 0; S.x = -2; S.crests = []; S.emitAcc = 0;
      }
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const c = S.c;
      const sc = W / S.worldW;
      const yMid = H * 0.56;
      const X = (x) => x * sc;

      // 顶部暗角
      const raw = g.raw;
      const grd = raw.createLinearGradient(0, 0, 0, TOP + 30);
      grd.addColorStop(0, 'rgba(5,9,20,.75)');
      grd.addColorStop(1, 'rgba(5,9,20,0)');
      raw.save(); raw.fillStyle = grd; raw.fillRect(0, 0, W, TOP + 30); raw.restore();

      // 波前（圆）
      for (let i = 0; i < S.crests.length; i++) {
        const [cx0, t0] = S.crests[i];
        const age = S.simT - t0;
        const r = c * age * sc;
        const alpha = U.clamp(0.95 - age * 7, 0.12, 0.95);
        g.circle(X(cx0), yMid, r, { c: `rgba(120,215,255,${alpha})`, w: 1.6 });
      }

      // 声源
      const sx = X(S.x), sy = yMid;
      const glow = raw.createRadialGradient(sx, sy, 0, sx, sy, 32);
      glow.addColorStop(0, 'rgba(255,235,180,1)');
      glow.addColorStop(0.35, 'rgba(255,180,84,.85)');
      glow.addColorStop(1, 'rgba(255,180,84,0)');
      raw.save(); raw.fillStyle = glow; raw.beginPath(); raw.arc(sx, sy, 32, 0, TAU); raw.fill(); raw.restore();
      g.circle(sx, sy, 7, { fill: '#fff3d0' });

      // 速度箭头
      const vlen = (S.p.vs / 420) * 140;
      if (vlen > 6) {
        g.arrow(sx - 16, sy - 30, sx - 16 + vlen, sy - 30, { c: '#ffe066', w: 2.6, head: 10 });
        g.text(`v_s = ${S.p.vs} m/s  (马赫 ${(S.p.vs / c).toFixed(2)})`, sx - 16, sy - 42, { s: 12, c: '#ffe066', mono: true });
      } else {
        g.text(`v_s = 0（静止声源）`, sx - 12, sy - 34, { s: 12, c: '#ffe066', mono: true });
      }

      // 两个静止观察者
      const obsR = W - 28, obsL = 28;
      const drawObs = (ox, label, fPrime, note) => {
        g.line(ox, yMid - 16, ox, yMid + 16, { c: 'rgba(255,255,255,.5)', w: 1.5 });
        g.circle(ox, yMid, 14, { c: 'rgba(255,255,255,.5)', w: 2 });
        g.circle(ox, yMid, 5, { fill: '#fff' });
        g.text(label, ox, yMid + 44, { s: 12.5, c: '#dff1ff', align: ox > W / 2 ? 'right' : 'left', mono: true, bg: 'rgba(5,10,22,.75)' });
        g.text(fPrime, ox, yMid + 64, { s: 14.5, c: '#ffe066', align: ox > W / 2 ? 'right' : 'left', mono: true, w: 700, bg: 'rgba(5,10,22,.75)' });
        g.text(note, ox, yMid + 84, { s: 11, c: 'rgba(160,185,230,.8)', align: ox > W / 2 ? 'right' : 'left', bg: 'rgba(5,10,22,.75)' });
      };
      const vs = S.p.vs, f0 = S.p.f0;
      let fFront, fBack, nFront, nBack;
      if (vs < c - 1) {
        fFront = f0 * c / (c - vs);
        fBack = f0 * c / (c + vs);
        nFront = `前方（接近）：波前挤密，${fFront.toFixed(0)} Hz`;
        nBack = `后方（远离）：波前拉疏，${fBack.toFixed(0)} Hz`;
      } else {
        fFront = Infinity;
        fBack = f0 * c / (c + vs);
        nFront = '超过声速 → 激波（马赫锥）';
        nBack = `后方：${fBack.toFixed(0)} Hz`;
      }
      drawObs(obsR, '观察者 B（前方）', vs < c - 1 ? `f′ = ${fFront.toFixed(0)} Hz` : 'f′ → ∞（激波）', nFront);
      drawObs(obsL, '观察者 A（后方）', `f′ = ${fBack.toFixed(0)} Hz`, nBack);

      // 激波提示
      if (vs >= c) {
        g.text('超音速飞行：所有波前被压在一个圆锥面上 → 音爆', 24, H - 22, { s: 13.5, c: '#ff9f6e', align: 'left', bg: 'rgba(7,11,22,.7)' });
      } else if (vs > 0) {
        g.text('波纹间距 = 波长：前方变短（蓝移），后方变长（红移）', 24, H - 22, { s: 12.5, c: 'rgba(190,215,255,.8)', align: 'left', bg: 'rgba(7,11,22,.55)' });
      }
    },
    readouts(S) {
      const c = S.c, vs = S.p.vs, f0 = S.p.f0;
      const mach = vs / c;
      const out = [
        { l: '声速 c', v: `${c} <em>m/s</em>` },
        { l: '声源速度 v_s', v: `${vs} <em>m/s</em>` },
        { l: '马赫数 v_s / c', v: `${mach.toFixed(2)}`, c: mach >= 1 ? 'warn' : '' },
        { l: '声源频率 f₀', v: `${f0} <em>Hz</em>` },
      ];
      if (vs < c) {
        out.push({ l: '前方频率 f′ = f₀·c/(c−v_s)', v: `${(f0 * c / (c - vs)).toFixed(0)} <em>Hz</em>`, c: 'hi wide' });
        out.push({ l: '后方频率 f′ = f₀·c/(c+v_s)', v: `${(f0 * c / (c + vs)).toFixed(0)} <em>Hz</em>`, c: 'hi wide' });
        out.push({ l: '前方波长 λ′ = (c−v_s)/f₀', v: `${((c - vs) / f0).toFixed(3)} <em>m</em>` });
        out.push({ l: '后方波长 λ′ = (c+v_s)/f₀', v: `${((c + vs) / f0).toFixed(3)} <em>m</em>` });
      } else {
        out.push({ l: '前方', v: '激波（马赫锥）', c: 'warn wide' });
        out.push({ l: '后方频率 f′', v: `${(f0 * c / (c + vs)).toFixed(0)} <em>Hz</em>`, c: 'hi wide' });
      }
      return out;
    },
    info: {
      formula: '<i>f</i>′ = <i>f</i><sub>0</sub> · <span class="frac"><span><i>c</i></span><span><i>c</i> ∓ <i>v</i><sub>s</sub></span></span> &nbsp;&nbsp;（− 靠近，+ 远离）',
      points: [
        '声源运动时，它「前方」的波前被挤压在一起：波长变短、频率变高（音调变尖）。',
        '「后方」的波前被拉开：波长变长、频率变低（音调变沉）。这就是救护车驶过时「呜——→呜」的原因。',
        '波前之间的实际间距不是固定的：前方 <code>λ′ = (c − v_s)/f₀</code>，后方 <code>λ′ = (c + v_s)/f₀</code>。',
        '当 v_s ≥ c（马赫数 ≥ 1）：声源追上了自己的波，所有波前叠成圆锥形激波面 → 音爆。',
      ],
    },
  });
})();