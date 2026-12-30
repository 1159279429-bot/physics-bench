/* ==========================================================================
   物理实验台 · 热与统计 Thermal & Statistical —— 2 个实验
   气体分子动理论 / 扩散与布朗运动
   作者：B站 UP主 善恶潮汐（原创）
   ========================================================================== */
(function () {
  'use strict';
  const U = PB.U, TAU = U.TAU;
  const BG = '#070b16';
  const TOP = 100;

  function gasSpawn(S) {
    const N = S.p.N;
    const sig = Math.sqrt(S.p.T);
    S.ps = [];
    for (let i = 0; i < N; i++) {
      S.ps.push({
        x: PB.rng.next(S), y: PB.rng.next(S),
        vx: U.gauss(S) * sig,
        vy: U.gauss(S) * sig,
      });
    }
  }

  function diffSpawn(S) {
    S.ps = [];
    for (let i = 0; i < S.p.N; i++) {
      S.ps.push({
        x: 0.04 + PB.rng.next(S) * 0.36,
        y: 0.04 + PB.rng.next(S) * 0.92,
        x0: 0, y0: 0,
      });
    }
    for (const p of S.ps) { p.x0 = p.x; p.y0 = p.y; }
    S.time = 0;
    S.track = [];
  }

  /* =====================================================================
     19. 气体分子动理论
     ===================================================================== */
  PB.add({
    id: 'gas',
    cat: '热与统计',
    title: '气体分子动理论',
    desc: '一群分子在盒子里乱撞。温度越高，速度分布越「胖」——右侧直方图与麦克斯韦分布曲线吻合。',
    params: [
      { key: 'T', label: '温度 T', min: 50, max: 800, step: 10, value: 200, unit: 'K' },
      { key: 'N', label: '分子数 N', min: 60, max: 320, step: 20, value: 180, reset: true },
    ],
    init(S) {
      S.time = 0;
      S.lastT = S.p.T;
      S.ps = [];
      PB.rng.seed(S);            // 固定随机数种子，便于时间轴回看时复现同一团气体
      gasSpawn(S);
    },
    onParam(S, key) {
      if (key === 'T') {
        const ratio = Math.sqrt(S.p.T / Math.max(1, S.lastT));
        if (S.ps) for (const p of S.ps) { p.vx *= ratio; p.vy *= ratio; }
        S.lastT = S.p.T;
      }
    },
    step(S, dt) {
      if (S.ps.length !== S.p.N) gasSpawn(S);
      S.time += dt;
      for (const p of S.ps) {
        p.x += (p.vx * dt) / 10;   // 盒子宽 10 m，坐标归一化 0..1
        p.y += (p.vy * dt) / 10;
        if (p.x < 0) { p.x = -p.x; p.vx = Math.abs(p.vx); }
        else if (p.x > 1) { p.x = 2 - p.x; p.vx = -Math.abs(p.vx); }
        if (p.y < 0) { p.y = -p.y; p.vy = Math.abs(p.vy); }
        else if (p.y > 1) { p.y = 2 - p.y; p.vy = -Math.abs(p.vy); }
      }
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const T = S.p.T;
      const vrms = Math.sqrt(2 * T);

      // 盒子
      const bx0 = 28, bx1 = W * 0.60, by0 = TOP + 16, by1 = H - 26;
      const bw = bx1 - bx0, bh = by1 - by0;
      g.rect(bx0, by0, bw, bh, { fill: 'rgba(10,17,36,.9)', c: 'rgba(140,170,255,.45)', w: 2, r: 6 });
      // 坐标（归一化 → 像素）
      const PX = (x) => bx0 + 6 + x * (bw - 12);
      const PY = (y) => by0 + 6 + y * (bh - 12);

      // 分子
      for (const p of S.ps) {
        const v = Math.hypot(p.vx, p.vy);
        const rel = v / vrms;
        let col;
        if (rel < 0.5) col = U.mix('#4f7dff', '#5dd0ff', rel / 0.5);
        else if (rel < 1.1) col = U.mix('#5dd0ff', '#ffe066', (rel - 0.5) / 0.6);
        else col = U.mix('#ffe066', '#ff6b81', U.clamp((rel - 1.1) / 0.9, 0, 1));
        g.circle(PX(p.x), PY(p.y), 3.1, { fill: col });
      }

      g.text('盒子边长 10 m（归一化坐标）', bx0 + 10, by0 + 22, { s: 11.5, c: 'rgba(140,170,255,.65)' });
      g.text(`N = ${S.p.N}　T = ${T} K`, bx0 + 10, by1 - 12, { s: 12.5, c: 'rgba(190,215,255,.85)', mono: true });

      // ---------- 速度分布直方图 ----------
      const hx = Math.max(bx1 + 26, W * 0.64);
      const hw = W - hx - 22;
      const hy = TOP + 36, hh = Math.min(H - TOP - 110, 330);
      if (hw > 110) {
        const vmax = 4.4 * Math.sqrt(T);
        const nb = 26;
        const dv = vmax / nb;
        const counts = new Float32Array(nb);
        let sumV = 0, sumV2 = 0;
        for (const p of S.ps) {
          const v = Math.hypot(p.vx, p.vy);
          sumV += v; sumV2 += v * v;
          const b = Math.floor(v / dv);
          if (b >= 0 && b < nb) counts[b]++;
        }
        const dens = counts.map((c) => c / (S.ps.length * dv));
        // 理论：2D 麦克斯韦速率分布 f(v) = (v/T) exp(−v²/(2T))
        const theory = [];
        let fmax = 0;
        for (let i = 0; i <= 200; i++) {
          const v = (i / 200) * vmax;
          const f = (v / T) * Math.exp(-(v * v) / (2 * T));
          if (f > fmax) fmax = f;
          theory.push([v, f]);
        }
        let dmax = 0;
        for (const d of dens) if (d > dmax) dmax = d;
        const ymax = Math.max(fmax, dmax) * 1.15;

        const SX = (v) => hx + (v / vmax) * hw;
        const SY = (d) => hy + hh - (d / ymax) * hh;

        g.rect(hx - 8, hy - 28, hw + 20, hh + 66, { fill: 'rgba(9,15,30,.75)', c: 'rgba(140,170,255,.22)', w: 1, r: 12 });
        g.text('速率分布', hx, hy - 10, { s: 12.5, c: 'rgba(190,215,255,.9)' });
        g.text(`T = ${T} K　N = ${S.p.N}`, hx + hw, hy - 10, { s: 11.5, c: 'rgba(190,215,255,.8)', align: 'right', mono: true });

        // 直方图柱
        for (let i = 0; i < nb; i++) {
          const x0 = SX(i * dv), x1 = SX((i + 1) * dv);
          const y = SY(dens[i]);
          g.rect(x0 + 0.5, y, Math.max(1, x1 - x0 - 1), hy + hh - y, { fill: 'rgba(93,208,255,.42)' });
        }
        // 理论曲线
        g.path(theory.map((p) => [SX(p[0]), SY(p[1])]), { c: '#ffb454', w: 2.4 });
        // 轴
        g.line(hx, hy + hh, hx + hw, hy + hh, { c: 'rgba(140,170,255,.4)', w: 1.2 });
        g.line(hx, hy, hx, hy + hh, { c: 'rgba(140,170,255,.4)', w: 1.2 });
        // v_rms 标记
        const xr = SX(Math.min(vrms, vmax));
        g.line(xr, hy, xr, hy + hh, { c: 'rgba(255,224,102,.55)', w: 1.4, dash: [4, 4] });
        g.text('v_rms', xr, hy + 12, { s: 11, c: '#ffe066', align: 'center', mono: true });
        g.text('v / (m·s⁻¹)', hx + hw, hy + hh + 16, { s: 11, c: 'rgba(150,170,210,.75)', align: 'right' });
        g.text('f(v)  橙线 = 麦克斯韦分布（2D）', hx, hy + hh + 36, { s: 11, c: 'rgba(255,180,84,.8)' });

        // 三个特征速率卡片
        const cardY = hy + hh + 78;
        const cardH = 126;
        if (cardY + cardH < H - 16) {
          g.rect(hx - 8, cardY, hw + 20, cardH, { fill: 'rgba(9,15,30,.6)', c: 'rgba(140,170,255,.18)', w: 1, r: 12 });
          g.text('三个特征速率（2D 麦克斯韦分布）', hx, cardY + 24, { s: 12, c: 'rgba(190,215,255,.85)' });
          const rows = [
            ['#6fe3ff', '最概然速率 v_p = √T', `${Math.sqrt(T).toFixed(2)} m/s`],
            ['#5ef0ae', '平均速率 ⟨v⟩ = √(πT/2)', `${Math.sqrt(Math.PI * T / 2).toFixed(2)} m/s`],
            ['#ffb454', '方均根速率 v_rms = √(2T)', `${Math.sqrt(2 * T).toFixed(2)} m/s`],
          ];
          rows.forEach((r, i) => {
            const yy = cardY + 50 + i * 26;
            g.circle(hx + 6, yy - 4, 4, { fill: r[0] });
            g.text(r[1], hx + 18, yy, { s: 11.5, c: 'rgba(210,225,255,.9)' });
            g.text(r[2], hx + hw, yy, { s: 11.5, c: r[0], align: 'right', mono: true });
          });
        }

        // 平均速率 / 方均根
        S._vMean = sumV / S.ps.length;
        S._vRms = Math.sqrt(sumV2 / S.ps.length);
      }
    },
    readouts(S) {
      const T = S.p.T;
      let sumV = 0, sumV2 = 0;
      for (const p of S.ps) { const v = Math.hypot(p.vx, p.vy); sumV += v; sumV2 += v * v; }
      const n = S.ps.length || 1;
      return [
        { l: '温度 T', v: `${T} <em>K</em>` },
        { l: '分子数 N', v: `${S.ps.length}` },
        { l: 'v_rms（实测）', v: `${Math.sqrt(sumV2 / n).toFixed(2)} <em>m/s</em>`, c: 'hi' },
        { l: '理论 v_rms = √(2T)', v: `${Math.sqrt(2 * T).toFixed(2)} <em>m/s</em>` },
        { l: '平均速率 ⟨v⟩（实测）', v: `${(sumV / n).toFixed(2)} <em>m/s</em>` },
        { l: '最概然速率 √T', v: `${Math.sqrt(T).toFixed(2)} <em>m/s</em>` },
        { l: '平均动能 ⟨Ek⟩ = T', v: `${T} <em>（k_B=1）</em>` },
        { l: '2D 分布峰值位置', v: `v = √T`, c: 'wide' },
      ];
    },
    info: {
      formula: '<i>f</i>(<i>v</i>) = <span class="frac"><span><i>v</i></span><span><i>T</i></span></span> e<sup>−<i>v</i>²/(2<i>T</i>)</sup> &nbsp;(2D) &nbsp;·&nbsp; <i>v</i><sub>rms</sub> = √(2<i>k</i><sub>B</sub><i>T</i>/<i>m</i>)',
      points: [
        '气体分子在做永不停息的无规则运动：温度越高，速率越大，分布曲线越宽、峰值越低。',
        '温度是<b>分子平均动能的标志</b>：这里取 k_B = m = 1，平均动能 <Ek> = T。',
        '蓝色的是慢分子、红黄色的是快分子——整体始终服从麦克斯韦速率分布（橙色曲线）。',
        '容器壁受到的压强来自大量分子持续的碰撞；把 T 拉到 800 K，看看分子是不是「炸」了。',
      ],
    },
  });

  /* =====================================================================
     20. 扩散与布朗运动
     ===================================================================== */
  PB.add({
    id: 'diffusion',
    cat: '热与统计',
    title: '扩散与布朗运动',
    desc: '粒子从左边出发做无规则运动，逐渐铺满整个盒子。下方直方图显示浓度如何从「一边倒」变成均匀。',
    params: [
      { key: 'step', label: '每步位移（温度）', min: 1, max: 10, step: 0.5, value: 3, unit: 'cm' },
      { key: 'N', label: '粒子数 N', min: 60, max: 600, step: 20, value: 260, reset: true },
    ],
    init(S) {
      S.time = 0;
      S.ps = [];
      S.track = [];
      PB.rng.seed(S);            // 固定随机数种子，便于时间轴回看时复现同一条轨迹
      diffSpawn(S);
    },
    step(S, dt) {
      if (S.ps.length !== S.p.N) diffSpawn(S);
      S.time += dt;
      const len = (S.p.step / 100) * Math.sqrt(dt * 60);   // 归一化位移：step=3cm 约等于每帧走盒宽的 3%
      for (const p of S.ps) {
        const a = PB.rng.next(S) * TAU;
        p.x += Math.cos(a) * len;
        p.y += Math.sin(a) * len;
        // 反射边界
        if (p.x < 0.005) p.x = 0.01 - p.x;
        else if (p.x > 0.995) p.x = 1.99 - p.x;
        if (p.y < 0.005) p.y = 0.01 - p.y;
        else if (p.y > 0.995) p.y = 1.99 - p.y;
      }
      // 追踪第 0 个粒子的轨迹
      const p0 = S.ps[0];
      S.track.push([p0.x, p0.y]);
      if (S.track.length > 420) S.track.shift();
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);

      const bx0 = 30, bx1 = W - 30, by0 = TOP + 14, by1 = H - 272;
      const bw = bx1 - bx0, bh = Math.max(120, by1 - by0);
      const PX = (x) => bx0 + 8 + x * (bw - 16);
      const PY = (y) => by0 + 8 + y * (bh - 16);

      g.rect(bx0, by0, bw, bh, { fill: 'rgba(10,17,36,.9)', c: 'rgba(140,170,255,.4)', w: 2, r: 6 });
      // 初始区域标记
      const split = PX(0.42);
      g.line(split, by0 + 8, split, by0 + bh - 8, { c: 'rgba(140,170,255,.14)', w: 1, dash: [5, 6] });

      // 轨迹（第 0 个粒子）
      if (S.track.length > 1) {
        g.path(S.track.map((p) => [PX(p[0]), PY(p[1])]), { c: 'rgba(255,180,84,.35)', w: 1.4 });
      }
      // 粒子
      for (let i = 0; i < S.ps.length; i++) {
        const p = S.ps[i];
        if (i === 0) g.circle(PX(p.x), PY(p.y), 5, { fill: '#ffb454' });
        else g.circle(PX(p.x), PY(p.y), 3, { fill: 'rgba(93,208,255,.85)' });
      }
      g.text('初始分布区域', bx0 + 14, by0 + 22, { s: 11.5, c: 'rgba(165,190,235,.9)', bg: 'rgba(10,17,36,.82)' });
      g.text('橙色 = 被追踪的 1 号粒子（初始都挤在左侧虚线内）', bx0 + 14, by1 - 14, { s: 11.5, c: 'rgba(165,190,235,.8)', bg: 'rgba(10,17,36,.82)' });

      // ---------- 下方：沿 x 的浓度直方图 ----------
      const hx0 = bx0 + 10, hx1 = bx1 - 10;
      const hy0 = by1 + 34, hy1 = H - 68;
      const nb = 24;
      const counts = new Array(nb).fill(0);
      for (const p of S.ps) {
        const b = Math.min(nb - 1, Math.max(0, Math.floor(p.x * nb)));
        counts[b]++;
      }
      const avg = S.ps.length / nb;
      const mx = Math.max(avg * 2.2, ...counts, 1);
      const cw = (hx1 - hx0) / nb;
      g.rect(hx0 - 6, hy0 - 20, hx1 - hx0 + 12, hy1 - hy0 + 26, { fill: 'rgba(9,15,30,.72)', c: 'rgba(140,170,255,.2)', w: 1, r: 10 });
      g.text('浓度分布（沿 x 方向各区间粒子数）', hx0, hy0 - 6, { s: 11.5, c: 'rgba(190,215,255,.85)' });
      for (let i = 0; i < nb; i++) {
        const hgt = (counts[i] / mx) * (hy1 - hy0 - 8);
        g.rect(hx0 + i * cw + 1, hy1 - hgt, cw - 2, hgt, { fill: 'rgba(93,208,255,.5)' });
      }
      // 均匀分布参考线
      const yAvg = hy1 - (avg / mx) * (hy1 - hy0 - 8);
      g.line(hx0, yAvg, hx1, yAvg, { c: 'rgba(255,224,102,.7)', w: 1.4, dash: [5, 5] });
      g.text('均匀分布', hx1 - 4, yAvg - 6, { s: 11, c: '#ffe066', align: 'right', mono: true });
      g.line(hx0, hy1, hx1, hy1, { c: 'rgba(140,170,255,.4)', w: 1.2 });
    },
    readouts(S) {
      const n = S.ps.length || 1;
      let msd = 0, mx2 = 0;
      for (const p of S.ps) {
        const dx = p.x - p.x0, dy = p.y - p.y0;
        msd += dx * dx + dy * dy;
        mx2 += dx * dx;
      }
      msd /= n; mx2 /= n;
      // 盒子宽 10 m（模型单位）：归一化坐标 ×10 = 米
      const mPerUnit = 10;
      const msdM = msd * mPerUnit * mPerUnit;
      const t = Math.max(S.time, 1e-6);
      const D = msdM / (4 * t);          // 2D: MSD = 4Dt
      return [
        { l: '时间 t', v: `${S.time.toFixed(1)} <em>s</em>` },
        { l: '粒子数 N', v: `${n}` },
        { l: '均方位移 ⟨r²⟩', v: `${msdM.toFixed(2)} <em>m²</em>`, c: 'hi' },
        { l: '扩散系数 D = ⟨r²⟩/4t', v: `${D.toFixed(2)} <em>m²/s</em>` },
        { l: '⟨x²⟩（一维）', v: `${(mx2 * mPerUnit * mPerUnit).toFixed(2)} <em>m²</em>` },
        { l: '每步位移', v: `${S.p.step.toFixed(1)} <em>cm</em>` },
        { l: '规律', v: '⟨r²⟩ ∝ t（正常扩散）', c: 'wide' },
      ];
    },
    info: {
      formula: '<i>D</i> = <span class="frac"><span>⟨<i>r</i>²⟩</span><span>4<i>t</i></span></span> &nbsp;(二维) &nbsp;·&nbsp; 浓度 <i>c</i>(<i>x</i>,<i>t</i>) 趋于均匀 &nbsp;·&nbsp; <i>D</i> ∝ <i>T</i>',
      points: [
        '布朗运动：悬浮微粒被大量分子从各个方向不均匀地撞击，走出曲折的无规则路径（橙色轨迹）。',
        '虽然每个粒子完全随机，但统计上位移的平方平均值与时间成正比：<code>⟨r²⟩ = 4Dt</code>——这就是「扩散」。',
        '一开始粒子都挤在左侧；随着时间推移，直方图从一边倒变成平直——<b>浓度趋于均匀</b>。',
        '把「每步位移」调大（相当于升温），扩散系数 D 变大，混合得更快。',
      ],
    },
  });
})();