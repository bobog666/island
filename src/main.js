/* 畫面、操作、房間流程 */
(function () {
  const $ = (i) => document.getElementById(i), Z = SIM, A = ART, N = Z.N, T = 16;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('isle.' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('isle.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
  const clean = (s) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, 8);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  const pic = (s, w, h) => { const c = A.cv(w || s.width, h || s.height), g = c.getContext('2d'); g.imageSmoothingEnabled = false; const k = Math.min(1, c.width / s.width, c.height / s.height); g.drawImage(s, Math.round((c.width - s.width * k) / 2), Math.round(c.height - s.height * k), Math.round(s.width * k), Math.round(s.height * k)); return c; };
  const COL = ['#e8472b', '#ff8fa3', '#4fb0e0', '#ffd75e'];
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  A.build(); $('hand').getContext('2d').drawImage(A.I.hand, 0, 0);

  let uid = null; try { uid = sessionStorage.getItem('isle.uid') || localStorage.getItem('isle.uid'); if (!uid) { uid = NET.id; localStorage.setItem('isle.uid', uid); } } catch (e) { uid = NET.id; }
  NET.id = uid;
  const G = { role: '', R: null, crew: [], me: null, hold: false, build: '', q: 0, last: 0, load: null, ended: 0, ground: null };
  let nick = store.get('nick', ''), face = store.get('face', Math.floor(Math.random() * 4));

  /* ================= 首頁與房間 ================= */
  const show = (id) => { ['s-start', 's-room'].forEach((q) => { $(q).hidden = q !== id; }); $('home').classList.toggle('room', id === 's-room'); };
  const ROLE = Z.ROLE, up2 = (s) => { const c = pic(s); return c; };
  function roleText(box, c) { box.textContent = ''; const d = ROLE[c], a = el('div'), b = el('div'); a.append(el('b', '', d.n + '　'), d.p); b.append(el('b', '', '大招「' + d.s + '」　'), d.d); box.append(pic(A.I['sk' + c]), a, b); }
  function faces() {
    const box = $('faces'); box.textContent = '';
    A.S.man.forEach((m, i) => { const b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(i === face)); b.append(up2(m[0][0]), el('span', '', ROLE[i].n)); b.onclick = () => { face = i; store.set('face', i); SND.wake(); SND.play('role'); faces(); }; box.append(b); }); roleText($('roleinfo'), face);
  }
  function me() { nick = clean($('nick').value) || ['阿海', '小椰', '阿石', '小火'][face]; $('nick').value = nick; store.set('nick', nick); NET.nick = nick; NET.char = face; return { id: uid, n: nick, c: face }; }
  function home() {
    G.role = ''; G.R = null; G.me = null; G.ended = 0; $('hud').hidden = true; $('home').hidden = false; $('intro').hidden = true; $('veil').hidden = true; $('lost').hidden = true; $('craft').hidden = true; show('s-start');
    SND.music('title'); const L = store.get('saves3', []), b = $('b-load'); b.hidden = !L.length; if (L.length) b.textContent = '繼續第 ' + L[0].day + ' 天（' + L[0].names.join('、') + '）';
    const r = store.get('best', []), box = $('recs'); box.textContent = ''; if (r.length) { box.append(el('span', '', '最佳紀錄')); r.slice(0, 3).forEach((q) => box.append(el('span', '', '第 ' + q.day + ' 天　' + q.names.join('、')))); }
  }
  const room = () => {
    const box = $('crew'), host = G.role === 'host', sig = JSON.stringify([G.crew, host]);
    if (box.dataset.s !== sig) { box.dataset.s = sig; box.textContent = ''; ROLE.forEach((d, i) => { const p = G.crew.find((q) => q.c === i), b = el('button', !p ? 'off' : p.id === uid ? 'me' : ''); b.type = 'button'; b.append(pic(A.S.man[i][0][0]), el('span', '', p ? p.n : '換這個'), el('small', '', d.n)); b.disabled = !!p; b.onclick = () => { SND.play('role'); face = i; store.set('face', i); if (G.role === 'host') { const q = G.crew.find((z) => z.id === uid); q.c = i; NET.char = i; room(); NET.all(lobbyMsg()); } else NET.send('host', { t: 'role', c: i }); }; box.append(b); }); const mine = G.crew.find((q) => q.id === uid); $('roleroom').hidden = !mine; if (mine) roleText($('roleroom'), mine.c); }
    $('code').textContent = NET.code; $('b-start').hidden = !host; $('b-start').textContent = G.load ? '繼續第 ' + G.load.day + ' 天' : '出發';
    const up = NET.online(), dead = !up && performance.now() - (NET.since || 0) > 9000;
    $('roomn').textContent = dead ? '連不上中繼站，請檢查網路，或換 Wi-Fi 再試一次。' : !up ? '正在連線…' : host ? (G.crew.length < 2 ? '把連結傳給朋友，他們點開就會出現在上面。中途加入也可以。' : '點空的專長可以換角色。人到齊就出發，之後還能中途加入。') : NET.host_ ? '點空的專長可以換角色。等房主按「出發」。' : '正在找房主，請確認代碼正確、房主還開著遊戲。';
    $('roomn').classList.toggle('warn', dead);
  };
  const pickFace = (c, used) => { c = Math.max(0, Math.min(3, c | 0)); for (let i = 0; i < 4; i++) if (!used.includes((c + i) % 4)) return (c + i) % 4; return c; };
  function admit(id, n, c) {
    let p = G.crew.find((q) => q.id === id); if (p) { p.n = clean(n) || p.n; return p; }
    if (G.crew.length >= 4) return null; p = { id, n: clean(n) || '隊友', c: pickFace(c, G.crew.map((q) => q.c)) }; G.crew.push(p); return p;
  }
  function openRoom(load) {
    const m = me(); SND.wake(); G.role = 'host'; G.load = load || null; G.crew = [m]; show('s-room'); $('roomt').textContent = '房間代碼'; NET.host(NET.newCode(), 1).catch(noCrypto); room();
  }
  function enterRoom(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 6) { $('codein').focus(); return; }
    me(); SND.wake(); G.role = 'join'; G.crew = []; show('s-room'); $('roomt').textContent = '加入房間'; NET.join(code, 0).catch(noCrypto); room();
  }
  const noCrypto = () => { $('roomn').textContent = '這個網址不是 https 開頭，瀏覽器不允許加密連線。請用 GitHub Pages 的網址開啟。'; $('roomn').classList.add('warn'); };
  const link = () => location.origin + location.pathname + '#' + NET.code;
  async function invite(btn) {
    const old = '傳邀請連結給朋友', url = link(), text = '一起來荒島求生，點開就能玩。房間代碼 ' + NET.code;
    if (navigator.share) try { await navigator.share({ title: '原始部落', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); btn.textContent = '連結已複製，貼給朋友就好'; } catch (e) { btn.textContent = url; } setTimeout(() => { btn.textContent = old; }, 4000);
  }

  /* ================= 遊戲開始、存檔、結束 ================= */
  const strip = (S) => { const c = Object.assign({}, S, { pl: S.pl.map((P) => { const q = Object.assign({}, P); delete q.in; delete q.rx; delete q.ry; return q; }), mob: S.mob.map((m) => { const q = Object.assign({}, m); delete q.rx; delete q.ry; return q; }) }); return JSON.parse(JSON.stringify(c, (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v))); };
  function adopt(S) { // 換上一份完整狀態；同一座島就沿用已畫好的地圖
    const old = G.R; let R;
    if (old && old.S.gid === S.gid && old.S.seed === S.seed) { R = old; R.S = S; R.grid = new Map(); S.st.forEach((q) => R.grid.set(q.y * N + q.x, q)); }
    else { R = Z.wrap(S); G.ground = A.ground(R.M); G.miniBase = miniBase(R.M); G.fx = []; G.bits = []; G.fly = []; G.rings = []; G.cam = null; G.ended = 0; G.seek = {}; G.tut = { mv: 0, ate: 0, sk: 0 }; }
    G.R = R; return R;
  }
  function enter() {
    $('home').hidden = true; $('hud').hidden = false; $('veil').hidden = true; $('lost').hidden = true; G.build = ''; G.hold = false; G.inv = 1; G.me = G.R.S.pl.find((P) => P.id === uid) || null; hud(true); lockScreen(); if (G.me && G.seen !== G.R.S.gid) { G.seen = G.R.S.gid; intro(); }
  }
  function intro() { const b = $('intro'), c = G.me.c, d = el('div'); b.textContent = ''; d.id = 'roleinfo2'; const box = el('div'); box.id = 'roleinfo'; roleText(box, c); d.append(box); const k = el('button', 'btn hot', '知道了'); k.onclick = () => { b.hidden = true; SND.play('ok'); }; b.append(pic(A.S.man[c][0][0]), el('h2', '', '你是' + ROLE[c].n), d, k); b.hidden = false; SND.play('start'); }
  function launch(S) { $('s-room').hidden = $('s-start').hidden = true; $('growing').hidden = false; setTimeout(() => { launch1(S); $('growing').hidden = true; }, 60); }
  function launch1(S) { // 房主或單人
    const old = S; S = S || Z.fresh(Math.floor(Math.random() * 1e9)); if (old) { S.pl.forEach((P) => { P.on = 0; }); S.pz = ''; }
    adopt(S); G.crew.forEach((p) => Z.join(G.R, p.id, p.n, p.c)); G.load = null; G.q++; G.at = performance.now(); enter();
    if (G.role === 'host') NET.links.forEach((L) => sendInit(L.id));
  }
  function save() {
    if (!G.R || !G.me || G.R.S.ph !== 'play') return; const S = strip(G.R.S), L = store.get('saves3', []).filter((q) => q.gid !== S.gid);
    L.unshift({ gid: S.gid, day: S.day, names: S.pl.map((P) => P.n), at: Date.now(), S }); while (L.length > 3) L.pop(); if (!store.set('saves3', L)) store.set('saves3', L.slice(0, 1));
  }
  function finish() {
    if (G.ended) return; G.ended = 1; const S = G.R.S; store.set('saves3', store.get('saves3', []).filter((q) => q.gid !== S.gid)); SND.play('over'); $('intro').hidden = true; G.build = ''; G.hold = false; $('craft').hidden = true;
    const best = store.get('best', []), top = !best.length || S.day > best[0].day; best.push({ day: S.day, names: S.pl.map((P) => P.n), at: Date.now() }); best.sort((a, b) => b.day - a.day); store.set('best', best.slice(0, 5));
    setTimeout(() => { if (G.R && G.R.S === S && S.ph === 'end') endCard(S, top); }, 1500);
  }
  function endCard(S, top) {
    const v = $('v-end'); v.textContent = ''; if (top) SND.play('best'); v.append(el('p', '', '全隊倒下了')); const h = el('h2', '', '撐到第 ' + S.day + ' 天'); h.id = 'endn'; v.append(h); if (top) v.append(el('p', '', '這是目前最好的紀錄'));
    const TT = [['k', '頭號獵人'], ['r', '救命恩人'], ['g', '採集高手'], ['b', '蓋房子的'], ['e', '大胃王'], ['d', '最會躺平']], used = {}, tag = {};
    TT.forEach(([k, n]) => { const P = S.pl.filter((q) => !tag[q.id] && q.s[k] > 0).sort((a, b) => b.s[k] - a.s[k])[0]; if (P && !used[k] && S.pl.every((q) => q.s[k] <= P.s[k] || tag[q.id])) { tag[P.id] = n; used[k] = 1; } });
    S.pl.forEach((P) => { const d = el('div', 'res'); d.append(pic(A.S.man[P.c][0][0])); d.append(el('h3', '', P.n + '（' + ROLE[P.c].n + '）'), el('p', '', tag[P.id] || '荒島好夥伴')); d.lastChild.textContent += '　採集 ' + P.s.g + '　擊退 ' + P.s.k + '　救人 ' + P.s.r + '　倒地 ' + P.s.d; v.append(d); });
    if (G.role !== 'join') { const b = el('button', 'btn hot', '再來一次'); b.onclick = () => { SND.play('tap'); G.crew = G.crew.filter((p) => p.id === uid || NET.links.has(p.id)); launch(null); }; v.append(b); } else v.append(el('p', 'small', '等房主按「再來一次」。'));
    const x = el('button', 'btn', '回首頁'); x.onclick = leave; v.append(x); $('v-menu').hidden = true; v.hidden = false; $('veil').hidden = false;
  }
  function leave() { save(); NET.bye(); setTimeout(() => { if (!G.role) NET.close(); }, 200); home(); try { if (location.hash) history.replaceState(null, '', location.pathname); } catch (e) { /* 略過 */ } }
  async function lockScreen() { try { if (navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch (e) { /* 不支援就算了 */ } }

  /* ================= 同步 ================= */
  const r2 = (v) => Math.round(v * 100) / 100, r0 = Math.round;
  const sendInit = (id) => { G.R.q = G.R.q || 0; NET.send(id, { t: 'init', q: G.R.q, S: strip(G.R.S) }); };
  function snapshot() {
    const S = G.R.S;
    return { t: 's', a: [r2(S.t), S.day, S.pz], p: S.pl.map((P) => (P.on ? [r2(P.x), r2(P.y), P.d, P.mv || 0, r0(P.hp * 10) / 10, r0(P.fo), r0(P.wa), r0(P.te), r0(P.dn * 10) / 10, r2(P.rv), P.dead, P.in && P.in.h ? 1 : 0, P.tl || '', P.tp || 0, (P.wm || 0) + (P.rf || 0) * 2, Math.ceil(P.sk || 0)] : 0)),
      m: S.mob.map((m) => { const v = [m.i, m.k, r2(m.x), r2(m.y), r0(m.h), m.d, m.mv || 0, m.at || 0, m.md]; if (m.own) v.push(m.own); return v; }), f: S.st.filter((q) => q.k === 'fire').map((q) => [q.i, r0(q.f)]) };
  }
  function patches() {
    const R = G.R, S = R.S, w = { t: 'w' }; let any = false;
    if (R.di) { w.inv = S.inv; w.tech = S.tech; w.did = S.did; w.age = S.age; R.di = false; any = true; G.inv = 1; }
    if (R.dn.size) { w.nd = [...R.dn].map((k) => [k, S.nd[k] || 0]); R.dn.clear(); any = true; }
    if (R.ds.size) { w.st = [...R.ds].map((i) => [i, S.st.find((q) => q.i === i) || 0]); R.ds.clear(); any = true; }
    if (R.roster) { w.pl = strip({ pl: S.pl, mob: [] }).pl; R.roster = false; any = true; }
    const ev = R.ev; R.ev = []; if (ev.length) { w.ev = ev; any = true; }
    if (!any) return; ev.forEach(event);
    if (G.role === 'host' && NET.links.size) { w.q = R.q = (R.q || 0) + 1; NET.all(w); if (ev.some((e) => e[0] === 'dawn' || e[0] === 'over')) NET.links.forEach((L) => sendInit(L.id)); }
    if (ev.some((e) => e[0] === 'dawn')) save();
  }
  let tick = 0;
  setInterval(() => {
    const now = performance.now(), R = G.R; tick++;
    if (!$('s-room').hidden && !$('home').hidden && tick % 20 === 0) { room(); if (G.role === 'host') NET.all(lobbyMsg()); }
    if (!R) return;
    if (G.role === 'join') {
      if (G.me && tick % (NET.host_ && NET.host_.p2p ? 2 : 4) === 0 || G.poke) { G.poke = 0; const P = G.me; if (P) NET.send('host', { t: 'i', x: r2(P.x), y: r2(P.y), d: P.d, v: P.mv || 0, h: G.hold ? 1 : 0, k: G.tool || '', p: P.tp || 0 }, true); }
      const quiet = now - NET.last; $('lost').hidden = quiet < 4500 || !!G.ended;
      if (quiet >= 4500) { $('lostn').textContent = quiet < 14000 ? '房主那邊沒有回應，正在重新連線…' : '房主還沒回來。可以再等等，或由你接手，從現在的進度繼續。'; $('b-take').hidden = quiet < 14000; }
      if (tick % 300 === 0) save(); return;
    }
    let dt = Math.min(1.2, (now - G.at) / 1000); G.at = now;
    if (G.me) { G.me.in = G.me.in || {}; G.me.in.h = G.hold && !G.build ? 1 : 0; G.me.tl = G.tool || ''; }
    while (dt > 0) { Z.step(R, Math.min(0.05, dt)); dt -= 0.05; }
    patches(); if (R.S.ph === 'end') finish();
    if (G.role === 'host' && tick % 2 === 0 && NET.links.size) { const s = snapshot(); NET.links.forEach((L) => { if (L.p2p || tick % 4 === 0) NET.send(L.id, s, true); }); }
    if (tick % 200 === 0) save();
  }, 50);
  const lobbyMsg = () => ({ t: 'lobby', pl: G.crew, d: G.load ? G.load.day : 0 });

  NET.on.state = () => { if (!$('s-room').hidden) room(); };
  NET.on.yield = () => { if (G.role !== 'host') return; const c = NET.code; save(); G.role = 'join'; NET.join(c, NET.ep).catch(noCrypto); toast('隊友已經接手，重新加入中', 2500); };
  NET.on.peer = (id, st, m) => {
    if (G.role === 'host') {
      if (st === 'up') {
        const p = admit(id, m.n, m.c); if (!p) { NET.send(id, { t: 'full' }); return; } SND.play('join');
        if (G.R) { if (!Z.join(G.R, id, p.n, p.c)) { NET.send(id, { t: 'full' }); return; } G.R.roster = true; sendInit(id); toast(p.n + '上岸了', 1800); } else { room(); NET.all(lobbyMsg()); }
      } else drop(id);
    } else if (G.role === 'join' && st === 'up') room();
  };
  function drop(id) { const p = G.crew.find((q) => q.id === id); G.crew = G.crew.filter((q) => q.id !== id); if (G.R) { const P = G.R.S.pl.find((q) => q.id === id); if (P && P.on) { P.on = 0; G.R.roster = true; toast(P.n + '離線了，進度會留著', 2400); SND.play('left'); } } else if (p) { room(); NET.all(lobbyMsg()); } }
  NET.on.msg = (id, m) => {
    if (!m || typeof m !== 'object') return;
    if (G.role === 'host') {
      const P = G.R && G.R.S.pl.find((q) => q.id === id); if (m.t === 'bye') { const L = NET.links.get(id); if (L) L.last = -1e9; return; }
      if (m.t === 'role' && !G.R) { const q = G.crew.find((z) => z.id === id), c = m.c & 3; if (q && !G.crew.some((z) => z.c === c)) { q.c = c; SND.play('role'); room(); NET.all(lobbyMsg()); } return; }
      if (!P) return;
      if (m.t === 'i') { P.in = { h: m.h ? 1 : 0 }; P.tl = String(m.k || '').slice(0, 8); if ((m.p | 0) === (P.tp || 0) && Z.upright(P) && isFinite(m.x) && isFinite(m.y)) { P.x = Math.max(1, Math.min(N - 1, +m.x)); P.y = Math.max(1, Math.min(N - 1, +m.y)); P.d = m.d & 3; P.mv = m.v ? 1 : 0; } }
      else if (m.t === 'o' && Array.isArray(m.a)) command(P, m.a); else if (m.t === 'need') sendInit(id);
      return;
    }
    if (G.role !== 'join') return;
    if (m.t === 'full') { $('roomn').textContent = '這個房間已經有四個人了。'; $('roomn').classList.add('warn'); return; }
    if (m.t === 'lobby' && Array.isArray(m.pl)) { const k = G.crew.length; G.crew = m.pl.slice(0, 4).map((p) => ({ id: String(p.id), n: clean(p.n), c: p.c & 3 })); if (G.crew.length > k) SND.play('join'); room(); return; }
    if (m.t === 'init' && m.S && m.S.v === 3) {
      const old = G.me, was = G.R && G.R.S, S = m.S; S.pl.forEach((P) => { P.n = clean(P.n); const o = was && was.gid === S.gid && was.pl.find((q) => q.id === P.id); if (o) { P.rx = o.rx; P.ry = o.ry; if (P.id === uid && (o.tp || 0) === (P.tp || 0)) { P.x = o.x; P.y = o.y; P.d = o.d; } } });
      if (was && was.gid === S.gid) S.mob.forEach((q) => { const o = was.mob.find((z) => z.i === q.i); if (o) { q.rx = o.rx; q.ry = o.ry; } });
      const R = adopt(S); R.q = m.q; G.inv = 1; G.me = S.pl.find((P) => P.id === uid) || null; if (!old || !was || was.gid !== S.gid || $('hud').hidden) enter(); if (S.ph === 'end') finish(); return;
    }
    const R = G.R; if (!R) { if ((m.t === 's' || m.t === 'w') && performance.now() - (G.ask || 0) > 1500) { G.ask = performance.now(); NET.send('host', { t: 'need' }); } return; } const S = R.S;
    if (m.t === 'w') {
      if (m.q !== R.q + 1) { if (m.q > R.q && performance.now() - (G.ask || 0) > 1500) { G.ask = performance.now(); NET.send('host', { t: 'need' }); } if (m.q <= R.q) return; } else R.q = m.q;
      if (m.inv) { S.inv = m.inv; S.tech = m.tech; S.did = m.did; S.age = m.age; G.inv = 1; }
      if (m.nd) m.nd.forEach(([k, v]) => { if (v) S.nd[k] = v; else delete S.nd[k]; });
      if (m.st) m.st.forEach(([i, q]) => { const j = S.st.findIndex((o) => o.i === i); let pop0 = 0; if (j >= 0) { pop0 = S.st[j].pop || 0; R.grid.delete(S.st[j].y * N + S.st[j].x); S.st.splice(j, 1); } if (q) { if (pop0) q.pop = pop0; S.st.push(q); R.grid.set(q.y * N + q.x, q); } });
      if (m.pl) { m.pl.forEach((P) => { P.n = clean(P.n); const o = S.pl.find((q) => q.id === P.id); if (o) { P.rx = o.rx; P.ry = o.ry; if (P.id === uid) { P.x = o.x; P.y = o.y; } } }); S.pl = m.pl; G.me = S.pl.find((P) => P.id === uid) || null; }
      if (m.ev) m.ev.forEach(event);
    } else if (m.t === 's' && Array.isArray(m.p)) {
      [S.t, S.day, S.pz] = m.a;
      m.p.forEach((v, i) => { const P = S.pl[i]; if (!P || !v) return; const mine = P.id === uid; if (!mine || (P.tp || 0) !== v[13] || v[8] > 0) { P.x = v[0]; P.y = v[1]; if (!mine) P.d = v[2]; if (mine && (P.tp || 0) !== v[13]) { P.rx = undefined; G.cam = null; } } if (!mine) { P.mv = v[3]; P.in = { h: v[11] }; P.tl = v[12]; } P.hp = v[4]; P.fo = v[5]; P.wa = v[6]; P.te = v[7]; P.dn = v[8]; P.rv = v[9]; P.dead = v[10]; P.tp = v[13]; P.wm = v[14] & 1; P.rf = v[14] >> 1; P.sk = v[15]; });
      const old = new Map(S.mob.map((q) => [q.i, q])); S.mob = m.m.filter((v) => Z.MOB[v[1]]).map((v) => Object.assign(old.get(v[0]) || {}, { i: v[0], k: v[1], x: v[2], y: v[3], h: v[4], d: v[5], mv: v[6], at: v[7], md: v[8], own: v[9] || '' }));
      m.f.forEach(([i, f]) => { const q = S.st.find((o) => o.i === i); if (q) q.f = f; });
    }
  };
  const TALK = ['過來集合', '我去找吃的', '我去撿材料', '小心野獸', '救救我', '你太強了'];
  function command(P, a) { if (a[0] === 'say') { if (TALK[a[1]]) G.R.ev.push(['say', P.x, P.y, a[1] | 0, P.id]); } else Z.order(G.R, P, a.slice(0, 2).map((v) => (typeof v === 'string' ? v.slice(0, 12) : v))); }
  function ask(a) { if (!G.me) return; if (G.role === 'join') NET.send('host', { t: 'o', a }); else command(G.me, a); }
  $('b-take').onclick = () => { // 房主不見了，由這支手機接手
    const S = strip(G.R.S); S.id += 5000; S.fa = 3; S.raid = []; S.pz = ''; S.mob.forEach((m) => { Object.assign(m, { cd: 1, w: 0, a: 1, mad: S.t >= Z.DAY ? 999 : 0 }); }); G.role = 'host'; const mine = S.pl.find((P) => P.id === uid); G.crew = [{ id: uid, n: mine ? mine.n : nick, c: mine ? mine.c : face }]; S.pl.forEach((P) => { P.on = P.id === uid ? 1 : 0; });
    NET.host(NET.code, NET.ep + 1).catch(noCrypto); G.R = Object.assign(G.R, { S, ev: [], dn: new Set(), ds: new Set(), di: true, ft: 0, q: 0 }); G.R.grid = new Map(); S.st.forEach((q) => G.R.grid.set(q.y * N + q.x, q)); G.me = mine; G.at = performance.now(); $('lost').hidden = true; toast('你現在是房主，隊友會自動連回來', 3000);
  };

  /* ================= 事件 → 聲音、文字、碎片 ================= */
  const name = (id) => { const P = G.R && G.R.S.pl.find((q) => q.id === id); return P ? (id === uid ? '你' : P.n) : ''; };
  const bits = (x, y, n, cs, v) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = (0.4 + Math.random()) * (v || 2); G.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5, c: cs[i % cs.length], l: 0.35 + Math.random() * 0.35 }); } };
  const pop = (x, y, txt, c, ic, l) => G.fx.push({ x, y, txt, c: c || '#fff7e0', ic, l: l || 1.1 });
  const ring = (x, y, max, c) => G.rings.push({ x, y, r: 0.3, max, c, l: 1 });
  const quake = (n) => { if (!calm) G.quake = Math.max(G.quake || 0, n); };
  function snd(k, x, y, v) { const L = G.me; if (!x || !L) return SND.play(k, v); const d = Math.hypot(x - L.x, y - L.y); if (d < 13) SND.play(k, (v || 1) * (d < 3 ? 1 : Math.max(0.08, 1 - (d - 3) / 11)), (x - L.x) / 8); }
  const boss = (k) => Z.MOB[k] && Z.MOB[k].cost > 4;
  function event(e) {
    const [k, x, y, v, who] = e; if (!G.R) return; const S = G.R.S, mine = who === uid;
    if (k === 'get') { const [i, n] = String(v).split(':'); snd(i === 'hide' ? 'get_hide' : Z.FOOD[i] ? 'get_food' : 'get', x, y); if (mine) G.tut.got = 1; if (mine) G.fly.push({ ic: i, n: Math.min(4, +n), x, y, l: 0 }); pop(x, y - 0.4, '+' + n, '#fff7e0', i); if (i === 'hide') tip('hide', '野獸會掉獸皮，可以做獸皮衣、帳篷和獵弓'); if (i === 'meat') tip('meat', '生肉拿到營火旁，按「烤食物」再吃'); }
    else if (k === 'full') { if (mine) { note1('背包裡的' + Z.ITEM[v] + '滿了'); SND.play('full'); } }
    else if (k === 'chop') { const c = { 1: ['#7a4d2c', '#5fa953'], 2: ['#5fa953', '#a9743f'], 3: ['#d8324a', '#43894a'], 4: ['#a9a79b', '#77766f'], 5: ['#a9743f', '#74b350'], 6: ['#b98c5e'], 7: ['#a9a79b'], 8: ['#ffdf7a', '#f2c84b'], 9: ['#b5613a', '#d17f50'], 10: ['#e08a3c', '#ffd08a', '#77766f'] }[v]; snd('chop' + v, x, y); bits(x, y, 8, c || ['#fff']); G.shake = { x: Math.floor(x), y: Math.floor(y), l: 0.2 }; }
    else if (k === 'fell') { snd('fell' + v, x, y); bits(x, y - (v === 1 ? 0.8 : 0), 22, v === 1 ? ['#5fa953', '#3f8a49', '#9ad16f', '#7a4d2c'] : ['#a9a79b', '#77766f', '#d2d0c4'], 3.4); if (mine) quake(2); }
    else if (k === 'hit') { const [d, id] = String(v).split(':'), m = S.mob.find((q) => q.i === +id); snd('hit', x, y); pop(x, y - 0.6, '-' + d, '#ffe27a'); bits(x, y - 0.3, 7, ['#d8324a', '#fff7e0']); if (m) { m.fl = 0.16; if (m.k === 'chick') snd('chick_cry', x, y); } if (mine) quake(1.4); }
    else if (k === 'ouch') { snd('ouch', x, y); pop(x, y - 1, '-' + v, '#ff8b8b'); bits(x, y - 0.6, 6, ['#d8324a']); const P = S.pl.find((q) => q.id === who); if (P) P.fl = 0.2; if (mine) { quake(4); $('red').style.transition = 'none'; $('red').style.opacity = 0.75; requestAnimationFrame(() => requestAnimationFrame(() => { $('red').style.transition = 'opacity .5s'; $('red').style.opacity = 0; })); try { navigator.vibrate && navigator.vibrate(60); } catch (q) { /* 不支援 */ } tip('dodge', '野獸頭上出現驚嘆號就快退開，可以躲掉攻擊'); } }
    else if (k === 'die') { snd(v + '_die', x, y); bits(x, y - 0.3, boss(v) ? 50 : 16, ['#fff7e0', '#cfcdc0', '#8d8b80'], boss(v) ? 5 : 3); ring(x, y, boss(v) ? 4 : 1.4, '#fff7e0'); if (boss(v)) { quake(6); toast('打倒' + Z.MOB[v].n + '了', 2600); SND.play('best'); } }
    else if (k === 'lunge') { snd(v + '_go', x, y); if (v === 'mammoth') { quake(3); ring(x, y, 1.9, '#e6cba0'); } }
    else if (k === 'bash') { snd('bash', x, y); bits(x, y, 7, ['#a9743f', '#6a4126']); } else if (k === 'broke') { snd('broke', x, y); bits(x, y, 20, ['#a9743f', '#6a4126', '#d8b082'], 3.4); toast(Z.MAKE[v].n + '被弄壞了', 1500); } else if (k === 'raze') { snd('raze', x, y); bits(x, y, 14, ['#a9743f', '#d8b082'], 2.6); }
    else if (k === 'fuel' || k === 'cook') { snd(k, x, y); bits(x, y, 12, ['#ffe27a', '#f79a2e', '#e8472b'], 2.6); } else if (k === 'drink' || k === 'splash') { snd(k, x, y); bits(x, y, 8, ['#d5f2ff', '#59b8e0']); if (mine) G.tut.ate = 1; } else if (k === 'fix') { snd('fix', x, y); bits(x, y, 6, ['#ffe27a']); }
    else if (k === 'eat') { snd(v === 'water' ? 'drink' : 'eat', x, y); pop(x, y - 1.2, '', '', v); if (mine) G.tut.ate = 1; } else if (k === 'arrow') { snd('arrow', x, y); const [a, b] = String(v).split(':'); G.bits.push({ x, y: y - 0.5, vx: (a - x) / 0.14, vy: (b - y) / 0.14, c: '#fff7e0', l: 0.14, g: 0, s: 2 }); }
    else if (k === 'bad') { if (mine) { note1(v); SND.play('bad'); } } else if (k === 'say') { const P = S.pl.find((q) => q.id === who); SND.play('say' + v); if (P) { P.say = TALK[v]; P.sayT = 3; } }
    else if (k === 'built') { snd('built', x, y); const q = S.st.find((z) => z.x === Math.floor(x) && z.y === Math.floor(y)); if (q) q.pop = 1; bits(x, y + 0.3, 14, ['#e6cba0', '#d8b082'], 2.4); if (v === 'fire') ring(x, y, 3.2, '#ffb03c'); if (v === 'wall') tip('wall', '人可以直接翻過牆，野獸不行'); const D = Z.MAKE[v]; if (D && D.g === 'mark') toast('地基打好了，大家一起按住「動手蓋」', 3400); }
    else if (k === 'made') { const D = Z.MAKE[v]; SND.play('made'); G.show = { ic: v, l: 1.5 }; if (D) toast((mine ? '' : name(who)) + '做好了' + D.n + '，全隊都能用', 2300); } else if (k === 'done') { const [i, n] = String(v).split(':'); snd('done', x, y); pop(x, y - 0.8, '+' + n, '#fff7e0', i); }
    else if (k === 'age') { SND.play('age'); ring(x, y, 9, '#ffc94a'); ring(x, y, 6, '#fff7e0'); quake(5); bits(x, y - 1, 60, ['#ffc94a', '#e8472b', '#46adb5', '#fff7e0'], 6); G.card = { a: Z.AGE[v].n, b: v === 5 ? '你們完成了整個文明' : '文明升級了', l: 4 }; const L = Object.keys(Z.MAKE).filter((q) => Z.MAKE[q].at === v && Z.MAKE[q].g !== 'mark'); if (L.length) setTimeout(() => toast('學會 ' + L.length + ' 樣新東西，按「製作」看看', 3600), 3600); const m = Z.AGE[v].mat; if (m && m !== 'hide') setTimeout(() => toast('島上出現新材料：' + Z.ITEM[m], 3600), 4000); G.seek = {}; }
    else if (k === 'hammer') { snd('hammer', x, y); bits(x, y, 6, ['#d8b082', '#a9a79b', '#fff7e0'], 2.4); const q = S.st.find((z) => z.x === Math.floor(x) && z.y === Math.floor(y)); if (q) q.sh = 0.15; }
    else if (k === 'tame') { snd('tame', x, y); pop(x, y - 0.8, '收服了', '#ffb3c0', 'hp'); ring(x, y, 1.6, '#ff8fa3'); bits(x, y - 0.4, 12, ['#ff8fa3', '#fff7e0']); if (mine) toast('狗狗跟著你了，會幫你打野獸', 2800); }
    else if (k === 'bite') { const [d, id] = String(v).split(':'), m = S.mob.find((q) => q.i === +id); snd('bite', x, y); pop(x, y - 0.6, '-' + d, '#ffd0a0'); bits(x, y - 0.3, 5, ['#d8324a', '#fff7e0']); if (m) m.fl = 0.16; } else if (k === 'whine') { snd('whine', x, y); if (mine) toast('狗狗受傷了，趴著休息一下就會好', 2400); }
    else if (k === 'reap') { snd('reap', x, y); bits(x, y, 8, ['#74b350', '#ffdf7a']); } else if (k === 'ripe') { snd('ripe', x, y); pop(x, y - 0.6, '', '', 'yam', 1.6); }
    else if (k === 'lob') { snd('lob', x, y); const [a, b] = String(v).split(':').map(Number); G.bits.push({ x, y, vx: (a - x) / 0.35, vy: (b - y) / 0.35, c: '#77766f', l: 0.35, g: 0, s: 5 }); setTimeout(() => { if (!G.R) return; snd('boom', a, b); ring(a, b, 1.8, '#e6cba0'); bits(a, b, 18, ['#a9a79b', '#77766f', '#e6cba0'], 4); if (G.me && Math.hypot(G.me.x - a, G.me.y - b) < 6) quake(2.5); }, 330); }
    else if (k === 'skill') { const P = S.pl.find((q) => q.id === who); snd('skill' + v, x, y, 1); if (mine) G.tut.sk = 1; ring(x, y, v === 3 ? 7 : v === 2 ? 9 : 6, ['#ffb03c', '#9af08a', '#d5f2ff', '#ffe27a'][v]); ring(x, y, v === 3 ? 5 : 4, '#fff7e0'); if (v === 0) { quake(5); if (S.mob.some((m) => !Z.MOB[m.k].calm)) SND.play('stun'); } if (P) { P.say = ROLE[v].s + '！'; P.sayT = 1.6; } }
    else if (k === 'heal') { snd('heal', x, y); pop(x, y - 1, '+' + v, '#b8f08a', 'hp'); bits(x, y - 0.5, 8, ['#b8f08a', '#fff7e0']); } else if (k === 'mend') { snd('mend', x, y); bits(x, y, 6, ['#ffe27a', '#d5f2ff']); } else if (k === 'feast') { snd('feast', x, y); pop(x, y - 1.1, '吃飽了', '#ffe27a', 'steak'); bits(x, y - 0.6, 8, ['#ffe27a', '#f79a2e']); }
    else if (k === 'dusk') { SND.play('dusk'); toast(v === 'mammoth' ? '天快黑了，地面在震動…今晚有猛瑪象' : v === 'saber' ? '天快黑了，遠處有低吼…今晚有劍齒虎' : '天快黑了，回營火旁邊', 3400); }
    else if (k === 'night') { SND.play('night'); G.card = { a: '第 ' + v + ' 夜', b: '守住營火', l: 2.6 }; } else if (k === 'dawn') { SND.play('dawn'); G.card = { a: '第 ' + v + ' 天', b: v === 2 ? '撐過第一晚了' : '', l: 2.8 }; if (v === 2) { store.set('tut', 1); setTimeout(() => tip('dog', '野外看到狗狗，帶 2 個生肉去餵，就會跟著你打架'), 3200); } } else if (k === 'rain') { SND.play(v === 2 ? 'thunder' : 'rain'); toast(v === 2 ? '暴風雨來了，快躲進草棚' : '下雨了，身體會變冷，火也燒得快', 2600); }
    else if (k === 'roar') { SND.play(v + '_cry'); quake(4); toast(Z.MOB[v].n + '出現了', 2200); } else if (k === 'out') { snd('out', x, y); toast('營火熄了，添柴可以再點燃', 2200); }
    else if (k === 'shoo' || k === 'meow') { /* 保留 */ }
    else if (k === 'down') { SND.play('down'); if (!mine) toast(name(who) + '倒下了，快去救人', 2600); } else if (k === 'up') { SND.play('up'); ring(x, y, 1.6, '#b8f08a'); toast(name(who) + '站起來了', 1600); } else if (k === 'gone') { SND.play('gone'); if (!mine) toast(name(who) + '昏過去了，天亮才會醒', 2600); } else if (k === 'wind') { SND.play('wind'); toast('你撐著最後一口氣站起來，今天不能再倒了', 3000); }
  }
  const note1 = (t) => { G.bad = { t, l: 1.8 }; };
  let toastT = 0, TQ = []; function toast(t, ms) { if (TQ.some((q) => q[0] === t)) return; TQ.push([t, ms || 2000]); if (TQ.length > 3) TQ.splice(1, 1); if (!toastT) nextToast(); }
  function nextToast() { const q = TQ[0], b = $('toast'); if (!q) { toastT = 0; b.style.opacity = 0; $('hud').classList.remove('hush'); return; } b.textContent = q[0]; b.style.opacity = 1; $('hud').classList.add('hush'); toastT = setTimeout(() => { TQ.shift(); nextToast(); }, TQ.length > 1 ? Math.min(1500, q[1]) : q[1]); }
  function tip(k, t) { const L = store.get('tips', {}); if (L[k] || G.tipped === k) return; L[k] = 1; G.tipped = k; store.set('tips', L); SND.play('tip'); toast(t, 4200); }

  /* ================= 操作 ================= */
  const key = {}, joy = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, pad = $('pad'), stick = $('stick'), knob = stick.firstElementChild;
  const rest = () => { stick.style.left = 'calc(' + 92 + 'px + var(--sal))'; stick.style.top = 'calc(100% - 128px - var(--sab))'; knob.style.transform = ''; stick.style.opacity = 0.7; }; rest();
  pad.addEventListener('pointerdown', (e) => { if (joy.id !== null) return; e.preventDefault(); joy.id = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch (q) { /* 略過 */ } const b = pad.getBoundingClientRect(); joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0; stick.style.left = e.clientX - b.left + 'px'; stick.style.top = e.clientY - b.top + 'px'; stick.style.opacity = 1; SND.wake(); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId !== joy.id) return; let x = (e.clientX - joy.ox) / 46, y = (e.clientY - joy.oy) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; knob.style.transform = 'translate(' + x * 36 + 'px,' + y * 36 + 'px)'; });
  const up = (e) => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; rest(); }; ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => pad.addEventListener(t, up));
  const act = $('act'), press = (v) => { if (v === G.hold) return; if (v && G.build) { ask(['build', G.build]); const D = Z.MAKE[G.build], S = G.R.S; const c = Z.cost(G.build, G.me); if (!Object.keys(c).every((m) => S.inv[m] >= c[m] * 2) || !['wall', 'bwall', 'cwall', 'trap', 'road', 'farm'].includes(G.build)) setBuild(''); return; } G.hold = v; G.poke = 1; act.classList.toggle('on', v); };
  act.addEventListener('pointerdown', (e) => { e.preventDefault(); SND.wake(); try { act.setPointerCapture(e.pointerId); } catch (q) { /* 略過 */ } press(true); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => act.addEventListener(t, () => press(false)));
  addEventListener('contextmenu', (e) => { if (!$('hud').hidden) e.preventDefault(); }); addEventListener('gesturestart', (e) => e.preventDefault()); let lastTap = 0; $('hud').addEventListener('touchend', (e) => { if (e.timeStamp - lastTap < 320 && e.cancelable && !e.target.closest('.btn,.sheet')) e.preventDefault(); lastTap = e.timeStamp; }, { passive: false });
  addEventListener('keydown', (e) => { if (/INPUT/.test(e.target.tagName) || $('hud').hidden) return; const k = e.key.toLowerCase(); if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); if (key[k]) return; key[k] = 1; if (k === ' ' || k === 'j') press(true); else if (k === 'e') eat(); else if (k === 'r' || k === 'k') useSkill(); else if (k === 'b' || k === 'q') $('craft').hidden ? openCraft() : closeCraft(); else if (k === 'escape') { if (G.build) setBuild(''); else if (!$('craft').hidden) closeCraft(); else menu(); } else if (k >= '1' && k <= '6') ask(['say', k - 1]); });
  addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); key[k] = 0; if (k === ' ' || k === 'j') press(false); }); addEventListener('blur', () => { for (const k in key) key[k] = 0; press(false); });
  const useSkill = () => ask(['skill']);
  const eat = () => { if (G.build) { setBuild(''); return; } ask(['eat', '']); };
  function setBuild(k) { G.build = k; const b = $('b-eat'); b.textContent = ''; if (k) { b.textContent = '取消'; b.setAttribute('aria-label', '取消擺放'); } else { b.append(pic(A.I.eat)); b.append('吃喝'); b.setAttribute('aria-label', '吃喝'); } G.lab = null; }
  $('b-eat').onclick = eat; $('b-skill').onclick = useSkill; $('goal').onclick = () => { const q = G.goal; if (!q || !q.make) return; const D = Z.MAKE[q.make]; if (D.t) ask(['make', q.make]); else { closeCraft(); setBuild(q.make); SND.play('ok'); } }; $('b-make').append(pic(A.I.make), '製作'); $('b-make').onclick = () => { openCraft(); }; $('b-chat').append(pic(A.I.chat), '喊話'); $('b-chat').onclick = () => { const t = $('talk'); t.hidden = !t.hidden; SND.play('tap'); };
  TALK.forEach((t, i) => { const b = el('button', 'btn', t); b.onclick = () => { ask(['say', i]); $('talk').hidden = true; }; $('talk').append(b); }); $('mini').onclick = () => $('mini').classList.toggle('big'); setBuild('');

  /* ================= 製作面板、選單 ================= */
  let tab = 'm'; const TABS = [['m', '工具'], ['s', '建築'], ['f', '食物']], GN = { home: '村落', war: '防禦' };
  const ORDER = ['axe', 'fire', 'spear', 'hut', 'rain', 'totem', 'pick', 'coat', 'tent', 'wall', 'bow', 'torch', 'trap', 'stones', 'farm', 'coop', 'tower', 'well', 'shield', 'barn', 'kiln', 'house', 'bwall', 'sling', 'helm', 'forge', 'sword', 'armor', 'brazier', 'baxe', 'cwall', 'temple', 'basket', 'road'];
  const own = (S, k) => (Z.MAKE[k].t ? S.tech[k] : S.did[k]);
  function todo(S) { // 現在最建議做的：先完成升級條件，條件齊了就蓋地標
    const A1 = Z.AGE[S.age], need = A1.need.filter((x) => Z.MAKE[x] && !own(S, x)); if (A1.mark && Z.open(S, A1.mark)) return A1.mark;
    const easy = need.find((k) => Z.can(S, k, G.me)) || need.find((k) => !(Z.MAKE[k].c.hide > S.inv.hide)); if (easy) return easy; return ORDER.find((k) => Z.MAKE[k].g !== 'mark' && Z.open(S, k) && !own(S, k) && !(Z.MAKE[k].c.hide > S.inv.hide)) || need[0];
  }
  const needText = (x) => (x.slice(0, 3) === 'day' ? '撐到第 ' + x.slice(3) + ' 天' : Z.MAKE[x].n);
  function openCraft() { if (!G.me || !Z.upright(G.me)) return; if (!$('craft').hidden) return closeCraft(); SND.play('open'); setBuild(''); $('craft').hidden = false; $('talk').hidden = true; const b0 = todo(G.R.S); if (b0) tab = Z.MAKE[b0].t ? 'm' : 's'; drawCraft(); } const closeCraft = () => { if (!$('craft').hidden) SND.play('close'); $('craft').hidden = true; }; $('b-close').onclick = closeCraft;
  const costRow = (S, k) => { const c = el('div', 'cost'), n = Z.cost(k, G.me); Object.keys(n).forEach((q) => { const s = el('span', S.inv[q] < n[q] ? 'no' : 'ok'); s.append(pic(A.I[q]), Z.ITEM[q] + ' ' + S.inv[q] + '/' + n[q]); c.append(s); }); return c; };
  const begin = (k) => { if (Z.MAKE[k].t) ask(['make', k]); else { closeCraft(); setBuild(k); SND.play('ok'); } };
  function drawCraft() {
    const S = G.R.S, box = $('list'), top = box.scrollTop, tb = $('tabs'); tb.textContent = ''; TABS.forEach(([k, n]) => { const b = el('button', '', n); b.setAttribute('aria-pressed', String(k === tab)); b.onclick = () => { tab = k; SND.play('tab'); drawCraft(); $('list').scrollTop = 0; }; tb.append(b); }); box.textContent = '';
    if (tab === 'f') { let n = 0; Object.keys(Z.FOOD).forEach((k) => { if (!S.inv[k]) return; n++; const [a, w, h] = Z.FOOD[k], d = el('div', 'it'), m = el('div'); d.append(pic(A.I[k])); m.append(el('h3', '', Z.ITEM[k] + ' × ' + S.inv[k]), el('p', '', [a ? '飽 +' + a : '', w ? '水 +' + w : '', h ? '血 ' + (h > 0 ? '+' : '') + h : ''].filter(Boolean).join('　') + (k === 'meat' || k === 'fish' ? '，烤過更好' : ''))); const b = el('button', 'btn', k === 'water' ? '喝' : '吃'); b.onclick = () => ask(['eat', k]); d.append(m, b); box.append(d); }); if (!n) box.append(el('p', '', '還沒有食物。白天去採莓果、椰子，或打野雞和螃蟹。')); }
    else {
      const card = (k, cls) => { const D = Z.MAKE[k], d = el('div', 'it' + cls), m = el('div'); d.append(pic(A.icon(k))); m.append(el('h3', '', D.n + (D.at === S.age && D.at > 0 && !own(S, k) ? '（新）' : '')), el('p', '', D.d), costRow(S, k)); const b = el('button', 'btn hot', D.t ? '做' : '蓋'); b.disabled = !Z.can(S, k, G.me); b.onclick = () => begin(k); d.append(m, b); return d; };
      const A1 = Z.AGE[S.age], best = todo(S), kind = tab === 'm' ? 't' : 's';
      if (A1.mark) { const k = A1.mark, site = S.st.some((q) => q.k === k), ready = Z.open(S, k), d = el('div', 'it age'), m = el('div'), c = el('div', 'chk'); d.append(pic(A.icon(k))); m.append(el('h3', '', '升級到' + Z.AGE[S.age + 1].n), el('p', '', site ? '地基打好了，大家一起按住「動手蓋」' : ready ? '條件齊了，可以蓋' + Z.MAKE[k].n + '（' + Z.MAKE[k].d + '）' : '達成下面的條件，就能蓋' + Z.MAKE[k].n)); if (!ready && !site) A1.need.forEach((x) => { const y = Z.met(S, x); c.append(el('span', y ? 'y' : '', (y ? '完成　' : '還沒　') + needText(x))); }); m.append(ready ? costRow(S, k) : c); d.append(m); if (ready) { const b = el('button', 'btn hot', '蓋'); b.disabled = !Z.can(S, k, G.me); b.onclick = () => begin(k); d.append(b); } box.append(d); }
      const L = Object.keys(Z.MAKE).filter((k) => Z.MAKE[k][kind] && Z.MAKE[k].g !== 'mark' && Z.open(S, k) && !(Z.MAKE[k].t && S.tech[k]) && k !== best); const rank = (k) => (Z.can(S, k, G.me) ? 0 : 2) + (own(S, k) ? 1 : 0) - Z.MAKE[k].at * 0.1; L.sort((a, b) => rank(a) - rank(b));
      if (best && Z.MAKE[best][kind] && Z.MAKE[best].g !== 'mark') { box.append(el('p', 'sec', '建議先做這個')); box.append(card(best, ' top')); }
      if (kind === 't') { if (L.length) box.append(el('p', 'sec', '也可以做')); L.forEach((k) => box.append(card(k, ''))); const have = ORDER.filter((k) => Z.MAKE[k].t && S.tech[k]); if (have.length) box.append(el('div', 'it lock', '已經有：' + have.map((k) => Z.MAKE[k].n).join('、'))); }
      else ['home', 'war'].forEach((q) => { const M1 = L.filter((k) => Z.MAKE[k].g === q); if (M1.length) box.append(el('p', 'sec', GN[q])); M1.forEach((k) => box.append(card(k, ''))); });
    } box.scrollTop = top;
  }
  const HOW = ['左邊拖曳移動。右邊大按鈕會自動變成採集、攻擊、喝水、添柴或救人，按住就會一直做。', '畫面上方的提示會告訴你下一步，黃色箭頭會帶路。提示變成橘色時，點一下就能製作。', '四條狀態：血沒了會倒地，飽和水用「吃喝」補，暖要靠營火。', '背包和工具全隊共用，一個人做好，大家都能用。', '每個時代有一座地標。達成條件、蓋好地標，就會進入下一個時代，學會更多東西。', '野外的狗狗，餵 2 個生肉就會跟著你，幫你打野獸。', '每個人都有大招，按下去之後要等一下才能再用。', '隊友倒地時，站到旁邊按住「救人」。來不及救，天亮會醒過來。全員倒下就結束。'];
  function menu() {
    const v = $('v-menu'); v.textContent = ''; const S = G.R.S; v.append(el('h2', '', G.role === 'solo' ? '選單' : '房間 ' + NET.code)); const bt = (t, f, c) => { const b = el('button', 'btn' + (c || ''), t); b.onclick = () => { SND.play('tap'); f(b); }; v.append(b); return b; }; bt('回到遊戲', () => { $('veil').hidden = true; }, ' hot');
    if (G.role !== 'solo') { bt('傳邀請連結給朋友', invite); const L = G.role === 'host' ? [...NET.links.values()] : NET.host_ ? [NET.host_] : []; if (L.length) v.append(el('p', 'small', L.every((q) => q.p2p) ? '連線方式：手機直連' : '連線方式：經由中繼站，反應會慢一點')); }
    bt(S.pz ? '繼續遊戲' : '全隊暫停', () => { ask(['pause']); SND.play('pause'); $('veil').hidden = true; }); const sw = (t, k) => bt(t + (SND.opt[k] ? '：開' : '：關'), (b) => { SND.set(k, !SND.opt[k]); b.textContent = t + (SND.opt[k] ? '：開' : '：關'); }); const rw = el('div', 'row'); v.append(rw); rw.append(sw('音樂', 'm'), sw('音效', 's')); bt('箭頭帶路：' + (store.get('noarrow', 0) ? '關' : '開'), (b) => { store.set('noarrow', store.get('noarrow', 0) ? 0 : 1); b.textContent = '箭頭帶路：' + (store.get('noarrow', 0) ? '關' : '開'); }); bt('拆掉面前的建築', () => { ask(['raze']); $('veil').hidden = true; });
    const h = el('div', 'how small'); HOW.forEach((t) => h.append(el('p', '', t))); v.append(h); bt(G.role === 'join' ? '離開房間' : '存檔並離開', leave); $('v-end').hidden = true; v.hidden = false; $('veil').hidden = false;
  }
  $('b-menu').onclick = () => { SND.play('open'); menu(); };

  /* ================= 抬頭資訊 ================= */
  const BAR = [['hp', '#e23b4a', '血'], ['fo', '#e08a3c', '飽'], ['wa', '#4fb0e0', '水'], ['te', '#f2b63c', '暖']]; BAR.forEach(([k, c, n]) => { const d = el('div'), i = el('i'), b = el('b'); d.id = 'bar-' + k; b.style.setProperty('--c', c); i.append(b); d.append(el('span', '', n), i); $('bars').append(d); });
  function miniBase(M) { const c = A.cv(N, N), g = c.getContext('2d'), C = ['#1d6a8f', '#46adb5', '#efdba3', '#83bf5a', '#4f8f45', '#a3a08f', '#3f93c4']; for (let k = 0; k < N * N; k++) { g.fillStyle = M.n[k] === 1 && M.t[k] === 4 ? '#3f7a3b' : C[M.t[k]]; g.fillRect(k % N, Math.floor(k / N), 1, 1); } return c; }
  /* 從腳下往外走一遍，箭頭只指向真的走得到的東西 */
  function reach() {
    const c = G.seek.reach, t = performance.now(), P = G.me, R = G.R; if (c && t - c.t < 900) return c.D; const D = c ? c.D : new Int16Array(N * N), Q = [Math.floor(P.y) * N + Math.floor(P.x)]; D.fill(-1); D[Q[0]] = 0;
    for (let i = 0; i < Q.length && D[Q[i]] < 70; i++) for (const d of [1, -1, N, -N]) { const j = Q[i] + d; if (D[j] !== -1) continue; D[j] = -2; if (Z.blocked(R, j % N, Math.floor(j / N), false)) continue; D[j] = D[Q[i]] + 1; Q.push(j); }
    G.seek.reach = { t, D }; return D;
  }
  const walk = (D, k) => { let b = 1e9; for (const d of [0, 1, -1, N, -N]) { const v = D[k + d]; if (v >= 0 && v < b) b = v; } return b; };
  /* 找最近的東西，給箭頭用；每半秒重找一次 */
  function near(what) {
    const c = G.seek[what], t = performance.now(), P = G.me, R = G.R, S = R.S; if (c && t - c.t < 500) return c.p; let ok, p = null, bd = 1e9;
    if (what === 'fire' || what === 'rain') S.st.forEach((q) => { if (what === 'fire' ? !Z.isFire(q) : !((q.k === 'rain' || q.k === 'well') && q.f >= 1)) return; const d = Math.hypot(q.x + 0.5 - P.x, q.y + 0.5 - P.y); if (d < bd) { bd = d; p = { x: q.x + 0.5, y: q.y + 0.5 }; } });
    else if (what === 'game') S.mob.forEach((m) => { if (!Z.MOB[m.k].calm) return; const d = Math.hypot(m.x - P.x, m.y - P.y); if (d < bd) { bd = d; p = { x: m.x, y: m.y }; } });
    else { if (what === 'pond') ok = (k) => R.M.t[k] === Z.POND; else { const L = { wood: S.tech.axe ? [1, 5, 6] : [5, 6], stone: S.tech.pick ? [4, 7] : [7], seed: [8], clay: [9], copper: [10], food: [2, 3] }[what] || []; ok = (k) => { const id = Z.nodeAt(R, k); return id && L.includes(id) && !Z.empty(R, k); }; }
      const D = reach(); for (let k = N; k < N * N - N; k++) { const d = walk(D, k) + Math.hypot((k % N) + 0.5 - P.x, Math.floor(k / N) + 0.5 - P.y) * 0.1; if (d < bd && ok(k)) { bd = d; p = { x: (k % N) + 0.5, y: Math.floor(k / N) + 0.5 }; } } }
    G.seek[what] = { t, p }; return p;
  }
  /* 現在最該做的一件事：ic 圖示、t 說明、at 箭頭指向、hand 手指指向、make 點一下就做、warn 緊急 */
  function guide(S) {
    const P = G.me, I = S.inv, U = G.tut, fire = S.st.filter(Z.isFire), site = S.st.find((q) => q.p < 1), night = Z.isNight(S), learn = S.day === 1 && !store.get('tut', 0), T1 = G.T;
    if (P.dead) return { ic: 'hp', t: '你昏過去了，天亮會在營地醒來' }; if (P.dn > 0) return { ic: 'hp', t: '等隊友來救你，還有 ' + Math.ceil(P.dn) + ' 秒', warn: 1 };
    const hurt1 = S.pl.find((q) => q !== P && q.on && q.dn > 0); if (hurt1) return { ic: 'hp', t: '去救' + hurt1.n + '，站到旁邊按住「救人」', at: hurt1, warn: 1, hand: T1 && T1.k === 'rev' ? 'act' : '' };
    if (G.build) return { ic: G.build, t: Z.MAKE[G.build].wet ? '走到海邊淺灘，按「放下」' : Z.MAKE[G.build].g === 'mark' ? '在營地旁選個好位置，按「放下」' : '走到空地，按「放下」', hand: learn ? 'act' : '' };
    if (P.wa < 24) return I.water || I.coco ? { ic: 'wa', t: '口渴了，按「吃喝」', hand: 'eat', warn: 1 } : { ic: 'wa', t: '口渴了，跟著箭頭去喝水', at: near('rain') || near('pond'), warn: 1 };
    if (P.fo < 24) return Object.keys(Z.FOOD).some((k) => k !== 'water' && I[k]) ? { ic: 'fo', t: '餓了，按「吃喝」', hand: 'eat', warn: 1 } : { ic: 'fo', t: '餓了，跟著箭頭去找食物', at: near('food') || near('game'), warn: 1 };
    if (P.te < 28 && fire.length) return { ic: 'te', t: fire.some(Z.lit) ? '好冷，回到營火旁邊' : '好冷，回去添柴生火', at: near('fire'), warn: 1 };
    if (fire.length && (night || S.t > Z.DAY - 18)) { const f = near('fire'), d = f ? Math.hypot(f.x - P.x, f.y - P.y) : 0, low = fire.every((q) => q.k !== 'brazier' && q.f < 30); return low ? { ic: 'te', t: I.wood ? '營火快熄了，快去添柴' : '營火快熄了，先去找木頭', at: I.wood ? f : near('wood'), warn: 1 } : { ic: 'fire', t: d > 6 ? '天黑了，回到營火旁邊' : learn ? '野獸來了就靠近按住大按鈕，看到驚嘆號快退開' : '守住營火，等到天亮', at: d > 6 ? f : null }; }
    if (learn && U.mv < 2.2 && !S.tech.axe) return { ic: 'hand', t: '拖曳左邊的搖桿，走走看', hand: 'stick' };
    if (learn && !U.got && !S.tech.axe && !Z.can(S, 'axe', P)) return { ic: 'wood', t: T1 && T1.k === 'nd' ? '按住右邊的大按鈕，撿起來' : '走到黃色箭頭那裡', at: near('wood'), hand: T1 && T1.k === 'nd' ? 'act' : '' };
    if (learn && S.did.fire && !U.sk && !P.sk) return { ic: 'sk' + P.c, t: '試試你的大招「' + ROLE[P.c].s + '」', hand: 'skill' };
    if (learn && S.did.fire && !U.ate && (I.coco || I.berry || I.water)) return { ic: 'eat', t: '會餓也會渴，按「吃喝」補充', hand: 'eat' };
    if (site) { const d = Math.hypot(site.x + 0.5 - P.x, site.y + 0.5 - P.y); return { ic: site.k, t: (d > 2 ? '一起去蓋' : '按住大按鈕，蓋') + Z.MAKE[site.k].n + '　' + Math.round(site.p * 100) + '%', at: d > 1.6 ? { x: site.x + 0.5, y: site.y + 0.5 } : null, hand: learn && d <= 1.6 ? 'act' : '' }; }
    const k = todo(S); if (!k) { const A1 = Z.AGE[S.age], w = A1.need.find((x) => !Z.met(S, x)); return w ? { ic: 'age', t: needText(w) + '，就能蓋' + Z.MAKE[A1.mark].n } : null; } const D = Z.MAKE[k], c = Z.cost(k, P), miss = Object.keys(c).find((m) => I[m] < c[m]);
    if (!miss) return { ic: k, t: '材料夠了，點這裡' + (D.t ? '做' : '蓋') + D.n, make: k, hand: learn ? 'goal' : '' };
    return { ic: k, t: (k === 'fire' ? '天黑前要蓋好' : D.g === 'mark' ? '收集材料，蓋' : D.t ? '下一步：做' : '下一步：蓋') + D.n, need: k, at: miss === 'hide' ? null : near(miss), sub: miss === 'hide' ? '晚上的野獸會掉獸皮' : '' };
  }
  let hudAt = 0;
  function hud(force) {
    const now = performance.now(); if (!force && now - hudAt < 160) return; hudAt = now; const R = G.R, S = R.S, P = G.me; if (!P) return;
    BAR.forEach(([k]) => { const d = $('bar-' + k); d.lastChild.firstChild.style.width = Math.max(0, Math.min(100, P[k])) + '%'; d.classList.toggle('low', P[k] < 25); });
    $('dayn').textContent = '第 ' + S.day + ' 天'; $('clock').firstElementChild.style.left = Math.min(100, (S.t / Z.LEN) * 100) + '%'; const w = Z.weather(S); $('agen').textContent = Z.AGE[S.age].n; $('wxn').textContent = S.pz ? '　' + S.pz + '按了暫停' : w === 2 ? '　暴風雨' : w === 1 ? '　下雨' : '';
    const mates = $('mates'), L = S.pl.filter((q) => q !== P && q.on), sig = L.map((q) => q.id + q.n).join(); if (mates.dataset.s !== sig) { mates.dataset.s = sig; mates.textContent = ''; L.forEach((q) => { const d = el('div'), i = el('i'); i.append(el('b')); d.append(i, el('span', '', q.n)); d.lastChild.style.color = ['#ffb19c', '#ffc2cf', '#a9dcf5', '#ffe9a0'][q.c]; mates.append(d); }); } L.forEach((q, i) => { mates.children[i].firstChild.firstChild.style.width = Math.max(0, q.hp) + '%'; });
    const q0 = (G.goal = $('intro').hidden ? guide(S) : null), gl = $('goal'), sig0 = q0 ? [q0.ic, q0.t, q0.make, q0.warn, q0.need ? Object.keys(Z.cost(q0.need, P)).map((m) => S.inv[m]).join() : ''].join() : '';
    if (gl.dataset.s !== sig0) { const was = gl.dataset.k; gl.dataset.s = sig0; gl.hidden = !q0; gl.textContent = ''; if (q0) { gl.append(pic(A.icon(q0.ic)), el('span', '', q0.t)); if (q0.need) gl.append(costRow(S, q0.need)); if (q0.sub) gl.append(el('span', 'cost', q0.sub)); gl.className = (q0.make ? 'go' : '') + (q0.warn ? ' warn' : ''); const kk = (q0.make || q0.need || '') + (q0.make ? '!' : '') + q0.ic; if (was !== undefined && was !== kk && !q0.warn) SND.play(q0.make ? 'step' : 'aim'); gl.dataset.k = kk; } }
    const hd = $('hand'), h1 = q0 && $('craft').hidden && $('veil').hidden ? q0.hand : ''; hd.hidden = !h1; if (h1) { const b = { stick, act, goal: gl, skill: $('b-skill'), eat: $('b-eat') }[h1].getBoundingClientRect(); if (joy.id !== null && h1 === 'stick') hd.hidden = true; hd.classList.toggle('drag', h1 === 'stick'); hd.style.left = b.left + b.width * 0.5 - 14 + 'px'; hd.style.top = b.top + b.height * (h1 === 'goal' ? 0.75 : 0.55) + 'px'; }
    const sk = $('b-skill'), cd = Math.ceil(P.sk || 0); if (sk.dataset.c !== P.c + ',' + cd) { if (cd === 0 && sk.dataset.c && !sk.dataset.c.endsWith(',0') && sk.dataset.c[0] === String(P.c)) SND.play('ready'); sk.dataset.c = P.c + ',' + cd; sk.textContent = ''; sk.append(pic(A.I['sk' + P.c]), ROLE[P.c].s); sk.setAttribute('aria-label', '大招 ' + ROLE[P.c].s); sk.classList.toggle('up', !cd); if (cd) { const i = el('i'); i.style.height = (cd / ROLE[P.c].cd) * 100 + '%'; sk.append(i, el('b', '', String(cd))); } }
    [['fo', 'hungry', '飽是 0 會一直扣血，記得吃東西'], ['wa', 'thirsty', '水是 0 會一直扣血，去池塘或用「吃喝」'], ['te', 'cold', '暖是 0 會一直扣血，營火旁邊最暖']].forEach(([a, b, c]) => { const lo = P[a] < 25 && Z.upright(P); if (lo && !G['lo' + a]) { SND.play(b); tip(b, c); } G['lo' + a] = lo; });
    if (G.inv) { // 最下面一排：材料各自列出，食物和水合成兩格
      G.inv = 0; const b = $('bag'); b.textContent = ''; const chip = (ic, n, keys, full) => { const s = el('span'); s.append(pic(A.I[ic]), String(n)); s.dataset.k = ' ' + keys.join(' ') + ' '; if (full) s.style.color = '#ffd98a'; b.append(s); };
      ['wood', 'stone', 'hide', 'seed', 'clay', 'copper'].forEach((k) => { if (S.inv[k] || k === 'wood' || k === 'stone') chip(k, S.inv[k], [k], S.inv[k] >= Z.cap(S)); });
      const F = Object.keys(Z.FOOD).filter((k) => k !== 'water' && k !== 'coco'), n = F.reduce((q, k) => q + S.inv[k], 0), top = F.filter((k) => S.inv[k]).sort((q, z) => S.inv[z] - S.inv[q])[0]; if (n) chip(top, n, F); const w1 = S.inv.water + S.inv.coco; if (w1) chip(S.inv.water ? 'water' : 'coco', w1, ['water', 'coco']);
      if (!$('craft').hidden) drawCraft(); }
    if (!$('craft').hidden && !Z.upright(P)) closeCraft();
    const T1 = Z.target(R, P); G.T = T1; if (G.build && T1 && T1.k === 'rev') setBuild(''); G.tool = !T1 ? '' : T1.k === 'mob' ? (S.tech.bow && T1.d > 2.2 ? 'bow' : S.tech.sword ? 'sword' : S.tech.spear ? 'spear' : S.tech.axe ? 'axe' : '') : T1.k === 'nd' && T1.id === 1 && S.tech.axe ? (S.tech.baxe ? 'baxe' : 'axe') : T1.k === 'nd' && (T1.id === 4 || T1.id === 10) && S.tech.pick ? (S.tech.baxe ? 'baxe' : 'pick') : T1.k === 'st' && T1.o.p < 1 ? 'pick' : T1.k === 'fish' ? 'spear' : '';
    const lab = G.build ? '放下' : Z.verb(R, T1) || '行動'; if (lab !== G.lab) { G.lab = lab; act.textContent = lab; act.classList.toggle('dim', lab === '行動'); }
    const c = $('mini'), m = c.getContext('2d'); m.drawImage(G.miniBase, 0, 0); S.st.forEach((q) => { if (q.k === 'road') { m.fillStyle = '#d2d0c4'; m.fillRect(q.x, q.y, 1, 1); return; } const g1 = Z.MAKE[q.k].g, z = g1 === 'mark' ? 4 : Z.isFire(q) || Z.ROOF[q.k] ? 3 : 2; m.fillStyle = g1 === 'mark' ? '#ffc94a' : Z.isFire(q) ? '#e8472b' : g1 === 'war' ? '#7a4d2c' : '#ffd98a'; m.fillRect(q.x - (z >> 1), q.y - (z >> 1), z, z); }); S.mob.forEach((q) => { if (!Z.MOB[q.k].calm) { m.fillStyle = '#d8324a'; m.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 1, 3, 3); } else if (q.k === 'dog' && !q.own) { m.fillStyle = '#fff0d8'; m.fillRect(Math.round(q.x), Math.round(q.y), 2, 2); } }); S.pl.forEach((q) => { if (!q.on || q.dead) return; m.fillStyle = '#2b1c22'; m.fillRect(Math.round(q.x) - 3, Math.round(q.y) - 3, 6, 6); m.fillStyle = q === P ? '#ffffff' : COL[q.c]; m.fillRect(Math.round(q.x) - 2, Math.round(q.y) - 2, 4, 4); });
  }

  /* ================= 畫面 ================= */
  const cw = $('world'), co = $('over'), g = cw.getContext('2d'), o = co.getContext('2d'), dk = A.cv(8, 8), dg = dk.getContext('2d'); let W, H, K, D, vw, vh;
  function size() { W = innerWidth; H = innerHeight; D = Math.min(3, devicePixelRatio || 1); K = Math.max(2, Math.round((Math.min(W, H, 760) * D) / (11.5 * T))); vw = Math.ceil((W * D) / K); vh = Math.ceil((H * D) / K); cw.width = dk.width = vw; cw.height = dk.height = vh; cw.style.width = (vw * K) / D + 'px'; cw.style.height = (vh * K) / D + 'px'; co.width = W * D; co.height = H * D; co.style.width = W + 'px'; co.style.height = H + 'px'; G.cam = null; }
  addEventListener('resize', size); size();
  const p = A.pen(g), FONT = 'Isle,"Noto Sans TC","PingFang TC",sans-serif';
  const label = (t, x, y, c, s, al) => { o.font = (s || 15) + 'px ' + FONT; o.textAlign = al || 'center'; o.lineJoin = 'round'; o.lineWidth = 5; o.strokeStyle = '#2b1c22'; o.strokeText(t, x, y); o.fillStyle = c; o.fillText(t, x, y); };
  const shadow = (x, y, r) => { g.fillStyle = '#2b1c2240'; g.fillRect(x - r, y - 1, r * 2, 3); g.fillRect(x - r + 1, y - 2, r * 2 - 2, 5); };
  const flip = (s, x, y, f) => { if (f < 0) { g.save(); g.translate(x + s.width, y); g.scale(-1, 1); g.drawImage(s, 0, 0); g.restore(); } else g.drawImage(s, x, y); };
  let prev = performance.now();
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.1, (now - prev) / 1000); prev = now; const t = now / 1000;
    if (!G.R) { o.clearRect(0, 0, co.width, co.height); title(t); SND.ambient({ coast: 0.6, home: 1 }); return; } move(dt); hud(); draw(t, dt); noise1(dt, now);
  }
  let calmT = 0;
  function noise1(dt, now) { // 依情況決定配樂、環境聲、腳步聲、野獸叫聲
    const S = G.R.S, P = G.me; let coast = 0, fire = 0; if (!P) return; for (let a = 0; a < 8; a++) { const x = Math.floor(P.x + Math.cos(a * 0.785) * 5), y = Math.floor(P.y + Math.sin(a * 0.785) * 5); if (x >= 0 && y >= 0 && x < N && y < N && G.R.M.t[y * N + x] < 2) coast += 0.125; }
    S.st.forEach((q) => { if (Z.isFire(q) && q.f > 0) fire = Math.max(fire, 1 - Math.hypot(q.x + 0.5 - P.x, q.y + 0.5 - P.y) / 6); }); const night = Z.isNight(S); let foe = 0, big = 0;
    S.mob.forEach((m) => { const D1 = Z.MOB[m.k], d = Math.hypot(m.x - P.x, m.y - P.y); if (!D1.calm && m.md !== 2) { if (D1.cost > 4 && d < 22) big = 1; if (d < (night ? 12 : 7)) foe = 1; } if (d < 9 && m.at !== 3 && Math.random() < dt * (m.k === 'dog' ? 0.045 : D1.calm ? 0.07 : 0.1)) snd(m.k + '_cry', m.x, m.y, 0.7); if (m.k === 'mammoth' && m.mv && d < 11) { m.sT = (m.sT || 0) - dt; if (m.sT <= 0) { m.sT = 0.62; snd('stomp', m.x, m.y); if (d < 6) quake(1.6); } } });
    if (foe || big) calmT = now + 4000; const war = now < calmT; SND.music(S.ph === 'end' ? 'end' : big ? 'boss' : war ? 'fight' : night ? 'night' : 'day' + (((S.day - 1) % 3) + 1));
    SND.ambient({ coast, night, rain: Z.weather(S), fire: Math.max(0, fire), weak: P.hp < 28 && Z.upright(P) });
    S.pl.forEach((q) => { if (!q.on || q.dn || q.dead) return; const lx = q.lx === undefined ? q.rx : q.lx, ly = q.ly === undefined ? q.ry : q.ly, d = Math.hypot(q.rx - lx, q.ry - ly); q.lx = q.rx; q.ly = q.ry; if (!d || d > 1) return; q.fs = (q.fs || 0) + d; if (q === P) G.tut.mv += d; if (q.fs < 0.85) return; q.fs = 0; const k = Math.floor(q.ry) * N + Math.floor(q.rx), t = G.R.M.t[k], w = G.R.grid.get(k); snd(w && w.k === 'road' ? 'f_rock' : w && Z.MAKE[w.k].solid === 2 ? 'hop' : t === Z.WET ? 'f_water' : t === Z.SAND ? 'f_sand' : t === Z.ROCKY ? 'f_rock' : 'f_grass', q.rx, q.ry, q === P ? 1 : 0.5); if (t === Z.WET) bits(q.rx, q.ry, 3, ['#d5f2ff'], 1); else if (t === Z.SAND) bits(q.rx, q.ry, 2, ['#f6e7b8'], 0.8); });
    if (S.pl.some((q) => q.dn > 0 && q.rv > 0) && now - (G.rvT || 0) > 230) { G.rvT = now; SND.play('revive'); }
  }
  function title(t) {
    const box = document.querySelector('.box:not([hidden])').getBoundingClientRect(), top = Math.round((Math.max(H * 0.12, Math.min(H * 0.86, box.top)) * D) / K) + 8; g.setTransform(1, 0, 0, 1, 0, 0); p.r(0, 0, vw, vh, '#efcf94'); A.poster(g, vw, Math.max(top, 60) + 6, calm ? 0 : t);
    const cx = Math.round(vw / 2), y = Math.max(top, 60) - 20, pl = [[-40, 2, 2, 1], [-22, -7, 2, 1], [22, -7, 2, -1], [40, 2, 2, -1]]; g.drawImage(A.S.palm[0], cx - 78, y - 46); flip(A.S.palm[1], cx + 42, y - 50, -1); p.e(cx, y + 5, 26, 6, '#ffe3a3'); shadow(cx, y + 6, 8);
    pl.forEach(([x, dy, v, f], i) => { shadow(cx + x, y + dy + 3, 6); flip(A.S.man[i][v][0], cx + x - 9, y + dy - 19 - (calm ? 0 : Math.floor(t * 2 + i * 0.5) % 2), f); }); g.drawImage(A.S.fire, cx - 10, y - 6); g.drawImage(A.S.flame[calm ? 0 : Math.floor(t * 9) % 4], cx - 8, y - 16);
  }
  function move(dt) {
    const R = G.R, P = G.me; if (!P) return; const S = R.S; let x = joy.x, y = joy.y; x += (key.d || key.arrowright ? 1 : 0) - (key.a || key.arrowleft ? 1 : 0); y += (key.s || key.arrowdown ? 1 : 0) - (key.w || key.arrowup ? 1 : 0);
    let l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; l = 1; } P.mv = 0; if (l < 0.18 || !Z.upright(P) || S.pz || S.ph !== 'play') return;
    let v = 4.15 * Math.max(0.5, l); const k = R.M.t[Math.floor(P.y) * N + Math.floor(P.x)]; if (k === Z.WET) v *= 0.62; const wl = R.grid.get(Math.floor(P.y) * N + Math.floor(P.x)); if (wl && Z.MAKE[wl.k].solid === 2) v *= 0.6; else if (wl && wl.k === 'road') v *= 1.35; if (P.fo <= 0 || P.wa <= 0) v *= 0.85; P.mv = 1; P.d = Math.abs(x) > Math.abs(y) * 1.05 ? (x < 0 ? 2 : 3) : y < 0 ? 1 : 0; Z.slide(R, P, (x / l) * v * dt, (y / l) * v * dt, 0.27);
  }
  function draw(t, dt) {
    const R = G.R, S = R.S, M = R.M, P = G.me, look = P && P.dead ? S.pl.find((q) => Z.upright(q)) || P : P || S.pl[0]; if (!look) return;
    const ease = 1 - Math.exp(-dt * 13); S.pl.concat(S.mob).forEach((q) => { if (q === P) { q.rx = q.x; q.ry = q.y; return; } if (q.rx === undefined || Math.hypot(q.x - q.rx, q.y - q.ry) > 3) { q.rx = q.x; q.ry = q.y; } else { q.rx += (q.x - q.rx) * ease; q.ry += (q.y - q.ry) * ease; } });
    const lim = N * T, tx = Math.max(0, Math.min(lim - vw, look.rx * T - vw / 2)), ty = Math.max(0, Math.min(lim - vh, look.ry * T - vh * (H > W ? 0.45 : 0.5))); if (!G.cam) G.cam = [tx, ty]; const ce = 1 - Math.exp(-dt * 12); G.cam[0] += (tx - G.cam[0]) * ce; G.cam[1] += (ty - G.cam[1]) * ce;
    G.quake = Math.max(0, (G.quake || 0) - dt * 16); const X = Math.round(G.cam[0] + (G.quake ? (Math.random() - 0.5) * G.quake : 0)), Y = Math.round(G.cam[1] + (G.quake ? (Math.random() - 0.5) * G.quake : 0)), night = Z.isNight(S), wx = Z.weather(S); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.fillStyle = '#1d6a8f'; g.fillRect(0, 0, vw, vh); g.drawImage(G.ground, X, Y, vw, vh, 0, 0, vw, vh); A.foam.forEach((f, i) => { g.globalAlpha = calm ? 0.5 : Math.max(0, 0.45 + 0.45 * Math.sin(t * 1.5 - i * 1.3)); g.drawImage(f, X, Y, vw, vh, 0, 0, vw, vh); }); g.globalAlpha = 1;
    const x0 = Math.max(0, Math.floor(X / T) - 2), x1 = Math.min(N - 1, Math.floor((X + vw) / T) + 2), y0 = Math.max(0, Math.floor(Y / T) - 1), y1 = Math.min(N - 1, Math.floor((Y + vh) / T) + 3), L = [], fr = Math.floor(t * 7);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * N + x, q = M.t[k], px = x * T - X, py = y * T - Y;
      if (q < 2 || q === 6) { const h = Z.hash(x, y, 4), f = (t * 0.35 + h * 7) % 1; if (h < 0.42 && f < 0.5) p.r(px + 2 + Math.floor(h * 20), py + 4 + Math.floor(h * 90) % 8, f < 0.25 ? 6 : 4, 1, q === 0 ? '#3b86ab' : '#a9e0de'); }
      const id = M.n[k]; if (!id || Z.NODE[id].age > S.age || (R.grid.has(k) && id !== 1)) continue; const off = S.nd[k] && S.nd[k][0] <= 0, sh = G.shake && G.shake.x === x && G.shake.y === y ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0;
      if (off && !Z.NODE[id].stay) { if (id === 1 && !R.grid.has(k)) g.drawImage(A.S.stump, px + 1, py + 3); continue; }
      if (id === 5) g.drawImage(A.S.twig, px - 1 + sh, py + 1); else if (id === 6) g.drawImage(A.S.drift, px - 2 + sh, py + 3); else if (id === 7) g.drawImage(A.S.pebble, px + sh, py + 3); else if (id === 8) g.drawImage(A.S.grain, px + sh, py - 3); else if (id === 9) g.drawImage(A.S.claylump, px - 1 + sh, py + 2); else L.push([y * T + 15, 0, id, px + sh, py, off, x, y, k]);
    }
    S.st.forEach((q) => { const px = q.x * T - X, py = q.y * T - Y; if (px < -56 || py < -40 || px > vw + 56 || py > vh + 72) return; if (q.k === 'trap') g.drawImage(A.S.trap, px - 1, py + 1); else if (q.k === 'road') g.drawImage(A.S.road[Math.floor(Z.hash(q.x, q.y, 6) * 4)], px, py); else if (q.k === 'farm') g.drawImage(A.S.farm[Math.min(4, Math.floor(q.f * 4))], px - 1, py - 1); else L.push([q.y * T + (Z.ROOF[q.k] ? 17 : 15), 1, q, px, py]); });
    S.mob.forEach((m) => L.push([m.ry * T + 3, 2, m])); S.pl.forEach((q) => { if (q.on && !q.dead) L.push([q.ry * T + 3, 3, q]); }); L.sort((a, b) => a[0] - b[0]);
    const mx = P ? P.rx * T - X : 0, my = P ? P.ry * T - Y : 0;
    for (const e of L) {
      if (e[1] === 0) {
        const [, , id, px, py, off, x, y] = e; if (id === 1 || id === 2) { shadow(px + 8, py + 13, 9); const s = id === 1 ? A.S.tree[Z.hash(x, y, 8) > 0.5 ? 1 : 0] : A.S.palm[off ? 1 : 0], hide = P && Math.abs(mx - px - 8) < 15 && my < py + 12 && my > py - 24; if (hide) g.globalAlpha = 0.5; g.drawImage(s, px + 8 - (id === 1 ? 17 : 19), py + 16 - s.height); g.globalAlpha = 1; }
        else if (id === 3) { shadow(px + 8, py + 13, 7); g.drawImage(A.S.bush[off ? 1 : 0], px - 2, py - 2); } else { shadow(px + 8, py + 13, 8); g.drawImage(id === 10 ? A.S.ore : A.S.rock[Z.hash(x, y, 8) > 0.5 ? 1 : 0], px - 3, py - 3); }
      } else if (e[1] === 1) {
        const [, , q, px, py] = e, D1 = Z.MAKE[q.k]; const pp = q.pop > 0; if (pp) { q.pop = Math.max(0, q.pop - dt * 3.2); const u = 1 - q.pop, k1 = 1 + Math.sin(u * 9) * 0.28 * (1 - u), k2 = u < 0.25 ? 0.4 + u * 2.4 : 2 - k1; g.save(); g.translate(px + 8, py + 16); g.scale(k1, k2); g.translate(-px - 8, -py - 16); }
        if (q.k === 'fire') { g.drawImage(A.S.fire, px - 2, py + 1); if (q.f > 0) { g.drawImage(A.S.flame[(fr + q.i) % 4], px, py - (q.f > 45 ? 9 : 6), 16, q.f > 45 ? 20 : 15); q.c.forEach((c, i) => g.drawImage(A.I[c[0]], px - 8 + i * 9, py - 12)); } p.r(px, py + 17, 16, 3, '#2b1c22'); p.r(px + 1, py + 18, Math.round(14 * Math.min(1, q.f / 100)), 1, q.f < 30 ? '#ff5a4a' : '#ffb03c'); }
        else if (q.k === 'rain') g.drawImage(A.S.rain[q.f >= 1 ? 1 : 0], px - 2, py - 9); else if (q.k === 'basket') g.drawImage(A.S.basket[q.f >= 1 ? 1 : 0], px - 2, py);
        else { const v = A.S[q.k], s = Array.isArray(v) ? v[q.f >= 1 ? 1 : 0] : v, w1 = s.width, h1 = s.height, bx = px + 8 - Math.round(w1 / 2) + (q.sh > 0 ? (Math.floor(t * 40) % 2 ? 1 : -1) : 0), by = py + (D1.solid === 2 ? 17 : 18) - h1; q.sh = Math.max(0, (q.sh || 0) - dt); if (w1 > 20) shadow(px + 8, py + 14, Math.round(w1 * 0.42));
          const hide = P && h1 > 30 && !Z.ROOF[q.k] && Math.abs(mx - px - 8) < w1 * 0.42 && my < py + 8 && my > by + 8;
          if (q.p < 1) { const cut1 = Math.round(h1 * (1 - q.p)); g.globalAlpha = 0.28; g.drawImage(s, bx, by); g.globalAlpha = 1; if (cut1 < h1) g.drawImage(s, 0, cut1, w1, h1 - cut1, bx, by + cut1, w1, h1 - cut1); [0, w1 - 2].forEach((d) => p.r(bx + d, by + Math.max(0, cut1 - 6), 2, h1 - Math.max(0, cut1 - 6), '#a9743f')); if (cut1 > 2 && cut1 < h1) p.r(bx, by + cut1 - 2, w1, 2, '#d8b082'); p.r(px - 10, py + 20, 36, 5, '#2b1c22'); p.r(px - 9, py + 21, Math.round(34 * q.p), 3, '#ffc94a'); }
          else { if (hide) g.globalAlpha = 0.5; g.drawImage(s, bx, by); g.globalAlpha = 1; } if (q.k === 'brazier') { g.drawImage(A.S.flame[(fr + q.i) % 4], px, by - 14); q.c.forEach((c, i) => g.drawImage(A.I[c[0]], px - 8 + i * 9, by - 20)); } if (q.k === 'forge' && !(q.p < 1) && !calm && Math.random() < dt * 5) G.bits.push({ x: q.x + 0.5 + (Math.random() - 0.5) * 0.4, y: q.y - 2.2, vx: 0.2, vy: -0.9, g: 0, c: '#8d8b80', l: 1.1, s: 3 }); }
        if (D1.fix && q.h < D1.hp - 1) { p.r(px, py - 13, 16, 3, '#2b1c22'); p.r(px + 1, py - 12, Math.max(1, Math.round((14 * q.h) / D1.hp)), 1, '#9ad16f'); } if (Z.YIELD[q.k] && q.k !== 'farm' && q.f >= 1) for (let i = 0; i < Math.floor(q.f); i++) p.r(px + i * 3, py + 17, 2, 2, Z.YIELD[q.k][0] === 'water' ? '#9fdcf7' : '#ffe27a'); if (q.k === 'farm' && q.f >= 1 && !calm) g.drawImage(A.I.yam, px, py - 12 - Math.round(Math.abs(Math.sin(t * 3)) * 3)); if (pp) g.restore();
      } else if (e[1] === 2) {
        const m = e[2], D1 = Z.MOB[m.k], s0 = m.k === 'dog' ? A.S.dogs[m.i % 4][m.at === 3 ? 2 : m.mv ? fr % 2 : 0] : A.S[m.k][m.mv ? fr % 2 : 0], s = m.fl > 0.07 ? A.flash(s0) : s0, px = Math.round(m.rx * T - X), py = Math.round(m.ry * T - Y) + 4; m.fl = Math.max(0, (m.fl || 0) - dt); m.h0 = Math.max(m.h0 || 0, m.h, D1.hp); shadow(px, py - 1, Math.round(s.width * 0.36)); const jx = m.fl > 0 ? (Math.floor(t * 40) % 2 ? 2 : -2) : m.at === 1 ? m.d * -2 : 0;
        flip(s, px - Math.round(s.width / 2) + jx, py - s.height + 1, m.d); if (m.k === 'dog') { const O = m.own && S.pl.find((z) => z.id === m.own); if (O) p.r(px + (m.d < 0 ? -4 : 2), py - 8, 3, 2, COL[O.c]); else if (P && !S.mob.some((z) => z.own === uid) && Math.hypot(m.x - P.x, m.y - P.y) < 6) g.drawImage(A.I.meat, px - 8, py - s.height - 17 - (calm ? 0 : Math.round(Math.abs(Math.sin(t * 3)) * 3))); if (m.at === 3) p.r(px + 2 + Math.floor(t * 2) % 3 * 2, py - 14 - Math.floor(t * 2) % 3 * 2, 3, 1, '#fff7e0'); } else if (m.at === 2) { for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; g.drawImage(A.S.star, Math.round(px + Math.cos(a) * 9 - 3), Math.round(py - s.height - 2 + Math.sin(a) * 3 - 3)); } } else if (m.at) { p.r(px - 1, py - s.height - 8, 3, 5, '#ff4a3a'); p.r(px - 1, py - s.height - 2, 3, 2, '#ff4a3a'); } if (m.h < m.h0 && !D1.calm) { const w = D1.cost > 4 ? 36 : 16; p.r(px - w / 2, py - s.height - 3, w, 3, '#2b1c22'); p.r(px - w / 2 + 1, py - s.height - 2, Math.max(1, Math.round(((w - 2) * m.h) / m.h0)), 1, '#ff5a4a'); }
      } else man(e[2], X, Y, t, dt);
    }
    if (G.build && P && Z.upright(P)) { const q = Z.spot(R, P, G.build), px = q.x * T - X, py = q.y * T - Y, s = A.icon(G.build), c = q.ok ? '#c8f08a' : '#ff6a5a'; g.globalAlpha = 0.65; g.drawImage(s, px + 8 - Math.round(s.width / 2), py + 16 - s.height); g.globalAlpha = 1; p.r(px, py, 16, 1, c); p.r(px, py + 15, 16, 1, c); p.r(px, py, 1, 16, c); p.r(px + 15, py, 1, 16, c); }
    else if (G.T && P && Z.upright(P)) { const q = G.T, r = q.k === 'mob' ? Math.round(Z.MOB[q.o.k].r * 16) + 4 : 9, ox = q.k === 'mob' ? q.o.rx : q.x, oy = q.k === 'mob' ? q.o.ry - 0.3 : q.y, px = Math.round(ox * T - X), py = Math.round(oy * T - Y), b = calm ? 0 : Math.floor(t * 3) % 2; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => { const x = px + a * (r + b), y = py + c * (r + b); p.r(a < 0 ? x : x - 3, y, 4, 1, '#fff7e0'); p.r(x, c < 0 ? y : y - 3, 1, 4, '#fff7e0'); }); }
    const Q = G.goal; if (Q && Q.at && P && !store_noarrow()) { const px = Math.round(Q.at.x * T - X), py = Math.round(Q.at.y * T - Y) - 25 - (calm ? 0 : Math.round(Math.abs(Math.sin(t * 4)) * 5)); g.drawImage(A.S.point, px - 8, py); }
    G.rings = G.rings.filter((q) => (q.l -= dt * 1.7) > 0); G.rings.forEach((q) => { const u = 1 - q.l, R1 = (q.r + (q.max - q.r) * (1 - (1 - u) ** 2)) * T, n = Math.ceil(R1 * 5); g.globalAlpha = Math.min(1, q.l * 2); g.fillStyle = q.c; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; g.fillRect(Math.round(q.x * T - X + Math.cos(a) * R1), Math.round(q.y * T - Y + Math.sin(a) * R1 * 0.72), 2, 2); } g.globalAlpha = 1; });
    G.bits = G.bits.filter((b) => (b.l -= dt) > 0); G.bits.forEach((b) => { b.x += b.vx * dt; b.y += b.vy * dt; if (b.g !== 0) b.vy += 9 * dt; p.r(Math.round(b.x * T - X), Math.round(b.y * T - Y), b.s || 2, b.s || 2, b.c); }); if (G.shake && (G.shake.l -= dt) <= 0) G.shake = null;
    if (!calm && S.st.some((q) => q.k === 'fire' && q.f > 0) && Math.random() < dt * 9) { const F = S.st.filter((q) => q.k === 'fire' && q.f > 0), q = F[Math.floor(Math.random() * F.length)]; G.bits.push({ x: q.x + 0.35 + Math.random() * 0.3, y: q.y, vx: (Math.random() - 0.5) * 0.5, vy: -1.3, g: 0, c: '#ffc04a', l: 0.8, s: 1 }); }

    const warm = S.t > Z.DAY - 40 && S.t < Z.DAY + 4 ? Math.sin(((S.t - Z.DAY + 40) / 44) * Math.PI) : S.t < 12 && S.day > 1 ? 1 - S.t / 12 : 0; if (warm > 0.02) { g.globalAlpha = warm * 0.26; g.fillStyle = '#f2762e'; g.fillRect(0, 0, vw, vh); g.globalAlpha = 1; }
    const k = S.t < Z.DAY - 22 ? 0 : S.t < Z.DAY + 6 ? (S.t - Z.DAY + 22) / 28 : S.t < Z.LEN - 9 ? 1 : (Z.LEN - S.t) / 9, dark = Math.max(k * 0.8, wx === 2 ? 0.34 : wx ? 0.16 : 0);
    if (dark > 0.02) {
      dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, vw, vh); dg.fillStyle = k > 0.3 ? '#141a45' : '#2a3554'; dg.globalAlpha = dark; dg.fillRect(0, 0, vw, vh); dg.globalCompositeOperation = 'destination-out'; const q = A.pen(dg), glow = (x, y, r) => { dg.globalAlpha = 0.3; q.e(x, y, r, r, '#000'); q.e(x, y, r * 0.8, r * 0.8, '#000'); dg.globalAlpha = 0.45; q.e(x, y, r * 0.6, r * 0.6, '#000'); q.e(x, y, r * 0.4, r * 0.4, '#000'); };
      S.st.forEach((f) => { if (f.k === 'forge' || f.k === 'temple' || f.k === 'kiln') { if (!(f.p < 1)) glow(f.x * T + 8 - X, f.y * T - Y, 40); return; } if (Z.isFire(f) && f.f > 0) glow(f.x * T + 8 - X, f.y * T + 6 - Y, (f.k === 'brazier' ? 88 : 66) + Math.min(20, f.f * 0.25) + (calm ? 0 : Math.round(Math.sin(t * 9 + f.i) * 1.5))); }); S.pl.forEach((f) => { if (f.on && !f.dead) glow(Math.round(f.rx * T - X), Math.round(f.ry * T - Y) - 8, S.tech.torch ? 62 : 34); }); g.drawImage(dk, 0, 0); dg.globalAlpha = 1;
      if (k > 0.4) S.mob.forEach((m) => { if (Z.MOB[m.k].calm) return; const s = A.S[m.k][0], px = Math.round(m.rx * T - X), py = Math.round(m.ry * T - Y) + 4 - s.height, ex = { wolf: [21, 8], boar: [23, 10], saber: [34, 9], mammoth: [52, 18] }[m.k]; p.r(px + (m.d < 0 ? s.width / 2 - ex[0] - 1 : ex[0] - s.width / 2), py + ex[1], 2, 1, '#ffdf4a'); });
    }
    if (wx) { const n = wx === 2 ? 90 : 50, sl = wx === 2 ? 5 : 2; for (let i = 0; i < n; i++) { const h = Z.hash(i, 1, 1), f = (t * (1.3 + h * 0.5) + h * 9) % 1, x = Math.round((Z.hash(i, 2, 1) * (vw + 60) - f * sl * 8 + vw) % (vw + 20)), y = Math.round(f * (vh + 20) - 10); p.l(x, y, x - sl / 2, y + 5, '#cfe8f7'); } if (wx === 2 && !calm && (t * 0.13) % 1 < 0.012) { g.fillStyle = '#ffffff66'; g.fillRect(0, 0, vw, vh); } }
    words(X, Y, t, dt);
  }
  let na = [0, 0]; const store_noarrow = () => { const t = performance.now(); if (t - na[0] > 800) na = [t, store.get('noarrow', 0)]; return na[1]; };
  const VIEW = [0, 1, 2, 2];
  function man(P, X, Y, t, dt) {
    const wl = G.R.grid.get(Math.floor(P.ry) * N + Math.floor(P.rx)), px = Math.round(P.rx * T - X), py = Math.round(P.ry * T - Y) - (wl && Z.MAKE[wl.k].solid === 2 ? 11 : 0); P.fl = Math.max(0, (P.fl || 0) - dt); const men = A.S.men[G.R.S.tech.armor ? 2 : G.R.S.tech.coat ? 1 : 0]; let s = men[P.c][VIEW[P.d]][P.mv && !P.dn ? 1 + (Math.floor(t * 8) % 2) : 0]; if (P.fl > 0.08) s = A.flash(s); shadow(px, py + 1, 6);
    if (P.dn > 0) { g.save(); g.translate(px, py - 4); g.rotate(-Math.PI / 2); g.drawImage(men[P.c][0][0], -9, -12); g.restore(); p.r(px - 10, py - 18, 20, 4, '#2b1c22'); p.r(px - 9, py - 17, Math.round(18 * (P.rv > 0 ? P.rv : P.dn / 45)), 2, P.rv > 0 ? '#9ad16f' : '#ff5a4a'); return; }
    const hold = P === G.me ? G.hold && !G.build : P.in && P.in.h, tl = P === G.me ? G.tool : P.tl; const sg0 = P.sg || 0, act1 = hold && (P !== G.me || G.T); P.sg = act1 ? (sg0 + dt / 0.45) % 1 : 0; const war = tl === 'spear' || tl === 'sword' || (tl === 'axe' && P === G.me && G.T && G.T.k === 'mob'); if (act1 && war && P.sg < sg0 + 1e-9 && (P.sg < sg0 || !sg0)) snd('swing', P.rx, P.ry, P === G.me ? 1 : 0.4); const f = P.d === 2 ? -1 : 1, tool = () => { if (!tl || !A.I[tl] || !hold) return; const a = tl === 'bow' ? 0 : P.sg < 0.5 ? -0.9 + P.sg * 3.6 : 0.9 - (P.sg - 0.5) * 3.6; g.save(); g.translate(px + (P.d < 2 ? 6 : f * 7), py - 5); g.scale(f, 1); g.rotate(a); g.drawImage(A.I[tl], -3, -13); g.restore(); };
    const jx = act1 && P.sg < 0.3 ? [0, 0, -2, 2][P.d] : 0, jy = act1 && P.sg < 0.3 ? [2, -2, 0, 0][P.d] : 0; if (P.d === 1) tool(); flip(s, px - 9 + jx, py - 21 + jy - (hold && !tl && P.sg > 0.5 ? 1 : 0), P.d === 2 ? -1 : 1); if (P.d !== 1) tool(); if (act1 && war && P.sg < 0.42) { const a = A.S.slash[Math.min(2, Math.floor(P.sg / 0.14))]; g.save(); g.translate(px + [0, 0, -7, 7][P.d], py - 9 + [8, -9, 0, 0][P.d]); g.rotate([Math.PI / 2, -Math.PI / 2, Math.PI, 0][P.d]); g.drawImage(a, -13, -13); g.restore(); }
  }
  function words(X, Y, t, dt) {
    o.setTransform(D, 0, 0, D, 0, 0); o.clearRect(0, 0, W, H); const S = G.R.S, c = K / D, sx = (x) => (x * T - X) * c, sy = (y) => (y * T - Y) * c;
    S.pl.forEach((q) => {
      if (!q.on || q.dead || q.rx === undefined) return; const x = sx(q.rx), y = sy(q.ry), mine = q === G.me; q.sayT = Math.max(0, (q.sayT || 0) - dt); const out = x < 14 || x > W - 14 || y < 60 || y > H - 20;
      if (!mine && out) { const cx = W / 2, cy = H * 0.47, a = Math.atan2(y - cy, x - cx), r = Math.min(Math.abs((W / 2 - 34) / (Math.cos(a) || 1e-6)), Math.abs((H * 0.26) / (Math.sin(a) || 1e-6))), ex = cx + Math.cos(a) * r, ey = Math.max(Math.min(232, H * 0.5), cy + Math.sin(a) * r); o.save(); o.translate(ex, ey); o.rotate(a); o.fillStyle = '#2b1c22'; o.beginPath(); o.moveTo(20, 0); o.lineTo(4, -12); o.lineTo(4, 12); o.fill(); o.fillStyle = q.dn > 0 ? (Math.floor(t * 4) % 2 ? '#ff5a4a' : '#fff7e0') : COL[q.c]; o.beginPath(); o.moveTo(15, 0); o.lineTo(6, -7); o.lineTo(6, 7); o.fill(); o.restore(); label(q.dn > 0 ? q.n + ' 求救' : q.n, Math.max(34, Math.min(W - 34, ex)), ey + 26, q.dn > 0 ? '#ff9f8a' : '#fff7e0', 14); return; }
      if (!mine && !q.dn) label(q.n, x, y - 24 * c, '#fff7e0', 14); if (q.dn > 0 && !mine) label('救救我', x, y - 22 * c, Math.floor(t * 4) % 2 ? '#ff9f8a' : '#fff7e0', 17);
      if (q.sayT > 0 && q.say) { o.font = '17px ' + FONT; const w = o.measureText(q.say).width + 22, by = y - 34 * c - 20; o.fillStyle = '#2b1c22'; o.fillRect(x - w / 2 - 3, by - 3, w + 6, 36); o.fillStyle = '#fff7e0'; o.fillRect(x - w / 2, by, w, 30); o.fillRect(x - 4, by + 30, 8, 6); o.fillStyle = '#2b1c22'; o.textAlign = 'center'; o.fillText(q.say, x, by + 21); }
    });
    o.imageSmoothingEnabled = false; const Q = G.goal, P = G.me;
    if (Q && Q.at && P && !store_noarrow()) { const x = sx(Q.at.x), y = sy(Q.at.y); if (x < 10 || x > W - 10 || y < 96 || y > H - 30) { const cx = W / 2, cy = H * 0.47, a = Math.atan2(y - cy, x - cx), r = Math.min(Math.abs((W / 2 - 30) / (Math.cos(a) || 1e-6)), Math.abs((H * 0.2) / (Math.sin(a) || 1e-6))) - (calm ? 0 : Math.abs(Math.sin(t * 4)) * 7), ex = cx + Math.cos(a) * r, ey = cy + Math.sin(a) * r; o.save(); o.translate(ex, ey); o.rotate(a); o.fillStyle = '#2b1c22'; o.beginPath(); o.moveTo(25, 0); o.lineTo(2, -18); o.lineTo(2, 18); o.fill(); o.fillStyle = Q.warn ? '#ff7a5a' : '#ffd75e'; o.beginPath(); o.moveTo(19, 0); o.lineTo(5, -11); o.lineTo(5, 11); o.fill(); o.restore(); label(Math.round(Math.hypot(Q.at.x - P.x, Q.at.y - P.y)) + ' 步', ex - Math.cos(a) * 20, ey - Math.sin(a) * 20 + 5, '#fff7e0', 14); } }
    G.fly = G.fly.filter((f) => (f.l += dt * 2.1) < 1); if (G.fly.length) { const bg = $('bag'); G.fly.forEach((f) => { const q = (bg.querySelector('[data-k*=" ' + f.ic + ' "]') || bg).getBoundingClientRect(), x0 = sx(f.x), y0 = sy(f.y), tx = q.left + 11, ty = q.top + 11; for (let i = 0; i < f.n; i++) { const u = Math.max(0, Math.min(1, f.l * 1.35 - i * 0.09)), e = u * u; if (u <= 0 || u >= 1) continue; o.drawImage(A.I[f.ic], x0 + (tx - x0) * e - 12, y0 + (ty - y0) * e - Math.sin(u * 3.14) * 60 - 12, 24, 24); } }); }
    if (G.bad) { G.bad.l -= dt; if (G.bad.l <= 0 || !P) G.bad = null; else { o.globalAlpha = Math.min(1, G.bad.l * 3); label(G.bad.t, Math.max(100, Math.min(W - 100, sx(P.rx))), sy(P.ry) - 27 * c, '#ffc9a0', 17); o.globalAlpha = 1; } }
    if (G.show) { G.show.l -= dt; if (G.show.l <= 0 || !P) G.show = null; else { const s = A.icon(G.show.ic), u = 1.5 - G.show.l, z = 56 * Math.min(1, u * 5); o.globalAlpha = Math.min(1, G.show.l * 3); o.drawImage(s, sx(P.rx) - z / 2, sy(P.ry) - 30 * c - z - Math.sin(Math.min(1, u * 3) * 1.57) * 14, z, z * (s.height / s.width)); o.globalAlpha = 1; } }
    if (G.card) { const q = G.card; q.l -= dt; if (q.l <= 0) G.card = null; else { const u = Math.min(1, q.l * 2.5, 9), y = H * 0.3; o.globalAlpha = u; o.fillStyle = '#2b1c22c8'; o.fillRect(0, y - 58, W, q.b ? 112 : 84); o.fillStyle = '#ffd98a'; o.fillRect(0, y - 58, W, 4); o.fillRect(0, y + (q.b ? 50 : 22), W, 4); label(q.a, W / 2, y - 4, '#fff7e0', 46); if (q.b) label(q.b, W / 2, y + 30, '#ffd98a', 20); o.globalAlpha = 1; } }
    G.fx = G.fx.filter((f) => (f.l -= dt) > 0); const by = {}; G.fx.forEach((f) => { const id = f.x.toFixed(0) + ',' + f.y.toFixed(0), n = (by[id] = (by[id] || 0) + 1) - 1, y = sy(f.y) - (1.1 - f.l) * 34 - n * 24, x = sx(f.x); o.globalAlpha = Math.min(1, f.l * 3); if (f.ic && A.I[f.ic]) o.drawImage(A.I[f.ic], x - (f.txt ? 28 : 14), y - 20, 28, 28); if (f.txt) label(f.txt, x + (f.ic ? 14 : 0), y, f.c, 20); o.globalAlpha = 1; });
  }

  /* ================= 啟動 ================= */
  $('b-host').onclick = () => { SND.wake(); SND.play('tap'); openRoom(null); }; $('b-join').onclick = () => { SND.wake(); SND.play('tap'); $('joinrow').hidden = !$('joinrow').hidden; if (!$('joinrow').hidden) $('codein').focus(); }; $('b-go').onclick = () => enterRoom($('codein').value); $('codein').onkeydown = (e) => { if (e.key === 'Enter') enterRoom($('codein').value); }; $('nick').onkeydown = (e) => { if (e.key === 'Enter') $('nick').blur(); };
  $('b-solo').onclick = () => { SND.wake(); SND.play('tap'); G.role = 'solo'; G.crew = [me()]; launch(null); };
  $('b-load').onclick = () => { SND.wake(); SND.play('tap'); const q = store.get('saves3', [])[0]; if (!q) return; if (noNet) { const m = me(); G.role = 'solo'; G.crew = [m]; launch(q.S); } else openRoom(q.S); };
  $('b-invite').onclick = () => invite($('b-invite')); $('b-start').onclick = () => { SND.wake(); launch(G.load); }; $('b-back').onclick = leave;
  ['pointerdown', 'touchend', 'click'].forEach((t) => addEventListener(t, () => SND.wake(), true)); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else { NET.kick(); if (G.R) { lockScreen(); G.at = performance.now(); } } }); addEventListener('pagehide', save);
  const noNet = !!(window.claude || /claudeusercontent|claude\.ai/.test(location.hostname)); if (noNet) { $('nonet').hidden = false; $('b-host').hidden = true; $('b-join').hidden = true; $('b-solo').classList.add('hot'); }
  $('nick').value = nick; faces(); home(); const inv = location.hash.slice(1).toUpperCase(); if (/^[A-Z0-9]{6}$/.test(inv) && !noNet) { $('codein').value = inv; $('joinrow').hidden = false; $('b-host').hidden = true; $('b-join').hidden = true; $('b-go').textContent = '進房間'; }
  requestAnimationFrame(frame); window.ISLE = G;
})();
