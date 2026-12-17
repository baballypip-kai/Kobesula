/*
 * 成語島冒險（兒童版，第一階段）
 * - 和舊版共用 ../data/idioms.json、../data/zhuyin.json、../js/zhuyin.js（只讀，不改舊版）
 * - 兒童版專用的漫畫故事在 data/stories.json；新加的成語沒有故事時，會用舊版的 emoji 和簡短意思
 * - 不用聲音也能玩：聲音預設關閉，家長區可以打開
 * - 主角：大黑貓「喵吉拉」（帶路、講故事）、大螃蟹「陳大蟹」（舉牌出題）、火雞「阿雞哥」（答對時跳舞）
 */
(function () {
  'use strict';

  const KEY = 'chengyu.kids.v1';
  const app = document.getElementById('app');
  const overlay = document.getElementById('overlay');
  const S = { idioms: [], z: null, story: {}, save: null };

  // ---------- 存檔 ----------
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  };
  function load() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
    s.done = s.done || {};                 // 成語 → 最好的星星數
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
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* 不支援震動 */ } };
  const starsTotal = () => Object.values(S.save.done).reduce((a, b) => a + b, 0);
  const updateStars = () => { document.getElementById('starCount').textContent = `⭐ ${starsTotal()}`; };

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

  // ---------- 三位主角（原創 SVG） ----------
  const CAT = cls => `<svg class="ch cat ${cls || ''}" viewBox="0 0 120 120" aria-label="喵吉拉">
    <g class="tail"><path d="M88 96 Q118 88 110 56" stroke="#2b2b3a" stroke-width="10" fill="none" stroke-linecap="round"/></g>
    <ellipse cx="60" cy="92" rx="32" ry="24" fill="#2b2b3a"/>
    <ellipse cx="46" cy="114" rx="10" ry="6" fill="#3a3a4d"/><ellipse cx="74" cy="114" rx="10" ry="6" fill="#3a3a4d"/>
    <path d="M27 44 L31 10 L54 30 Z" fill="#2b2b3a"/><path d="M93 44 L89 10 L66 30 Z" fill="#2b2b3a"/>
    <path d="M32 36 L34 19 L46 30 Z" fill="#ff9fb2"/><path d="M88 36 L86 19 L74 30 Z" fill="#ff9fb2"/>
    <ellipse cx="60" cy="50" rx="34" ry="30" fill="#2b2b3a"/>
    <ellipse cx="46" cy="47" rx="10" ry="12" fill="#ffd84d"/><ellipse cx="74" cy="47" rx="10" ry="12" fill="#ffd84d"/>
    <ellipse cx="47" cy="49" rx="4" ry="8" fill="#111"/><ellipse cx="75" cy="49" rx="4" ry="8" fill="#111"/>
    <circle cx="49" cy="44" r="2.4" fill="#fff"/><circle cx="77" cy="44" r="2.4" fill="#fff"/>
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
    <path d="M20 46 Q4 40 8 22 Q12 10 24 14 L22 26 L32 22 Q36 40 20 46 Z" fill="#ff5e3a"/>
    <path d="M100 46 Q116 40 112 22 Q108 10 96 14 L98 26 L88 22 Q84 40 100 46 Z" fill="#ff5e3a"/>
    <path d="M48 60 L44 36 M72 60 L76 36" stroke="#e0482a" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="60" cy="80" rx="38" ry="25" fill="#ff5e3a"/>
    <ellipse cx="60" cy="86" rx="26" ry="13" fill="#ff8a65"/>
    <circle cx="44" cy="33" r="9" fill="#fff"/><circle cx="76" cy="33" r="9" fill="#fff"/>
    <circle cx="45" cy="34" r="4.5" fill="#111"/><circle cx="77" cy="34" r="4.5" fill="#111"/>
    <circle cx="46.5" cy="32" r="1.5" fill="#fff"/><circle cx="78.5" cy="32" r="1.5" fill="#fff"/>
    <path d="M50 80 Q60 90 70 80" stroke="#7a1f0f" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="38" cy="78" r="5" fill="#ffb4a2"/><circle cx="82" cy="78" r="5" fill="#ffb4a2"/>
  </svg>`;

  const TURKEY = cls => `<svg class="ch turkey ${cls || ''}" viewBox="0 0 120 120" aria-label="阿雞哥">
    <g>
      ${[['#e74c3c', -64], ['#ff9f43', -32], ['#ffc93c', 0], ['#2ecc71', 32], ['#36b5e8', 64]].map(([c, a]) =>
        `<ellipse cx="60" cy="34" rx="12" ry="32" fill="${c}" transform="rotate(${a} 60 74)"/>`).join('')}
    </g>
    <path d="M50 112 L46 119 M50 112 L52 119 M70 112 L68 119 M70 112 L74 119" stroke="#f5a623" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="60" cy="84" rx="28" ry="28" fill="#8b5a2b"/>
    <ellipse cx="60" cy="92" rx="17" ry="17" fill="#b07a45"/>
    <ellipse cx="34" cy="86" rx="9" ry="16" fill="#6e4520" transform="rotate(18 34 86)"/>
    <ellipse cx="86" cy="86" rx="9" ry="16" fill="#6e4520" transform="rotate(-18 86 86)"/>
    <circle cx="60" cy="54" r="17" fill="#c98a5a"/>
    <circle cx="53" cy="51" r="4" fill="#111"/><circle cx="67" cy="51" r="4" fill="#111"/>
    <circle cx="54.3" cy="49.6" r="1.4" fill="#fff"/><circle cx="68.3" cy="49.6" r="1.4" fill="#fff"/>
    <path d="M55 57 L65 57 L60 65 Z" fill="#f5a623"/>
    <path d="M63 60 Q70 70 64 76 Q59 70 61 60 Z" fill="#e53935"/>
    <path d="M52 38 Q60 30 68 38" stroke="#6e4520" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`;

  // ---------- 成語資料 ----------
  function storyOf(it) {
    const s = S.story[it.idiom];
    if (s) return s;
    return { pic: it.emoji || '🏝️', panels: [[it.emoji || '🏝️', it.short || it.idiom]] };
  }
  // 選錯誤答案時避開「容易混淆」的一對（例如 畫蛇添足↔畫龍點睛）
  function others(it, n) {
    const avoid = new Set([it.idiom, ...(it.related || []), ...(it.synonyms || [])]);
    return shuffle(S.idioms.filter(o => !avoid.has(o.idiom) && !(o.related || []).includes(it.idiom))).slice(0, n);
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
  function show(html) {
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
    const bits = ['⭐', '🎉', '✨', '🌟', '🎊'];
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

  // ---------- 地圖 ----------
  function renderMap() {
    const top = unlockedIndex();
    const left = playsLeft();
    const msg = left === 0 ? '今天玩夠了，明天見！'
      : left === Infinity ? '我們出發去冒險吧！'
      : `今天還可以玩 ${left} 座島`;
    const isles = S.idioms.map((it, i) => {
      const st = storyOf(it);
      const locked = i > top;
      const done = S.save.done[it.idiom] || 0;
      const next = !locked && !done && i === top;
      return `<button class="isle${locked ? ' locked' : ''}${next ? ' next' : ''}" data-isle="${i}" ${locked ? 'aria-disabled="true"' : ''}>
        ${next ? `<span class="pin">${CRAB('sm')}</span>` : ''}
        <span class="num">${i + 1}</span>
        <span class="land">${locked ? '☁️' : esc(st.pic)}</span>
        <span class="name">${zy(it.idiom)}</span>
        <span class="stars">${done ? '⭐'.repeat(done) : ''}</span>
      </button>`;
    }).join('');
    show(`
      <h1 class="map-title">${zy('成語島')}</h1>
      <div class="talk">${CAT('bob')}<div class="bubble">${zy(msg.replace(/\d+/, n => ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][n] || n))}</div></div>
      <div class="map">${isles}</div>
      <button class="parent-gate" id="gate" aria-label="家長區（按住兩秒）">⚙️<span class="ring"></span></button>
      <div class="gate-hint">家長請按住 2 秒</div>
    `);
    const nx = app.querySelector('.isle.next');
    if (nx && top > 1) setTimeout(() => nx.scrollIntoView({ block: 'center', behavior: 'smooth' }), 150);
    holdGate(document.getElementById('gate'), renderParent);
  }

  function holdGate(el, fn) {
    let t;
    const start = e => { e.preventDefault(); el.classList.add('holding'); t = setTimeout(() => { el.classList.remove('holding'); buzz(40); fn(); }, 2000); };
    const stop = () => { clearTimeout(t); el.classList.remove('holding'); };
    el.addEventListener('pointerdown', start);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, stop));
    el.addEventListener('contextmenu', e => e.preventDefault());
  }

  function seeYouTomorrow() {
    popup(`
      <div class="row">${CAT('wave')}${CRAB('wave')}${TURKEY('wave')}</div>
      <h2>${zy('明天見！')}</h2>
      <p style="font-size:24px">${zy('今天的冒險結束了，去看看貼紙簿吧！')}</p>
      <div class="navrow"><button class="big" data-act="book">📒 ${zy('貼紙簿')}</button></div>
    `);
  }

  // ---------- 一座島：故事 → 拼成語 → 看圖題 → 貼紙 ----------
  let R = null; // 這一輪的狀態
  function startIsland(i) {
    if (playsLeft() === 0) { seeYouTomorrow(); return; }
    const it = S.idioms[i];
    R = { i, it, st: storyOf(it), panel: 0, mistakes: 0 };
    renderStory();
  }
  const steps = n => `<div class="steps">${['📖', '🧩', '🖼️', '🎁'].map((e, k) =>
    `<span class="${k === n ? 'on' : k < n ? 'done' : ''}">${k < n ? '✅' : e}</span>`).join('')}</div>`;

  function renderStory() {
    const { st, it } = R;
    const n = st.panels.length;
    if (R.panel >= n) {
      show(`${steps(0)}
        <div class="card reveal">
          <div class="scene">${esc(st.pic)}</div>
          <div class="word">${zy(it.idiom)}</div>
          <div class="short">${zy(it.short || '')}</div>
          ${speakBtn(it.idiom + '。' + (it.short || ''))}
        </div>
        <div class="talk" style="margin-top:12px">${CAT('bob')}<div class="bubble">${zy('記住了嗎？我們來玩遊戲！')}</div></div>
        <div class="navrow"><button class="big alt" data-act="prev">◀</button><button class="big go" data-act="play">${zy('開始玩')} ▶</button></div>`);
      speak(it.idiom + '。' + (it.short || ''));
      return;
    }
    const [scene, cap] = st.panels[R.panel];
    show(`${steps(0)}
      <div class="card panel">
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

  function renderPuzzle() {
    const { it, st } = R;
    // 整個成語一起標注音，破音字（例如 塞翁失馬 的 塞）在字卡上才會唸對
    const toks = S.z.annotate(it.idiom).filter(t => t.zy !== null);
    const chars = toks.map(t => t.ch);
    const pool = [];
    others(it, 6).forEach(o => S.z.annotate(o.idiom).forEach(t => {
      if (t.zy !== null && !chars.includes(t.ch) && !pool.some(p => p.ch === t.ch)) pool.push(t);
    }));
    R.tiles = shuffle([...toks, ...shuffle(pool).slice(0, 2)]).map((t, k) => ({ c: t.ch, tok: t, k, used: false }));
    R.slots = chars.map(() => null);
    R.answer = chars;
    drawPuzzle();
  }
  function drawPuzzle(shakeIt) {
    const { st } = R;
    show(`${steps(1)}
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
      if (ok) { drawPuzzle(); app.querySelectorAll('.slot').forEach(s => s.classList.add('right')); cheer(renderQuiz); }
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

  function renderQuiz() {
    const { it, st, i } = R;
    if (i % 2 === 0 || S.idioms.length < 3) {
      // 看圖選成語
      const opts = shuffle([it, ...others(it, 2)]);
      show(`${steps(2)}
        <div class="sign-wrap">
          <div class="sign"><div class="pic">${esc(st.pic)}</div>${zy('這張圖是哪個成語？')}</div>
          <div class="sign-stick"></div>${CRAB('sm bob')}
        </div>
        <div class="opts">${opts.map(o => `<button class="opt" data-pick="${esc(o.idiom)}">${zy(o.idiom)}</button>`).join('')}</div>`);
      R.check = (btn, pick) => {
        if (pick === it.idiom) { btn.classList.add('right'); cheer(renderSticker); }
        else { btn.classList.add('wrong'); R.mistakes++; oops(); }
      };
    } else {
      // 圖對不對：一半機會配對正確
      const match = Math.random() < .5;
      const shown = match ? it : others(it, 1)[0];
      show(`${steps(2)}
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
          cheer(renderSticker, match ? '' : `這張圖是「${it.idiom}」`);
        } else { btn.classList.add('wrong'); R.mistakes++; oops(); }
      };
    }
  }

  function cheer(next, extra) {
    buzz([60, 40, 60]); beep(true); confetti();
    popup(`<div class="row">${TURKEY('lg dance')}</div>
      <h2>${zy('答對了！')}</h2>
      <p style="font-size:24px;margin:4px 0">${zy(extra || '阿[ㄚ]雞哥跳舞給你看！')}</p>
      <div class="navrow"><button class="big go" data-act="cont">▶</button></div>`);
    R.next = next;
  }
  function oops() {
    buzz(180); beep(false);
    const el = document.createElement('div');
    el.className = 'talk';
    el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:15;max-width:520px;margin:0 auto;animation:fadeup .3s';
    el.innerHTML = `${CAT('sm')}<div class="bubble">${zy('沒關係，再試一次！')}</div>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1600);
  }

  function renderSticker() {
    const { it, st } = R;
    const stars = Math.max(1, 3 - R.mistakes);
    const first = !isDone(it);
    S.save.done[it.idiom] = Math.max(S.save.done[it.idiom] || 0, stars);
    S.save.day.count++;
    persist(); updateStars();
    confetti(); buzz([40, 30, 40, 30, 80]); beep(true);
    show(`${steps(3)}
      <div class="card" style="text-align:center">
        <h2 style="font-size:36px;margin:6px 0">${zy(first ? '得到新貼紙！' : '貼紙又閃亮了！')}</h2>
        <div class="sticker">${esc(st.pic)}</div>
        <div style="font-size:44px;font-weight:700">${zy(it.idiom)}</div>
        <div class="bigstars">${[0, 1, 2].map(k => `<span class="${k < stars ? '' : 'off'}">⭐</span>`).join('')}</div>
        <div class="row" style="display:flex;justify-content:center;align-items:flex-end">${CAT('sm bob')}${CRAB('sm bob')}${TURKEY('sm dance')}</div>
      </div>
      <div class="navrow"><button class="big alt" data-act="book">📒</button><button class="big go" data-act="map">🏝️ ${zy('回地圖')}</button></div>`);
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
        <div class="prow"><div>每天可以玩幾座島<small>今天已經玩了 ${S.save.day.count} 座。0 代表不限。</small></div>
          <div class="stepper"><button data-set="minus">－</button><b>${s.limit || '不限'}</b><button data-set="plus">＋</button></div></div>
        <div class="prow"><div>今天再多玩<small>把今天的次數歸零。</small></div><button class="pbtn" data-set="resetday">歸零</button></div>
        <div class="prow"><div>打開全部島嶼<small>不用照順序，每座島都能直接玩。</small></div>
          <button class="switch${s.openAll ? ' on' : ''}" data-set="openAll" aria-label="打開全部島嶼"></button></div>
        <div class="prow"><div>重新開始<small>清除這台裝置上兒童版的星星和貼紙（不影響舊版）。</small></div><button class="pbtn warn" data-set="reset">清除</button></div>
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
      S.save.done = {}; S.save.day.count = 0;
    }
    persist(); updateStars(); renderParent();
  }

  // ---------- 點擊 ----------
  document.addEventListener('click', e => {
    const b = e.target.closest('button, a');
    if (!b) return;
    const d = b.dataset;
    if (d.say) { speak(d.say); return; }
    if (d.isle !== undefined) {
      if (b.getAttribute('aria-disabled')) { buzz(60); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 500); return; }
      startIsland(+d.isle); return;
    }
    if (d.tile !== undefined) { tapTile(+d.tile); return; }
    if (d.slot !== undefined) { tapSlot(+d.slot); return; }
    if (d.pick !== undefined) { R.check(b, d.pick); return; }
    if (d.yes !== undefined) { R.check(b, d.yes === '1'); return; }
    if (d.sticker !== undefined) { stickerStory(+d.sticker); return; }
    if (d.set) { setParent(d.set); return; }
    switch (d.act) {
      case 'next': R.panel++; renderStory(); break;
      case 'prev': R.panel = Math.max(0, R.panel - 1); renderStory(); break;
      case 'play': renderPuzzle(); break;
      case 'cont': closeOverlay(); R.next(); break;
      case 'map': renderMap(); break;
      case 'book': renderBook(); break;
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
    updateStars();
    renderMap();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  init();
})();
