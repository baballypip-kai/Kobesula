/*
 * 成語島冒險（兒童版，第二版第一批）
 * - 和舊版共用 ../data/idioms.json、../data/zhuyin.json、../js/zhuyin.js（只讀，不改舊版）
 * - 兒童版專用的漫畫故事和布景在 data/stories.json；新加的成語沒有故事時，會用舊版的 emoji 和簡短意思
 * - 不用聲音也能玩：聲音預設關閉，家長區可以打開
 * - 主角：大黑貓「喵吉拉」、大螃蟹「陳大蟹」、火雞「阿雞哥」
 * - 每座島：看故事 → 隨機兩個小遊戲（接字、吹泡泡、釣魚、翻翻卡）→ 貼紙和貝殼
 * - 第一版的拼字、看圖選、圖對不對，搬到「複習島」
 */
(function () {
  'use strict';

  const KEY = 'chengyu.kids.v1';
  const SPEED = +(window.__kidsSpeed || 1); // 只給自動測試加快用
  const app = document.getElementById('app');
  const overlay = document.getElementById('overlay');
  const S = { idioms: [], z: null, story: {}, save: null, combo: 0, sail: null };

  // ---------- 存檔 ----------
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  };
  function load() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
    s.done = s.done || {};                 // 成語 → 最好的星星數
    s.shells = s.shells || 0;              // 貝殼
    s.chestDate = s.chestDate || '';       // 最後一次開寶箱的日子
    s.settings = Object.assign({ sound: false, limit: 3, openAll: false }, s.settings || {});
    if (!s.day || s.day.date !== today()) s.day = { date: today(), count: 0 };
    return s;
  }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(S.save)); } catch (e) { /* 存不了也能玩 */ } };

  // ---------- 小工具 ----------
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const zy = t => `<span class="zy">${Zhuyin.toHTML(S.z.annotate(t))}</span>`;
  const plain = t => Zhuyin.stripOverrides(t);
  const tz = tok => `<span class="zy">${Zhuyin.toHTML([tok])}</span>`;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* 不支援震動 */ } };
  const starsTotal = () => Object.values(S.save.done).reduce((a, b) => a + b, 0);
  const cn = n => ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][n] || String(n);
  function updateBar(bump) {
    const st = document.getElementById('starCount'), sh = document.getElementById('shellCount');
    st.textContent = `⭐ ${starsTotal()}`;
    sh.textContent = `🐚 ${S.save.shells}`;
    if (bump) { sh.classList.remove('bump'); void sh.offsetWidth; sh.classList.add('bump'); }
  }

  // 聲音（家長區打開才會響）
  let actx;
  function beep(ok) {
    if (!S.save.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      (ok ? [523, 659, 784] : [300, 220]).forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.frequency.value = f;
        g.gain.setValueAtTime(.12, actx.currentTime + i * .1);
        g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + i * .1 + .2);
        o.connect(g); g.connect(actx.destination);
        o.start(actx.currentTime + i * .1); o.stop(actx.currentTime + i * .1 + .22);
      });
    } catch (e) { /* 沒聲音也沒關係 */ }
  }
  function speak(text) {
    if (!S.save.settings.sound || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(plain(text));
    u.lang = 'zh-TW'; u.rate = .8;
    const v = speechSynthesis.getVoices().find(v => /zh[-_]TW/i.test(v.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  const speakBtn = text => S.save.settings.sound
    ? `<button class="speak" data-say="${esc(plain(text))}" aria-label="唸給我聽">🔊</button>` : '';

  // ---------- 三位主角（原創 SVG，會眨眼、搖尾巴、夾夾子、開屏） ----------
  const CAT = cls => `<svg class="ch cat ${cls || ''}" viewBox="0 0 120 120" aria-label="喵吉拉">
    <g class="tail"><path d="M88 96 Q118 88 110 56" stroke="#2b2b3a" stroke-width="10" fill="none" stroke-linecap="round"/></g>
    <ellipse cx="60" cy="92" rx="32" ry="24" fill="#2b2b3a"/>
    <ellipse cx="46" cy="114" rx="10" ry="6" fill="#3a3a4d"/><ellipse cx="74" cy="114" rx="10" ry="6" fill="#3a3a4d"/>
    <path d="M27 44 L31 10 L54 30 Z" fill="#2b2b3a"/><path d="M93 44 L89 10 L66 30 Z" fill="#2b2b3a"/>
    <path d="M32 36 L34 19 L46 30 Z" fill="#ff9fb2"/><path d="M88 36 L86 19 L74 30 Z" fill="#ff9fb2"/>
    <ellipse cx="60" cy="50" rx="34" ry="30" fill="#2b2b3a"/>
    <g class="eyes">
      <ellipse cx="46" cy="47" rx="10" ry="12" fill="#ffd84d"/><ellipse cx="74" cy="47" rx="10" ry="12" fill="#ffd84d"/>
      <ellipse cx="47" cy="49" rx="4" ry="8" fill="#111"/><ellipse cx="75" cy="49" rx="4" ry="8" fill="#111"/>
      <circle cx="49" cy="44" r="2.4" fill="#fff"/><circle cx="77" cy="44" r="2.4" fill="#fff"/>
    </g>
    <path d="M56 60 L64 60 L60 65 Z" fill="#ff8fa3"/>
    <path d="M60 65 Q56 71 51 68 M60 65 Q64 71 69 68" stroke="#ff8fa3" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <g stroke="#cfcfe0" stroke-width="1.6" stroke-linecap="round"><path d="M40 60 L18 56 M40 64 L18 66 M80 60 L102 56 M80 64 L102 66"/></g>
    <path d="M34 76 Q60 88 86 76 L86 84 Q60 96 34 84 Z" fill="#e74c3c"/>
    <circle cx="60" cy="90" r="5" fill="#ffc93c"/>
  </svg>`;

  const CRAB = cls => `<svg class="ch crab ${cls || ''}" viewBox="0 0 120 120" aria-label="陳大蟹">
    <g stroke="#e0482a" stroke-width="5" stroke-linecap="round" fill="none">
      <path d="M26 84 L8 92 M26 92 L10 104 M94 84 L112 92 M94 92 L110 104"/>
      <path d="M32 72 Q18 60 20 44 M88 72 Q102 60 100 44"/>
    </g>
    <g class="claw-l"><path d="M20 46 Q4 40 8 22 Q12 10 24 14 L22 26 L32 22 Q36 40 20 46 Z" fill="#ff5e3a"/></g>
    <g class="claw-r"><path d="M100 46 Q116 40 112 22 Q108 10 96 14 L98 26 L88 22 Q84 40 100 46 Z" fill="#ff5e3a"/></g>
    <path d="M48 60 L44 36 M72 60 L76 36" stroke="#e0482a" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="60" cy="80" rx="38" ry="25" fill="#ff5e3a"/>
    <ellipse cx="60" cy="86" rx="26" ry="13" fill="#ff8a65"/>
    <g class="eyes">
      <circle cx="44" cy="33" r="9" fill="#fff"/><circle cx="76" cy="33" r="9" fill="#fff"/>
      <circle cx="45" cy="34" r="4.5" fill="#111"/><circle cx="77" cy="34" r="4.5" fill="#111"/>
      <circle cx="46.5" cy="32" r="1.5" fill="#fff"/><circle cx="78.5" cy="32" r="1.5" fill="#fff"/>
    </g>
    <path d="M50 80 Q60 90 70 80" stroke="#7a1f0f" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="38" cy="78" r="5" fill="#ffb4a2"/><circle cx="82" cy="78" r="5" fill="#ffb4a2"/>
  </svg>`;

  const TURKEY = cls => `<svg class="ch turkey ${cls || ''}" viewBox="0 0 120 120" aria-label="阿雞哥">
    <g class="fan">
      ${[['#e74c3c', -64], ['#ff9f43', -32], ['#ffc93c', 0], ['#2ecc71', 32], ['#36b5e8', 64]].map(([c, a]) =>
        `<ellipse cx="60" cy="34" rx="12" ry="32" fill="${c}" transform="rotate(${a} 60 74)"/>`).join('')}
    </g>
    <path d="M50 112 L46 119 M50 112 L52 119 M70 112 L68 119 M70 112 L74 119" stroke="#f5a623" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="60" cy="84" rx="28" ry="28" fill="#8b5a2b"/>
    <ellipse cx="60" cy="92" rx="17" ry="17" fill="#b07a45"/>
    <ellipse cx="34" cy="86" rx="9" ry="16" fill="#6e4520" transform="rotate(18 34 86)"/>
    <ellipse cx="86" cy="86" rx="9" ry="16" fill="#6e4520" transform="rotate(-18 86 86)"/>
    <circle cx="60" cy="54" r="17" fill="#c98a5a"/>
    <g class="eyes">
      <circle cx="53" cy="51" r="4" fill="#111"/><circle cx="67" cy="51" r="4" fill="#111"/>
      <circle cx="54.3" cy="49.6" r="1.4" fill="#fff"/><circle cx="68.3" cy="49.6" r="1.4" fill="#fff"/>
    </g>
    <path d="M55 57 L65 57 L60 65 Z" fill="#f5a623"/>
    <path d="M63 60 Q70 70 64 76 Q59 70 61 60 Z" fill="#e53935"/>
    <path d="M52 38 Q60 30 68 38" stroke="#6e4520" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`;

  const BOAT = `<div class="crew">${CAT('xs')}${CRAB('xs')}${TURKEY('xs')}</div>
    <svg class="hull" viewBox="0 0 120 34" aria-hidden="true">
      <path d="M2 4 H118 L102 32 H18 Z" fill="#c0392b"/>
      <path d="M2 4 H118 L114 12 H6 Z" fill="#e74c3c"/>
      <circle cx="40" cy="20" r="4" fill="#ffe07a"/><circle cx="60" cy="20" r="4" fill="#ffe07a"/><circle cx="80" cy="20" r="4" fill="#ffe07a"/>
    </svg>`;

  const CHEST = `<svg viewBox="0 0 170 150" aria-hidden="true">
    <g class="glow"><circle cx="85" cy="62" r="58" fill="#fff6b0" opacity=".85"/>
      <text x="40" y="30" font-size="22">✨</text><text x="112" y="40" font-size="22">✨</text><text x="70" y="58" font-size="30">🐚</text></g>
    <rect x="20" y="70" width="130" height="70" rx="10" fill="#b5651d"/>
    <rect x="20" y="70" width="130" height="14" fill="#8b4513"/>
    <rect x="78" y="70" width="14" height="70" fill="#ffc93c"/>
    <rect x="72" y="82" width="26" height="22" rx="5" fill="#ffe07a" stroke="#c98a00" stroke-width="3"/>
    <g class="lid"><path d="M20 70 Q20 30 85 30 Q150 30 150 70 Z" fill="#d2843a"/>
      <rect x="78" y="30" width="14" height="40" fill="#ffc93c"/></g>
  </svg>`;

  // ---------- 成語資料 ----------
  function storyOf(it) {
    const s = S.story[it.idiom];
    if (s) return s;
    return { pic: it.emoji || '🏝️', bg: 'sea', panels: [[it.emoji || '🏝️', it.short || it.idiom]] };
  }
  const bgOf = it => 'bg-' + (storyOf(it).bg || 'sea');
  // 選錯誤答案時避開「容易混淆」的一對（例如 畫蛇添足↔畫龍點睛）
  function others(it, n) {
    const avoid = new Set([it.idiom, ...(it.related || []), ...(it.synonyms || [])]);
    return shuffle(S.idioms.filter(o => !avoid.has(o.idiom) && !(o.related || []).includes(it.idiom))).slice(0, n);
  }
  // 整個成語一起標注音，破音字（例如 塞翁失馬 的 塞）才會唸對
  const toksOf = it => S.z.annotate(it.idiom).filter(t => t.zy !== null);
  // 別的成語裡的字，當干擾字
  function decoys(it, n) {
    const chars = new Set([...it.idiom]);
    const pool = [];
    others(it, 8).forEach(o => toksOf(o).forEach(t => {
      if (!chars.has(t.ch) && !pool.some(p => p.ch === t.ch)) pool.push(t);
    }));
    return shuffle(pool).slice(0, n);
  }
  const isDone = it => !!S.save.done[it.idiom];
  function unlockedIndex() {
    if (S.save.settings.openAll) return S.idioms.length - 1;
    let i = 0;
    while (i < S.idioms.length && isDone(S.idioms[i])) i++;
    return Math.min(i, S.idioms.length - 1);
  }
  const playsLeft = () => S.save.settings.limit === 0 ? Infinity : Math.max(0, S.save.settings.limit - S.save.day.count);

  // ---------- 畫面切換 ----------
  let loopId = 0;
  function stopGame() { loopId++; }
  // 遊戲動畫：每一格呼叫 fn(經過毫秒)，換畫面時自動停
  function runLoop(fn) {
    const id = ++loopId;
    let last = performance.now();
    const step = now => {
      if (id !== loopId) return;
      const dt = Math.min(50, now - last) * SPEED;
      last = now;
      if (fn(dt) !== false) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function show(html) {
    stopGame();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    closeOverlay();
    app.innerHTML = html;
    window.scrollTo(0, 0);
  }
  function popup(html) {
    overlay.innerHTML = `<div class="pop">${html}</div>`;
    overlay.hidden = false;
  }
  function closeOverlay() { overlay.hidden = true; overlay.innerHTML = ''; }
  function confetti() {
    const box = document.createElement('div');
    box.className = 'confetti';
    const bits = ['⭐', '🎉', '✨', '🌟', '🎊', '🐚'];
    for (let i = 0; i < 26; i++) {
      const b = document.createElement('i');
      b.textContent = bits[i % bits.length];
      b.style.left = Math.random() * 100 + 'vw';
      b.style.animationDelay = Math.random() * .6 + 's';
      box.appendChild(b);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 2600);
  }

  // ---------- 立體地圖 ----------
  const GAP = 150;
  const isleX = i => 50 + 26 * Math.sin(i * 1.1);   // 百分比
  const isleY = i => 30 + i * GAP;                   // px
  const boatPos = i => {
    const x = isleX(i);
    return { left: `calc(${x}% ${x < 50 ? '+' : '-'} 100px)`, top: `${isleY(i) + 92}px` };
  };

  function renderMap() {
    const top = unlockedIndex();
    const left = playsLeft();
    const anyDone = S.idioms.some(isDone);
    const msg = left === 0 ? '今天玩夠了，明天見！'
      : left === Infinity ? '我們出發去冒險吧！'
      : `今天還可以玩${cn(left)}座島`;
    const n = S.idioms.length;
    const H = isleY(n - 1) + 190;
    const pts = S.idioms.map((_, i) => [isleX(i), isleY(i) + 50]);
    const route = pts.map((p, i) => {
      if (!i) return `M${p[0]} ${p[1]}`;
      const q = pts[i - 1], m = (q[1] + p[1]) / 2;
      return `C${q[0]} ${m} ${p[0]} ${m} ${p[0]} ${p[1]}`;
    }).join(' ');
    const isles = S.idioms.map((it, i) => {
      const st = storyOf(it);
      const locked = i > top;
      const done = S.save.done[it.idiom] || 0;
      const next = !locked && !done && i === top;
      return `<button class="isle${locked ? ' locked' : ''}${next ? ' next' : ''}" data-isle="${i}" ${locked ? 'aria-disabled="true"' : ''}
          style="left:${isleX(i)}%;top:${isleY(i)}px">
        <span class="num">${i + 1}</span>
        <span class="land"><span class="thing">${esc(st.pic)}</span>${locked ? '<span class="cloud">☁️</span>' : ''}</span>
        <span class="name">${zy(it.idiom)}</span>
        <span class="stars">${done ? '⭐'.repeat(done) : ''}</span>
      </button>`;
    }).join('');
    const sail = S.sail; S.sail = null;
    const at = boatPos(sail ? sail.from : top);
    show(`
      <div class="map-head">
        <h1 class="map-title">${zy('成語島')}</h1>
        <button class="jelly review-btn" data-act="review" ${anyDone ? '' : 'disabled'}>🔁 ${zy('複習島')}</button>
      </div>
      <div class="talk">${CAT('bob')}<div class="bubble">${zy(msg)}</div></div>
      <div class="map" style="height:${H}px">
        <svg class="route" viewBox="0 0 100 ${H}" preserveAspectRatio="none" style="height:${H}px" aria-hidden="true">
          <path d="${route}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="5" stroke-dasharray="2 12" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        </svg>
        ${isles}
        <div class="boat" id="boat" style="left:${at.left};top:${at.top}"><div class="rock">${BOAT}</div></div>
      </div>
      <button class="parent-gate" id="gate" aria-label="家長區（按住兩秒）">⚙️<span class="ring"></span></button>
      <div class="gate-hint">家長請按住 2 秒</div>
    `);
    const boat = document.getElementById('boat');
    if (sail) {
      // 小船從剛完成的島開到下一座島
      const to = boatPos(sail.to);
      setTimeout(() => { boat.style.left = to.left; boat.style.top = to.top; }, 450);
    }
    if (top > 1 || sail) setTimeout(() => boat.scrollIntoView({ block: 'center', behavior: 'smooth' }), 150);
    holdGate(document.getElementById('gate'), renderParent);
    if (S.save.chestDate !== today()) setTimeout(showChest, sail ? 2200 : 500);
  }

  function holdGate(el, fn) {
    let t;
    const start = e => { e.preventDefault(); el.classList.add('holding'); t = setTimeout(() => { el.classList.remove('holding'); buzz(40); fn(); }, 2000); };
    const stop = () => { clearTimeout(t); el.classList.remove('holding'); };
    el.addEventListener('pointerdown', start);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, stop));
    el.addEventListener('contextmenu', e => e.preventDefault());
  }

  // 每天一個寶箱
  function showChest() {
    if (!app.querySelector('.map') || !overlay.hidden || S.save.chestDate === today()) return;
    popup(`<h2>${zy('今天的寶箱')}</h2>
      <button class="chest" data-act="chest" aria-label="打開寶箱">${CHEST}</button>
      <div id="chestMsg" style="font-size:24px">${zy('點一下打開！')}</div>`);
  }
  function openChest(btn) {
    if (S.save.chestDate === today()) return;
    const n = 5 + Math.floor(Math.random() * 6);
    S.save.chestDate = today();
    S.save.shells += n;
    persist(); updateBar(true);
    btn.classList.add('open'); buzz([30, 30, 60]); beep(true);
    document.getElementById('chestMsg').innerHTML = `<div class="shells">🐚 +${n}</div>${zy('收好貝殼，出發冒險吧！')}
      <div class="navrow"><button class="big go" data-act="close">▶</button></div>`;
  }

  function seeYouTomorrow() {
    popup(`
      <div class="row">${CAT('wave')}${CRAB('wave')}${TURKEY('wave dance')}</div>
      <h2>${zy('明天見！')}</h2>
      <p style="font-size:24px">${zy('今天的冒險結束了，去看看貼紙簿吧！')}</p>
      <div class="navrow"><button class="big" data-act="book">📒 ${zy('貼紙簿')}</button></div>
    `);
  }

  // ---------- 一座島：故事 → 兩個小遊戲 → 貼紙 ----------
  const GAMES = ['catch', 'bubbles', 'fish', 'memory'];
  const ICON = { story: '📖', catch: '🧺', bubbles: '💭', fish: '🎣', memory: '🃏', puzzle: '🧩', pick: '🖼️', yesno: '⭕', reward: '🎁', reviewdone: '🎁' };
  let R = null; // 這一輪的狀態

  function startIsland(i) {
    if (playsLeft() === 0) { seeYouTomorrow(); return; }
    const it = S.idioms[i];
    const games = S.idioms.length >= 3 ? shuffle(GAMES).slice(0, 2) : ['catch', 'bubbles'];
    R = { i, it, st: storyOf(it), panel: 0, mistakes: 0, queue: ['story', ...games, 'reward'], step: -1 };
    advance();
  }
  function startReview() {
    if (playsLeft() === 0) { seeYouTomorrow(); return; }
    const done = S.idioms.filter(isDone);
    if (!done.length) return;
    // 一輪三題：從學過的成語挑三個（學過的不到三個就重複），三種玩法各一題
    const its = shuffle(done).slice(0, 3);
    while (its.length < 3) its.push(pick(done));
    const kinds = S.idioms.length >= 3 ? shuffle(['puzzle', 'pick', 'yesno']) : ['puzzle', 'puzzle', 'puzzle'];
    R = { review: true, mistakes: 0, seen: its, queue: [...its.map((it, k) => ({ kind: kinds[k], it })), 'reviewdone'], step: -1 };
    advance();
  }
  function advance() {
    R.step++;
    let k = R.queue[R.step];
    if (typeof k === 'object') {
      // 複習島：每一題換一個成語
      R.it = k.it; R.st = storyOf(k.it); R.i = S.idioms.indexOf(k.it); k = k.kind;
    }
    ({
      story: () => { R.panel = 0; renderStory(); },
      catch: gameCatch, bubbles: gameBubbles, fish: gameFish, memory: gameMemory,
      puzzle: renderPuzzle, pick: () => renderQuiz('pick'), yesno: () => renderQuiz('yesno'),
      reward: renderSticker, reviewdone: renderReviewDone,
    })[k]();
  }
  const steps = () => `<div class="steps">${R.queue.map((k, n) =>
    `<span class="${n === R.step ? 'on' : n < R.step ? 'done' : ''}">${n < R.step ? '✅' : ICON[typeof k === 'object' ? k.kind : k]}</span>`).join('')}</div>`;

  function renderStory() {
    const { st, it } = R;
    const n = st.panels.length;
    if (R.panel >= n) {
      show(`${steps()}
        <div class="stage ${bgOf(it)} panel reveal">
          <div class="scene">${esc(st.pic)}</div>
          <div class="word">${zy(it.idiom)}</div>
          <div class="cap short">${zy(it.short || '')}</div>
          ${speakBtn(it.idiom + '。' + (it.short || ''))}
        </div>
        <div class="talk" style="margin-top:12px">${CAT('bob')}<div class="bubble">${zy('記住了嗎？我們來玩遊戲！')}</div></div>
        <div class="navrow"><button class="big alt" data-act="prev">◀</button><button class="big go" data-act="play">${zy('開始玩')} ▶</button></div>`);
      speak(it.idiom + '。' + (it.short || ''));
      return;
    }
    const [scene, cap] = st.panels[R.panel];
    show(`${steps()}
      <div class="stage ${bgOf(it)} panel">
        <div class="scene">${esc(scene)}</div>
        <div class="cap">${zy(cap)}</div>
        <div class="dots">${st.panels.map((_, k) => `<i class="${k === R.panel ? 'on' : ''}"></i>`).join('')}</div>
        <div>${speakBtn(cap)}</div>
      </div>
      <div class="talk" style="margin-top:12px">${CAT('bob')}<div class="bubble">${zy(R.panel === 0 ? '喵吉拉來講故事囉[˙ㄌㄨㄛ]！' : '然後呢？')}</div></div>
      <div class="navrow">
        <button class="big alt" data-act="prev" ${R.panel === 0 ? 'disabled' : ''}>◀</button>
        <button class="big" data-act="next">▶</button>
      </div>`);
    speak(cap);
  }

  // 收集字的格子：還沒收到的字淡淡的當提示
  const hud = (toks, got, blank) => `<div class="hud" id="hud">${toks.map((t, k) =>
    k === blank ? `<b class="blank">？</b>`
      : `<b class="${blank !== undefined || k < got ? 'got' : ''}" style="${blank !== undefined || k < got ? '' : 'opacity:.45'}">${tz(t)}</b>`).join('')}</div>`;
  const fieldSize = f => ({ W: f.clientWidth || 360, H: f.clientHeight || 420 });
  const posOf = (el, x, y) => { el.style.transform = `translate(${x}px, ${y}px)`; };
  function starPop(field, x, y) {
    const s = document.createElement('div');
    s.className = 'pop-star'; s.textContent = '⭐';
    s.style.left = x + 'px'; s.style.top = y + 'px';
    field.appendChild(s); setTimeout(() => s.remove(), 700);
  }

  // ---------- 小遊戲 1：阿雞哥接字 ----------
  function gameCatch() {
    const { it } = R;
    const toks = toksOf(it);
    const bad = decoys(it, 5);
    show(`${steps()}
      <div class="talk">${TURKEY('sm dance')}<div class="bubble">${zy('拖著阿[ㄚ]雞哥，照順序接字！')}</div></div>
      ${hud(toks, 0)}
      <div class="stage ${bgOf(it)} field" id="field" data-game="catch">
        <div class="player" id="player"><span class="basket"></span>${TURKEY('')}</div>
      </div>`);
    const field = document.getElementById('field'), player = document.getElementById('player');
    let { W, H } = fieldSize(field);
    const g = R.g = { got: 0, items: [], t: 900, since: 0, px: W / 2 - 48, tx: W / 2 - 48, done: false };
    const aim = e => {
      const r = field.getBoundingClientRect();
      g.tx = Math.max(0, Math.min(W - 96, e.clientX - r.left - 48));
    };
    let down = false;
    field.addEventListener('pointerdown', e => { down = true; aim(e); });
    field.addEventListener('pointermove', e => { if (down) aim(e); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => field.addEventListener(ev, () => { down = false; }));

    function spawn() {
      const need = toks[g.got];
      const has = g.items.some(x => !x.bounced && x.tok.ch === need.ch);
      const useNeed = !has && (g.since >= 1 || Math.random() < .7);
      const tok = useNeed ? need : pick([...bad, ...toks.filter(t => t.ch !== need.ch)]);
      g.since = useNeed ? 0 : g.since + 1;
      const el = document.createElement('div');
      el.className = 'fall';
      el.innerHTML = tz(tok);
      field.appendChild(el);
      g.items.push({ el, tok, x: Math.random() * (W - 66), y: -80, vx: 0, vy: H / 5000, bounced: false });
    }
    runLoop(dt => {
      ({ W, H } = fieldSize(field));
      g.t += dt;
      if (g.t >= 1300 && g.items.filter(x => !x.bounced).length < 4) { g.t = 0; spawn(); }
      const sp = .7 * dt;
      g.px += Math.max(-sp, Math.min(sp, g.tx - g.px));
      posOf(player, g.px, 0);
      for (const x of g.items) {
        if (x.bounced) { x.vy += .0012 * dt; x.x += x.vx * dt; }
        x.y += x.vy * dt;
        posOf(x.el, x.x, x.y);
        const bottom = x.y + 74;
        if (!x.bounced && bottom >= H - 64 && bottom <= H - 24 && Math.abs(x.x + 33 - (g.px + 48)) < 52) {
          if (x.tok.ch === toks[g.got].ch) {
            x.gone = true; x.el.remove();
            g.got++; buzz(20); starPop(field, g.px + 30, H - 140);
            document.getElementById('hud').outerHTML = hud(toks, g.got);
            if (g.got === toks.length) { g.done = true; setTimeout(() => cheer(advance), 300); return false; }
          } else {
            // 接錯了：字彈開，不算錯
            x.bounced = true; x.el.classList.add('bad'); x.vy = -.35; x.vx = x.x + 33 > g.px + 48 ? .2 : -.2; buzz(40);
          }
        }
        if (x.y > H + 20 || x.x < -90 || x.x > W + 20) { x.gone = true; x.el.remove(); }
      }
      g.items = g.items.filter(x => !x.gone);
    });
  }

  // ---------- 小遊戲 2：陳大蟹吹泡泡 ----------
  function gameBubbles() {
    const { it } = R;
    const toks = toksOf(it);
    const mode = Math.random() < .5 ? 'order' : 'blank';
    const blank = mode === 'blank' ? Math.floor(Math.random() * toks.length) : undefined;
    const d = decoys(it, 2);
    const list = mode === 'order' ? shuffle([...toks, ...d]) : shuffle([toks[blank], toks[blank], d[0], d[0], d[1] || d[0], d[1] || d[0]]);
    const tip = mode === 'order' ? '照順序戳泡[ㄆㄠˋ]泡[ㄆㄠˋ]！' : '哪個字不見了？戳那個泡[ㄆㄠˋ]泡[ㄆㄠˋ]！';
    show(`${steps()}
      <div class="talk">${CRAB('sm walk')}<div class="bubble">${zy(tip)}</div></div>
      ${hud(toks, 0, blank)}
      <div class="stage ${bgOf(it)} field" id="field" data-game="bubbles" data-mode="${mode}">
        ${list.map((t, k) => `<button class="bub" data-bub="${k}">${tz(t)}</button>`).join('')}
        <div class="blower">${CRAB('sm walk')}</div>
      </div>`);
    const field = document.getElementById('field');
    let { W, H } = fieldSize(field);
    const g = R.g = {
      got: 0, done: false,
      items: list.map((tok, k) => ({ tok, el: field.querySelector(`[data-bub="${k}"]`), x: Math.random() * (W - 84), y: H * .25 + k * (H * .75 / list.length), ph: Math.random() * 6, vy: H / 7000 * (.8 + Math.random() * .4) })),
      tap(k, btn) {
        if (g.done) return;
        const b = g.items[k];
        if (!b || b.popped) return;
        const right = mode === 'order' ? b.tok.ch === toks[g.got].ch : b.tok.ch === toks[blank].ch;
        if (right) {
          b.popped = true; btn.style.setProperty('--t', btn.style.transform); btn.classList.add('popped'); buzz(20);
          starPop(field, b.x + 20, b.y);
          if (mode === 'order') {
            g.got++;
            document.getElementById('hud').outerHTML = hud(toks, g.got);
            if (g.got < toks.length) return;
          } else document.getElementById('hud').outerHTML = hud(toks, 0, -1);
          g.done = true; setTimeout(() => cheer(advance), 400);
        } else if (mode === 'order' && toks.some(t => t.ch === b.tok.ch)) {
          // 字是對的，只是順序還沒到：提醒，不算錯
          btn.classList.remove('no'); void btn.offsetWidth; btn.classList.add('no'); buzz(60); oops('要照順序喔！');
        } else {
          btn.classList.remove('no'); void btn.offsetWidth; btn.classList.add('no');
          R.mistakes++; oops();
        }
      },
    };
    let t = 0;
    runLoop(dt => {
      ({ W, H } = fieldSize(field));
      t += dt;
      for (const b of g.items) {
        if (b.popped) continue;
        b.y -= b.vy * dt;
        if (b.y < -96) { b.y = H + Math.random() * 40; b.x = Math.random() * (W - 84); }
        posOf(b.el, b.x + Math.sin(b.ph + t / 700) * 12, b.y);
      }
    });
  }

  // ---------- 小遊戲 3：喵吉拉釣魚 ----------
  function gameFish() {
    const { it, st } = R;
    const opts = shuffle([it, ...others(it, 2)]);
    const fishes = ['🐟', '🐠', '🐡'];
    show(`${steps()}
      <div class="talk">${CAT('sm')}<div class="bubble">${zy('喵吉拉想的是哪條魚？')}</div></div>
      <div class="stage ${bgOf(it)} field fishing" id="field" data-game="fish">
        <div class="dock">${CAT('')}<div class="think">${esc(st.pic)}</div></div>
        <div class="water"></div>
        ${opts.map((o, k) => `<button class="fish" data-fish="${k}" data-word="${esc(o.idiom)}"><span class="body">${fishes[k]}</span><span class="tag">${zy(o.idiom)}</span></button>`).join('')}
      </div>`);
    const field = document.getElementById('field');
    let { W, H } = fieldSize(field);
    const g = R.g = {
      done: false,
      items: opts.map((o, k) => ({ o, el: field.querySelector(`[data-fish="${k}"]`), x: Math.random() * (W - 220), dir: k % 2 ? -1 : 1, v: .03 + Math.random() * .025, lane: k })),
      tap(k, btn) {
        if (g.done) return;
        const f = g.items[k];
        if (!f || f.flee) return;
        if (f.o.idiom === it.idiom) {
          g.done = true; f.caught = true; btn.classList.add('caught'); buzz(30);
          posOf(btn, Math.max(0, W / 2 - (btn.offsetWidth || 220) / 2), 20);
          setTimeout(() => cheer(advance), 900);
        } else {
          f.flee = true; btn.classList.add('flee'); R.mistakes++; oops();
        }
      },
    };
    runLoop(dt => {
      ({ W, H } = fieldSize(field));
      for (const f of g.items) {
        if (f.caught) continue;
        const w = f.el.offsetWidth || 220;
        f.x += f.dir * f.v * dt * (f.flee ? 3 : 1);
        if (!f.flee && (f.x < 0 || f.x > W - w)) { f.dir *= -1; f.x = Math.max(0, Math.min(W - w, f.x)); }
        f.el.classList.toggle('left', f.dir < 0);
        const y = 150 + f.lane * ((H - 230) / 2) + Math.sin(f.x / 40) * 6;
        posOf(f.el, f.x, y);
      }
    });
  }

  // ---------- 小遊戲 4：翻翻卡 ----------
  function gameMemory() {
    const { it } = R;
    const set = shuffle([it, ...others(it, 2)]);
    const cards = shuffle(set.flatMap((o, m) => [{ m, kind: 'pic', html: esc(storyOf(o).pic) }, { m, kind: 'word', html: zy(o.idiom) }]));
    show(`${steps()}
      <div class="talk">${TURKEY('sm')}<div class="bubble">${zy('翻翻看，把圖和成語配成一對！')}</div></div>
      <div class="stage ${bgOf(it)} memo" id="field" data-game="memory">
        ${cards.map((c, k) => `<button class="mc" data-card="${k}" data-m="${c.m}"><span class="in">
          <span class="face back">❓</span><span class="face front ${c.kind}">${c.html}</span></span></button>`).join('')}
      </div>`);
    const g = R.g = {
      up: [], ok: 0, busy: false, done: false,
      tap(k, btn) {
        if (g.busy || g.done || btn.classList.contains('up') || btn.classList.contains('ok')) return;
        btn.classList.add('up'); buzz(15);
        g.up.push({ k, btn });
        if (g.up.length < 2) return;
        const [a, b] = g.up; g.up = [];
        if (cards[a.k].m === cards[b.k].m) {
          [a, b].forEach(x => { x.btn.classList.remove('up'); x.btn.classList.add('ok'); });
          g.ok++; buzz([20, 20, 40]);
          if (g.ok === set.length) { g.done = true; setTimeout(() => cheer(advance), 500); }
        } else {
          // 沒配對到：翻回去，不算錯
          g.busy = true;
          setTimeout(() => { a.btn.classList.remove('up'); b.btn.classList.remove('up'); g.busy = false; }, 900);
        }
      },
    };
  }

  // ---------- 複習島（第一版的三種玩法） ----------
  function renderPuzzle() {
    const { it } = R;
    const toks = toksOf(it);
    R.tiles = shuffle([...toks, ...decoys(it, 2)]).map((t, k) => ({ c: t.ch, tok: t, k, used: false }));
    R.slots = toks.map(() => null);
    R.answer = toks.map(t => t.ch);
    drawPuzzle();
  }
  function drawPuzzle(shakeIt) {
    const { st } = R;
    show(`${steps()}
      <div class="sign-wrap">
        <div class="sign"><div class="pic">${esc(st.pic)}</div>${zy('把成語拼起來')}</div>
        <div class="sign-stick"></div>${CRAB('sm bob')}
      </div>
      <div class="slots${shakeIt ? ' shake' : ''}">${R.slots.map((t, k) =>
        `<button class="slot${t ? ' filled' : ''}" data-slot="${k}">${t ? tz(t.tok) : ''}</button>`).join('')}</div>
      <div class="tiles">${R.tiles.map(t =>
        `<button class="tile${t.used ? ' used' : ''}" data-tile="${t.k}">${tz(t.tok)}</button>`).join('')}</div>`);
  }
  function tapTile(k) {
    const t = R.tiles.find(x => x.k === k);
    const free = R.slots.indexOf(null);
    if (!t || t.used || free < 0) return;
    t.used = true; R.slots[free] = t; buzz(15);
    if (R.slots.every(Boolean)) {
      const ok = R.slots.every((s, i) => s.c === R.answer[i]);
      if (ok) { drawPuzzle(); app.querySelectorAll('.slot').forEach(s => s.classList.add('right')); cheer(advance); }
      else {
        R.mistakes++; oops();
        // 放錯位置的字退回去，放對的留著
        R.slots = R.slots.map((s, i) => { if (s.c === R.answer[i]) return s; s.used = false; return null; });
        drawPuzzle(true);
      }
    } else drawPuzzle();
  }
  function tapSlot(k) {
    const s = R.slots[k];
    if (!s) return;
    s.used = false; R.slots[k] = null; drawPuzzle();
  }

  function renderQuiz(kind) {
    const { it, st } = R;
    if (kind === 'pick') {
      // 看圖選成語
      const opts = shuffle([it, ...others(it, 2)]);
      show(`${steps()}
        <div class="sign-wrap">
          <div class="sign"><div class="pic">${esc(st.pic)}</div>${zy('這張圖是哪個成語？')}</div>
          <div class="sign-stick"></div>${CRAB('sm bob')}
        </div>
        <div class="opts">${opts.map(o => `<button class="opt" data-pick="${esc(o.idiom)}">${zy(o.idiom)}</button>`).join('')}</div>`);
      R.check = (btn, p) => {
        if (p === it.idiom) { btn.classList.add('right'); cheer(advance); }
        else { btn.classList.add('wrong'); R.mistakes++; oops(); }
      };
    } else {
      // 圖對不對：一半機會配對正確
      const match = Math.random() < .5;
      const shown = match ? it : others(it, 1)[0];
      show(`${steps()}
        <div class="sign-wrap">
          <div class="sign"><div class="pic">${esc(st.pic)}</div><div class="pair-word">${zy(shown.idiom)}</div></div>
          <div class="sign-stick"></div>${CRAB('sm bob')}
        </div>
        <div class="talk">${CAT('sm')}<div class="bubble">${zy('圖和成語配得起來嗎？')}</div></div>
        <div class="yesno">
          <button class="opt" data-yes="1"><b>⭕</b>${zy('對')}</button>
          <button class="opt" data-yes="0"><b>❌</b>${zy('不對')}</button>
        </div>`);
      R.check = (btn, yes) => {
        if (yes === match) {
          btn.classList.add('right');
          cheer(advance, match ? '' : `這張圖是「${it.idiom}」`);
        } else { btn.classList.add('wrong'); R.mistakes++; oops(); }
      };
    }
  }

  // ---------- 答對、答錯 ----------
  function cheer(next, extra) {
    S.combo++;
    buzz([60, 40, 60]); beep(true); confetti();
    popup(`<div class="row">${TURKEY('lg dance')}</div>
      <h2>${zy('答對了！')}</h2>
      ${S.combo >= 2 ? `<div class="combo">🔥 ${zy('連擊')} ×${S.combo}</div>` : ''}
      <p style="font-size:24px;margin:4px 0">${zy(extra || '阿[ㄚ]雞哥跳舞給你看！')}</p>
      <div class="navrow"><button class="big go" data-act="cont">▶</button></div>`);
    R.next = next;
  }
  function oops(msg) {
    if (!msg) { S.combo = 0; beep(false); }
    buzz(180);
    document.querySelectorAll('.oops').forEach(x => x.remove());
    const el = document.createElement('div');
    el.className = 'talk oops';
    el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:15;max-width:520px;margin:0 auto;animation:fadeup .3s;pointer-events:none';
    el.innerHTML = `${CAT('sm tilt')}<div class="bubble">${zy(msg || '沒關係，再試一次！')}</div>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1600);
  }

  // ---------- 得到貼紙和貝殼 ----------
  const SHELLS = { 3: 10, 2: 7, 1: 5 };
  function renderSticker() {
    const { it, st, i } = R;
    const stars = Math.max(1, 3 - R.mistakes);
    const first = !isDone(it);
    const gain = SHELLS[stars];
    const wasTop = i === unlockedIndex();
    S.save.done[it.idiom] = Math.max(S.save.done[it.idiom] || 0, stars);
    S.save.shells += gain;
    S.save.day.count++;
    if (first && wasTop && !S.save.settings.openAll && i + 1 < S.idioms.length) S.sail = { from: i, to: i + 1 };
    persist(); updateBar(true);
    confetti(); buzz([40, 30, 40, 30, 80]); beep(true);
    show(`${steps()}
      <div class="card" style="text-align:center">
        <h2 style="font-size:36px;margin:6px 0">${zy(first ? '得到新貼紙！' : '貼紙又閃亮了！')}</h2>
        <div class="sticker">${esc(st.pic)}</div>
        <div style="font-size:44px;font-weight:700">${zy(it.idiom)}</div>
        <div class="bigstars">${[0, 1, 2].map(k => `<span class="${k < stars ? '' : 'off'}">⭐</span>`).join('')}</div>
        <div class="shells">🐚 +${gain}</div>
        <div class="row" style="display:flex;justify-content:center;align-items:flex-end">${CAT('sm bob')}${CRAB('sm walk')}${TURKEY('sm dance')}</div>
      </div>
      <div class="navrow"><button class="big alt" data-act="book">📒</button><button class="big go" data-act="map">⛵ ${zy(S.sail ? '開船去下一座島' : '回地圖')}</button></div>`);
  }
  function renderReviewDone() {
    const gain = R.mistakes ? 5 : 8;
    S.save.shells += gain;
    S.save.day.count++;
    persist(); updateBar(true);
    confetti(); buzz([40, 30, 80]);
    show(`${steps()}
      <div class="card" style="text-align:center">
        <h2 style="font-size:36px;margin:6px 0">${zy(R.mistakes ? '複習完成！' : '三題全對！')}</h2>
        <div class="row" style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap">${[...new Set(R.seen)].map(it =>
          `<div><div class="sticker" style="width:96px;height:96px;font-size:34px">${esc(storyOf(it).pic)}</div><div style="font-size:24px">${zy(it.idiom)}</div></div>`).join('')}</div>
        <div class="shells">🐚 +${gain}</div>
        <div class="row" style="display:flex;justify-content:center;align-items:flex-end">${CAT('sm bob')}${TURKEY('sm dance')}</div>
      </div>
      <div class="navrow"><button class="big alt" data-act="review">🔁</button><button class="big go" data-act="map">🏝️ ${zy('回地圖')}</button></div>`);
  }

  // ---------- 貼紙簿 ----------
  function renderBook() {
    const got = S.idioms.filter(isDone).length;
    show(`<h1 class="book-title">${zy('貼紙簿')} <span style="font-family:system-ui">${got}/${S.idioms.length}</span></h1>
      <div class="talk">${TURKEY('sm bob')}<div class="bubble">${zy(got ? '點貼紙可以再看一次故事！' : '去島上冒險，收集貼紙吧！')}</div></div>
      <div class="book">${S.idioms.map((it, i) => isDone(it)
        ? `<button class="bslot got" data-sticker="${i}"><div class="st">${esc(storyOf(it).pic)}</div><div class="nm">${zy(it.idiom)}</div></button>`
        : `<div class="bslot"><div class="st"><span class="q">?</span></div></div>`).join('')}</div>`);
  }
  function stickerStory(i) {
    const it = S.idioms[i], st = storyOf(it);
    popup(`<div class="sticker" style="width:110px;height:110px;font-size:42px">${esc(st.pic)}</div>
      <div style="font-size:40px;font-weight:700">${zy(it.idiom)}</div>
      ${st.panels.map(([e, c]) => `<div style="display:flex;align-items:center;gap:10px;text-align:left;margin:10px 0">
        <span style="font-size:40px;min-width:90px;text-align:center">${esc(e)}</span><span style="font-size:26px">${zy(c)}</span></div>`).join('')}
      <div style="font-size:24px;margin-top:6px">💡 ${zy(it.short || '')}</div>
      ${speakBtn(st.panels.map(p => p[1]).join('，') + '。' + it.idiom)}
      <div class="navrow"><button class="big" data-act="close">👌</button></div>`);
  }

  // ---------- 家長區 ----------
  function renderParent() {
    const s = S.save.settings;
    show(`<div class="parent">
      <h2>家長區</h2>
      <div class="card">
        <div class="prow"><div>聲音<small>朗讀故事和答對音效。預設關閉，看圖和注音就能玩。</small></div>
          <button class="switch${s.sound ? ' on' : ''}" data-set="sound" aria-label="聲音"></button></div>
        <div class="prow"><div>每天可以玩幾座島<small>今天已經玩了 ${S.save.day.count} 次（複習島也算一次）。0 代表不限。</small></div>
          <div class="stepper"><button data-set="minus">－</button><b>${s.limit || '不限'}</b><button data-set="plus">＋</button></div></div>
        <div class="prow"><div>今天再多玩<small>把今天的次數歸零。</small></div><button class="pbtn" data-set="resetday">歸零</button></div>
        <div class="prow"><div>打開全部島嶼<small>不用照順序，每座島都能直接玩。</small></div>
          <button class="switch${s.openAll ? ' on' : ''}" data-set="openAll" aria-label="打開全部島嶼"></button></div>
        <div class="prow"><div>重新開始<small>清除這台裝置上兒童版的星星、貼紙和貝殼（不影響舊版）。</small></div><button class="pbtn warn" data-set="reset">清除</button></div>
        <div class="prow"><div>舊版成語小達人<small>有意思、出處、例句和五種題型。</small></div><a href="../">打開 ›</a></div>
      </div>
      <div class="navrow"><button class="big" data-act="map">🏝️ 回地圖</button></div>
    </div>`);
  }
  function setParent(k) {
    const s = S.save.settings;
    if (k === 'sound') s.sound = !s.sound;
    if (k === 'openAll') s.openAll = !s.openAll;
    if (k === 'minus') s.limit = s.limit === 0 ? 10 : Math.max(0, s.limit - 1);
    if (k === 'plus') s.limit = s.limit === 0 ? 0 : (s.limit >= 10 ? 0 : s.limit + 1);
    if (k === 'resetday') S.save.day.count = 0;
    if (k === 'reset') {
      // 按兩次才清除（不用 confirm 視窗，有些地方會擋掉）
      const b = app.querySelector('[data-set="reset"]');
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '再按一次確定'; return; }
      S.save.done = {}; S.save.day.count = 0; S.save.shells = 0;
    }
    persist(); updateBar(); renderParent();
  }

  // ---------- 點擊 ----------
  // 果凍按鈕：按下去會 QQ 的
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('.big, .bar-btn, .opt, .tile, .jelly, .mc, .chest');
    if (!b) return;
    b.classList.remove('squish'); void b.offsetWidth; b.classList.add('squish');
    setTimeout(() => b.classList.remove('squish'), 400);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('button, a');
    if (!b) return;
    const d = b.dataset;
    if (d.say) { speak(d.say); return; }
    if (d.isle !== undefined) {
      if (b.getAttribute('aria-disabled')) {
        const land = b.querySelector('.land');
        buzz(60); land.classList.add('shake'); setTimeout(() => land.classList.remove('shake'), 500); return;
      }
      startIsland(+d.isle); return;
    }
    if (d.bub !== undefined) { R.g.tap(+d.bub, b); return; }
    if (d.fish !== undefined) { R.g.tap(+d.fish, b); return; }
    if (d.card !== undefined) { R.g.tap(+d.card, b); return; }
    if (d.tile !== undefined) { tapTile(+d.tile); return; }
    if (d.slot !== undefined) { tapSlot(+d.slot); return; }
    if (d.pick !== undefined) { R.check(b, d.pick); return; }
    if (d.yes !== undefined) { R.check(b, d.yes === '1'); return; }
    if (d.sticker !== undefined) { stickerStory(+d.sticker); return; }
    if (d.set) { setParent(d.set); return; }
    switch (d.act) {
      case 'next': R.panel++; renderStory(); break;
      case 'prev': R.panel = Math.max(0, R.panel - 1); renderStory(); break;
      case 'play': advance(); break;
      case 'cont': closeOverlay(); R.next(); break;
      case 'map': renderMap(); break;
      case 'book': renderBook(); break;
      case 'review': startReview(); break;
      case 'chest': openChest(b); break;
      case 'close': closeOverlay(); break;
    }
  });
  document.getElementById('btnMap').addEventListener('click', renderMap);
  document.getElementById('btnBook').addEventListener('click', renderBook);

  // ---------- 開始 ----------
  async function init() {
    S.save = load();
    try {
      const [dict, data, stories] = await Promise.all([
        fetch('../data/zhuyin.json').then(r => r.json()),
        fetch('../data/idioms.json', { cache: 'no-cache' }).then(r => r.json()),
        fetch('data/stories.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({ stories: [] })),
      ]);
      S.z = Zhuyin.create(dict);
      S.idioms = (data.idioms || []).filter(it => it.idiom);
      (stories.stories || []).forEach(s => { S.story[s.idiom] = s; });
    } catch (e) {
      app.innerHTML = '<p class="loading">😿</p><p style="text-align:center;color:#fff;font-size:20px">連不上網路，請稍後再試。</p>';
      return;
    }
    updateBar();
    renderMap();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  init();
})();
