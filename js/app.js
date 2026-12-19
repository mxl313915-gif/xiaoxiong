/* 小猫乐乐 V2 — 主控制器（完整存档、5只小猫衣柜、拖拽喂食、4大场景、贴纸图鉴、连续对话） */
(function () {
  var D = window.LELE_DATA;
  var A = window.LELE_AUDIO;
  var C = window.LELE_CAT;
  var GM = window.LELE_GAMES;

  var $ = function (s) { return document.querySelector(s); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };

  var stage = $('#stage'), fx = $('#fx'), catwrap = $('#catwrap'), catSvg = $('#catSvg');
  var bubble = $('#bubble'), note = $('#note');
  var micBtn = $('#micBtn'), micLab = $('#micLab'), sleepLab = $('#sleepLab'), weatherLab = $('#weatherLab');

  var ui = 'home', sleeping = false, eating = false, weather = 'sun';
  var snoreT = null, sleepT = null, noteT = null, sayT = null;
  var closetTab = 'cats'; // 'cats' | 'wear'

  /* ---------- 持久化存档（含状态值与温和离线衰减） ---------- */
  var store = {
    stars: 20,
    totalStars: 20,
    catId: 'orange',
    triedCats: { orange: true },
    sceneId: 'meadow',
    worn: {},
    muted: false,
    voiceMode: 'kitten',
    continuous: true,
    stickers: {},
    counts: { talk: 0, pet: 0, feed: 0 },
    st: { food: 78, mood: 84, energy: 92 },
    lastTs: Date.now()
  };

  try {
    var raw = localStorage.getItem('xiaomao.v2') || localStorage.getItem('xiongle.v3');
    if (raw) {
      var o = JSON.parse(raw);
      if (o && typeof o.stars === 'number') {
        store.stars = o.stars;
        store.totalStars = typeof o.totalStars === 'number' ? o.totalStars : o.stars;
        if (o.catId) store.catId = o.catId;
        if (o.triedCats) store.triedCats = o.triedCats;
        if (o.sceneId) store.sceneId = o.sceneId;
        if (o.worn) store.worn = o.worn;
        store.muted = !!o.muted;
        if (o.voiceMode) store.voiceMode = o.voiceMode;
        if (typeof o.continuous === 'boolean') store.continuous = o.continuous;
        if (o.stickers) store.stickers = o.stickers;
        if (o.counts) store.counts = o.counts;
        if (o.st) {
          // 温和离线衰减：每离开 1 小时略微下降，最低保留 35，回来不会饿惨
          var hrs = Math.min(12, Math.max(0, (Date.now() - (o.lastTs || Date.now())) / 3600000));
          store.st.food = clamp((o.st.food || 75) - hrs * 4, 35, 100);
          store.st.mood = clamp((o.st.mood || 80) - hrs * 3, 35, 100);
          store.st.energy = clamp((o.st.energy || 85) + hrs * 5, 40, 100);
        }
      }
    }
  } catch (e) {}

  function save() {
    store.lastTs = Date.now();
    try { localStorage.setItem('xiaomao.v2', JSON.stringify(store)); } catch (e) {}
  }

  /* ---------- HUD 与提示 ---------- */
  function idleText() {
    var g = GM.getActive();
    if (ui === 'game' && g && g.hint) return g.hint;
    if (sleeping) return '呼……呼……';
    if (A.isListening()) return '我在听，快跟我说喵～';
    var cat = C.getCat();
    return cat ? ('点点或摸摸' + cat.name + '吧！') : '点点我吧！';
  }
  function setBubble(t) { bubble.textContent = t; }
  function say(t, ms) {
    bubble.textContent = t;
    clearTimeout(sayT);
    A.speak(t);
    sayT = setTimeout(function () { bubble.textContent = idleText(); }, ms || 2200);
  }
  function showNote(t, ms) {
    note.textContent = t; note.classList.add('show');
    clearTimeout(noteT);
    noteT = setTimeout(function () { note.classList.remove('show'); }, ms || 5200);
  }
  function fillBar(id, v) {
    var b = $('#' + id);
    b.style.width = v.toFixed(0) + '%';
    b.parentNode.parentNode.classList.toggle('low', v < 25);
  }
  function renderHud() {
    fillBar('bFood', store.st.food);
    fillBar('bMood', store.st.mood);
    fillBar('bEnergy', store.st.energy);
    $('#starN').textContent = store.stars;
    var unlockedN = Object.keys(store.stickers).length;
    $('#stickerBadge').textContent = unlockedN + '/' + D.STICKERS.length;
  }
  function gain(o) {
    for (var k in o) store.st[k] = clamp(store.st[k] + o[k], 0, 100);
    renderHud(); save();
  }
  function addStars(n) {
    store.stars += n;
    store.totalStars += n;
    save(); renderHud();
    var pill = $('#starPill');
    pill.classList.remove('pop'); void pill.offsetWidth; pill.classList.add('pop');
    if (store.totalStars >= 30) unlockSticker('star_30');
    if (store.totalStars >= 80) unlockSticker('star_80');
  }

  /* ---------- 贴纸成就系统 ---------- */
  function unlockSticker(id) {
    if (store.stickers[id]) return;
    var st = null;
    D.STICKERS.forEach(function (x) { if (x.id === id) st = x; });
    if (!st) return;
    store.stickers[id] = true;
    save(); renderHud();
    showNote('🎉 解锁新贴纸：' + st.emoji + ' ' + st.name + '（点左上角星星查看）', 4800);
    A.react(A.S.sparkle);
  }

  function renderStickers() {
    var grid = $('#stickerGrid'); grid.innerHTML = '';
    D.STICKERS.forEach(function (st) {
      var ok = !!store.stickers[st.id];
      var d = document.createElement('div');
      d.className = 'card' + (ok ? ' on' : ' locked');
      d.innerHTML = '<span class="emoji-big">' + (ok ? st.emoji : '❓') + '</span><span class="nm">' + st.name + '</span><small>' + st.desc + '</small>';
      grid.appendChild(d);
    });
  }

  /* ---------- 面板切换 ---------- */
  var UIEL = {
    tray: $('#tray'), foodPanel: $('#foodPanel'), playPanel: $('#playPanel'),
    closetPanel: $('#closetPanel'), pianoPanel: $('#pianoPanel'),
    stickerPanel: $('#stickerPanel'), hud: $('#hud'), ghud: $('#ghud'), quickbar: $('#quickbar')
  };
  var UIMAP = {
    home: ['tray', 'hud', 'quickbar'],
    food: ['foodPanel', 'hud'],
    play: ['playPanel', 'hud'],
    closet: ['closetPanel', 'hud'],
    piano: ['pianoPanel', 'hud'],
    stickers: ['stickerPanel', 'hud'],
    game: ['ghud']
  };
  function setUI(n) {
    ui = n;
    var on = UIMAP[n] || UIMAP.home;
    for (var k in UIEL) UIEL[k].hidden = on.indexOf(k) < 0;
    if ((n === 'piano' || n === 'game') && A.isListening()) A.stopListen();
    bubble.textContent = idleText();
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) {
    b.addEventListener('click', function () { if (ui === 'piano') GM.pianoReset(); setUI('home'); });
  });
  $('#starPill').addEventListener('click', function () {
    if (sleeping) wake();
    renderStickers(); setUI('stickers');
  });

  /* ---------- 4 大场景切换 & 天气 ---------- */
  function applyScene(id, announce) {
    store.sceneId = id;
    D.SCENES.forEach(function (sc) { stage.classList.remove('scene-' + sc.id); });
    stage.classList.add('scene-' + id);
    var cur = D.SCENES[0];
    D.SCENES.forEach(function (sc) { if (sc.id === id) cur = sc; });
    $('#sceneChip').textContent = cur.icon + ' ' + cur.name;
    save();
    if (announce) {
      A.vibrate(12);
      A.react(A.S.sparkle);
      say('来到' + cur.name + '啦喵！', 2000);
    }
  }
  $('#sceneChip').addEventListener('click', function () {
    if (sleeping) wake();
    var idx = 0;
    D.SCENES.forEach(function (sc, i) { if (sc.id === store.sceneId) idx = i; });
    applyScene(D.SCENES[(idx + 1) % D.SCENES.length].id, true);
  });

  /* 草地小花 */
  (function () {
    var fls = $('#flowers'), icons = ['🌸', '🌼', '🌷', '🌺', '💮'];
    for (var i = 0; i < 12; i++) {
      var s = document.createElement('span'); s.className = 'fl'; s.textContent = pick(icons);
      s.style.left = (5 + Math.random() * 90) + '%'; s.style.bottom = (Math.random() * 58) + '%';
      s.style.fontSize = (11 + Math.random() * 8) + 'px'; s.style.animationDelay = (-Math.random() * 4) + 's';
      fls.appendChild(s);
    }
  })();

  var WI = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">';
  var CLOUD = '<path d="M9 19a5 5 0 0 1 .8-9.9A7 7 0 0 1 23.4 11.5 4 4 0 0 1 23 19z" fill="currentColor" fill-opacity=".25"/>';
  var WICON = {
    sun: WI + '<circle cx="16" cy="14" r="6" fill="currentColor" fill-opacity=".25"/><path d="M8 22h16M11 25h10"/><path d="M16 4v2M6 14h2M24 14h2M8.5 7.5l1.5 1.5M22 7.5l-1.5 1.5"/></svg>',
    rain: WI + CLOUD + '<path d="M11 23l-1.6 4M16 23l-1.6 4M21 23l-1.6 4"/></svg>',
    snow: WI + CLOUD + '<path d="M11 24v.01M16 27v.01M21 24v.01M13.5 27v.01M18.5 24v.01" stroke-width="3.6"/></svg>'
  };
  function setWeather(w) {
    weather = w;
    stage.classList.remove('rain', 'snow');
    catSvg.classList.remove('snow-cold');
    if (w === 'rain') stage.classList.add('rain');
    if (w === 'snow') { stage.classList.add('snow'); catSvg.classList.add('snow-cold'); }
    var labels = { sun: '晴天', rain: '下雨', snow: '下雪' };
    weatherLab.textContent = labels[w];
    $('#weatherIcon').innerHTML = WICON[w];
    var box = $('#weatherfx'); box.innerHTML = '';
    if (w === 'rain') {
      for (var i = 0; i < 38; i++) {
        var d = document.createElement('div'); d.className = 'drop';
        d.style.left = (Math.random() * 100) + '%'; d.style.top = (-Math.random() * 20) + '%';
        d.style.animationDuration = (0.55 + Math.random() * 0.65) + 's';
        d.style.animationDelay = (-Math.random() * 2) + 's';
        box.appendChild(d);
      }
      say('下雨啦，快撑起小花伞喵！', 2200);
    } else if (w === 'snow') {
      for (var j = 0; j < 34; j++) {
        var f = document.createElement('div'); f.className = 'flake';
        f.style.left = (Math.random() * 100) + '%'; f.style.top = (-Math.random() * 30) + '%';
        var sz = 4 + Math.random() * 7; f.style.width = f.style.height = sz + 'px';
        f.style.animationDuration = (3 + Math.random() * 4) + 's';
        f.style.animationDelay = (-Math.random() * 5) + 's';
        box.appendChild(f);
      }
      say('下雪啦！脸蛋冻红红的～', 2200);
    } else {
      say('太阳公公出来啦！', 1800);
    }
  }
  $('#weatherBtn').addEventListener('click', function () {
    if (sleeping) wake();
    var ord = ['sun', 'rain', 'snow'];
    setWeather(ord[(ord.indexOf(weather) + 1) % 3]);
  });

  /* ---------- 睡觉 ---------- */
  function wake() {
    if (!sleeping) return false;
    sleeping = false; clearInterval(snoreT); clearTimeout(sleepT);
    catSvg.classList.remove('sleep', 'yawn');
    stage.classList.remove('night');
    sleepLab.textContent = '睡觉';
    A.react(A.S.hello);
    say(store.st.energy >= 98 ? '睡饱啦，精神满满喵！' : '早安喵～');
    return true;
  }
  function goSleep() {
    if (A.isListening()) A.stopListen();
    setUI('home'); sleeping = true; stage.classList.add('night'); sleepLab.textContent = '叫醒';
    C.addTempClass('yawn', 1450); A.react(A.S.yawn); say('哈……好困喵……', 1900);
    clearTimeout(sleepT); clearInterval(snoreT);
    sleepT = setTimeout(function () {
      if (!sleeping) return;
      catSvg.classList.add('sleep'); bubble.textContent = '呼……呼……';
      A.react(A.S.snore);
      snoreT = setInterval(function () { if (sleeping) A.react(A.S.snore); }, 3800);
    }, 1450);
  }
  $('#sleepBtn').addEventListener('click', function () { if (sleeping) wake(); else goSleep(); });

  /* ---------- 喂食（支持点击直接喂 + 拖拽到嘴边喂！） ---------- */
  var foodGrid = $('#foodGrid');
  var dragFoodEl = null, dragFoodObj = null, dragStartPt = null, isDraggingFood = false;

  D.FOODS.forEach(function (f) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'card';
    b.innerHTML = '<svg viewBox="0 0 72 72">' + f.svg + '</svg><span class="nm">' + f.name + '</span><small>' + f.tag + '</small>';
    b.addEventListener('pointerdown', function (e) {
      dragStartPt = { x: e.clientX, y: e.clientY };
      dragFoodObj = f;
      isDraggingFood = false;
    });
    b.addEventListener('click', function () {
      if (isDraggingFood) return;
      eatFood(f);
    });
    foodGrid.appendChild(b);
  });

  document.addEventListener('pointermove', function (e) {
    if (!dragFoodObj || !dragStartPt) return;
    var dist = Math.hypot(e.clientX - dragStartPt.x, e.clientY - dragStartPt.y);
    if (!isDraggingFood && dist > 16) {
      isDraggingFood = true;
      dragFoodEl = document.createElement('div');
      dragFoodEl.className = 'drag-food';
      dragFoodEl.innerHTML = '<svg viewBox="0 0 72 72">' + dragFoodObj.svg + '</svg>';
      document.body.appendChild(dragFoodEl);
    }
    if (isDraggingFood && dragFoodEl) {
      dragFoodEl.style.left = e.clientX + 'px';
      dragFoodEl.style.top = e.clientY + 'px';
      C.lookAt(e.clientX, e.clientY);
      var r = catwrap.getBoundingClientRect();
      var mx = r.left + r.width * 0.5, my = r.top + r.height * 0.47;
      var near = Math.hypot(e.clientX - mx, e.clientY - my) < r.width * 0.42;
      catSvg.classList.toggle('wide', near);
    }
  });
  function endFoodDrag(e) {
    if (!dragFoodObj) return;
    if (isDraggingFood && dragFoodEl) {
      var r = catwrap.getBoundingClientRect();
      var mx = r.left + r.width * 0.5, my = r.top + r.height * 0.47;
      var hit = Math.hypot(e.clientX - mx, e.clientY - my) < r.width * 0.48;
      dragFoodEl.remove(); dragFoodEl = null;
      catSvg.classList.remove('wide');
      if (hit) eatFood(dragFoodObj);
    }
    dragFoodObj = null; dragStartPt = null;
    setTimeout(function () { isDraggingFood = false; }, 60);
  }
  document.addEventListener('pointerup', endFoodDrag);
  document.addEventListener('pointercancel', endFoodDrag);

  $('#eatBtn').addEventListener('click', function () {
    if (sleeping) wake();
    setUI('food'); A.speak('想吃什么呢？');
  });

  function eatFood(f) {
    if (eating) return;
    setUI('home');
    if (store.st.food >= 96 && (f.gain.mood || 0) < 20) {
      say('吃太饱啦，小肚肚圆滚滚喵！', 2200);
      C.playAnim('anim-giggle', 700); A.react(A.S.giggle); return;
    }
    eating = true;
    C.setFoodSvg('<g transform="translate(352 336) scale(1.25)">' + f.svg + '</g>');
    catSvg.classList.add('eating');
    A.vibrate(18);
    A.react(A.S.munch);
    say('啊呜啊呜～', 1500);
    setTimeout(function () {
      catSvg.classList.remove('eating');
      C.addTempClass('love', 2000);
      C.addTempClass('happy-eyes', 1200);
      gain(f.gain);
      store.counts.feed = (store.counts.feed || 0) + 1;
      if (store.counts.feed >= 3) unlockSticker('foodie');
      say(f.say || '太好吃啦喵！', 2200);
      A.react(A.S.meow);
      eating = false;
    }, 2250);
  }

  /* ---------- 衣柜（5只小猫切换 + 13件免费装扮） ---------- */
  function applyWear() {
    ['hat', 'face', 'ear', 'neck'].forEach(function (slot) {
      var id = store.worn[slot], it = null;
      D.ITEMS.forEach(function (x) { if (x.id === id) it = x; });
      $('#slot-' + slot).innerHTML = it ? it.svg : '';
    });
  }

  function renderCloset() {
    var grid = $('#closetGrid');
    grid.innerHTML = '';
    grid.className = closetTab === 'cats' ? 'grid cat-grid' : 'grid';
    $('#tabCats').className = 'chip sm ' + (closetTab === 'cats' ? 'sel' : 'alt');
    $('#tabWear').className = 'chip sm ' + (closetTab === 'wear' ? 'sel' : 'alt');
    $('#stripBtn').hidden = closetTab !== 'wear';

    if (closetTab === 'cats') {
      D.CATS.forEach(function (cat) {
        var on = store.catId === cat.id;
        var b = document.createElement('button'); b.type = 'button';
        b.className = 'card' + (on ? ' on' : '');
        b.innerHTML = '<img class="cat-thumb" src="' + cat.img + '" alt="' + cat.name + '"><span class="nm">' + cat.name + '</span><small>' + (on ? '当前出战' : cat.title) + '</small>';
        b.addEventListener('click', function () {
          store.catId = cat.id;
          store.triedCats[cat.id] = true;
          save();
          C.setCat(cat.id);
          renderCloset();
          A.vibrate(15);
          C.playAnim('anim-jump', 700);
          C.addTempClass('love', 1800);
          A.react(A.S.hello);
          say(cat.greet, 2400);
          if (Object.keys(store.triedCats).length >= 3) unlockSticker('cat_gang');
        });
        grid.appendChild(b);
      });
    } else {
      D.ITEMS.forEach(function (it) {
        var worn = store.worn[it.slot] === it.id;
        var b = document.createElement('button'); b.type = 'button';
        b.className = 'card' + (worn ? ' on' : '');
        b.innerHTML = '<svg viewBox="' + it.vb + '">' + it.svg + '</svg><span class="nm">' + it.name + '</span><small>' + (worn ? '穿着中' : '点我穿上') + '</small>';
        b.addEventListener('click', function () {
          store.worn[it.slot] = worn ? null : it.id;
          save(); applyWear(); renderCloset();
          A.vibrate(12);
          if (!worn) {
            C.addTempClass('love', 1800); C.playAnim('anim-nod', 650);
            A.react(A.S.win); say('真好看喵！');
            unlockSticker('fashion');
          } else {
            say('脱掉啦～');
          }
        });
        grid.appendChild(b);
      });
    }
  }
  $('#tabCats').addEventListener('click', function () { closetTab = 'cats'; renderCloset(); });
  $('#tabWear').addEventListener('click', function () { closetTab = 'wear'; renderCloset(); });
  $('#closetBtn').addEventListener('click', function () {
    if (sleeping) wake();
    renderCloset(); setUI('closet'); A.speak('换小猫还是穿衣服呢？');
  });
  $('#stripBtn').addEventListener('click', function () {
    store.worn = {}; save(); applyWear(); renderCloset(); say('全部脱掉啦喵！');
  });

  /* ---------- 小游戏菜单 ---------- */
  var playGrid = $('#playGrid');
  D.GAMES.forEach(function (g) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'card';
    b.innerHTML = '<svg viewBox="0 0 64 64">' + g.icon + '</svg><span class="nm">' + g.name + '</span><small>' + g.tag + '</small>';
    b.addEventListener('click', function () {
      if (g.id === 'piano') { GM.pianoReset(); setUI('piano'); A.speak('弹一弹吧！'); return; }
      if (g.id === 'dance') { setUI('home'); GM.doDance(); return; }
      GM.start(g.id);
    });
    playGrid.appendChild(b);
  });
  $('#playBtn').addEventListener('click', function () { if (sleeping) wake(); setUI('play'); A.speak('想玩什么游戏呢？'); });

  /* ---------- 变声切换 & 连聊开关 & 麦克风按钮 ---------- */
  function syncVoiceChips() {
    var vm = A.getVoiceMode();
    $('#voiceChip').textContent = vm.emoji + ' ' + vm.name;
    var cBtn = $('#contChip');
    cBtn.textContent = A.isContinuous() ? '🔁 连聊开' : '1️⃣ 单次聊';
    cBtn.classList.toggle('on', A.isContinuous());
  }
  $('#voiceChip').addEventListener('click', function () {
    var list = D.VOICE_MODES, idx = 0;
    list.forEach(function (v, i) { if (v.id === store.voiceMode) idx = i; });
    var next = list[(idx + 1) % list.length];
    store.voiceMode = next.id; A.setVoiceMode(next.id); save(); syncVoiceChips();
    A.vibrate(12); A.react(A.S.blip);
    showNote('变声已切到「' + next.emoji + ' ' + next.name + '」', 2500);
  });
  $('#contChip').addEventListener('click', function () {
    store.continuous = !store.continuous;
    A.setContinuous(store.continuous); save(); syncVoiceChips();
    A.vibrate(12);
    showNote(store.continuous ? '连续对话已开启：学完一句会自动继续听你说话！' : '已切换为单次模式：说一句后自动关麦。', 3200);
  });

  function babble() {
    if (sleeping) wake();
    var ms = A.react(A.S.babble);
    say('喵呜咿呀～', ms);
    var t0 = performance.now();
    (function f() {
      var el = performance.now() - t0;
      if (el >= ms) { C.setMouthOpen(0); return; }
      C.setMouthOpen(0.25 + 0.65 * Math.abs(Math.sin(el * 0.025)));
      requestAnimationFrame(f);
    })();
  }

  micBtn.addEventListener('click', async function () {
    if (sleeping) wake();
    if (A.isListening()) { A.stopListen(); return; }
    A.audio();
    A.vibrate(16);
    try {
      await A.startListen(false);
    } catch (err) {
      // 不再永久锁死权限！允许用户在系统设置允许后再次点击重试
      showNote('没打开麦克风：请点地址栏允许麦克风权限（需 https 网址），先用喵喵声陪你玩～', 7500);
      babble();
    }
  });

  /* ---------- 悬浮收集物与飞过的小鸟 ---------- */
  function spawnCollect() {
    if (ui !== 'home' || sleeping || A.isListening()) return;
    var W = fx.clientWidth || 300, H = fx.clientHeight || 400;
    var isStar = Math.random() < 0.58;
    var el = document.createElement('div'); el.className = 'collect';
    el.innerHTML = isStar
      ? '<svg viewBox="0 0 32 32"><path d="M16 3l3.8 8.4 9.2 1-6.9 6.1 2 9-8.1-4.7-8.1 4.7 2-9L3 12.4l9.2-1z" fill="#F2B72B" stroke="#C98A12" stroke-width="2"/></svg>'
      : '<span>' + pick(['🦋', '🌸', '💖']) + '</span>';
    var x = 44 + Math.random() * (W - 96), y = 76 + Math.random() * (H * 0.36);
    el.style.left = x + 'px'; el.style.top = y + 'px';
    el.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (el.classList.contains('pop')) return;
      el.classList.add('pop');
      A.vibrate(14); A.react(A.S.sparkle);
      if (isStar) addStars(1); else gain({ mood: 5 });
      setTimeout(function () { el.remove(); }, 280);
    });
    fx.appendChild(el);
    setTimeout(function () { if (el.parentNode && !el.classList.contains('pop')) el.remove(); }, 8500);
  }
  function spawnBird() {
    if (ui !== 'home' || sleeping || store.sceneId === 'room') return;
    var W = fx.clientWidth || 300, H = fx.clientHeight || 400;
    var el = document.createElement('div'); el.className = 'bird';
    el.innerHTML = '<svg viewBox="0 0 48 36"><ellipse cx="22" cy="20" rx="14" ry="10" fill="#6BB8E8"/><ellipse cx="34" cy="18" rx="8" ry="7" fill="#8AD0F0"/><circle cx="38" cy="16" r="2.5" fill="#2A2A2A"/><path d="M8 18 Q2 12 6 20 Q2 24 10 22" fill="#5AA0D0"/><path d="M28 12 Q32 4 36 10" fill="#6BB8E8"/><path d="M40 18 L46 16 L40 20Z" fill="#F0A030"/></svg>';
    var fromLeft = Math.random() < 0.5, y = 52 + Math.random() * (H * 0.30);
    el.style.top = y + 'px'; el.style.left = fromLeft ? '-50px' : (W + 10) + 'px';
    fx.appendChild(el);
    var start = performance.now(), dur = 5200 + Math.random() * 2800;
    (function fly(ts) {
      if (!el.parentNode) return;
      var p = Math.min(1, (ts - start) / dur);
      el.style.left = (fromLeft ? (-50 + p * (W + 80)) : (W + 10 - p * (W + 80))) + 'px';
      el.style.top = (y + Math.sin(p * Math.PI * 6) * 12) + 'px';
      el.style.transform = fromLeft ? '' : 'scaleX(-1)';
      if (p < 1) requestAnimationFrame(fly); else el.remove();
    })(start);
    el.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      A.vibrate(15); A.react(A.S.bird); gain({ mood: 6 }); addStars(1);
      C.playAnim('anim-jump', 700); say('抓住小鸟啦！+1 颗星喵！');
      el.remove();
    });
  }
  setInterval(function () { if (Math.random() < 0.36) spawnCollect(); }, 9500);
  setInterval(function () { if (Math.random() < 0.38) spawnBird(); }, 16500);

  /* ---------- 静音与隐藏诊断 ---------- */
  var SPK_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" fill-opacity=".25"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
  var SPK_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" fill-opacity=".25"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
  function renderMute() {
    var b = $('#muteBtn');
    b.innerHTML = store.muted ? SPK_OFF : SPK_ON;
    b.setAttribute('aria-pressed', String(store.muted));
    A.setMuted(store.muted);
  }
  $('#muteBtn').addEventListener('click', function () {
    store.muted = !store.muted; save(); renderMute();
    if (!store.muted) { A.audio(); A.react(A.S.meow); say('我又能喵喵说话啦！'); }
  });

  var DEBUG = /[?&]debug/.test(location.search);
  var dbgTaps = 0, dbgLast = 0;
  $('#starPill').addEventListener('dblclick', function () {
    DEBUG = !DEBUG; $('#dbgLink').hidden = !DEBUG;
  });

  /* ---------- 初始化各模块 ---------- */
  A.setMuted(store.muted);
  A.setVoiceMode(store.voiceMode);
  A.setContinuous(store.continuous);
  A.init({
    onLevel: function (lv) {
      C.setLevel(lv);
      micBtn.style.setProperty('--lv', lv.toFixed(2));
    },
    onLipSync: function (open) { C.setMouthOpen(open); },
    onStateChange: function (on) {
      micBtn.classList.toggle('on', on);
      micBtn.setAttribute('aria-pressed', String(on));
      micLab.textContent = on ? '我在听' : '跟我说';
      catSvg.classList.toggle('listen', on);
      bubble.textContent = idleText();
    },
    onHearingChange: function (h) { catSvg.classList.toggle('hearing', h); },
    onBubble: function (t, ms) {
      bubble.textContent = t; clearTimeout(sayT);
      sayT = setTimeout(function () { bubble.textContent = idleText(); }, ms || 2200);
    },
    onNote: showNote,
    onDbg: function (t) { if (DEBUG) showNote(t, 10000); },
    onRepeatDone: function () {
      bubble.textContent = idleText();
      gain({ mood: 4 });
      store.counts.talk = (store.counts.talk || 0) + 1;
      if (store.counts.talk >= 1) unlockSticker('first_talk');
    },
    canAutoResume: function () { return ui === 'home' && !sleeping && !eating; }
  });

  C.init(catSvg, {
    isBlocked: function () { return ui === 'game' || eating; },
    onWake: wake,
    onSay: say,
    onGain: gain,
    onInteract: function () {
      store.counts.pet = (store.counts.pet || 0) + 1;
      if (store.counts.pet >= 10) unlockSticker('pet_lover');
      save();
    }
  });

  GM.init({
    stage: stage, fx: fx, catwrap: catwrap, catSvg: catSvg,
    setUI: setUI, setBubble: setBubble, say: say, gain: gain,
    addStars: addStars, unlockSticker: unlockSticker,
    canPlay: function () {
      if (store.st.energy < 10) {
        setUI('home'); say('好困呀……先睡一觉或吃根香蕉吧喵～', 3200);
        C.addTempClass('yawn', 1400); A.react(A.S.yawn); return false;
      }
      return true;
    }
  });

  /* 定时状态微变化与主动撒娇 */
  var lastHint = 0;
  setInterval(function () {
    if (sleeping) { gain({ energy: 8 }); if (store.st.energy >= 100) wake(); return; }
    if (ui === 'game') return;
    gain({ food: -1.1, mood: -0.9, energy: -0.7 });
    var now = Date.now();
    if (ui === 'home' && !A.isListening() && !eating && now - lastHint > 42000) {
      if (store.st.food < 25) { say('肚子咕噜叫啦～想吃小鱼干喵', 3000); lastHint = now; }
      else if (store.st.energy < 20) { say('眼皮打架啦……想睡觉喵', 3000); lastHint = now; }
      else if (store.st.mood < 25) { say('好无聊呀，摸摸我或玩游戏嘛～', 3000); lastHint = now; }
    }
  }, 10000);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (A.isListening()) A.stopListen();
      if (ui === 'game') GM.exit();
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (ui === 'game') GM.exit();
      else if (ui !== 'home') { if (ui === 'piano') GM.pianoReset(); setUI('home'); }
    }
  });

  /* 启动渲染 */
  C.setCat(store.catId);
  bubble.textContent = idleText();
  applyWear();
  applyScene(store.sceneId, false);
  renderMute();
  renderHud();
  syncVoiceChips();
  showNote('欢迎来到小猫乐乐 V2！点「衣柜换猫」可切换 5 只 3D 小猫，点「跟我说」开启连聊学说话～', 6000);
})();
