/* 小猫乐乐 V2 — 9 大升级小游戏（接小鱼、戳泡泡、三步洗澡、找罐头、数小鱼、躲猫猫、画画合影、儿歌钢琴、跳舞派对） */
window.LELE_GAMES = (function () {
  var host = null;
  var G = null, raf = 0;

  var FISH_SVG = '<svg viewBox="0 0 64 64"><path d="M16 32 Q32 12 54 27 Q60 32 54 37 Q32 52 16 32Z" fill="#5BA8D8" stroke="#2D6E99" stroke-width="3"/><path d="M16 32 L5 21 L9 32 L5 43 Z" fill="#4B96C8" stroke="#2D6E99" stroke-width="2.5" stroke-linejoin="round"/><circle cx="44" cy="29" r="3" fill="#23323E"/></svg>';
  var CAN_SVG = '<svg viewBox="0 0 64 64"><rect x="12" y="22" width="40" height="30" rx="8" fill="#F2B838" stroke="#C48914" stroke-width="3"/><ellipse cx="32" cy="22" rx="20" ry="6" fill="#FFF3D2" stroke="#C48914" stroke-width="2.5"/><path d="M24 37 Q32 30 40 37 Q32 44 24 37Z" fill="#E8546C"/></svg>';
  var ZH = ['', '一', '二', '三', '四', '五', '六'];
  var PCOLORS = ['#E84848', '#F28C28', '#F2C230', '#58B24C', '#3C8BE0', '#8A62C8', '#FF8CB2'];
  var STAMPS = ['⭐', '💖', '🐟', '🐾'];
  var NOTES = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77];
  var KEYC = ['#E8546C', '#EE8A3A', '#E4B428', '#5CAE4E', '#2A9E96', '#4A82D4', '#8A62C8'];

  function $(s) { return document.querySelector(s); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function place(el, x, y, half) { el.style.transform = 'translate(' + (x - half).toFixed(1) + 'px,' + (y - half).toFixed(1) + 'px)'; }

  function floatText(x, y, txt) {
    var s = document.createElement('span');
    s.className = 'ft'; s.textContent = txt;
    s.style.left = x + 'px'; s.style.top = y + 'px';
    host.fx.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 950);
  }

  function catRect() {
    var wr = host.catwrap.getBoundingClientRect(), fr = host.fx.getBoundingClientRect();
    return { l: wr.left - fr.left, t: wr.top - fr.top, w: wr.width, h: wr.height };
  }

  function later(fn, ms) {
    var id = setTimeout(function () { if (G && !G.done) fn(); }, ms);
    if (G) G.timers.push(id);
    return id;
  }

  function earn(n) {
    host.addStars(n);
    if (G) G.earned = (G.earned || 0) + n;
  }

  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }

  function cleanup() {
    stopLoop();
    if (G && G.timers) G.timers.forEach(clearTimeout);
    host.fx.innerHTML = '';
    host.stage.style.touchAction = '';
    host.catwrap.style.touchAction = '';
    host.catwrap.style.setProperty('--cx', '0px');
    host.catSvg.style.setProperty('--lean', '0deg');
    host.catSvg.classList.remove('wide', 'hide');
    host.stage.classList.remove('mini');
    $('#dirt').innerHTML = '';
  }

  function exit() {
    cleanup();
    G = null;
    $('#result').hidden = true;
    host.setUI('home');
  }

  function showResult(title, sub, stars) {
    $('#rTitle').textContent = title;
    $('#rSub').textContent = sub;
    $('#rStars').textContent = stars;
    $('#result').hidden = false;
  }

  function finishGame(title, sub) {
    if (!G || G.done) return;
    G.done = true;
    var n = G.earned || 0;
    cleanup();
    host.gain({ mood: 16, energy: -5 });
    window.LELE_CAT.addTempClass('love', 2000);
    window.LELE_AUDIO.react(window.LELE_AUDIO.S.win);
    showResult(title, sub, n);
  }

  function endTimedGame() {
    if (!G || G.done) return;
    G.done = true;
    stopLoop();
    var stars = Math.max(1, Math.round(G.score / 2));
    cleanup();
    host.gain({ mood: 20, energy: -8, food: -5 });
    host.addStars(stars);
    window.LELE_CAT.addTempClass('love', 2000);
    window.LELE_AUDIO.react(window.LELE_AUDIO.S.win);
    showResult('时间到！', '一共得了 ' + G.score + ' 分喵～', stars);
  }

  function start(type) {
    $('#result').hidden = true;
    if (!host.canPlay()) return;
    cleanup();
    var timed = (type === 'fish' || type === 'bubble');
    G = { type: type, t: 0, dur: 25, timed: timed, score: 0, count: 0, items: [], spawn: 0, last: 0, cx: 0, tx: 0, done: false, hint: '', timers: [], earned: 0 };
    host.setUI('game');
    $('#gTime').hidden = !timed;
    $('#gTime').textContent = '25';

    if (type === 'fish') {
      G.hint = '左右拖动小猫，接住小鱼和金罐头！';
      $('#gScore').textContent = '0 分';
      host.stage.style.touchAction = 'none';
    } else if (type === 'bubble') {
      G.hint = '点一点，戳破彩色泡泡！';
      $('#gScore').textContent = '0 分';
    } else if (type === 'bath') {
      setupBath();
    } else if (type === 'cups') {
      setupCups();
    } else if (type === 'draw') {
      setupDraw();
    } else if (type === 'count') {
      setupCount();
    } else if (type === 'peek') {
      setupPeek();
    }
    host.setBubble(G.hint);
    window.LELE_AUDIO.speak(G.hint);
    if (timed) raf = requestAnimationFrame(tick);
  }

  /* ===== 1. 接小鱼 & 2. 戳泡泡 ===== */
  function tick(ts) {
    if (!G || G.done) return;
    var dt = G.last ? Math.min(0.05, (ts - G.last) / 1000) : 0;
    G.last = ts;
    var W = host.fx.clientWidth, H = host.fx.clientHeight;
    if (G.type === 'fish') stepFish(dt, W, H);
    else stepBubble(dt, W, H);
    G.t += dt;
    $('#gTime').textContent = Math.max(0, Math.ceil(G.dur - G.t));
    if (G.t >= G.dur) { endTimedGame(); return; }
    raf = requestAnimationFrame(tick);
  }

  function stepFish(dt, W, H) {
    G.spawn -= dt;
    if (G.spawn <= 0) {
      G.spawn = Math.max(0.62, 1.05 - G.t * 0.012);
      var gold = Math.random() < 0.16;
      var el = document.createElement('div');
      el.className = 'it';
      el.innerHTML = gold ? CAN_SVG : FISH_SVG;
      var it = { x: 30 + Math.random() * (W - 60), y: -32, vy: (108 + Math.random() * 52) * (H / 600) * (1 + G.t / 85), pts: gold ? 3 : 1, el: el };
      host.fx.appendChild(el);
      place(el, it.x, it.y, 29);
      G.items.push(it);
    }
    var r = catRect(), mx = r.l + r.w / 2, mouthY = r.t + r.h * 0.47;
    var lim = Math.max(0, W / 2 - r.w * 0.28);
    G.tx = clamp(G.tx, -lim, lim);
    G.cx += (G.tx - G.cx) * Math.min(1, dt * 10);
    host.catwrap.style.setProperty('--cx', G.cx.toFixed(1) + 'px');
    host.catSvg.style.setProperty('--lean', clamp((G.tx - G.cx) * 0.08, -10, 10).toFixed(1) + 'deg');

    var near = false;
    for (var i = G.items.length - 1; i >= 0; i--) {
      var it2 = G.items[i];
      it2.y += it2.vy * dt;
      place(it2.el, it2.x, it2.y, 29);
      var dx = Math.abs(it2.x - mx);
      if (dx < r.w * 0.30) {
        if (it2.y > r.t + r.h * 0.30 && it2.y < mouthY + r.h * 0.12) {
          G.score += it2.pts; G.count++;
          $('#gScore').textContent = G.score + ' 分';
          floatText(it2.x - 10, it2.y - 20, '+' + it2.pts);
          window.LELE_AUDIO.vibrate(14);
          window.LELE_AUDIO.react(it2.pts > 1 ? window.LELE_AUDIO.S.sparkle : window.LELE_AUDIO.S.blip);
          window.LELE_CAT.setMouthOpen(0.9);
          setTimeout(function () { window.LELE_CAT.setMouthOpen(0); }, 180);
          it2.el.remove();
          G.items.splice(i, 1);
          continue;
        }
        if (it2.y > r.t - r.h * 0.26 && it2.y <= r.t + r.h * 0.30) near = true;
      }
      if (it2.y > H + 42) { it2.el.remove(); G.items.splice(i, 1); }
    }
    host.catSvg.classList.toggle('wide', near);
  }

  function stepBubble(dt, W, H) {
    G.spawn -= dt;
    if (G.spawn <= 0 && G.items.length < 10) {
      G.spawn = Math.max(0.55, 0.96 - G.t * 0.009);
      var size = 68 + Math.random() * 42, gold = Math.random() < 0.13, hue = Math.floor(Math.random() * 360);
      var el = document.createElement('div');
      el.className = 'bub' + (gold ? ' gold' : '');
      el.style.width = el.style.height = size + 'px';
      el.style.background = gold
        ? 'radial-gradient(circle at 32% 30%,#fff 0 9%,rgba(255,230,120,.78) 45%,rgba(240,180,40,.92))'
        : 'radial-gradient(circle at 32% 30%,#fff 0 9%,hsla(' + hue + ',85%,78%,.58) 42%,hsla(' + hue + ',80%,65%,.80))';
      var it = { el: el, size: size, x: size / 2 + Math.random() * (W - size), y: H + size / 2, vy: -(38 + Math.random() * 40) * (H / 600), ph: Math.random() * 6, amp: 8 + Math.random() * 14, pts: gold ? 3 : 1, dead: false };
      el.addEventListener('pointerdown', function (ev) { ev.preventDefault(); ev.stopPropagation(); popBubble(it); });
      host.fx.appendChild(el);
      G.items.push(it);
    }
    for (var i = G.items.length - 1; i >= 0; i--) {
      var b = G.items[i];
      if (b.dead) { G.items.splice(i, 1); continue; }
      b.y += b.vy * dt; b.ph += dt * 2.2;
      place(b.el, b.x + Math.sin(b.ph) * b.amp, b.y, b.size / 2);
      if (b.y < -b.size) { b.el.remove(); G.items.splice(i, 1); }
    }
  }

  function popBubble(it) {
    if (it.dead || !G || G.done) return;
    it.dead = true;
    var cx = it.x + Math.sin(it.ph) * it.amp;
    G.score += it.pts; G.count++;
    $('#gScore').textContent = G.score + ' 分';
    it.el.classList.add('pop');
    setTimeout(function () { it.el.remove(); }, 230);
    floatText(cx - 10, it.y - it.size / 2, '+' + it.pts);
    window.LELE_AUDIO.vibrate(12);
    window.LELE_AUDIO.react(window.LELE_AUDIO.S.pop);
    if (G.count % 4 === 0) window.LELE_CAT.playAnim('anim-bob', 420);
  }

  /* ===== 3. 三步升级版泡泡洗澡（搓泡泡 -> 花洒冲水 -> 吹风机吹干） ===== */
  var DIRT_SPOTS = [[240, 210, 18], [358, 224, 16], [304, 184, 15], [228, 500, 22], [362, 540, 24], [300, 620, 20], [174, 548, 16], [428, 544, 16]];
  var lastBathFx = 0, lastBathSfx = 0;

  function setupBath() {
    G.step = 'soap'; // soap -> rinse -> dry
    G.rinseProg = 0; G.dryProg = 0;
    G.hint = '第1步：用香皂帮小猫把泥巴搓掉！';
    $('#gScore').textContent = '搓泡泡 0%';
    host.catwrap.style.touchAction = 'none';

    var g = $('#dirt'); g.innerHTML = '';
    G.spots = DIRT_SPOTS.map(function (s) {
      var c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', s[0]); c.setAttribute('cy', s[1]); c.setAttribute('r', s[2]);
      c.style.opacity = '0.86';
      g.appendChild(c);
      return { el: c, x: s[0], y: s[1], h: 3, gone: false };
    });
    G.cleaned = 0;

    var bar = document.createElement('div');
    bar.className = 'bathtools';
    bar.innerHTML =
      '<button type="button" class="btool sel" data-bt="soap">🧼 搓泡泡</button>' +
      '<button type="button" class="btool" data-bt="rinse">🚿 冲水</button>' +
      '<button type="button" class="btool" data-bt="dry">💨 吹干</button>';
    bar.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-bt]');
      if (!btn) return;
      e.stopPropagation();
      selectBathStep(btn.getAttribute('data-bt'));
    });
    host.fx.appendChild(bar);
    G.bathBar = bar;
  }

  function selectBathStep(step) {
    if (!G || G.type !== 'bath') return;
    G.step = step;
    Array.prototype.forEach.call(G.bathBar.querySelectorAll('.btool'), function (b) {
      b.classList.toggle('sel', b.getAttribute('data-bt') === step);
    });
    if (step === 'soap') host.setBubble('用香皂把泥巴搓成泡泡！');
    else if (step === 'rinse') host.setBubble('第2步：用花洒把泡泡冲干净！');
    else host.setBubble('第3步：用暖暖吹风机把毛吹干！');
  }

  function scrubBath(e) {
    if (!G || G.type !== 'bath' || G.done || !(e.buttons > 0 || e.pointerType === 'touch')) return;
    var now = performance.now(), fr = host.fx.getBoundingClientRect();
    var lx = e.clientX - fr.left, ly = e.clientY - fr.top;

    if (G.step === 'soap') {
      var pt = host.catSvg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      var ctm = host.catSvg.getScreenCTM(); if (!ctm) return;
      var p = pt.matrixTransform(ctm.inverse());
      if (now - lastBathFx > 65) {
        lastBathFx = now;
        var f = document.createElement('span'), s = 14 + Math.random() * 20;
        f.className = 'foam'; f.style.width = f.style.height = s + 'px';
        f.style.left = (lx - s / 2 + (Math.random() * 18 - 9)) + 'px';
        f.style.top = (ly - s / 2 + (Math.random() * 18 - 9)) + 'px';
        host.fx.appendChild(f); setTimeout(function () { f.remove(); }, 1350);
      }
      if (now - lastBathSfx > 240) { lastBathSfx = now; window.LELE_AUDIO.react(window.LELE_AUDIO.S.tick); }
      G.spots.forEach(function (sp) {
        if (sp.gone) return;
        if (Math.hypot(sp.x - p.x, sp.y - p.y) < 76) {
          sp.h -= 0.16;
          sp.el.style.opacity = (Math.max(0, sp.h) / 3 * 0.86).toFixed(2);
          if (sp.h <= 0) { sp.gone = true; sp.el.style.display = 'none'; G.cleaned++; }
        }
      });
      var pct = Math.round(G.cleaned / G.spots.length * 100);
      $('#gScore').textContent = '搓泡泡 ' + pct + '%';
      if (G.cleaned >= G.spots.length) {
        G.bathBar.querySelector('[data-bt="soap"]').classList.add('done');
        window.LELE_AUDIO.react(window.LELE_AUDIO.S.sparkle);
        window.LELE_CAT.addTempClass('happy-eyes', 900);
        selectBathStep('rinse');
        $('#gScore').textContent = '冲水 0%';
      }
    } else if (G.step === 'rinse') {
      if (now - lastBathFx > 55) {
        lastBathFx = now;
        var w = document.createElement('span'); w.className = 'waterdrop';
        w.style.left = (lx + Math.random() * 24 - 12) + 'px';
        w.style.top = (ly - 10) + 'px';
        host.fx.appendChild(w); setTimeout(function () { w.remove(); }, 620);
      }
      if (now - lastBathSfx > 220) { lastBathSfx = now; window.LELE_AUDIO.react(window.LELE_AUDIO.S.splash); }
      G.rinseProg = Math.min(100, G.rinseProg + 2.4);
      $('#gScore').textContent = '冲水 ' + Math.round(G.rinseProg) + '%';
      if (G.rinseProg >= 100) {
        G.bathBar.querySelector('[data-bt="rinse"]').classList.add('done');
        window.LELE_AUDIO.react(window.LELE_AUDIO.S.sparkle);
        window.LELE_CAT.playAnim('anim-giggle', 650);
        selectBathStep('dry');
        $('#gScore').textContent = '吹干 0%';
      }
    } else if (G.step === 'dry') {
      if (now - lastBathFx > 75) {
        lastBathFx = now;
        floatText(lx - 8, ly - 8, pick(['✨', '💨', '🌟']));
      }
      if (now - lastBathSfx > 250) { lastBathSfx = now; window.LELE_AUDIO.react(window.LELE_AUDIO.S.dryer); }
      G.dryProg = Math.min(100, G.dryProg + 2.6);
      $('#gScore').textContent = '吹干 ' + Math.round(G.dryProg) + '%';
      if (G.dryProg >= 100) {
        G.done = true;
        cleanup();
        host.gain({ mood: 20, energy: -4 });
        host.addStars(5);
        host.unlockSticker('clean_cat');
        window.LELE_CAT.addTempClass('love', 2200);
        window.LELE_CAT.playAnim('anim-jump', 720);
        window.LELE_AUDIO.react(window.LELE_AUDIO.S.win);
        showResult('洗完香喷喷啦！', '毛毛蓬松又干净喵～', 5);
      }
    }
  }

  /* ===== 4. 找罐头（支持屏幕缩放重排） ===== */
  function setupCups() {
    host.stage.classList.add('mini');
    G.hint = '盯紧猫罐头藏在哪个杯子里！';
    G.round = 0; G.wins = 0; G.slotOf = [0, 1, 2]; G.jarAt = 0; G.phase = 'idle'; G.boxes = [];
    $('#gScore').textContent = '第 1 轮';
    var colors = ['#E8546C', '#289E96', '#8A62C8'];
    for (var i = 0; i < 3; i++) {
      (function (idx) {
        var box = document.createElement('div'); box.className = 'cbox';
        box.innerHTML = '<div class="cjar">' + CAN_SVG + '</div><div class="cup" role="button" tabindex="0" aria-label="杯子"><svg viewBox="0 0 80 90"><path d="M14 6H66L76 80H4Z" fill="' + colors[idx] + '"/><path d="M22 24H58" stroke="rgba(255,255,255,.55)" stroke-width="7" stroke-linecap="round"/><rect x="2" y="74" width="76" height="12" rx="6" fill="rgba(0,0,0,.2)"/></svg></div>';
        box.querySelector('.cup').addEventListener('click', function (ev) { ev.stopPropagation(); pickCup(idx); });
        host.fx.appendChild(box); G.boxes.push(box);
      })(i);
    }
    layoutCups();
    later(cupsRound, 2000);
  }
  function layoutCups() {
    if (!G || G.type !== 'cups' || !G.boxes) return;
    var W = host.fx.clientWidth, H = host.fx.clientHeight, xs = [W * 0.2, W * 0.5, W * 0.8];
    G.boxes.forEach(function (b, i) {
      b.style.transform = 'translate(' + (xs[G.slotOf[i]] - 41).toFixed(0) + 'px,' + (H * 0.5 - 50).toFixed(0) + 'px)';
    });
  }
  function cupsRound() {
    G.round++; $('#gScore').textContent = '第 ' + G.round + ' 轮'; G.phase = 'show';
    G.boxes.forEach(function (b) { b.classList.remove('show', 'up'); });
    G.jarAt = Math.floor(Math.random() * 3);
    host.say('看好哦，罐头在这里！', 2400);
    later(function () { G.boxes[G.jarAt].classList.add('show', 'up'); }, 450);
    later(function () { G.boxes[G.jarAt].classList.remove('up'); }, 1750);
    later(function () { G.boxes[G.jarAt].classList.remove('show'); }, 2250);
    var swaps = 3 + Math.min(G.round, 3), t0 = 2500;
    for (var k = 0; k < swaps; k++) {
      later(function () {
        var a = Math.floor(Math.random() * 3), c = (a + 1 + Math.floor(Math.random() * 2)) % 3, tmp = G.slotOf[a];
        G.slotOf[a] = G.slotOf[c]; G.slotOf[c] = tmp; layoutCups(); window.LELE_AUDIO.react(window.LELE_AUDIO.S.tick);
      }, t0 + k * 620);
    }
    later(function () { G.phase = 'pick'; host.say('罐头在哪个杯子里喵？', 3800); }, t0 + swaps * 620 + 180);
  }
  function pickCup(i) {
    if (!G || G.type !== 'cups' || G.phase !== 'pick') return;
    G.phase = 'reveal';
    var box = G.boxes[i]; box.classList.add('up');
    if (i === G.jarAt) {
      box.classList.add('show'); G.wins++; earn(2);
      host.say('找到啦！好厉害喵！', 2100);
      window.LELE_CAT.addTempClass('love', 2000);
      window.LELE_CAT.playAnim('anim-jump', 700);
      window.LELE_AUDIO.vibrate(18);
      window.LELE_AUDIO.react(window.LELE_AUDIO.S.win);
    } else {
      window.LELE_AUDIO.react(window.LELE_AUDIO.S.nope);
      host.say('这里空空的喵～', 1400);
      later(function () {
        G.boxes[G.jarAt].classList.add('show', 'up'); earn(1); host.say('原来在这里！', 2000);
      }, 1050);
    }
    later(function () {
      if (G.round >= 5) finishGame('玩完啦！', '5 轮里猜对了 ' + G.wins + ' 次');
      else cupsRound();
    }, 3000);
  }

  /* ===== 5. 数小鱼 ===== */
  function setupCount() {
    host.stage.classList.add('mini');
    G.q = 0; G.ok = 0; G.prev = 0; G.hint = '数一数，有几条小鱼？';
    $('#gScore').textContent = '0 / 5';
    G.layer = document.createElement('div');
    host.fx.appendChild(G.layer);
    later(countRound, 1800);
  }
  function countRound() {
    G.layer.innerHTML = ''; G.q++; G.locked = false; G.counted = 0;
    var n; do { n = 1 + Math.floor(Math.random() * 5); } while (n === G.prev);
    G.prev = n; G.target = n;
    var row = document.createElement('div'); row.className = 'capples'; G.layer.appendChild(row);
    for (var i = 0; i < n; i++) {
      var a = document.createElement('button'); a.type = 'button'; a.className = 'capple'; a.innerHTML = FISH_SVG;
      a.addEventListener('click', (function (btn) {
        return function (ev) {
          ev.stopPropagation();
          if (btn.getAttribute('data-c')) return;
          btn.setAttribute('data-c', '1'); G.counted++;
          btn.classList.add('hit');
          window.LELE_AUDIO.vibrate(10);
          window.LELE_AUDIO.react(window.LELE_AUDIO.S.blip);
          window.LELE_AUDIO.speak(ZH[G.counted]);
        };
      })(a));
      row.appendChild(a);
    }
    var opts = [n];
    while (opts.length < 3) { var m = 1 + Math.floor(Math.random() * 5); if (opts.indexOf(m) < 0) opts.push(m); }
    opts.sort(function () { return Math.random() - 0.5; });
    var ch = document.createElement('div'); ch.className = 'cchoices'; G.layer.appendChild(ch);
    var cols = ['#E8546C', '#289E96', '#8A62C8'];
    opts.forEach(function (m, idx) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'cnum'; b.style.setProperty('--c', cols[idx]);
      b.textContent = m;
      b.addEventListener('click', function (ev) { ev.stopPropagation(); chooseNum(m, b); });
      ch.appendChild(b);
    });
    host.say('有几条小鱼呀？', 3200);
  }
  function chooseNum(m, b) {
    if (!G || G.locked || b.disabled) return;
    if (m === G.target) {
      G.locked = true; G.ok++; $('#gScore').textContent = G.ok + ' / 5'; earn(2);
      Array.prototype.forEach.call(G.layer.querySelectorAll('.capple'), function (a, i) {
        a.style.setProperty('--d', (i * 0.08) + 's'); a.classList.remove('hit'); void a.offsetWidth; a.classList.add('bounce');
      });
      host.say(ZH[m] + '条！答对啦喵！', 2100);
      window.LELE_CAT.addTempClass('love', 2000);
      window.LELE_AUDIO.react(window.LELE_AUDIO.S.giggle);
      later(function () { if (G.q >= 5) finishGame('真聪明！', '数对了 5 次小鱼'); else countRound(); }, 2300);
    } else {
      b.disabled = true; b.classList.add('nope');
      setTimeout(function () { b.classList.remove('nope'); }, 350);
      window.LELE_AUDIO.react(window.LELE_AUDIO.S.nope);
      host.say('再数一数哦～', 1700);
    }
  }

  /* ===== 6. 躲猫猫（修复退出按钮冒泡 Bug） ===== */
  function setupPeek() {
    G.hint = '躲猫猫！点点找小猫'; G.covered = false; G.n = 0; $('#gScore').textContent = '0 次';
    later(coverCat, 1600);
  }
  function coverCat() {
    G.covered = true; host.catSvg.classList.add('hide');
    window.LELE_AUDIO.react(window.LELE_AUDIO.S.hum);
    host.say('捂住眼睛啦，快来点我！', 3400);
  }
  function handleStageClick(e) {
    if (!G || G.type !== 'peek' || G.done || !G.covered) return;
    if (e.target.closest('#ghud') || e.target.closest('#result')) return;
    G.covered = false; host.catSvg.classList.remove('hide'); G.n++; earn(1); host.gain({ mood: 2 });
    $('#gScore').textContent = G.n + ' 次';
    host.say(pick(['躲猫猫！找到啦喵！', '哈哈，被你发现了！']), 1700);
    window.LELE_CAT.playAnim('anim-jump', 700);
    window.LELE_AUDIO.vibrate(18);
    window.LELE_AUDIO.react(window.LELE_AUDIO.S.boing);
    later(coverCat, 1700 + Math.random() * 1200);
  }

  /* ===== 7. 画画合影（画笔粗细 + 贴纸印章 + 保存高清合影 PNG） ===== */
  function setupDraw() {
    G.hint = '涂鸦装饰小猫，点相机存合影！'; G.strokes = 0; $('#gScore').textContent = '画画合影';
    var cv = document.createElement('canvas'); cv.className = 'dcv'; host.fx.appendChild(cv);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = host.fx.clientWidth, H = host.fx.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var c = cv.getContext('2d'); c.scale(dpr, dpr); c.lineCap = 'round'; c.lineJoin = 'round';
    G.drawCanvas = cv; G.drawCtx = c;

    var color = PCOLORS[0], mode = 'pen', brushSz = 12, stampChar = '⭐', down = false, lx = 0, ly = 0;
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function applyStyle() {
      c.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
      c.strokeStyle = color; c.fillStyle = color; c.lineWidth = mode === 'erase' ? 32 : brushSz;
    }

    cv.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      var p = pos(e);
      if (mode === 'stamp') {
        c.globalCompositeOperation = 'source-over';
        c.font = '38px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(stampChar, p.x, p.y);
        window.LELE_AUDIO.vibrate(10);
        window.LELE_AUDIO.react(window.LELE_AUDIO.S.sparkle);
        G.strokes++;
        host.unlockSticker('artist');
        return;
      }
      down = true; lx = p.x; ly = p.y; applyStyle();
      c.beginPath(); c.arc(p.x, p.y, c.lineWidth / 2, 0, 6.2832); c.fill();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!down) return;
      var p = pos(e); applyStyle();
      c.beginPath(); c.moveTo(lx, ly); c.lineTo(p.x, p.y); c.stroke();
      lx = p.x; ly = p.y;
    });
    function up() {
      if (!down) return;
      down = false; G.strokes++;
      host.unlockSticker('artist');
      if (G.strokes % 4 === 0) {
        host.say(pick(['画得真好看喵！', '哇，小小大画家！', '好喜欢这个颜色！']), 1800);
        window.LELE_AUDIO.react(window.LELE_AUDIO.S.blip);
        host.gain({ mood: 2 });
      }
      if (G.strokes % 6 === 0) earn(1);
    }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

    var pal = document.createElement('div'); pal.className = 'palette'; host.fx.appendChild(pal);
    function sel(b) { Array.prototype.forEach.call(pal.children, function (x) { x.classList.remove('sel'); }); b.classList.add('sel'); }
    function mkTool(label, txt, fn) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'pc tool';
      b.textContent = txt; b.setAttribute('aria-label', label);
      b.addEventListener('click', function (ev) { ev.stopPropagation(); fn(b); });
      pal.appendChild(b); return b;
    }

    PCOLORS.forEach(function (col, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'pc' + (i === 0 ? ' sel' : '');
      b.style.setProperty('--c', col); b.setAttribute('aria-label', '颜色');
      b.addEventListener('click', function (ev) {
        ev.stopPropagation(); color = col; mode = 'pen'; sel(b); window.LELE_AUDIO.react(window.LELE_AUDIO.S.tick);
      });
      pal.appendChild(b);
    });
    var szBtn = mkTool('笔粗细', '●', function () {
      brushSz = brushSz === 8 ? 16 : (brushSz === 16 ? 26 : 8);
      szBtn.style.fontSize = brushSz === 8 ? '12px' : (brushSz === 16 ? '18px' : '24px');
      window.LELE_AUDIO.react(window.LELE_AUDIO.S.tick);
    });
    var stIdx = 0;
    var stBtn = mkTool('贴纸印章', STAMPS[0], function (b) {
      if (mode === 'stamp') { stIdx = (stIdx + 1) % STAMPS.length; stampChar = STAMPS[stIdx]; b.textContent = stampChar; }
      mode = 'stamp'; sel(b); window.LELE_AUDIO.react(window.LELE_AUDIO.S.tick);
    });
    var erBtn = mkTool('橡皮', '🧽', function (b) { mode = 'erase'; sel(b); });
    mkTool('清空', '🗑️', function () { c.clearRect(0, 0, W, H); host.say('擦干净啦，再画一张！', 1600); });
    mkTool('保存合影', '📷', function () { saveSnapshot(cv); });
  }

  function saveSnapshot(drawCv) {
    window.LELE_AUDIO.vibrate(20);
    window.LELE_AUDIO.react(window.LELE_AUDIO.S.shutter);
    var W = host.fx.clientWidth, H = host.fx.clientHeight;
    var out = document.createElement('canvas');
    out.width = W * 2; out.height = H * 2;
    var ctx2 = out.getContext('2d');
    ctx2.scale(2, 2);
    // 绘制明亮渐变背景
    var grad = ctx2.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#9AD3F5'); grad.addColorStop(0.65, '#E6F6E9'); grad.addColorStop(1, '#7AC96B');
    ctx2.fillStyle = grad; ctx2.fillRect(0, 0, W, H);

    // 绘制当前 3D 小猫 + 涂鸦
    var catObj = window.LELE_CAT.getCat();
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () {
      var r = catRect();
      ctx2.drawImage(img, r.l, r.t, r.w, r.h);
      ctx2.drawImage(drawCv, 0, 0, W, H);
      ctx2.fillStyle = 'rgba(59,35,22,0.75)';
      ctx2.font = 'bold 16px sans-serif';
      ctx2.fillText('小猫乐乐 · ' + catObj.name, 14, H - 16);
      try {
        var a = document.createElement('a');
        a.download = 'xiaomao-' + catObj.id + '-' + Date.now() + '.png';
        a.href = out.toDataURL('image/png');
        a.click();
        host.say('合影保存好啦喵！', 2200);
        earn(2);
        host.unlockSticker('artist');
      } catch (e) {
        host.say('咔嚓！拍得真好看喵！', 2000);
      }
    };
    img.src = catObj.img;
  }

  /* ===== 8. 小钢琴（自由弹 + 跟我弹 + 3首儿歌跟弹） ===== */
  var keyBtns = [], pm = { mode: 'free', seq: [], pos: 0, len: 1, busy: false, timers: [], songId: null };

  function initPiano() {
    var keysEl = $('#keys'); keysEl.innerHTML = ''; keyBtns = [];
    NOTES.forEach(function (f, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'key';
      b.style.setProperty('--c', KEYC[i]);
      b.textContent = String(i + 1);
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); pressKey(i); });
      keysEl.appendChild(b); keyBtns.push(b);
    });
    // 儿歌按钮栏
    var sb = $('#songBar'); sb.innerHTML = '';
    window.LELE_DATA.SONGS.forEach(function (sg) {
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'chip sm alt';
      btn.textContent = '🎵 ' + sg.name;
      btn.setAttribute('data-song', sg.id);
      btn.addEventListener('click', function () { startSong(sg); });
      sb.appendChild(btn);
    });
    $('#pFree').addEventListener('click', function () { setPianoMode('free'); });
    $('#pFollow').addEventListener('click', function () { setPianoMode('follow'); });
  }

  function clearKeyTargets() { keyBtns.forEach(function (b) { b.classList.remove('target'); }); }
  function pianoClearTimers() { pm.timers.forEach(clearTimeout); pm.timers = []; clearKeyTargets(); }
  function pianoReset() {
    pianoClearTimers(); pm.mode = 'free'; pm.busy = false; pm.songId = null;
    $('#pFree').className = 'chip sm sel'; $('#pFollow').className = 'chip sm alt';
    Array.prototype.forEach.call(document.querySelectorAll('#songBar .chip'), function (c) { c.className = 'chip sm alt'; });
    $('#pHint').textContent = '随便弹，或者挑一首儿歌跟着👇弹！';
  }
  function setPianoMode(m) {
    pianoClearTimers(); pm.mode = m; pm.songId = null;
    $('#pFree').className = 'chip sm ' + (m === 'free' ? 'sel' : 'alt');
    $('#pFollow').className = 'chip sm ' + (m === 'follow' ? 'sel' : 'alt');
    Array.prototype.forEach.call(document.querySelectorAll('#songBar .chip'), function (c) { c.className = 'chip sm alt'; });
    if (m === 'free') { pm.busy = false; $('#pHint').textContent = '随便按，小猫会跟着跳舞喵～'; }
    else { pm.len = 1; pm.seq = []; startFollowRound(false); }
  }
  function startSong(sg) {
    pianoClearTimers(); pm.mode = 'song'; pm.songId = sg.id; pm.seq = sg.seq.slice(); pm.pos = 0; pm.busy = false;
    $('#pFree').className = 'chip sm alt'; $('#pFollow').className = 'chip sm alt';
    Array.prototype.forEach.call(document.querySelectorAll('#songBar .chip'), function (c) {
      c.className = 'chip sm ' + (c.getAttribute('data-song') === sg.id ? 'sel' : 'alt');
    });
    $('#pHint').textContent = '《' + sg.name + '》跟着 👇 按钮弹！';
    keyBtns[pm.seq[0]].classList.add('target');
  }
  function litKey(i) { keyBtns[i].classList.add('lit'); setTimeout(function () { keyBtns[i].classList.remove('lit'); }, 240); }
  function pianoDance() {
    window.LELE_CAT.playAnim('anim-bob', 420);
    var r = catRect();
    floatText(r.l + r.w * (0.2 + Math.random() * 0.6), r.t + r.h * 0.16, pick(['♪', '♫', '🎵']));
  }
  function pressKey(i) {
    if (pm.busy) return;
    window.LELE_AUDIO.vibrate(10);
    window.LELE_AUDIO.tone(NOTES[i]); litKey(i); pianoDance();
    if (pm.mode === 'free') return;

    if (pm.mode === 'song') {
      if (i === pm.seq[pm.pos]) {
        clearKeyTargets(); pm.pos++;
        if (pm.pos >= pm.seq.length) {
          pm.busy = true;
          host.addStars(5); host.gain({ mood: 10 }); host.unlockSticker('musician');
          window.LELE_CAT.addTempClass('love', 2000);
          $('#pHint').textContent = '弹完一整首啦！小钢琴家太棒了！';
          pm.timers.push(setTimeout(function () { window.LELE_AUDIO.react(window.LELE_AUDIO.S.win); }, 320));
          pm.timers.push(setTimeout(function () { pm.pos = 0; pm.busy = false; keyBtns[pm.seq[0]].classList.add('target'); $('#pHint').textContent = '再来弹一遍吧！'; }, 2000));
        } else {
          keyBtns[pm.seq[pm.pos]].classList.add('target');
        }
      } else {
        window.LELE_AUDIO.react(window.LELE_AUDIO.S.nope);
      }
      return;
    }

    if (i === pm.seq[pm.pos]) {
      pm.pos++;
      if (pm.pos >= pm.seq.length) {
        pm.busy = true; var big = pm.len >= 4, n = big ? 5 : 2;
        host.addStars(n); host.gain({ mood: 5 }); host.unlockSticker('musician');
        window.LELE_CAT.addTempClass('love', 2000);
        $('#pHint').textContent = big ? '太厉害啦喵！' : '答对啦！';
        pm.timers.push(setTimeout(function () { window.LELE_AUDIO.react(window.LELE_AUDIO.S.win); }, 320));
        pm.len = big ? 1 : pm.len + 1;
        pm.timers.push(setTimeout(function () { startFollowRound(false); }, 1700));
      }
    } else {
      pm.busy = true; $('#pHint').textContent = '不对哦，再听一遍～';
      pm.timers.push(setTimeout(function () { startFollowRound(true); }, 1050));
    }
  }
  function startFollowRound(keep) {
    pianoClearTimers(); pm.busy = true; pm.pos = 0;
    if (!keep || !pm.seq.length) {
      pm.seq = [];
      for (var k = 0; k < pm.len; k++) {
        var n = Math.floor(Math.random() * 7);
        if (k && n === pm.seq[k - 1]) n = (n + 3) % 7;
        pm.seq.push(n);
      }
    }
    $('#pHint').textContent = '听我弹……';
    pm.seq.forEach(function (n, k) {
      pm.timers.push(setTimeout(function () { window.LELE_AUDIO.tone(NOTES[n]); litKey(n); pianoDance(); }, 650 + k * 620));
    });
    pm.timers.push(setTimeout(function () { pm.busy = false; $('#pHint').textContent = '轮到你啦！'; }, 650 + pm.seq.length * 620));
  }

  /* ===== 9. 跳舞派对 ===== */
  function doDance() {
    window.LELE_CAT.playAnim('anim-dance', 1350);
    window.LELE_CAT.addTempClass('happy-eyes', 1350);
    window.LELE_CAT.addTempClass('love', 1800);
    var r = catRect();
    for (var i = 0; i < 4; i++) {
      (function (k) {
        setTimeout(function () {
          floatText(r.l + r.w * (0.15 + Math.random() * 0.7), r.t + r.h * 0.2, pick(['♪', '♫', '✨', '🎵']));
        }, k * 240);
      })(i);
    }
    window.LELE_AUDIO.vibrate([15, 40, 15, 40, 15]);
    window.LELE_AUDIO.react(window.LELE_AUDIO.S.win);
    host.say(pick(['喵呜！跳舞派对开始啦！', '看我的猫步扭扭扭～', '跟着节奏一起跳！']));
    host.gain({ mood: 8 });
  }

  return {
    init: function (h) {
      host = h;
      initPiano();
      $('#gExit').addEventListener('click', function (e) { e.stopPropagation(); exit(); });
      $('#rHome').addEventListener('click', function (e) { e.stopPropagation(); exit(); });
      $('#rAgain').addEventListener('click', function (e) {
        e.stopPropagation();
        var t = G && G.type; cleanup(); if (t) start(t); else exit();
      });
      host.stage.addEventListener('pointermove', function (e) {
        if (G && G.type === 'fish' && !G.done) {
          var fr = host.fx.getBoundingClientRect();
          G.tx = e.clientX - fr.left - fr.width / 2;
        }
      });
      host.stage.addEventListener('pointerdown', function (e) {
        if (G && G.type === 'fish' && !G.done) {
          var fr = host.fx.getBoundingClientRect();
          G.tx = e.clientX - fr.left - fr.width / 2;
        }
      });
      host.stage.addEventListener('click', handleStageClick);
      host.catSvg.addEventListener('pointermove', scrubBath);
      host.catSvg.addEventListener('pointerdown', scrubBath);
      window.addEventListener('resize', function () { layoutCups(); });
      document.addEventListener('keydown', function (e) {
        if (G && G.type === 'fish' && !G.done) {
          if (e.key === 'ArrowLeft') G.tx -= 55;
          if (e.key === 'ArrowRight') G.tx += 55;
        }
      });
    },
    start: start,
    exit: exit,
    doDance: doDance,
    pianoReset: pianoReset,
    getActive: function () { return G; }
  };
})();
