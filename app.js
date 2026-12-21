/* Alp'in Formula 1 Sayı Yarışı — vanilla JS, no dependencies, offline-capable.
   Colors are numbers too: each F1 car has a racing number and a matching team color. */
(function () {
  'use strict';

  // ---------- constants ----------
  var TEAMS = [
    { color: '#e10600', dark: '#9c0400', name: 'Kırmızı' },
    { color: '#1f6fff', dark: '#1348b3', name: 'Mavi' },
    { color: '#ffc400', dark: '#b88e00', name: 'Sarı' },
    { color: '#19c37d', dark: '#0f8052', name: 'Yeşil' },
    { color: '#a259ff', dark: '#6b2fd0', name: 'Mor' },
    { color: '#ff8a00', dark: '#b35f00', name: 'Turuncu' }
  ];
  var RACE_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  var STAR_KEY = 'alp_f1_stars_v1';
  var NUM_NAMES = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on'];

  // ---------- tiny helpers ----------
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined && html !== null) e.innerHTML = html;
    return e;
  }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(arr) { return arr[rnd(arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // ---------- state ----------
  var state = {
    screen: 'home',
    mode: null,
    stars: 0,
    round: 0,
    correct: 0,
    attempts: 0,
    rounds: 6,
    soundOn: true,
    timers: [],
    speaking: false,
    raceCancel: null,
    muted: false
  };

  function loadStars() {
    try { state.stars = parseInt(localStorage.getItem(STAR_KEY) || '0', 10) || 0; } catch (e) { state.stars = 0; }
  }
  function saveStars() {
    try { localStorage.setItem(STAR_KEY, String(state.stars)); } catch (e) { /* private mode */ }
  }
  function addStars(n) {
    state.stars += n; saveStars(); renderStarsBadge();
  }

  // ---------- audio (WebAudio bumper sounds, no files) ----------
  var actx = null;
  function audioCtx() {
    if (!actx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { try { actx = new AC(); } catch (e) { actx = null; } }
    }
    if (actx && actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
    return actx;
  }
  function tone(freq, dur, type, gain, when) {
    if (!state.soundOn) return;
    var c = audioCtx(); if (!c) return;
    var t = c.currentTime + (when || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.2, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  function sfxGood() { tone(660, 0.12, 'triangle', 0.25); tone(880, 0.14, 'triangle', 0.25, 0.10); tone(1320, 0.22, 'triangle', 0.22, 0.20); }
  function sfxBad() { tone(220, 0.16, 'sawtooth', 0.14); tone(170, 0.22, 'sawtooth', 0.12, 0.12); }
  function sfxTap() { tone(520, 0.07, 'square', 0.12); }
  function sfxEngine() {
    if (!state.soundOn) return;
    var c = audioCtx(); if (!c) return;
    var t = c.currentTime;
    var o = c.createOscillator(), g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(260, t + 0.9);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 1.15);
  }
  function sfxWin() {
    [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.22, i * 0.12); });
  }

  // ---------- speech (Turkish TTS, optional) ----------
  function speak(text, force) {
    if (!state.soundOn) return;
    if (!('speechSynthesis' in window)) return;
    if (state.speaking && !force) return;
    try {
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'tr-TR'; u.rate = 0.95; u.pitch = 1.1; u.volume = 1;
      var voices = window.speechSynthesis.getVoices();
      for (var i = 0; i < voices.length; i++) {
        if (voices[i].lang && voices[i].lang.toLowerCase().indexOf('tr') === 0) { u.voice = voices[i]; break; }
      }
      state.speaking = true;
      u.onend = function () { state.speaking = false; };
      u.onerror = function () { state.speaking = false; };
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch (e) { state.speaking = false; }
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = function () { /* warm voices */ };
  }

  // ---------- SVG car ----------
  function carSVG(team, number, opts) {
    opts = opts || {};
    var accent = '#ffffff';
    var stripe = team.color;
    var numStr = String(number);
    var fs = numStr.length >= 2 ? 30 : 38;
    var w = opts.width || 320;
    var showNum = number !== undefined && number !== null && number !== '';
    return '' +
      '<svg viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + (showNum ? number + ' numaralı yarış arabası' : 'yarış arabası') + '">' +
      '  <ellipse cx="160" cy="139" rx="132" ry="8" fill="rgba(0,0,0,.28)"/>' +
      '  <g>' +
      '    <rect x="30" y="100" width="262" height="14" rx="7" fill="#0d1117"/>' +
      '    <rect x="26" y="92" width="270" height="16" rx="8" fill="' + team.dark + '"/>' +
      '    <path d="M40 92 L70 60 L120 46 L170 44 L215 52 L262 66 L292 86 L292 94 L40 94 Z" fill="' + stripe + '" stroke="' + accent + '" stroke-width="3" stroke-linejoin="round"/>' +
      '    <path d="M56 70 C80 48 130 40 170 40 C200 40 226 48 246 62 L70 62 Z" fill="rgba(255,255,255,.16)"/>' +
      '    <path d="M150 46 L150 92" stroke="' + accent + '" stroke-width="0"/>' +
      '    <rect x="36" y="84" width="18" height="10" rx="4" fill="' + accent + '"/>' +
      '    <rect x="270" y="80" width="30" height="12" rx="6" fill="' + accent + '"/>' +
      '    <rect x="284" y="70" width="22" height="8" rx="3" fill="' + accent + '" transform="rotate(-10 284 70)"/>' +
      '    <circle cx="88" cy="110" r="30" fill="#12161d" stroke="#2b3340" stroke-width="5"/>' +
      '    <circle cx="88" cy="110" r="13" fill="#cfd6e4" stroke="#7a879a" stroke-width="3"/>' +
      '    <circle cx="244" cy="110" r="30" fill="#12161d" stroke="#2b3340" stroke-width="5"/>' +
      '    <circle cx="244" cy="110" r="13" fill="#cfd6e4" stroke="#7a879a" stroke-width="3"/>' +
      '    <circle cx="46" cy="98" r="8" fill="#e10600" stroke="#fff" stroke-width="3"/>' +
      '  </g>' +
      (showNum ? ('  <g><circle cx="158" cy="70" r="27" fill="#ffffff" stroke="#111827" stroke-width="4"/><text x="158" y="' + (70 + fs * 0.34) + '" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="' + fs + '" fill="#111827">' + numStr + '</text></g>') : '') +
      '</svg>';
  }

  // ---------- shell ----------
  function app() { return $('#app'); }

  function topbar(opts) {
    opts = opts || {};
    var bar = el('div', 'topbar');
    if (opts.back) {
      var back = el('button', 'iconbtn', '⬅️');
      back.setAttribute('aria-label', 'Geri');
      back.addEventListener('click', function () { sfxTap(); if (opts.back) opts.back(); });
      bar.appendChild(back);
    }
    bar.appendChild(el('div', 'spacer'));
    var badge = el('div', 'stars-badge', '<span class="star">⭐</span><span class="star-count">' + state.stars + '</span>');
    badge.id = 'starsBadge';
    bar.appendChild(badge);
    var sp = el('button', 'iconbtn speaker', state.soundOn ? '🔊' : '🔇');
    sp.setAttribute('aria-label', 'Ses aç/kapa');
    sp.addEventListener('click', function () {
      state.soundOn = !state.soundOn;
      if (!state.soundOn && 'speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (e) {} }
      sp.textContent = state.soundOn ? '🔊' : '🔇';
      if (state.soundOn) sfxTap();
    });
    bar.appendChild(sp);
    return bar;
  }
  function renderStarsBadge() {
    var c = $('.star-count'); if (c) c.textContent = String(state.stars);
  }

  function clearTimers() {
    state.timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    state.timers = [];
    if (state.raceCancel) { var c = state.raceCancel; state.raceCancel = null; c(); }
  }
  function later(fn, ms) {
    var t = setTimeout(function () { fn(); }, ms);
    state.timers.push(t);
    return t;
  }
  function every(fn, ms) {
    var t = setInterval(fn, ms);
    state.timers.push(t);
    return t;
  }

  // ---------- screens ----------
  function showHome() {
    clearTimers();
    state.screen = 'home'; state.mode = null;
    var root = app();
    root.innerHTML = '';
    var screen = el('div', 'screen home');
    screen.appendChild(topbar({}));

    var logo = el('div', 'logo',
      '<div class="f1">F1</div>' +
      '<h1>Alp\'in <span>Sayı Yarışı</span></h1>'
    );
    screen.appendChild(logo);

    var hc = el('div', 'home-car', carSVG(TEAMS[0], 5));
    screen.appendChild(hc);

    var modes = el('div', 'modes');
    var defs = [
      { id: 'match', cls: 'm1', icon: '🏎️', label: 'Sayıyı Bul', sub: 'Arabayı seç' },
      { id: 'count', cls: 'm2', icon: '🔢', label: 'Say ve Seç', sub: 'Kaç araba?' },
      { id: 'order', cls: 'm3', icon: '🚦', label: 'Sıradaki Sayı', sub: 'Boşluğu doldur' },
      { id: 'race', cls: 'm4', icon: '🏁', label: 'Yarış', sub: 'Sayılara bas, yarış' }
    ];
    defs.forEach(function (d) {
      var b = el('button', 'mode ' + d.cls,
        '<span class="micon">' + d.icon + '</span>' +
        '<span class="mlabel">' + d.label + '</span>' +
        '<span class="msub">' + d.sub + '</span>'
      );
      b.setAttribute('aria-label', d.label);
      b.addEventListener('click', function () { sfxTap(); startMode(d.id); });
      modes.appendChild(b);
    });
    screen.appendChild(modes);
    root.appendChild(screen);
  }

  function startMode(mode) {
    clearTimers();
    state.mode = mode; state.screen = 'game';
    state.round = 0; state.correct = 0; state.attempts = 0;
    if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    if (mode === 'race') { startRace(); return; }
    renderGameShell();
    nextQuestion();
  }

  function renderGameShell() {
    var root = app();
    root.innerHTML = '';
    var screen = el('div', 'screen game');
    screen.id = 'gameScreen';
    screen.appendChild(topbar({ back: showHome, onBack: showHome }));
    var prompt = el('div', 'prompt');
    prompt.id = 'prompt';
    prompt.setAttribute('role', 'button');
    prompt.addEventListener('click', function () {
      if (prompt.dataset.speech) speak(prompt.dataset.speech, true);
      prompt.classList.remove('pulse'); void prompt.offsetWidth; prompt.classList.add('pulse');
    });
    screen.appendChild(prompt);
    var stage = el('div', 'stage');
    stage.id = 'stage';
    screen.appendChild(stage);
    root.appendChild(screen);
  }

  function setPrompt(text, speech) {
    var p = $('#prompt');
    if (p) {
      p.textContent = text;
      p.dataset.speech = speech || text;
      p.classList.remove('pulse');
      void p.offsetWidth;
      p.classList.add('pulse');
    }
    if (speech !== false) speak(speech || text, true);
  }
  // helper: pick distinct answer options including the correct one
  function makeOptions(correct, min, max, count) {
    var opts = [correct];
    var guard = 0;
    while (opts.length < count && guard++ < 200) {
      var cand = clamp(correct + (rnd(5) - 2), min, max);
      if (opts.indexOf(cand) === -1) opts.push(cand);
    }
    // fill remaining deterministically if unlucky
    for (var v = min; v <= max && opts.length < count; v++) {
      if (opts.indexOf(v) === -1) opts.push(v);
    }
    return shuffle(opts);
  }

  // ---------- MODE 1: match number to car ----------
  function nextQuestion() {
    state.round++;
    if (state.round > state.rounds) { endRound(); return; }
    var stage = $('#stage');
    if (!stage) return;
    stage.innerHTML = '';
    if (state.mode === 'match') qMatch(stage);
    else if (state.mode === 'count') qCount(stage);
    else if (state.mode === 'order') qOrder(stage);
  }

  function qMatch(stage) {
    var target = pick(RACE_NUMBERS);
    var pool = RACE_NUMBERS.filter(function (n) { return n !== target; });
    var others = shuffle(pool).slice(0, 2);
    var numbers = shuffle([target].concat(others));
    var teams = shuffle(TEAMS);
    setPrompt('🏎️ ' + target + ' numaralı arabayı bul!', target + ' numaralı arabayı bul');
    numbers.forEach(function (n, i) {
      var team = teams[i % teams.length];
      var card = el('div', 'car-choice', carSVG(team, n));
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', n + ' numaralı araba');
      card.dataset.num = String(n);
      card.addEventListener('click', function () {
        if (card.dataset.locked) return;
        state.attempts++;
        if (n === target) {
          card.dataset.locked = '1';
          card.classList.add('correct');
          sfxGood(); speak('Süper! ' + target + ' numara!', true);
          addStars(1); state.correct++;
          later(function () { card.classList.add('driveoff'); }, 450);
          later(function () { nextQuestion(); }, 1200);
        } else {
          card.classList.add('wrong');
          sfxBad(); speak('Bu ' + n + '. ' + target + ' numaralı arabayı bul', true);
          later(function () { card.classList.remove('wrong'); }, 450);
        }
      });
      stage.appendChild(card);
    });
  }

  // ---------- MODE 2: count cars ----------
  function qCount(stage) {
    var count = 1 + rnd(10);
    var team = pick(TEAMS);
    var cols = count <= 3 ? count : (count <= 6 ? 3 : (count <= 8 ? 4 : 5));
    var grid = el('div', 'count-grid');
    grid.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
    grid.style.maxWidth = (cols * 190) + 'px';
    setPrompt('🔢 Kaç araba var? Say ve dokun!', 'Kaç araba var? Say ve seç');
    var counted = 0;
    for (var i = 0; i < count; i++) {
      (function () {
        var c = el('div', 'count-car', carSVG(team, ''));
        c.addEventListener('click', function () {
          if (c.classList.contains('tapped')) return;
          c.classList.add('tapped');
          counted++;
          var badge = el('div', 'cbadge', String(counted));
          c.appendChild(badge);
          sfxTap(); speak(NUM_NAMES[counted] || String(counted), true);
        });
        grid.appendChild(c);
      })();
    }
    stage.appendChild(grid);

    var answers = el('div', 'answers');
    var opts = makeOptions(count, 1, 10, 3);
    opts.forEach(function (n) {
      var b = el('button', 'num-answer', String(n));
      b.setAttribute('aria-label', n);
      b.addEventListener('click', function () {
        if (b.dataset.locked) return;
        state.attempts++;
        if (n === count) {
          b.dataset.locked = '1';
          b.classList.add('correct');
          sfxGood(); speak('Harika! ' + NUM_NAMES[count] + ' araba!', true);
          addStars(1); state.correct++;
          later(function () { nextQuestion(); }, 1300);
        } else {
          b.classList.add('wrong');
          sfxBad(); speak('Tekrar say. Kaç araba var?', true);
          later(function () { b.classList.remove('wrong'); }, 450);
        }
      });
      answers.appendChild(b);
    });
    stage.appendChild(answers);
  }

  // ---------- MODE 3: next number on the line ----------
  function qOrder(stage) {
    var start = 1 + rnd(7); // 1..7, three consecutive numbers start..start+2
    var nums = [start, start + 1, start + 2];
    var missingIdx = 1; // middle always missing -> true "which comes next/in between"
    var teams = shuffle(TEAMS);
    setPrompt('🚦 Boşluğa hangi sayı gelir?', 'Boşluğa hangi sayı gelir?');
    var line = el('div', 'numline');
    nums.forEach(function (n, i) {
      var slot = el('div', 'nl-slot' + (i === missingIdx ? ' missing' : ''));
      slot.appendChild(el('div', '', carSVG(teams[i], i === missingIdx ? '' : n)));
      var q = el('div', 'nl-q', i === missingIdx ? '?' : String(n));
      if (i === missingIdx) q.id = 'nlQuestion';
      slot.appendChild(q);
      line.appendChild(slot);
    });
    stage.appendChild(line);

    var answers = el('div', 'answers');
    var correctAns = nums[missingIdx];
    var opts = makeOptions(correctAns, 1, 10, 3);
    opts.forEach(function (n) {
      var b = el('button', 'num-answer', String(n));
      b.setAttribute('aria-label', n);
      b.addEventListener('click', function () {
        if (b.dataset.locked) return;
        state.attempts++;
        if (n === correctAns) {
          b.dataset.locked = '1';
          b.classList.add('correct');
          var q = $('#nlQuestion');
          if (q) { q.textContent = String(correctAns); q.classList.add('filled'); }
          sfxGood(); speak('Evet! ' + NUM_NAMES[correctAns] + '.', true);
          addStars(1); state.correct++;
          later(function () { nextQuestion(); }, 1300);
        } else {
          b.classList.add('wrong');
          sfxBad(); speak('Tekrar dene.', true);
          later(function () { b.classList.remove('wrong'); }, 450);
        }
      });
      answers.appendChild(b);
    });
    stage.appendChild(answers);
  }

  // ---------- end of a round ----------
  function endRound() {
    clearTimers();
    sfxWin();
    speak('Tebrikler Alp! ' + state.correct + ' yıldız kazandın!', true);
    var root = app();
    root.innerHTML = '';
    var screen = el('div', 'screen game');
    screen.appendChild(topbar({ back: showHome }));
    var wrap = el('div', 'race-wrap');
    wrap.style.background = 'linear-gradient(180deg,#22365a,#0e1626)';
    var ov = el('div', 'overlay');
    ov.innerHTML =
      '<div class="big">🏆</div>' +
      '<h2>Tebrikler Alp!</h2>' +
      '<div class="starrow">' + starRow(state.correct, state.rounds) + '</div>' +
      '<p>' + state.correct + ' / ' + state.rounds + ' doğru</p>';
    var row = el('div', 'btnrow');
    var again = el('button', 'bigbtn green', '🔁 Tekrar Oyna');
    again.addEventListener('click', function () { sfxTap(); startMode(state.mode); });
    row.appendChild(again);
    var home = el('button', 'bigbtn', '🏠 Ana Sayfa');
    home.addEventListener('click', function () { sfxTap(); showHome(); });
    row.appendChild(home);
    ov.appendChild(row);
    wrap.appendChild(ov);
    screen.appendChild(wrap);
    root.appendChild(screen);
    confetti(wrap, 36);
  }

  function starRow(got, total) {
    var s = '';
    for (var i = 0; i < total; i++) s += '<span class="s' + (i < got ? ' on' : '') + '">⭐</span>';
    return s;
  }

  // ---------- MODE 4: race ----------
  function startRace() {
    clearTimers();
    var root = app();
    root.innerHTML = '';
    var screen = el('div', 'screen game');
    var backBtn = topbar({ back: showHome });
    screen.appendChild(backBtn);

    var wrap = el('div', 'race-wrap');
    wrap.innerHTML = '' +
      '<div class="race-sky-deco">' +
      '  <div class="cloud" style="left:8%;top:20%"></div>' +
      '  <div class="cloud" style="left:44%;top:8%;transform:scale(.8)"></div>' +
      '  <div class="cloud" style="left:74%;top:24%;transform:scale(1.1)"></div>' +
      '</div>' +
      '<div class="race-road">' +
      '  <div class="race-kerb k1"></div>' +
      '  <div class="race-dash" id="raceDash"></div>' +
      '  <div class="race-kerb k2"></div>' +
      '</div>';
    screen.appendChild(wrap);
    root.appendChild(screen);

    var hud = el('div', 'race-hud', '<span>🏁</span><div class="hudrow" id="hudDots"></div><span id="hudCount">0/5</span>');
    wrap.appendChild(hud);
    var dots = $('#hudDots');
    for (var i = 0; i < 5; i++) dots.appendChild(el('div', 'hud-dot'));
    var nextBadge = el('div', 'race-next', '');
    nextBadge.id = 'raceNext';
    wrap.appendChild(nextBadge);

    var car = el('div', 'race-car', carSVG(TEAMS[rnd(TEAMS.length)], 1));
    car.id = 'raceCar';
    wrap.appendChild(car);

    var pedal = el('button', 'pedal', '<span class="picon">🏎️</span><span>GAZ</span>');
    pedal.id = 'pedal';
    pedal.setAttribute('aria-label', 'Gaz');
    wrap.appendChild(pedal);

    var targets = [];
    while (targets.length < 5) { var n = pick(RACE_NUMBERS); if (targets.indexOf(n) === -1) targets.push(n); }
    targets.sort(function (a, b) { return a - b; });

    var gates = [];
    targets.forEach(function (n, i) {
      var frac = 0.34 + (i * 0.52) / (targets.length - 1);
      var g = el('div', 'gate', '<div class="gsign">' + n + '</div><div class="gpost"></div>');
      g.style.left = (frac * 100) + '%';
      g.dataset.num = String(n);
      g.dataset.frac = String(frac);
      wrap.appendChild(g);
      gates.push(g);
    });

    var carX = 0.11;
    var nextGate = 0;
    var holding = false;
    var boost = 0;
    var finished = false;
    var guard = 0;

    function setDots() {
      var dn = dots.querySelectorAll('.hud-dot');
      for (var i = 0; i < dn.length; i++) dn[i].classList.toggle('on', i < nextGate);
      var hc = $('#hudCount'); if (hc) hc.textContent = nextGate + '/5';
    }
    function markNext() {
      gates.forEach(function (g, i) { g.classList.toggle('next', i === nextGate && !finished); });
      setDots();
      if (nextBadge) nextBadge.textContent = finished || nextGate >= targets.length ? '🏁' : ('Sıradaki: ' + targets[nextGate]);
    }
    function updateCar() {
      carX = clamp(carX + boost, 0, 0.86);
      var px = carX * wrap.clientWidth;
      car.style.left = px + 'px';
    }
    markNext();
    setPrompt('🏁 Sıradaki sayıya bas ve gaza gel!', 'Sıradaki sayıya bas ve gaza gel');

    function onDown(e) {
      e.preventDefault();
      if (finished) return;
      holding = true; boost = 0.011;
      pedal.classList.add('down');
      sfxEngine();
    }
    function onUp() {
      holding = false; boost = 0; pedal.classList.remove('down');
    }
    pedal.addEventListener('pointerdown', onDown);
    pedal.addEventListener('pointerup', onUp);
    pedal.addEventListener('pointercancel', onUp);
    pedal.addEventListener('pointerleave', onUp);
    pedal.addEventListener('touchstart', function (e) { e.preventDefault(); onDown(e); }, { passive: false });
    pedal.addEventListener('touchend', function (e) { e.preventDefault(); onUp(); }, { passive: false });

    gates.forEach(function (g, i) {
      g.addEventListener('click', function () {
        if (finished) return;
        if (i !== nextGate) {
          sfxBad();
          g.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(.9) rotate(-4deg)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 300 });
          speak('Önce ' + targets[nextGate] + ' numara!', true);
          return;
        }
        // correct gate: drive to it
        nextGate++;
        var frac = parseFloat(g.dataset.frac);
        sfxGood();
        speak(NUM_NAMES[targets[i]] + '!', true);
        addStars(1);
        g.classList.add('got');
        var cruise = setInterval(function () {
          carX = clamp(carX + 0.012, 0, Math.max(0.11, frac - 0.16));
          updateCar();
        }, 16);
        state.timers.push(cruise);
        later(function () {
          clearInterval(cruise);
          if (nextGate >= gates.length) { finishRace(); }
          else {
            markNext();
            setPrompt('🏁 Sıradaki: ' + targets[nextGate], 'Sıradaki sayı ' + NUM_NAMES[targets[nextGate]]);
          }
        }, 850);
      });
    });

    function finishRace() {
      if (finished) return;
      finished = true;
      clearTimers();
      pedal.classList.remove('down');
      sfxWin();
      speak('Tebrikler Alp! Yarışı kazandın!', true);
      // car drives off right
      car.style.transition = 'left 1.4s ease-in';
      car.style.left = (wrap.clientWidth + 260) + 'px';
      markNext();
      var ov = el('div', 'overlay');
      ov.innerHTML =
        '<div class="big">🏆</div>' +
        '<h2>Yarışı Kazandın Alp!</h2>' +
        '<div class="starrow">' + starRow(5, 5) + '</div>' +
        '<p>5 yıldız kazandın!</p>';
      var row = el('div', 'btnrow');
      var again = el('button', 'bigbtn green', '🔁 Tekrar Yarış');
      again.addEventListener('click', function () { sfxTap(); startRace(); });
      row.appendChild(again);
      var home = el('button', 'bigbtn', '🏠 Ana Sayfa');
      home.addEventListener('click', function () { sfxTap(); showHome(); });
      row.appendChild(home);
      ov.appendChild(row);
      wrap.appendChild(ov);
      confetti(wrap, 50);
    }

    var loop = every(function () {
      if (finished) return;
      guard++;
      if (holding) {
        carX = clamp(carX + 0.009, 0, 0.86);
      }
      updateCar();
      // gentle idle bob
      if (!holding) car.style.transform = 'translateY(-58%) translateY(' + (Math.sin(guard / 9) * 2) + 'px)';
      else car.style.transform = 'translateY(-58%)';
    }, 16);

    state.raceCancel = function () { holding = false; finished = true; clearInterval(loop); };
  }

  // ---------- confetti ----------
  function confetti(container, n) {
    var colors = ['#e10600', '#ffc400', '#19c37d', '#2f7bff', '#a259ff', '#ff8a00', '#ffffff'];
    var layer = el('div', 'confetti');
    for (var i = 0; i < n; i++) {
      var c = el('div', 'cf');
      c.style.left = (Math.random() * 100) + '%';
      c.style.background = colors[rnd(colors.length)];
      c.style.animationDuration = (1.6 + Math.random() * 1.6) + 's';
      c.style.animationDelay = (Math.random() * 0.5) + 's';
      c.style.transform = 'rotate(' + rnd(360) + 'deg)';
      c.style.width = (8 + rnd(10)) + 'px';
      c.style.height = (12 + rnd(12)) + 'px';
      layer.appendChild(c);
    }
    container.appendChild(layer);
    setTimeout(function () { if (layer.parentNode) layer.parentNode.removeChild(layer); }, 3600);
  }

  // ---------- boot ----------
  function boot() {
    loadStars();
    // unlock audio on first touch (iOS requirement)
    function unlock() {
      audioCtx();
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.getVoices(); } catch (e) {}
      }
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('touchstart', unlock);
    }
    document.addEventListener('pointerdown', unlock);
    document.addEventListener('touchstart', unlock, { passive: true });

    // prevent pinch zoom / double-tap zoom
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    document.addEventListener('dblclick', function (e) { e.preventDefault(); });
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    showHome();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // PWA: register service worker when served over http(s)
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache unavailable */ });
    });
  }
})();
