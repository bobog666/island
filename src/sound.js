/* 8 位元聲音：兩個方波、一個三角波、一個雜訊，跟紅白機一樣的四種音源，全部即時合成 */
(function (root) {
  let ac = null, bus = {}, wave = {}, buf = {}, opt = { m: 1, s: 1 };
  try { opt = Object.assign(opt, JSON.parse(localStorage.getItem('isle.vol') || '{}')); } catch (e) { /* 沒有儲存空間 */ }
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const hz = (n) => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return m ? 440 * 2 ** ((NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] - 4) * 12 - 9) / 12) : +n; };

  function setup(ctx) { // 測試時也會用離線的音訊環境呼叫
    ac = ctx; const g = (v, to) => { const q = ac.createGain(); q.gain.value = v; q.connect(to); return q; };
    const out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(ac.destination);
    bus = { out, s: g(opt.s ? 0.8 : 0, out), m: g(opt.m ? 0.4 : 0, out), a: null }; bus.a = g(0.6, bus.s); bus.song = g(1, bus.m);
    [12, 25, 50].forEach((d) => { const n = 24, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) im[i] = (2 / (i * Math.PI)) * Math.sin((i * Math.PI * d) / 100); wave[d] = ac.createPeriodicWave(re, im); });
    const tri = new Float32Array(24); for (let i = 1; i < 24; i += 2) tri[i] = ((i % 4 === 1 ? 1 : -1) * 8) / (Math.PI * Math.PI * i * i); wave.t = ac.createPeriodicWave(new Float32Array(24), tri);
    [['n', 1, 32767], ['z', 6, 93]].forEach(([k, tap, len]) => { let r = 1; const N = k === 'n' ? 32767 : 93 * 64, b = ac.createBuffer(1, N, 44100), d = b.getChannelData(0); for (let i = 0; i < N; i++) { const f = (r & 1) ^ ((r >> tap) & 1); r = (r >> 1) | (f << 14); d[i] = r & 1 ? 0.9 : -0.9; } buf[k] = b; });
  }
  /* 一個聲部：w 音源（12/25/50 方波、t 三角波、n 雜訊、z 金屬雜訊）、t 起點、f 頻率或音名、to 滑到、d 長度、v 音量、a 琶音（半音）、h 維持不衰減 */
  function voice(o, at, dest) {
    const t = at + (o.t || 0), d = o.d, g = ac.createGain(), v = (o.v || 0.2) * (o.w === 't' ? 1.05 : o.w === 'n' || o.w === 'z' ? 1.05 : 1.75), n = Math.max(3, Math.min(16, Math.round(d * 60)));
    g.gain.setValueAtTime(0.0001, t); for (let i = 0; i < n; i++) { const q = i / n, e = o.h ? (q < 0.8 ? 1 : (1 - q) / 0.2) : o.up ? Math.sin(Math.PI * Math.min(1, q + 0.06)) : (1 - q) ** 1.4; g.gain.setValueAtTime(v * Math.max(0.02, Math.round(e * 15) / 15), t + q * d); } g.gain.setValueAtTime(0, t + d); g.connect(dest);
    if (o.w === 'n' || o.w === 'z') { const s = ac.createBufferSource(); s.buffer = buf[o.w]; s.loop = true; const r = (f) => Math.max(0.02, Math.min(4, f / 11025)); s.playbackRate.setValueAtTime(r(o.f), t); if (o.to) for (let i = 1; i <= n; i++) s.playbackRate.setValueAtTime(r(o.f * (o.to / o.f) ** (i / n)), t + (i / n) * d); s.connect(g); s.start(t, Math.random() * 0.4); s.stop(t + d + 0.02); return; }
    const s = ac.createOscillator(), f = hz(o.f), to = o.to ? hz(o.to) : 0; s.setPeriodicWave(wave[o.w] || wave[50]); s.frequency.setValueAtTime(f, t);
    const steps = Math.max(2, Math.round(d * 60)); if (to || o.a || o.b) for (let i = 1; i < steps && i < 90; i++) { let q = to ? f * (to / f) ** (i / steps) : f; if (o.a) q *= 2 ** (o.a[Math.floor(i / (o.as || 3)) % o.a.length] / 12); if (o.b) q *= 1 + Math.sin(i * 0.7) * o.b; s.frequency.setValueAtTime(q, t + i / 60); }
    s.connect(g); s.start(t); s.stop(t + d + 0.02);
  }
  const run = (w, notes, d, v, x) => notes.split(' ').map((f, i) => Object.assign({ w, f, t: i * d, d: d * 1.25, v }, x || {})).filter((o) => o.f !== '.');
  const N = (f, d, v, x) => Object.assign({ w: 'n', f, d, v }, x || {}), Z = (f, d, v, x) => Object.assign({ w: 'z', f, d, v }, x || {}), P = (w, f, to, d, v, x) => Object.assign({ w, f, to, d, v }, x || {});

  const FX = {
    /* 介面 */
    tap: [P(50, 660, 0, 0.05, 0.12)], open: [P(25, 330, 660, 0.09, 0.13)], close: [P(25, 560, 280, 0.09, 0.12)], tab: [P(50, 520, 0, 0.03, 0.1), P(50, 700, 0, 0.04, 0.1, { t: 0.04 })],
    ok: run(50, 'C5 G5', 0.07, 0.13), bad: [P(50, 140, 110, 0.14, 0.16), P(50, 148, 116, 0.14, 0.12)], full: [P(25, 300, 0, 0.06, 0.13), P(25, 300, 0, 0.08, 0.13, { t: 0.1 })],
    join: run(25, 'G4 C5 E5 G5', 0.07, 0.13), left: run(25, 'G5 E5 C5 G4', 0.08, 0.11), start: run(50, 'C5 E5 G5 C6 . G5 C6', 0.09, 0.15), pause: run(50, 'E5 C5 E5 C5', 0.07, 0.12), role: run(12, 'C5 D5 G5', 0.05, 0.13),
    step: [P(25, 'E5', 0, 0.08, 0.14), P(25, 'A5', 0, 0.16, 0.14, { t: 0.08 })], learn: run(50, 'G4 C5 E5 G5 E5 G5 C6', 0.08, 0.15).concat(run('t', 'C4 . . G4 . . C5', 0.08, 0.2)), tip: run(12, 'A5 D6', 0.07, 0.12), aim: [P(12, 880, 0, 0.04, 0.07)],
    say0: run(25, 'C5 E5 C5', 0.07, 0.15), say1: run(25, 'E5 G5', 0.09, 0.15), say2: run(25, 'D5 F5', 0.09, 0.15), say3: run(12, 'A5 A5 A5', 0.08, 0.18), say4: run(12, 'E5 C5 E5 C5 E5', 0.08, 0.2), say5: run(50, 'C5 E5 G5 C6', 0.06, 0.15),
    /* 腳步 */
    f_grass: [N(3200, 0.04, 0.09)], f_sand: [N(6000, 0.05, 0.08)], f_water: [N(1500, 0.09, 0.09, { to: 4200 })], f_rock: [Z(5200, 0.025, 0.07)], hop: [P(25, 220, 440, 0.1, 0.1)],
    /* 採集 */
    chop1: [N(1700, 0.09, 0.4), P('t', 190, 80, 0.09, 0.4)], chop4: [Z(9000, 0.07, 0.3), N(5200, 0.05, 0.25), P(12, 1500, 900, 0.05, 0.08)], chop2: [N(3800, 0.14, 0.25), P('t', 260, 170, 0.08, 0.25)], chop3: [N(5200, 0.06, 0.2), N(6800, 0.06, 0.16, { t: 0.06 })], chop5: [N(2600, 0.05, 0.3)], chop6: [N(1500, 0.07, 0.3), P('t', 170, 120, 0.06, 0.3)], chop7: [Z(7000, 0.05, 0.22), Z(8200, 0.04, 0.16, { t: 0.05 })],
    chop8: [N(5600, 0.07, 0.25), N(7400, 0.06, 0.2, { t: 0.05 })], chop9: [N(800, 0.1, 0.4), P('t', 130, 90, 0.08, 0.35)], chop10: [Z(11000, 0.08, 0.3), P(12, 2100, 1700, 0.09, 0.12), N(5200, 0.04, 0.2)], fell10: [Z(9000, 0.2, 0.3), N(1400, 0.35, 0.35, { to: 300 }), P(12, 1800, 900, 0.3, 0.12)],
    reap: [N(4200, 0.1, 0.25), P(25, 'G5', 0, 0.06, 0.12, { t: 0.06 }), P(25, 'D6', 0, 0.12, 0.12, { t: 0.12 })], ripe: run(12, 'D5 G5 B5', 0.07, 0.1),
    hammer: [N(1100, 0.07, 0.4), P('t', 210, 120, 0.08, 0.4), P(50, 880, 0, 0.03, 0.08)], lob: [N(1800, 0.25, 0.25, { to: 5200, up: 1 }), P('t', 120, 260, 0.2, 0.3)], boom: [P('t', 110, 36, 0.3, 0.6), N(900, 0.35, 0.4, { to: 160 })],
    age: run(50, 'C5 . C5 C5 G5 . E5 G5 C6 . . G5 C6 E6', 0.11, 0.17).concat(run(25, 'E4 . E4 E4 C5 . G4 C5 E5 . . E5 G5 C6', 0.11, 0.12), run('t', 'C3 . . C3 G3 . . G3 C4 . . G3 C4 C4', 0.11, 0.4), [0, 0.33, 0.44, 0.88, 1.21].map((t) => N(500, 0.14, 0.3, { t }))),
    tame: run(25, 'G5 . B5 D6', 0.07, 0.15).concat([P(50, 520, 760, 0.07, 0.2, { t: 0.34 }), P(50, 560, 820, 0.08, 0.2, { t: 0.46 })]), dog_cry: [P(50, 430, 640, 0.06, 0.2, { b: 0.04 }), N(2200, 0.04, 0.15), P(50, 450, 660, 0.07, 0.2, { t: 0.14, b: 0.04 })], bite: [P(50, 300, 180, 0.08, 0.2, { b: 0.1 }), N(3400, 0.06, 0.3)], whine: [P(25, 900, 620, 0.2, 0.14), P(25, 860, 520, 0.28, 0.14, { t: 0.24 })],
    fell1: [N(2600, 0.5, 0.2, { to: 700, up: 1 }), P('t', 140, 48, 0.35, 0.45, { t: 0.3 }), N(700, 0.3, 0.32, { t: 0.42 })], fell4: [N(1400, 0.4, 0.5, { to: 300 }), Z(3000, 0.2, 0.25, { t: 0.05 }), P('t', 100, 40, 0.3, 0.5)],
    get: [P(50, 'B5', 0, 0.05, 0.11), P(50, 'E6', 0, 0.16, 0.11, { t: 0.05 })], get_food: [P(25, 'G5', 0, 0.05, 0.12), P(25, 'C6', 0, 0.05, 0.12, { t: 0.05 }), P(25, 'E6', 0, 0.12, 0.12, { t: 0.1 })], get_hide: [P(50, 'D5', 0, 0.06, 0.12), P(50, 'A5', 0, 0.14, 0.12, { t: 0.06 })],
    /* 製作、建造、營火 */
    made: run(50, 'C5 E5 G5 C6', 0.08, 0.16).concat(run(25, 'E4 G4 C5 E5', 0.08, 0.1), [Z(8000, 0.06, 0.2), Z(8000, 0.06, 0.2, { t: 0.16 })]), built: [N(1200, 0.08, 0.4), P('t', 150, 90, 0.07, 0.4), N(1200, 0.08, 0.4, { t: 0.12 }), P('t', 150, 90, 0.07, 0.4, { t: 0.12 }), N(1600, 0.1, 0.45, { t: 0.24 }), P(50, 'G5', 0, 0.14, 0.1, { t: 0.26 })],
    fix: [Z(6000, 0.05, 0.25), P(50, 520, 0, 0.05, 0.1), Z(6000, 0.05, 0.25, { t: 0.1 }), P(50, 660, 0, 0.07, 0.1, { t: 0.1 })], raze: [N(1300, 0.22, 0.4, { to: 500 }), P(25, 330, 160, 0.18, 0.1)],
    fuel: [N(900, 0.35, 0.35, { to: 3600, up: 1 }), P('t', 90, 180, 0.2, 0.3)], out: [N(7000, 0.6, 0.25, { to: 1800 })], cook: [N(8000, 0.4, 0.16, { h: 1 }), P(25, 392, 523, 0.08, 0.1)], done: run(50, 'E5 G5 B5 E6', 0.06, 0.14), crackle: [N(4200, 0.03, 0.12)],
    /* 吃喝 */
    eat: [N(2400, 0.05, 0.3), N(1900, 0.05, 0.3, { t: 0.1 }), N(2400, 0.05, 0.25, { t: 0.2 }), P(50, 'C5', 'E5', 0.1, 0.1, { t: 0.3 })], drink: [P('t', 300, 520, 0.07, 0.45), P('t', 360, 620, 0.07, 0.45, { t: 0.11 }), P('t', 420, 720, 0.08, 0.45, { t: 0.22 })], splash: [N(3000, 0.3, 0.3, { to: 900 }), P('t', 500, 200, 0.1, 0.25)],
    /* 戰鬥 */
    swing: [N(5200, 0.09, 0.14, { to: 1800, up: 1 })], hit: [N(2600, 0.08, 0.45), P(50, 320, 110, 0.09, 0.2)], arrow: [N(8000, 0.1, 0.18, { to: 3000 }), P(12, 900, 300, 0.09, 0.1)], trap: [Z(9000, 0.08, 0.35), P(50, 700, 200, 0.1, 0.18)],
    ouch: [P(50, 420, 130, 0.17, 0.22), N(1400, 0.12, 0.35)], heart: [P('t', 70, 50, 0.09, 0.7), P('t', 64, 46, 0.1, 0.6, { t: 0.17 })], down: run(50, 'E5 C5 A4 F4 D4', 0.11, 0.18).concat(run('t', 'A3 . F3 . D3', 0.11, 0.35)), revive: [P(25, 520, 0, 0.04, 0.09)], up: run(50, 'C5 E5 G5 C6 E6', 0.07, 0.16), gone: [P('t', 330, 60, 0.9, 0.45), P(12, 660, 110, 0.8, 0.1)], wind: run(12, 'D4 A4 D5', 0.1, 0.2),
    bash: [P('t', 95, 50, 0.13, 0.7), N(900, 0.12, 0.45)], broke: [N(1500, 0.4, 0.55, { to: 300 }), P(50, 200, 50, 0.3, 0.2), Z(2600, 0.12, 0.25, { t: 0.08 })],
    /* 野獸：出聲、撲擊、倒下 */
    wolf_cry: [P(25, 300, 640, 0.35, 0.15, { up: 1 }), P(25, 640, 420, 0.6, 0.15, { t: 0.33, b: 0.012 })], wolf_go: [P(12, 130, 210, 0.16, 0.24, { b: 0.08 }), N(1200, 0.12, 0.2)], wolf_die: [P(25, 820, 300, 0.22, 0.17), P(25, 600, 200, 0.18, 0.1, { t: 0.14 })],
    boar_cry: [P(50, 110, 80, 0.12, 0.22, { b: 0.1 }), P(50, 120, 84, 0.14, 0.22, { t: 0.17, b: 0.1 })], boar_go: [P(50, 90, 170, 0.22, 0.26, { b: 0.12 }), N(600, 0.2, 0.3)], boar_die: [P(25, 720, 260, 0.4, 0.17, { b: 0.05 }), N(700, 0.2, 0.3, { t: 0.2 })],
    saber_cry: [P(12, 95, 150, 0.35, 0.3, { b: 0.07, up: 1 }), P(12, 150, 60, 0.8, 0.32, { t: 0.32, b: 0.09 }), N(700, 0.9, 0.35, { t: 0.2, to: 260 })], saber_go: [P(12, 170, 90, 0.24, 0.3, { b: 0.08 }), N(5000, 0.14, 0.25, { t: 0.1, to: 1500 })], saber_die: [P(12, 260, 50, 0.9, 0.3, { b: 0.06 }), N(900, 0.8, 0.4, { to: 160 })],
    mammoth_cry: [P(25, 260, 560, 0.3, 0.2), P(25, 560, 500, 0.55, 0.22, { t: 0.28, b: 0.03, h: 1 }), P(50, 280, 250, 0.6, 0.14, { t: 0.28, b: 0.03 }), P('t', 60, 40, 0.8, 0.6)], mammoth_go: [P('t', 70, 32, 0.4, 0.6), N(400, 0.4, 0.35, { to: 120 }), P(25, 330, 420, 0.2, 0.12)], mammoth_die: [P(25, 480, 90, 1.1, 0.22, { b: 0.04 }), P('t', 60, 28, 0.6, 0.6, { t: 0.8 }), N(300, 0.7, 0.4, { t: 0.8, to: 90 })], stomp: [P('t', 56, 34, 0.14, 0.7), N(260, 0.12, 0.3)],
    chick_cry: [P(25, 700, 900, 0.05, 0.1), P(25, 740, 620, 0.07, 0.1, { t: 0.09 })], chick_die: [P(25, 1000, 500, 0.22, 0.15, { b: 0.08 })], crab_cry: [Z(12000, 0.02, 0.12), Z(12000, 0.02, 0.12, { t: 0.06 }), Z(12000, 0.02, 0.12, { t: 0.12 })], crab_die: [Z(6000, 0.1, 0.25), P(12, 500, 180, 0.12, 0.1)], stun: [P(12, 1200, 0, 0.3, 0.08, { a: [0, 4, 7], as: 4 })],
    /* 大招 */
    skill0: [P(12, 140, 330, 0.25, 0.24, { b: 0.05, up: 1 }), P(12, 330, 200, 0.7, 0.24, { t: 0.22, b: 0.06 }), N(1600, 0.8, 0.22, { t: 0.15, to: 400 }), P('t', 80, 40, 0.5, 0.45, { t: 0.2 })], skill1: run(12, 'C5 E5 G5 B5 D6 G6', 0.07, 0.16).concat([P(25, 'C6', 0, 0.6, 0.09, { t: 0.42, a: [0, 4, 7, 11], as: 3 })]),
    skill2: [0, 1, 2, 3, 4].flatMap((i) => [Z(7000 + i * 700, 0.05, 0.3, { t: i * 0.09 }), P(50, 392 * 1.19 ** i, 0, 0.07, 0.11, { t: i * 0.09 })]).concat(run(50, 'C6 G6', 0.1, 0.13).map((o) => Object.assign(o, { t: o.t + 0.48 }))), skill3: run(50, 'G4 C5 E5 C5 E5 G5 C6', 0.08, 0.16).concat(run('t', 'C4 . G4 . C4 . C5', 0.08, 0.3), [N(7000, 0.5, 0.12, { h: 1 })]),
    ready: run(12, 'G5 C6 G6', 0.05, 0.11), heal: run(12, 'E6 G6', 0.06, 0.1), mend: [P(50, 880, 0, 0.05, 0.07)], feast: run(25, 'C6 E6', 0.06, 0.09),
    /* 時間、天氣、結局 */
    dusk: run('t', 'A3 . E3 . A3 . E3', 0.14, 0.45).concat(run(12, 'E5 . . . C5', 0.14, 0.12)), night: run(25, 'A4 G4 E4 C4', 0.18, 0.16).concat(run('t', 'A2 . . A2', 0.18, 0.5)), dawn: run(50, 'C5 E5 G5 C6 . B5 G5 C6', 0.1, 0.15).concat(run(25, 'E4 G4 C5 E5 . D5 B4 E5', 0.1, 0.1), run('t', 'C4 . . G4 . G3 . C4', 0.1, 0.3)),
    rain: [N(2000, 0.9, 0.25, { to: 7000, up: 1 })], thunder: [N(1200, 0.12, 0.4), N(500, 1.6, 0.4, { t: 0.08, to: 90 }), P('t', 60, 28, 1, 0.7, { t: 0.05 })], hungry: run(25, 'D5 A4', 0.12, 0.14), thirsty: run(25, 'F5 C5', 0.12, 0.14), cold: run(12, 'B5 A#5 B5 A#5', 0.06, 0.12),
    over: run(50, 'A4 . G4 . F4 . E4 . . D4 . . A3', 0.13, 0.18, { d: 0.24 }).concat(run('t', 'D3 . . . A2 . . . . D3 . . D2', 0.13, 0.4, { d: 0.3 })), best: run(50, 'G4 G4 G4 C5 . G4 C5 E5 G5', 0.1, 0.17).concat(run(25, 'E4 E4 E4 G4 . E4 G4 C5 E5', 0.1, 0.11), run('t', 'C3 . . C3 . . G3 . C4', 0.1, 0.35)),
    bird: [P(12, 2100, 2700, 0.05, 0.05), P(12, 2600, 2000, 0.06, 0.05, { t: 0.08 }), P(12, 2300, 2900, 0.05, 0.05, { t: 0.17 })], cricket: [0, 0.05, 0.1].map((t) => P(12, 3400, 0, 0.025, 0.035, { t })), wave: [N(900, 1.7, 0.1, { to: 2600, up: 1 })], rainloop: [N(6500, 0.52, 0.09, { h: 1 })], wolfhowl: [P(25, 330, 520, 0.4, 0.05, { up: 1 }), P(25, 520, 390, 0.9, 0.05, { t: 0.38, b: 0.01 })],
  };

  /* ---------- 配樂：每小節八格，- 延長、. 休止；和弦自動編出伴奏 ---------- */
  const SONG = {
    title: { bpm: 100, w: 25, v: 0.15, drum: 'k..h..h.', bass: '1..5..1.', arp: 1, ch: 'F G Em Am F G C C F G Em Am Dm G C C', m: 'A5 - G5 F5 - E5 F5 -|G5 - D5 - - - . .|G5 - F5 E5 - D5 E5 -|C5 - - - . . E5 G5|A5 - G5 F5 - A5 C6 -|B5 - G5 - D5 - G5 -|E5 - - - C5 - G4 -|C5 - - - . . . .|C6 - A5 - F5 - A5 -|B5 - G5 - D5 - . .|G5 - E5 - B4 - E5 G5|A5 - - - - - . .|F5 - A5 - D5 - F5 -|G5 - F5 - D5 - B4 -|C5 - E5 - G5 - C6 -|C6 - - - . . . .' },
    day1: { bpm: 118, w: 50, v: 0.12, gap: 9, drum: 'k.hks.h.', bass: '1.51.15.', arp: 2, ch: 'C C F G C Am F C Am Em F G Am C F C', m: 'E5 - G5 - A5 G5 E5 -|C5 - D5 E5 - D5 C5 -|A4 - C5 - F5 - E5 D5|D5 - - - . G4 A4 B4|E5 - G5 - A5 G5 E5 -|C6 - B5 A5 - G5 E5 -|F5 E5 D5 C5 B4 C5 D5 B4|C5 - - - . . . .|A5 - A5 G5 - E5 - -|G5 - G5 E5 - D5 - -|F5 - E5 D5 - C5 A4 -|G4 - B4 - D5 - - -|A5 - A5 G5 - E5 - -|C6 - B5 - A5 - G5 -|F5 A5 G5 F5 E5 D5 C5 B4|C5 - E5 - C5 - - -' },
    day2: { bpm: 130, w: 25, v: 0.13, gap: 9, drum: 'k.h.s.hh', bass: '1.1.5.5.', arp: 1, ch: 'G D Em C G D C D Em C G D Em C D G', m: 'B4 D5 G5 - F#5 - D5 -|A4 D5 F#5 - E5 - D5 -|G4 B4 E5 - D5 - B4 -|C5 E5 G5 - E5 - D5 C5|B4 D5 G5 - A5 - B5 -|A5 - F#5 - D5 - E5 F#5|G5 - E5 - C5 - D5 E5|D5 - - - . . A4 B4|E5 - E5 F#5 G5 - E5 -|C5 - C5 D5 E5 - G5 -|D5 - B4 - G4 - B4 D5|A4 - - - D5 - - -|E5 - E5 F#5 G5 - B5 -|A5 - G5 - E5 - C5 -|D5 E5 F#5 G5 A5 F#5 D5 A4|G4 - B4 - G5 - - -' },
    day3: { bpm: 108, w: 12, v: 0.17, gap: 9, drum: 'k..hs..h', bass: '1..1..5.', arp: 2, ch: 'F C Dm Bb F C Bb C Dm Am Bb F Gm C F F', m: 'C5 F5 A5 - G5 - F5 -|E5 - G5 - C5 - - -|D5 F5 A5 - G5 F5 D5 -|D5 - F5 - Bb5 - A5 G5|A5 - C6 - A5 - F5 -|G5 - E5 - C5 - E5 G5|F5 - D5 - Bb4 - D5 F5|G5 - - - . . . .|A5 - F5 - D5 - F5 A5|G5 - E5 - C5 - - -|F5 - D5 - Bb4 - D5 -|C5 - F5 - A5 - - -|Bb5 - A5 - G5 - D5 -|E5 - G5 - Bb5 - G5 -|A5 - G5 - F5 - C5 -|F5 - - - . . . .' },
    night: { bpm: 80, w: 12, v: 0.13, gap: 4, drum: 'k.....k.', bass: '1...5...', arp: 0, ch: 'Am Am F E Am Dm E Am', m: 'A4 - - - C5 - B4 -|E4 - - - . . . .|F4 - A4 - C5 - A4 -|G#4 - - - . . E4 -|A4 - C5 - E5 - D5 C5|D5 - - F5 E5 - D5 -|B4 - G#4 - E4 - G#4 -|A4 - - - - - . .' },
    fight: { bpm: 146, w: 25, v: 0.13, drum: 'k.hks.hk', bass: '11.15.11', arp: 1, ch: 'Am Am F G Am Am Dm E', m: 'A4 . A4 C5 . A4 D5 C5|A4 . A4 E5 . D5 C5 B4|F4 . A4 C5 . A4 F5 E5|G4 . B4 D5 . B4 G5 F5|E5 - D5 C5 B4 C5 D5 E5|A5 - G5 E5 - D5 C5 B4|D5 - F5 - A5 - F5 D5|E5 - G#5 - B5 - - -' },
    boss: { bpm: 164, w: 50, v: 0.13, drum: 'khkskhks', bass: '11115151', arp: 2, ch: 'Dm Bb Gm A Dm Bb Gm A', m: 'D5 D5 . D5 F5 . E5 D5|Bb4 Bb4 . Bb4 D5 . C5 Bb4|G4 . Bb4 . D5 . G5 F5|E5 - C#5 - A4 - C#5 E5|D5 D5 . F5 A5 . G5 F5|Bb5 - A5 - G5 - F5 -|G5 F5 E5 D5 Bb4 D5 G5 Bb5|A5 - - - A4 - - -' },
    end: { bpm: 72, w: 12, v: 0.14, gap: 2, drum: '........', bass: '1.......', arp: 0, ch: 'F C Dm Am Bb F Gm C', m: 'A4 - C5 - F5 - E5 -|G5 - - - E5 - C5 -|D5 - F5 - A5 - G5 F5|E5 - - - - - . .|D5 - F5 - Bb5 - A5 -|A5 - G5 - F5 - - -|G5 - F5 - D5 - Bb4 -|C5 - - - - - . .' },
  };
  const CH = (n) => { const m = /^([A-G][#b]?)(m?)$/.exec(n), r = hz(m[1] + '3'); return [r, r * 2 ** ((m[2] ? 3 : 4) / 12), r * 2 ** (7 / 12)]; };
  for (const k in SONG) { const s = SONG[k]; s.bars = s.m.split('|').map((b) => b.split(' ')); s.cs = s.ch.split(' ').map(CH); }
  function note(s, bar, i, at, dest) { // 排出一格的所有聲部
    const d = 30 / s.bpm, B = s.bars[bar], C = s.cs[bar], n = B[i];
    if (n !== '-' && n !== '.') { let l = 1; while (i + l < 8 && B[i + l] === '-') l++; voice({ w: s.w, f: n, d: d * l * 0.95, v: s.v, b: l > 3 ? 0.006 : 0 }, at, dest); }
    const q = s.bass[i]; if (q === '1' || q === '5') voice({ w: 't', f: (q === '1' ? C[0] : C[2]) / (C[0] > 180 ? 2 : 1), d: d * 0.9, v: 0.2 }, at, dest);
    if (s.arp === 1) voice({ w: 12, f: C[[0, 1, 2, 1][i % 4]] * 2, d: d * 0.6, v: s.v * 0.32 }, at, dest); else if (s.arp === 2 && i % 2) [0, 1].forEach((j) => voice({ w: 12, f: C[j + 1] * 2, d: d * 0.4, v: s.v * 0.25 }, at, dest)); else if (s.arp === 0 && i === 0) voice({ w: 12, f: C[0] * 2, d: d * 7, v: s.v * 0.35, a: [0, 0, 0, 0], up: 1 }, at, dest);
    const k = s.drum[i]; if (k === 'k') { voice({ w: 't', f: 150, to: 45, d: 0.09, v: 0.3 }, at, dest); } else if (k === 's') voice({ w: 'n', f: 5200, d: 0.09, v: 0.13 }, at, dest); else if (k === 'h') voice({ w: 'n', f: 14000, d: 0.03, v: 0.06 }, at, dest);
  }
  const M = { cur: '', want: '', bar: 0, i: 0, at: 0 };
  setInterval(() => {
    if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
    if (M.want !== M.cur) { const old = bus.song; old.gain.setTargetAtTime(0, t, 0.12); setTimeout(() => old.disconnect(), 900); bus.song = ac.createGain(); bus.song.connect(bus.m); M.cur = M.want; M.bar = M.i = 0; M.at = t + (M.cur === 'fight' || M.cur === 'boss' ? 0.15 : 0.6); }
    const s = SONG[M.cur]; if (!s || !opt.m) { M.at = Math.max(M.at, t); return; } if (M.at < t - 0.4) M.at = t + 0.05;
    while (M.at < t + 0.35) { note(s, M.bar, M.i, M.at, bus.song); M.at += 30 / s.bpm; if (++M.i === 8) { M.i = 0; if (++M.bar === s.bars.length) { M.bar = 0; M.at += s.gap || 0; } } }
  }, 90);

  /* ---------- 播放 ---------- */
  const last = {};
  function play(k, vol, pan) {
    if (!ac || !opt.s || ac.state !== 'running') return; const L = FX[k]; if (!L) return; const t = ac.currentTime; if (last[k] && t - last[k] < 0.045) return; last[k] = t;
    let dest = bus.s; if (vol !== undefined && vol < 0.99 || pan) { const g = ac.createGain(); g.gain.value = vol === undefined ? 1 : vol; if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); g.connect(p); p.connect(bus.s); } else g.connect(bus.s); dest = g; }
    try { L.forEach((o) => voice(o, t + 0.005, dest)); } catch (e) { /* 聲音失敗不影響遊戲 */ }
  }
  function wake() { try { if (!ac) { const C = root.AudioContext || root.webkitAudioContext; if (!C) return; setup(new C()); } if (ac.state === 'suspended' || ac.state === 'interrupted') ac.resume().catch(() => {}); } catch (e) { /* 不支援音訊 */ } }
  const next = {};
  const every = (k, lo, hi, vol) => { const t = ac.currentTime; if (next[k] === undefined) next[k] = t + Math.random() * hi; if (t < next[k]) return; next[k] = t + lo + Math.random() * (hi - lo); play(k, vol); };
  root.SND = {
    wake, play, FX, SONG, _setup: setup, _voice: voice, _note: note, _bus: () => bus, music(k) { M.want = k; }, get opt() { return opt; },
    set(k, v) { opt[k] = v ? 1 : 0; try { localStorage.setItem('isle.vol', JSON.stringify(opt)); } catch (e) { /* 略過 */ } wake(); if (ac) { bus.s.gain.value = opt.s ? 0.8 : 0; bus.m.gain.value = opt.m ? 0.4 : 0; } },
    ambient(q) { // 每幀呼叫：海浪、鳥、蟲、雨、雷、柴火、心跳
      if (!ac || ac.state !== 'running') return; if (q.coast > 0.05) every('wave', 2.4, 3.6, Math.min(1, 0.4 + q.coast)); if (q.home) return;
      if (q.rain) every('rainloop', 0.44, 0.45, q.rain === 2 ? 1 : 0.6); else if (q.night) every('cricket', 0.5, 2.2, 0.9); else every('bird', 4, 12, 0.8);
      if (q.rain === 2) every('thunder', 9, 20, 0.7); if (q.fire > 0) every('crackle', 0.06, 0.4, q.fire); if (q.weak) every('heart', 1.0, 1.05, 1); if (q.night && !q.rain) every('wolfhowl', 18, 40, 1);
    },
  };
})(window);
