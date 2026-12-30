/* ==========================================================================
   物理实验台 · 光学 Optics —— 3 个实验
   凸透镜成像 / 折射与全反射 / 双缝干涉与单缝衍射
   作者：B站 UP主 善恶潮汐（原创）
   ========================================================================== */
(function () {
  'use strict';
  const U = PB.U, TAU = U.TAU;
  const BG = '#070b16';
  const TOP = 100;

  /* =====================================================================
     16. 凸透镜成像
     ===================================================================== */
  PB.add({
    id: 'lens',
    cat: '光学',
    title: '凸透镜成像',
    desc: '拖动物距 u，看三条特殊光线如何交出实像或虚像；u 跨过 f 的那一刻，像会「跑去无穷远」。',
    params: [
      { key: 'f', label: '焦距 f', min: 4, max: 30, step: 0.5, value: 10, unit: 'cm' },
      { key: 'u', label: '物距 u', min: 2, max: 80, step: 0.5, value: 25, unit: 'cm' },
      { key: 'h', label: '物高 h', min: 1, max: 10, step: 0.5, value: 4, unit: 'cm' },
    ],
    init(S) { S.time = 0; },
    step(S) { /* 静态几何，无需积分 */ },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const { f, u, h } = S.p;

      const nearFocus = Math.abs(u - f) < 0.26;
      let v = nearFocus ? null : (u * f) / (u - f);
      let m = null, h2 = null;
      if (v !== null) { m = -v / u; h2 = m * h; }
      const vD = v === null ? 60 : U.clamp(v, -140, 140);
      const h2D = h2 === null ? h : U.clamp(h2, -140, 140);

      const xmin = Math.min(-u * 1.28, vD < 0 ? vD * 1.28 : 0) - 1.5;
      const xmax = Math.max(vD > 0 ? vD * 1.3 : 7, 7) + 1.5;
      const ymax = Math.max(h, Math.abs(h2D)) * 1.5 + 1;
      const sc = Math.max(1.5, Math.min((W - 120) / (xmax - xmin), (H - TOP - 76) / (2 * ymax)));
      const ox = 62 + (-xmin) * sc;
      const oy = TOP + 26 + (H - TOP - 76) / 2;
      const X = (x) => ox + x * sc;
      const Y = (y) => oy - y * sc;

      // 背景点阵 & 主光轴
      g.dots(20, TOP, W - 20, H - 16, 38);
      g.line(30, oy, W - 24, oy, { c: 'rgba(140,170,255,.35)', w: 1.4 });
      g.text('主光轴', W - 28, oy - 8, { s: 11, c: 'rgba(140,170,255,.55)', align: 'right' });

      // 透镜
      const lh = Math.min(H * 0.25, 205);
      const lx = X(0);
      const bulge = 19;
      g.path([[lx, oy - lh], [lx + bulge, oy - lh * 0.3], [lx + bulge * 0.7, oy], [lx + bulge, oy + lh * 0.3], [lx, oy + lh],
        [lx - bulge, oy + lh * 0.3], [lx - bulge * 0.7, oy], [lx - bulge, oy - lh * 0.3]],
        { close: true, fill: 'rgba(93,208,255,.14)', c: 'rgba(93,208,255,.8)', w: 2 });
      g.line(lx, oy - lh - 16, lx, oy + lh + 16, { c: 'rgba(93,208,255,.18)', w: 1, dash: [4, 6] });
      g.text('凸透镜', lx + 26, oy - lh + 4, { s: 12, c: 'rgba(150,220,255,.9)' });

      // 焦点 / 二倍焦距标记
      const mark = (x, label, hi) => {
        if (x < xmin || x > xmax) return;
        const px = X(x);
        g.line(px, oy - 8, px, oy + 8, { c: hi ? '#ffe066' : 'rgba(255,224,102,.45)', w: hi ? 2 : 1.4 });
        g.text(label, px, oy + 24, { s: hi ? 12.5 : 11, c: hi ? '#ffe066' : 'rgba(255,224,102,.55)', align: 'center', mono: true });
      };
      mark(-f, 'F', true); mark(f, 'F′', true);
      mark(-2 * f, '2F', false); mark(2 * f, '2F′', false);

      // ---------- 三条特殊光线 ----------
      const rayC = 'rgba(255,206,125,.85)';
      const ray2C = 'rgba(125,205,255,.85)';
      const ray3C = 'rgba(186,150,255,.85)';
      const Px = X(-u), Py = Y(h);
      const xRight = X(xmax) + 10;

      // 1) 平行主光轴 → 折射后过 F′
      const L1x = lx, L1y = Y(h);
      g.line(Px, Py, L1x, L1y, { c: rayC, w: 1.9 });
      // 出射方向：从 (0,h) 指向 (f,0)  屏幕向量
      const s1 = (xmax) / f;  // 参数
      g.line(L1x, L1y, X(s1 * f), Y(h - s1 * h), { c: rayC, w: 1.9 });
      if (v !== null && v < 0) {
        g.line(L1x, L1y, X(v), Y(h2), { c: rayC, w: 1.4, dash: [5, 5] });
      }

      // 2) 过光心 → 传播方向不变
      const s2 = xmax / u;
      g.line(Px, Py, lx, oy, { c: ray2C, w: 1.9 });
      g.line(lx, oy, X(s2 * u), Y(-s2 * h), { c: ray2C, w: 1.9 });
      if (v !== null && v < 0) {
        g.line(lx, oy, X(v), Y(h2), { c: ray2C, w: 1.4, dash: [5, 5] });
      }

      // 3) 过焦点 F → 折射后平行主光轴（仅 u > f 时入射光线才经过 F）
      if (u > f + 0.26) {
        const yL3 = (-h * f) / (u - f);
        const L3y = Y(yL3);
        g.line(Px, Py, lx, L3y, { c: ray3C, w: 1.9 });
        g.line(lx, L3y, xRight, L3y, { c: ray3C, w: 1.9 });
      }

      // ---------- 物 ----------
      g.arrow(X(-u), oy, X(-u), Y(h), { c: '#5dd0ff', w: 4, head: 13, headW: 7 });
      g.text('物', X(-u) - 12, Y(h) + 2, { s: 13.5, c: '#5dd0ff', align: 'right', w: 700 });
      g.text(`h = ${h.toFixed(1)} cm`, X(-u) - 12, Y(h) + 20, { s: 11.5, c: 'rgba(150,220,255,.8)', align: 'right', mono: true });

      // ---------- 像 ----------
      if (v !== null) {
        const real = v > 0;
        const col = real ? '#ffb454' : '#c19bff';
        const ix = X(v), iy = Y(h2);
        const top = Math.min(oy, iy), bot = Math.max(oy, iy);
        // 虚线/实线箭头
        if (!real) {
          g.line(ix, oy, ix, iy, { c: col, w: 3.2, dash: [7, 5] });
          g.circle(ix, iy, 6, { fill: col });
        } else {
          g.arrow(ix, oy, ix, iy, { c: col, w: 4, head: 13, headW: 7 });
        }
        const tx = ix + 14 > W - 170 ? ix - 14 : ix + 14;
        const al = ix + 14 > W - 170 ? 'right' : 'left';
        let ly = real ? iy + 22 : iy - 12;
        if (ly > H - 64) ly = iy - 14;
        if (ly < TOP + 56) ly = iy + 22;
        g.text(`${real ? '实像' : '虚像'} · ${Math.abs(h2).toFixed(2)} cm`, tx, ly, { s: 13, c: col, align: al, w: 700, bg: 'rgba(7,11,22,.6)' });
      } else {
        g.text('u = f：出射光平行，不成像', lx + 30, oy - 40, { s: 15, c: '#ffe066', w: 700 });
      }

      // 底部状态
      let st;
      if (v === null) st = 'u = f：不成像（出射光平行射出）';
      else if (u > 2 * f + 0.5) st = 'u > 2f：倒立、缩小的实像（照相机）';
      else if (Math.abs(u - 2 * f) <= 0.5) st = 'u = 2f：倒立、等大的实像';
      else if (u > f) st = 'f < u < 2f：倒立、放大的实像（投影仪）';
      else st = 'u < f：正立、放大的虚像（放大镜）';
      g.text(st, 24, H - 24, { s: 14, c: '#ffe6b8', align: 'left', bg: 'rgba(7,11,22,.65)' });
    },
    readouts(S) {
      const { f, u, h } = S.p;
      const near = Math.abs(u - f) < 0.26;
      const v = near ? null : (u * f) / (u - f);
      const m = v === null ? null : -v / u;
      let nature = '—';
      if (v !== null) {
        nature = (m < 0 ? '倒立' : '正立') + '、' + (Math.abs(m) > 1.02 ? '放大' : Math.abs(m) < 0.98 ? '缩小' : '等大') + '、' + (v > 0 ? '实像' : '虚像');
      } else nature = '不成像';
      return [
        { l: '物距 u', v: `${u.toFixed(1)} <em>cm</em>` },
        { l: '焦距 f', v: `${f.toFixed(1)} <em>cm</em>` },
        { l: '像距 v', v: v === null ? '∞' : `${v.toFixed(2)} <em>cm</em>`, c: 'hi' },
        { l: '放大率 m = −v/u', v: m === null ? '—' : `${m.toFixed(2)}` },
        { l: '像高 h′ = mh', v: v === null ? '—' : `${(m * h).toFixed(2)} <em>cm</em>` },
        { l: '像的性质', v: nature, c: 'ok wide' },
        { l: '1/u + 1/v', v: v === null ? '—' : `${(1 / u + 1 / v).toFixed(3)}` },
        { l: '1/f', v: `${(1 / f).toFixed(3)}` },
      ];
    },
    info: {
      formula: '<span class="frac"><span>1</span><span><i>u</i></span></span> + <span class="frac"><span>1</span><span><i>v</i></span></span> = <span class="frac"><span>1</span><span><i>f</i></span></span> &nbsp;·&nbsp; <i>m</i> = <span class="frac"><span><i>h</i>′</span><span><i>h</i></span></span> = −<span class="frac"><span><i>v</i></span><span><i>u</i></span></span>',
      points: [
        '三条特殊光线交点即像的位置：<b>①平行主轴的光线折射后过 F′；②过光心的光线方向不变；③过 F 的光线折射后平行主轴。</b>',
        'u > 2f：倒立缩小的实像（照相机）；f < u < 2f：倒立放大的实像（投影仪）；u < f：正立放大的虚像（放大镜）。',
        '当 u → f 时，像距 v → ∞；跨过 f 之后实像变成虚像——像「跳」到了透镜另一侧。',
        '实像可以用光屏承接（光线真实会聚）；虚像是折射光反向延长线的交点（虚线）。',
      ],
    },
  });

  /* =====================================================================
     17. 折射与全反射
     ===================================================================== */
  // 常用介质折射率（上方、下方两个介质共用一组快捷预设）
  const N_PRESETS = [
    { v: 1.0, label: '空气 1.00' },
    { v: 1.33, label: '水 1.33' },
    { v: 1.5, label: '玻璃 1.50' },
    { v: 2.42, label: '钻石 2.42' },
  ];

  // 折射计算：下方介质 n₁ 是入射介质，上方介质 n₂ 是出射介质（界面水平，法线竖直）
  //   n₁ sin θ₁ = n₂ sin θ₂；仅当 n₁ > n₂（光密 → 光疏）才有临界角 sin θc = n₂/n₁
  //   反射率用菲涅尔公式（非偏振光取 s、p 偏振的平均），T = 1 − R
  function refrCalc(S) {
    const n1 = S.p.n1, n2 = S.p.n2, th1 = (S.p.th * Math.PI) / 180;
    const sin1 = Math.sin(th1);
    const sin2 = (n1 * sin1) / n2;
    const tir = sin2 > 1 + 1e-12;                  // 折射角无解 → 全反射
    const th2 = tir ? null : Math.asin(Math.min(1, sin2));
    const thc = n1 > n2 ? Math.asin(n2 / n1) : null;
    let R = 1;
    if (!tir) {
      const c1 = Math.cos(th1), c2 = Math.cos(th2);
      const rs = (n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2);
      const rp = (n2 * c1 - n1 * c2) / (n2 * c1 + n1 * c2);
      R = (rs * rs + rp * rp) / 2;
    }
    return { n1, n2, th1, sin1, sin2, tir, th2, thc, R };
  }

  PB.add({
    id: 'refraction',
    cat: '光学',
    title: '折射与全反射',
    desc: '光从下方介质 n₁ 射入上方介质 n₂：n₁ sin θ₁ = n₂ sin θ₂。上下两种介质的折射率都能调（上方默认空气 n₂ = 1.00）；从光密射向光疏且入射角超过临界角时，折射光消失，只剩反射——全反射。',
    params: [
      { key: 'n1', label: '下方介质（入射）折射率 n₁', min: 1.0, max: 2.5, step: 0.01, value: 1.5, digits: 2, presets: N_PRESETS },
      { key: 'n2', label: '上方介质（出射）折射率 n₂', min: 1.0, max: 2.5, step: 0.01, value: 1.0, digits: 2, presets: N_PRESETS },
      { key: 'th', label: '入射角 θ₁', min: 0, max: 89, step: 1, value: 40, unit: '°' },
    ],
    init(S) { S.time = 0; },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const { n1, n2, th1, tir, th2, thc, R } = refrCalc(S);
      const same = Math.abs(n1 - n2) < 1e-9;

      const cx = W * 0.5, cy = TOP + (H - TOP) * 0.5;
      const L = Math.min(W * 0.36, (H - TOP) * 0.40);

      // 两种介质背景：折射率越大，底色越「浓」（压在较暗的底色上，保证左上标题可读）
      const tint = (n) => Math.min(0.30, Math.max(0, (n - 1) * 0.22));
      g.rect(0, 0, W, cy, { fill: 'rgba(10,17,36,.94)' });
      g.rect(0, 0, W, cy, { fill: U.rgba('#2a66c4', tint(n2)) });
      g.rect(0, cy, W, H - cy, { fill: 'rgba(10,17,36,.94)' });
      g.rect(0, cy, W, H - cy, { fill: U.rgba('#1f5e8e', tint(n1)) });
      g.line(0, cy, W, cy, { c: 'rgba(140,190,255,.55)', w: 2 });
      // 界面纹理
      for (let x = 12; x < W; x += 34) g.line(x, cy + 5, x + 16, cy + 5, { c: 'rgba(140,190,255,.14)', w: 1 });

      // 介质标签
      const upperName = Math.abs(n2 - 1) < 0.005 ? '空气' : '介质';
      g.text(`上方${upperName}  n₂ = ${n2.toFixed(2)}`, 24, cy - 22, { s: 14, c: 'rgba(200,225,255,.9)', w: 600 });
      g.text(`下方介质  n₁ = ${n1.toFixed(2)}`, 24, cy + 34, { s: 14, c: '#bfe4ff', w: 600 });
      // 光疏 / 光密关系提示
      const rel = same ? 'n₁ = n₂：折射率相同，光不偏折（θ₂ = θ₁）'
        : n1 > n2 ? `n₁ > n₂：光密 → 光疏（可能全反射，θc = ${((thc * 180) / Math.PI).toFixed(1)}°）`
          : 'n₁ < n₂：光疏 → 光密（不会全反射，折射光靠近法线）';
      g.text(rel, 24, cy - 46, { s: 12, c: same ? 'rgba(160,180,210,.8)' : (n1 > n2 ? 'rgba(255,170,120,.82)' : 'rgba(130,220,255,.82)') });

      // 法线
      g.line(cx, cy - L * 1.08, cx, cy + L * 1.08, { c: 'rgba(255,255,255,.35)', w: 1.4, dash: [6, 6] });
      g.text('法线', cx + 8, cy - L * 1.0, { s: 11.5, c: 'rgba(255,255,255,.5)' });

      // 入射光（从左下方射向界面中心）
      const sx = cx - L * Math.sin(th1), sy = cy + L * Math.cos(th1);
      const rayIn = '#ffe066';
      // 入射光亮度
      g.line(sx, sy, cx, cy, { c: rayIn, w: 3.2 });
      g.arrow((sx + cx) / 2 - Math.sin(th1) * 16, (sy + cy) / 2 + Math.cos(th1) * 16, (sx + cx) / 2 + Math.sin(th1) * 10, (sy + cy) / 2 - Math.cos(th1) * 10,
        { c: rayIn, w: 3, head: 11 });
      g.text(`入射光`, sx - 8, sy + 16, { s: 12.5, c: rayIn, align: 'center', mono: true });

      // 反射光（右下）：亮度随反射率 R 变化；R = 0（如 n₁ = n₂）时不画
      const rx = cx + L * Math.sin(th1), ry = cy + L * Math.cos(th1);
      const aR = R > 1e-4 ? 0.25 + 0.75 * R : 0;
      if (aR > 0) {
        g.line(cx, cy, rx, ry, { c: `rgba(255,224,102,${aR})`, w: 2.8 });
        g.arrow(cx + Math.sin(th1) * L * 0.45, cy + Math.cos(th1) * L * 0.45, cx + Math.sin(th1) * L * 0.62, cy + Math.cos(th1) * L * 0.62,
          { c: `rgba(255,224,102,${Math.min(1, aR + 0.05)})`, w: 2.4, head: 10 });
        g.text(`反射光`, rx + 6, ry + 16, { s: 12.5, c: 'rgba(255,224,102,.85)', align: 'left', mono: true });
      }

      // 折射光（右上）
      let fx = 0, fy = 0;
      if (!tir) {
        fx = cx + L * Math.sin(th2); fy = cy - L * Math.cos(th2);
        const T = 1 - R;
        g.line(cx, cy, fx, fy, { c: `rgba(125,225,255,${0.3 + 0.7 * T})`, w: 3 });
        g.arrow(cx + Math.sin(th2) * L * 0.42, cy - Math.cos(th2) * L * 0.42, cx + Math.sin(th2) * L * 0.6, cy - Math.cos(th2) * L * 0.6,
          { c: `rgba(125,225,255,${0.35 + 0.65 * T})`, w: 2.6, head: 11 });
        g.text('折射光', fx + 8, fy - 6, { s: 12.5, c: '#7de1ff', mono: true });
      } else {
        g.text('全反射！没有折射光', cx + 16, cy - 62, { s: 18, c: '#ff8a5c', w: 700 });
        // 闪烁提示
        const pulse = 0.5 + 0.5 * Math.sin(S.time * 6);
        g.circle(cx, cy, 16 + pulse * 8, { c: `rgba(255,138,92,${0.35 + 0.3 * pulse})`, w: 2 });
      }
      g.circle(cx, cy, 5, { fill: '#ffe066' });

      // 角度弧：入射角、反射角、折射角
      const arc = (r, a0, a1, col) => g.arc(cx, cy, r, a0, a1, { c: col, w: 1.6 });
      // 从法线向下（+y，屏幕角 π/2）到入射光方向（屏幕角 = atan2(sy-cy, sx-cx)）
      const angIn = Math.atan2(sy - cy, sx - cx);      // 左下：约 (π/2, π)
      const angRef = Math.atan2(ry - cy, rx - cx);     // 右下：(0, π/2)
      arc(52, Math.min(Math.PI / 2, angIn), Math.max(Math.PI / 2, angIn), '#ffe066');
      g.text(`θ₁ = ${S.p.th}°`, cx - 64, cy + 62, { s: 12.5, c: '#ffe066', mono: true, align: 'center' });
      if (aR > 0) {
        arc(40, Math.min(Math.PI / 2, angRef), Math.max(Math.PI / 2, angRef), 'rgba(255,224,102,.7)');
        g.text(`θ₁′ = ${S.p.th}°`, cx + 66, cy + 56, { s: 12, c: 'rgba(255,224,102,.8)', mono: true, align: 'center' });
      }
      if (!tir) {
        const angOut = Math.atan2(fy - cy, fx - cx);     // 右上：(-π/2, 0)
        arc(46, Math.min(-Math.PI / 2, angOut), Math.max(-Math.PI / 2, angOut), '#7de1ff');
        g.text(`θ₂ = ${((th2 * 180) / Math.PI).toFixed(1)}°`, cx + 74, cy - 54, { s: 12.5, c: '#7de1ff', mono: true, align: 'center' });
      }

      // 临界角标注
      if (thc !== null) {
        const cxm = cx - L * 0.96 * Math.sin(thc), cym = cy + L * 0.96 * Math.cos(thc);
        g.line(cx, cy, cxm, cym, { c: 'rgba(255,138,92,.4)', w: 1.4, dash: [3, 6] });
        g.text(`临界角 θc = ${((thc * 180) / Math.PI).toFixed(1)}°`, cx - L * 0.96 * Math.sin(thc) - 4, cy + L * 0.96 * Math.cos(thc) + 14,
          { s: 11.5, c: 'rgba(255,150,110,.85)', align: 'right', mono: true });
      }
    },
    // 时间推进（用于全反射闪烁）
    step(S, dt) { S.time += dt; },
    readouts(S) {
      const { n1, n2, sin1, sin2, tir, th2, thc, R } = refrCalc(S);
      const deg = (r) => `${((r * 180) / Math.PI).toFixed(1)}°`;
      const same = Math.abs(n1 - n2) < 1e-9;
      return [
        { l: '下方介质 n₁（入射）', v: n1.toFixed(2) },
        { l: '上方介质 n₂（出射）', v: n2.toFixed(2) },
        { l: '入射角 θ₁', v: `${S.p.th}°` },
        { l: '折射角 θ₂', v: tir ? '—' : deg(th2), c: tir ? 'warn' : 'hi' },
        { l: '全反射临界角 θc', v: thc === null ? '—' : deg(thc) },
        { l: '状态', v: tir ? '全反射' : (same ? '不偏折' : '折射 + 反射'), c: tir ? 'warn' : 'ok' },
        { l: '反射率 R（菲涅尔）', v: `${(R * 100).toFixed(1)}<em>%</em>` },
        { l: '透射率 T = 1 − R', v: `${((1 - R) * 100).toFixed(1)}<em>%</em>` },
        { l: 'n₁ sin θ₁', v: `${(n1 * sin1).toFixed(3)}` },
        { l: 'n₂ sin θ₂', v: tir ? '—' : `${sin2.toFixed(3)}` },
      ];
    },
    info: {
      formula: '<i>n</i><sub>1</sub> sin <i>θ</i><sub>1</sub> = <i>n</i><sub>2</sub> sin <i>θ</i><sub>2</sub> &nbsp;·&nbsp; 全反射临界角 sin <i>θ</i><sub>c</sub> = <span class="frac"><span><i>n</i><sub>2</sub></span><span><i>n</i><sub>1</sub></span></span> &nbsp;(仅当 <i>n</i><sub>1</sub> &gt; <i>n</i><sub>2</sub>)',
      points: [
        '折射定律：<code>n₁ sin θ₁ = n₂ sin θ₂</code>。n₁ 是下方入射介质的折射率，n₂ 是上方出射介质的折射率（默认 1.00，即空气）；两者都可以在右侧调整或手动输入。',
        'n₁ &gt; n₂（光密 → 光疏）时折射角大于入射角，折射光偏离法线；n₁ &lt; n₂（光疏 → 光密）时折射角小于入射角，折射光靠向法线；n₁ = n₂ 时 <code>θ₂ = θ₁</code>，光不偏折（R = 0，全部透射）。',
        '全反射只可能发生在光密射向光疏时：入射角增大到临界角 θc（<code>sin θc = n₂/n₁</code>）时折射角达到 90°；再大一些，<b>折射光完全消失，全部被反射回去</b>——全反射。光疏 → 光密没有临界角，永远不会全反射。',
        '反射率按菲涅尔公式（非偏振光取 s、p 偏振的平均）计算：<code>r<sub>s</sub> = (n₁cosθ₁ − n₂cosθ₂)/(n₁cosθ₁ + n₂cosθ₂)</code>，<code>r<sub>p</sub> = (n₂cosθ₁ − n₁cosθ₂)/(n₂cosθ₁ + n₁cosθ₂)</code>，<code>R = ½(r<sub>s</sub>² + r<sub>p</sub>²)</code>，透射率 <code>T = 1 − R</code>。',
        '光纤通信、内窥镜、夏天路面上的「海市蜃楼」都利用了全反射；钻石（n = 2.42）射向空气时临界角只有约 24°，所以格外闪耀。试试玻璃 1.50 → 水 1.33（θc ≈ 62.5°）、玻璃 1.50 → 钻石 2.42（光疏 → 光密，不会全反射）。',
      ],
    },
  });

  /* =====================================================================
     18. 双缝干涉与单缝衍射
     ===================================================================== */
  PB.add({
    id: 'diffraction',
    cat: '光学',
    title: '双缝干涉与单缝衍射',
    desc: '两条缝的干涉条纹被一条缝的衍射包络调制。调波长还能看到颜色从紫到红的变化。',
    params: [
      { key: 'lam', label: '波长 λ', min: 400, max: 700, step: 5, value: 550, unit: 'nm' },
      { key: 'd', label: '双缝间距 d', min: 0.05, max: 0.5, step: 0.01, value: 0.15, digits: 2, unit: 'mm' },
      { key: 'a', label: '单缝宽度 a', min: 0.02, max: 0.2, step: 0.005, value: 0.05, digits: 3, unit: 'mm' },
      { key: 'L', label: '缝到屏的距离 L', min: 0.5, max: 5, step: 0.1, value: 2, unit: 'm' },
    ],
    init(S) { S.time = 0; },
    step(S, dt) { S.time += dt; },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const lamNm = S.p.lam;
      const lam = lamNm * 1e-9;
      const d = S.p.d * 1e-3;
      const a = S.p.a * 1e-3;
      const L = S.p.L;

      const dx = (lam * L) / d;             // 条纹间距 m
      const xmax = 10 * dx;                 // 屏幕半宽 m
      const [cr, cg, cb] = U.wavelengthToRGB(lamNm);
      const colCss = `rgb(${cr},${cg},${cb})`;
      const colCssSoft = `rgba(${cr},${cg},${cb},.75)`;

      // ---------- 上：屏上的条纹 ----------
      const sx0 = 30, sx1 = W - 30, sy0 = TOP + 14, sh = 92;
      const N = 640;
      g.rect(sx0 - 2, sy0 - 2, sx1 - sx0 + 4, sh + 4, { fill: '#03060f', c: 'rgba(140,170,255,.25)', w: 1, r: 8 });
      const intensity = (x) => {
        const theta = Math.atan(x / L);
        const s = Math.sin(theta);
        const u1 = (Math.PI * d * s) / lam;
        const u2 = (Math.PI * a * s) / lam;
        const sinc = u2 === 0 ? 1 : Math.sin(u2) / u2;
        return Math.pow(Math.cos(u1), 2) * sinc * sinc;
      };
      const sw = (sx1 - sx0) / N;
      for (let i = 0; i < N; i++) {
        const x = -xmax + ((i + 0.5) / N) * 2 * xmax;
        const I0 = Math.max(0, intensity(x));
        const b = Math.pow(I0, 0.72);       // 略微提亮暗部
        g.rect(sx0 + i * sw, sy0, sw + 0.6, sh, { fill: `rgb(${Math.round(cr * b)},${Math.round(cg * b)},${Math.round(cb * b)})` });
      }
      // 条纹位置标尺
      g.text('屏上光强分布（条纹图样）', sx1 - 4, sy0 - 8, { s: 12, c: 'rgba(190,215,255,.8)', align: 'right' });

      // Δx 标注
      const xToPx = (x) => sx0 + ((x + xmax) / (2 * xmax)) * (sx1 - sx0);
      const dxPx = xToPx(dx) - xToPx(0);
      if (dxPx > 12) {
        const ay = sy0 + sh + 20;
        g.line(xToPx(0), ay, xToPx(dx), ay, { c: '#ffe066', w: 1.6 });
        g.line(xToPx(0), ay - 5, xToPx(0), ay + 5, { c: '#ffe066', w: 1.6 });
        g.line(xToPx(dx), ay - 5, xToPx(dx), ay + 5, { c: '#ffe066', w: 1.6 });
        g.text(`Δx = λL/d = ${(dx * 1000).toFixed(2)} mm`, xToPx(dx / 2), ay + 18, { s: 12, c: '#ffe066', align: 'center', mono: true });
      }

      // ---------- 下：光强曲线 ----------
      const cy0 = sy0 + sh + 46;
      const chh = H - cy0 - 74;
      const pts = [], env = [];
      for (let i = 0; i <= 500; i++) {
        const x = -xmax + (i / 500) * 2 * xmax;
        const theta = Math.atan(x / L), s = Math.sin(theta);
        const u2 = (Math.PI * a * s) / lam;
        const sinc = u2 === 0 ? 1 : Math.sin(u2) / u2;
        const I = intensity(x);
        pts.push([x * 1000, I]);
        env.push([x * 1000, sinc * sinc]);
      }
      g.chart({
        x: 30, y: cy0, w: W - 60, h: chh,
        xmin: -xmax * 1000, xmax: xmax * 1000, ymin: 0, ymax: 1.05,
        series: [
          { pts: env, c: 'rgba(255,255,255,.28)', w: 1.4, dash: [5, 5] },
          { pts, c: colCss, w: 2.2, fill: `rgba(${cr},${cg},${cb},.18)` },
        ],
        xlabel: '屏上位置 x / mm　（虚线：单缝衍射包络）',
        xlabelOut: true,
        ylabel: '相对光强 I / I₀',
      });

      // 公式文字
      g.text(`λ = ${lamNm} nm　d = ${S.p.d} mm　a = ${S.p.a} mm　L = ${L.toFixed(1)} m`, W - 40, cy0 + 20, { s: 12, c: 'rgba(190,215,255,.8)', align: 'right', mono: true });
    },
    readouts(S) {
      const lam = S.p.lam * 1e-9, d = S.p.d * 1e-3, a = S.p.a * 1e-3, L = S.p.L;
      const dx = (lam * L) / d;
      const wEnv = (2 * lam * L) / a;
      return [
        { l: '条纹间距 Δx = λL/d', v: `${(dx * 1000).toFixed(2)} <em>mm</em>`, c: 'hi' },
        { l: '中央包络宽 2λL/a', v: `${(wEnv * 1000).toFixed(1)} <em>mm</em>` },
        { l: '包络内亮纹数 ≈ 2d/a', v: `${(2 * d / a).toFixed(1)}` },
        { l: '波长 λ', v: `${S.p.lam} <em>nm</em>` },
        { l: '双缝间距 d', v: `${S.p.d.toFixed(2)} <em>mm</em>` },
        { l: '单缝宽度 a', v: `${S.p.a.toFixed(3)} <em>mm</em>` },
        { l: '缝屏距 L', v: `${L.toFixed(1)} <em>m</em>` },
        { l: '第 1 级明纹 sin θ₁ = λ/d', v: `${(lam / d).toFixed(4)}` },
      ];
    },
    info: {
      formula: '<i>I</i> = <i>I</i><sub>0</sub> · cos²<span style="font-size:.9em">(</span><span class="frac"><span>π<i>d</i> sin θ</span><span>λ</span></span><span style="font-size:.9em">)</span> · <span style="font-size:.9em">[</span><span class="frac"><span>sin(π<i>a</i> sin θ / λ)</span><span>π<i>a</i> sin θ / λ</span></span><span style="font-size:.9em">]</span>²',
      points: [
        '双缝干涉：光程差 <code>Δ = d sinθ</code>，等于波长整数倍处加强（明纹），半波长奇数倍处减弱（暗纹）。',
        '单缝衍射的包络来自缝宽 a：<code>a sinθ = kλ</code> 处是衍射暗纹（图中虚线包络的零点）。',
        '条纹间距 <code>Δx = λL/d</code>：波长越长（越红）条纹越宽；双缝越近条纹越宽。',
        '把「双缝间距 d」调小到接近「单缝宽度 a」——干涉条纹会宽得铺满整个包络；波长从 400 nm 拖到 700 nm，条纹颜色和间距同时变化。',
      ],
    },
  });
})();