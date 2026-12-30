/* 荒島規則：地圖、採集、合成、野獸、天氣。只處理資料，不碰畫面。
   S＝存檔內容（可直接轉成 JSON）；R＝執行時的包裝 {S, M(地圖), ev(事件), 變更紀錄} */
(function (root) {
  const N = 96, DAY = 140, LEN = 210;            // 一天 210 秒：前 140 秒白天，後 70 秒夜晚
  const REACH = 1.45, MAXP = 4;

  const ITEM = {
    wood: '木頭', stone: '石頭', hide: '獸皮', seed: '種子', clay: '陶土', copper: '銅礦', berry: '莓果', coco: '椰子',
    water: '淨水', meat: '生肉', fish: '生魚', steak: '烤肉', grill: '烤魚', yam: '地瓜', egg: '雞蛋',
  };
  const FOOD = { // 飽、水、血
    berry: [9, 5, 0], coco: [12, 28, 0], water: [0, 45, 0], steak: [42, 0, 4], grill: [32, 4, 3], yam: [34, 6, 0], egg: [18, 0, 3], fish: [8, 0, -4], meat: [10, 0, -6],
  };
  const COOKED = { meat: 'steak', fish: 'grill' };
  const NODE = [null,
    { n: '樹', hp: 5, need: 'axe', give: ['wood', 4], back: 5, solid: 1 },
    { n: '椰子樹', hp: 1, give: ['coco', 2], back: 2, solid: 1, stay: 1 },
    { n: '莓果叢', hp: 1, give: ['berry', 4], back: 2, solid: 1, stay: 1 },
    { n: '岩石', hp: 4, need: 'pick', give: ['stone', 6], back: 6, solid: 1 },
    { n: '樹枝', hp: 1, give: ['wood', 2], back: 2 },
    { n: '漂流木', hp: 1, give: ['wood', 2], back: 1 },
    { n: '碎石', hp: 1, give: ['stone', 2], back: 3 },
    { n: '野穀', hp: 1, give: ['seed', 2], back: 2, age: 2 },
    { n: '陶土', hp: 2, give: ['clay', 3], back: 3, age: 3 },
    { n: '銅礦', hp: 5, need: 'pick', give: ['copper', 4], back: 5, solid: 1, age: 4 },
  ];
  /* t＝工具（全隊共用），s＝建築（要擺到地上），at＝哪個時代學會。每樣最多用兩種材料。
     solid：1＝都擋住，2＝只擋野獸（人可以翻過去）；g＝分類（tool 工具、war 防禦、home 村落、mark 地標） */
  const MAKE = {
    // 石器時代：木頭、石頭
    axe: { t: 1, at: 0, n: '石斧', d: '可以砍樹，木頭變多', c: { wood: 2, stone: 2 } },
    fire: { s: 1, at: 0, g: 'home', n: '營火', d: '取暖、烤食物，野獸靠近會變慢', c: { wood: 5 }, hp: 120, solid: 1 },
    spear: { t: 1, at: 0, n: '石矛', d: '攻擊力加倍，也能在淺灘叉魚', c: { wood: 4, stone: 2 } },
    hut: { s: 1, at: 0, g: 'home', n: '草棚', d: '擋雨擋風，晚上待在裡面會回血', c: { wood: 10 }, hp: 90 },
    rain: { s: 1, at: 0, g: 'home', n: '接水葉', d: '自己積乾淨的水，下雨更快', c: { wood: 8 }, hp: 50, solid: 1 },
    // 部落時代：獸皮
    pick: { t: 1, at: 1, n: '石鎬', d: '可以挖大岩石，石頭變多', c: { wood: 3, stone: 5 } },
    wall: { s: 1, at: 1, g: 'war', n: '尖木牆', d: '野獸過不來，人可以翻過去', c: { wood: 3 }, hp: 75, solid: 2, fix: 'wood' },
    coat: { t: 1, at: 1, n: '獸皮衣', d: '全隊更保暖，受傷減少', c: { hide: 5 } },
    tent: { s: 1, at: 1, g: 'home', n: '獸皮帳篷', d: '昏倒的人會在這裡提早醒來', c: { wood: 8, hide: 3 }, hp: 120 },
    bow: { t: 1, at: 1, n: '獵弓', d: '遠遠就能射中野獸', c: { wood: 8, hide: 3 } },
    torch: { t: 1, at: 1, n: '火把', d: '晚上看得更遠，也比較不冷', c: { wood: 6 } },
    trap: { s: 1, at: 1, g: 'war', n: '尖刺陷阱', d: '野獸踩到會受傷，可用十次', c: { wood: 3, stone: 3 }, hp: 10 },
    // 農耕時代：種子
    farm: { s: 1, at: 2, g: 'home', n: '地瓜田', d: '會自己長，長好就能收成', c: { wood: 3, seed: 3 }, hp: 40 },
    coop: { s: 1, at: 2, g: 'home', n: '雞圍欄', d: '養雞，每隔一陣子有雞蛋', c: { wood: 10, seed: 4 }, hp: 70, solid: 1 },
    basket: { s: 1, at: 2, g: 'home', n: '魚簍', d: '放在淺灘，會自己抓魚', c: { wood: 8 }, hp: 50, solid: 1, wet: 1 },
    tower: { s: 1, at: 2, g: 'war', n: '瞭望箭塔', d: '自動射附近的野獸', c: { wood: 14, stone: 4 }, hp: 120, solid: 1, fix: 'wood' },
    shield: { t: 1, at: 2, n: '獸皮盾', d: '全隊受傷再減少', c: { wood: 8, hide: 5 } },
    well: { s: 1, at: 2, g: 'home', n: '石井', d: '一直有乾淨的水', c: { stone: 12, wood: 4 }, hp: 150, solid: 1 },
    road: { s: 1, at: 2, g: 'home', n: '石板路', d: '走在上面會變快', c: { stone: 1 }, hp: 40 },
    // 陶器時代：陶土
    kiln: { s: 1, at: 3, g: 'home', n: '陶窯', d: '燒出陶甕，背包每樣可以放 100 個', c: { clay: 8, stone: 8 }, hp: 160, solid: 1 },
    bwall: { s: 1, at: 3, g: 'war', n: '土磚牆', d: '比尖木牆耐打很多', c: { clay: 2, stone: 3 }, hp: 210, solid: 2, fix: 'stone' },
    house: { s: 1, at: 3, g: 'home', n: '泥屋', d: '不冷、回血快，昏倒的人很快醒來', c: { clay: 8, wood: 12 }, hp: 260 },
    sling: { s: 1, at: 3, g: 'war', n: '投石台', d: '自動丟石頭，砸傷一整群野獸', c: { wood: 14, stone: 16 }, hp: 170, solid: 1, fix: 'stone' },
    helm: { t: 1, at: 3, n: '獸骨頭盔', d: '全隊受傷再減少', c: { hide: 8, clay: 4 } },
    // 青銅時代：銅礦
    sword: { t: 1, at: 4, n: '青銅劍', d: '最強的近身武器', c: { copper: 8, wood: 4 } },
    baxe: { t: 1, at: 4, n: '青銅斧鎬', d: '砍樹挖礦快一倍', c: { copper: 6, wood: 4 } },
    armor: { t: 1, at: 4, n: '青銅甲', d: '全隊受傷大幅減少', c: { copper: 10, hide: 6 } },
    cwall: { s: 1, at: 4, g: 'war', n: '銅刺牆', d: '最硬的牆，撞上來的野獸會受傷', c: { copper: 2, stone: 4 }, hp: 330, solid: 2, fix: 'stone' },
    brazier: { s: 1, at: 4, g: 'home', n: '祭火台', d: '永遠不會熄的大火堆', c: { copper: 6, wood: 10 }, hp: 300, solid: 1 },
    // 文明地標：蓋好就進入下一個時代
    totem: { s: 1, at: 0, g: 'mark', n: '圖騰柱', d: '旁邊的隊友攻擊更強', c: { wood: 15, stone: 8 }, hp: 400, solid: 1 },
    stones: { s: 1, at: 1, g: 'mark', n: '巨石陣', d: '旁邊的隊友會一直回血', c: { stone: 24, wood: 10 }, hp: 600, solid: 1 },
    barn: { s: 1, at: 2, g: 'mark', n: '祖靈穀倉', d: '田、雞、魚、水都產得更快', c: { wood: 30, seed: 10 }, hp: 500, solid: 1 },
    forge: { s: 1, at: 3, g: 'mark', n: '大熔爐', d: '全隊的武器都更強', c: { stone: 30, clay: 14 }, hp: 600, solid: 1 },
    temple: { s: 1, at: 4, g: 'mark', n: '祖靈神殿', d: '附近的野獸變慢，隊友一直回血', c: { stone: 40, copper: 18 }, hp: 900, solid: 1 },
  };
  /* 文明：每個時代有一座地標，先達成 need 的條件才能蓋；day3＝撐到第 3 天 */
  const AGE = [
    { n: '石器時代', mark: 'totem', need: ['axe', 'fire', 'spear', 'hut'] },
    { n: '部落時代', mark: 'stones', need: ['pick', 'coat', 'tent', 'day3'], mat: 'hide' },
    { n: '農耕時代', mark: 'barn', need: ['farm', 'coop', 'tower', 'day5'], mat: 'seed' },
    { n: '陶器時代', mark: 'forge', need: ['kiln', 'house', 'bwall', 'day7'], mat: 'clay' },
    { n: '青銅時代', mark: 'temple', need: ['sword', 'armor', 'brazier', 'day10'], mat: 'copper' },
    { n: '祖靈時代', mark: '', need: [] },
  ];
  const met = (S, x) => (x.slice(0, 3) === 'day' ? S.day >= +x.slice(3) : !!(S.tech[x] || S.did[x]));
  const ROOF = { hut: 1.1, tent: 1.6, house: 2.6 }, LIMIT = { rain: 5, well: 6, basket: 3, coop: 3, farm: 1 }, RATE = { rain: 0.022, well: 0.08, basket: 0.018, coop: 0.017, farm: 0.0125 }, YIELD = { rain: ['water', 1], well: ['water', 1], basket: ['fish', 1], coop: ['egg', 1], farm: ['yam', 4] };
  const cap = (S) => (S.did.kiln ? 100 : 60);
  /* 專長：角色編號就是專長編號 */
  const ROLE = [
    { n: '獵人', p: '攻擊力特別高，打獵多拿一份', s: '戰吼', d: '嚇呆附近所有野獸', cd: 35 },
    { n: '巫醫', p: '救人快一倍，站在旁邊的隊友會慢慢回血', s: '草藥', d: '附近隊友補血，倒地的立刻站起來', cd: 50 },
    { n: '工匠', p: '木頭石頭多拿一個，蓋東西省三分之一', s: '趕工', d: '修好附近所有建築，營火加滿', cd: 45 },
    { n: '廚師', p: '採食物多拿兩個，烤一份變兩份', s: '大鍋飯', d: '全隊補充食物、水分和體溫', cd: 60 },
  ];
  const HUNT = 0, HEAL = 1, BUILD = 2, COOK = 3;
  const MOB = {
    chick: { n: '野雞', hp: 8, v: 2.6, r: 0.25, give: ['meat', 1], calm: 1 },
    crab: { n: '螃蟹', hp: 10, v: 1.2, r: 0.25, give: ['meat', 1], calm: 1 },
    wolf: { n: '狼', hp: 24, v: 3.3, r: 0.32, dmg: 8, give: ['hide', 1], more: ['meat', 1], cost: 1 },
    boar: { n: '野豬', hp: 60, v: 2.6, r: 0.4, dmg: 13, smash: 2, give: ['hide', 2], more: ['meat', 3], cost: 2.2 },
    saber: { n: '劍齒虎', hp: 190, v: 3.7, r: 0.5, dmg: 21, smash: 1.6, give: ['hide', 6], more: ['meat', 5], cost: 5 },
    dog: { n: '狗狗', hp: 60, v: 4.6, r: 0.28, dmg: 7, calm: 1, cost: 0 },
    mammoth: { n: '猛瑪象', hp: 420, v: 1.7, r: 0.8, dmg: 26, smash: 5, give: ['hide', 12], more: ['meat', 12], cost: 11 },
  };

  /* ---------- 地圖：同一個種子在每支手機上都長一樣 ---------- */
  const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2147483647 % 982451653); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y, s) {
    const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (hash(X, Y, s) * (1 - a) + hash(X + 1, Y, s) * a) * (1 - b) + (hash(X, Y + 1, s) * (1 - a) + hash(X + 1, Y + 1, s) * a) * b;
  }
  const fbm = (x, y, s) => noise(x, y, s) * 0.55 + noise(x * 2, y * 2, s + 1) * 0.3 + noise(x * 4, y * 4, s + 2) * 0.15;
  const DEEP = 0, WET = 1, SAND = 2, GRASS = 3, WOODS = 4, ROCKY = 5, POND = 6;

  function gen(seed) {
    for (let tryNo = 0; ; tryNo++) { const M = gen1(seed + tryNo * 7717); if (M || tryNo > 40) return M; }
  }
  function gen1(seed) {
    const t = new Uint8Array(N * N), n = new Uint8Array(N * N), at = (x, y) => y * N + x;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const nx = ((x + 0.5) / N) * 2 - 1, ny = ((y + 0.5) / N) * 2 - 1, r = Math.hypot(nx, ny);
      const e = fbm(x / 14, y / 14, seed) * 0.85 + 0.42 - r * r * 1.15, w = fbm(x / 8 + 50, y / 8, seed + 9), q = fbm(x / 9, y / 9 + 80, seed + 21);
      let k = e < 0.2 ? DEEP : e < 0.28 ? WET : e < 0.38 ? SAND : w > 0.54 ? WOODS : GRASS;
      if (e > 0.46 && q > 0.63) k = ROCKY;
      if (e > 0.44 && q < 0.3) k = POND;
      if (x < 2 || y < 2 || x > N - 3 || y > N - 3) k = DEEP;
      t[at(x, y)] = k;
    }
    // 只留下走得到的主島
    const land = (k) => t[k] !== DEEP && t[k] !== POND, seen = new Uint8Array(N * N); let best = [];
    for (let k = 0; k < N * N; k++) if (land(k) && !seen[k]) {
      const q = [k]; seen[k] = 1;
      for (let i = 0; i < q.length; i++) for (const d of [1, -1, N, -N]) { const j = q[i] + d; if (land(j) && !seen[j]) { seen[j] = 1; q.push(j); } }
      if (q.length > best.length) best = q;
    }
    const main = new Uint8Array(N * N); best.forEach((k) => { main[k] = 1; });
    for (let k = 0; k < N * N; k++) if (land(k) && !main[k]) t[k] = DEEP;
    // 沙灘不能緊貼池塘旁邊消失：池塘邊補草
    const ponds = []; for (let k = 0; k < N * N; k++) if (t[k] === POND) ponds.push(k);
    const rocks = t.filter((k) => k === ROCKY).length, dry = best.filter((k) => t[k] > WET).length;
    if (ponds.length < 24 || rocks < 130 || dry < 2300) return null;
    // 起點：沙灘上、離淡水不遠
    let sp = null, sc = 1e9;
    for (const k of best) if (t[k] === SAND) {
      const x = k % N, y = (k / N) | 0; let d = 1e9;
      for (const p of ponds) d = Math.min(d, Math.hypot((p % N) - x, ((p / N) | 0) - y));
      let g = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = t[at(x + i, y + j)]; g += q === SAND || q === GRASS ? 1 : 0; }
      const s = Math.abs(d - 9) + (25 - g) * 0.6; if (s < sc) { sc = s; sp = [x + 0.5, y + 0.6]; }
    }
    const R = rng(seed ^ 0x5bd1);
    const TABLE = {
      [WOODS]: [[1, 0.2], [3, 0.05], [5, 0.055], [7, 0.012]], [GRASS]: [[1, 0.04], [3, 0.03], [5, 0.04], [7, 0.028], [8, 0.02], [9, 0.006]],
      [SAND]: [[2, 0.055], [6, 0.075], [7, 0.05], [9, 0.035]], [ROCKY]: [[4, 0.2], [7, 0.11], [1, 0.02], [10, 0.06]],
    };
    for (let k = 0; k < N * N; k++) {
      const row = TABLE[t[k]]; if (!row) continue;
      const near = Math.hypot((k % N) + 0.5 - sp[0], ((k / N) | 0) + 0.5 - sp[1]);
      let v = R(); for (const [id, p] of row) { if ((v -= p) < 0) { if (near > 2.6 || (near > 1.2 && !NODE[id].solid)) n[k] = id; break; } }
    }
    return { seed, t, n, sp, ponds };
  }

  /* ---------- 建立與查詢 ---------- */
  function fresh(seed) {
    return {
      v: 3, gid: Math.floor(Math.random() * 1e9), seed, ph: 'play', day: 1, t: 0, pz: '', wx: { k: 0, a: 0, b: 0 },
      nd: {}, st: [], id: 1, did: {}, age: 0, inv: { wood: 0, stone: 0, hide: 0, berry: 0, coco: 2, water: 0, meat: 0, fish: 0, steak: 0, grill: 0, seed: 0, clay: 0, copper: 0, yam: 0, egg: 0 },
      tech: {}, pl: [], mob: [], raid: [], fa: 3, boss: '',
    };
  }
  function wrap(S) {
    const R = { S, M: gen(S.seed), ev: [], dn: new Set(), ds: new Set(), di: true, ft: 0, field: null, grid: new Map() };
    S.st.forEach((q) => R.grid.set(q.y * N + q.x, q));
    return R;
  }
  const say = (R, kind, x, y, val, who) => { R.ev.push([kind, +x.toFixed(2), +y.toFixed(2), val === undefined ? 0 : val, who || '']); };
  const isFire = (q) => q.k === 'fire' || q.k === 'brazier', lit = (q) => (q.k === 'fire' && q.f > 0) || q.k === 'brazier', warmR = (q) => (q.k === 'brazier' ? 5 : 3.3);
  const has = (S, k) => !!S.did[k] && S.st.some((q) => q.k === k && !(q.p < 1)); // 地標還站著才有效果
  const near = (S, k, o, r) => S.st.some((q) => q.k === k && !(q.p < 1) && Math.hypot(q.x + 0.5 - o.x, q.y + 0.5 - o.y) < r);
  const nodeAt = (R, k) => { const id = R.M.n[k]; if (!id || NODE[id].age > R.S.age || R.grid.has(k)) return 0; const q = R.S.nd[k]; return q && q[0] <= 0 && !NODE[id].stay ? 0 : id; };
  const empty = (R, k) => { const q = R.S.nd[k]; return !!q && q[0] <= 0; };
  const isNight = (S) => S.t >= DAY;
  const weather = (S) => (S.wx.k && S.t >= S.wx.a && S.t < S.wx.b ? S.wx.k : 0);
  const active = (S) => S.pl.filter((P) => P.on);
  const upright = (P) => P.on && !P.dn && !P.dead;

  function blocked(R, tx, ty, mob) { // 這一格能不能走
    if (tx < 0 || ty < 0 || tx >= N || ty >= N) return true;
    const k = ty * N + tx, t = R.M.t[k];
    if (t === DEEP || t === POND) return true;
    const id = nodeAt(R, k); if (id && NODE[id].solid) return true;
    const q = R.grid.get(k); if (!q) return false;
    const s = MAKE[q.k].solid; return s === 1 || (s === 2 && !!mob);
  }
  function slide(R, o, dx, dy, r, mob) { // 圓形碰撞，會沿著障礙滑開
    o.x += dx; o.y += dy;
    for (let pass = 0; pass < 2; pass++) {
      const cx = Math.floor(o.x), cy = Math.floor(o.y);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (blocked(R, cx + i, cy + j, mob)) {
        const qx = Math.max(cx + i, Math.min(o.x, cx + i + 1)), qy = Math.max(cy + j, Math.min(o.y, cy + j + 1));
        let ex = o.x - qx, ey = o.y - qy, d = Math.hypot(ex, ey);
        if (d >= r) continue;
        if (d < 1e-5) { ex = o.x - (cx + i + 0.5); ey = o.y - (cy + j + 0.5); d = Math.hypot(ex, ey) || 1; o.x += (ex / d) * 0.1; o.y += (ey / d) * 0.1; continue; }
        o.x = qx + (ex / d) * r; o.y = qy + (ey / d) * r;
      }
    }
  }
  const DIR = [[0, 1], [0, -1], [-1, 0], [1, 0]]; // 下 上 左 右

  /* 行動鍵會對誰作用：救人 > 打野獸 > 最近的東西 > 水邊 */
  function target(R, P) {
    const S = R.S; if (!upright(P)) return null;
    const [fx, fy] = DIR[P.d] || DIR[0];
    let best = null, bs = 1e9;
    const offer = (o, x, y, far, bias) => {
      const dx = x - P.x, dy = y - P.y, d = Math.hypot(dx, dy); if (d > far) return;
      const s = d - (d > 0.01 ? ((dx * fx + dy * fy) / d) * 0.55 : 0) + bias;
      if (s < bs) { bs = s; best = Object.assign(o, { x, y, d }); }
    };
    for (const Q of S.pl) if (Q !== P && Q.on && Q.dn > 0) offer({ k: 'rev', o: Q }, Q.x, Q.y, 1.5, -4);
    if (best) return best;
    const reach = S.tech.bow ? 5.6 : S.tech.spear ? 1.9 : 1.5;
    const mine = S.mob.some((m) => m.own === P.id);
    for (const m of S.mob) if (m.k === 'dog') { if (!m.own && !mine) offer({ k: 'dog', o: m }, m.x, m.y, 2, -1.2); } else if (m.md !== 2) offer({ k: 'mob', o: m }, m.x, m.y, (MOB[m.k].calm ? Math.min(reach, 4) : reach) + MOB[m.k].r, MOB[m.k].calm ? -0.6 : -3);
    if (best && best.k === 'mob' && !MOB[best.o.k].calm) return best;
    const cx = Math.floor(P.x), cy = Math.floor(P.y);
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const x = cx + i, y = cy + j; if (x < 0 || y < 0 || x >= N || y >= N) continue;
      const k = y * N + x, q = R.grid.get(k), id = nodeAt(R, k);
      if (q) {
        const use = q.p < 1 || q.k === 'fire' || (q.k === 'brazier' && cookable(S, q)) || (YIELD[q.k] && q.f >= 1) || (MAKE[q.k].fix && q.h < MAKE[q.k].hp - 5);
        if (use) offer({ k: 'st', o: q }, x + 0.5, y + 0.5, REACH, q.p < 1 ? -0.5 : q.k !== 'fire' || cookable(S, q) ? 0 : q.f > 60 ? 0.95 : q.f > 30 ? 0.4 : -0.3); // 火還旺時，先撿旁邊的東西
      } else if (id && !empty(R, k)) offer({ k: 'nd', i: k, id }, x + 0.5, y + 0.5, REACH, 0);
      else if (R.M.t[k] === POND && P.wa < 97) offer({ k: 'pond' }, x + 0.5, y + 0.5, 1.35, 0.35);
      else if (R.M.t[k] === WET && S.tech.spear && !best) offer({ k: 'fish' }, x + 0.5, y + 0.5, 1.1, 1.4);
    }
    return best;
  }
  const verb = (R, T) => {
    if (!T) return '';
    if (T.k === 'rev') return '救人'; if (T.k === 'dog') return '餵肉'; if (T.k === 'mob') return '攻擊'; if (T.k === 'pond') return '喝水'; if (T.k === 'fish') return '叉魚';
    if (T.k === 'nd') return { 1: '砍樹', 2: '採椰子', 3: '採莓果', 4: '挖石', 5: '撿樹枝', 6: '撿木頭', 7: '撿石頭', 8: '採種子', 9: '挖陶土', 10: '挖銅礦' }[T.id];
    const q = T.o; if (q.p < 1) return '動手蓋'; if (YIELD[q.k]) return { rain: '裝水', well: '打水', basket: '收魚', coop: '撿雞蛋', farm: '收成' }[q.k];
    if (isFire(q)) return cookable(R.S, q) ? '烤食物' : '添柴';
    return '修理';
  };
  const cookable = (S, q) => (q.k === 'brazier' || q.f > 25 || (q.f > 0 && !S.inv.wood)) && q.c.length < 3 && (S.inv.meat > 0 || S.inv.fish > 0);

  function give(R, P, item, n, x, y) {
    const I = R.S.inv, k = Math.min(n, Math.max(0, cap(R.S) - I[item])); if (P) P.s.g += k; if (!k) { say(R, 'full', x, y, item, P && P.id); return; }
    I[item] += k; R.di = true; say(R, 'get', x, y, item + ':' + k, P && P.id);
  }
  const power = (S, P) => (P.c === HUNT ? 1.4 : 1) * (near(S, 'totem', P, 6) ? 1.2 : 1) * (has(S, 'forge') ? 1.25 : 1);
  const attack = (S, P) => (S.tech.sword ? 20 : S.tech.spear ? 11 : S.tech.axe ? 6 : 4) * power(S, P);
  const cost = (key, P) => { const D = MAKE[key], c = {}; for (const m in D.c) c[m] = D.s && P && P.c === BUILD ? Math.ceil((D.c[m] * 2) / 3) : D.c[m]; return c; };
  const open = (S, key) => { const D = MAKE[key]; return !!D && (D.g === 'mark' ? D.at === S.age && AGE[S.age].need.every((x) => met(S, x)) && !S.st.some((q) => q.k === key) : D.at <= S.age); };

  function use(R, P) {
    const S = R.S, T = target(R, P); P.cd = 0.45;
    if (!T) return;
    if (T.k === 'rev') { P.cd = 0; return; }
    if (T.k === 'dog') {
      const m = T.o; P.cd = 0.8; const f = S.inv.meat >= 2 ? 'meat' : S.inv.steak >= 1 ? 'steak' : '';
      if (!f) { say(R, 'bad', P.x, P.y, '要 2 個生肉或 1 個烤肉才能收服', P.id); return; }
      S.inv[f] -= f === 'meat' ? 2 : 1; R.di = true; m.own = P.id; m.h = MOB.dog.hp; m.zz = 0; say(R, 'tame', m.x, m.y, 0, P.id); return;
    }
    if (T.k === 'mob') {
      const m = T.o, far = T.d > 2 + MOB[m.k].r; if (far) P.cd = 0.75;
      const dmg = Math.round(far ? (S.age >= 4 ? 14 : 9) * power(S, P) : attack(S, P));
      if (far) say(R, 'arrow', P.x, P.y, m.x.toFixed(1) + ':' + m.y.toFixed(1), P.id);
      m.h -= dmg; m.mad = 8; say(R, 'hit', m.x, m.y, dmg + ':' + m.i, P.id);
      const D = MOB[m.k], a = Math.hypot(m.x - P.x, m.y - P.y) || 1;
      if (D.r < 0.6) slide(R, m, ((m.x - P.x) / a) * 0.35, ((m.y - P.y) / a) * 0.35, D.r, true);
      if (m.h <= 0) {
        S.mob.splice(S.mob.indexOf(m), 1); P.s.k++; say(R, 'die', m.x, m.y, m.k, P.id);
        const x2 = P.c === HUNT ? 1 : 0; give(R, P, D.give[0], D.give[1] + x2, m.x, m.y); if (D.more) give(R, P, D.more[0], D.more[1] + x2, m.x, m.y - 0.5);
      }
      return;
    }
    if (T.k === 'nd') {
      const D = NODE[T.id], k = T.i;
      if (D.need && !S.tech[D.need]) { P.cd = 0.9; say(R, 'bad', P.x, P.y, D.need === 'axe' ? '要先做石斧才能砍樹' : '要先做石鎬才能挖岩石', P.id); return; }
      const q = S.nd[k] || (S.nd[k] = [D.hp, 0]); q[0] -= S.tech.baxe ? 2 : 1; R.dn.add(k); say(R, 'chop', T.x, T.y, T.id, P.id);
      if (q[0] <= 0) { const food = T.id === 2 || T.id === 3; q[1] = S.day + D.back; give(R, P, D.give[0], D.give[1] + (food ? (P.c === COOK ? 2 : 0) : P.c === BUILD ? 1 : 0), T.x, T.y); if (T.id === 1 || T.id === 4 || T.id === 10) say(R, 'fell', T.x, T.y, T.id, P.id); }
      return;
    }
    if (T.k === 'pond') { P.wa = Math.min(100, P.wa + 18); hurt(R, P, 1.5, 1); say(R, 'drink', T.x, T.y, 0, P.id); return; }
    if (T.k === 'fish') { P.cd = 1.3; const ok = Math.random() < 0.45; say(R, 'splash', T.x, T.y, 0, P.id); if (ok) give(R, P, 'fish', 1, T.x, T.y); return; }
    const q = T.o;
    if (q.p < 1) { // 地標要大家一起動手蓋
      q.p = Math.min(1, q.p + (P.c === BUILD ? 0.055 : 0.03)); R.ds.add(q.i); say(R, 'hammer', T.x, T.y, Math.round(q.p * 100), P.id); if (q.p >= 1) ageUp(R, q); return;
    }
    if (isFire(q)) {
      if (cookable(S, q)) { const raw = S.inv.meat > 0 ? 'meat' : 'fish'; S.inv[raw]--; q.c.push([raw, 5, P.c === COOK ? 2 : 1]); R.di = true; R.ds.add(q.i); say(R, 'cook', T.x, T.y, raw, P.id); }
      else if (q.f > 88) { P.cd = 0.9; say(R, 'bad', P.x, P.y, '火已經很旺了', P.id); }
      else if (S.inv.wood > 0) { S.inv.wood--; q.f = Math.min(100, q.f + 22); R.di = true; R.ds.add(q.i); say(R, 'fuel', T.x, T.y, 0, P.id); }
      else { P.cd = 0.9; say(R, 'bad', P.x, P.y, '沒有木頭可以添', P.id); }
    } else if (YIELD[q.k] && q.f >= 1) { const Y = YIELD[q.k]; q.f = q.k === 'farm' ? 0 : q.f - 1; R.ds.add(q.i); give(R, P, Y[0], Y[1] + (P.c === COOK && Y[0] !== 'water' ? 1 : 0), T.x, T.y); say(R, 'reap', T.x, T.y, q.k, P.id); }
    else {
      const m = MAKE[q.k].fix;
      if (S.inv[m] > 0) { S.inv[m]--; q.h = Math.min(MAKE[q.k].hp, q.h + 30); R.di = true; R.ds.add(q.i); say(R, 'fix', T.x, T.y, 0, P.id); }
      else { P.cd = 0.9; say(R, 'bad', P.x, P.y, '沒有材料可以修', P.id); }
    }
  }

  function ageUp(R, q) {
    const S = R.S; S.did[q.k] = 1; S.age = Math.min(AGE.length - 1, MAKE[q.k].at + 1); R.di = true; say(R, 'age', q.x + 0.5, q.y + 0.5, S.age);
    S.pl.forEach((P) => { if (P.on && !P.dead) slide(R, P, 0, 0, 0.27); });
  }
  const can = (S, key, P) => { const D = MAKE[key]; if (!D || !open(S, key) || (D.t && S.tech[key]) || (D.need && !S.tech[D.need])) return false; const c = cost(key, P); return Object.keys(c).every((m) => S.inv[m] >= c[m]); };
  function spot(R, P, key) { // 要蓋的格子，不能蓋就回傳 null
    const [dx, dy] = DIR[P.d], x = Math.floor(P.x + dx * 0.95), y = Math.floor(P.y + dy * 0.95), k = y * N + x, t = R.M.t[k];
    const okT = MAKE[key].wet ? t === WET : t >= SAND && t !== POND, id = nodeAt(R, k);
    const ok = okT && !R.grid.get(k) && !(id && NODE[id].solid && MAKE[key].g !== 'mark') &&
      !(MAKE[key].solid === 1 && R.S.pl.some((Q) => upright(Q) && Math.abs(Q.x - x - 0.5) < 0.72 && Math.abs(Q.y - y - 0.5) < 0.72 && Q !== P));
    return { x, y, ok };
  }
  const pay = (R, key, P) => { const c = cost(key, P); for (const m in c) R.S.inv[m] -= c[m]; R.di = true; };

  /* 單次動作：做東西、蓋東西、吃東西 */
  function order(R, P, a) {
    const S = R.S; if (!P || !P.on) return;
    if (a[0] === 'pause') { S.pz = S.pz ? '' : P.n || '隊友'; return; }
    if (S.ph !== 'play' || !upright(P)) return;
    if (a[0] === 'make' && MAKE[a[1]] && MAKE[a[1]].t && can(S, a[1], P)) {
      pay(R, a[1], P); S.tech[a[1]] = 1; P.s.b++; say(R, 'made', P.x, P.y, a[1], P.id);
    } else if (a[0] === 'build' && MAKE[a[1]] && MAKE[a[1]].s && can(S, a[1], P)) {
      const q = spot(R, P, a[1]); if (!q.ok) { say(R, 'bad', P.x, P.y, MAKE[a[1]].wet ? '魚簍要放在淺灘' : '這裡放不下', P.id); return; }
      pay(R, a[1], P); const k = q.y * N + q.x, mark = MAKE[a[1]].g === 'mark'; if (!mark) S.did[a[1]] = 1;
      const clear = (j) => { if (R.M.n[j] && !R.grid.has(j)) { S.nd[j] = [0, 1e6]; R.dn.add(j); } }; if (mark) for (let j = -2; j <= 1; j++) for (let i = -1; i <= 1; i++) clear(k + j * N + i); else clear(k);
      const o = { i: S.id++, k: a[1], x: q.x, y: q.y, h: MAKE[a[1]].hp, f: a[1] === 'fire' ? 45 : 0, c: [] }; if (mark) o.p = 0;
      S.st.push(o); R.grid.set(k, o); R.ds.add(o.i); P.s.b++; say(R, 'built', q.x + 0.5, q.y + 0.5, a[1], P.id);
      if (MAKE[a[1]].solid === 1) slide(R, P, 0, 0, 0.27);
    } else if (a[0] === 'eat') {
      const f = a[1] || best(S, P); if (!f || !FOOD[f] || !(S.inv[f] > 0)) { say(R, 'bad', P.x, P.y, '沒有吃的喝的了', P.id); return; }
      const [fo, wa, hp] = FOOD[f]; S.inv[f]--; R.di = true;
      P.fo = Math.min(100, P.fo + fo); P.wa = Math.min(100, P.wa + wa); P.hp = Math.min(100, P.hp + hp); P.s.e++;
      say(R, 'eat', P.x, P.y, f, P.id); if (P.hp <= 0) fall(R, P);
    } else if (a[0] === 'skill') skill(R, P);
    else if (a[0] === 'raze') { // 拆掉面前的建築，還一半材料
      const [dx, dy] = DIR[P.d], q = R.grid.get(Math.floor(P.y + dy * 0.95) * N + Math.floor(P.x + dx * 0.95));
      if (!q) { say(R, 'bad', P.x, P.y, '面前沒有建築', P.id); return; } if (MAKE[q.k].g === 'mark') { say(R, 'bad', P.x, P.y, '地標不能拆', P.id); return; }
      for (const m in MAKE[q.k].c) S.inv[m] += Math.floor(MAKE[q.k].c[m] / 2); R.di = true; wreck(R, q, 1);
    }
  }
  function best(S, P) { // 自動挑現在最需要的
    const thirsty = P.wa < P.fo, I = S.inv;
    const list = thirsty ? ['water', 'coco', 'berry'] : ['yam', 'steak', 'grill', 'egg', 'berry', 'coco'];
    const l2 = thirsty ? P.wa < 60 ? list : list.concat('steak', 'grill') : list.concat('fish', 'meat');
    const fit = l2.find((f) => I[f] > 0 && (f !== 'steak' || P.fo < 72) && (f !== 'water' || P.wa < 72));
    return fit || l2.find((f) => I[f] > 0);
  }
  /* 大招 */
  function skill(R, P) {
    const S = R.S, D = ROLE[P.c]; if (P.sk > 0) { say(R, 'bad', P.x, P.y, D.s + '還要 ' + Math.ceil(P.sk) + ' 秒', P.id); return; }
    P.sk = D.cd; say(R, 'skill', P.x, P.y, P.c, P.id); const near = (o, r) => Math.hypot(o.x - P.x, o.y - P.y) < r;
    if (P.c === HUNT) for (const m of S.mob.slice()) { if (MOB[m.k].calm || m.md === 2 || !near(m, 6)) continue; m.st = MOB[m.k].cost > 4 ? 2 : 3.5; m.w = 0; m.at = 0; m.h -= 8; say(R, 'hit', m.x, m.y, '8:' + m.i, P.id); if (m.h <= 0) { S.mob.splice(S.mob.indexOf(m), 1); P.s.k++; say(R, 'die', m.x, m.y, m.k, P.id); give(R, P, MOB[m.k].give[0], MOB[m.k].give[1] + 1, m.x, m.y); } }
    else if (P.c === HEAL) S.pl.forEach((Q) => { if (!Q.on || Q.dead || !near(Q, 6)) return; if (Q.dn > 0) { stand(Q, 50); P.s.r++; say(R, 'up', Q.x, Q.y, 0, Q.id); } else { Q.hp = Math.min(100, Q.hp + 45); say(R, 'heal', Q.x, Q.y, 45, Q.id); } }), S.mob.forEach((m) => { if (m.own && near(m, 6)) { m.h = MOB.dog.hp; m.zz = 0; } });
    else if (P.c === BUILD) S.st.forEach((q) => { if (!near({ x: q.x + 0.5, y: q.y + 0.5 }, 9)) return; q.h = MAKE[q.k].hp; if (q.k === 'fire') q.f = 100; R.ds.add(q.i); say(R, 'mend', q.x + 0.5, q.y + 0.5, 0); });
    else S.pl.forEach((Q) => { if (!upright(Q)) return; Q.fo = Math.min(100, Q.fo + 35); Q.wa = Math.min(100, Q.wa + 35); Q.te = Math.min(100, Q.te + 40); say(R, 'feast', Q.x, Q.y, 0, Q.id); });
  }
  const stand = (P, hp) => { P.dn = 0; P.rv = 0; P.hp = hp; P.fo = Math.max(P.fo, 25); P.wa = Math.max(P.wa, 25); P.te = Math.max(P.te, 40); };
  function wreck(R, q, soft) { const S = R.S; S.st.splice(S.st.indexOf(q), 1); R.grid.delete(q.y * N + q.x); R.ds.add(q.i); say(R, soft ? 'raze' : 'broke', q.x + 0.5, q.y + 0.5, q.k); }

  function hurt(R, P, n, soft) {
    if (!upright(P)) return;
    if (!soft) { const T = R.S.tech; n *= (T.coat ? 0.88 : 1) * (T.shield ? 0.85 : 1) * (T.helm ? 0.85 : 1) * (T.armor ? 0.75 : 1); say(R, 'ouch', P.x, P.y, Math.round(n), P.id); }
    P.hp -= n; if (P.hp <= 0) fall(R, P);
  }
  function fall(R, P) {
    const S = R.S; P.hp = 0;
    if (active(S).length === 1 && P.sw !== S.day) { P.sw = S.day; P.hp = 30; P.fo = Math.max(P.fo, 25); P.wa = Math.max(P.wa, 25); P.te = Math.max(P.te, 40); say(R, 'wind', P.x, P.y, 0, P.id); return; }
    P.dn = 45; P.rv = 0; P.s.d++; say(R, 'down', P.x, P.y, 0, P.id);
  }
  function camp(R) { // 回到營地：最近的火、草棚或起點
    const q = R.S.st.find((o) => o.k === 'house') || R.S.st.find((o) => o.k === 'tent') || R.S.st.find(lit) || R.S.st.find((o) => o.k === 'hut') || R.S.st.find((o) => o.k === 'fire');
    const c = q ? [q.x + 0.5, q.y + 1.6] : R.M.sp.slice();
    for (let r = 0; r < 6; r++) for (let a = 0; a < 8; a++) { const x = c[0] + Math.cos(a * 0.785) * r * 0.8, y = c[1] + Math.sin(a * 0.785) * r * 0.8; if (!blocked(R, Math.floor(x), Math.floor(y))) return [x, y]; }
    return R.M.sp.slice();
  }
  function join(R, id, n, c) {
    const S = R.S; let P = S.pl.find((q) => q.id === id);
    if (!P) {
      if (S.pl.filter((q) => q.on).length >= MAXP) return null;
      if (S.pl.length >= MAXP) S.pl.splice(S.pl.findIndex((q) => !q.on), 1);
      const [x, y] = S.day === 1 && !S.st.length ? [R.M.sp[0] + (S.pl.length - 1) * 0.7, R.M.sp[1]] : camp(R);
      P = { id, n, c, x, y, d: 0, hp: 100, fo: 85, wa: 80, te: 100, dn: 0, rv: 0, dead: 0, cd: 0, sk: 0, on: 1, sw: 0, s: { g: 0, k: 0, r: 0, e: 0, b: 0, d: 0 } };
      slide(R, P, 0, 0, 0.27); S.pl.push(P);
    }
    P.n = n; P.c = c;
    if (!P.on) { P.on = 1; if (!P.dead) { const [x, y] = camp(R); P.x = x; P.y = y; } }
    P.in = P.in || { h: 0 }; return P;
  }

  /* ---------- 野獸 ---------- */
  function flow(R) { // 從玩家往外算距離，牆算「難走」而不是「不能走」
    const F = R.field && R.field.length ? R.field : new Uint16Array(N * N); F.fill(65535);
    const B = R.bk || (R.bk = []); B.length = 0;
    const push = (k, d) => { if (d < F[k] && d < 260) { F[k] = d; (B[d] = B[d] || []).push(k); } };
    R.S.pl.forEach((P) => { if (upright(P)) push(Math.floor(P.y) * N + Math.floor(P.x), 0); });
    for (let d = 0; d < B.length && d < 260; d++) { const L = B[d]; if (!L) continue; for (let i = 0; i < L.length; i++) { const k = L[i]; if (F[k] !== d) continue;
      for (const s of [1, -1, N, -N]) { const j = k + s; if (j < 0 || j >= N * N) continue;
        const t = R.M.t[j]; if (t === DEEP || t === POND) continue; const id = nodeAt(R, j); if (id && NODE[id].solid) continue;
        const q = R.grid.get(j); push(j, d + (t === WET ? 2 : 1) + (q && MAKE[q.k].solid ? Math.min(16, 6 + Math.round(MAKE[q.k].hp / 28)) : 0)); } } }
    R.field = F;
  }
  function place(R, min, max, ok) {
    const L = R.S.pl.filter(upright); if (!L.length) return null;
    for (let i = 0; i < 40; i++) {
      const P = L[Math.floor(Math.random() * L.length)], a = Math.random() * 6.283, d = min + Math.random() * (max - min), x = Math.floor(P.x + Math.cos(a) * d), y = Math.floor(P.y + Math.sin(a) * d);
      if (blocked(R, x, y, true) || R.grid.get(y * N + x)) continue;
      if (L.some((Q) => Math.hypot(Q.x - x, Q.y - y) < min * 0.85) || R.S.st.some((q) => lit(q) && Math.hypot(q.x - x, q.y - y) < 6)) continue;
      if (ok && !ok(R.M.t[y * N + x])) continue;
      return [x + 0.5, y + 0.5];
    }
    return null;
  }
  const tough = (S) => 1 + 0.09 * Math.max(0, S.day - 3); // 越後面的野獸越壯
  function spawn(R, k, xy, raid) { const S = R.S; S.mob.push({ i: S.id++, k, x: xy[0], y: xy[1], h: MOB[k].hp * (MOB[k].cost > 4 ? 0.55 + 0.2 * active(S).length : 1) * (MOB[k].calm ? 1 : tough(S)), cd: 1, w: 0, md: 0, mad: raid ? 999 : 0, a: 0, at: 0, d: 1 }); }
  function planRaid(R) {
    const S = R.S, d = S.day, p = Math.max(1, active(S).length);
    let b = (1.2 + 1.5 * (d - 1)) * [0.5, 0.85, 1.2, 1.55][p - 1] * (1 + 0.2 * S.age) * 1.09 ** Math.max(0, d - 5); const L = [];
    if (d % 5 === 0) { const k = d % 10 === 0 ? 'mammoth' : 'saber'; L.push(k); S.boss = k; b *= 0.7; if (d >= 15) L.push('saber'); } else S.boss = '';
    while (b > 0.4 && L.length < 30) { const z = Math.random(), k = d >= 14 && b > 14 && z < 0.12 ? 'mammoth' : d >= 9 && b > 6 && z < 0.3 ? 'saber' : d >= 3 && b > 2 && z < 0.6 ? 'boar' : 'wolf'; L.push(k); b -= MOB[k].cost; }
    S.raid = L.map((k, i) => [k, DAY + 4 + (i / Math.max(1, L.length)) * 42 + Math.random() * 4]);
  }
  const near1 = (S, m) => S.did.temple && near(S, 'temple', m, 8);
  function hound(R, m, dt) { // 收服的狗：跟著主人，看到野獸就去咬，受傷會趴下休息
    const S = R.S, D = MOB.dog, P = S.pl.find((q) => q.id === m.own); m.cd -= dt; m.at = 0; m.mv = 0;
    if (m.zz > 0) { m.zz -= dt; m.at = 3; if (m.zz <= 0) { m.zz = 0; m.h = D.hp; m.at = 0; } return; }
    m.h = Math.min(D.hp, m.h + dt * 1.2); const c = P && P.on ? P : R.camp0 || (R.camp0 = (() => { const [x, y] = camp(R); return { x, y }; })());
    let foe = null, bd = 7; for (const o of S.mob) if (!MOB[o.k].calm && o.md !== 2) { const d = Math.hypot(o.x - c.x, o.y - c.y); if (d < bd) { bd = d; foe = o; } }
    const g = foe || c, dx = g.x - m.x, dy = g.y - m.y, d = Math.hypot(dx, dy), stop = foe ? 0.7 + MOB[foe.k].r : 1.5;
    if (!foe && d > 10) { m.x = c.x + 0.6; m.y = c.y + 0.4; slide(R, m, 0, 0, D.r); return; }
    if (d > stop) { const v = Math.min(D.v, foe ? D.v : 1.6 + d * 1.1) * dt; slide(R, m, (dx / d) * v, (dy / d) * v, D.r); m.mv = 1; if (Math.abs(dx) > 0.1) m.d = dx < 0 ? -1 : 1; }
    else if (foe && m.cd <= 0) { m.cd = 0.85; const n = Math.round(D.dmg * (1 + 0.08 * S.day)); foe.h -= n; foe.mad = 8; say(R, 'bite', foe.x, foe.y, n + ':' + foe.i, m.own); if (foe.h <= 0) slay(R, foe, P); }
  }
  function slay(R, m, P) { // 不是玩家親手打倒的野獸
    const S = R.S, D = MOB[m.k]; if (!S.mob.includes(m)) return; S.mob.splice(S.mob.indexOf(m), 1); say(R, 'die', m.x, m.y, m.k); if (P) P.s.k++; if (D.give) give(R, P || null, D.give[0], D.give[1], m.x, m.y); if (D.more) give(R, P || null, D.more[0], D.more[1], m.x, m.y - 0.5);
  }
  function towers(R, dt) {
    const S = R.S; for (const q of S.st) { if (q.k !== 'tower' && q.k !== 'sling') continue; q.w = (q.w || 0) - dt; if (q.w > 0) continue; q.w = 0.3; const x = q.x + 0.5, y = q.y + 0.5; let foe = null, bd = q.k === 'tower' ? 6.5 : 7.5;
      for (const m of S.mob) if (!MOB[m.k].calm && m.md !== 2) { const d = Math.hypot(m.x - x, m.y - y); if (d < bd && !(q.k === 'sling' && d < 1.4)) { bd = d; foe = m; } } if (!foe) continue;
      if (q.k === 'tower') { q.w = 1.4; const n = S.age >= 4 ? 15 : 10; say(R, 'arrow', x, y - 1.6, foe.x.toFixed(1) + ':' + foe.y.toFixed(1)); foe.h -= n; say(R, 'hit', foe.x, foe.y, n + ':' + foe.i); if (foe.h <= 0) slay(R, foe, null); }
      else { q.w = 3.8; const fx = foe.x, fy = foe.y; say(R, 'lob', x, y - 1, fx.toFixed(1) + ':' + fy.toFixed(1)); for (const m of S.mob.slice()) if (!MOB[m.k].calm && Math.hypot(m.x - fx, m.y - fy) < 1.7) { m.h -= 24; say(R, 'hit', m.x, m.y, '24:' + m.i); if (m.h <= 0) slay(R, m, null); } } }
  }
  function beasts(R, dt) {
    const S = R.S, night = isNight(S), fires = S.st.filter(lit), men = S.pl.filter(upright);
    while (S.raid.length && S.raid[0][1] <= S.t) { const [k] = S.raid.shift(), xy = place(R, 9, 15); if (xy) { spawn(R, k, xy, 1); if (MOB[k].cost > 4) say(R, 'roar', xy[0], xy[1], k); } }
    if ((S.fa -= dt) <= 0) {
      S.fa = 6; const n = (k) => S.mob.filter((m) => m.k === k).length, p = active(S).length;
      if (!night && n('chick') < 3 + p) { const q = place(R, 7, 18, (t) => t === GRASS || t === WOODS); if (q) spawn(R, 'chick', q); }
      if (n('dog') - S.mob.filter((m) => m.own).length < 2) { const q = place(R, 8, 20, (t) => t === GRASS || t === WOODS); if (q) spawn(R, 'dog', q); }
      if (n('crab') < 2 + p) { const q = place(R, 7, 20, (t) => t === SAND); if (q) spawn(R, 'crab', q); }
      if (!night && S.day >= 3 && n('wolf') < Math.min(4, Math.floor(S.day / 3))) { const q = place(R, 10, 20, (t) => t === WOODS); if (q) spawn(R, 'wolf', q); }
    }
    if ((R.ft -= dt) <= 0) { R.ft = 0.5; flow(R); }
    for (const m of S.mob.slice()) {
      const D = MOB[m.k]; if (!S.mob.includes(m)) continue; let near = null, nd = 1e9;
      for (const P of men) { const d = Math.hypot(P.x - m.x, P.y - m.y); if (d < nd) { nd = d; near = P; } }
      if (m.own) { hound(R, m, dt); continue; }
      if (nd > 26 && !m.at && m.mad < 100) { S.mob.splice(S.mob.indexOf(m), 1); continue; }
      let v = D.v, vx = 0, vy = 0;
      const warm = fires.some((q) => Math.hypot(q.x + 0.5 - m.x, q.y + 0.5 - m.y) < warmR(q) - 0.1); if (warm && !D.calm) v *= 0.55; if (!D.calm && near1(S, m)) v *= 0.55;
      if (R.M.t[Math.floor(m.y) * N + Math.floor(m.x)] === WET && m.k !== 'crab') v *= 0.7;
      m.mad = Math.max(0, m.mad - (m.mad > 100 ? 0 : dt)); m.cd -= dt;
      if (m.st > 0) { m.st -= dt; m.mv = 0; m.at = m.st > 0 ? 2 : 0; if (m.md !== 2) continue; }
      if (m.md === 2) { // 天亮撤退
        if (near) { vx = m.x - near.x; vy = m.y - near.y; } m.a -= dt; if (m.a <= 0 || nd > 11) { S.mob.splice(S.mob.indexOf(m), 1); continue; } v = D.v * 1.3;
      } else if (D.calm) {
        if (near && (nd < 2.6 || (m.mad > 0 && nd < 6)) && m.k === 'chick') { vx = m.x - near.x; vy = m.y - near.y; }
        else { m.a -= dt; if (m.a <= 0) { m.a = 1 + Math.random() * 2.5; m.w = Math.random() < 0.45 ? -1 : Math.random() * 6.283; } if (m.w >= 0) { vx = Math.cos(m.w); vy = Math.sin(m.w); v *= 0.45; } }
      } else if (m.w > 0) { // 撲擊前搖，玩家來得及閃
        m.w -= dt; if (m.w <= 0) { m.w = 0; m.cd = 1.15; const P = near; const pup = S.mob.find((o) => o.own && !(o.zz > 0) && Math.hypot(o.x - m.x, o.y - m.y) < 1 + D.r); if (pup) { pup.h -= D.dmg * 0.8; if (pup.h <= 0) { pup.h = 0; pup.zz = 25; say(R, 'whine', pup.x, pup.y, 0, pup.own); } } if (P && nd < 1.05 + D.r) hurt(R, P, D.dmg * (warm ? 0.75 : 1) * (1 + 0.08 * Math.max(0, S.day - 4))); m.at = 0; }
      } else if (near && (m.mad > 0 || nd < 5.5)) {
        if (nd < 0.8 + D.r || (m.cd <= 0 && S.mob.some((o) => o.own && !(o.zz > 0) && Math.hypot(o.x - m.x, o.y - m.y) < 0.75 + D.r))) { if (m.cd <= 0) { m.w = 0.38; m.at = 1; say(R, 'lunge', m.x, m.y, m.k); } }
        else {
          const cx = Math.floor(m.x), cy = Math.floor(m.y), k = cy * N + cx, F = R.field; let bk = -1, bv = F ? F[k] : 65535;
          if (F) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) {
            const q = (cy + j) * N + cx + i; if (F[q] >= bv) continue;
            if (i && j && (blocked(R, cx + i, cy, true) || blocked(R, cx, cy + j, true) || blocked(R, cx + i, cy + j, true))) continue;
            bv = F[q]; bk = q;
          }
          if (bk >= 0) {
            const wall = R.grid.get(bk);
            if (wall && MAKE[wall.k].solid) { if (m.cd <= 0) { m.cd = 1; wall.h -= D.dmg * (D.smash || 1); if (wall.k === 'cwall') { m.h -= 12; say(R, 'hit', m.x, m.y, '12:' + m.i); if (m.h <= 0) { slay(R, m, null); break; } } R.ds.add(wall.i); say(R, 'bash', wall.x + 0.5, wall.y + 0.5, 0); if (wall.h <= 0) wreck(R, wall); } vx = (bk % N) + 0.5 - m.x; vy = Math.floor(bk / N) + 0.5 - m.y; if (Math.hypot(vx, vy) < 0.8 + D.r) vx = vy = 0; }
            else if (nd < 2.2) { vx = near.x - m.x; vy = near.y - m.y; } else { vx = (bk % N) + 0.5 - m.x; vy = Math.floor(bk / N) + 0.5 - m.y; }
          } else { vx = near.x - m.x; vy = near.y - m.y; }
        }
      } else { m.a -= dt; if (m.a <= 0) { m.a = 1.5 + Math.random() * 2; m.dr = Math.random() < 0.5 ? -1 : Math.random() * 6.283; } if (m.dr >= 0) { vx = Math.cos(m.dr); vy = Math.sin(m.dr); v *= 0.4; } }
      const l = Math.hypot(vx, vy); m.mv = l > 0.01 ? 1 : 0;
      if (l > 0.01) { slide(R, m, (vx / l) * v * dt, (vy / l) * v * dt, Math.min(0.42, D.r), true); if (Math.abs(vx) > 0.05) m.d = vx < 0 ? -1 : 1; }
      for (const o of S.mob) if (o !== m && !D.calm) { const dx = m.x - o.x, dy = m.y - o.y, q = Math.hypot(dx, dy), w = (D.r + MOB[o.k].r) * 0.9; if (q < w && q > 0.01) slide(R, m, (dx / q) * (w - q) * 0.4, (dy / q) * (w - q) * 0.4, Math.min(0.42, D.r), true); }
      if (!D.calm) { const q = R.grid.get(Math.floor(m.y) * N + Math.floor(m.x)); if (q && q.k === 'trap' && (q.f -= dt) <= 0) { q.f = 1.2; q.h--; m.h -= 20; R.ds.add(q.i); say(R, 'hit', m.x, m.y, 20); if (q.h <= 0) wreck(R, q); if (m.h <= 0) { slay(R, m, null); } } }
    }
  }

  /* ---------- 新的一天 ---------- */
  function dawn(R) {
    const S = R.S; S.t = 0; S.day++; R.camp0 = null;
    for (const k in S.nd) if (S.nd[k][0] <= 0 && S.nd[k][1] <= S.day && !R.grid.get(+k) && !S.pl.some((P) => Math.hypot(P.x - (k % N) - 0.5, P.y - Math.floor(k / N) - 0.5) < 1)) { delete S.nd[k]; R.dn.add(+k); }
    S.mob.forEach((m) => { if (!MOB[m.k].calm) { m.md = 2; m.a = 7; } }); S.raid = [];
    S.pl.forEach((P) => { if (P.on && (P.dead || P.dn)) { const [x, y] = P.dead ? camp(R) : [P.x, P.y]; Object.assign(P, { x, y, hp: 45, dn: 0, dead: 0, fo: Math.max(40, P.fo), wa: Math.max(40, P.wa), te: 80, tp: (P.tp || 0) + 1 }); } });
    const r = Math.random(), wet = S.day >= 2 ? 0.34 : 0, bad = S.day >= 4 ? 0.16 + Math.min(0.2, S.day * 0.012) : 0, k = r < bad ? 2 : r < bad + wet ? 1 : 0, a = 20 + Math.random() * 110;
    S.wx = { k, a, b: a + (k === 2 ? 60 : 50) + Math.random() * 35 }; S.boss = '';
    say(R, 'dawn', 0, 0, S.day);
  }

  function step(R, dt) {
    const S = R.S; if (S.ph !== 'play' || S.pz) return;
    if (!active(S).length) return;
    const before = S.t, w0 = weather(S); S.t += dt;
    if (S.day === 1 && !S.did.fire && S.t > DAY - 40) S.t = Math.max(before, DAY - 40); // 第一天：營火蓋好之前天不會黑

    if (before < DAY - 25 && S.t >= DAY - 25) { planRaid(R); say(R, 'dusk', 0, 0, S.boss || ''); }
    if (before < DAY && S.t >= DAY) say(R, 'night', 0, 0, S.day);
    if (S.t >= LEN) dawn(R);
    const night = isNight(S), wx = weather(S); if (wx && !w0) say(R, 'rain', 0, 0, wx);

    const barn = has(S, 'barn'), bed = S.st.find((q) => q.k === 'house') || S.st.find((q) => q.k === 'tent');
    for (const q of S.st.slice()) {
      if (lit(q)) {
        const roof = S.st.some((h) => ROOF[h.k] && Math.abs(h.x - q.x) < 2.5 && Math.abs(h.y - q.y) < 2.5);
        if (q.k === 'brazier') q.f = 100; else q.f -= dt * 0.5 * (wx && !roof ? (wx === 2 ? 2.2 : 1.5) : 1);
        for (const c of q.c.slice()) if ((c[1] -= dt) <= 0) { q.c.splice(q.c.indexOf(c), 1); S.inv[COOKED[c[0]]] = Math.min(cap(S), S.inv[COOKED[c[0]]] + (c[2] || 1)); R.di = true; R.ds.add(q.i); say(R, 'done', q.x + 0.5, q.y + 0.5, COOKED[c[0]] + ':' + (c[2] || 1)); }
        if (q.f <= 0) { q.f = 0; q.c.forEach((c) => S.inv[c[0]]++); if (q.c.length) R.di = true; q.c = []; R.ds.add(q.i); say(R, 'out', q.x + 0.5, q.y + 0.5, 0); }
      } else if (LIMIT[q.k] && q.f < LIMIT[q.k]) { const z = q.k === 'farm' ? 4 : 1, o = Math.floor(q.f * z); q.f = Math.min(LIMIT[q.k], q.f + dt * RATE[q.k] * (wx && q.k === 'rain' ? 5.5 : wx && q.k === 'farm' ? 1.5 : 1) * (barn ? 1.6 : 1)); if (Math.floor(q.f * z) !== o) { R.ds.add(q.i); if (q.k === 'farm' && q.f >= 1) say(R, 'ripe', q.x + 0.5, q.y + 0.5, 0); } }
    }

    const cold = 1 + 0.06 * (S.day - 1);
    for (const P of S.pl) {
      if (P.on && P.dead && bed) { P.dt = (P.dt || (bed.k === 'house' ? 20 : 40)) - dt; if (P.dt <= 0) { P.dt = 0; Object.assign(P, { x: bed.x + 0.5, y: bed.y + 0.8, hp: 40, dead: 0, fo: Math.max(35, P.fo), wa: Math.max(35, P.wa), te: 70, tp: (P.tp || 0) + 1 }); say(R, 'up', P.x, P.y, 0, P.id); } }
      if (!P.on || P.dead) continue;
      P.cd = Math.max(0, P.cd - dt); P.sk = Math.max(0, (P.sk || 0) - dt);
      if (P.dn > 0) {
        const helpers = S.pl.filter((Q) => upright(Q) && Q.in && Q.in.h && Math.hypot(Q.x - P.x, Q.y - P.y) < 1.55);
        if (helpers.length) { P.rv += (dt / 2.6) * helpers.reduce((n, Q) => n + (Q.c === HEAL ? 2 : 1), 0); if (P.rv >= 1) { stand(P, 40); helpers.forEach((Q) => Q.s.r++); say(R, 'up', P.x, P.y, 0, P.id); } }
        else { P.rv = Math.max(0, P.rv - dt * 0.5); P.dn -= dt; if (P.dn <= 0) { P.dn = 0; P.dead = 1; say(R, 'gone', P.x, P.y, 0, P.id); } }
        continue;
      }
      P.fo = Math.max(0, P.fo - dt * 0.27); P.wa = Math.max(0, P.wa - dt * 0.34);
      const fire = S.st.some((q) => lit(q) && Math.hypot(q.x + 0.5 - P.x, q.y + 0.5 - P.y) < warmR(q)), rq = S.st.find((q) => ROOF[q.k] && Math.abs(q.x + 0.5 - P.x) < 1.3 && Math.abs(q.y + 0.5 - P.y) < 1.3), roof = !!rq;
      P.wm = fire ? 1 : 0; P.rf = roof ? 1 : 0;
      let te = night ? -0.95 * cold : wx ? 0 : 3;
      if (wx && !roof) te -= wx === 2 ? 1.5 : 0.7;
      if (te < 0) te *= (S.tech.coat ? 0.55 : 1) * (S.tech.torch && night ? 0.75 : 1) * (roof ? (rq.k === 'house' ? 0.1 : rq.k === 'tent' ? 0.35 : 0.5) : 1);
      if (fire) te = Math.max(te, 0) + 6;
      P.te = Math.max(0, Math.min(100, P.te + te * dt));
      const loss = (P.fo <= 0 ? 0.9 : 0) + (P.wa <= 0 ? 1.1 : 0) + (P.te <= 0 ? 1.5 : 0);
      if (loss) hurt(R, P, loss * dt, 1); else if (P.fo > 30 && P.wa > 30 && P.te > 25) P.hp = Math.min(100, P.hp + dt * (0.45 + (roof ? ROOF[rq.k] * (night ? 1 : 0.5) : 0) + (S.did.stones && near(S, 'stones', P, 6) ? 1 : 0) + (S.did.temple && near(S, 'temple', P, 8) ? 2 : 0)));
      if (P.hp > 0 && S.pl.some((Q) => Q !== P && Q.c === HEAL && upright(Q) && Math.hypot(Q.x - P.x, Q.y - P.y) < 3.5)) P.hp = Math.min(100, P.hp + dt * 0.9);
      if (P.in && P.in.h && P.cd <= 0 && !P.dn) use(R, P);
    }
    beasts(R, dt); towers(R, dt);
    const L = active(S); if (L.length && L.every((P) => P.dn > 0 || P.dead)) { S.ph = 'end'; say(R, 'over', 0, 0, S.day); }
  }

  root.SIM = { ROLE, AGE, met, cap, isFire, ROOF, YIELD, LIMIT, cost, open, N, DAY, LEN, MAXP, ITEM, FOOD, NODE, MAKE, MOB, DIR, DEEP, WET, SAND, GRASS, WOODS, ROCKY, POND, rng, hash, noise, gen, fresh, wrap, blocked, slide, target, verb, can, spot, best, order, join, step, nodeAt, empty, isNight, weather, active, upright, lit, camp, planRaid };
})(typeof window === 'undefined' ? globalThis : window);
