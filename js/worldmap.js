// 世界地圖：要亮哪裡、標什麼，由頁面決定。
//   const m = await WorldMap(元素, { view: [西, 南, 東, 北], detail: [西, 南, 東, 北] });
//   m.set({ view, fills: { 364: "#7a2e25" }, names: [364], marks: [...], arcs: [...], lines: [...] });
// 國家用 ISO 數字代碼（字串，補滿三位）。detail＝拉近時改用細版國界的範圍，不給就只用粗版。
// 國界資料：geo/countries-50m.json（整張世界）、countries-10m.json（拉近用），Natural Earth 公有領域，是現在的國界。
"use strict";
const WorldMap = (() => {
  const U = 1000, R = Math.PI / 180, S = U / (2 * Math.PI);          // 麥卡托投影，全世界寬＝1000 單位
  const X = lon => (lon * R + Math.PI) * S;
  const Y = lat => U / 2 - Math.log(Math.tan(Math.PI / 4 + Math.max(-84, Math.min(84, lat)) * R / 2)) * S;
  const DETAIL_K = 9;                                                // 每單位超過 9 px 就換細版
  const COLOR = { sea: "#0a0d10", land: "#171e26", coast: "#3d4955", border: "#2a343f", name: "#aab4bf" };
  // 中文國名與標示位置；沒列到的國家照樣會畫，只是不寫名字
  const NAMES = {
    "364": ["伊朗", 54.5, 32.6], "376": ["以色列", 34.9, 31.2], "682": ["沙烏地", 44.6, 23.6], "887": ["葉門", 47.6, 15.7], "512": ["阿曼", 56.9, 20.6],
    "784": ["阿聯", 54.2, 23.5], "634": ["卡達", 51.2, 25.2], "048": ["巴林", 50.55, 26.05], "414": ["科威特", 47.6, 29.25], "368": ["伊拉克", 43.4, 33.1],
    "400": ["約旦", 36.7, 31], "422": ["黎巴嫩", 35.9, 33.9], "760": ["敘利亞", 38.5, 35.1], "792": ["土耳其", 34.6, 39.1], "818": ["埃及", 29.5, 26.6],
    "586": ["巴基斯坦", 68.6, 29.2], "004": ["阿富汗", 66, 33.9], "795": ["土庫曼", 59.3, 39.2], "729": ["蘇丹", 30, 15.8], "356": ["印度", 78.5, 22.5],
    "840": ["美國", -99, 39.5], "826": ["英國", -1.6, 52.8], "372": ["愛爾蘭", -8, 53.2], "250": ["法國", 2.4, 46.6], "276": ["德國", 10.3, 51.1],
    "724": ["西班牙", -3.6, 40.2], "620": ["葡萄牙", -8.1, 39.6], "380": ["義大利", 12.6, 42.9], "300": ["希臘", 22, 39.4], "196": ["賽普勒斯", 33.1, 35],
    "616": ["波蘭", 19.3, 52.1], "643": ["俄羅斯", 95, 62], "804": ["烏克蘭", 31.4, 49], "156": ["中國", 103, 35.5], "158": ["台灣", 121, 23.7],
    "392": ["日本", 138.3, 36.6], "410": ["南韓", 127.9, 36.4], "702": ["新加坡", 103.8, 1.35], "056": ["比利時", 4.6, 50.6], "528": ["荷蘭", 5.6, 52.3], "756": ["瑞士", 8.2, 46.8], "124": ["加拿大", -105, 56], "764": ["泰國", 101, 15.2], "710": ["南非", 23.5, -30.5], "068": ["玻利維亞", -64.5, -16.7], "191": ["克羅埃西亞", 16.4, 45.6],
    "076": ["巴西", -52, -10], "036": ["澳洲", 134, -25],
  };

  // 畫一串點。跨過 180 度經線（俄羅斯東端、斐濟）時接著往外畫，不折回另一邊；整串以多數點所在的那邊為準
  function trace(path, p) {
    let off = 0, sum = 0; const xs = new Float64Array(p.length / 2);
    for (let i = 0; i < xs.length; i++) { const x = p[2 * i]; if (i) { const d = x - p[2 * i - 2]; if (d > U / 2) off -= U; else if (d < -U / 2) off += U; } sum += xs[i] = x + off; }
    const back = Math.floor(sum / xs.length / U) * U;
    for (let i = 0; i < xs.length; i++) path[i ? "lineTo" : "moveTo"](xs[i] - back, p[2 * i + 1]);
  }

  // topojson → 每國一個 Path2D，外加海岸線與國界線。clip 有給就只留範圍內的
  function decode(topo, clip, thin = 0) {
    const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
    const box = clip && [X(clip[0]), Y(clip[3]), X(clip[2]), Y(clip[1])];
    const hit = b => !box || (b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1]);
    const arcs = topo.arcs.map(a => {
      let p = new Float32Array(a.length * 2);
      const b = [1e9, 1e9, -1e9, -1e9];
      let x = 0, y = 0;
      a.forEach((d, i) => {
        x += d[0]; y += d[1];
        const u = p[2 * i] = X(x * sx + tx), v = p[2 * i + 1] = Y(y * sy + ty);
        if (u < b[0]) b[0] = u; if (v < b[1]) b[1] = v; if (u > b[2]) b[2] = u; if (v > b[3]) b[3] = v;
      });
      if (thin && a.length > 2) {                                    // 離上一點不到 thin 的跳過，頭尾一定留，鄰國才接得起來
        const q = [p[0], p[1]], e = p.length - 2;
        for (let i = 2; i < e; i += 2) if (Math.hypot(p[i] - q[q.length - 2], p[i + 1] - q[q.length - 1]) >= thin) q.push(p[i], p[i + 1]);
        q.push(p[e], p[e + 1]); p = Float32Array.from(q);
      }
      return { p, b, n: 0 };
    });
    const land = new Path2D(), items = [];
    for (const g of topo.objects.countries.geometries) {
      if (g.id === "010" || !g.arcs) continue;                       // 南極不畫
      const polys = g.type === "Polygon" ? [g.arcs] : g.arcs, path = new Path2D();
      for (const poly of polys) for (const ring of poly) for (const i of ring) arcs[i < 0 ? ~i : i].n++;
      let any = false;
      for (const poly of polys) {
        if (!poly[0].some(i => hit(arcs[i < 0 ? ~i : i].b))) { if (box) continue; }
        any = true;
        for (const ring of poly) {
          const pts = [];
          for (const i of ring) {
            const { p } = arcs[i < 0 ? ~i : i], n = p.length / 2;
            for (let k = pts.length ? 1 : 0; k < n; k++) { const q = i < 0 ? n - 1 - k : k; pts.push(p[2 * q], p[2 * q + 1]); }
          }
          trace(path, pts); path.closePath();
        }
      }
      if (any) { land.addPath(path); items.push({ id: g.id || g.properties.name, name: g.properties.name, path }); }
    }
    const coast = new Path2D(), border = new Path2D();
    for (const a of arcs) if (a.n && hit(a.b)) {
      const to = a.n > 1 ? border : coast;
      trace(to, a.p);
    }
    return { land, items, coast, border };
  }
  const get = f => new Promise((ok, no) => {                          // 細版地圖用到才載入
    const k = "geo-" + f.match(/\d+m/)[0]; if (window.PUB[k]) return ok(window.PUB[k]);
    const s = document.createElement("script"); s.src = "data/" + k + ".js"; s.onload = () => ok(window.PUB[k]); s.onerror = () => no(new Error("讀不到地圖檔")); document.head.append(s);
  });

  const make = async function (el, opt = {}) {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.classList.add("wm");
    if (!document.getElementById("wm-css")) document.head.insertAdjacentHTML("beforeend", `<style id="wm-css">
      .wm { position: relative; overflow: hidden; background: ${COLOR.sea}; touch-action: pan-y; }
      .wm canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
      .wm .wm-z { position: absolute; right: 14px; bottom: 12px; display: flex; gap: 4px; z-index: 3; }
      .wm .wm-z button { width: 26px; height: 26px; padding: 0; font: 15px/1 "Segoe UI", sans-serif; color: #d9dee4; background: #0f1318; border: 1px solid #38434f; border-radius: 2px; cursor: pointer; }
      .wm .wm-z button:hover { border-color: #f0a830; }
      .wm .wm-tip { position: absolute; z-index: 4; pointer-events: none; padding: 3px 8px; font-size: 12.5px; color: #fff; background: #0f1318; border: 1px solid #38434f; border-radius: 2px; white-space: nowrap; }
    </style>`);
    el.innerHTML = `<canvas></canvas><canvas></canvas><div class="wm-z"><button data-z="1.6" title="放大">+</button><button data-z=".625" title="縮小">−</button><button data-z="0" title="回到這頁的範圍">⌂</button></div><div class="wm-tip" hidden></div>`;
    const [cb, co] = el.querySelectorAll("canvas"), B = cb.getContext("2d"), O = co.getContext("2d"), tip = el.querySelector(".wm-tip");
    const st = { view: opt.view || [-130, -25, 155, 65], fills: {}, names: [], marks: [], arcs: [], lines: [], pick: null, pad: opt.pad || [16, 16, 16, 16] };
    let w = 0, h = 0, dpr = 1, v = null, anim = 0, coarse, fine = null, moved = false, visible = true, hot = null;
    const topo = await get("countries-50m.json"); coarse = decode(topo);
    const wide = opt.detail && [opt.detail[0] - 45, Math.max(-60, opt.detail[1] - 25), opt.detail[2] + 45, Math.min(78, opt.detail[3] + 18)];
    const near50 = wide && decode(topo, wide), lite = decode(topo, null, .3);   // 移動中用：拉近時只留常看的範圍，拉遠時抽稀。慢的是描邊，線越少越順
    const inside = () => { const [a, s, b, n] = wide; return v.x - w / 2 / v.k > X(a) && v.x + w / 2 / v.k < X(b) && v.y - h / 2 / v.k > Y(n) && v.y + h / 2 / v.k < Y(s); };

    const fit = ([a, s, b, n]) => {
      const [pt, pr, pb, pl] = typeof st.pad === "function" ? st.pad(w, h) : st.pad;
      const x0 = X(a), x1 = X(b), y0 = Y(n), y1 = Y(s), iw = Math.max(60, w - pl - pr), ih = Math.max(60, h - pt - pb);
      const k = Math.min(iw / (x1 - x0), ih / (y1 - y0));
      return { k, x: (x0 + x1) / 2 + (pr - pl) / 2 / k, y: (y0 + y1) / 2 + (pb - pt) / 2 / k };
    };
    const sx = lon => (X(lon) - v.x) * v.k + w / 2, sy = lat => (Y(lat) - v.y) * v.k + h / 2;

    function base(fast) {
      const g = fast ? (v.k < 14 ? lite : near50 && inside() ? near50 : coarse) : v.k >= DETAIL_K && fine ? fine : coarse;
      B.setTransform(dpr, 0, 0, dpr, 0, 0); B.fillStyle = COLOR.sea; B.fillRect(0, 0, w, h);
      B.setTransform(dpr * v.k, 0, 0, dpr * v.k, dpr * (w / 2 - v.x * v.k), dpr * (h / 2 - v.y * v.k));
      B.fillStyle = COLOR.land; B.fill(g.land);
      const lit = g.items.filter(i => st.fills[i.id]);
      for (const i of lit) { B.fillStyle = st.fills[i.id]; B.fill(i.path); }
      B.lineJoin = fast ? "bevel" : "round";
      B.lineWidth = .7 / v.k; B.strokeStyle = COLOR.border; B.stroke(g.border);
      B.lineWidth = .8 / v.k; B.strokeStyle = COLOR.coast; B.stroke(g.coast);
      B.lineWidth = 1 / v.k; B.strokeStyle = "rgba(255,255,255,.34)"; for (const i of lit) B.stroke(i.path);
      if (hot) { const i = g.items.find(i => i.id === hot); if (i) { B.lineWidth = 1.8 / v.k; B.strokeStyle = "#f0a830"; B.stroke(i.path); } }
    }

    // 弧線控制點：往上拱，距離越遠拱越高
    const ctrl = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); return [(a[0] + b[0]) / 2 - dy * .16, (a[1] + b[1]) / 2 - Math.abs(dx) * .16 - d * .06]; };
    function over(t) {
      O.setTransform(dpr, 0, 0, dpr, 0, 0); O.clearRect(0, 0, w, h);
      const taken = [], free = r => r[0] > 2 && r[1] > 2 && r[2] < w - 2 && r[3] < h - 2 && !taken.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
      const text = (s, x, y, c, font) => { O.font = font; O.lineWidth = 3; O.strokeStyle = "rgba(10,13,16,.85)"; O.lineJoin = "round"; O.strokeText(s, x, y); O.fillStyle = c; O.fillText(s, x, y); };
      O.textBaseline = "middle";
      for (const l of st.lines) {
        if (l.minK && v.k < l.minK) continue;
        O.beginPath(); l.pts.forEach((p, i) => O[i ? "lineTo" : "moveTo"](sx(p[0]), sy(p[1])));
        O.setLineDash(l.dash || []); O.lineWidth = l.w || 2; O.strokeStyle = l.color; O.lineCap = "round"; O.stroke(); O.setLineDash([]);
      }
      st.arcs.forEach((a, n) => {
        const p = [sx(a.a[0]), sy(a.a[1])], q = [sx(a.b[0]), sy(a.b[1])], c = ctrl(p, q);
        O.beginPath(); O.moveTo(...p); O.quadraticCurveTo(...c, ...q); O.globalAlpha = .5; O.lineWidth = 1.5; O.strokeStyle = a.color; O.stroke(); O.globalAlpha = 1;
        const at = s => [0, 1].map(i => (1 - s) ** 2 * p[i] + 2 * s * (1 - s) * c[i] + s * s * q[i]);
        const u = calm ? 1 : ((t / 1500 + n * .23) % 1.25);
        if (u <= 1) for (let i = 0; i < 9; i++) { const s = u - i * .018; if (s < 0) break; O.globalAlpha = 1 - i / 9; O.beginPath(); O.arc(...at(s), 2.6 - i * .2, 0, 7); O.fillStyle = a.color; O.fill(); }
        O.globalAlpha = 1;
      });
      for (const m of st.marks) {
        const x = m.sx = sx(m.lon), y = m.sy = sy(m.lat);
        if (m.pulse && !calm) { const u = (t / 1600) % 1; O.beginPath(); O.arc(x, y, 5 + u * 20, 0, 7); O.globalAlpha = 1 - u; O.lineWidth = 1.6; O.strokeStyle = m.color; O.stroke(); O.globalAlpha = 1; }
        O.beginPath(); O.arc(x, y, m.r || 4, 0, 7); O.fillStyle = m.color; O.fill(); O.lineWidth = 1.5; O.strokeStyle = COLOR.sea; O.stroke();
        if (m.pulse) taken.push([x - 7, y - 7, x + 7, y + 7]);
      }
      let dots = false;                                            // 先放閃動標記的名字，小點不能把它擠掉
      for (const m of [...st.marks].sort((a, b) => !!b.pulse - !!a.pulse || (b.r || 4) - (a.r || 4))) {
        if (!m.pulse && !dots) { dots = true; for (const o of st.marks) if (!o.pulse) taken.push([o.sx - 4, o.sy - 4, o.sx + 4, o.sy + 4]); }
        if (!m.label || (m.minK && v.k < m.minK && !m.pulse)) continue;
        const f = m.pulse ? "600 13px 'Segoe UI', 'Microsoft JhengHei UI', sans-serif" : "12px 'Segoe UI', 'Microsoft JhengHei UI', sans-serif";
        O.font = f; const tw = O.measureText(m.label).width, x = m.sx, y = m.sy, gap = 7 + (m.r || 4);
        const spot = [[x + gap, y], [x - gap - tw, y], [x - tw / 2, y - gap - 6], [x - tw / 2, y + gap + 6]].find(([a, b]) => free([a - 2, b - 8, a + tw + 2, b + 8]));
        if (!spot) continue;
        taken.push([spot[0] - 2, spot[1] - 8, spot[0] + tw + 2, spot[1] + 8]);
        text(m.label, ...spot, m.pulse ? "#fff" : "#c9d1da", f);
      }
      for (const l of st.lines) if (l.label && !(l.minK && v.k < l.minK)) {
        const p = l.at || l.pts[l.pts.length >> 1], f = "12px 'Segoe UI', 'Microsoft JhengHei UI', sans-serif"; O.font = f;
        const tw = O.measureText(l.label).width, x = sx(p[0]), y = sy(p[1]);
        const spot = [[x + 9, y + 11], [x + 9, y - 11], [x - tw - 9, y + 11], [x - tw - 9, y - 11]].find(([a, b]) => free([a - 2, b - 8, a + tw + 2, b + 8]));
        if (spot) { taken.push([spot[0] - 2, spot[1] - 8, spot[0] + tw + 2, spot[1] + 8]); text(l.label, ...spot, l.color, f); }
      }
      for (const id of st.names) {
        const n = NAMES[id]; if (!n) continue;
        const f = "12px 'Segoe UI', 'Microsoft JhengHei UI', sans-serif"; O.font = f;
        const tw = O.measureText(n[0]).width, x = sx(n[1]) - tw / 2, y = sy(n[2]);
        if (free([x - 3, y - 8, x + tw + 3, y + 8])) { taken.push([x - 3, y - 8, x + tw + 3, y + 8]); text(n[0], x, y, COLOR.name, f); }
      }
    }
    // 有閃動或弧線才持續重畫，而且只重畫上層
    let loop = 0, last = 0;
    const live = () => !calm && visible && (st.arcs.length || st.marks.some(m => m.pulse));
    const tick = t => { loop = 0; if (!v) return; if (t - last > 30) { last = t; over(t); } if (live()) loop = requestAnimationFrame(tick); };
    const kick = () => { over(performance.now()); if (!loop && live()) loop = requestAnimationFrame(tick); };
    let settle = 0;
    const draw = fast => { clearTimeout(settle); base(fast); kick(); if (fast) settle = setTimeout(base, 140); };   // 停下來再換細版

    function go(to, ms = 850) {
      cancelAnimationFrame(anim);
      if (!v || calm || !ms || document.hidden) { const first = !v; v = to; draw(!first && !ms); return; }
      const f = { ...v }, t0 = performance.now(), dk = 1 / to.k - 1 / f.k, flat = Math.abs(Math.log(to.k / f.k)) < .02;
      const step = t => {
        const u = Math.min(1, (t - t0) / ms), e = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
        const k = f.k * (to.k / f.k) ** e, c = flat ? e : (1 / k - 1 / f.k) / dk;
        v = u === 1 ? to : { k, x: f.x + (to.x - f.x) * c, y: f.y + (to.y - f.y) * c };
        draw(u < 1);
        if (u < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    }
    let sharp = 0;
    const sheet = d => { dpr = d; for (const c of [cb, co]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } };
    function size() {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      const full = Math.min(2, devicePixelRatio || 1); w = r.width; h = r.height; clearTimeout(sharp);
      sheet(v ? Math.min(1, full) : full);                           // 尺寸連續在變時先用低解析度，停下來再補清楚
      if (v) sharp = setTimeout(() => { sheet(full); draw(); }, 120);
      go(fit(st.view), 0);
    }
    new ResizeObserver(size).observe(el); size();
    new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible && v) kick(); }).observe(el);
    if (opt.detail) get("countries-10m.json").then(t => { fine = decode(t, opt.detail); if (v) draw(); }).catch(() => {});   // 細版讀不到就用粗版

    // 滑鼠：拖曳平移、點標記或國家；滾輪留給頁面捲動
    const near = e => { const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const mark = st.marks.filter(m => m.key && Math.hypot(m.sx - x, m.sy - y) < 11).sort((a, b) => Math.hypot(a.sx - x, a.sy - y) - Math.hypot(b.sx - x, b.sy - y))[0];
      let id = null;
      if (!mark && opt.countries) { B.setTransform(1, 0, 0, 1, 0, 0); const g = v.k >= DETAIL_K && fine ? fine : coarse, px = (x - w / 2) / v.k + v.x, py = (y - h / 2) / v.k + v.y; id = (g.items.find(i => opt.countries(i.id) && B.isPointInPath(i.path, px, py)) || {}).id || null; }
      return { x, y, mark, id }; };
    let drag = null;
    co.addEventListener("pointerdown", e => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, v: { ...v } }; moved = false; });
    addEventListener("pointermove", e => {
      if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 4) moved = true; if (moved) { cancelAnimationFrame(anim); v = { k: drag.v.k, x: drag.v.x - dx / drag.v.k, y: drag.v.y - dy / drag.v.k }; tip.hidden = true; draw(); } return; }
      if (e.target !== co) { if (!tip.hidden) tip.hidden = true; if (hot) { hot = null; base(); opt.hover?.(null); } return; }
      const n = near(e), s = n.mark ? n.mark.tip || n.mark.label : n.id ? opt.countries(n.id) : "";
      co.style.cursor = s ? "pointer" : "grab"; tip.hidden = !s;
      if (s) { tip.textContent = s; tip.style.left = Math.min(n.x + 14, w - tip.offsetWidth - 6) + "px"; tip.style.top = Math.max(4, n.y - 30) + "px"; }
      if (hot !== n.id) { hot = n.id; base(); opt.hover?.(n.id); }
    });
    addEventListener("pointerup", e => { const d = drag; drag = null; if (d && !moved && e.target === co) { const n = near(e); if (n.mark) opt.click?.({ mark: n.mark }); else if (n.id) opt.click?.({ id: n.id }); } });
    addEventListener("pointercancel", () => { drag = null; });
    el.querySelector(".wm-z").addEventListener("click", e => { const z = +e.target.dataset?.z; if (Number.isNaN(z)) return; if (!z) return go(fit(st.view)); go({ ...v, k: Math.max(.8, Math.min(400, v.k * z)) }, 300); });

    return {
      set(o, ms) {
        const refit = o.view && String(o.view) !== String(st.view);
        Object.assign(st, o);
        if (!v) return;
        const move = refit || o.home; draw(move && ms !== 0); if (move) go(fit(st.view), ms);
      },
      hot(id) { hot = id; if (v) base(); },
      get zoom() { return v?.k; },
      get marks() { return st.marks; },
    };
  };
  make.iso = zh => Object.keys(NAMES).find(id => NAMES[id][0] === zh);
  make.zh = id => NAMES[id]?.[0] || "";
  make.at = id => NAMES[id]?.slice(1);
  return make;
})();
