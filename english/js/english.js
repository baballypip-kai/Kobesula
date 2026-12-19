/*
 * ABC 字母樂園：給剛學 A 到 M 的小朋友玩的英文字母遊戲
 * - 主畫面是 13 張字母卡，點哪張就進哪一關，不用照順序；玩過的卡片變彩色、貼上貼紙
 * - 每關：認識字母 → 大小寫翻牌 → 戳泡泡 → 手指描字母 → 再隨機 2 到 3 個單字遊戲
 *   （缺字母填空、拼字積木、圖字連連看、聽音選圖）
 * - 主角沿用成語遊戲的喵吉拉、陳大蟹、阿雞哥（同一套原創 SVG）
 * - 不開聲音也能全部玩完：聲音預設關閉，右上角可以打開，打開後才有 🔊 按鈕
 * - 中文提示有注音，借用成語遊戲的 ../js/zhuyin.js 和 ../data/zhuyin.json（只讀，不改）
 * - 進度存在手機的 localStorage
 */
(function () {
  'use strict';

  const KEY = 'english.kids.v1';
  const inLine = /\bLine\//i.test(navigator.userAgent); // 從 LINE 打開（App 裡的瀏覽器）
  const app = document.getElementById('app');
  const overlay = document.getElementById('overlay');
  const S = { z: null, save: null, timers: [], cleanups: [], level: null };

  // ---------- 字母和單字 ----------
  const LETTERS = 'ABCDEFGHIJKLM'.split('');
  const COLORS = ['#ff5e5e', '#ff9f43', '#f5b700', '#6cc644', '#20bf6b', '#14b8a6', '#2d9cdb',
    '#5f7cff', '#9b59ff', '#ff5fb7', '#ff7f50', '#00a8c6', '#8bc34a'];
  // [單字, 圖, 中文]；每個字母第一個是爸爸給的單字（也是那個字母的貼紙）
  const WORDS = {
    A: [['apple', '🍎', '蘋果'], ['ant', '🐜', '螞蟻'], ['alligator', '🐊', '鱷魚']],
    B: [['bear', '🐻', '熊'], ['ball', '⚽', '球'], ['banana', '🍌', '香蕉']],
    C: [['cat', '🐱', '貓'], ['cup', '🥤', '杯子'], ['car', '🚗', '汽車']],
    D: [['duck', '🦆', '鴨子'], ['dog', '🐶', '狗'], ['drum', '🥁', '鼓']],
    E: [['egg', '🥚', '蛋'], ['elephant', '🐘', '大象'], ['elbow', '💪', '手肘']],
    F: [['fish', '🐟', '魚'], ['frog', '🐸', '青蛙'], ['fox', '🦊', '狐狸']],
    G: [['goat', '🐐', '山羊'], ['grapes', '🍇', '葡萄'], ['gift', '🎁', '禮物']],
    H: [['hen', '🐔', '母雞'], ['hat', '🎩', '帽子'], ['horse', '🐴', '馬']],
    I: [['insect', '🐞', '昆蟲'], ['igloo', 'svg:igloo', '冰屋'], ['ink', 'svg:ink', '墨水']],
    J: [['jet', '✈️', '噴射機'], ['jam', 'svg:jam', '果醬'], ['juice', '🧃', '果汁']],
    K: [['kite', '🪁', '風箏'], ['king', '🤴', '國王'], ['key', '🔑', '鑰匙']],
    L: [['lion', '🦁', '獅子'], ['leg', '🦵', '腿'], ['lemon', '🍋', '檸檬']],
    M: [['monkey', '🐵', '猴子'], ['moon', '🌙', '月亮'], ['milk', '🥛', '牛奶']]
  };
  const ALL_WORDS = LETTERS.flatMap(L => WORDS[L].map(w => ({ L, w: w[0], p: w[1], zh: w[2] })));
  const wordsOf = L => ALL_WORDS.filter(x => x.L === L);
  const colorOf = L => COLORS[LETTERS.indexOf(L)] || '#ff9f43';
  const stickerOf = L => WORDS[L][0][1];
  const EXTRA = ['⭐', '🌈', '🦄', '🍭', '🎈', '🚀', '🌸', '🍩', '🐳', '🦋', '🍦', '🐙', '🦖', '🍓', '🐼', '🌻', '🎠', '🧁'];

  // 沒有 emoji 的東西自己畫
  const SVGS = {
    igloo: `<svg viewBox="0 0 100 100"><path d="M8 82 A42 42 0 0 1 92 82 Z" fill="#eaf6ff" stroke="#8cc8ef" stroke-width="3"/>
      <path d="M20 58 H80 M13 70 H87 M30 46 H70 M38 34 H62 M50 40 V58 M35 58 V70 M65 58 V70 M50 70 V82 M27 70 V82 M73 70 V82 M42 46 V58 M58 46 V58"
        stroke="#8cc8ef" stroke-width="2.5" fill="none"/>
      <path d="M38 82 V70 A12 12 0 0 1 62 70 V82 Z" fill="#2c4a6b"/><rect x="2" y="82" width="96" height="6" rx="3" fill="#cfe9fb"/></svg>`,
    ink: `<svg viewBox="0 0 100 100"><rect x="38" y="10" width="24" height="16" rx="4" fill="#333"/>
      <path d="M26 30 Q26 26 30 26 H70 Q74 26 74 30 V84 Q74 90 68 90 H32 Q26 90 26 84 Z" fill="#cfe3ff" stroke="#6b8cc7" stroke-width="3"/>
      <path d="M29 52 H71 V84 Q71 87 68 87 H32 Q29 87 29 84 Z" fill="#1d3fa8"/>
      <rect x="34" y="58" width="32" height="16" rx="4" fill="#fff"/><path d="M50 61 Q46 67 50 71 Q54 67 50 61 Z" fill="#1d3fa8"/></svg>`,
    jam: `<svg viewBox="0 0 100 100"><rect x="26" y="14" width="48" height="14" rx="4" fill="#e9b949"/>
      <path d="M22 34 Q22 28 28 28 H72 Q78 28 78 34 V82 Q78 90 70 90 H30 Q22 90 22 82 Z" fill="#d81b3c"/>
      <path d="M30 36 V80" stroke="#ff8aa0" stroke-width="5" stroke-linecap="round"/>
      <rect x="32" y="50" width="36" height="22" rx="6" fill="#fff"/><circle cx="50" cy="61" r="6" fill="#d81b3c"/>
      <path d="M50 55 Q53 51 57 52" stroke="#2e9e4f" stroke-width="3" fill="none"/></svg>`
  };
  const pic = p => p.startsWith('svg:') ? `<span class="pic">${SVGS[p.slice(4)]}</span>` : `<span class="pic">${p}</span>`;

  // ---------- 存檔 ----------
  function load() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
    s.done = s.done || {};        // 字母 → 玩完幾次
    s.extras = s.extras || [];    // 重玩、複習拿到的貼紙
    s.settings = Object.assign({ sound: false }, s.settings || {});
    return s;
  }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(S.save)); } catch (e) { /* 存不了也能玩 */ } };
  const stickerTotal = () => Object.keys(S.save.done).length + S.save.extras.length;

  // ---------- 小工具 ----------
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const zy = t => S.z ? `<span class="zy">${Zhuyin.toHTML(S.z.annotate(t))}</span>` : esc(t);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const sample = (a, n) => shuffle(a).slice(0, n);
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* 不支援 */ } };
  const later = (fn, ms) => { const t = setTimeout(fn, ms); S.timers.push(t); return t; };
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  function clearRound() {
    S.timers.forEach(clearTimeout); S.timers = [];
    S.cleanups.forEach(f => { try { f(); } catch (e) { /* */ } }); S.cleanups = [];
  }
  function again(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function wrong(el) { again(el, 'shake'); buzz(60); beep(false); }
  function updateBar(bump) {
    const el = $('#stickerCount');
    el.textContent = `🌟 ${stickerTotal()}`;
    if (bump) again(el, 'bump');
    $('#btnSound').textContent = S.save.settings.sound ? '🔊' : '🔇';
  }

  // ---------- 聲音（打開才響） ----------
  let actx;
  function beep(ok) {
    if (!S.save.settings.sound) return;
    try {
      audioCtx();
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
  // 唸英文：用手機內建的語音。Android Chrome 有幾個坑，這裡都避開：
  // - cancel() 之後馬上 speak()，新的那句常常被一起取消 → 正在唸才 cancel，而且等一下再唸
  // - 語音清單是慢慢載入的 → 有英文語音才指定，沒有就只設 lang，讓手機自己挑
  // - 句子物件被回收就不唸了 → 留一份在 S.utt
  let enVoice = null, speechWarned = false;
  function pickVoice() {
    try {
      const vs = speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang));
      enVoice = vs.find(v => /^en[-_]US/i.test(v.lang) && v.localService) || vs.find(v => /^en[-_]US/i.test(v.lang))
        || vs.find(v => v.localService) || vs[0] || null;
    } catch (e) { enVoice = null; }
  }
  function speechHint() {
    if (speechWarned) return;
    speechWarned = true;
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = zy('這支手機唸不出英文，可以到手機的設定，找「文字轉語音」，把語言加上英文。');
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 7000);
  }
  // 唸英文（主要）：播 audio/ 裡錄好的發音檔，用和音效同一個 WebAudio 播放，
  // 所以只要音效聽得到，英文就聽得到（LINE 之類 App 裡的瀏覽器也一樣）。
  // 檔案載入失敗才改用手機內建語音 sayTTS。
  const AUDIO_V = '1';
  const audioName = t => /^[a-z]$/i.test(t) ? 'letter-' + t.toLowerCase() : t.toLowerCase();
  const bufs = {};
  let curSrc = null;
  function audioCtx() {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') { try { actx.resume(); } catch (e) { /* */ } }
    return actx;
  }
  function loadBuf(name) {
    if (!bufs[name]) {
      bufs[name] = fetch(`audio/${name}.mp3?v=${AUDIO_V}`)
        .then(r => { if (!r.ok) throw new Error('no file'); return r.arrayBuffer(); })
        .then(ab => new Promise((res, rej) => audioCtx().decodeAudioData(ab, res, rej)));
      bufs[name].catch(() => { delete bufs[name]; });
    }
    return bufs[name];
  }
  function preload(list) {
    if (!S.save.settings.sound) return;
    try { audioCtx(); list.forEach(t => loadBuf(audioName(t)).catch(() => {})); } catch (e) { /* */ }
  }
  function say(text) {
    if (!S.save.settings.sound) return;
    let c;
    try { c = audioCtx(); } catch (e) { return sayTTS(text); }
    loadBuf(audioName(text)).then(buf => {
      if (curSrc) { try { curSrc.stop(); } catch (e) { /* */ } }
      const s = c.createBufferSource(), g = c.createGain();
      g.gain.value = 1.4;
      s.buffer = buf; s.connect(g); g.connect(c.destination);
      s.start(0); curSrc = s;
    }).catch(() => sayTTS(text));
  }
  function sayTTS(text) {
    if (!S.save.settings.sound || !('speechSynthesis' in window)) return speechHint();
    const ss = window.speechSynthesis;
    const go = () => {
      try {
        if (!enVoice) pickVoice();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = enVoice ? enVoice.lang.replace('_', '-') : 'en-US';
        if (enVoice) u.voice = enVoice;
        u.rate = .8; u.pitch = 1.05; u.volume = 1;
        let started = false;
        u.onstart = () => { started = true; };
        u.onerror = ev => { if (ev && (ev.error === 'interrupted' || ev.error === 'canceled')) return; if (!started) speechHint(); };
        S.utt = u;
        if (ss.paused) ss.resume();
        ss.speak(u);
        setTimeout(() => { if (!started && S.utt === u && !ss.speaking) speechHint(); }, 2500);
      } catch (e) { speechHint(); }
    };
    try {
      if (ss.speaking || ss.pending) { ss.cancel(); setTimeout(go, 150); } else go();
    } catch (e) { /* 唸不出來也能玩 */ }
  }
  const sayBtn = text => S.save.settings.sound ? `<button class="speak" data-say="${esc(text)}" aria-label="唸給我聽">🔊</button>` : '';
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-say]');
    if (b) { e.stopPropagation(); say(b.dataset.say); again(b, 'squish'); }
  }, true);

  // ---------- 三位主角（和成語遊戲同一套原創 SVG） ----------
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
  const CHARS = [CAT, CRAB, TURKEY];
  const talk = (who, text, extra) => `<div class="talk">${who('sm bob')}<div class="bubble">${text}${extra || ''}</div></div>`;
  const enL = s => `<span class="en">${esc(s)}</span>`;

  // ---------- 慶祝 ----------
  function confetti(n) {
    const bits = ['⭐', '✨', '🎉', '🌟', '💛', '🎈'];
    for (let i = 0; i < (n || 18); i++) {
      const c = document.createElement('div');
      c.className = 'confetti'; c.textContent = pick(bits);
      c.style.left = Math.random() * 100 + 'vw';
      c.style.animationDuration = (1.6 + Math.random() * 1.6) + 's';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 3400);
    }
  }
  // 小遊戲之間的「太棒了」，1.3 秒後自己接下一個，點一下也可以
  function cheer(next) {
    let gone = false;
    const go = () => { if (gone) return; gone = true; overlay.hidden = true; overlay.innerHTML = ''; next(); };
    overlay.innerHTML = `<div class="pop">${pick(CHARS)('lg dance')}<h2>${zy(pick(['太棒了！', '好厲害！', '答對了！', '你好棒！']))}</h2><div class="stars">⭐⭐⭐</div></div>`;
    overlay.hidden = false;
    overlay.onclick = go;
    beep(true); confetti(14);
    later(go, 1300);
  }
  function overlayClose() { overlay.hidden = true; overlay.innerHTML = ''; overlay.onclick = null; }

  // ---------- 主畫面：字母卡牆 ----------
  function home() {
    clearRound(); overlayClose();
    S.level = null;
    const doneCount = Object.keys(S.save.done).length;
    const hello = doneCount === 0 ? '選一個字母開始玩！' : doneCount === 13 ? '十三個字母都玩過了，好厲害！' : '想玩哪一個字母呢？';
    app.innerHTML = `
      ${inLine && !S.save.lineTipOff ? `<div class="linetip">${zy('在 LINE 裡也能玩。用 Chrome 打開會更順，還可以加到手機桌面。')}
        <div class="row"><a class="go alt" href="${location.origin + location.pathname}?openExternalBrowser=1">${zy('用 Chrome 打開')}</a>
        <button class="go gray" id="lineOff">${zy('不用了')}</button></div></div>` : ''}
      <h1 class="title">ABC 字母樂園</h1>
      ${talk(CAT, zy(hello))}
      <div class="wall">
        ${LETTERS.map((L, i) => {
          const n = S.save.done[L] || 0;
          return `<button class="lcard ${n ? 'done' : ''}" data-l="${L}" style="--c:${colorOf(L)};animation-delay:${i * 30}ms" aria-label="${L}">
            <span class="big">${L}</span><span class="small">${L.toLowerCase()}</span>
            ${n ? `<span class="stk">${stickerOf(L)}</span>${n > 1 ? `<span class="times">×${n}</span>` : ''}` : ''}
          </button>`;
        }).join('')}
      </div>
      <button class="review-btn" id="btnReview">${TURKEY('sm')}<span>${zy('阿雞哥的隨機複習')}</span></button>`;
    $$('.lcard').forEach(b => b.onclick = () => startLevel(b.dataset.l));
    $('#btnReview').onclick = startReview;
    const lo = $('#lineOff');
    if (lo) lo.onclick = () => { S.save.lineTipOff = true; persist(); $('.linetip').remove(); };
    updateBar();
  }

  // ---------- 關卡 ----------
  const LETTER_GAMES = [learn, flipPairs, bubbles, trace];
  const WORD_GAMES = [fillLetter, spellBlocks, matchLines, listenPick];
  const ICONS = new Map([[learn, '👀'], [flipPairs, '🃏'], [bubbles, '🎈'], [trace, '✏️'],
    [fillLetter, '🔤'], [spellBlocks, '🧱'], [matchLines, '🔗'], [listenPick, '👂']]);

  function startLevel(L) {
    clearRound();
    const games = LETTER_GAMES.concat(sample(WORD_GAMES, Math.random() < .5 ? 2 : 3));
    S.level = { L, games, i: 0 };
    preload([L, ...wordsOf(L).map(x => x.w)]);
    if (!history.state || !history.state.level) history.pushState({ level: L }, '', '#' + L);
    runStep();
  }
  function runStep() {
    clearRound();
    const lv = S.level;
    if (lv.i >= lv.games.length) return finishLevel(lv.L);
    const game = lv.games[lv.i];
    app.innerHTML = `<div class="steps">${lv.games.map((g, k) =>
      `<i class="${k < lv.i ? 'ok' : k === lv.i ? 'now' : ''}">${k < lv.i ? '✓' : ICONS.get(g)}</i>`).join('')}</div>
      <div class="panel" id="stage" style="--c:${colorOf(lv.L)}"></div>`;
    window.scrollTo(0, 0);
    const myLevel = lv;
    game($('#stage'), lv.L, () => {
      if (S.level !== myLevel) return;
      cheer(() => { if (S.level !== myLevel) return; myLevel.i++; runStep(); });
    });
  }
  function finishLevel(L) {
    const first = !S.save.done[L];
    S.save.done[L] = (S.save.done[L] || 0) + 1;
    const st = first ? stickerOf(L) : pick(EXTRA);
    if (!first) S.save.extras.push(st);
    persist(); updateBar(true);
    confetti(30); beep(true);
    app.innerHTML = `<div class="panel" style="--c:${colorOf(L)};text-align:center">
      <div class="got-sticker">${st}</div>
      ${talk(CRAB, zy(first ? `字母 ${L} 過關了！貼紙貼進陳大蟹的貼紙簿囉！` : `又玩了一次 ${L}，送你一張新貼紙！`))}
      <div class="row">
        <button class="go alt" id="again">${zy('再玩一次')}</button>
        <button class="go" id="back">${zy('回字母牆')}</button>
      </div></div>`;
    $('#again').onclick = () => startLevel(L);
    $('#back').onclick = leaveLevel;
  }
  function leaveLevel() {
    if (history.state && history.state.level) history.back(); else home();
  }
  window.addEventListener('popstate', () => { if (S.level || S.review) { S.review = null; home(); } });

  // ===== 字母遊戲 1：認識字母（喵吉拉） =====
  function learn(stage, L, done) {
    const ws = wordsOf(L);
    stage.innerHTML = `
      ${talk(CAT, zy('這是字母') + ' ' + enL(L) + zy('，大寫和小寫長這樣！'))}
      <button class="bigletter" id="bl" style="--c:${colorOf(L)}"><span class="en">${L}</span><span class="en">${L.toLowerCase()}</span></button>
      <div class="row" style="margin:-4px 0 10px">${sayBtn(L)}</div>
      <div class="words">
        ${ws.map(x => `<div class="wcard">${pic(x.p)}<div class="grow"><div class="w"><b>${esc(x.w[0])}</b>${esc(x.w.slice(1))}</div>
          <div class="zhw">${zy(x.zh)}</div></div>${sayBtn(x.w)}</div>`).join('')}
      </div>
      <button class="go" id="ok">${zy('我認識了')} ▶</button>`;
    const bl = $('#bl', stage);
    bl.onclick = () => { again(bl, 'wiggle'); say(L); };
    $$('.wcard', stage).forEach((c, i) => c.onclick = () => { again(c, 'squish'); say(ws[i].w); });
    $('#ok', stage).onclick = done;
  }

  // ===== 字母遊戲 2：大小寫翻牌配對 =====
  function flipPairs(stage, L, done) {
    const others = sample(LETTERS.filter(x => x !== L), 2);
    const cards = shuffle([L, ...others].flatMap(x => [x, x.toLowerCase()]));
    stage.innerHTML = `${talk(CAT, zy('翻翻看，把大寫和小寫配成一對！'), '<br>' + enL(`${L} ↔ ${L.toLowerCase()}`))}
      <div class="flip">${cards.map((c, i) => `<button class="fcard" data-i="${i}" style="--c:${colorOf(c.toUpperCase())}">
        <div class="in"><div class="back">⭐</div><div class="face"><span class="en">${c}</span></div></div></button>`).join('')}</div>`;
    let open = [], lock = false, got = 0;
    $$('.fcard', stage).forEach(b => b.onclick = () => {
      if (lock || b.classList.contains('open') || b.classList.contains('got')) return;
      b.classList.add('open'); open.push(b);
      say(cards[b.dataset.i]);
      if (open.length < 2) return;
      const [a, c] = open.map(x => cards[x.dataset.i]);
      if (a !== c && a.toUpperCase() === c.toUpperCase()) {
        open.forEach(x => { x.classList.remove('open'); x.classList.add('got'); });
        open = []; got++; beep(true); buzz(30);
        if (got === 3) later(done, 500);
      } else {
        lock = true; buzz(60);
        later(() => { open.forEach(x => x.classList.remove('open')); open = []; lock = false; }, 900);
      }
    });
  }

  // ===== 字母遊戲 3：戳泡泡（陳大蟹吹的泡泡） =====
  function bubbles(stage, L, done) {
    const NEED = 6;
    stage.innerHTML = `${talk(CRAB, zy('戳破有這個字母的泡泡！'))}
      <div class="target">${zy('找')} <span class="en">${L}</span> ${zy('和')} <span class="en">${L.toLowerCase()}</span></div>
      <div class="score" id="score">${'☆'.repeat(NEED)}</div>
      <div class="arena" id="arena"></div>`;
    const arena = $('#arena', stage), scoreEl = $('#score', stage);
    const H = arena.clientHeight;
    let score = 0, since = 0, finished = false, lastX = 50;
    function spawn() {
      if (finished || !document.body.contains(arena)) return;
      const isT = since >= 2 || Math.random() < .42;
      since = isT ? 0 : since + 1;
      let ch;
      if (isT) ch = Math.random() < .5 ? L : L.toLowerCase();
      else { const o = pick(LETTERS.filter(x => x !== L)); ch = Math.random() < .5 ? o : o.toLowerCase(); }
      const b = document.createElement('button');
      b.className = 'bub';
      let x; do { x = 12 + Math.random() * 76; } while (Math.abs(x - lastX) < 18);
      lastX = x;
      b.style.left = x + '%';
      b.style.setProperty('--h', H + 'px');
      b.style.setProperty('--d', (6.5 + Math.random() * 2) + 's');
      b.innerHTML = `<span>${ch}</span>`;
      b.dataset.t = isT ? '1' : '';
      b.addEventListener('animationend', e => { if (e.target === b && e.animationName === 'rise') b.remove(); });
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (b.classList.contains('popped') || finished) return;
        if (b.dataset.t) {
          const m = new DOMMatrix(getComputedStyle(b).transform);
          b.style.setProperty('--y', m.m42 + 'px');
          b.classList.add('popped');
          const r = b.getBoundingClientRect(), ar = arena.getBoundingClientRect();
          const p = document.createElement('div');
          p.className = 'plus'; p.textContent = '+1';
          p.style.left = (r.left - ar.left + 20) + 'px'; p.style.top = (r.top - ar.top) + 'px';
          arena.appendChild(p); setTimeout(() => p.remove(), 800);
          setTimeout(() => b.remove(), 300);
          score++; beep(true); buzz(25); say(L);
          scoreEl.textContent = '⭐'.repeat(score) + '☆'.repeat(NEED - score);
          if (score >= NEED) { finished = true; later(done, 600); }
        } else {
          again(b.firstElementChild, 'nope'); buzz(60); beep(false);
        }
      });
      arena.appendChild(b);
      later(spawn, 850 + Math.random() * 350);
    }
    spawn();
  }

  // ===== 字母遊戲 4：手指描字母 =====
  function trace(stage, L, done) {
    const cases = [L, L.toLowerCase()];
    let k = 0;
    stage.innerHTML = `${talk(CAT, zy('用手指沿著虛線寫寫看！'))}
      <div class="which" id="which"></div>
      <div class="trace-wrap"><canvas id="tc"></canvas></div>
      <div class="row"><button class="go gray" id="erase">${zy('擦掉')}</button><button class="go" id="check">${zy('寫好了')}</button></div>`;
    const cv = $('#tc', stage), ctx = cv.getContext('2d');
    const W = Math.min(stage.clientWidth - 32, 380), Hh = Math.round(W * 1.0);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = W * dpr; cv.height = Hh * dpr; cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
    const ink = document.createElement('canvas'); ink.width = W; ink.height = Hh;
    const ictx = ink.getContext('2d');
    let mask = null, maskCount = 0, fs = 0, drawing = false, last = null, passed = false;
    const color = colorOf(L);
    const FONT = n => `700 ${n}px Andika, "Comic Sans MS", sans-serif`;

    function setup() {
      passed = false;
      const ch = cases[k];
      $('#which', stage).innerHTML = (k === 0 ? zy('先寫大寫') : zy('再寫小寫')) + ' ' + enL(ch);
      fs = Hh * .66;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = FONT(fs);
      const mw = ctx.measureText(ch).width;
      if (mw > W * .78) fs = fs * W * .78 / mw;
      const base = Hh * .72;
      // 引導：淡色字 + 虛線外框
      ctx.clearRect(0, 0, W, Hh);
      ctx.font = FONT(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#f3f0ea'; ctx.fillText(ch, W / 2, base);
      ctx.setLineDash([9, 9]); ctx.lineWidth = 3; ctx.strokeStyle = '#a59a88'; ctx.strokeText(ch, W / 2, base);
      ctx.setLineDash([]);
      // 底線
      ctx.strokeStyle = '#e8dcc4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, base + 2); ctx.lineTo(W - 14, base + 2); ctx.stroke();
      // 字的範圍（用來算描了多少）
      const m = document.createElement('canvas'); m.width = W; m.height = Hh;
      const mc = m.getContext('2d');
      mc.font = FONT(fs); mc.textAlign = 'center'; mc.textBaseline = 'alphabetic';
      mc.fillStyle = '#000'; mc.fillText(ch, W / 2, base);
      mc.lineWidth = fs * .03; mc.strokeText(ch, W / 2, base);
      mask = mc.getImageData(0, 0, W, Hh).data;
      maskCount = 0; for (let i = 3; i < mask.length; i += 8) if (mask[i] > 128) maskCount++;
      ictx.clearRect(0, 0, W, Hh);
    }
    function score() {
      const d = ictx.getImageData(0, 0, W, Hh).data;
      let hit = 0, inkN = 0, total = 0;
      for (let i = 3; i < d.length; i += 8) {
        total++;
        if (d[i] > 0) inkN++;
        if (mask[i] > 128 && d[i] > 0) hit++;
      }
      return { cover: hit / Math.max(1, maskCount), spread: inkN / total };
    }
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    function line(a, b) {
      const lw = fs * .17;
      [[ctx, color], [ictx, '#000']].forEach(([c, col]) => {
        c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      });
    }
    cv.addEventListener('pointerdown', e => { e.preventDefault(); if (passed) return; drawing = true; cv.setPointerCapture(e.pointerId); last = pos(e); line(last, last); });
    cv.addEventListener('pointermove', e => { if (!drawing) return; const p = pos(e); line(last, p); last = p; });
    const up = () => { if (!drawing) return; drawing = false; const s = score(); if (s.cover >= .6 && s.spread < .45) success(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    function success() {
      if (passed) return;
      passed = true; beep(true); buzz(30); say(cases[k]); confetti(8);
      later(() => { k++; if (k < cases.length) setup(); else done(); }, 900);
    }
    $('#erase', stage).onclick = () => { if (!passed) setup(); };
    $('#check', stage).onclick = () => {
      if (passed) return;
      const s = score();
      if (s.cover >= .6 && s.spread < .45) return success();
      const w = $('#which', stage);
      w.innerHTML = s.spread >= .45 ? zy('沿著虛線寫就好喔，擦掉再試一次') : zy('再沿著虛線多描一點點');
      wrong(w);
      later(() => { if (!passed) w.innerHTML = (k === 0 ? zy('先寫大寫') : zy('再寫小寫')) + ' ' + enL(cases[k]); }, 2200);
    };
    const ready = document.fonts && document.fonts.load ? Promise.race([document.fonts.load(FONT(100)), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve();
    ready.catch(() => {}).then(() => { if (document.body.contains(cv)) setup(); });
  }

  // ===== 單字遊戲 5：缺字母填空 =====
  function fillLetter(stage, L, done) {
    const rounds = shuffle(wordsOf(L));
    let r = 0;
    function show() {
      const x = rounds[r];
      const idx = r === rounds.length - 1 && x.w.length > 3 ? 1 + Math.floor(Math.random() * (x.w.length - 1)) : 0;
      const ans = x.w[idx];
      const pool = 'abcdefghiklmnoprstuw'.split('').filter(c => c !== ans);
      const opts = shuffle([ans, ...sample(pool, 2)]);
      stage.innerHTML = `${talk(CAT, zy('少了一個字母，是哪一個？'))}
        <div class="qpic">${pic(x.p)}</div>
        <div class="blank en">${x.w.split('').map((c, i) => `<span class="${i === idx ? 'hole' : ''}">${c}</span>`).join('')}</div>
        <div class="row" style="margin:-4px 0 8px">${sayBtn(x.w)}</div>
        <div class="opts">${opts.map(o => `<button class="opt en" data-o="${o}">${o}</button>`).join('')}</div>`;
      let ok = false;
      $$('.opt', stage).forEach(b => b.onclick = () => {
        if (ok) return;
        if (b.dataset.o === ans) {
          ok = true; b.classList.add('right'); $('.hole', stage).classList.add('filled');
          beep(true); say(x.w);
          later(() => { r++; if (r < rounds.length) show(); else done(); }, 1000);
        } else { wrong(b); b.classList.add('dim'); }
      });
    }
    show();
  }

  // ===== 單字遊戲 6：拼字積木（只用短字） =====
  function spellBlocks(stage, L, done) {
    let list = wordsOf(L).filter(x => x.w.length <= 4);
    list = sample(list, 2);
    let r = 0;
    const BC = ['#ff6b6b', '#ff9f43', '#f5b700', '#20bf6b', '#2d9cdb', '#9b59ff', '#ff5fb7'];
    function show() {
      const x = list[r], word = x.w;
      const extra = pick('abcdefghiklmnoprstu'.split('').filter(c => !word.includes(c)));
      const tiles = shuffle([...word.split(''), extra]);
      stage.innerHTML = `${talk(CAT, zy('把字母積木拼成這個字！'), '<br><span style="font-size:18px">' + zy('點一下或拖過去都可以') + '</span>')}
        <div class="qpic" style="font-size:90px">${pic(x.p)}</div>
        <div class="row" style="margin:-6px 0 4px">${sayBtn(word)}</div>
        <div class="slots">${word.split('').map((c, i) => `<div class="slot ${i === 0 ? 'next' : ''}" data-i="${i}"></div>`).join('')}</div>
        <div class="tiles">${tiles.map((c, i) => `<button class="tile en" data-c="${c}" style="--bc:${BC[i % BC.length]}">${c}</button>`).join('')}</div>`;
      const slots = $$('.slot', stage);
      let filled = 0, finished = false;
      function place(tile, si) {
        const s = slots[si];
        s.textContent = tile.dataset.c; s.classList.add('full'); s.classList.remove('next');
        s.style.setProperty('--bc', tile.style.getPropertyValue('--bc'));
        tile.classList.add('used'); filled++; buzz(20);
        const nx = slots.find(z => !z.classList.contains('full'));
        slots.forEach(z => z.classList.remove('next'));
        if (nx) nx.classList.add('next');
        if (filled === word.length) {
          finished = true; beep(true); say(word);
          later(() => { r++; if (r < list.length) show(); else done(); }, 1100);
        }
      }
      function tryTap(tile) {
        const si = slots.findIndex(z => !z.classList.contains('full'));
        if (si < 0) return;
        if (word[si] === tile.dataset.c) place(tile, si); else wrong(tile);
      }
      $$('.tile', stage).forEach(tile => {
        let start = null, moved = false;
        tile.addEventListener('pointerdown', e => {
          if (finished || tile.classList.contains('used')) return;
          e.preventDefault(); tile.setPointerCapture(e.pointerId);
          start = { x: e.clientX, y: e.clientY }; moved = false;
        });
        tile.addEventListener('pointermove', e => {
          if (!start) return;
          const dx = e.clientX - start.x, dy = e.clientY - start.y;
          if (!moved && Math.hypot(dx, dy) > 10) { moved = true; tile.classList.add('drag'); }
          if (moved) tile.style.transform = `translate(${dx}px, ${dy}px) scale(1.1)`;
        });
        const end = e => {
          if (!start) return;
          start = null;
          tile.classList.remove('drag'); tile.style.transform = '';
          if (finished) return;
          if (!moved) return tryTap(tile);
          tile.style.visibility = 'hidden';
          const under = document.elementFromPoint(e.clientX, e.clientY);
          tile.style.visibility = '';
          const s = under && under.closest('.slot');
          if (s && !s.classList.contains('full') && word[+s.dataset.i] === tile.dataset.c) place(tile, +s.dataset.i);
          else if (s) wrong(tile);
        };
        tile.addEventListener('pointerup', end);
        tile.addEventListener('pointercancel', e => { start = null; tile.classList.remove('drag'); tile.style.transform = ''; });
      });
    }
    show();
  }

  // ===== 單字遊戲 7：圖字連連看 =====
  function matchLines(stage, L, done) {
    const ws = wordsOf(L);
    const left = shuffle(ws), right = shuffle(ws);
    stage.innerHTML = `${talk(CAT, zy('把圖和英文字連起來！'), '<br><span style="font-size:18px">' + zy('先點圖，再點字') + '</span>')}
      <div class="match" id="mt">
        <svg class="lines" id="ln"></svg>
        <div class="col">${left.map(x => `<button class="mitem" data-w="${x.w}" data-side="L">${pic(x.p)}</button>`).join('')}</div>
        <div class="col">${right.map(x => `<button class="mitem word en" data-w="${x.w}" data-side="R">${x.w}</button>`).join('')}</div>
      </div>`;
    const mt = $('#mt', stage), svg = $('#ln', stage);
    const LINE = ['#ff6b6b', '#2d9cdb', '#20bf6b'];
    let sel = null, got = 0, temp = null, dragFrom = null;
    const center = (el, side) => {
      const r = el.getBoundingClientRect(), m = mt.getBoundingClientRect();
      return { x: (side === 'L' ? r.right : r.left) - m.left, y: r.top + r.height / 2 - m.top };
    };
    function addLine(a, b, color) {
      const pa = center(a, 'L'), pb = center(b, 'R');
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.setAttribute('x1', pa.x); l.setAttribute('y1', pa.y); l.setAttribute('x2', pb.x); l.setAttribute('y2', pb.y);
      l.setAttribute('stroke', color);
      svg.appendChild(l); return l;
    }
    function tryPair(a, b) {
      const l = a.dataset.side === 'L' ? a : b, r = a.dataset.side === 'L' ? b : a;
      if (l.dataset.w === r.dataset.w) {
        l.classList.remove('sel'); r.classList.remove('sel');
        l.classList.add('got'); r.classList.add('got');
        addLine(l, r, LINE[got % 3]); got++; beep(true); buzz(25); say(r.dataset.w);
        if (got === ws.length) later(done, 700);
      } else { wrong(a); wrong(b); a.classList.remove('sel'); b.classList.remove('sel'); }
      sel = null;
    }
    $$('.mitem', mt).forEach(it => {
      it.addEventListener('pointerdown', e => {
        if (it.classList.contains('got')) return;
        e.preventDefault();
        if (sel && sel !== it && sel.dataset.side !== it.dataset.side) { tryPair(sel, it); return; }
        $$('.mitem.sel', mt).forEach(x => x.classList.remove('sel'));
        sel = it; it.classList.add('sel'); dragFrom = it;
        try { mt.setPointerCapture(e.pointerId); } catch (er) { /* */ }
      });
    });
    mt.addEventListener('pointermove', e => {
      if (!dragFrom) return;
      const m = mt.getBoundingClientRect();
      const p0 = center(dragFrom, dragFrom.dataset.side);
      if (!temp) { temp = document.createElementNS('http://www.w3.org/2000/svg', 'line'); temp.setAttribute('stroke', '#ff9f43'); temp.setAttribute('stroke-dasharray', '4 12'); svg.appendChild(temp); }
      temp.setAttribute('x1', p0.x); temp.setAttribute('y1', p0.y);
      temp.setAttribute('x2', e.clientX - m.left); temp.setAttribute('y2', e.clientY - m.top);
    });
    const end = e => {
      if (temp) { temp.remove(); temp = null; }
      const from = dragFrom; dragFrom = null;
      if (!from) return;
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const it = under && under.closest('.mitem');
      if (it && it !== from && !it.classList.contains('got') && it.dataset.side !== from.dataset.side && sel === from) tryPair(from, it);
    };
    mt.addEventListener('pointerup', end);
    mt.addEventListener('pointercancel', () => { if (temp) { temp.remove(); temp = null; } dragFrom = null; });
  }

  // ===== 單字遊戲 8：聽音選圖（不開聲音時直接顯示單字） =====
  function listenPick(stage, L, done) {
    const rounds = shuffle(wordsOf(L));
    let r = 0;
    function show() {
      const x = rounds[r];
      const others = sample(ALL_WORDS.filter(y => y.L !== L), 2);
      const opts = shuffle([x, ...others]);
      const sound = S.save.settings.sound && 'speechSynthesis' in window;
      stage.innerHTML = `${talk(CAT, sound ? zy('聽聽看，是哪一張圖？') : zy('看英文字，選出對的圖！'))}
        <div class="heard">${sound
          ? `<button class="speak big" data-say="${x.w}" aria-label="再聽一次">🔊</button><button class="peek" id="peek">${zy('看字')}</button>`
          : `<span class="wordshow en">${x.w}</span>`}</div>
        <div class="opts">${opts.map(o => `<button class="opt picopt" data-w="${o.w}">${pic(o.p)}</button>`).join('')}</div>`;
      if (sound) {
        later(() => say(x.w), 400);
        $('#peek', stage).onclick = e => { e.currentTarget.outerHTML = `<span class="wordshow en">${x.w}</span>`; };
      }
      let ok = false;
      $$('.opt', stage).forEach(b => b.onclick = () => {
        if (ok) return;
        if (b.dataset.w === x.w) {
          ok = true; b.classList.add('right'); beep(true);
          const h = $('.heard', stage);
          if (sound && !$('.wordshow', h)) h.insertAdjacentHTML('beforeend', `<span class="wordshow en">${x.w}</span>`);
          later(() => { r++; if (r < rounds.length) show(); else done(); }, 1000);
        } else { wrong(b); b.classList.add('dim'); }
      });
    }
    show();
  }

  // ---------- 阿雞哥的隨機複習 ----------
  function startReview() {
    clearRound();
    const learned = LETTERS.filter(L => S.save.done[L]);
    const pool = learned.length ? learned : LETTERS;
    const Q = [qCase, qFirst, qPicWord, qFillOne];
    S.review = { pool, qs: Array.from({ length: 6 }, () => pick(Q)), i: 0, noneYet: !learned.length };
    S.level = null;
    if (!history.state || !history.state.level) history.pushState({ level: 'review' }, '', '#review');
    reviewStep();
  }
  function reviewStep() {
    clearRound();
    const rv = S.review;
    if (!rv) return;
    if (rv.i >= rv.qs.length) return finishReview();
    app.innerHTML = `<div class="steps">${rv.qs.map((q, k) => `<i class="${k < rv.i ? 'ok' : k === rv.i ? 'now' : ''}">${k < rv.i ? '✓' : '?'}</i>`).join('')}</div>
      <div class="panel" id="stage"></div>`;
    const stage = $('#stage');
    const L = pick(rv.pool);
    stage.style.setProperty('--c', colorOf(L));
    const mine = rv;
    rv.qs[rv.i](stage, L, () => later(() => { if (S.review !== mine) return; mine.i++; reviewStep(); }, 800));
  }
  function finishReview() {
    const st = pick(EXTRA);
    S.save.extras.push(st); persist(); updateBar(true);
    confetti(26); beep(true);
    app.innerHTML = `<div class="panel" style="text-align:center">
      <div class="got-sticker">${st}</div>
      ${talk(TURKEY, zy('複習完成！阿雞哥送你一張貼紙！'))}
      <div class="row"><button class="go alt" id="again">${zy('再複習一次')}</button><button class="go" id="back">${zy('回字母牆')}</button></div></div>`;
    $('#again').onclick = startReview;
    $('#back').onclick = leaveLevel;
  }
  // 單題：選擇題共用
  function choose(stage, head, opts, ans, cls, after) {
    stage.insertAdjacentHTML('beforeend', `<div class="opts">${opts.map(o => `<button class="opt ${cls}" data-o="${esc(o.v)}">${o.html}</button>`).join('')}</div>`);
    let ok = false;
    $$('.opt', stage).forEach(b => b.onclick = () => {
      if (ok) return;
      if (b.dataset.o === ans) { ok = true; b.classList.add('right'); beep(true); buzz(25); after(); }
      else { wrong(b); b.classList.add('dim'); }
    });
  }
  function qCase(stage, L, next) {
    const up = Math.random() < .5;
    const show = up ? L : L.toLowerCase(), ans = up ? L.toLowerCase() : L;
    const others = sample(LETTERS.filter(x => x !== L), 2).map(x => up ? x.toLowerCase() : x);
    stage.innerHTML = `${talk(TURKEY, up ? zy('它的小寫是哪一個？') : zy('它的大寫是哪一個？'))}
      <div class="bigletter" style="--c:${colorOf(L)}"><span class="en">${show}</span></div>`;
    choose(stage, '', shuffle([ans, ...others]).map(v => ({ v, html: `<span class="en">${v}</span>` })), ans, '', () => { say(L); next(); });
  }
  function qFirst(stage, L, next) {
    const x = pick(wordsOf(L));
    const others = sample(LETTERS.filter(y => y !== L), 2);
    stage.innerHTML = `${talk(TURKEY, zy('這個東西的英文是哪個字母開頭？'))}
      <div class="qpic">${pic(x.p)}</div>`;
    choose(stage, '', shuffle([L, ...others]).map(v => ({ v, html: `<span class="en">${v}${v.toLowerCase()}</span>` })), L, '',
      () => { say(x.w); stage.querySelector('.qpic').insertAdjacentHTML('beforeend', `<div class="en" style="font-size:44px;color:var(--c)">${x.w}</div>`); next(); });
  }
  function qPicWord(stage, L, next) {
    const x = pick(wordsOf(L));
    const others = sample(ALL_WORDS.filter(y => y.w !== x.w), 2);
    stage.innerHTML = `${talk(TURKEY, zy('這是哪一個英文字？'))}<div class="qpic">${pic(x.p)}</div>`;
    choose(stage, '', shuffle([x, ...others]).map(o => ({ v: o.w, html: `<span class="en">${o.w}</span>` })), x.w, 'wordopt', () => { say(x.w); next(); });
  }
  function qFillOne(stage, L, next) {
    const x = pick(wordsOf(L));
    const pool = 'abcdefghiklmnoprstuw'.split('').filter(c => c !== x.w[0]);
    stage.innerHTML = `${talk(TURKEY, zy('第一個字母不見了！'))}<div class="qpic">${pic(x.p)}</div>
      <div class="blank en">${x.w.split('').map((c, i) => `<span class="${i === 0 ? 'hole' : ''}">${c}</span>`).join('')}</div>`;
    choose(stage, '', shuffle([x.w[0], ...sample(pool, 2)]).map(v => ({ v, html: `<span class="en">${v}</span>` })), x.w[0], '',
      () => { $('.hole', stage).classList.add('filled'); say(x.w); next(); });
  }

  // ---------- 陳大蟹的貼紙簿 ----------
  function book() {
    clearRound(); overlayClose();
    S.level = null; S.review = null;
    app.innerHTML = `<div class="book">
      ${talk(CRAB, zy('這是陳大蟹的貼紙簿！'))}
      <div class="bgrid">${LETTERS.map(L => S.save.done[L]
        ? `<div class="bslot has" style="--c:${colorOf(L)}">${pic(stickerOf(L))}<span>${L}${L.toLowerCase()}</span></div>`
        : `<div class="bslot"><span style="font-size:30px">?</span><span>${L}${L.toLowerCase()}</span></div>`).join('')}</div>
      ${S.save.extras.length ? `<h2>${zy('其他貼紙')}</h2><div class="extras">${S.save.extras.join(' ')}</div>` : ''}
      <button class="go" id="back">${zy('回字母牆')}</button>
      <button class="reset" id="reset">清除紀錄（家長用）</button></div>`;
    $('#back').onclick = home;
    $('#reset').onclick = () => {
      if (confirm('要清除所有過關紀錄和貼紙嗎？')) { S.save.done = {}; S.save.extras = []; persist(); updateBar(); book(); }
    };
  }

  // ---------- 開始 ----------
  S.save = load();
  $('#btnHome').onclick = () => { if (history.state && history.state.level) history.back(); else home(); };
  $('#btnBook').onclick = () => { if (history.state && history.state.level) { history.replaceState(null, '', location.pathname); } book(); };
  $('#btnSound').onclick = () => {
    S.save.settings.sound = !S.save.settings.sound; persist(); updateBar();
    if (S.save.settings.sound) { say('hello'); preload(LETTERS); }
    // 換聲音設定後，目前的畫面重畫一次，🔊 按鈕才會出現或消失
    if (S.level) runStep(); else if (S.review) reviewStep(); else if (app.querySelector('.book')) book(); else if (app.querySelector('.wall')) home();
  };
  if ('speechSynthesis' in window) { try { pickVoice(); speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch (e) { /* */ } }
  if (location.hash) history.replaceState(null, '', location.pathname);

  const loadZ = fetch('../data/zhuyin.json').then(r => r.json()).then(d => { S.z = Zhuyin.create(d); }).catch(() => { /* 沒注音也能玩 */ });
  Promise.race([loadZ, new Promise(r => setTimeout(r, 5000))]).then(() => {
    home();
    // 注音晚到的話，回主畫面時重畫一次
    loadZ.then(() => { if (!S.level && !S.review && app.querySelector('.wall')) home(); });
  });
})();
