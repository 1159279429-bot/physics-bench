/* ==========================================================================
   物理实验台 · 力学 Mechanics —— 7 个实验
   抛体运动 / 弹簧振子 / 单摆 / 双摆 / 一维碰撞 / 斜面与摩擦 / 万有引力轨道
   作者：B站 UP主 善恶潮汐（原创）
   ========================================================================== */
(function () {
  'use strict';
  const U = PB.U, TAU = U.TAU;
  const BG = '#070b16';
  const TOP = 100; // 画布上方留给标题的安全高度

  /* =====================================================================
     1. 抛体运动
     ===================================================================== */
PB.add({
    id: 'projectile',
    cat: '力学',
    title: '抛体运动',
    desc: '初速度、抛射角、空气阻力、可自由设定的重力加速度 g，以及地面与水平面的夹角 β——看轨迹如何变化。',
    params: [
      { key: 'v0', label: '初速度 v₀', min: 5, max: 40, step: 1, value: 18, unit: 'm/s', reset: true },
      { key: 'angle', label: '抛射角 θ（相对水平）', min: 5, max: 85, step: 1, value: 45, unit: '°', reset: true },
      { key: 'drag', label: '空气阻力系数 k', min: 0, max: 0.12, step: 0.005, value: 0, digits: 3, reset: true },
      {
        key: 'g', label: '重力加速度 g', min: 0.5, max: 30, step: 0.01, value: 9.8, digits: 2, unit: 'm/s²', reset: true,
        presets: [
          { v: 1.62, label: '月球 1.62' },
          { v: 3.71, label: '火星 3.71' },
          { v: 9.8, label: '地球 9.8' },
          { v: 24.8, label: '木星 24.8' },
        ],
      },
      { key: 'beta', label: '地面与水平面夹角 β', min: -45, max: 45, step: 1, value: 0, unit: '°', reset: true },
    ],
    init(S) {
      S.time = 0;
      S.x = 0; S.y = 0;
      const th = (S.p.angle * Math.PI) / 180;
      const be = (S.p.beta * Math.PI) / 180;
      S.th = th; S.be = be;
      S.tanB = Math.tan(be);
      S.cosB = Math.cos(be);
      S.vx = S.p.v0 * Math.cos(th);
      S.vy = S.p.v0 * Math.sin(th);
      S.trail = [];
      S.landed = false;
      S.landT = 0; S.range = 0; S.landX = 0; S.landY = 0;
      S.hMax = 0; S.hMaxX = 0;
      S.lastRec = -1;
      const g = S.p.g, v0 = S.p.v0;
      S.H0 = Math.pow(v0 * Math.sin(th), 2) / (2 * g);                                  // 无阻力最大高度（相对水平面）
      S.T0 = Math.max(0, (2 * v0 * Math.sin(th - be)) / (g * S.cosB));                 // 无阻力落回坡面的时间
      S.R0 = Math.max(0, (v0 * v0 * (Math.sin(2 * th - be) - Math.sin(be))) / (g * S.cosB * S.cosB)); // 沿坡面的理论射程
      // 画面范围（含坡面向上/向下延伸的部分）
      const landX0 = S.R0 * S.cosB, landY0 = S.R0 * Math.sin(be);
      S.wMaxX = Math.max(landX0 * 1.1, S.H0 * 1.5, 6);
      S.wMaxY = Math.max(S.H0 * 1.32, landY0 * 1.08, 3);
      S.wMinY = Math.min(0, landY0 * 1.12);
      // 抛射方向不高于坡面：小球一出发就落在坡面上
      if (th <= be + 1e-9) { S.landed = true; S.landT = 0; S.range = 0; S.landX = 0; S.landY = 0; }
    },
    step(S, dt) {
      if (S.landed) return;
      const k = S.p.drag, g = S.p.g;
      const px = S.x, py = S.y;
      const gp = py - px * S.tanB;                 // 步前离坡面的竖直距离
      if (k === 0) {
        // 无阻力：抛物线有解析解，直接按精确公式推进一个步长（没有数值积分偏差）
        S.x += S.vx * dt;
        S.y += S.vy * dt - 0.5 * g * dt * dt;
        S.vy -= g * dt;
      } else {
        // 有阻力：a = −g ĵ − k|v|v，用四阶龙格-库塔积分
        const ax = (vx, vy) => -k * Math.hypot(vx, vy) * vx;
        const ay = (vx, vy) => -g - k * Math.hypot(vx, vy) * vy;
        const v1x = S.vx, v1y = S.vy;
        const a1x = ax(v1x, v1y), a1y = ay(v1x, v1y);
        const v2x = S.vx + 0.5 * dt * a1x, v2y = S.vy + 0.5 * dt * a1y;
        const a2x = ax(v2x, v2y), a2y = ay(v2x, v2y);
        const v3x = S.vx + 0.5 * dt * a2x, v3y = S.vy + 0.5 * dt * a2y;
        const a3x = ax(v3x, v3y), a3y = ay(v3x, v3y);
        const v4x = S.vx + dt * a3x, v4y = S.vy + dt * a3y;
        const a4x = ax(v4x, v4y), a4y = ay(v4x, v4y);
        S.x += (dt / 6) * (v1x + 2 * v2x + 2 * v3x + v4x);
        S.y += (dt / 6) * (v1y + 2 * v2y + 2 * v3y + v4y);
        S.vx += (dt / 6) * (a1x + 2 * a2x + 2 * a3x + a4x);
        S.vy += (dt / 6) * (a1y + 2 * a2y + 2 * a3y + a4y);
      }
      S.time += dt;
      if (S.y > S.hMax) { S.hMax = S.y; S.hMaxX = S.x; }
      const yg = S.x * S.tanB;                      // 坡面高度 y = x·tanβ
      if (S.y <= yg && (S.vy - S.vx * S.tanB) < 0) {
        // 线性插值出穿过坡面的准确位置，避免步长带来的落点越界误差
        const gn = S.y - yg;
        let f = (gp - gn) !== 0 ? gp / (gp - gn) : 1;
        f = U.clamp(f, 0, 1);
        S.landed = true;
        S.landT = S.time - (1 - f) * dt;
        S.landX = px + f * (S.x - px);
        S.landY = S.landX * S.tanB;
        S.range = Math.hypot(S.landX, S.landY);     // 沿坡面（地面）量到发射点的距离
        S.x = S.landX; S.y = S.landY;
        S.trail.push([S.x, S.landY, Math.hypot(S.vx, S.vy)]);
        return;
      }
      if (S.time - S.lastRec >= 0.012) {
        S.trail.push([S.x, S.y, Math.hypot(S.vx, S.vy)]);
        S.lastRec = S.time;
        if (S.trail.length > 2600) S.trail.shift();
      }
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const padL = 64, padR = 46, padT = TOP + 16, padB = 92;   // 底部留出工具栏与 x 轴刻度的空间
      const pw = W - padL - padR, ph = H - padT - padB;
      const spanY = S.wMaxY - S.wMinY;
      const sc = Math.min(pw / S.wMaxX, ph / spanY);
      const ox = padL;
      const oy = padT + ph + S.wMinY * sc;                       // 世界底部（坡面最低处）贴住画面下沿
      const X = (x) => ox + x * sc;
      const Y = (y) => oy - y * sc;
      const tanB = S.tanB;
      const GY = (x) => oy - x * tanB * sc;                     // 坡面在 x 处的像素纵坐标
      const xL = -ox / sc, xR = (W - ox) / sc;                  // 画布左右边缘对应的世界 x

      // 地面（坡面）以下填充 + 平行斜线纹理
      {
        const c = g.raw;
        c.save();
        c.beginPath();
        c.moveTo(0, GY(xL)); c.lineTo(W, GY(xR)); c.lineTo(W, H); c.lineTo(0, H); c.closePath();
        c.clip();
        c.fillStyle = 'rgba(22,36,70,.6)';
        c.fillRect(0, 0, W, H);
        c.strokeStyle = 'rgba(140,170,255,.09)';
        c.lineWidth = 1;
        c.beginPath();
        for (let k = 10; k < 300; k += 12) {
          const ya = GY(xL) + k, yb = GY(xR) + k;
          if (Math.min(ya, yb) > H) break;
          c.moveTo(0, ya); c.lineTo(W, yb);
        }
        c.stroke();
        c.restore();
      }

      // 横向参考网格（高度刻度）
      const stepX = U.niceStep(S.wMaxX, 7);
      const stepY = U.niceStep(spanY * 0.8, 5);
      for (let y = stepY; y <= S.wMaxY + 1e-9; y += stepY) {
        g.line(ox, Y(y), ox + S.wMaxX * sc, Y(y), { c: 'rgba(140,170,255,.07)', w: 1 });
      }

      // 坡面线
      g.line(0, GY(xL), W, GY(xR), { c: 'rgba(150,180,255,.62)', w: 1.8 });

      // x 轴刻度（沿坡面）
      for (let x = 0; x <= S.wMaxX + 1e-9; x += stepX) {
        const px = X(x), py = GY(x);
        g.line(px, py, px, py + 6, { c: 'rgba(140,170,255,.5)', w: 1 });
        g.text(U.fmt(x, x < 10 ? 1 : 0), px, py + 21, { s: 10.5, c: 'rgba(140,160,200,.8)', align: 'center', mono: true });
      }
      g.text('x / m', W - 26, GY(xR) + 21, { s: 10.5, c: 'rgba(140,160,200,.55)', align: 'right' });

      // y 轴（过发射点的竖直参考线）与刻度
      g.line(X(0), Y(0), X(0), Y(S.wMaxY) - 2, { c: 'rgba(140,170,255,.28)', w: 1, dash: [4, 4] });
      for (let y = stepY; y <= S.wMaxY + 1e-9; y += stepY) {
        g.line(ox - 5, Y(y), ox, Y(y), { c: 'rgba(140,170,255,.45)', w: 1 });
        g.text(U.fmt(y, y < 10 ? 1 : 0), ox - 9, Y(y) + 3.5, { s: 10.5, c: 'rgba(140,160,200,.8)', align: 'right', mono: true });
      }
      g.text('y / m', ox + 9, Math.max(padT + 12, Y(S.wMaxY) - 2), { s: 10.5, c: 'rgba(140,160,200,.55)' });

      // 水平参考线、坡角 β 与抛射角 θ
      {
        const x0p = X(0), y0p = Y(0);
        if (Math.abs(S.be) > 0.005) {
          const Lh = Math.min(160, X(S.wMaxX) - x0p + 30);
          g.line(x0p, y0p, x0p + Lh, y0p, { c: 'rgba(255,255,255,.3)', w: 1.2, dash: [5, 5] });
          g.text('水平面', x0p + Lh + 5, y0p + 4, { s: 10.5, c: 'rgba(200,215,240,.6)', bg: 'rgba(7,11,22,.45)' });
          const rr = Math.min(70, Math.max(36, (X(S.wMaxX) - x0p) * 0.15));
          const a1 = -S.be;
          g.arc(x0p, y0p, rr, Math.min(0, a1), Math.max(0, a1), { c: 'rgba(255,224,102,.8)', w: 1.6 });
          const am = a1 / 2;
          g.text(`β = ${S.p.beta}°`, x0p + Math.cos(am) * (rr + 26), y0p + Math.sin(am) * (rr + 26) + 4, { s: 12, c: '#ffe066', align: 'center', mono: true, bg: 'rgba(7,11,22,.66)' });
        }
        if (!S.landed) {
          const a1 = -S.th;
          g.arc(x0p, y0p, 32, a1, 0, { c: 'rgba(93,208,255,.55)', w: 1.4 });
          const am = a1 / 2;
          g.text('θ', x0p + Math.cos(am) * 46, y0p + Math.sin(am) * 46 + 4, { s: 12.5, c: '#9fe4ff', align: 'center', mono: true });
        }
      }

      // 无阻力理论抛物线（有阻力时才画作对比）
      if (S.p.drag > 0 && S.T0 > 0) {
        const v0 = S.p.v0, g0 = S.p.g;
        const pts = [];
        for (let i = 0; i <= 80; i++) {
          const t = (S.T0 * i) / 80;
          pts.push([X(v0 * Math.cos(S.th) * t), Y(v0 * Math.sin(S.th) * t - 0.5 * g0 * t * t)]);
        }
        g.path(pts, { c: 'rgba(255,255,255,.28)', w: 1.5, dash: [5, 5] });
        const mk = pts[Math.floor(pts.length * 0.78)];
        g.text('无阻力理论轨迹', mk[0] + 10, mk[1] - 8, { s: 11, c: 'rgba(255,255,255,.42)' });
      }

      // 实际轨迹（按速度着色）
      const tr = S.trail;
      for (let i = 1; i < tr.length; i++) {
        const rel = U.clamp(tr[i][2] / S.p.v0, 0, 1);
        g.line(X(tr[i - 1][0]), Y(tr[i - 1][1]), X(tr[i][0]), Y(tr[i][1]), { c: U.mix('#ffb454', '#5dd0ff', rel), w: 2.6, a: 0.95 });
      }

      // 最高点
      const bx0 = X(S.x), by0 = Y(S.y);
      if (S.hMax > spanY * 0.05) {
        const hx = X(S.hMaxX), hy = Y(S.hMax);
        g.line(hx, hy, hx, GY(S.hMaxX), { c: 'rgba(255,224,102,.35)', w: 1, dash: [4, 5] });
        g.circle(hx, hy, 3.5, { fill: '#ffe066' });
        // 小球正经过最高点时，文字放到左侧，避免和速度标签、小球叠在一起
        const near = Math.abs(bx0 - hx) < 56 && Math.abs(by0 - hy) < 46;
        g.text(`最高 ${S.hMax.toFixed(1)} m`, near ? hx - 10 : hx + 10, hy - 6, { s: 11.5, c: '#ffe066', mono: true, align: near ? 'right' : 'left' });
      }

      // 落点
      if (S.landed && S.range > 0) {
        const lx = X(S.landX), ly = Y(S.landY);
        g.line(lx, ly, lx, ly - 26, { c: 'rgba(94,240,174,.6)', w: 1.5, dash: [3, 4] });
        g.text(`R = ${S.range.toFixed(1)} m`, lx, ly - 34, { s: 12.5, c: '#5ef0ae', align: 'center', mono: true, bg: 'rgba(7,11,22,.7)' });
      } else if (S.landed) {
        g.text('抛射方向不高于坡面：小球一出发就落地（把 θ 调到大于 β）', X(0) + 18, Y(0) - 24, { s: 12.5, c: '#ffd9a3', bg: 'rgba(7,11,22,.75)' });
      }

      // 小球与速度矢量
      const bx = X(S.x), by = Y(S.y);
      const vs = 2.3;
      if (!S.landed) {
        g.arrow(bx, by, bx + S.vx * vs, by, { c: 'rgba(93,208,255,.55)', w: 1.5, head: 8 });
        g.arrow(bx, by, bx, by - S.vy * vs, { c: 'rgba(93,208,255,.55)', w: 1.5, head: 8 });
        g.arrow(bx, by, bx + S.vx * vs, by - S.vy * vs, { c: '#ffe066', w: 2.4, head: 11 });
        g.text(`v = ${Math.hypot(S.vx, S.vy).toFixed(1)}`, bx + S.vx * vs + 8, by - S.vy * vs - 4, { s: 11.5, c: '#ffe066', mono: true });
        g.circle(bx, by, 14, { c: 'rgba(93,208,255,.35)', w: 2 });
        g.circle(bx, by, 8.5, { fill: '#5dd0ff' });
      } else {
        g.circle(bx, by, 6, { fill: 'rgba(94,240,174,.92)' });
      }
    },
    readouts(S) {
      const v = Math.hypot(S.vx, S.vy);
      const hRel = S.y - S.x * S.tanB;   // 相对坡面的竖直高度
      const tShow = S.landed ? S.landT : S.time;
      return [
        { l: '时间 t', v: `${tShow.toFixed(2)} <em>s</em>` },
        { l: '离地高度 h（到坡面）', v: `${hRel.toFixed(2)} <em>m</em>` },
        { l: '高度 y（相对发射点）', v: `${S.y.toFixed(2)} <em>m</em>` },
        { l: '水平位移 x', v: `${S.x.toFixed(2)} <em>m</em>` },
        { l: '速度 |v|', v: `${v.toFixed(2)} <em>m/s</em>` },
        { l: '水平分速度 vx', v: `${S.vx.toFixed(2)} <em>m/s</em>` },
        { l: '竖直分速度 vy', v: `${S.vy.toFixed(2)} <em>m/s</em>` },
        { l: '最高点高度', v: `${S.hMax.toFixed(2)} <em>m</em>` },
        { l: '沿坡面射程 R', v: S.landed ? `${S.range.toFixed(2)} <em>m</em>` : '—', c: S.landed ? 'ok' : '' },
        { l: '理论射程 R₀（无阻力）', v: `${S.R0.toFixed(2)} <em>m</em>`, c: S.p.drag > 0 ? 'hi wide' : 'wide' },
      ];
    },
    info: {
      formula: '<i>x</i> = <i>v</i><sub>0</sub>cosθ·<i>t</i> &nbsp;&nbsp; <i>y</i> = <i>v</i><sub>0</sub>sinθ·<i>t</i> − ½<i>g t</i><sup>2</sup> &nbsp;&nbsp; 坡面 <i>y</i> = <i>x</i>·tanβ',
      points: [
        '水平方向做匀速运动，竖直方向做匀变速运动，两个方向互不影响。',
        '无阻力、平地（β = 0）时射程 <code>R = v₀² sin2θ / g</code>，θ = 45° 时最远；互余的两个角（如 30° 与 60°）射程相同。',
        '地面倾斜时（β &gt; 0 上坡，β &lt; 0 下坡，θ 仍相对水平面）：沿坡射程 <code>R = v₀²[sin(2θ−β) − sinβ] / (g cos²β)</code>，飞行时间 <code>t = 2v₀ sin(θ−β) / (g cosβ)</code>。上坡时 θ ≈ 45° + β/2 射得最远；若 θ ≤ β，小球一出发就落在坡面上。',
        '重力加速度 g 可自由设定（0.5–30 m/s²），也可以一键选月球 1.62、火星 3.71、地球 9.8、木星 24.8：同样一抛，射程与 g 成反比、飞行时间也随 g 变化。',
        '打开空气阻力：模型为 <code>a = −k|v|v</code>。轨迹不再对称，下落段更陡，射程明显变短。',
      ],
    },
  });

  /* =====================================================================
     2. 弹簧振子
     ===================================================================== */
  PB.add({
    id: 'spring',
    cat: '力学',
    title: '弹簧振子',
    desc: '简谐振动：动能与弹性势能来回转换，看右上角的 x–t 曲线。',
    params: [
      { key: 'm', label: '质量 m', min: 0.2, max: 5, step: 0.1, value: 1, unit: 'kg' },
      { key: 'k', label: '劲度系数 k', min: 2, max: 80, step: 1, value: 20, unit: 'N/m' },
      { key: 'c', label: '阻尼系数 c', min: 0, max: 6, step: 0.05, value: 0.2, unit: 'N·s/m' },
      { key: 'A', label: '初始位移 A', min: 0.1, max: 1.4, step: 0.05, value: 0.8, unit: 'm', reset: true },
    ],
    init(S) {
      S.time = 0;
      S.x = S.p.A; S.v = 0;
      S.trace = [];
      S.lastRec = -1;
      S.wallX = 0; S.yMid = 0; // draw 时算
    },
    step(S, dt) {
      const { m, k, c } = S.p;
      const f = (x, v) => [v, (-k * x - c * v) / m];
      const a1 = f(S.x, S.v);
      const a2 = f(S.x + a1[0] * dt / 2, S.v + a1[1] * dt / 2);
      const a3 = f(S.x + a2[0] * dt / 2, S.v + a2[1] * dt / 2);
      const a4 = f(S.x + a3[0] * dt, S.v + a3[1] * dt);
      S.x += (dt / 6) * (a1[0] + 2 * a2[0] + 2 * a3[0] + a4[0]);
      S.v += (dt / 6) * (a1[1] + 2 * a2[1] + 2 * a3[1] + a4[1]);
      S.time += dt;
      if (S.time - S.lastRec >= 0.016) {
        S.trace.push([S.time, S.x, S.v]);
        S.lastRec = S.time;
        if (S.trace.length > 3200) S.trace.shift();
      }
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const { m, k, c, A } = S.p;
      const yMid = H * 0.56;
      const yTop = TOP + 10;
      const wallX = Math.max(48, W * 0.06);
      const pxPerM = Math.min((W * 0.24) / Math.max(A, 0.3), 400);
      const xEq = wallX + 90 + (W - wallX - 90) * 0.42;
      const blockW = 74, blockH = 74;
      const bx = xEq + S.x * pxPerM;
      const bw = Math.min(W, 100000);

      // 网格点阵
      g.dots(wallX + 20, yTop, W - 20, H - 20, 34);

      // 地面导轨
      g.line(wallX - 6, yMid + 58, W - 30, yMid + 58, { c: 'rgba(140,170,255,.25)', w: 1.2 });
      for (let x = wallX + 8; x < W - 30; x += 26) {
        g.line(x, yMid + 58, x - 10, yMid + 70, { c: 'rgba(140,170,255,.14)', w: 1 });
      }

      // 墙
      g.rect(wallX - 16, yMid - 80, 16, 160, { fill: 'rgba(40,60,110,.75)', c: 'rgba(140,170,255,.35)', w: 1, r: 3 });
      for (let y = yMid - 76; y < yMid + 80; y += 12) {
        g.line(wallX - 16, y, wallX, y + 10, { c: 'rgba(140,170,255,.25)', w: 1 });
      }

      // 平衡位置
      g.line(xEq, yMid - 96, xEq, yMid + 74, { c: 'rgba(140,170,255,.3)', w: 1, dash: [4, 6] });
      g.text('O', xEq, yMid - 104, { s: 12, c: 'rgba(140,170,255,.7)', align: 'center' });

      // 弹簧（螺旋）
      const x0 = wallX + 2, x1 = bx - blockW / 2;
      const coils = 16, N = coils * 10;
      const pts = [];
      for (let i = 0; i <= N; i++) {
        const f = i / N;
        const env = Math.min(1, f * 12, (1 - f) * 12);
        pts.push([x0 + (x1 - x0) * f, yMid + Math.sin(f * coils * TAU) * 13 * env]);
      }
      // 弹簧颜色随形变：拉伸偏橙，压缩偏蓝
      const stretch = U.clamp(S.x / Math.max(A, 0.3), -1, 1);
      const spCol = U.mix('#5dd0ff', '#ffb454', (stretch + 1) / 2);
      g.path(pts, { c: spCol, w: 2.6 });

      // 质量块
      const bxx = bx - blockW / 2, byy = yMid - blockH / 2;
      g.rect(bxx, byy, blockW, blockH, { fill: 'rgba(36,64,111,.95)', c: spCol, w: 2.2, r: 13 });
      g.rect(bxx + 5, byy + 5, blockW - 10, 16, { fill: 'rgba(255,255,255,.07)', r: 8 });
      g.text('m', bx, yMid + 2, { s: 22, c: '#eaf5ff', align: 'center', baseline: 'middle', w: 700 });
      g.text(`${m.toFixed(1)} kg`, bx, byy + blockH + 18, { s: 11, c: 'rgba(140,170,255,.7)', align: 'center', mono: true });

      // 速度矢量
      const vpx = U.clamp(S.v * pxPerM * 0.42, -150, 150);
      if (Math.abs(vpx) > 6) {
        g.arrow(bx, yMid - blockH / 2 - 22, bx + vpx, yMid - blockH / 2 - 22, { c: '#5dd0ff', w: 2.2, head: 9 });
        g.text('v', bx + vpx / 2, yMid - blockH / 2 - 30, { s: 12, c: '#5dd0ff', align: 'center', mono: true });
      }

      // 能量条
      const E0 = 0.5 * k * A * A;
      const Ek = 0.5 * m * S.v * S.v;
      const Ep = 0.5 * k * S.x * S.x;
      const barX = wallX + 4, barY = H - 92, barW = Math.min(360, W * 0.32), barH = 16;
      g.text(`能量（初始 ${E0.toFixed(1)} J）`, barX, barY - 8, { s: 11.5, c: 'rgba(140,170,255,.75)' });
      g.rect(barX, barY, barW, barH, { fill: 'rgba(20,32,60,.8)', c: 'rgba(140,170,255,.25)', w: 1, r: 8 });
      const wEk = barW * U.clamp(Ek / E0, 0, 1);
      const wEp = barW * U.clamp(Ep / E0, 0, 1);
      if (wEk > 0.5) g.rect(barX, barY, Math.max(4, wEk), barH, { fill: '#ffb454', r: 8 });
      if (wEp > 0.5) g.rect(barX + wEk, barY, Math.max(4, wEp), barH, { fill: '#5dd0ff', r: 8 });
      g.text(`动能 ${Ek.toFixed(2)} J`, barX, barY + barH + 16, { s: 11, c: '#ffb454', mono: true });
      g.text(`势能 ${Ep.toFixed(2)} J`, barX + barW, barY + barH + 16, { s: 11, c: '#5dd0ff', mono: true, align: 'right' });

      // x–t / v–t 曲线
      const cw = Math.min(340, W * 0.32), cx = W - cw - 18, cy = TOP + 6, chh = 136;
      const t1 = Math.max(8, S.time), t0 = t1 - 8;
      const tpts = S.trace.filter((p) => p[0] >= t0);
      const vScale = 1 / Math.max(0.5, Math.sqrt(k / m)); // 让 v 的幅度与 x 相当
      g.chart({
        x: cx, y: cy, w: cw, h: chh,
        xmin: t0, xmax: t1, ymin: -A * 1.25, ymax: A * 1.25,
        series: [
          { pts: tpts.map((p) => [p[0], p[1]]), c: '#5dd0ff', w: 2 },
          { pts: tpts.map((p) => [p[0], p[2] * vScale]), c: '#ffb454', w: 1.4, dash: [4, 3] },
        ],
        xlabel: 't / s（蓝 x–t，橙虚线 v–t）',
      });
    },
    readouts(S) {
      const { m, k, c, A } = S.p;
      const T = TAU * Math.sqrt(m / k);
      const a = (-k * S.x - c * S.v) / m;
      const Ek = 0.5 * m * S.v * S.v;
      const Ep = 0.5 * k * S.x * S.x;
      const zeta = c / (2 * Math.sqrt(m * k));
      let zt = '无阻尼';
      if (zeta > 0.001 && zeta < 0.999) zt = '欠阻尼';
      else if (Math.abs(zeta - 1) <= 0.001) zt = '临界阻尼';
      else if (zeta > 1) zt = '过阻尼';
      return [
        { l: '周期 T = 2π√(m/k)', v: `${T.toFixed(3)} <em>s</em>` },
        { l: '频率 f = 1/T', v: `${(1 / T).toFixed(3)} <em>Hz</em>` },
        { l: '位移 x', v: `${S.x.toFixed(3)} <em>m</em>` },
        { l: '速度 v', v: `${S.v.toFixed(3)} <em>m/s</em>` },
        { l: '加速度 a', v: `${a.toFixed(2)} <em>m/s²</em>` },
        { l: '动能 Ek', v: `${Ek.toFixed(3)} <em>J</em>`, c: 'hi' },
        { l: '弹性势能 Ep', v: `${Ep.toFixed(3)} <em>J</em>`, c: 'hi' },
        { l: '总能量 E', v: `${(Ek + Ep).toFixed(3)} <em>J</em>` },
        { l: '阻尼比 ζ = c / 2√(mk)', v: `${zeta.toFixed(2)} · ${zt}`, c: 'wide' },
      ];
    },
    info: {
      formula: '<i>m</i> x″ + <i>c</i> x′ + <i>k</i> x = 0 &nbsp;&nbsp;→&nbsp;&nbsp; <i>T</i> = 2π√(<i>m</i>/<i>k</i>) &nbsp;(阻尼为零时)',
      points: [
        '没有阻尼时是<b>简谐振动</b>：x–t 图是正弦曲线，周期只由 <code>m</code> 和 <code>k</code> 决定，与振幅无关。',
        '能量在动能（橙）和弹性势能（青）之间来回转换，总和保持不变。',
        '增大阻尼：振幅按指数衰减；ζ = c / 2√(mk) 判断欠阻尼、临界阻尼还是过阻尼。',
        '把阻尼调到 6 附近再减小 m，可以试试「过阻尼」——物体慢慢爬回去，一次也不振荡。',
      ],
    },
  });

  /* =====================================================================
     3. 单摆
     ===================================================================== */
  PB.add({
    id: 'pendulum',
    cat: '力学',
    title: '单摆',
    desc: '小角度时周期只和摆长、重力有关；把摆角拉大，周期会悄悄变大。',
    params: [
      { key: 'L', label: '摆长 L', min: 0.3, max: 3, step: 0.05, value: 1.2, unit: 'm' },
      { key: 'th0', label: '初始摆角 θ₀', min: 3, max: 85, step: 1, value: 25, unit: '°', reset: true },
      { key: 'b', label: '阻尼', min: 0, max: 0.4, step: 0.01, value: 0, digits: 2 },
      {
        key: 'g', label: '重力加速度 g', min: 0.5, max: 30, step: 0.01, value: 9.8, digits: 2, unit: 'm/s²',
        presets: [
          { v: 1.62, label: '月球 1.62' },
          { v: 3.71, label: '火星 3.71' },
          { v: 9.8, label: '地球 9.8' },
          { v: 24.8, label: '木星 24.8' },
        ],
      },
    ],
    init(S) {
      S.time = 0;
      S.th = (S.p.th0 * Math.PI) / 180;
      S.om = 0;
      S.trace = [];
      S.lastRec = -1;
      S.lastTh = S.th;
      S.lastCross = -1;
      S.measuredT = 0;
    },
    step(S, dt) {
      const { L, g, b } = S.p;
      const f = (th, om) => [om, -(g / L) * Math.sin(th) - b * om];
      const a1 = f(S.th, S.om);
      const a2 = f(S.th + a1[0] * dt / 2, S.om + a1[1] * dt / 2);
      const a3 = f(S.th + a2[0] * dt / 2, S.om + a2[1] * dt / 2);
      const a4 = f(S.th + a3[0] * dt, S.om + a3[1] * dt);
      S.th += (dt / 6) * (a1[0] + 2 * a2[0] + 2 * a3[0] + a4[0]);
      S.om += (dt / 6) * (a1[1] + 2 * a2[1] + 2 * a3[1] + a4[1]);
      S.time += dt;
      if (S.lastTh < 0 && S.th >= 0) {
        if (S.lastCross > 0) S.measuredT = S.time - S.lastCross;
        S.lastCross = S.time;
      }
      S.lastTh = S.th;
      if (S.time - S.lastRec >= 0.016) {
        S.trace.push([S.time, S.th]);
        S.lastRec = S.time;
        if (S.trace.length > 3200) S.trace.shift();
      }
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const px = W * 0.5, py = TOP + 30;
      const Lpx = (S.p.L / 3) * (H - py - 46); // 3 m 对应摆球落到底部附近
      const bx = px + Lpx * Math.sin(S.th);
      const by = py + Lpx * Math.cos(S.th);
      const R = 17;

      g.dots(20, TOP, W - 20, H - 16, 36);

      // 圆弧参考：摆球运动轨迹（淡虚线）
      g.arc(px, py, Lpx, Math.PI / 2 - (S.p.th0 * Math.PI) / 180, Math.PI / 2 + (S.p.th0 * Math.PI) / 180, { c: 'rgba(140,170,255,.18)', w: 1.5, dash: [3, 6] });

      // 竖直参考线
      g.line(px, py, px, py + Lpx + 36, { c: 'rgba(140,170,255,.26)', w: 1, dash: [4, 6] });

      // 拖尾（摆球历史轨迹，最近 1.6 秒）
      const n = S.trace.length;
      if (n > 2) {
        const seg = S.trace.slice(-90);
        for (let i = 1; i < seg.length; i++) {
          const a = seg[i - 1][1], b2 = seg[i][1];
          g.line(px + Lpx * Math.sin(a), py + Lpx * Math.cos(a), px + Lpx * Math.sin(b2), py + Lpx * Math.cos(b2),
            { c: '#5dd0ff', w: 2, a: (i / seg.length) * 0.5 });
        }
      }

      // 支架
      g.rect(px - 52, py - 14, 104, 9, { fill: 'rgba(60,86,140,.9)', r: 4 });
      g.path([[px - 16, py + 14], [px, py - 4], [px + 16, py + 14]], { c: 'rgba(140,170,255,.4)', w: 1.5, close: true, fill: 'rgba(60,86,140,.5)' });

      // 摆线
      g.line(px, py, bx, by, { c: '#cfe7ff', w: 2.4 });
      g.circle(px, py, 4, { fill: '#5dd0ff' });

      // 角度弧
      const a0 = Math.PI / 2, a1 = Math.PI / 2 - S.th;
      g.arc(px, py, 54, Math.min(a0, a1), Math.max(a0, a1), { c: '#ffe066', w: 1.6 });
      const mid = (a0 + a1) / 2;
      g.text(`θ = ${((S.th * 180) / Math.PI).toFixed(1)}°`, px + 70 * Math.cos(mid) + 4, py + 70 * Math.sin(mid) + 4,
        { s: 12.5, c: '#ffe066', mono: true, align: 'center' });

      // 摆球
      const c = g.raw;
      const gr = c.createRadialGradient(bx - 5, by - 6, 2, bx, by, R + 4);
      gr.addColorStop(0, '#dff6ff');
      gr.addColorStop(0.35, '#5dd0ff');
      gr.addColorStop(1, '#1c5a88');
      c.save();
      c.fillStyle = gr;
      c.beginPath(); c.arc(bx, by, R, 0, TAU); c.fill();
      c.restore();
      g.circle(bx, by, R, { c: 'rgba(190,235,255,.55)', w: 1.4 });

      // 速度矢量（切向）
      const v = S.p.L * S.om;
      const tx = Math.cos(S.th), ty = -Math.sin(S.th);
      const vlen = U.clamp(v * 46, -170, 170);
      if (Math.abs(vlen) > 5) {
        g.arrow(bx, by, bx + tx * vlen, by + ty * vlen, { c: '#ffb454', w: 2.4, head: 10 });
        g.text(`v = ${Math.abs(v).toFixed(2)} m/s`, bx + tx * vlen * 0.9, by + ty * vlen - 12, { s: 11.5, c: '#ffb454', mono: true, align: 'center' });
      }

      // θ–t 曲线
      const cw = Math.min(330, W * 0.30), cx = W - cw - 18, cy = TOP + 6, chh = 126;
      const t1 = Math.max(10, S.time), t0 = t1 - 10;
      const thr = (S.p.th0 * Math.PI) / 180;
      const pts = S.trace.filter((p) => p[0] >= t0);
      g.chart({
        x: cx, y: cy, w: cw, h: chh,
        xmin: t0, xmax: t1, ymin: -thr * 1.15, ymax: thr * 1.15,
        series: [{ pts: pts.map((p) => [p[0], p[1]]), c: '#5dd0ff', w: 2 }],
        xlabel: 'θ–t 曲线（rad）· 窗口 10 s',
      });
    },
    readouts(S) {
      const L = S.p.L, g = S.p.g;
      const T0 = TAU * Math.sqrt(L / g);
      const deg = (S.th * 180) / Math.PI;
      const v = L * S.om;
      const E = 0.5 * L * L * S.om * S.om + g * L * (1 - Math.cos(S.th));
      return [
        { l: '小角理论周期 T₀', v: `${T0.toFixed(3)} <em>s</em>` },
        { l: '实测周期 T', v: S.measuredT ? `${S.measuredT.toFixed(3)} <em>s</em>` : '测量中…', c: S.measuredT ? 'ok' : '' },
        { l: 'T / T₀', v: S.measuredT ? `${(S.measuredT / T0).toFixed(3)}` : '—', c: 'hi' },
        { l: '摆角 θ', v: `${deg.toFixed(1)}<em>°</em>` },
        { l: '角速度 ω', v: `${S.om.toFixed(2)} <em>rad/s</em>` },
        { l: '线速度 v = Lω', v: `${v.toFixed(2)} <em>m/s</em>` },
        { l: '摆长 L', v: `${L.toFixed(2)} <em>m</em>` },
        { l: '能量（每单位质量）', v: `${E.toFixed(2)} <em>J/kg</em>` },
      ];
    },
    info: {
      formula: '<i>θ</i>″ + <span class="frac"><span><i>g</i></span><span><i>L</i></span></span> sin<i>θ</i> = 0 &nbsp;&nbsp;→&nbsp;&nbsp; <i>T</i><sub>0</sub> = 2π√(<i>L</i>/<i>g</i>) &nbsp;(小角近似)',
      points: [
        '摆角小于约 5° 时，单摆近似做简谐运动，周期只由摆长和重力加速度决定，<b>与摆球质量、振幅无关</b>。',
        '摆角变大，sinθ 比 θ 小，回复力「不够强」——周期变长（T/T₀ 略大于 1）。',
        '实验里用单摆测重力加速度：<code>g = 4π²L / T²</code>。',
        '把 g 换成月球：同一个摆，周期约变为 2.46 倍。',
      ],
    },
  });

  /* =====================================================================
     4. 双摆（混沌）
     ===================================================================== */
  function dpDeriv(th1, th2, om1, om2, g, b) {
    const d = th1 - th2;
    const den = 3 - Math.cos(2 * d);
    const a1 = (-3 * g * Math.sin(th1) - g * Math.sin(th1 - 2 * th2) - 2 * Math.sin(d) * (om2 * om2 + om1 * om1 * Math.cos(d))) / den - b * om1;
    const a2 = (2 * Math.sin(d) * (2 * om1 * om1 + 2 * g * Math.cos(th1) + om2 * om2 * Math.cos(d))) / den - b * om2;
    return [om1, a1, om2, a2];
  }
  function dpStep(s, dt, g, b) {
    const k1 = dpDeriv(s[0], s[1], s[2], s[3], g, b);
    const k2 = dpDeriv(s[0] + k1[0] * dt / 2, s[1] + k1[1] * dt / 2, s[2] + k1[2] * dt / 2, s[3] + k1[3] * dt / 2, g, b);
    const k3 = dpDeriv(s[0] + k2[0] * dt / 2, s[1] + k2[1] * dt / 2, s[2] + k2[2] * dt / 2, s[3] + k2[3] * dt / 2, g, b);
    const k4 = dpDeriv(s[0] + k3[0] * dt, s[1] + k3[1] * dt, s[2] + k3[2] * dt, s[3] + k3[3] * dt, g, b);
    s[0] += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    s[1] += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    s[2] += (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
    s[3] += (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]);
  }

  PB.add({
    id: 'doublependulum',
    cat: '力学',
    title: '双摆 · 混沌',
    desc: '两个摆连在一起。初始角度只差 0.5° 的两个双摆（淡色影子），几秒后就走向完全不同的未来。',
    params: [
      { key: 'th1', label: '初始角 θ₁', min: 40, max: 170, step: 1, value: 120, unit: '°', reset: true },
      { key: 'th2', label: '初始角 θ₂', min: 20, max: 170, step: 1, value: 95, unit: '°', reset: true },
      {
        key: 'g', label: '重力加速度 g', min: 0.5, max: 30, step: 0.01, value: 9.8, digits: 2, unit: 'm/s²',
        presets: [
          { v: 1.62, label: '月球 1.62' },
          { v: 3.71, label: '火星 3.71' },
          { v: 9.8, label: '地球 9.8' },
          { v: 24.8, label: '木星 24.8' },
        ],
      },
    ],
    init(S) {
      S.time = 0;
      const d1 = (S.p.th1 * Math.PI) / 180, d2 = (S.p.th2 * Math.PI) / 180;
      S.st = [d1, d2, 0, 0];
      S.ghosts = [[d1 + 0.0087, d2, 0, 0], [d1 - 0.0087, d2, 0, 0]]; // ±0.5°
      S.trail = [];
      S.lastRec = -1;
    },
    step(S, dt) {
      const g = S.p.g;
      dpStep(S.st, dt, g, 0);
      for (const gh of S.ghosts) dpStep(gh, dt, g, 0);
      S.time += dt;
      if (S.time - S.lastRec >= 0.016) {
        const t1 = S.st[0], t2 = S.st[1];
        S.trail.push([Math.sin(t1) + Math.sin(t2), Math.cos(t1) + Math.cos(t2)]);
        if (S.trail.length > 1500) S.trail.shift();
        S.lastRec = S.time;
      }
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const px = W * 0.5, py = TOP + 10 + (H - TOP - 30) * 0.5;
      const L = Math.min((H - TOP - 30) / 4.7, W / 4.7);
      const pos = (s) => {
        const x1 = px + L * Math.sin(s[0]), y1 = py + L * Math.cos(s[0]);
        const x2 = x1 + L * Math.sin(s[1]), y2 = y1 + L * Math.cos(s[1]);
        return [x1, y1, x2, y2];
      };

      g.dots(20, TOP, W - 20, H - 16, 38);

      // 轨迹（末端）
      const tr = S.trail;
      const n = tr.length;
      if (n > 4) {
        const groups = 36;
        const per = Math.max(1, Math.floor(n / groups));
        for (let gi = 0; gi < groups; gi++) {
          const i0 = gi * per, i1 = Math.min(n - 1, (gi + 1) * per);
          if (i1 <= i0) continue;
          const a = 0.08 + 0.8 * (gi / groups);
          const col = U.mix('#5dd0ff', '#ff7bd5', gi / groups);
          g.path(
            tr.slice(i0, i1 + 1).map((p) => [px + p[0] * L, py + p[1] * L]),
            { c: col, w: 2, a }
          );
        }
      }

      // 幽灵双摆
      for (let i = 0; i < S.ghosts.length; i++) {
        const p = pos(S.ghosts[i]);
        const col = i === 0 ? 'rgba(255,255,255,.22)' : 'rgba(255,180,84,.28)';
        g.line(px, py, p[0], p[1], { c: col, w: 1.5 });
        g.line(p[0], p[1], p[2], p[3], { c: col, w: 1.5 });
        g.circle(p[0], p[1], 5.5, { fill: col });
        g.circle(p[2], p[3], 6.5, { fill: col });
      }

      // 主双摆
      const p = pos(S.st);
      g.line(px, py, p[0], p[1], { c: '#8fe4ff', w: 6, a: 0.9 });
      g.line(p[0], p[1], p[2], p[3], { c: '#ffc46b', w: 6, a: 0.9 });
      g.circle(p[0], p[1], 15, { fill: '#2a6f9e', c: '#9fe8ff', w: 2.4 });
      const c = g.raw;
      const gr = c.createRadialGradient(p[2] - 6, p[3] - 8, 2, p[2], p[3], 26);
      gr.addColorStop(0, '#fff1d6');
      gr.addColorStop(0.4, '#ffb454');
      gr.addColorStop(1, '#9c5a13');
      c.save(); c.fillStyle = gr; c.beginPath(); c.arc(p[2], p[3], 20, 0, TAU); c.fill(); c.restore();
      g.circle(p[2], p[3], 20, { c: 'rgba(255,225,170,.55)', w: 1.5 });

      // 支点
      g.rect(px - 46, py - 12, 92, 8, { fill: 'rgba(60,86,140,.9)', r: 4 });
      g.circle(px, py, 4, { fill: '#5dd0ff' });

      // 图例
      const lx = 24, ly = H - 46;
      g.line(lx, ly, lx + 22, ly, { c: '#5dd0ff', w: 2 });
      g.text('主双摆末端轨迹', lx + 30, ly + 4, { s: 11.5, c: 'rgba(160,185,230,.8)' });
      g.line(lx, ly + 18, lx + 22, ly + 18, { c: 'rgba(255,255,255,.35)', w: 1.5 });
      g.text('初始角相差 ±0.5° 的两个影子', lx + 30, ly + 22, { s: 11.5, c: 'rgba(160,185,230,.8)' });

      // 右上角：时间
      g.text(`t = ${S.time.toFixed(1)} s`, W - 20, TOP + 26, { s: 13, c: 'rgba(160,190,235,.8)', align: 'right', mono: true });
    },
    readouts(S) {
      const s = S.st;
      const deg = (r) => {
        let d = ((r * 180) / Math.PI) % 360;
        if (d > 180) d -= 360;
        if (d <= -180) d += 360;
        return d.toFixed(1);
      };
      const v = Math.hypot(s[2] * Math.cos(s[0]) + s[3] * Math.cos(s[1]), -s[2] * Math.sin(s[0]) - s[3] * Math.sin(s[1]));
      return [
        { l: '摆角 θ₁', v: `${deg(s[0])}<em>°</em>` },
        { l: '摆角 θ₂', v: `${deg(s[1])}<em>°</em>` },
        { l: '角速度 ω₁', v: `${s[2].toFixed(2)} <em>rad/s</em>` },
        { l: '角速度 ω₂', v: `${s[3].toFixed(2)} <em>rad/s</em>` },
        { l: '末端速度（单位摆长）', v: `${v.toFixed(2)} <em>m/s</em>` },
        { l: '运行时间', v: `${S.time.toFixed(1)} <em>s</em>` },
        { l: '两摆初始角之差', v: '1.0<em>°</em>', c: 'wide' },
      ];
    },
    info: {
      formula: 'ℒ = ½(2ω₁² + ω₂² + 2ω₁ω₂ cos(<i>θ</i>₁−<i>θ</i>₂)) + <i>g</i>(2cos <i>θ</i>₁ + cos <i>θ</i>₂)',
      points: [
        '取 <code>m₁ = m₂ = 1、L₁ = L₂ = 1</code>，拉格朗日量 ℒ = T − V（ω = θ̇）；对它用欧拉–拉格朗日方程 d/dt(∂ℒ/∂ω) = ∂ℒ/∂θ 就得到运动方程，数值积分（RK4）即可求解。',
        '双摆是<b>混沌系统</b>的经典例子：运动完全由确定的方程支配，但对初始条件极其敏感。',
        '看看两个淡色影子：它们和主摆的初始角度只差 0.5°，十几秒后轨迹就已经毫不相干。',
        '这就是「蝴蝶效应」的数学版本：初值的微小误差会被指数放大，长期预测失效——但系统本身并不随机。',
        '试试把 θ₁ 设小一点（60° 左右）：运动暂时显得规矩；再设回 120° 或 170°，立刻狂暴起来。',
      ],
    },
  });

  /* =====================================================================
     5. 一维碰撞
     ===================================================================== */
  PB.add({
    id: 'collision',
    cat: '力学',
    title: '一维碰撞',
    desc: '动量总是守恒；动能呢？调恢复系数 e，从完全弹性碰撞到完全非弹性碰撞。',
    params: [
      { key: 'm1', label: '球 1 质量 m₁', min: 0.5, max: 10, step: 0.5, value: 2, unit: 'kg', reset: true },
      { key: 'v1', label: '球 1 初速度 v₁', min: 0.5, max: 8, step: 0.1, value: 4, unit: 'm/s', reset: true },
      { key: 'm2', label: '球 2 质量 m₂', min: 0.5, max: 10, step: 0.5, value: 3, unit: 'kg', reset: true },
      { key: 'v2', label: '球 2 初速度 v₂', min: -6, max: 4, step: 0.1, value: -1, unit: 'm/s', reset: true },
      { key: 'e', label: '恢复系数 e', min: 0, max: 1, step: 0.05, value: 1, unit: '', reset: true },
    ],
    init(S) {
      S.time = 0;
      S.x1 = 1.2; S.x2 = 8.0;
      S.v1 = S.p.v1; S.v2 = S.p.v2;
      S.collided = false;
      S.collidedAt = null;
      S.flash = 0;
      S.done = false;
      S.u1 = S.p.v1; S.u2 = S.p.v2;
      S.after1 = null; S.after2 = null;
      S.rc = (m) => 0.16 + 0.062 * Math.sqrt(m);
      S.pBefore = S.p.m1 * S.p.v1 + S.p.m2 * S.p.v2;
      S.eBefore = 0.5 * S.p.m1 * S.p.v1 ** 2 + 0.5 * S.p.m2 * S.p.v2 ** 2;
    },
    step(S, dt) {
      const p = S.p;
      if (S.done) return;
      if (!S.collided) {
        const r1 = S.rc(p.m1), r2 = S.rc(p.m2);
        const gap = S.x2 - S.x1 - (r1 + r2);
        // 避免穿透：如果这一帧内会接触
        if (gap <= 0) {
          S.collided = true;
          S.collidedAt = [S.x1 + r1, S.time];
          S.flash = 1;
          const { m1, m2, e } = p;
          const u1 = S.v1, u2 = S.v2;
          const nv1 = ((m1 - e * m2) * u1 + (1 + e) * m2 * u2) / (m1 + m2);
          const nv2 = ((m2 - e * m1) * u2 + (1 + e) * m1 * u1) / (m1 + m2);
          S.after1 = nv1; S.after2 = nv2;
          S.v1 = nv1; S.v2 = nv2;
          // 分开一点，避免粘在一起反复触发
          const overlap = -gap + 0.002;
          S.x1 -= overlap * 0.5; S.x2 += overlap * 0.5;
        }
      }
      S.x1 += S.v1 * dt;
      S.x2 += S.v2 * dt;
      S.time += dt;
      if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 2.2);
      if (S.x1 > 10.2 || S.x2 > 10.2 || S.x2 < -0.05 || S.x1 < -0.05) S.done = true;
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const p = S.p;
      const padX = 60;
      const sc = (W - padX * 2) / 10.2; // 约 10 m 的轨道
      const X = (x) => padX + (x + 0.1) * sc;
      const yTrack = H * 0.66;

      // 数据面板
      const px = 44, py = TOP + 8;
      const pAfter = S.collided ? p.m1 * S.after1 + p.m2 * S.after2 : null;
      const eAfter = S.collided ? 0.5 * p.m1 * S.after1 ** 2 + 0.5 * p.m2 * S.after2 ** 2 : null;
      const bw = Math.min(300, W * 0.3);

      g.rect(px - 10, py - 6, Math.min(W * 0.44, 560), 118, { fill: 'rgba(12,20,40,.66)', c: 'rgba(140,170,255,.18)', w: 1, r: 12 });
      g.text('动量 p = m₁v₁ + m₂v₂', px, py + 16, { s: 12, c: 'rgba(160,185,230,.9)' });
      g.text(`${S.pBefore.toFixed(2)} kg·m/s`, px + Math.min(W * 0.42, 540), py + 16, { s: 12.5, c: '#5dd0ff', align: 'right', mono: true });
      // 动量条（前 / 后）
      const pMax = Math.max(Math.abs(S.pBefore), 0.001);
      g.rect(px, py + 24, bw, 8, { fill: 'rgba(93,208,255,.28)', r: 4 });
      if (S.collided && pAfter !== null) {
        g.rect(px, py + 36, bw * Math.abs(pAfter) / pMax, 8, { fill: '#5dd0ff', r: 4 });
        g.text('碰前', px - 6, py + 32, { s: 10, c: 'rgba(150,170,210,.7)', align: 'right' });
        g.text('碰后', px - 6, py + 44, { s: 10, c: 'rgba(150,170,210,.7)', align: 'right' });
      }
      g.text(`动能 E = ½m₁v₁² + ½m₂v₂²：${S.eBefore.toFixed(2)} J`, px, py + 70, { s: 12, c: 'rgba(160,185,230,.9)' });
      if (S.collided) {
        const lost = (1 - eAfter / S.eBefore) * 100;
        g.rect(px, py + 78, bw, 8, { fill: 'rgba(255,180,84,.25)', r: 4 });
        g.rect(px, py + 90, bw * U.clamp(eAfter / S.eBefore, 0, 1), 8, { fill: '#ffb454', r: 4 });
        g.text(`碰后动能 ${eAfter.toFixed(2)} J（损失 ${lost.toFixed(1)}%）`, px, py + 112, { s: 12, c: '#ffb454', mono: true });
      } else {
        g.rect(px, py + 78, bw, 8, { fill: 'rgba(255,180,84,.25)', r: 4 });
        g.text('等待碰撞…（按 R 可重置）', px, py + 108, { s: 12, c: 'rgba(150,170,210,.65)' });
      }

      // 轨道
      g.line(40, yTrack + 44, W - 30, yTrack + 44, { c: 'rgba(140,170,255,.3)', w: 1.4 });
      for (let x = 0; x <= 10; x++) {
        g.line(X(x), yTrack + 44, X(x), yTrack + 50, { c: 'rgba(140,170,255,.35)', w: 1 });
        if (x % 2 === 0) g.text(x + '', X(x), yTrack + 66, { s: 10.5, c: 'rgba(140,160,200,.7)', align: 'center', mono: true });
      }

      // 球
      const r1 = S.rc(p.m1) * sc, r2 = S.rc(p.m2) * sc;
      const drawBall = (x, r, col, col2, label, v) => {
        const cx = X(x), cy = yTrack - r;
        const c = g.raw;
        const gr = c.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
        gr.addColorStop(0, col2);
        gr.addColorStop(1, col);
        c.save(); c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill(); c.restore();
        g.circle(cx, cy, r, { c: 'rgba(255,255,255,.25)', w: 1.5 });
        g.text(label, cx, cy + 1, { s: Math.min(18, r * 0.8), c: '#0b1524', align: 'center', baseline: 'middle', w: 700 });
        // 速度箭头
        const vl = U.clamp(v * 22, -150, 150);
        const ay = cy - r - 20;
        if (Math.abs(vl) > 4) {
          g.arrow(cx, ay, cx + vl, ay, { c: '#5dd0ff', w: 2.2, head: 9 });
        }
        g.text(`${v >= 0 ? '' : ''}${v.toFixed(2)} m/s`, cx, ay - 12, { s: 11.5, c: '#9fe4ff', align: 'center', mono: true });
      };
      drawBall(S.x1, r1, '#2a86b8', '#9fe4ff', '1', S.v1);
      drawBall(S.x2, r2, '#c07a24', '#ffe0ae', '2', S.v2);

      // 碰撞闪光
      if (S.collided && S.flash > 0 && S.collidedAt) {
        const fx = X(S.collidedAt[0]), fy = yTrack - Math.min(r1, r2);
        const rr = (1 - S.flash) * 70 + 8;
        g.circle(fx, fy, rr, { c: U.rgba('#ffe066', S.flash * 0.9), w: 3 });
        g.circle(fx, fy, rr * 0.6, { c: U.rgba('#ffffff', S.flash * 0.5), w: 2 });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + 0.3;
          g.line(fx + Math.cos(a) * rr * 0.7, fy + Math.sin(a) * rr * 0.7, fx + Math.cos(a) * rr * 1.25, fy + Math.sin(a) * rr * 1.25,
            { c: U.rgba('#ffe066', S.flash), w: 2 });
        }
        g.text('碰撞！', fx, fy - rr - 18, { s: 15, c: '#ffe066', align: 'center', w: 700 });
      }
    },
    readouts(S) {
      const p = S.p;
      const pNow = p.m1 * S.v1 + p.m2 * S.v2;
      const eNow = 0.5 * p.m1 * S.v1 * S.v1 + 0.5 * p.m2 * S.v2 * S.v2;
      const out = [
        { l: '状态', v: S.collided ? '碰撞后' : '碰撞前', c: S.collided ? 'ok' : '' },
        { l: '球 1 速度 v₁', v: `${S.v1.toFixed(2)} <em>m/s</em>` },
        { l: '球 2 速度 v₂', v: `${S.v2.toFixed(2)} <em>m/s</em>` },
        { l: '总动量 p', v: `${pNow.toFixed(2)} <em>kg·m/s</em>` },
        { l: '总动能 E', v: `${eNow.toFixed(2)} <em>J</em>` },
      ];
      if (S.collided) {
        out.push({ l: '碰后 v₁′', v: `${S.after1.toFixed(2)} <em>m/s</em>`, c: 'hi' });
        out.push({ l: '碰后 v₂′', v: `${S.after2.toFixed(2)} <em>m/s</em>`, c: 'hi' });
        out.push({ l: '动能损失', v: `${((1 - eNow / S.eBefore) * 100).toFixed(1)}<em>%</em>`, c: (1 - eNow / S.eBefore) * 100 > 0.1 ? 'warn' : 'ok' });
        out.push({ l: '恢复系数 e', v: `${p.e.toFixed(2)}` });
      }
      return out;
    },
    info: {
      formula: '<i>v</i><sub>1</sub>′ = <span class="frac"><span>(<i>m</i><sub>1</sub>−<i>e m</i><sub>2</sub>)<i>v</i><sub>1</sub> + (1+<i>e</i>)<i>m</i><sub>2</sub><i>v</i><sub>2</sub></span><span><i>m</i><sub>1</sub>+<i>m</i><sub>2</sub></span></span>,&nbsp;&nbsp; <i>v</i><sub>2</sub>′ = <span class="frac"><span>(<i>m</i><sub>2</sub>−<i>e m</i><sub>1</sub>)<i>v</i><sub>2</sub> + (1+<i>e</i>)<i>m</i><sub>1</sub><i>v</i><sub>1</sub></span><span><i>m</i><sub>1</sub>+<i>m</i><sub>2</sub></span></span>',
      points: [
        '无论碰撞是否弹性，<b>总动量守恒</b>：p 碰前 = p 碰后（面板里两条蓝条一样长）。',
        '恢复系数 <code>e = 1</code>：完全弹性碰撞，动能守恒。',
        '<code>e = 0</code>：完全非弹性碰撞，碰后两球粘在一起——此时动能损失最大（面板能看到百分比）。',
        '试试 m₁ = m₂、e = 1：两球会「交换速度」——这是牛顿摆的秘密。',
      ],
    },
  });

  /* =====================================================================
     6. 斜面与摩擦
     ===================================================================== */
  PB.add({
    id: 'incline',
    cat: '力学',
    title: '斜面与摩擦',
    desc: '把重力和摩擦力拆开看。当 tanθ 超过摩擦系数 μ，物体开始下滑。',
    params: [
      { key: 'th', label: '斜面倾角 θ', min: 10, max: 60, step: 1, value: 30, unit: '°', reset: true },
      { key: 'mu', label: '动摩擦因数 μ', min: 0, max: 1, step: 0.02, value: 0.2, digits: 2, reset: true },
      { key: 'm', label: '质量 m', min: 0.5, max: 5, step: 0.5, value: 1, unit: 'kg' },
    ],
    init(S) {
      S.time = 0;
      S.s = 0; S.v = 0;        // 沿斜面下滑的距离 / 速度
      S.L = 6;                  // 斜面长 6 m
      S.still = false;
      S.done = false;
    },
    step(S, dt) {
      const th = (S.p.th * Math.PI) / 180;
      const g = 9.8;
      const a = g * (Math.sin(th) - S.p.mu * Math.cos(th));
      if (S.v === 0 && a <= 0) { S.still = true; S.time += dt; return; }
      S.still = false;
      if (S.done) return;
      S.v += a * dt;
      S.s += S.v * dt;
      S.time += dt;
      if (S.s >= S.L) { S.s = S.L; S.done = true; }
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const th = (S.p.th * Math.PI) / 180, m = S.p.m, g0 = 9.8;
      const L = S.L;
      const cosT = Math.cos(th), sinT = Math.sin(th);

      // 斜面几何（左上顶 → 右下底）
      const availW = W * 0.58, availH = H * 0.56 - TOP * 0.4;
      const sc = Math.min(availW / (L * cosT), availH / (L * sinT));
      const lenPx = L * sc;
      const baseX = W * 0.15, baseY = TOP + 24;
      const Ax = baseX, Ay = baseY + lenPx * 0; // 顶部
      const topY = baseY;
      const Bx = Ax + L * cosT * sc, By = topY + L * sinT * sc; // 底部（右下）
      const Cx = Ax, Cy = By; // 左下（底）
      // 位置：斜面表面从 A 到 B 距离 s
      const tHat = [cosT, sinT];
      const nHat = [sinT, -cosT]; // 离开斜面朝上
      const surfX = Ax + tHat[0] * S.s * sc, surfY = Ay + tHat[1] * S.s * sc;
      const blk = 0.72 * sc; // 方块边长 px
      const cx = surfX + nHat[0] * blk * 0.5, cy = surfY + nHat[1] * blk * 0.5;

      // 背景
      g.dots(20, TOP, W - 20, H - 16, 36);

      // 斜面三角形
      g.path([[Ax, Ay], [Bx, By], [Cx, Cy]], { close: true, fill: 'rgba(27,46,86,.85)', c: 'rgba(140,170,255,.5)', w: 2 });
      // 剖面斜线
      g.raw.save();
      g.raw.beginPath(); g.raw.moveTo(Ax, Ay); g.raw.lineTo(Bx, By); g.raw.lineTo(Cx, Cy); g.raw.closePath(); g.raw.clip();
      for (let k = -400; k < 1600; k += 22) {
        g.line(k, 0, k + 500, 500, { c: 'rgba(140,170,255,.08)', w: 1 });
      }
      g.raw.restore();
      // 底边地面
      g.line(Cx, By, W - 60, By, { c: 'rgba(140,170,255,.4)', w: 1.5 });

      // 角度弧（底角 θ 在 B 点）
      g.arc(Bx, By, 46, Math.PI, Math.PI + Math.atan2(Ay - By, Ax - Bx) + TAU, { c: 'rgba(255,224,102,.0)', w: 0 });
      g.arc(Bx, By, 46, Math.PI - th, Math.PI, { c: '#ffe066', w: 1.8 });
      g.text(`θ = ${S.p.th}°`, Bx - 78, By - 12, { s: 13, c: '#ffe066', mono: true });
      // 斜面长度标注
      g.text(`${L} m`, (Ax + Bx) / 2 - 26, (Ay + By) / 2 - 16, { s: 11.5, c: 'rgba(160,185,230,.75)', mono: true });

      // 方块（随斜面旋转）
      const c = g.raw;
      c.save();
      c.translate(cx, cy);
      c.rotate(th);
      c.fillStyle = 'rgba(40, 78, 130, .96)';
      c.strokeStyle = '#7fdbff';
      c.lineWidth = 2.2;
      c.beginPath();
      c.roundRect(-blk / 2, -blk / 2, blk, blk, 8);
      c.fill(); c.stroke();
      c.fillStyle = '#eaf5ff';
      c.font = `600 ${Math.max(13, blk * 0.3)}px "Segoe UI","Microsoft YaHei",sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(`${m} kg`, 0, 1);
      c.restore();

      // 受力矢量
      const N = m * g0 * cosT;               // 支持力大小
      const fMag = S.still ? m * g0 * sinT : S.p.mu * N; // 静摩擦/动摩擦
      const fs = 62 / (m * g0);              // mg 箭头固定 62px
      const arrow = (fx, fy, dx, dy, mag, col, label, dash) => {
        const L2 = mag * fs;
        if (L2 < 3) return;
        const ex = fx + dx * L2, ey = fy + dy * L2;
        g.arrow(fx, fy, ex, ey, { c: col, w: 2.4, head: 10, dash });
        g.text(label, ex + dx * 6, ey + dy * 6, { s: 11.5, c: col, mono: true, align: dx < -0.3 ? 'right' : dx > 0.3 ? 'left' : 'center', bg: 'rgba(7,11,22,.6)' });
      };
      // 重力 mg
      arrow(cx, cy, 0, 1, m * g0, '#ff6b81', `mg=${(m * g0).toFixed(1)}`);
      // 沿斜面分量 mg sinθ（虚线，向下）
      arrow(cx, cy, tHat[0], tHat[1], m * g0 * sinT, 'rgba(255,180,84,.95)', `mg sinθ=${(m * g0 * sinT).toFixed(1)}`, [6, 4]);
      // 垂直分量 mg cosθ（虚线，压向斜面）
      arrow(cx, cy, -nHat[0], -nHat[1], N, 'rgba(255,180,84,.85)', `mg cosθ=${N.toFixed(1)}`, [6, 4]);
      // 支持力 N（离开斜面）
      arrow(cx, cy, nHat[0], nHat[1], N, '#5dd0ff', `N=${N.toFixed(1)}`);
      // 摩擦力 f（沿斜面向上）
      arrow(cx, cy, -tHat[0], -tHat[1], fMag, '#5ef0ae', `f=${fMag.toFixed(1)}`);

      // 状态文字
      const a = g0 * (sinT - S.p.mu * cosT);
      const msg = S.still
        ? `静摩擦足以平衡：tanθ = ${Math.tan(th).toFixed(2)} ≤ μ = ${S.p.mu.toFixed(2)}，物体静止`
        : `a = g(sinθ − μcosθ) = ${a.toFixed(2)} m/s²`;
      g.text(msg, 24, H - 24, { s: 13.5, c: S.still ? '#ffe066' : '#9fe4ff', align: 'left', bg: 'rgba(7,11,22,.6)' });
    },
    readouts(S) {
      const th = (S.p.th * Math.PI) / 180, g0 = 9.8, m = S.p.m, mu = S.p.mu;
      const N = m * g0 * Math.cos(th);
      const a = g0 * (Math.sin(th) - mu * Math.cos(th));
      const f = S.still ? m * g0 * Math.sin(th) : mu * N;
      return [
        { l: '是否下滑', v: S.still ? '静止' : (S.done ? '已到底' : '下滑中'), c: S.still ? 'hi' : 'ok' },
        { l: '加速度 a', v: S.still ? '0' : `${a.toFixed(2)} <em>m/s²</em>` },
        { l: '速度 v', v: `${S.v.toFixed(2)} <em>m/s</em>` },
        { l: '已下滑 s', v: `${S.s.toFixed(2)} <em>m</em>` },
        { l: '临界角 θc = arctan μ', v: `${((Math.atan(mu) * 180) / Math.PI).toFixed(1)}<em>°</em>` },
        { l: '支持力 N = mg cosθ', v: `${N.toFixed(2)} <em>N</em>` },
        { l: '重力 mg', v: `${(m * g0).toFixed(1)} <em>N</em>` },
        { l: '摩擦力 f', v: `${f.toFixed(2)} <em>N</em>` },
      ];
    },
    info: {
      formula: '<i>a</i> = <i>g</i>(sin<i>θ</i> − <i>μ</i> cos<i>θ</i>) &nbsp;&nbsp;·&nbsp;&nbsp; 临界角 tan<i>θ</i><sub>c</sub> = <i>μ</i>',
      points: [
        '把重力分解：沿斜面向下的 <code>mg sinθ</code> 是「下滑的动力」，垂直斜面的 <code>mg cosθ</code> 决定支持力与摩擦力。',
        '滑动摩擦 <code>f = μN = μmg cosθ</code>，方向沿斜面向上。',
        '当 <code>tanθ ≤ μ</code>（即 θ ≤ θc）时，重力分力比最大静摩擦还小，物体保持静止。',
        '注意：摩擦力大小与质量无关——改变 m 只会让所有箭头一起变长，却不会改变物体是否下滑。',
      ],
    },
  });

  /* =====================================================================
     7. 万有引力与轨道
     ===================================================================== */
  PB.add({
    id: 'orbit',
    cat: '力学',
    title: '万有引力 · 轨道',
    desc: '调初速度：小于、等于、大于环绕速度，就会得到椭圆、圆、或者一去不回的双曲线。扇形展示开普勒第二定律。',
    params: [
      { key: 'vr', label: '初速度 v₀ / v环绕', min: 0.55, max: 1.45, step: 0.01, value: 0.8, digits: 2, reset: true },
      { key: 'M', label: '中心天体质量 M', min: 0.5, max: 3, step: 0.1, value: 1, digits: 1, reset: true },
    ],
    init(S) {
      S.time = 0;
      S.r0 = 1;
      S.GM = S.p.M;
      S.x = S.r0; S.y = 0;
      const vc = Math.sqrt(S.GM / S.r0);
      S.vx = 0; S.vy = S.p.vr * vc;
      S.trail = [];
      S.lastRec = -1;
      S.maxR = 1;
      S.viewR = 1.6;
      S.sectorT = 0;
      S.sectorPts = [];
      S.sectors = [];
      S.sectorStep = 0.24;
      // 星空（归一化坐标；用可复现随机数，回看时间轴时星空不闪烁）
      S.stars = [];
      PB.rng.seed(S);
      for (let i = 0; i < 170; i++) S.stars.push([PB.rng.next(S), PB.rng.next(S), PB.rng.next(S) * 1.4 + 0.3, PB.rng.next(S) * 0.6 + 0.2]);
    },
    step(S, dt) {
      const GM = S.GM;
      const acc = (x, y) => {
        const r2 = x * x + y * y;
        const r = Math.sqrt(r2);
        const k = -GM / (r2 * r);
        return [k * x, k * y];
      };
      // RK4 for (x, y, vx, vy)
      const st = [S.x, S.y, S.vx, S.vy];
      const f = (s) => { const a = acc(s[0], s[1]); return [s[2], s[3], a[0], a[1]]; };
      const k1 = f(st);
      const k2 = f(st.map((v, i) => v + k1[i] * dt / 2));
      const k3 = f(st.map((v, i) => v + k2[i] * dt / 2));
      const k4 = f(st.map((v, i) => v + k3[i] * dt));
      for (let i = 0; i < 4; i++) st[i] += (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
      S.x = st[0]; S.y = st[1]; S.vx = st[2]; S.vy = st[3];
      S.time += dt;
      const r = Math.hypot(S.x, S.y);
      if (r > S.maxR) S.maxR = r;
      const target = Math.max(1.5, S.maxR * 1.14);
      S.viewR += (target - S.viewR) * Math.min(1, dt * 1.8);

      if (S.time - S.lastRec >= 0.008) {
        S.trail.push([S.x, S.y]);
        if (S.trail.length > 4200) S.trail.shift();
        S.lastRec = S.time;
      }
      // 开普勒扇形
      S.sectorT += dt;
      S.sectorPts.push([S.x, S.y]);
      if (S.sectorPts.length > 400) S.sectorPts.shift();
      if (S.sectorT >= S.sectorStep) {
        S.sectorT -= S.sectorStep;
        if (S.sectorPts.length > 2) {
          S.sectors.push(S.sectorPts);
          if (S.sectors.length > 44) S.sectors.shift();
        }
        S.sectorPts = [[S.x, S.y]];
      }
    },
    draw(g, S) {
      const W = g.W, H = g.H;
      g.clear(BG);
      const cx = W / 2, cy = H / 2 + 10;
      const sc = (Math.min(W, H) * 0.40) / S.viewR;
      const X = (x) => cx + x * sc, Y = (y) => cy - y * sc;
      const c = g.raw;

      // 星空
      for (const s of S.stars) {
        const sx = s[0] * W, sy = s[1] * H;
        c.save();
        c.globalAlpha = s[3] * (0.55 + 0.45 * Math.sin(S.time * s[2] + s[0] * 40));
        c.fillStyle = '#cfe7ff';
        c.beginPath(); c.arc(sx, sy, 1.15, 0, TAU); c.fill();
        c.restore();
      }

      // 扫过的扇形（开普勒第二定律）
      for (let i = 0; i < S.sectors.length; i++) {
        const pts = S.sectors[i];
        if (pts.length < 2) continue;
        const poly = [[cx, cy]].concat(pts.map((p) => [X(p[0]), Y(p[1])]));
        g.path(poly, { close: true, fill: i % 2 ? 'rgba(93,208,255,.10)' : 'rgba(255,180,84,.10)', noStroke: true });
        g.line(cx, cy, X(pts[pts.length - 1][0]), Y(pts[pts.length - 1][1]), { c: 'rgba(255,255,255,.07)', w: 1 });
      }
      // 当前正在扫的扇形
      if (S.sectorPts.length > 1) {
        const poly = [[cx, cy]].concat(S.sectorPts.map((p) => [X(p[0]), Y(p[1])]));
        g.path(poly, { close: true, fill: 'rgba(93,208,255,.14)', noStroke: true });
      }

      // 轨道轨迹
      if (S.trail.length > 1) {
        g.path(S.trail.map((p) => [X(p[0]), Y(p[1])]), { c: U.rgba('#5dd0ff', 0.85), w: 2 });
      }

      // 恒星
      const rad = 26 + 12 * S.p.M;
      const gr = c.createRadialGradient(cx, cy, 0, cx, cy, rad * 3.2);
      gr.addColorStop(0, 'rgba(255,244,214,.98)');
      gr.addColorStop(0.18, 'rgba(255,206,110,.9)');
      gr.addColorStop(0.5, 'rgba(255,170,70,.28)');
      gr.addColorStop(1, 'rgba(255,150,60,0)');
      c.save(); c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, rad * 3.2, 0, TAU); c.fill(); c.restore();
      g.circle(cx, cy, rad * 0.55, { fill: '#fff3d6' });
      g.text(`M = ${S.p.M.toFixed(1)}`, cx, cy + rad * 0.55 + 20, { s: 12, c: 'rgba(255,220,150,.85)', align: 'center', mono: true });

      // 行星
      const px = X(S.x), py = Y(S.y);
      g.circle(px, py, 13, { c: 'rgba(93,208,255,.35)', w: 2 });
      g.circle(px, py, 7.5, { fill: '#7fe0ff' });

      // 速度矢量
      const vs = 34 / Math.sqrt(S.GM);
      g.arrow(px, py, px + S.vx * vs, py - S.vy * vs, { c: '#ffe066', w: 2.2, head: 9 });
      g.text('v', px + S.vx * vs + 8, py - S.vy * vs - 4, { s: 12, c: '#ffe066', mono: true });

      // 图例
      g.rect(W - 224, TOP + 12, 206, 70, { fill: 'rgba(10,16,32,.66)', c: 'rgba(140,170,255,.18)', w: 1, r: 10 });
      g.rect(W - 212, TOP + 24, 12, 12, { fill: 'rgba(93,208,255,.35)' });
      g.text('相等时间内扫过的面积相等', W - 194, TOP + 35, { s: 11.5, c: 'rgba(170,195,240,.9)' });
      g.text('（开普勒第二定律）', W - 194, TOP + 54, { s: 11, c: 'rgba(140,160,200,.7)' });
    },
    readouts(S) {
      const GM = S.GM;
      const r = Math.hypot(S.x, S.y);
      const v = Math.hypot(S.vx, S.vy);
      const E = 0.5 * v * v - GM / r;
      const h = S.x * S.vy - S.y * S.vx;
      const e = Math.sqrt(Math.max(0, 1 + (2 * E * h * h) / (GM * GM)));
      let type = '椭圆（束缚）', a = '—', T = '—';
      if (Math.abs(e - 0) < 0.02) type = '近圆（束缚）';
      if (E < 0) {
        a = (-GM / (2 * E)).toFixed(3);
        T = (TAU * Math.sqrt(Math.pow(-GM / (2 * E), 3) / GM)).toFixed(2);
      } else if (E >= -1e-4 && E <= 1e-4) type = '抛物线（刚好逃逸）';
      else type = '双曲线（逃逸）';
      return [
        { l: '距离 r', v: `${r.toFixed(3)} <em>R₀</em>` },
        { l: '速度 v', v: `${v.toFixed(3)} <em>v_c</em>` },
        { l: '比能量 E = v²/2 − GM/r', v: `${E.toFixed(3)}`, c: 'hi' },
        { l: '离心率 e', v: `${e.toFixed(3)}` },
        { l: '轨道类型', v: type, c: 'wide' },
        { l: '半长轴 a', v: a === '—' ? '—' : `${a} <em>R₀</em>` },
        { l: '周期 T', v: T === '—' ? '—' : `${T} <em>t₀</em>` },
      ];
    },
    info: {
      formula: '<i>F</i> = <span class="frac"><span><i>G M m</i></span><span><i>r</i>²</span></span> &nbsp;·&nbsp; <i>v</i><sub>环绕</sub> = √(<i>GM</i>/<i>r</i>) &nbsp;·&nbsp; <i>T</i>² = <span class="frac"><span>4π²<i>a</i>³</span><span><i>GM</i></span></span>',
      points: [
        '万有引力始终指向中心天体，提供做圆周运动所需的向心力。',
        '<b>v₀ = v环绕</b>：做匀速圆周运动；<b>v₀ &lt; v环绕</b>：椭圆，当前点是远地点；<b>v₀ &gt; v环绕</b>：椭圆更扁，直到达到 √2 倍时刚好逃逸。',
        '能量 E = v²/2 − GM/r 决定了一切：E &lt; 0 被束缚，E ≥ 0 一去不回。',
        '变暗的扇形是行星在相等时间内扫过的面积——无论离恒星近还是远，每一块面积都相等。',
        '单位约定：取 GM = 1、初始距离 R₀ = 1。距离以 R₀ 为单位，速度以圆轨道速度 v_c = √(GM/R₀) 为单位，时间以 t₀ = R₀/v_c 为单位。',
      ],
    },
  });
})();