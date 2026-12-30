/* 連線：不需要自己的伺服器，也不用登入。
   1. 房間代碼算出「頻道名稱」和「加密金鑰」，在公開的 MQTT 中繼站上碰頭
   2. 碰頭後改成手機對手機直連（WebRTC）；直連不成就繼續走中繼站
   所有經過中繼站的內容都用 AES-GCM 加密。房主是星型的中心，隊友只跟房主講話。 */
(function (root) {
  const BROKERS = root.ISLE_BROKERS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  const enc = new TextEncoder(), dec = new TextDecoder(), rid = (n) => { const a = crypto.getRandomValues(new Uint8Array(n)); return [...a].map((v) => 'abcdefghjkmnpqrstuvwxyz23456789'[v % 31]).join(''); };
  const now = () => performance.now();

  class Mq { // 只實作需要的 MQTT 3.1.1：連線、訂閱、發布、心跳
    constructor(url, on) { this.url = url; this.on = on; this.up = false; this.subs = new Set(); this.wait = 1000; this.open(); }
    str(s) { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
    pkt(head, body) { const n = [], len = body.length; let v = len; do { let q = v % 128; v = Math.floor(v / 128); if (v) q |= 128; n.push(q); } while (v); const u = new Uint8Array(1 + n.length + len); u[0] = head; u.set(n, 1); u.set(body, 1 + n.length); return u; }
    open() {
      if (this.dead) return; let ws; this.buf = new Uint8Array(0);
      try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return this.retry(); }
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => ws.send(this.pkt(0x10, [...this.str('MQTT'), 4, 2, 0, 40, ...this.str('isle' + rid(14))]));
      ws.onmessage = (e) => this.feed(new Uint8Array(e.data));
      ws.onclose = ws.onerror = () => { if (this.ws !== ws) return; this.ws = null; const was = this.up; this.up = false; clearInterval(this.ping); if (was) this.on.state(this); this.retry(); };
    }
    retry() { if (this.dead) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), this.wait); this.wait = Math.min(12000, this.wait * 1.7); this.on.fail && this.on.fail(this); }
    feed(b) {
      const j = new Uint8Array(this.buf.length + b.length); j.set(this.buf); j.set(b, this.buf.length); let i = 0;
      for (;;) {
        if (j.length - i < 2) break; let len = 0, m = 1, q = i + 1, c;
        do { if (q >= j.length) { c = -1; break; } c = j[q++]; len += (c & 127) * m; m *= 128; } while (c & 128);
        if (c === -1 || q + len > j.length) break;
        const type = j[i] >> 4, body = j.subarray(q, q + len);
        if (type === 2) { if (body[1] === 0) { this.up = true; this.wait = 1000; this.subs.forEach((t) => this.sub(t)); this.ping = setInterval(() => this.raw(new Uint8Array([0xc0, 0])), 20000); this.on.state(this); } }
        else if (type === 3) { const n = (body[0] << 8) | body[1]; this.on.msg(this, dec.decode(body.subarray(2, 2 + n)), body.slice(2 + n)); }
        i = q + len;
      }
      this.buf = j.slice(i);
    }
    raw(u) { if (this.ws && this.ws.readyState === 1) this.ws.send(u); }
    sub(t) { this.subs.add(t); if (this.up) this.raw(this.pkt(0x82, [0, 1, ...this.str(t), 0])); }
    pub(t, u) { if (!this.up) return; const h = this.str(t), b = new Uint8Array(h.length + u.length); b.set(h); b.set(u, h.length); this.raw(this.pkt(0x30, b)); }
    close() { this.dead = true; clearTimeout(this.rt); clearInterval(this.ping); const w = this.ws; this.ws = null; this.up = false; if (w) try { w.close(); } catch (e) { /* 已關閉 */ } }
  }

  const Net = { mode: 'off', code: '', id: '', sid: rid(6), ep: 1, links: new Map(), br: [], on: { msg() {}, peer() {}, state() {}, yield() {}, full() {} }, last: 0, hostId: '' };
  let key = null, topic = '', seen = new Set(), chain = Promise.resolve(), beat = 0, gen = 0;

  async function unlock(code) {
    if (!root.crypto || !crypto.subtle) throw new Error('insecure');
    const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('tribe-v3'), iterations: 80000 }, base, 384));
    topic = 'isle1/' + [...bits.slice(0, 16)].map((v) => v.toString(16).padStart(2, '0')).join('');
    key = await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']);
  }
  function relay(to, m, via) { // 加密後送上中繼站；via 沒給就每一站都送（碰頭用）
    const env = enc.encode(JSON.stringify({ f: Net.id, s: Net.sid, i: rid(8), m })), g = gen;
    chain = chain.then(async () => {
      if (g !== gen) return; const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, env)), u = new Uint8Array(12 + ct.length); u.set(iv); u.set(ct, 12);
      const t = topic + '/' + to; if (via && via.up) via.pub(t, u); else Net.br.forEach((b) => b.pub(t, u));
    }).catch(() => {});
  }
  let inChain = Promise.resolve();
  function onRelay(b, t, u) {
    const g = gen;
    inChain = inChain.then(async () => {
      if (g !== gen) return; let q;
      try { q = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12)))); } catch (e) { return; }
      if (q.f === Net.id || seen.has(q.i)) return; seen.add(q.i); if (seen.size > 800) seen = new Set([...seen].slice(400));
      signal(q.f, q.s, q.m, b);
    });
  }

  function link(id, sid) {
    let L = Net.links.get(id);
    if (L && L.sid !== sid) { shut(L); L = null; }
    if (!L) { L = { id, sid, last: now(), via: null, p2p: false, tries: 0, next: 0, parts: {} }; Net.links.set(id, L); }
    return L;
  }
  const shut = (L) => { L.p2p = false; if (L.pc) { const p = L.pc; L.pc = null; try { p.close(); } catch (e) { /* 已關閉 */ } } };

  function signal(from, sid, m, b) {
    if (!m || typeof m !== 'object') return;
    if (Net.mode === 'host') {
      if (m.t === 'beacon') { if (from !== Net.id && (m.ep > Net.ep || (m.ep === Net.ep && from < Net.id))) Net.on.yield(); return; }
      if (m.t === 'hi') { const L = link(from, sid), fresh = !L.hello; L.hello = true; L.via = b; L.last = now(); if (m.lost && L.p2p && now() - (L.upAt || 0) > 4000) shut(L); relay(from, { t: 'yo', ep: Net.ep }, b); if (fresh) Net.on.peer(from, 'up', m); if (!L.p2p) offer(L); return; }
      const L = Net.links.get(from); if (!L || L.sid !== sid) return; L.last = now();
      if (m.t === 'ans') { if (L.pc && m.n === L.tries && L.pc.signalingState === 'have-local-offer') L.pc.setRemoteDescription(m.d).catch(() => {}); return; }
      take(L, m);
    } else if (Net.mode === 'join') {
      if (m.t === 'beacon' || m.t === 'yo') {
        if (m.ep < Net.ep) return;
        if (m.ep > Net.ep || Net.hostId !== from) { Net.links.forEach(shut); Net.links.clear(); Net.ep = m.ep; Net.hostId = from; Net.host_ = null; }
        if (m.t === 'yo') { const L = link(from, sid); L.via = b; L.last = Net.last = now(); Net.host_ = L; if (!L.hello) { L.hello = true; Net.on.peer(from, 'up', m); } }
        return;
      }
      if (from !== Net.hostId) return; const L = link(from, sid); L.last = Net.last = now(); Net.host_ = L;
      if (m.t === 'offer') return answer(L, m); take(L, m);
    }
  }
  const gathered = (pc) => new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 1800); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
  function wire(L, pc, ch) {
    ch.binaryType = 'arraybuffer'; if (ch.label === 'r') L.r = ch; else L.u = ch;
    ch.onopen = () => { if (L.pc === pc && L.r && L.r.readyState === 'open') { L.p2p = true; L.upAt = now(); Net.on.state(); } };
    ch.onmessage = (e) => { if (L.pc !== pc) return; L.last = now(); if (Net.mode === 'join') Net.last = L.last; let m; try { m = JSON.parse(e.data); } catch (x) { return; } take(L, m); };
    ch.onclose = () => { if (L.pc === pc) { shut(L); Net.on.state(); } };
  }
  async function offer(L) {
    if (!root.RTCPeerConnection || root.ISLE_NO_P2P || now() < L.next || L.tries > 7) return;
    L.next = now() + 9000 + L.tries * 5000; L.tries++; const n = L.tries; shut(L); let pc;
    try {
      pc = L.pc = new RTCPeerConnection({ iceServers: ICE }); wire(L, pc, pc.createDataChannel('r')); wire(L, pc, pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 }));
      pc.onconnectionstatechange = () => { if (L.pc === pc && pc.connectionState === 'failed') { shut(L); Net.on.state(); } };
      await pc.setLocalDescription(await pc.createOffer()); await gathered(pc);
      if (L.pc === pc) relay(L.id, { t: 'offer', n, d: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } }, L.via);
    } catch (e) { if (L.pc === pc) shut(L); }
  }
  async function answer(L, m) {
    if (!root.RTCPeerConnection || root.ISLE_NO_P2P) return; shut(L); let pc;
    try {
      pc = L.pc = new RTCPeerConnection({ iceServers: ICE }); pc.ondatachannel = (e) => wire(L, pc, e.channel);
      pc.onconnectionstatechange = () => { if (L.pc === pc && pc.connectionState === 'failed') { shut(L); Net.on.state(); } };
      await pc.setRemoteDescription(m.d); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
      if (L.pc === pc) relay('h', { t: 'ans', n: m.n, d: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } }, L.via);
    } catch (e) { if (L.pc === pc) shut(L); }
  }
  function take(L, m) { // 拼回被切開的大訊息
    if (m.t === '_') {
      const q = (L.parts[m.k] = L.parts[m.k] || { n: m.n, d: [] }); q.d[m.i] = m.d;
      if (q.d.filter((v) => v !== undefined).length < q.n) return; delete L.parts[m.k];
      try { m = JSON.parse(q.d.join('')); } catch (e) { return; }
    }
    Net.on.msg(L.id, m);
  }
  function put(L, m, fast) {
    const s = JSON.stringify(m), go = (o, str) => {
      if (L.p2p) { const c = fast && L.u && L.u.readyState === 'open' ? L.u : L.r; if (c && c.readyState === 'open') { if (fast && c.bufferedAmount > 60000) return; try { c.send(str || JSON.stringify(o)); return; } catch (e) { shut(L); } } }
      relay(Net.mode === 'host' ? L.id : 'h', o, L.via);
    };
    if (s.length < 14000) return go(m, s);
    const k = rid(5), n = Math.ceil(s.length / 12000); for (let i = 0; i < n; i++) go({ t: '_', k, i, n, d: s.slice(i * 12000, (i + 1) * 12000) });
  }
  Net.send = (id, m, fast) => { const L = id === 'host' ? Net.host_ : Net.links.get(id); if (L) put(L, m, fast); };
  Net.all = (m, fast, skipRelay) => Net.links.forEach((L) => { if (!(skipRelay && !L.p2p)) put(L, m, fast); });
  Net.kick = () => { beat = 0; Net.br.forEach((b) => { if (!b.up && !(b.ws && b.ws.readyState < 2)) { clearTimeout(b.rt); b.wait = 1000; b.open(); } }); }; // 回到前景或網路恢復時立刻重連
  root.addEventListener('online', () => Net.kick());
  Net.newCode = () => { const a = crypto.getRandomValues(new Uint8Array(6)); return [...a].map((v) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v % 32]).join(''); };
  Net.online = () => Net.br.some((b) => b.up);

  async function begin(mode, code, ep) {
    const keep = Net.code === code && Net.br.length; if (!keep) Net.close();
    gen++; Net.links.forEach(shut); Net.links.clear(); Net.host_ = null; Net.hostId = ''; Net.code = code; Net.ep = ep; Net.last = now(); Net.mode = mode;
    if (!keep) { const g = gen; await unlock(code); if (g !== gen) return; }
    const mine = mode === 'host' ? [topic + '/h', topic + '/a'] : [topic + '/a', topic + '/' + Net.id];
    if (!keep) Net.br = BROKERS.map((u) => new Mq(u, { state: () => { Net.on.state(); beat = 0; }, msg: onRelay, fail: () => Net.on.state() }));
    Net.br.forEach((b) => { mine.forEach((t) => b.sub(t)); }); Net.since = now(); Net.on.state();
  }
  Net.host = (code, ep) => begin('host', code, ep || 1);
  Net.join = (code, ep) => begin('join', code, ep || 0);
  Net.close = () => { gen++; Net.links.forEach(shut); Net.links.clear(); Net.br.forEach((b) => b.close()); Net.br = []; Net.mode = 'off'; Net.code = ''; Net.host_ = null; key = null; };
  Net.bye = () => { if (Net.mode === 'join') Net.send('host', { t: 'bye' }); };

  setInterval(() => {
    if (Net.mode === 'off' || !key) return; const t = now();
    if (Net.mode === 'host') {
      if (t - beat > 2000) { beat = t; relay('a', { t: 'beacon', ep: Net.ep }); }
      Net.links.forEach((L) => { if (t - L.last > 12000) { shut(L); Net.links.delete(L.id); Net.on.peer(L.id, 'down'); } else if (!L.p2p && L.hello) offer(L); });
    } else if (t - beat > 1500 && (!Net.host_ || t - Net.last > 4000)) { beat = t; relay('h', { t: 'hi', lost: !!Net.host_, n: Net.nick, c: Net.char }); }
  }, 300);
  Net.rid = rid; Net.id = rid(10); root.NET = Net;
})(window);
