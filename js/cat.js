/* 小猫乐乐 V2 — 3D 小猫角色控制与汤姆猫级多部位互动引擎 */
window.LELE_CAT = (function () {
  var svg, root, imgEl, eyeGlintL, eyeGlintR, lidL, lidR, pawL, pawR, foodAnimLayer;
  var currentCat = null;
  var blinkTimer = null;
  var headTapCount = 0, headTapTime = 0;
  var rubStart = null, rubDist = 0, lastPurr = 0;
  var callbacks = {
    onInteract: function () {},
    onWake: function () { return false; },
    isBlocked: function () { return false; },
    onSay: function () {},
    onGain: function () {}
  };

  function playAnim(cls, ms) {
    if (!root) return;
    var classes = ['anim-nod', 'anim-giggle', 'anim-jump', 'anim-sneeze', 'anim-dizzy', 'anim-pokeL', 'anim-pokeR', 'anim-wave', 'anim-dance', 'anim-tail', 'anim-bob'];
    classes.forEach(function (c) { root.classList.remove(c); });
    void root.getBoundingClientRect();
    root.classList.add(cls);
    clearTimeout(root._animT);
    root._animT = setTimeout(function () { root.classList.remove(cls); }, ms || 800);
  }

  function addTempClass(cls, ms) {
    if (!svg) return;
    svg.classList.remove(cls);
    void svg.getBoundingClientRect();
    svg.classList.add(cls);
    clearTimeout(svg['_t_' + cls]);
    svg['_t_' + cls] = setTimeout(function () { svg.classList.remove(cls); }, ms);
  }

  function setCat(catId) {
    var list = window.LELE_DATA.CATS;
    var found = list[0];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === catId) { found = list[i]; break; }
    }
    currentCat = found;
    if (imgEl) {
      imgEl.setAttribute('href', found.img);
      imgEl.setAttributeNS('http://www.w3.org/1999/xlink', 'href', found.img);
    }
    // 眼睑自动匹配该小猫真实毛色，眨眼/睡觉毫无违和感
    if (lidL) lidL.setAttribute('fill', found.furL);
    if (lidR) lidR.setAttribute('fill', found.furR);
    if (pawL) pawL.setAttribute('fill', found.paw);
    if (pawR) pawR.setAttribute('fill', found.paw);
    return found;
  }

  function setMouthOpen(v) {
    if (!svg) return;
    var clamped = Math.max(0, Math.min(1, v));
    svg.style.setProperty('--mouth', clamped.toFixed(3));
    svg.classList.toggle('talking', clamped > 0.02);
  }

  function setLevel(lv) {
    if (svg) svg.style.setProperty('--lv', Math.max(0, Math.min(1, lv)).toFixed(2));
  }

  /* 眼神微跟随（高亮瞳孔反光点随手指/鼠标轻动） */
  function lookAt(clientX, clientY) {
    if (!svg || !eyeGlintL || !eyeGlintR) return;
    if (svg.classList.contains('sleep') || svg.classList.contains('dizzy')) return;
    var r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var nx = ((clientX - (r.left + r.width * 0.5)) / (r.width * 0.6));
    var ny = ((clientY - (r.top + r.height * 0.37)) / (r.height * 0.45));
    nx = Math.max(-1, Math.min(1, nx));
    ny = Math.max(-1, Math.min(1, ny));
    var dx = (nx * 7).toFixed(1), dy = (ny * 5.5).toFixed(1);
    eyeGlintL.setAttribute('transform', 'translate(' + dx + ' ' + dy + ')');
    eyeGlintR.setAttribute('transform', 'translate(' + dx + ' ' + dy + ')');
  }

  function resetLook() {
    if (eyeGlintL) eyeGlintL.setAttribute('transform', 'translate(0 0)');
    if (eyeGlintR) eyeGlintR.setAttribute('transform', 'translate(0 0)');
  }

  /* 自然随机眨眼 */
  function scheduleBlink() {
    clearTimeout(blinkTimer);
    blinkTimer = setTimeout(function () {
      if (svg && !svg.classList.contains('sleep') && !svg.classList.contains('dizzy') && !svg.classList.contains('hide')) {
        svg.classList.add('blinking');
        setTimeout(function () { svg.classList.remove('blinking'); }, 150);
      }
      scheduleBlink();
    }, 2600 + Math.random() * 3200);
  }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  /* 多部位汤姆猫式交互绑定 */
  function bindZones() {
    var A = window.LELE_AUDIO;

    function tapHead() {
      if (callbacks.isBlocked() || callbacks.onWake()) return;
      var now = Date.now();
      if (now - headTapTime < 1200) headTapCount++; else headTapCount = 1;
      headTapTime = now;

      if (headTapCount >= 4) {
        headTapCount = 0;
        A.vibrate([30, 40, 30]);
        playAnim('anim-dizzy', 1500);
        addTempClass('dizzy', 1650);
        A.react(A.S.dizzy);
        callbacks.onSay(pick(['哎呀，转晕啦～喵！', '好多小星星在转圈！', '头晕晕的，轻点嘛～']), 2200);
        callbacks.onInteract('dizzy');
        return;
      }
      A.vibrate(15);
      playAnim('anim-nod', 680);
      addTempClass('happy-eyes', 950);
      addTempClass('love', 1800);
      A.react(A.S.purr);
      callbacks.onSay(pick(['喵呜～摸头好舒服！', '呼噜呼噜～再摸一下！', '最喜欢你啦喵！', '好乖好乖～']));
      callbacks.onGain({ mood: 3 });
      callbacks.onInteract('head');
    }

    function tapNose() {
      if (callbacks.isBlocked() || callbacks.onWake()) return;
      A.vibrate([15, 60, 35]);
      playAnim('anim-sneeze', 820);
      addTempClass('sneezing', 750);
      addTempClass('happy-eyes', 750);
      A.react(A.S.sneeze);
      callbacks.onSay(pick(['阿——嚏！鼻子好痒喵！', '阿嚏！是谁在想我呀？', '别点我小粉鼻嘛～']), 2100);
      callbacks.onInteract('nose');
    }

    function tapCheek(side) {
      if (callbacks.isBlocked() || callbacks.onWake()) return;
      A.vibrate(12);
      playAnim(side === 'L' ? 'anim-pokeL' : 'anim-pokeR', 520);
      addTempClass('shy', 1200);
      A.react(A.S.meowShort);
      callbacks.onSay(pick(['别捏我胖脸蛋喵！', '脸圆圆的才可爱嘛～', '哼，羞羞啦！']));
      callbacks.onGain({ mood: 2 });
      callbacks.onInteract('cheek');
    }

    function tapBelly() {
      if (callbacks.isBlocked() || callbacks.onWake()) return;
      A.vibrate([15, 25, 15]);
      playAnim('anim-giggle', 700);
      addTempClass('happy-eyes', 850);
      A.react(A.S.giggle);
      callbacks.onSay(pick(['咯咯咯，肚肚好痒！', '哈哈别挠我肚皮啦喵！', '痒死啦哈哈！']));
      callbacks.onGain({ mood: 4 });
      callbacks.onInteract('belly');
    }

    function tapPaw() {
      if (callbacks.isBlocked() || callbacks.onWake()) return;
      A.vibrate(14);
      playAnim('anim-wave', 850);
      addTempClass('happy-eyes', 800);
      A.react(A.S.hello);
      callbacks.onSay(pick(['击掌！啪！喵～', '你好呀！握握手～', '我的粉肉垫软不软？']));
      callbacks.onGain({ mood: 3 });
      callbacks.onInteract('paw');
    }

    function tapFeet() {
      if (callbacks.isBlocked() || callbacks.onWake()) return;
      A.vibrate(20);
      playAnim('anim-jump', 720);
      A.react(A.S.boing);
      callbacks.onSay(pick(['哇！跳得好高喵！', '蹦蹦跳跳真开心！', '脚心好痒呀！']));
      callbacks.onGain({ mood: 3 });
      callbacks.onInteract('feet');
    }

    function tapTail() {
      if (callbacks.isBlocked() || callbacks.onWake()) return;
      A.vibrate([20, 30, 20]);
      playAnim('anim-tail', 580);
      addTempClass('shy', 900);
      A.react(A.S.meowTail);
      callbacks.onSay(pick(['喵呜！别抓我尾巴！', '尾巴是用来保持平衡的喵！', '吓我一跳喵！']));
      callbacks.onInteract('tail');
    }

    function bindHit(id, fn) {
      var el = svg.querySelector('#' + id);
      if (!el) return;
      el.addEventListener('click', function (e) {
        if (rubDist > 26) return; // 刚刚是滑动撸猫，不重复触发点击
        e.stopPropagation();
        fn();
      });
    }

    bindHit('hit-head', tapHead);
    bindHit('hit-nose', tapNose);
    bindHit('hit-cheekL', function () { tapCheek('L'); });
    bindHit('hit-cheekR', function () { tapCheek('R'); });
    bindHit('hit-belly', tapBelly);
    bindHit('hit-pawL', tapPaw);
    bindHit('hit-pawR', tapPaw);
    bindHit('hit-feet', tapFeet);
    bindHit('hit-tail', tapTail);

    /* 滑动抚摸（撸猫模式）：手指在头上或肚子上轻轻来回滑 -> 持续呼噜 + 飘爱心 */
    svg.addEventListener('pointerdown', function (e) {
      rubStart = { x: e.clientX, y: e.clientY };
      rubDist = 0;
      lookAt(e.clientX, e.clientY);
    });
    svg.addEventListener('pointermove', function (e) {
      lookAt(e.clientX, e.clientY);
      if (!rubStart || !(e.buttons > 0 || e.pointerType === 'touch')) return;
      if (callbacks.isBlocked()) return;
      var d = Math.hypot(e.clientX - rubStart.x, e.clientY - rubStart.y);
      rubDist += d;
      rubStart = { x: e.clientX, y: e.clientY };
      if (rubDist > 30) {
        var now = performance.now();
        if (now - lastPurr > 720) {
          lastPurr = now;
          if (callbacks.onWake()) return;
          A.vibrate(10);
          addTempClass('happy-eyes', 950);
          addTempClass('love', 1600);
          A.react(A.S.purr);
          callbacks.onSay(pick(['呼噜呼噜～撸猫好舒服！', '喵～再多摸摸我嘛～']), 1600);
          callbacks.onGain({ mood: 2 });
          callbacks.onInteract('rub');
        }
      }
    });
    var endRub = function () {
      rubStart = null;
      setTimeout(function () { rubDist = 0; }, 80);
    };
    svg.addEventListener('pointerup', endRub);
    svg.addEventListener('pointercancel', endRub);

    // 全局轻度眼神跟随（主舞台任意触摸/移动）
    document.addEventListener('pointermove', function (e) { lookAt(e.clientX, e.clientY); }, { passive: true });
    document.addEventListener('pointerleave', resetLook);
  }

  return {
    init: function (el, cbs) {
      svg = el;
      root = svg.querySelector('#catRoot');
      imgEl = svg.querySelector('#catImg');
      eyeGlintL = svg.querySelector('#eyeGlintL');
      eyeGlintR = svg.querySelector('#eyeGlintR');
      lidL = svg.querySelector('#lidL');
      lidR = svg.querySelector('#lidR');
      pawL = svg.querySelector('#peekPawL');
      pawR = svg.querySelector('#peekPawR');
      foodAnimLayer = svg.querySelector('#foodAnimLayer');
      for (var k in cbs) if (Object.prototype.hasOwnProperty.call(cbs, k)) callbacks[k] = cbs[k];
      bindZones();
      scheduleBlink();
    },
    setCat: setCat,
    getCat: function () { return currentCat; },
    playAnim: playAnim,
    addTempClass: addTempClass,
    setMouthOpen: setMouthOpen,
    setLevel: setLevel,
    lookAt: lookAt,
    resetLook: resetLook,
    setFoodSvg: function (html) { if (foodAnimLayer) foodAnimLayer.innerHTML = html; },
    getSvg: function () { return svg; }
  };
})();
