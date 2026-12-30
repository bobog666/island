/* 像素美術：全部用程式畫在小畫布上，再整張放大，不需要任何圖檔 */
(function (root) {
  const INK = '#2b1c22';
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function pen(g) {
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const e = (cx, cy, rx, ry, c, half) => { g.fillStyle = c; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) { if (half && y > cy) break; const q = 1 - ((y + 0.5 - cy) / ry) ** 2; if (q <= 0) continue; const w = Math.round(rx * Math.sqrt(q)); g.fillRect(Math.round(cx - w), y, w * 2, 1); } };
    const l = (x0, y0, x1, y1, c, t) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; g.fillStyle = c; for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), t || 1, t || 1); };
    const map = (x, y, rows, pal) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (pal[ch]) r(x + i, y + j, 1, 1, pal[ch]); }));
    return { r, e, l, map, g };
  }
  function spr(w, h, fn, line) {
    const c = cv(w, h), g = c.getContext('2d', { willReadFrequently: true }); fn(pen(g));
    if (line !== 0) {
      const d = g.getImageData(0, 0, w, h), a = d.data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 128, L = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) L.push(x, y);
      g.fillStyle = line || INK; for (let i = 0; i < L.length; i += 2) g.fillRect(L[i], L[i + 1], 1, 1);
    }
    return c;
  }
  const A = { INK, cv, pen, spr };

  /* ---------- 地面 ---------- */
  const RGB = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const GROUND = [
    ['#1d6a8f', '#1a6186', '#23759a'], ['#46adb5', '#3fa3ad', '#5cbdc0'], ['#efdba3', '#e6cf92', '#f6e7b8'], ['#83bf5a', '#78b552', '#97cd6a'],
    ['#5a9b4b', '#519145', '#69a955'], ['#a3a08f', '#96937f', '#b3b0a0'], ['#3f93c4', '#3989ba', '#59a8d3'],
  ].map((r) => r.map(RGB));
  function weave(cells, div, seed) { // 可以無縫重複的雜訊圖，事先算好再查表，省下大量計算
    const w = cells * div, t = new Float32Array(w * w), H1 = (x, y) => SIM.hash(x % cells, y % cells, seed);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const X = Math.floor(x / div), Y = Math.floor(y / div), u = x / div - X, v = y / div - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); t[y * w + x] = (H1(X, Y) * (1 - a) + H1(X + 1, Y) * a) * (1 - b) + (H1(X, Y + 1) * (1 - a) + H1(X + 1, Y + 1) * a) * b; }
    return { t, w };
  }
  A.ground = function (M) {
    const N = SIM.N, Z = 16, c = cv(N * Z, N * Z), g = c.getContext('2d'), im = g.createImageData(N * Z, N * Z), d = im.data, W = N * Z;
    const JX = weave(48, 5, 3), JY = weave(48, 5, 7), TN = weave(40, 7, 11), GR = weave(128, 1, 5); const T = new Uint8Array(W * W), rank = [0, 1, 3, 4, 5, 5, 2];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const q = (y % JX.w) * JX.w + (x % JX.w), jx = (JX.t[q] - 0.5) * 9, jy = (JY.t[q] - 0.5) * 9;
      const tx = Math.max(0, Math.min(N - 1, Math.floor((x + jx) / Z))), ty = Math.max(0, Math.min(N - 1, Math.floor((y + jy) / Z)));
      T[y * W + x] = M.t[ty * N + tx];
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, t = T[i], h = GR.t[(y & 127) * 128 + (x & 127)], n = TN.t[(y % TN.w) * TN.w + (x % TN.w)];
      let q = GROUND[t][n > 0.62 ? 2 : n < 0.36 ? 1 : 0];
      if (t >= 2 && t <= 5 && h > 0.965) q = GROUND[t][h > 0.983 ? 2 : 1];
      let k = 1; const dn = y + 1 < W ? T[i + W] : t, dn2 = y + 2 < W ? T[i + 2 * W] : t, up = y > 1 ? T[i - 2 * W] : t;
      if (t >= 3 && t !== 6 && (rank[dn] < rank[t] || rank[dn2] < rank[t])) k = 0.8;         // 草地的下緣有厚度
      if ((t === 1 || t === 6 || t === 0) && rank[up] > rank[t]) k = t === 1 ? 1.16 : 1.12;    // 水邊亮線
      if (t === 2 && (rank[dn] < 2 || dn === 6)) k = 0.88;
      const o = i * 4; d[o] = Math.min(255, q[0] * k); d[o + 1] = Math.min(255, q[1] * k); d[o + 2] = Math.min(255, q[2] * k); d[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const p = pen(g); // 小花、小貝殼
    for (let k = 0; k < N * N; k++) {
      const h = SIM.hash(k, 3, 9), x = (k % N) * Z + 3 + Math.floor(h * 977) % 9, y = Math.floor(k / N) * Z + 3 + Math.floor(h * 7919) % 9, t = M.t[k];
      if ((t === 3 && h > 0.86) || (t === 4 && h > 0.84)) { if (!M.n[k]) g.drawImage(S.tuft, (k % N) * Z + Math.floor(h * 331) % 5 - 2, Math.floor(k / N) * Z + 1); }
      else if (t === 3 && h < 0.13) { const f = ['#fff4dc', '#f6a5a0', '#ffd75e'][Math.floor(h * 1000) % 3]; p.r(x, y - 1, 1, 3, f); p.r(x - 1, y, 3, 1, f); p.r(x, y, 1, 1, '#e08a2c'); p.r(x, y + 2, 1, 2, '#5c9a45'); }
      else if (t === 4 && h < 0.2) { p.r(x, y, 1, 3, '#3f7a3b'); p.r(x + 2, y - 1, 1, 4, '#3f7a3b'); p.r(x + 4, y, 1, 3, '#7dbb5e'); }
      else if (t === 2 && h < 0.07) { p.r(x, y, 3, 2, '#fbf3df'); p.r(x + 1, y + 2, 1, 1, '#d9b98a'); }
      else if (t === 5 && h < 0.2) { p.r(x, y, 4, 1, '#827f6e'); p.r(x + 3, y + 1, 1, 2, '#827f6e'); }
    }
    // 海邊浪花：另外兩層，交替淡入淡出
    A.foam = [1, 4].map((far) => { const f = cv(W, W), q = f.getContext('2d'); q.fillStyle = '#e8fbf6'; for (let y = 6; y < W - 6; y++) for (let x = 6; x < W - 6; x++) { const i = y * W + x; if (T[i] !== 1) continue; let hit = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) if (T[(y + Math.round(b * far)) * W + x + Math.round(a * far)] === 2) hit = 1; if (!hit) continue; let near = 0; for (const j of [1, -1, W, -W]) for (let k = 1; k < far; k++) if (T[i + j * k] === 2) near = 1; if (!near && SIM.noise(x / 6, y / 6, 31 + far) > 0.36) q.fillRect(x, y, 1, 1); } return f; });
    return c;
  };
  const white = new WeakMap();
  A.flash = (c) => { let w = white.get(c); if (!w) { w = cv(c.width, c.height); const g = w.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fffbe8'; g.fillRect(0, 0, c.width, c.height); white.set(c, w); } return w; };

  /* ---------- 植物與石頭 ---------- */
  const S = (A.S = {});
  A.build = function () {
    const tree = (a, b, c, hi, s) => spr(34, 42, (p) => {
      p.r(14, 28, 6, 11, '#7a4d2c'); p.r(14, 28, 2, 11, '#93623a'); p.r(12, 37, 3, 2, '#7a4d2c'); p.r(19, 37, 3, 2, '#5f3a22');
      p.e(17, 20, 14, 11, c); p.e(10, 19, 8, 8, b); p.e(23, 18, 8, 8, b); p.e(16, 11, 10, 9, b); p.e(14, 9, 7, 6, a); p.e(8, 17, 5, 4, a); p.e(22, 15, 5, 4, a);
      [[11, 6], [15, 4], [6, 15], [20, 12], [24, 14], [12, 12], [17, 17], [9, 21]].forEach(([x, y], i) => p.r(x, y + ((i * s) % 3), 2, 1, hi)); p.r(12, 27, 10, 2, '#24513a');
    }, '#1e3a30');
    S.tree = [tree('#5fa953', '#3f8a49', '#2d6c42', '#9ad16f', 1), tree('#74b350', '#4f9443', '#35733d', '#b3da74', 2)];
    const palm = (nut) => spr(40, 44, (p) => {
      for (let i = 0; i < 26; i++) { const x = 17 + Math.round(Math.sin(i / 11) * 4); p.r(x, 40 - i, 4, 1, i % 4 < 2 ? '#a9743f' : '#8a5a33'); p.r(x, 40 - i, 1, 1, '#c99554'); }
      const L = (dx, dy, c, c2) => { for (let i = 0; i < 16; i++) { const t = i / 15, x = 21 + dx * t, y = 14 + dy * t + 10 * t * t; p.r(Math.round(x), Math.round(y) - 1, 2, 3 - Math.floor(t * 2), i % 3 ? c : c2); if (i > 3) p.r(Math.round(x), Math.round(y) + 1, 1, 3, c2); } };
      L(-17, -6, '#3f8a49', '#2d6c42'); L(16, -7, '#3f8a49', '#2d6c42'); L(-13, -13, '#5fa953', '#3f8a49'); L(12, -14, '#5fa953', '#3f8a49'); L(-2, -13, '#74b350', '#4f9443'); L(-9, 2, '#5fa953', '#2d6c42'); L(9, 2, '#5fa953', '#2d6c42');
      if (nut) { p.e(20, 17, 3, 3, '#7a4a2a'); p.e(25, 18, 3, 3, '#6a3f24'); p.r(19, 15, 1, 1, '#c08a57'); p.r(24, 16, 1, 1, '#c08a57'); }
    }, '#1e3a30');
    S.palm = [palm(1), palm(0)];
    const bush = (b) => spr(20, 18, (p) => { p.e(10, 11, 8, 6, '#2f7044'); p.e(7, 9, 5, 5, '#43894a'); p.e(13, 8, 5, 5, '#43894a'); p.e(9, 7, 4, 3, '#63ab55'); if (b) [[5, 10], [9, 7], [13, 9], [10, 12], [15, 12], [7, 13]].forEach(([x, y]) => { p.r(x, y, 2, 2, '#d8324a'); p.r(x, y, 1, 1, '#ff8b8b'); }); }, '#1e3a30');
    S.bush = [bush(1), bush(0)];
    const rock = (f) => spr(22, 20, (p) => { p.e(11, 12, 9, 7, '#77766f'); p.e(f ? 13 : 9, 10, 7, 6, '#96958b'); p.e(f ? 12 : 8, 8, 5, 3, '#b9b8ac'); p.l(f ? 8 : 13, 9, f ? 10 : 11, 15, '#5f5e59'); p.r(4, 17, 14, 1, '#5f5e59'); p.r(f ? 4 : 15, 13, 3, 2, '#7fa05c'); }, '#33313a');
    S.rock = [rock(0), rock(1)];
    S.tuft = spr(16, 14, (p) => { [[3, 12, 1, 5], [5, 12, 4, 3], [8, 12, 8, 1], [10, 12, 12, 3], [12, 12, 14, 6]].forEach((q, i) => p.l(q[0], q[1], q[2], q[3], i % 2 ? '#c6d860' : '#a0bf4c')); }, '#476c34');
    S.twig = spr(18, 14, (p) => { p.l(3, 10, 13, 5, '#a9743f', 2); p.l(3, 9, 13, 4, '#d8b082'); p.l(6, 5, 9, 8, '#93623a', 2); p.l(10, 6, 12, 10, '#93623a', 2); p.r(13, 3, 3, 2, '#74b350'); p.r(5, 3, 2, 2, '#74b350'); }, '#4a3020');
    S.drift = spr(20, 12, (p) => { p.l(3, 8, 15, 4, '#b98c5e', 3); p.l(3, 7, 15, 3, '#d8b082'); p.l(10, 5, 12, 1, '#a0744a', 2); p.r(2, 7, 2, 4, '#e6c79a'); }, '#5b3b28');
    S.grain = spr(16, 18, (p) => { [[4, 16, 2, 5], [7, 16, 6, 3], [10, 16, 11, 4], [12, 16, 14, 7]].forEach((q, i) => { p.l(q[0], q[1], q[2], q[3], '#b9a03c'); p.r(q[2] - 1, q[3] - 1, 3, 5, i % 2 ? '#f2c84b' : '#ffdf7a'); }); }, '#6b5320');
    S.claylump = spr(18, 14, (p) => { p.e(9, 8, 7, 4, '#b5613a'); p.e(7, 6, 4, 3, '#d17f50'); p.r(5, 5, 3, 1, '#eda074'); p.e(13, 10, 3, 2, '#9c4f2e'); }, '#5a2a1a');
    S.ore = spr(22, 20, (p) => { p.e(11, 12, 9, 7, '#6b6a66'); p.e(9, 10, 7, 6, '#86857c'); [[5, 9], [10, 7], [13, 12], [8, 14], [16, 14]].forEach(([x, y], i) => { p.r(x, y, 3, 2, '#e08a3c'); p.r(x, y, 1, 1, '#ffd08a'); if (i % 2) p.r(x + 1, y + 2, 2, 1, '#4fae8e'); }); }, '#33313a');
    S.pebble = spr(16, 12, (p) => { p.e(5, 7, 3, 3, '#a9a79b'); p.e(11, 8, 3, 2, '#8d8b80'); p.r(4, 5, 2, 1, '#d2d0c4'); p.r(10, 7, 2, 1, '#b9b7aa'); }, '#4a4743');
    S.stump = spr(14, 12, (p) => { p.r(3, 5, 8, 5, '#7a4d2c'); p.e(7, 5, 4, 2, '#d8b082'); p.r(6, 4, 2, 1, '#a9743f'); }, INK);

    /* ---------- 人 ---------- */
    const LOOK = [
      { hair: '#3a2a2c', hi: '#5b4543', skin: '#f0b98a', sh: '#d6966a', top: '#c8553d', low: '#8a5a33', band: '#e8b63c' },
      { hair: '#8a4b2a', hi: '#b06a3c', skin: '#fbd0a6', sh: '#e2a87c', top: '#4f9443', low: '#35733d', band: '#ff8fa3', long: 1 },
      { hair: '#e0913a', hi: '#f7b85c', skin: '#e3a276', sh: '#c4825a', top: '#3b7fa6', low: '#6a4126', band: '#f7e7c1', beard: 1 },
      { hair: '#f3e3b0', hi: '#fff8dc', skin: '#c98a5d', sh: '#a86d45', top: '#e8b63c', low: '#8a5a33', band: '#46adb5', tail: 1 },
    ];
    A.LOOK = LOOK;
    const man = (L, v, f, gear) => spr(18, 24, (p) => { // v: 0 正面 1 背面 2 側面（朝右）；f: 0 站 1/2 走
      const up = f ? 1 : 0, y = 3 - 0;
      // 腳
      if (v === 2) { p.r(f === 1 ? 5 : f === 2 ? 9 : 7, 19, 3, 3, L.sh); p.r(f === 1 ? 10 : f === 2 ? 6 : 8, 19, 3, f ? 2 : 3, L.skin); }
      else { p.r(6, 19, 2, f === 1 ? 2 : 3, L.skin); p.r(10, 19, 2, f === 2 ? 2 : 3, L.skin); }
      // 身體與衣服
      p.r(5, 13 - up + 1, 8, 4, L.top); p.r(5, 17, 8, 2, L.low); for (let i = 0; i < 4; i++) p.r(5 + i * 2, 19, 1, 1, L.low);
      if (v === 0) { p.r(5, 14, 2, 1, L.skin); p.r(7, 15, 2, 1, L.skin); } p.r(5, 16, 8, 1, L.band);
      if (gear) { const a = gear > 1 ? '#e08a3c' : '#b98048', b = gear > 1 ? '#ffd08a' : '#e6cba0'; p.r(5, 14 - up, 8, 3, a); p.r(5, 14 - up, 8, 1, b); if (gear > 1) { p.r(3, 13 - up, 3, 2, b); p.r(12, 13 - up, 3, 2, b); } }
      // 手
      if (v !== 2) { p.r(3, 14 + (f === 1 ? 1 : 0), 2, 4, L.skin); p.r(13, 14 + (f === 2 ? 1 : 0), 2, 4, L.sh); } else p.r(f === 1 ? 10 : f === 2 ? 6 : 8, 14, 2, 4, L.sh);
      // 頭
      const hy = y - up;
      if (L.long) { if (v === 0) { p.r(2, hy + 4, 3, 11, L.hair); p.r(13, hy + 4, 3, 11, L.hair); } else p.r(v === 2 ? 2 : 3, hy + 4, v === 2 ? 5 : 12, 11, L.hair); }
      if (L.tail) p.r(v === 2 ? 1 : v === 1 ? 7 : 13, hy + 5, v === 1 ? 4 : 3, 7, L.hair);
      p.r(4, hy + 1, 10, 10, L.skin); p.r(3, hy + 2, 12, 8, L.skin);
      if (v === 1) { p.r(3, hy + 1, 12, 9, L.hair); p.r(4, hy, 10, 11, L.hair); p.r(5, hy + 2, 4, 1, L.hi); }
      else {
        p.r(4, hy, 10, 3, L.hair); p.r(3, hy + 1, 12, 3, L.hair); p.r(5, hy + 1, 4, 1, L.hi);
        if (v === 0) { p.r(3, hy + 4, 1, 3, L.hair); p.r(14, hy + 4, 1, 3, L.hair); p.r(5, hy + 6, 2, 3, INK); p.r(11, hy + 6, 2, 3, INK); p.r(5, hy + 6, 1, 1, '#fff'); p.r(11, hy + 6, 1, 1, '#fff'); p.r(4, hy + 9, 1, 1, '#ef8c7a'); p.r(13, hy + 9, 1, 1, '#ef8c7a'); if (!L.beard) p.r(8, hy + 9, 2, 1, '#a8503f'); }
        else { p.r(3, hy + 3, 5, 5, L.hair); p.r(11, hy + 6, 2, 3, INK); p.r(11, hy + 6, 1, 1, '#fff'); p.r(12, hy + 9, 1, 1, '#ef8c7a'); }
        if (L.beard) { p.r(v ? 8 : 4, hy + 9, v ? 7 : 10, 2, L.hair); p.r(v ? 9 : 5, hy + 11, v ? 5 : 8, 2, L.hair); p.r(v ? 11 : 8, hy + 9, 2, 1, '#a8503f'); }
      }
      p.r(3, hy + 4, 12, 1, L.band); if (v === 1) p.r(8, hy + 5, 2, 3, L.band);
      if (L.long && v !== 1) { p.r(12, hy + 1, 3, 3, '#ff8fa3'); p.r(13, hy + 2, 1, 1, '#ffe27a'); }
      if (L.tail) { p.r(12, hy - 2, 1, 5, '#fff4dc'); p.r(13, hy - 1, 1, 4, '#46adb5'); }
    });
    S.men = [0, 1, 2].map((q) => LOOK.map((L) => [0, 1, 2].map((v) => [0, 1, 2].map((f) => man(L, v, f, q))))); S.man = S.men[0];

    /* ---------- 動物（都朝右） ---------- */
    const two = (w, h, fn) => [0, 1].map((f) => spr(w, h, (p) => fn(p, f)));
    S.wolf = two(28, 20, (p, f) => {
      p.l(2, 8, 6, 10, '#6b6f7d', 3); p.r(1, 6, 3, 3, '#e6e3dc'); p.e(12, 10, 8, 4, '#6b6f7d'); p.e(12, 9, 7, 3, '#858a98'); p.r(7, 12, 9, 2, '#c9c7c2');
      p.r(16, 5, 7, 7, '#858a98'); p.r(22, 8, 4, 3, '#c9c7c2'); p.r(25, 8, 1, 1, INK); p.r(16, 2, 2, 4, '#6b6f7d'); p.r(20, 2, 2, 4, '#6b6f7d'); p.r(20, 7, 2, 1, '#ffdf4a'); p.r(22, 11, 3, 1, '#fff');
      (f ? [5, 9, 14, 18] : [6, 8, 15, 17]).forEach((x, i) => p.r(x, 13, 2, i % 2 === f ? 4 : 5, i % 2 ? '#585c69' : '#6b6f7d'));
    });
    S.boar = two(30, 22, (p, f) => {
      p.e(13, 11, 10, 7, '#6a4632'); p.e(12, 9, 9, 5, '#865a40'); for (let i = 0; i < 7; i++) p.r(5 + i * 2, 3 + Math.abs(3 - i) * 0.5, 2, 3, '#43292a');
      p.r(20, 7, 6, 8, '#7a5039'); p.r(25, 10, 3, 5, '#d08f7a'); p.r(27, 11, 1, 1, INK); p.r(20, 5, 3, 3, '#43292a'); p.r(22, 9, 1, 2, INK); p.r(24, 13, 1, 4, '#fff7e0'); p.r(25, 12, 2, 1, '#fff7e0');
      (f ? [5, 9, 15, 19] : [6, 8, 16, 18]).forEach((x, i) => p.r(x, 16, 3, i % 2 === f ? 3 : 4, i % 2 ? '#43292a' : '#5a3a2c'));
    });
    S.saber = two(42, 30, (p, f) => {
      p.l(2, 7, 8, 14, '#c47b34', 3); p.r(1, 5, 3, 3, '#5a3527'); p.e(18, 15, 12, 6, '#d98f3f'); p.e(17, 13, 11, 4, '#efae57'); p.r(10, 19, 16, 3, '#f7dfae');
      [9, 14, 19, 24].forEach((x) => p.l(x, 9, x + 2, 14, '#8a4b2a', 2)); p.e(31, 11, 7, 6, '#efae57'); p.r(26, 3, 4, 4, '#d98f3f'); p.r(33, 3, 4, 4, '#d98f3f'); p.r(33, 12, 7, 4, '#f7dfae'); p.r(39, 11, 2, 2, INK);
      p.r(33, 8, 3, 2, '#fff'); p.r(35, 8, 1, 2, '#c8322b'); p.r(34, 15, 2, 8, '#fffbe8'); p.r(38, 15, 2, 7, '#fffbe8'); p.r(27, 6, 5, 1, '#8a4b2a');
      (f ? [8, 13, 23, 28] : [9, 12, 24, 27]).forEach((x, i) => p.r(x, 20, 4, i % 2 === f ? 6 : 8, i % 2 ? '#b36b2c' : '#d98f3f'));
    });
    S.mammoth = two(62, 50, (p, f) => {
      (f ? [9, 18, 33, 41] : [11, 17, 34, 40]).forEach((x, i) => { p.r(x, 32, 8, i % 2 === f ? 13 : 15, i % 2 ? '#4d2f28' : '#63402f'); p.r(x + 1, 44, 6, 2, '#d9c6a0'); });
      p.e(25, 24, 21, 15, '#6f4632'); p.e(24, 19, 18, 11, '#8a5a3e'); p.e(24, 14, 12, 6, '#a06d4a'); for (let i = 0; i < 12; i++) p.r(6 + i * 3, 33 + (i % 3), 2, 5, '#5a3829');
      p.e(46, 20, 11, 12, '#7d5038'); p.e(46, 12, 8, 7, '#a06d4a'); p.e(39, 21, 5, 7, '#5a3829'); p.r(50, 17, 3, 3, '#fff'); p.r(52, 17, 1, 3, '#c8322b');
      for (let i = 0; i < 18; i++) p.r(54 + Math.round(Math.sin(i / 5) * 2), 22 + i, 4, 1, i % 3 ? '#7d5038' : '#6f4632');
      p.l(49, 28, 52, 36, '#fff7e0', 3); p.l(52, 36, 59, 37, '#fff7e0', 3); p.r(59, 33, 2, 5, '#fff7e0');
    });
    const COAT = [['#c98a4b', '#e6b074', '#fff0d8'], ['#4a4148', '#6a5f68', '#f2e6d8'], ['#e8dcc4', '#fff6e2', '#c98a5d'], ['#8a5a3a', '#b07a4e', '#2f2430']];
    S.dogs = COAT.map(([a, b, c]) => [0, 1, 2].map((f) => spr(24, 18, (p) => {
      if (f === 2) { p.e(11, 13, 8, 3, a); p.e(11, 12, 7, 2, b); p.r(16, 10, 6, 5, b); p.r(20, 13, 2, 1, INK); p.r(17, 12, 2, 1, INK); p.r(15, 9, 2, 4, c); p.r(2, 12, 3, 2, a); return; }
      p.l(1, f ? 4 : 6, 4, 9, a, 2); p.e(10, 10, 6, 3, a); p.e(10, 9, 5, 2, b); p.r(7, 12, 6, 1, c); p.r(13, 4, 7, 7, b); p.r(19, 7, 3, 3, c); p.r(21, 7, 1, 1, INK); p.r(17, 6, 1, 2, INK); p.r(13, 3, 2, 5, a); p.r(18, 3, 2, 2, a); p.r(19, 10, 2, 1, '#e56a7a'); (f ? [4, 8, 11, 15] : [5, 7, 12, 14]).forEach((x, i) => p.r(x, 12, 2, i % 2 === f ? 3 : 4, i % 2 ? a : b));
    })));
    S.dog = S.dogs[0]; S.wolf0 = S.wolf;
    S.chick = two(16, 16, (p, f) => { p.r(2, 4, 3, 5, '#c8553d'); p.e(7, 9, 5, 4, '#f7e7c1'); p.r(4, 8, 5, 3, '#d9a25c'); p.r(9, 3, 4, 5, '#f7e7c1'); p.r(10, 1, 3, 2, '#d8324a'); p.r(13, 5, 2, 1, '#f2a02e'); p.r(11, 4, 1, 1, INK); p.r(f ? 6 : 5, 13, 1, 2, '#f2a02e'); p.r(f ? 8 : 9, 13, 1, 2, '#f2a02e'); });
    S.crab = two(18, 13, (p, f) => { p.e(9, 7, 5, 3, '#e2603c'); p.r(6, 5, 5, 1, '#ff9468'); p.r(7, 2, 1, 3, '#e2603c'); p.r(10, 2, 1, 3, '#e2603c'); p.r(7, 1, 1, 1, INK); p.r(10, 1, 1, 1, INK); p.r(1, 3 + f, 3, 3, '#e2603c'); p.r(14, 4 - f, 3, 3, '#e2603c'); [3, 5, 12, 14].forEach((x, i) => p.r(x, 9 + ((i + f) % 2), 1, 2, '#b8432a')); });

    /* ---------- 建築 ---------- */
    S.fire = spr(20, 16, (p) => { [[2, 9], [4, 12], [9, 13], [14, 12], [16, 9], [13, 6], [5, 6]].forEach(([x, y], i) => { p.r(x, y, 3, 2, i % 2 ? '#8d8b80' : '#a9a79b'); }); p.l(6, 11, 13, 8, '#7a4d2c', 2); p.l(6, 8, 13, 11, '#93623a', 2); });
    S.flame = [0, 1, 2, 3].map((f) => spr(16, 20, (p) => {
      const s = [0, 1, 0, -1][f], h = [0, 2, 1, 3][f]; p.e(8, 14, 5, 5, '#e8472b'); for (let i = 0; i < 9 + h; i++) { const w = Math.max(1, 4 - Math.floor(i / 2.6)); p.r(8 - w + Math.round(s * i * 0.18), 12 - i, w * 2, 1, '#e8472b'); }
      p.e(8, 15, 4, 4, '#f79a2e'); for (let i = 0; i < 6 + h; i++) { const w = Math.max(1, 3 - Math.floor(i / 2.2)); p.r(8 - w + Math.round(s * i * 0.12), 13 - i, w * 2, 1, '#f79a2e'); } p.e(8, 16, 2, 3, '#ffe27a'); p.r(7, 11 - (f % 2), 2, 4, '#ffe27a');
      if (f % 2) p.r(4 + f, 1, 1, 1, '#f79a2e');
    }, 0));
    const post = (p, x, y, h, a, b, c) => { p.r(x, y, 4, h, a); p.r(x, y, 1, h, b); p.r(x + 3, y, 1, h, c); p.r(x + 1, y - 1, 2, 1, b); };
    S.wall = spr(18, 26, (p) => { for (let i = 0; i < 4; i++) post(p, 1 + i * 4, 4 + (i % 2), 20 - (i % 2), '#93623a', '#c08a57', '#6a4126'); p.r(1, 10, 16, 2, '#d8c08a'); p.r(1, 18, 16, 2, '#d8c08a'); });
    S.gate = spr(18, 26, (p) => { p.r(1, 2, 3, 22, '#6a4126'); p.r(14, 2, 3, 22, '#6a4126'); p.r(1, 2, 16, 3, '#8a5a33'); p.r(1, 2, 16, 1, '#c08a57'); [5, 8, 11].forEach((x) => { p.r(x, 9, 2, 14, '#c08a57'); p.r(x + 1, 9, 1, 14, '#a9743f'); }); p.r(4, 13, 10, 1, '#d8c08a'); p.r(4, 19, 10, 1, '#d8c08a'); });
const brick = (x0, w, h, a, b, hi, sh) => spr(w + 2, h + 2, (p) => { p.r(1, 4, w, h - 3, sh); for (let y = 0, i = 0; y < h - 5; y += 5, i++) for (let x = i % 2 ? -4 : 0; x < w; x += 8) { const l = Math.max(0, x), q = Math.min(w, x + 7) - l; if (q > 0) { p.r(1 + l, 4 + y, q, 4, (i + x) % 3 ? a : b); p.r(1 + l, 4 + y, q, 1, hi); } } });
    S.bwall = brick(0, 16, 24, '#b5613a', '#c67346', '#e39a6c', '#7a3a24');
    S.cwall = (() => { const c = brick(0, 16, 24, '#96958b', '#a9a79b', '#cfcdc0', '#5f5e59'), p = pen(c.getContext('2d')); [3, 8, 13].forEach((x) => { p.r(x, 0, 2, 5, '#e08a3c'); p.r(x, 0, 1, 5, '#ffd08a'); p.r(x - 1, 14, 3, 2, '#e08a3c'); p.r(x, 12, 1, 2, '#ffd08a'); }); return c; })();
    S.hut = spr(48, 44, (p) => {
      p.r(6, 20, 3, 21, '#7a4d2c'); p.r(39, 20, 3, 21, '#7a4d2c'); p.r(6, 20, 1, 21, '#a9743f'); p.r(39, 20, 1, 21, '#a9743f'); p.r(10, 22, 28, 10, '#4a3428');
      for (let i = 0; i < 22; i++) { const w = 7 + i * 0.78; p.r(Math.round(24 - w), 3 + i, Math.round(w * 2), 1, i % 5 === 4 ? '#a8853f' : i % 5 < 2 ? '#dcb95f' : '#c9a24c'); }
      for (let i = 0; i < 12; i++) { p.r(2 + i * 4, 24 + (i % 2) * 2, 3, 3, '#c9a24c'); p.r(4 + i * 4, 12 + (i % 3), 1, 6, '#a8853f'); } p.r(16, 1, 16, 3, '#8a5a33'); p.r(16, 1, 16, 1, '#b98c5e');
    });
    S.rain = [0, 1].map((f) => spr(20, 26, (p) => { p.r(2, 5, 2, 18, '#7a4d2c'); p.r(16, 5, 2, 18, '#7a4d2c'); p.e(10, 6, 9, 3, '#4f9443'); p.e(10, 5, 7, 2, '#74b350'); p.r(9, 8, 2, 4, '#35733d'); p.r(5, 14, 10, 9, '#a9743f'); p.r(5, 14, 2, 9, '#c99554'); p.r(5, 17, 10, 1, '#d8c08a'); p.e(10, 14, 5, 2, f ? '#59b8e0' : '#4a3428'); if (f) p.r(8, 13, 3, 1, '#d5f2ff'); }));
    S.trap = spr(18, 16, (p) => { p.r(2, 11, 14, 3, '#7a4d2c'); [3, 6, 9, 12].forEach((x, i) => { p.r(x, 6 - (i % 2), 3, 6, '#cfcdc0'); p.r(x + 1, 3 - (i % 2), 1, 3, '#fff'); p.r(x + 2, 7, 1, 5, '#96958b'); }); });
    S.basket = [0, 1].map((f) => spr(20, 16, (p) => { p.e(10, 9, 7, 5, '#b98c5e'); for (let i = 0; i < 6; i++) p.r(4 + i * 2, 5, 1, 9, '#8a5a33'); p.r(3, 8, 14, 1, '#d8b082'); p.r(3, 11, 14, 1, '#d8b082'); p.e(10, 5, 5, 2, '#4a3428'); if (f) { p.r(8, 3, 5, 3, '#8fd0e8'); p.r(13, 2, 2, 4, '#5fa9c9'); } }));

    /* ---------- 村落、防禦 ---------- */
    S.tent = spr(46, 40, (p) => { for (let i = 0; i < 30; i++) { const w = 2 + i * 0.68; p.r(Math.round(23 - w), 7 + i, Math.round(w), 1, i % 9 === 8 ? '#a06a3e' : '#c98f5a'); p.r(23, 7 + i, Math.round(w), 1, i % 9 === 8 ? '#8a5a33' : '#b07a48'); } [[12, 28], [16, 20], [30, 24], [33, 32]].forEach(([x, y]) => { p.r(x, y, 4, 3, '#7a4d2c'); p.r(x + 1, y - 1, 2, 5, '#7a4d2c'); }); for (let i = 0; i < 17; i++) p.r(Math.round(23 - i * 0.34), 20 + i, Math.round(1 + i * 0.68), 1, '#3a2620'); p.l(20, 0, 25, 8, '#8a5a33', 2); p.l(26, 0, 21, 8, '#a9743f', 2); p.r(4, 36, 38, 1, '#6a4126'); });
    S.farm = [0, 1, 2, 3, 4].map((f) => spr(18, 18, (p) => { p.r(1, 3, 16, 14, '#7a4a30'); [5, 9, 13].forEach((y) => { p.r(1, y, 16, 2, '#5d3524'); p.r(1, y - 1, 16, 1, '#94603f'); }); if (f) [4, 9, 14].forEach((x, i) => [4, 10].forEach((y, j) => { const h = f; p.r(x - 1, y + 3 - h, 2, h + 1, '#4f9443'); p.r(x - 2, y + 3 - h, 4, 1 + (f > 2 ? 1 : 0), '#74b350'); if (f === 4) { p.r(x - 2, y + 4, 4, 2, '#c2478a'); p.r(x - 2, y + 4, 1, 1, '#f08ac0'); } })); }, '#4a2c1e'));
    S.coop = [0, 1].map((f) => spr(36, 32, (p) => { p.r(4, 12, 14, 12, '#a9743f'); for (let i = 0; i < 9; i++) p.r(11 - i, 4 + i, i * 2 + 1, 1, i % 3 ? '#dcb95f' : '#a8853f'); p.r(8, 16, 6, 8, '#3a2620'); [2, 10, 18, 26, 33].forEach((x) => p.r(x, 20, 2, 10, '#8a5a33')); p.r(1, 22, 34, 2, '#c08a57'); p.r(1, 27, 34, 1, '#a9743f'); p.e(24, 17, 4, 3, '#f7e7c1'); p.r(26, 11, 3, 5, '#f7e7c1'); p.r(27, 9, 2, 2, '#d8324a'); p.r(29, 13, 2, 1, '#f2a02e'); p.r(28, 12, 1, 1, INK); if (f) { p.e(17, 28, 2, 2, '#fff7e0'); p.e(21, 28, 2, 2, '#fff7e0'); } }));
    S.tower = spr(30, 54, (p) => { p.l(6, 18, 3, 51, '#7a4d2c', 3); p.l(21, 18, 24, 51, '#6a4126', 3); p.l(6, 34, 23, 46, '#93623a', 2); p.l(23, 34, 6, 46, '#93623a', 2); p.r(3, 18, 24, 4, '#a9743f'); p.r(3, 18, 24, 1, '#d8b082'); [3, 9, 15, 21, 25].forEach((x) => p.r(x, 11, 2, 7, '#8a5a33')); p.r(3, 12, 24, 1, '#c08a57'); for (let i = 0; i < 8; i++) p.r(15 - i * 1.7 - 1, 2 + i, i * 3.4 + 3, 1, i % 3 === 2 ? '#a8853f' : '#dcb95f'); p.r(5, 9, 2, 4, '#7a4d2c'); p.r(23, 9, 2, 4, '#7a4d2c'); p.l(11, 12, 19, 14, '#fff7e0'); });
    S.well = [0, 1].map((f) => spr(26, 32, (p) => { p.r(3, 5, 2, 18, '#7a4d2c'); p.r(21, 5, 2, 18, '#7a4d2c'); for (let i = 0; i < 6; i++) p.r(13 - i * 2 - 1, 1 + i, i * 4 + 3, 1, i % 3 ? '#dcb95f' : '#a8853f'); p.r(5, 10, 16, 2, '#a9743f'); p.r(12, 12, 2, 7, '#d8b082'); p.e(13, 23, 10, 6, '#77766f'); p.e(13, 21, 10, 4, '#b3b1a4'); p.e(13, 21, 7, 3, f ? '#4fb0e0' : '#2b3a4a'); if (f) p.r(9, 20, 4, 1, '#d5f2ff'); [[4, 25], [10, 27], [17, 26]].forEach(([x, y]) => p.r(x, y, 5, 1, '#5f5e59')); }));
    S.road = [0, 1, 2, 3].map((f) => spr(16, 16, (p) => { [[1, 2, 6, 5], [8, 1, 7, 4], [2, 8, 4, 6], [7, 6, 8, 5], [7, 12, 7, 3]].forEach(([x, y, w, h], i) => { const X = f % 2 ? 16 - x - w : x, Y = f > 1 ? 16 - y - h : y; p.r(X, Y, w, h, i % 2 ? '#a9a79b' : '#b9b7aa'); p.r(X, Y, w, 1, '#d2d0c4'); }); }, '#7d7b70'));
    S.kiln = spr(32, 36, (p) => { p.r(13, 2, 6, 8, '#8f4a2e'); p.r(12, 2, 8, 2, '#c67346'); p.e(16, 21, 13, 13, '#b5613a'); p.e(13, 18, 9, 9, '#cf7d50'); p.r(3, 29, 26, 5, '#8f4a2e'); p.e(16, 27, 5, 6, '#3a1d18'); p.e(16, 29, 3, 3, '#f2762e'); p.e(16, 30, 2, 2, '#ffe27a'); p.e(28, 31, 3, 3, '#d8a06a'); p.r(27, 27, 3, 2, '#8f5a3a'); p.e(4, 32, 2, 2, '#d8a06a'); });
    S.house = spr(50, 48, (p) => { p.r(7, 21, 36, 25, '#c98f5a'); p.r(7, 21, 36, 4, '#a06a3e'); p.r(7, 40, 36, 6, '#a9743f'); [[10, 28], [36, 34], [12, 36], [33, 27]].forEach(([x, y]) => p.r(x, y, 4, 1, '#e0b07c')); p.r(20, 28, 10, 18, '#3a2620'); p.r(18, 26, 14, 2, '#7a4d2c'); p.e(36, 32, 2, 2, '#3a2620'); for (let i = 0; i < 20; i++) { const w = 5 + i * 1.02; p.r(Math.round(25 - w), 3 + i, Math.round(w * 2), 1, i % 5 === 4 ? '#9c7a35' : i % 5 < 2 ? '#e0bd63' : '#cba24c'); } for (let i = 0; i < 12; i++) p.r(2 + i * 4, 22 + (i % 2) * 2, 3, 3, '#cba24c'); p.r(19, 1, 12, 3, '#8a5a33'); });
    S.sling = spr(34, 34, (p) => { p.e(17, 26, 14, 6, '#77766f'); p.e(17, 23, 14, 6, '#a9a79b'); [[6, 24], [13, 27], [22, 26], [26, 22]].forEach(([x, y]) => p.r(x, y, 5, 1, '#77766f')); p.l(10, 24, 16, 10, '#7a4d2c', 2); p.l(24, 24, 17, 10, '#7a4d2c', 2); p.l(6, 18, 27, 4, '#a9743f', 3); p.r(3, 16, 6, 5, '#6a4126'); p.e(27, 4, 3, 3, '#b3b1a4'); p.e(27, 25, 3, 3, '#8d8b80'); p.e(24, 23, 2, 2, '#8d8b80'); });
    S.brazier = spr(24, 26, (p) => { p.r(9, 12, 6, 10, '#7a4d2c'); p.r(5, 21, 14, 3, '#96958b'); p.r(5, 21, 14, 1, '#cfcdc0'); p.e(12, 9, 9, 4, '#b8682c'); p.r(3, 6, 18, 3, '#e08a3c'); p.r(3, 6, 18, 1, '#ffd08a'); p.r(8, 14, 8, 2, '#e08a3c'); });
    /* ---------- 文明地標 ---------- */
    S.totem = spr(26, 62, (p) => { p.r(8, 5, 10, 54, '#93623a'); p.r(8, 5, 2, 54, '#b98048'); p.r(16, 5, 2, 54, '#6a4126'); p.r(2, 9, 22, 4, '#d8552f'); p.r(2, 9, 22, 1, '#ff8a5a'); p.r(1, 12, 4, 3, '#46adb5'); p.r(21, 12, 4, 3, '#46adb5'); const face = (y, c, e) => { p.r(6, y, 14, 14, c); p.r(8, y + 4, 4, 3, '#fff7e0'); p.r(14, y + 4, 4, 3, '#fff7e0'); p.r(10, y + 5, 2, 2, INK); p.r(14, y + 5, 2, 2, INK); p.r(9, y + 10, 8, 2, INK); p.r(10, y + 10, 1, 1, '#fff'); p.r(15, y + 10, 1, 1, '#fff'); p.r(6, y, 14, 2, e); }; face(3, '#ffc94a', '#e8472b'); face(21, '#46adb5', '#fff7e0'); face(39, '#d8552f', '#ffc94a'); p.r(4, 56, 18, 4, '#77766f'); p.r(4, 56, 18, 1, '#b3b1a4'); });
    S.stones = spr(66, 46, (p) => { const st = (x, y, w, h) => { p.r(x, y, w, h, '#8d8b80'); p.r(x, y, 2, h, '#b9b7aa'); p.r(x + w - 2, y, 2, h, '#6b6a62'); p.r(x + 2, y + h - 6, 3, 3, '#7fa05c'); }; st(16, 8, 8, 24); st(42, 8, 8, 24); p.r(13, 3, 40, 6, '#a9a79b'); p.r(13, 3, 40, 1, '#d2d0c4'); st(2, 16, 9, 27); st(17, 17, 9, 27); st(39, 17, 9, 27); st(55, 16, 9, 27); p.r(0 + 1, 11, 27, 6, '#b3b1a4'); p.r(1, 11, 27, 1, '#dedccf'); p.r(37, 11, 28, 6, '#b3b1a4'); p.r(37, 11, 28, 1, '#dedccf'); p.r(28, 38, 9, 4, '#77766f'); p.r(31, 26, 3, 3, '#7ed0cc'); p.r(20, 24, 2, 5, '#7ed0cc'); p.r(43, 24, 2, 5, '#7ed0cc'); });
    S.barn = spr(56, 54, (p) => { [8, 20, 34, 45].forEach((x) => p.r(x, 38, 4, 14, '#6a4126')); p.r(5, 22, 46, 18, '#b98048'); for (let i = 0; i < 6; i++) p.r(5, 22 + i * 3, 46, 1, '#93623a'); p.r(22, 25, 12, 15, '#4a3020'); p.r(24, 27, 8, 13, '#6a4126'); p.l(24, 40, 20, 52, '#d8b082', 2); p.l(31, 40, 27, 52, '#d8b082', 2); [43, 47].forEach((y) => p.r(23, y, 8, 1, '#d8b082')); for (let i = 0; i < 20; i++) { const w = 6 + i * 1.08; p.r(Math.round(28 - w), 3 + i, Math.round(w * 2), 1, i % 5 === 4 ? '#a8853f' : i % 5 < 2 ? '#f0cf74' : '#dcb95f'); } p.r(20, 1, 16, 3, '#d8552f'); [[9, 26], [40, 26]].forEach(([x, y]) => { p.r(x + 2, y, 2, 10, '#b9a03c'); p.r(x, y, 6, 4, '#ffdf7a'); }); });
    S.forge = spr(54, 56, (p) => { p.r(21, 2, 12, 16, '#77766f'); p.r(19, 2, 16, 3, '#a9a79b'); for (let i = 0; i < 34; i++) { const w = 9 + i * 0.5; p.r(Math.round(27 - w), 17 + i, Math.round(w * 2), 1, i % 7 === 6 ? '#5f5e59' : '#8d8b80'); p.r(Math.round(27 - w), 17 + i, 3, 1, '#b3b1a4'); } for (let y = 18; y < 50; y += 7) for (let x = 14 + (y % 2) * 4; x < 42; x += 9) p.r(x, y, 1, 6, '#5f5e59'); p.e(27, 42, 10, 10, '#3a1d18'); p.e(27, 45, 8, 7, '#e8472b'); p.e(27, 46, 6, 5, '#f79a2e'); p.e(27, 48, 3, 3, '#ffe27a'); p.r(36, 48, 14, 4, '#e08a3c'); p.r(36, 48, 14, 1, '#ffd08a'); p.r(3, 46, 9, 7, '#6b6a66'); p.r(5, 47, 2, 2, '#e08a3c'); p.r(8, 49, 2, 2, '#e08a3c'); });
    S.temple = spr(76, 72, (p) => { const st = (x, y, w, h) => { p.r(x, y, w, h, '#9c9a8e'); p.r(x, y, w, 2, '#d2d0c4'); for (let a = x + 5; a < x + w - 3; a += 11) p.r(a, y + 4 + (a % 3), 5, 1, '#7d7b70'); p.r(x + 3, y + h - 3, 4, 2, '#7fa05c'); }; st(2, 58, 72, 12); st(9, 47, 58, 12); st(16, 36, 44, 12); p.r(22, 22, 32, 15, '#93623a'); [22, 30, 43, 51].forEach((x) => { p.r(x, 20, 3, 17, '#6a4126'); p.r(x, 20, 1, 17, '#b98048'); }); p.r(33, 23, 10, 14, '#3a2620'); p.e(38, 31, 3, 5, '#f2762e'); p.e(38, 33, 2, 3, '#ffe27a'); for (let i = 0; i < 17; i++) { const w = 5 + i * 1.12; p.r(Math.round(38 - w), 5 + i, Math.round(w * 2), 1, i % 5 === 4 ? '#a8853f' : i % 5 < 2 ? '#f0cf74' : '#dcb95f'); } p.l(33, 0, 38, 8, '#e08a3c', 2); p.l(43, 0, 38, 8, '#e08a3c', 2); p.e(38, 14, 4, 4, '#e08a3c'); p.e(38, 14, 2, 2, '#46adb5'); p.r(32, 47, 12, 23, '#b9b7aa'); for (let y = 48; y < 70; y += 4) p.r(32, y, 12, 1, '#77766f'); [5, 63].forEach((x) => { p.r(x, 44, 8, 14, '#d8552f'); p.r(x, 44, 8, 2, '#ffc94a'); p.r(x + 1, 48, 2, 2, '#fff7e0'); p.r(x + 5, 48, 2, 2, '#fff7e0'); p.r(x + 1, 53, 6, 2, INK); }); });

    /* ---------- 圖示 ---------- */
    const I = (A.I = {}), ic = (k, fn) => { I[k] = spr(16, 16, fn); };
    ic('wood', (p) => { p.r(2, 8, 11, 4, '#93623a'); p.r(2, 8, 11, 1, '#c08a57'); p.r(5, 4, 9, 4, '#a9743f'); p.r(5, 4, 9, 1, '#d8b082'); p.r(12, 8, 2, 4, '#e6c79a'); p.r(13, 4, 2, 4, '#e6c79a'); });
    ic('seed', (p) => { [[4, 9], [8, 6], [11, 10], [7, 12]].forEach(([x, y], i) => { p.e(x, y, 2, 2, i % 2 ? '#f2c84b' : '#d9a83a'); p.r(x - 1, y - 1, 1, 1, '#fff0b8'); }); p.l(9, 5, 12, 2, '#74b350', 2); });
    ic('clay', (p) => { p.e(8, 10, 6, 4, '#b5613a'); p.e(7, 7, 4, 3, '#d17f50'); p.r(5, 6, 3, 1, '#eda074'); });
    ic('copper', (p) => { p.e(8, 9, 6, 5, '#7a7972'); p.r(4, 7, 4, 3, '#e08a3c'); p.r(9, 9, 4, 3, '#e08a3c'); p.r(7, 5, 3, 2, '#ffd08a'); p.r(5, 11, 2, 1, '#4fae8e'); });
    ic('yam', (p) => { p.l(3, 5, 11, 10, '#a83a6a', 4); p.e(8, 8, 4, 3, '#c2478a'); p.r(5, 6, 4, 1, '#f08ac0'); p.r(2, 4, 2, 2, '#74b350'); });
    ic('egg', (p) => { p.e(8, 9, 4, 5, '#fff7e0'); p.e(7, 7, 2, 2, '#ffffff'); p.r(6, 12, 5, 1, '#e6cba0'); });
    ic('shield', (p) => { p.e(8, 8, 6, 6, '#a9743f'); p.e(8, 8, 4, 4, '#d8b082'); p.r(7, 2, 2, 12, '#6a4126'); p.r(2, 7, 12, 2, '#6a4126'); p.e(8, 8, 2, 2, '#d8552f'); });
    ic('helm', (p) => { p.e(8, 8, 5, 5, '#fff7e0', 1); p.r(3, 8, 11, 4, '#fff7e0'); p.r(5, 8, 2, 2, INK); p.r(10, 8, 2, 2, INK); p.l(2, 6, 1, 2, '#d8b082', 2); p.l(13, 6, 14, 2, '#d8b082', 2); p.r(6, 12, 1, 2, '#fff7e0'); p.r(9, 12, 1, 2, '#fff7e0'); });
    ic('sword', (p) => { p.l(5, 10, 12, 2, '#e08a3c', 3); p.l(5, 10, 12, 2, '#ffd08a'); p.l(3, 8, 7, 13, '#b8682c', 2); p.l(1, 13, 4, 11, '#6a4126', 2); });
    ic('baxe', (p) => { p.l(3, 13, 10, 5, '#6a4126', 2); p.r(8, 2, 5, 6, '#e08a3c'); p.r(12, 1, 2, 8, '#ffd08a'); p.l(5, 3, 8, 3, '#e08a3c', 2); });
    ic('armor', (p) => { p.r(4, 3, 8, 11, '#e08a3c'); p.r(4, 3, 8, 1, '#ffd08a'); p.r(2, 4, 2, 5, '#b8682c'); p.r(12, 4, 2, 5, '#b8682c'); p.r(7, 5, 2, 8, '#b8682c'); p.r(5, 7, 1, 4, '#ffd08a'); p.r(6, 3, 4, 2, '#6a4126'); p.r(4, 12, 8, 2, '#a9743f'); });
    ic('dog', (p) => { p.r(4, 4, 8, 8, '#e6b074'); p.r(2, 3, 3, 6, '#c98a4b'); p.r(11, 3, 3, 6, '#c98a4b'); p.r(5, 6, 2, 2, INK); p.r(9, 6, 2, 2, INK); p.r(6, 9, 4, 3, '#fff0d8'); p.r(7, 9, 2, 1, INK); p.r(7, 12, 2, 2, '#e56a7a'); });
    ic('age', (p) => { p.r(6, 2, 5, 12, '#93623a'); p.r(3, 4, 11, 2, '#d8552f'); p.r(6, 6, 5, 4, '#ffc94a'); p.r(7, 7, 1, 1, INK); p.r(9, 7, 1, 1, INK); p.r(5, 13, 7, 1, '#77766f'); });
    ic('stone', (p) => { p.e(8, 9, 6, 5, '#8d8b80'); p.e(7, 7, 4, 3, '#b3b1a4'); p.r(5, 5, 3, 1, '#d9d7cb'); });
ic('sk0', (p) => { p.e(5, 8, 3, 5, '#fff7e0'); p.r(2, 6, 3, 5, '#e8472b'); [[9, 3, 9, 12], [12, 1, 12, 14]].forEach(([x, a, , b], i) => { p.r(x, a + 1, 2, b - a - 2, i ? '#ffb03c' : '#ffe27a'); p.r(x - 1, a, 2, 2, i ? '#ffb03c' : '#ffe27a'); p.r(x - 1, b - 2, 2, 2, i ? '#ffb03c' : '#ffe27a'); }); });
    ic('sk1', (p) => { p.r(6, 2, 4, 12, '#fff7e0'); p.r(2, 6, 12, 4, '#fff7e0'); p.r(7, 3, 2, 10, '#5fbf5a'); p.r(3, 7, 10, 2, '#5fbf5a'); });
    ic('sk2', (p) => { p.l(3, 13, 9, 7, '#a9743f', 3); p.r(6, 2, 8, 5, '#b9b8ac'); p.r(6, 2, 8, 1, '#fff'); p.r(12, 7, 2, 2, '#8d8b80'); p.r(2, 3, 1, 3, '#ffe27a'); p.r(1, 4, 3, 1, '#ffe27a'); });
    ic('sk3', (p) => { p.e(8, 10, 6, 4, '#5a5a66'); p.r(2, 7, 12, 2, '#8d8b9a'); p.e(8, 7, 5, 2, '#f79a2e'); p.r(6, 6, 2, 1, '#ffe27a'); p.r(5, 2, 1, 3, '#fff7e0'); p.r(8, 1, 1, 4, '#fff7e0'); p.r(11, 2, 1, 3, '#fff7e0'); p.r(1, 9, 1, 2, '#8d8b9a'); p.r(14, 9, 1, 2, '#8d8b9a'); });
    ic('hand', (p) => { p.r(6, 1, 3, 9, '#fff7e0'); p.r(9, 6, 5, 6, '#fff7e0'); p.r(3, 8, 11, 5, '#fff7e0'); p.r(5, 13, 7, 2, '#fff7e0'); p.r(9, 6, 1, 3, '#d8b67c'); p.r(11, 7, 1, 2, '#d8b67c'); });
    S.star = spr(7, 7, (p) => { p.r(3, 1, 1, 5, '#ffe27a'); p.r(1, 3, 5, 1, '#ffe27a'); p.r(2, 2, 3, 3, '#fff7e0'); });
    S.point = spr(16, 14, (p) => { p.r(5, 1, 6, 5, '#ffd75e'); for (let i = 0; i < 6; i++) p.r(2 + i, 6 + i, 12 - i * 2, 1, i < 2 ? '#ffd75e' : '#f2a02e'); });
    S.slash = [0, 1, 2].map((f) => spr(26, 26, (p) => { for (let a = -1.1 + f * 0.5; a < 0.3 + f * 0.6; a += 0.05) for (let q = 0; q < 3 - Math.abs(f - 1); q++) p.r(Math.round(13 + Math.cos(a) * (10 - q)), Math.round(13 + Math.sin(a) * (10 - q)), 1, 1, q ? '#fff7e0' : '#ffffff'); }, 0));
    ic('hide', (p) => { p.e(8, 8, 5, 5, '#a9743f'); p.r(2, 3, 3, 3, '#a9743f'); p.r(11, 3, 3, 3, '#a9743f'); p.r(2, 11, 3, 3, '#a9743f'); p.r(11, 11, 3, 3, '#a9743f'); p.e(8, 8, 3, 3, '#d8b082'); });
    ic('berry', (p) => { p.e(6, 10, 3, 3, '#d8324a'); p.e(11, 9, 3, 3, '#c02540'); p.r(5, 8, 1, 1, '#ffb3b3'); p.r(10, 7, 1, 1, '#ffb3b3'); p.l(7, 7, 9, 2, '#4f9443'); p.r(9, 2, 4, 2, '#74b350'); });
    ic('coco', (p) => { p.e(8, 8, 6, 6, '#7a4a2a'); p.e(8, 7, 4, 3, '#fff7e0'); p.e(8, 7, 2, 2, '#cfeaf2'); p.r(4, 11, 2, 1, '#a9743f'); });
    ic('water', (p) => { p.r(4, 5, 8, 9, '#59b8e0'); p.r(4, 5, 8, 2, '#d5f2ff'); p.r(5, 2, 6, 3, '#a9743f'); p.r(3, 7, 1, 5, '#59b8e0'); p.r(12, 7, 1, 5, '#3989ba'); p.r(5, 8, 1, 4, '#d5f2ff'); });
    ic('meat', (p) => { p.e(7, 7, 5, 5, '#e0566a'); p.e(6, 6, 3, 2, '#f79aa5'); p.l(10, 10, 13, 13, '#fff7e0', 2); });
    ic('steak', (p) => { p.e(7, 7, 5, 5, '#9a4f2a'); p.e(6, 6, 3, 2, '#c97a3f'); p.l(5, 9, 9, 5, '#6a3320'); p.l(10, 10, 13, 13, '#fff7e0', 2); });
    ic('fish', (p) => { p.e(7, 8, 5, 3, '#7fc4de'); p.r(11, 5, 3, 6, '#5fa9c9'); p.r(4, 7, 1, 1, INK); p.r(5, 9, 5, 1, '#d5f2ff'); });
    ic('grill', (p) => { p.e(7, 8, 5, 3, '#c97a3f'); p.r(11, 5, 3, 6, '#9a4f2a'); p.r(4, 7, 1, 1, INK); p.l(6, 6, 8, 10, '#6a3320'); p.r(1, 8, 14, 1, '#d8b082'); });
    const stick = (p) => p.l(3, 13, 10, 5, '#a9743f', 2);
    ic('axe', (p) => { stick(p); p.r(8, 2, 5, 6, '#a9a79b'); p.r(12, 1, 2, 8, '#d9d7cb'); p.r(8, 5, 2, 2, '#d8c08a'); });
    ic('pick', (p) => { stick(p); p.l(5, 3, 11, 2, '#a9a79b', 2); p.l(11, 3, 14, 9, '#a9a79b', 2); p.r(4, 3, 1, 2, '#d9d7cb'); });
    ic('spear', (p) => { p.l(2, 14, 11, 5, '#a9743f', 2); p.l(11, 5, 13, 2, '#d9d7cb', 2); p.r(10, 5, 3, 2, '#d8c08a'); });
    ic('fang', (p) => { p.l(2, 14, 10, 6, '#6a4126', 2); p.l(10, 6, 14, 1, '#fffbe8', 3); p.r(8, 6, 3, 3, '#d8324a'); });
    ic('torch', (p) => { p.l(5, 14, 8, 8, '#93623a', 2); p.e(9, 5, 3, 4, '#e8472b'); p.e(9, 6, 2, 2, '#ffe27a'); });
    ic('bow', (p) => { p.l(4, 2, 11, 5, '#a9743f', 2); p.l(11, 5, 12, 12, '#a9743f', 2); p.l(4, 3, 12, 13, '#fff7e0'); p.l(3, 12, 12, 4, '#d9d7cb'); });
    ic('coat', (p) => { p.r(4, 3, 8, 11, '#a9743f'); p.r(2, 4, 3, 6, '#93623a'); p.r(11, 4, 3, 6, '#93623a'); p.r(6, 3, 4, 3, '#f7e7c1'); p.r(7, 6, 2, 8, '#6a4126'); p.r(4, 12, 8, 2, '#f7e7c1'); });
    ic('hp', (p) => { p.map(2, 3, ['.rr...rr.', 'rwrr.rrrr', 'rwrrrrrrr', 'rrrrrrrrr', '.rrrrrrr.', '..rrrrr..', '...rrr...', '....r....'].map((r) => r + ''), { r: '#e23b4a', w: '#ffc2c2' }); });
    ic('fo', (p) => { p.e(9, 6, 4, 4, '#c97a3f'); p.e(8, 5, 2, 2, '#e8a866'); p.l(6, 9, 3, 12, '#fff7e0', 2); });
    ic('wa', (p) => { p.map(4, 2, ['...b...', '...b...', '..bbb..', '..bwb..', '.bwbbb.', '.bwbbb.', 'bbbbbbb', 'bbbbbbb', 'bbbbbbb', '.bbbbb.'], { b: '#4fb0e0', w: '#d5f2ff' }); });
    ic('te', (p) => { p.e(8, 10, 4, 4, '#f2762e'); p.l(8, 2, 8, 8, '#f2762e', 3); p.r(5, 6, 2, 4, '#f2762e'); p.e(8, 12, 2, 2, '#ffe27a'); });
    ic('make', (p) => { p.l(3, 13, 10, 6, '#a9743f', 3); p.r(7, 2, 7, 5, '#a9a79b'); p.r(7, 2, 7, 1, '#d9d7cb'); });
    ic('eat', (p) => { p.e(7, 7, 5, 5, '#c97a3f'); p.e(6, 5, 3, 2, '#e8a866'); p.l(10, 10, 13, 13, '#fff7e0', 2); });
    ic('chat', (p) => { p.r(2, 3, 12, 8, '#f7e7c1'); p.r(4, 11, 3, 2, '#f7e7c1'); [4, 7, 10].forEach((x) => p.r(x, 6, 2, 2, '#8a5a33')); });
    A.icon = (k) => (k === 'farm' ? S.farm[4] : k === 'road' ? S.road[0] : null) || I[k] || (S[k] && (Array.isArray(S[k]) ? S[k][S[k].length - 1] : S[k]));
  };

  /* ---------- 首頁插畫：夕陽下的營地 ---------- */
  A.poster = function (g, W, H, t) {
    const p = pen(g), hz = Math.round(H * 0.5), cx = Math.round(W * 0.5);
    ['#176a78', '#2c8480', '#66a288', '#b9b98a', '#f0bd7c', '#f8a067', '#f28456'].forEach((c, i, L) => p.r(0, Math.round((hz * i) / L.length), W, Math.ceil(hz / L.length) + 1, c));
    p.e(cx, hz, 27, 27, '#ffe9a8', 1); p.e(cx, hz, 23, 23, '#fff6d6', 1);
    [[0.1, 0.4, 24], [0.72, 0.3, 30], [0.42, 0.18, 18], [0.93, 0.55, 20]].forEach(([x, y, w], i) => { const X = ((x * W + t * (1.2 + i * 0.4)) % (W + 60)) - 30, Y = Math.round(y * hz); p.r(Math.round(X), Y, w, 2, '#ffd9ae'); p.r(Math.round(X) + 5, Y - 2, w - 12, 2, '#ffe9c8'); });
    p.r(0, hz, W, H - hz, '#1f7f92'); p.r(0, hz, W, 1, '#ffd9ae'); p.r(0, hz + Math.round((H - hz) * 0.2), W, H, '#2b95a0');
    for (let i = 0; i < 15; i++) { const y = hz + 2 + i * 3, w = Math.max(3, 26 - i + Math.round(Math.sin(t * 1.7 + i * 1.9) * 6)); p.r(cx - w, y, w * 2, 1, i < 6 ? '#ffe9a8' : '#ffc987'); }
    for (let i = 0; i < 18; i++) { const h = SIM.hash(i, 2, 3), x = Math.round(h * W + Math.sin(t * 0.7 + i) * 4), y = hz + 5 + Math.round(SIM.hash(i, 5, 3) * (H - hz) * 0.34); p.r(x, y, 7, 1, '#7ed0cc'); }
    const sand = Math.round(H * 0.7);
    for (let x = 0; x < W; x++) { const y = sand + Math.round(Math.sin(x / 19) * 3 + Math.sin(x / 7 + t * 0.9) * 1); p.r(x, y - 2, 1, 2, '#d8f3ee'); p.r(x, y, 1, H - y, '#e6bf82'); p.r(x, y + 4, 1, H, '#efcf94'); }
    for (let i = 0; i < 40; i++) p.r(Math.round(SIM.hash(i, 9, 1) * W), sand + 8 + Math.round(SIM.hash(i, 9, 2) * (H - sand)), 2, 1, '#d6ab6c');
  };
  root.ART = A;
})(window);
