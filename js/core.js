/* ==========================================================================
   物理实验台 · Physics Bench — 核心
   提供：PB 注册表、数学工具 U、Canvas 渲染器 G
   作者：B站 UP主 善恶潮汐（原创）
   ========================================================================== */
(function () {
  'use strict';

  const PB = (window.PB = {
    list: [],
    byId: Object.create(null),
    add(def) {
      if (!def.id) throw new Error('实验缺少 id');
      def.params = def.params || [];
      for (const p of def.params) if (p.value === undefined) p.value = p.min;
      PB.list.push(def);
      PB.byId[def.id] = def;
      return def;
    },
  });

  /* ----------------------------- 通用工具 ------------------------------- */
  const U = (PB.U = {
    TAU: Math.PI * 2,
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    map: (v, a, b, c, d) => c + ((v - a) / (b - a)) * (d - c),
    smooth: (t) => t * t * (3 - 2 * t),
    rand: (a, b) => a + Math.random() * (b - a),
    // 高斯随机数（Box–Muller）；传入实验状态 S 时使用可复现的伪随机数流
    gauss(S) {
      const rnd = () => (S ? PB.rng.next(S) : Math.random());
      let u = 0, v = 0;
      while (u === 0) u = rnd();
      while (v === 0) v = rnd();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(U.TAU * v);
    },
    fmt(v, d = 2) {
      if (v === null || v === undefined || !isFinite(v)) return '—';
      const a = Math.abs(v);
      if (a >= 1e5 || (a > 0 && a < 1e-3)) return v.toExponential(1);
      return v.toFixed(d);
    },
    hex2rgb(hex) {
      let h = hex.replace('#', '');
      if (h.length === 3) h = h.split('').map((c) => c + c).join('');
      const n = parseInt(h, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    },
    rgba(hex, a) {
      const [r, g, b] = U.hex2rgb(hex);
      return `rgba(${r},${g},${b},${a})`;
    },
    // 线性混色
    mix(hexA, hexB, t) {
      const a = U.hex2rgb(hexA), b = U.hex2rgb(hexB);
      const c = a.map((v, i) => Math.round(v + (b[i] - v) * U.clamp(t, 0, 1)));
      return `rgb(${c[0]},${c[1]},${c[2]})`;
    },
    // 取“好看”的刻度步长（1 / 2 / 5 × 10ⁿ）
    niceStep(span, target = 6) {
      const raw = span / Math.max(1, target);
      const p = Math.pow(10, Math.floor(Math.log10(raw)));
      const r = raw / p;
      let m = 1;
      if (r > 1.5) m = 2;
      if (r > 3.2) m = 5;
      if (r > 6.5) m = 10;
      return m * p;
    },
    // 把波长（nm）转成近似的 sRGB 显示色
    wavelengthToRGB(nm) {
      let r = 0, g = 0, b = 0;
      if (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1; }
      else if (nm >= 440 && nm < 490) { g = (nm - 440) / 50; b = 1; }
      else if (nm >= 490 && nm < 510) { g = 1; b = -(nm - 510) / 20; }
      else if (nm >= 510 && nm < 580) { r = (nm - 510) / 70; g = 1; }
      else if (nm >= 580 && nm < 645) { r = 1; g = -(nm - 645) / 65; }
      else if (nm >= 645 && nm <= 780) { r = 1; }
      else if (nm > 780) { r = .45; g = .12; b = .12; }
      else { r = .45; g = .1; b = .45; }
      let f = 1;
      if (nm > 700) f = 0.3 + 0.7 * (780 - nm) / 80;
      else if (nm < 420) f = 0.3 + 0.7 * (nm - 380) / 40;
      const to = (v) => Math.round(255 * Math.pow(Math.max(0, v) * f, 0.8));
      return [to(r), to(g), to(b)];
    },
  });

  // 常用色板
  PB.PAL = ['#5dd0ff', '#ffb454', '#5ef0ae', '#ff6b81', '#b490ff', '#ffe066', '#4dd4c6', '#ff9f6e'];

  /* --------------------------- 可复现随机数 -----------------------------
     所有实验中的随机性都通过这里（随机数状态保存在 S.rngState 中），
     这样「时间轴回看」从任意时刻重放时，能复现出与当时逐位相同的随机序列。
     seed() 只在 init 时调用一次（用 Math.random 取种子），之后全部走 next()。 */
  PB.rng = {
    seed(S) {
      S.rngState = (Math.random() * 4294967296) >>> 0;
      return S.rngState;
    },
    next(S) {
      if (S.rngState === undefined) PB.rng.seed(S);
      const a = (S.rngState = (S.rngState + 0x6D2B79F5) >>> 0);
      let t = Math.imul(a ^ (a >>> 15), a | 1);
      t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };

  /* --------------------------- 状态快照（深拷贝） -------------------------
     用于时间轴的关键帧。规则：
       · 数组 / 纯对象 / TypedArray 递归复制（共享引用用 memo 保持同一性）
       · 函数（如碰撞实验的 S.rc）按引用保留
       · 缓存 / DOM / 离屏画布等宿主对象（SHARED_STATE_KEYS 里的键）直接共享引用，
         它们都自带失效检查（如 cache.key、gridD），不属于物理状态。 */
  PB.SHARED_STATE_KEYS = new Set(['cache', 'off', 'octx', 'img', 'grid', 'gridD', 'lut', 'RH', 'RW']);
  PB.cloneState = function cloneState(S) {
    const memo = new Map();
    function cp(v) {
      if (v === null || typeof v !== 'object') return v;
      const hit = memo.get(v);
      if (hit !== undefined) return hit;
      if (Array.isArray(v)) {
        const a = new Array(v.length);
        memo.set(v, a);
        for (let i = 0; i < v.length; i++) a[i] = cp(v[i]);
        return a;
      }
      if (ArrayBuffer.isView(v)) { const c = v.slice(); memo.set(v, c); return c; }
      const proto = Object.getPrototypeOf(v);
      if (proto === Object.prototype || proto === null) {
        const o = {};
        memo.set(v, o);
        for (const k in v) if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = cp(v[k]);
        return o;
      }
      return v; // DOM / 离屏画布 / ImageData 等宿主对象：共享引用
    }
    const out = {};
    for (const k in S) {
      if (!Object.prototype.hasOwnProperty.call(S, k)) continue;
      out[k] = PB.SHARED_STATE_KEYS.has(k) ? S[k] : cp(S[k]);
    }
    return out;
  };

  /* ----------------------------- 渲染器 -------------------------------- */
  class G {
    constructor(ctx, W, H, dpr) {
      this.ctx = ctx;
      this.W = W;
      this.H = H;
      this.dpr = dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
    }

    clear(bg = '#070b16') {
      const c = this.ctx;
      c.save();
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.fillStyle = bg;
      c.fillRect(0, 0, this.W, this.H);
      c.restore();
    }

    // 竖向渐变背景
    gradient(c1, c2) {
      const c = this.ctx;
      const gr = c.createLinearGradient(0, 0, 0, this.H);
      gr.addColorStop(0, c1);
      gr.addColorStop(1, c2);
      c.save();
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.fillStyle = gr;
      c.fillRect(0, 0, this.W, this.H);
      c.restore();
    }

    line(x1, y1, x2, y2, o = {}) {
      const c = this.ctx;
      c.save();
      c.globalAlpha = o.a ?? 1;
      c.strokeStyle = o.c || '#ffffff';
      c.lineWidth = o.w || 1;
      c.setLineDash(o.dash || []);
      c.lineCap = o.cap || 'round';
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      c.stroke();
      c.restore();
    }

    // 折线 / 多边形
    path(pts, o = {}) {
      const c = this.ctx;
      if (!pts || !pts.length) return;
      c.save();
      c.globalAlpha = o.a ?? 1;
      c.strokeStyle = o.c || '#ffffff';
      c.lineWidth = o.w || 1;
      c.setLineDash(o.dash || []);
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      if (o.close) c.closePath();
      if (o.fill) { c.fillStyle = o.fill; c.fill(); }
      if (!o.noStroke) c.stroke();
      c.restore();
    }

    rect(x, y, w, h, o = {}) {
      const c = this.ctx;
      c.save();
      c.globalAlpha = o.a ?? 1;
      c.beginPath();
      if (o.r) c.roundRect(x, y, w, h, o.r); else c.rect(x, y, w, h);
      if (o.fill) { c.fillStyle = o.fill; c.fill(); }
      if (o.c) {
        c.strokeStyle = o.c; c.lineWidth = o.w || 1;
        c.setLineDash(o.dash || []); c.stroke();
      }
      c.restore();
    }

    circle(x, y, r, o = {}) {
      const c = this.ctx;
      c.save();
      c.globalAlpha = o.a ?? 1;
      c.beginPath();
      c.arc(x, y, Math.max(0, r), 0, U.TAU);
      if (o.fill) { c.fillStyle = o.fill; c.fill(); }
      if (o.c) {
        c.strokeStyle = o.c; c.lineWidth = o.w || 1;
        c.setLineDash(o.dash || []); c.stroke();
      }
      c.restore();
    }

    // 圆弧（角度：弧度，0 在右，顺时针）
    arc(x, y, r, a0, a1, o = {}) {
      const c = this.ctx;
      c.save();
      c.globalAlpha = o.a ?? 1;
      c.beginPath();
      c.arc(x, y, Math.max(0, r), a0, a1);
      if (o.fill) { c.fillStyle = o.fill; c.fill(); }
      if (o.c) {
        c.strokeStyle = o.c; c.lineWidth = o.w || 1;
        c.setLineDash(o.dash || []); c.stroke();
      }
      c.restore();
    }

    arrow(x1, y1, x2, y2, o = {}) {
      const c = this.ctx;
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 0.8) return;
      const hl = Math.min(o.head ?? 11, len * 0.5);
      const hw = o.headW ?? hl * 0.52;
      const a = Math.atan2(dy, dx);
      const bx = x2 - Math.cos(a) * hl, by = y2 - Math.sin(a) * hl;
      this.line(x1, y1, bx, by, o);
      c.save();
      c.globalAlpha = o.a ?? 1;
      c.fillStyle = o.c || '#ffffff';
      c.beginPath();
      c.moveTo(x2, y2);
      c.lineTo(bx + Math.cos(a + Math.PI / 2) * hw, by + Math.sin(a + Math.PI / 2) * hw);
      c.lineTo(bx - Math.cos(a + Math.PI / 2) * hw, by - Math.sin(a + Math.PI / 2) * hw);
      c.closePath();
      c.fill();
      c.restore();
    }

    text(str, x, y, o = {}) {
      const c = this.ctx;
      const size = o.s || 14;
      c.save();
      c.font = `${o.w || 500} ${size}px ${o.mono
        ? 'ui-monospace,"Cascadia Code",Consolas,monospace'
        : '"Segoe UI","Microsoft YaHei UI","Microsoft YaHei","PingFang SC",sans-serif'}`;
      c.textAlign = o.align || 'left';
      c.textBaseline = o.baseline || 'alphabetic';
      c.globalAlpha = o.a ?? 1;
      if (o.bg) {
        const m = c.measureText(str);
        const padX = 5, padY = 3;
        let bx = x - padX;
        if (c.textAlign === 'center') bx = x - m.width / 2 - padX;
        if (c.textAlign === 'right') bx = x - m.width - padX;
        c.fillStyle = o.bg;
        c.beginPath();
        c.roundRect(bx, y - size * 0.86 - padY, m.width + padX * 2, size * 1.32 + padY * 2, 5);
        c.fill();
      }
      c.fillStyle = o.c || '#e8eefc';
      c.fillText(str, x, y);
      c.restore();
    }

    // 点阵背景
    dots(x0, y0, x1, y1, step, o = {}) {
      const c = this.ctx;
      c.save();
      c.fillStyle = o.c || 'rgba(140,170,255,.14)';
      const r = o.r || 1.1;
      for (let x = x0; x <= x1 + 0.01; x += step) {
        for (let y = y0; y <= y1 + 0.01; y += step) {
          c.beginPath();
          c.arc(x, y, r, 0, U.TAU);
          c.fill();
        }
      }
      c.restore();
    }

    // 细线网格
    rules(x0, y0, x1, y1, sx, sy, o = {}) {
      const c = this.ctx;
      c.save();
      c.strokeStyle = o.c || 'rgba(140,170,255,.07)';
      c.lineWidth = 1;
      c.setLineDash(o.dash || []);
      c.beginPath();
      for (let x = x0; x <= x1 + 0.01; x += sx) { c.moveTo(x, y0); c.lineTo(x, y1); }
      for (let y = y0; y <= y1 + 0.01; y += sy) { c.moveTo(x0, y); c.lineTo(x1, y); }
      c.stroke();
      c.restore();
    }

    // 需要原始 canvas 时使用
    get raw() { return this.ctx; }

    /* ---------------- 内嵌曲线图 ---------------- */
    // o: {x, y, w, h, xmin, xmax, ymin, ymax, series:[{pts:[[x,y]...], c, w, dash, fill, dot}],
    //     xlabel, ylabel, bg, gridN, xline, yline(参考线 [{v, c, label}]), clipX:[xmin,xmax]}
    chart(o) {
      const c = this.ctx;
      const { x, y, w, h } = o;
      const xmin = o.xmin, xmax = o.xmax, ymin = o.ymin, ymax = o.ymax;
      const rr = o.r ?? 10;
      c.save();
      c.fillStyle = o.bg || 'rgba(8, 13, 28, .82)';
      c.beginPath();
      c.roundRect(x, y, w, h, rr);
      c.fill();

      c.save();
      c.beginPath();
      c.roundRect(x, y, w, h, rr);
      c.clip();

      const nx = o.nx || 4, ny = o.ny || 4;
      c.strokeStyle = 'rgba(140,170,255,.1)';
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 1; i < nx; i++) { const gx = x + (w * i) / nx; c.moveTo(gx, y); c.lineTo(gx, y + h); }
      for (let i = 1; i < ny; i++) { const gy = y + (h * i) / ny; c.moveTo(x, gy); c.lineTo(x + w, gy); }
      c.stroke();

      const sx = (v) => x + ((v - xmin) / (xmax - xmin)) * w;
      const sy = (v) => y + h - ((v - ymin) / (ymax - ymin)) * h;

      // 参考线
      for (const rl of o.hlines || []) {
        if (rl.v < ymin || rl.v > ymax) continue;
        c.strokeStyle = rl.c || 'rgba(140,170,255,.3)';
        c.lineWidth = 1;
        c.setLineDash(rl.dash || [4, 4]);
        c.beginPath(); c.moveTo(x, sy(rl.v)); c.lineTo(x + w, sy(rl.v)); c.stroke();
        c.setLineDash([]);
        if (rl.label) this.text(rl.label, x + w - 6, sy(rl.v) - 4, { s: 10, c: rl.c || 'rgba(160,180,220,.8)', align: 'right', mono: true });
      }
      for (const rl of o.vlines || []) {
        if (rl.v < xmin || rl.v > xmax) continue;
        c.strokeStyle = rl.c || 'rgba(140,170,255,.3)';
        c.lineWidth = 1;
        c.setLineDash(rl.dash || [4, 4]);
        c.beginPath(); c.moveTo(sx(rl.v), y); c.lineTo(sx(rl.v), y + h); c.stroke();
        c.setLineDash([]);
      }
      // 零轴
      if (xmin < 0 && xmax > 0) {
        c.strokeStyle = 'rgba(140,170,255,.32)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(sx(0), y); c.lineTo(sx(0), y + h); c.stroke();
      }
      if (ymin < 0 && ymax > 0) {
        c.strokeStyle = 'rgba(140,170,255,.32)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(x, sy(0)); c.lineTo(x + w, sy(0)); c.stroke();
      }

      // 曲线
      for (const s of o.series || []) {
        if (!s.pts || s.pts.length < 2) continue;
        const col = s.c || '#5dd0ff';
        c.strokeStyle = col;
        c.lineWidth = s.w || 1.8;
        c.setLineDash(s.dash || []);
        c.beginPath();
        let started = false;
        for (const p of s.pts) {
          if (!isFinite(p[1])) { started = false; continue; }
          const px = sx(p[0]), py = sy(p[1]);
          if (!started) { c.moveTo(px, py); started = true; } else c.lineTo(px, py);
        }
        c.stroke();
        c.setLineDash([]);

        if (s.fill) {
          const y0 = sy(U.clamp(0, ymin, ymax));
          c.beginPath();
          let first = true;
          for (const p of s.pts) {
            if (!isFinite(p[1])) continue;
            const px = sx(p[0]), py = sy(U.clamp(p[1], ymin, ymax));
            if (first) { c.moveTo(px, y0); c.lineTo(px, py); first = false; } else c.lineTo(px, py);
          }
          const last = s.pts[s.pts.length - 1];
          c.lineTo(sx(last[0]), y0);
          c.closePath();
          c.fillStyle = s.fill;
          c.fill();
        }
        if (s.dot && s.dot.length) {
          for (const d of s.dot) {
            c.beginPath(); c.arc(sx(d[0]), sy(d[1]), d[2] || 4, 0, U.TAU);
            c.fillStyle = d[3] || col; c.fill();
          }
        }
      }
      c.restore();

      // 边框
      c.strokeStyle = o.border || 'rgba(140,170,255,.25)';
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(x, y, w, h, rr);
      c.stroke();

      if (o.xlabel) this.text(o.xlabel, o.xlabelOut ? x + w - 4 : x + w - 8, o.xlabelOut ? y + h + 17 : y + h - 6, { s: 10.5, c: 'rgba(150,170,210,.8)', align: 'right' });
      if (o.ylabel) this.text(o.ylabel, x + 8, y + 14, { s: 10.5, c: 'rgba(150,170,210,.8)' });
      if (o.xminLabel) this.text(o.xminLabel, x + 6, y + h - 6, { s: 10, c: 'rgba(120,140,180,.75)', mono: true });
      if (o.xmaxLabel) this.text(o.xmaxLabel, x + w - 6, y + h - 6, { s: 10, c: 'rgba(120,140,180,.75)', mono: true, align: 'right' });
      c.restore();
    }
  }

  PB.G = G;
})();