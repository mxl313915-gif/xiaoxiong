/* 小猫乐乐 V2.1 — 安卓极速低延迟 + iOS 兼容音频与学说话引擎
   V2.1 核心修复：
   1. 修复说话时污染底噪窗口导致“说半天不触发”的 Bug（仅在安静段更新底噪）
   2. 修复降采样混叠误杀人声的 Bug（改为抗混叠均值降采样，仅在高底噪环境启用严格人声过滤）
   3. 安卓端保持麦克风常开、播音期静默门控（零重开延迟，不触发手势拦截）；iOS 端保留安全关麦播音
   4. 缓冲区 2048(42ms) + 0.40s 静音判定 + 智能按需降噪（安卓硬件降噪干净时处理耗时 <4ms，反应快 3 倍+） */
window.LELE_AUDIO = (function () {
  var isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  var ctx = null, master = null;
  var muted = false;
  var listening = false;
  var pausedForPlayback = false;
  var continuous = true;
  var voiceModeId = 'kitten';
  var holdUntil = 0;
  var stream = null, src = null, proc = null, zero = null;
  var speaking = false, ring = [], rec = [], recLen = 0, silentN = 0, noise = 0.006, lvRing = [], hotN = 0;
  var resumeTimer = null;
  var lipRaf = 0;
  var keepAlive = null, chkT = null;
  var SILENT = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA';

  var callbacks = {
    onLevel: function () {},
    onLipSync: function () {},
    onStateChange: function () {},
    onHearingChange: function () {},
    onBubble: function () {},
    onNote: function () {},
    onDbg: function () {},
    onRepeatDone: function () {},
    canAutoResume: function () { return true; }
  };

  function vibrate(pattern) {
    if (muted) return;
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
  }

  function audio() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.88;
      master.connect(ctx.destination);
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    }
    if (ctx.state !== 'running') {
      try { var rp = ctx.resume(); if (rp && rp.catch) rp.catch(function () {}); } catch (e) {}
    }
    return ctx;
  }

  function makeCtx(rate) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    var c = null;
    if (rate) { try { c = new AC({ sampleRate: rate, latencyHint: 'interactive' }); } catch (e) { c = null; } }
    if (!c) { try { c = new AC({ latencyHint: 'interactive' }); } catch (e) { try { c = new AC(); } catch (e2) { return null; } } }
    var g = c.createGain();
    g.gain.value = muted ? 0 : 0.88;
    g.connect(c.destination);
    return { c: c, g: g };
  }

  function unlock() {
    var c = audio();
    if (!c) return;
    if (c.state !== 'running') {
      try {
        var b = c.createBuffer(1, 1, 22050), sb = c.createBufferSource();
        sb.buffer = b; sb.connect(c.destination); sb.start(0);
      } catch (e) {}
    }
    try {
      if (!keepAlive) { keepAlive = new Audio(SILENT); keepAlive.loop = true; }
      if (keepAlive.paused && !listening) {
        var kp = keepAlive.play();
        if (kp && kp.catch) kp.catch(function () {});
      }
    } catch (e) {}
    clearTimeout(chkT);
    chkT = setTimeout(function () {
      if (ctx && ctx.state !== 'running') {
        callbacks.onNote('如果没声音，请调大手机媒体音量，再点一下小猫哦。', 7000);
      }
    }, 900);
  }
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, unlock, { passive: true });
  });

  function speak(text) {
    if (muted || listening || !window.speechSynthesis || !text) return;
    if (/[呼♪♫]/.test(text)) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN';
      u.pitch = 1.55;
      u.rate = 1.02;
      u.volume = 0.95;
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  function chirp(t, f0, f1, dur, vol, type) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'triangle';
    vol = vol || 0.22;
    o.frequency.setValueAtTime(Math.max(30, f0), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.025, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noiseBurst(t, dur, freq, q, vol, filterType) {
    var n = Math.max(64, Math.floor(ctx.sampleRate * dur));
    var b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
    var s = ctx.createBufferSource(); s.buffer = b;
    var f = ctx.createBiquadFilter(); f.type = filterType || 'bandpass'; f.frequency.value = freq || 1200; f.Q.value = q || 1.2;
    var g = ctx.createGain(); g.gain.value = vol || 0.35;
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }

  function synthMeow(baseF, dur, peakMul) {
    var c = audio(); if (!c) return 0;
    var t = c.currentTime;
    baseF = baseF || (680 + Math.random() * 140);
    dur = dur || 0.36;
    peakMul = peakMul || 1.38;

    var o1 = c.createOscillator(), o2 = c.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'triangle';
    o1.frequency.setValueAtTime(baseF * 0.86, t);
    o1.frequency.exponentialRampToValueAtTime(baseF * peakMul, t + dur * 0.32);
    o1.frequency.exponentialRampToValueAtTime(baseF * 0.78, t + dur);
    o2.frequency.setValueAtTime(baseF * 1.72, t);
    o2.frequency.exponentialRampToValueAtTime(baseF * peakMul * 1.98, t + dur * 0.32);
    o2.frequency.exponentialRampToValueAtTime(baseF * 1.56, t + dur);

    var flt = c.createBiquadFilter();
    flt.type = 'bandpass';
    flt.Q.value = 3.2;
    flt.frequency.setValueAtTime(1100, t);
    flt.frequency.exponentialRampToValueAtTime(2200, t + dur * 0.35);
    flt.frequency.exponentialRampToValueAtTime(950, t + dur);

    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.26, t + 0.045);
    g.gain.setValueAtTime(0.24, t + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    o1.connect(flt); o2.connect(flt); flt.connect(g); g.connect(master);
    o1.start(t); o2.start(t);
    o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    return Math.round(dur * 1000 + 80);
  }

  function tone(f) {
    var c = audio(); if (!c) return;
    var t = c.currentTime;
    [[f, 'sine', 0.28], [f * 2, 'triangle', 0.08]].forEach(function (p) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = p[1]; o.frequency.value = p[0];
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(p[2], t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.9);
    });
  }

  var PENTA = [523.25, 587.33, 659.25, 783.99, 880];
  var S = {
    meow: function () { return synthMeow(700 + Math.random() * 140, 0.36, 1.38); },
    meowShort: function () { return synthMeow(820 + Math.random() * 120, 0.22, 1.28); },
    meowTail: function () { return synthMeow(960, 0.30, 1.48); },
    purr: function () {
      var c = audio(); if (!c) return 0;
      var t = c.currentTime;
      for (var i = 0; i < 6; i++) chirp(t + i * 0.085, 68 + (i % 2) * 8, 56, 0.075, 0.14, 'sine');
      return 550;
    },
    sneeze: function () {
      var c = audio(); if (!c) return 0;
      var t = c.currentTime;
      chirp(t, 420, 740, 0.18, 0.14, 'sine');
      noiseBurst(t + 0.22, 0.22, 2400, 0.9, 0.45, 'bandpass');
      chirp(t + 0.22, 1100, 320, 0.2, 0.2, 'triangle');
      return 520;
    },
    dizzy: function () {
      var c = audio(); if (!c) return 0;
      var t = c.currentTime;
      for (var i = 0; i < 6; i++) {
        var f = i % 2 ? 780 : 520;
        chirp(t + i * 0.11, f, f * 1.22, 0.1, 0.16, 'sine');
      }
      return 750;
    },
    hum: function () { return synthMeow(640, 0.28, 1.22); },
    hello: function () {
      var ms = synthMeow(760, 0.24, 1.36);
      setTimeout(function () { if (ctx) synthMeow(880, 0.22, 1.25); }, 180);
      return ms + 220;
    },
    giggle: function () {
      var c = audio(); if (!c) return 0;
      var t = c.currentTime;
      for (var i = 0; i < 5; i++) chirp(t + i * 0.1, 740 + i * 45, 1080 + i * 45, 0.085, 0.2, 'triangle');
      return 620;
    },
    boing: function () {
      var c = audio(); if (!c) return 0;
      var t = c.currentTime;
      chirp(t, 320, 960, 0.28, 0.24, 'sine');
      chirp(t + 0.28, 960, 520, 0.2, 0.16, 'sine');
      return 560;
    },
    munch: function () {
      var c = audio(); if (!c) return 0;
      var t = c.currentTime;
      for (var i = 0; i < 6; i++) noiseBurst(t + 0.16 + i * 0.30, 0.09, 950, 1.1, 0.42, 'lowpass');
      setTimeout(function () { synthMeow(820, 0.26, 1.34); }, 1950);
      return 2300;
    },
    yawn: function () {
      var c = audio(); if (!c) return 0;
      chirp(c.currentTime, 560, 240, 0.9, 0.14, 'sine');
      return 1000;
    },
    snore: function () {
      var c = audio(); if (!c) return 0;
      var t = c.currentTime;
      chirp(t, 125, 86, 1.0, 0.08, 'sine');
      chirp(t + 1.3, 145, 96, 0.75, 0.05, 'sine');
      return 1500;
    },
    babble: function () {
      var c = audio(); if (!c) return 0;
      var t = c.currentTime;
      for (var i = 0; i < 5; i++) {
        var f = 580 + Math.random() * 440;
        chirp(t + i * 0.2, f, f * (0.85 + Math.random() * 0.5), 0.15, 0.2, 'triangle');
      }
      return 1150;
    },
    blip: function () {
      var c = audio(); if (!c) return 0;
      var f = PENTA[Math.floor(Math.random() * PENTA.length)];
      chirp(c.currentTime, f, f * 1.25, 0.13, 0.2, 'sine');
      return 150;
    },
    pop: function () {
      var c = audio(); if (!c) return 0;
      var f = 520 + Math.random() * 680;
      chirp(c.currentTime, f, f * 2, 0.085, 0.2, 'sine');
      return 110;
    },
    tick: function () {
      var c = audio(); if (!c) return 0;
      chirp(c.currentTime, 1300, 1720, 0.05, 0.08, 'sine');
      return 60;
    },
    splash: function () {
      var c = audio(); if (!c) return 0;
      noiseBurst(c.currentTime, 0.16, 1800, 0.7, 0.22, 'bandpass');
      return 180;
    },
    dryer: function () {
      var c = audio(); if (!c) return 0;
      noiseBurst(c.currentTime, 0.22, 760, 0.6, 0.18, 'lowpass');
      return 220;
    },
    shutter: function () {
      var c = audio(); if (!c) return 0;
      var t = c.currentTime;
      noiseBurst(t, 0.04, 3400, 1.0, 0.35, 'highpass');
      noiseBurst(t + 0.06, 0.05, 2200, 1.2, 0.28, 'bandpass');
      return 160;
    },
    win: function () {
      var c = audio(); if (!c) return 0;
      var t = c.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
        chirp(t + i * 0.11, f, f * 1.01, 0.28, 0.2, 'sine');
      });
      return 700;
    },
    nope: function () {
      var c = audio(); if (!c) return 0;
      chirp(c.currentTime, 300, 200, 0.22, 0.18, 'sine');
      return 260;
    },
    sparkle: function () {
      var c = audio(); if (!c) return 0;
      var t = c.currentTime;
      chirp(t, 820, 1260, 0.11, 0.17, 'sine');
      chirp(t + 0.09, 1060, 1520, 0.1, 0.13, 'sine');
      return 240;
    },
    bird: function () {
      var c = audio(); if (!c) return 0;
      var t = c.currentTime;
      chirp(t, 1250, 1850, 0.08, 0.15, 'sine');
      chirp(t + 0.09, 1450, 1050, 0.11, 0.12, 'sine');
      return 280;
    }
  };

  function hold(ms) { holdUntil = Math.max(holdUntil, performance.now() + ms); }
  function holdSet(ms) { holdUntil = performance.now() + ms; }
  function react(fn) { var ms = fn(); hold(ms + 220); return ms; }

  /* ---------- 录音与学说话核心（V2.1 极速精准版） ---------- */
  function resetRec() { speaking = false; ring = []; rec = []; recLen = 0; silentN = 0; hotN = 0; }
  function noiseFloor() {
    if (!lvRing.length) return 0.006;
    var a = lvRing.slice().sort(function (x, y) { return x - y; });
    return Math.min(0.035, a[Math.max(0, Math.floor(a.length * 0.25))] || 0.006);
  }
  function floorOf(d, sr) {
    var fl = Math.max(64, Math.round(sr * 0.02)), arr = [], i, j;
    for (i = 0; i + fl <= d.length; i += fl) {
      var sm2 = 0;
      for (j = 0; j < fl; j += 2) sm2 += d[i + j] * d[i + j];
      arr.push(Math.sqrt(sm2 / (fl / 2)));
    }
    if (!arr.length) return 0.001;
    arr.sort(function (p, q) { return p - q; });
    return arr[Math.floor(arr.length * 0.2)] || 0.001;
  }

  async function openMic() {
    var tries = [
      { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } },
      { audio: { echoCancellation: true, noiseSuppression: true } },
      { audio: true }
    ], lastErr = null;
    for (var i = 0; i < tries.length; i++) {
      try { return await navigator.mediaDevices.getUserMedia(tries[i]); } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('no-media');
  }

  function setListeningUI(on) {
    listening = on;
    if (!on) { callbacks.onLevel(0); callbacks.onHearingChange(false); }
    callbacks.onStateChange(on);
  }

  async function startListen(silentStart) {
    clearTimeout(resumeTimer);
    pausedForPlayback = false;
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) throw new Error('no-media');
    if (!audio()) throw new Error('no-audio');
    try { if (keepAlive) keepAlive.pause(); } catch (e) {}

    // 如果已有活跃麦克风流（安卓连聊），直接复用零延迟
    var hasLiveTrack = stream && stream.getAudioTracks().some(function (t) { return t.readyState === 'live'; });
    if (!hasLiveTrack) {
      stream = await openMic();
      var want = 0;
      try { want = stream.getAudioTracks()[0].getSettings().sampleRate || 0; } catch (e) {}

      // 仅在 iOS 或采样率不一致时重建 AudioContext
      var oldC = ctx, made = null;
      if (!ctx || (isIOS && want && ctx.sampleRate !== want)) {
        made = makeCtx(want);
        if (made) {
          try {
            var b = made.c.createBuffer(1, 1, 22050), sb = made.c.createBufferSource();
            sb.buffer = b; sb.connect(made.c.destination); sb.start(0);
          } catch (e) {}
          for (var t = 0; t < 3 && made.c.state !== 'running'; t++) {
            try { await made.c.resume(); } catch (e) {}
            if (made.c.state === 'running') break;
            await new Promise(function (r) { setTimeout(r, 100); });
          }
        }
      }
      if (made && made.c.state === 'running') {
        ctx = made.c; master = made.g;
        if (oldC && oldC !== ctx) { try { oldC.close(); } catch (e) {} }
      } else {
        try { await ctx.resume(); } catch (e) {}
      }

      var c = ctx;
      src = c.createMediaStreamSource(stream);
      // 2048 采样 (~42ms) 响应速度比 4096 快一倍！
      proc = c.createScriptProcessor(2048, 1, 1);
      zero = c.createGain(); zero.gain.value = 0;
      src.connect(proc); proc.connect(zero); zero.connect(c.destination);
      proc.onaudioprocess = onChunk;
    }

    resetRec();
    lvRing = [];
    noise = 0.006;
    holdSet(0);

    if (window.speechSynthesis) speechSynthesis.cancel();
    setListeningUI(true);
    if (!silentStart) {
      callbacks.onNote(continuous ? '小猫在听啦！直接说话，说完停一下它秒学～' : '小猫在听！对着手机说一句话吧。', 4000);
    }
    callbacks.onDbg('V2.1 · ' + ctx.sampleRate + 'Hz · ' + (isIOS ? 'iOS' : 'Android直通') + ' · ' + (continuous ? '连聊' : '单次'));
  }

  function stopListen() {
    clearTimeout(resumeTimer);
    pausedForPlayback = false;
    if (proc) { proc.onaudioprocess = null; try { proc.disconnect(); } catch (e) {} }
    if (src) { try { src.disconnect(); } catch (e) {} }
    if (zero) { try { zero.disconnect(); } catch (e) {} }
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); }
    proc = src = zero = stream = null;
    resetRec();
    setListeningUI(false);
  }

  function onChunk(e) {
    if (!listening || pausedForPlayback) { callbacks.onLevel(0); return; }
    var input = e.inputBuffer.getChannelData(0), len = input.length, sr = ctx.sampleRate;
    if (performance.now() < holdUntil) { resetRec(); callbacks.onLevel(0); return; }

    var sum = 0;
    for (var i = 0; i < len; i += 2) sum += input[i] * input[i];
    var rms = Math.sqrt(sum / (len / 2));
    callbacks.onLevel(Math.min(1, rms * 8));

    // 关键修复：只在「没说话且未超阈」的安静帧更新底噪，绝不让说话声污染底噪！
    var th = Math.max(0.0075, noise * 2.05);
    if (!speaking && rms < th * 1.35) {
      lvRing.push(rms);
      if (lvRing.length > 28) lvRing.shift();
      noise = noiseFloor();
      th = Math.max(0.0075, noise * 2.05);
    }
    if (lvRing.length < 1 && rms < 0.025) {
      lvRing.push(rms);
      noise = Math.min(0.02, rms);
      return;
    }

    var copy = new Float32Array(input);
    if (!speaking) {
      // 保留 6 帧 (~250ms) 前置缓冲，绝不吞掉第一个字！
      ring.push(copy);
      if (ring.length > 6) ring.shift();
      if (rms > th) hotN++; else hotN = 0;
      if (hotN >= 2 || rms > th * 2.2) {
        hotN = 0;
        speaking = true;
        rec = ring.slice();
        ring = [];
        silentN = 0;
        recLen = rec.length * len;
        callbacks.onHearingChange(true);
        callbacks.onBubble('听到了，请继续说喵～', 4000);
      }
    } else {
      rec.push(copy);
      recLen += len;
      // 结束阈值 0.65 * th，且静音只需 0.40 秒即立刻学话（比以前快一倍！）
      if (rms < Math.max(0.0055, th * 0.65)) silentN += len;
      else silentN = 0;
      if (silentN >= sr * 0.40 || recLen >= sr * 6.5) {
        speaking = false;
        finish();
      }
    }
  }

  function finish() {
    var sr = ctx.sampleRate;
    var keepTail = Math.round(0.12 * sr);
    var total = rec.reduce(function (n, a) { return n + a.length; }, 0) - Math.max(0, silentN - keepTail);
    var out = new Float32Array(Math.max(0, total)), o = 0;
    for (var k = 0; k < rec.length && o < total; k++) {
      var n = Math.min(rec[k].length, total - o);
      out.set(rec[k].subarray(0, n), o);
      o += n;
    }
    rec = []; ring = []; silentN = 0; recLen = 0;
    callbacks.onHearingChange(false);

    // 放宽最短时长到 0.16s，短词（“喵”、“喂”、“你好”）也能秒学！
    if (out.length < sr * 0.16) { holdSet(0); return; }

    var peak = 0, sq = 0;
    for (var q = 0; q < out.length; q += 2) {
      var av = Math.abs(out[q]);
      if (av > peak) peak = av;
      sq += out[q] * out[q];
    }
    var level = Math.sqrt(sq / (out.length / 2));
    var nf = floorOf(out, sr);

    // 只有明显太微弱的环境底噪才跳过
    if (peak < 0.012 && level < Math.max(0.004, nf * 1.25)) {
      callbacks.onDbg('声音太小忽略 (peak ' + peak.toFixed(4) + ')');
      holdSet(0);
      return;
    }

    // 仅在底噪偏大时（如 iOS 裸麦或嘈杂环境）做抗混叠人声校验，正常安卓语音直接秒过！
    if (nf > 0.012) {
      var sp = safeSpeechness(out, sr);
      callbacks.onDbg('高噪环境校验 ' + Math.round(sp * 100) + '%');
      if (sp < 0.13) {
        callbacks.onBubble('周围有点吵，靠近说一句喵～', 1600);
        holdSet(0);
        return;
      }
    }

    if (isIOS) {
      // iOS 仍走安全关麦播音
      holdSet(9000);
      stopListen();
      setTimeout(function () { playBack(out, sr, nf); }, 120);
    } else {
      // 安卓/桌面：不销毁麦克风！直接置 pausedForPlayback=true，0 延迟立刻学说话！
      pausedForPlayback = true;
      callbacks.onLevel(0);
      playBack(out, sr, nf);
    }
  }

  /* 抗混叠均值 4x 降采样人声周期性检测（仅在高底噪时调用） */
  function safeSpeechness(d, sr) {
    var step = 4;
    var dsLen = Math.floor(d.length / step);
    var dsr = sr / step;
    if (dsLen < dsr * 0.12) return 1;
    var ds = new Float32Array(dsLen);
    for (var i = 0; i < dsLen; i++) {
      var idx = i * step;
      ds[i] = 0.25 * (d[idx] + d[idx + 1] + d[idx + 2] + d[idx + 3]);
    }
    var win = Math.min(768, dsLen), hop = Math.max(1, win >> 1), ws = [], s;
    for (s = 0; s + win <= dsLen; s += hop) {
      var e = 0;
      for (i = 0; i < win; i++) e += ds[s + i] * ds[s + i];
      ws.push({ s: s, e: e / win });
    }
    if (!ws.length) return 1;
    ws.sort(function (p, q) { return q.e - p.e; });
    var lo = Math.max(2, Math.round(dsr / 460)), hi = Math.min(win >> 1, Math.round(dsr / 65)), top = 0;
    for (var w = 0; w < Math.min(3, ws.length); w++) {
      var at = ws[w].s;
      for (var lag = lo; lag <= hi; lag++) {
        var x = 0, y = 0, z = 0;
        for (i = 0; i < win - lag; i += 2) {
          var a = ds[at + i], b = ds[at + i + lag];
          x += a * b; y += a * a; z += b * b;
        }
        var r = (y > 0 && z > 0) ? x / Math.sqrt(y * z) : 0;
        if (r > top) top = r;
      }
      if (top > 0.55) break;
    }
    return Math.max(0, Math.min(1, top));
  }

  function biquad(x, sr, type, f, q) {
    var w = 2 * Math.PI * f / sr, cw = Math.cos(w), sw = Math.sin(w), al = sw / (2 * q), b0, b1, b2, a0, a1, a2;
    if (type === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2; }
    else if (type === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; }
    else { b0 = al; b1 = 0; b2 = -al; }
    a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al;
    var x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (var i = 0; i < x.length; i++) {
      var y = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y;
    }
  }

  function fft(re, im, inv) {
    var n = re.length, i, j, len;
    for (i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { var tr = re[i]; re[i] = re[j]; re[j] = tr; var ti = im[i]; im[i] = im[j]; im[j] = ti; }
    }
    for (len = 2; len <= n; len <<= 1) {
      var ang = 2 * Math.PI / len * (inv ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang);
      for (i = 0; i < n; i += len) {
        var cr = 1, ci = 0, half = len >> 1;
        for (j = 0; j < half; j++) {
          var ur = re[i + j], ui = im[i + j];
          var vr = re[i + j + half] * cr - im[i + j + half] * ci;
          var vi = re[i + j + half] * ci + im[i + j + half] * cr;
          re[i + j] = ur + vr; im[i + j] = ui + vi;
          re[i + j + half] = ur - vr; im[i + j + half] = ui - vi;
          var ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
        }
      }
    }
    if (inv) { for (i = 0; i < n; i++) { re[i] /= n; im[i] /= n; } }
  }

  function denoise(x) {
    var N = 512, hop = N >> 1, n = x.length, pad = N, i, k, f;
    if (n < N * 3) return false;
    var m = n + pad * 2, xp = new Float32Array(m);
    for (i = 0; i < n; i++) xp[pad + i] = x[i];
    var win = new Float32Array(N);
    for (i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
    var frames = Math.floor((m - N) / hop) + 1;
    var mags = [], phases = [], re = new Float32Array(N), im = new Float32Array(N);
    for (f = 0; f < frames; f++) {
      var off = f * hop;
      for (i = 0; i < N; i++) { re[i] = xp[off + i] * win[i]; im[i] = 0; }
      fft(re, im, false);
      var mg = new Float32Array(N >> 1), ph = new Float32Array(N >> 1);
      for (k = 0; k < (N >> 1); k++) { mg[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]); ph[k] = Math.atan2(im[k], re[k]); }
      mags.push(mg); phases.push(ph);
    }
    var half = N >> 1, nSpec = new Float32Array(half), col = new Float32Array(frames);
    for (k = 0; k < half; k++) {
      for (f = 0; f < frames; f++) col[f] = mags[f][k];
      var srt = Array.prototype.slice.call(col).sort(function (a, b) { return a - b; });
      nSpec[k] = srt[Math.floor(frames * 0.2)] || 0;
    }
    var out = new Float32Array(m), wsum = new Float32Array(m), prev = new Float32Array(half);
    for (k = 0; k < half; k++) prev[k] = 1;
    for (f = 0; f < frames; f++) {
      var o2 = f * hop, mg2 = mags[f], ph2 = phases[f], g2 = new Float32Array(half), sm = new Float32Array(half);
      for (k = 0; k < half; k++) {
        var g = 0.14;
        if (mg2[k] > 0) { g = 1 - (2.2 * nSpec[k]) / mg2[k]; if (g < 0.14) g = 0.14; if (g > 1) g = 1; }
        g2[k] = g;
      }
      for (k = 0; k < half; k++) sm[k] = 0.25 * g2[k > 0 ? k - 1 : 0] + 0.5 * g2[k] + 0.25 * g2[k < half - 1 ? k + 1 : half - 1];
      for (k = 0; k < half; k++) prev[k] = 0.6 * prev[k] + 0.4 * sm[k];
      for (i = 0; i < N; i++) { re[i] = 0; im[i] = 0; }
      for (k = 0; k < half; k++) {
        var mgv = mg2[k] * prev[k];
        re[k] = Math.cos(ph2[k]) * mgv; im[k] = Math.sin(ph2[k]) * mgv;
        if (k > 0) { re[N - k] = re[k]; im[N - k] = -im[k]; }
      }
      fft(re, im, true);
      for (i = 0; i < N; i++) { out[o2 + i] += re[i] * win[i]; wsum[o2 + i] += win[i] * win[i]; }
    }
    for (i = 0; i < n; i++) {
      var w = wsum[pad + i], v = (w > 1e-3) ? out[pad + i] / w : x[i];
      x[i] = isFinite(v) ? v : x[i];
    }
    return true;
  }

  function prepareClip(x, sr, isRobot, nfBefore) {
    var n = x.length, i, j;
    try { biquad(x, sr, 'hp', 85, 0.707); } catch (e) {}
    // 智能按需降噪：安卓硬件降噪很干净（nf < 0.014）时跳过重度 FFT，处理耗时 <4ms！
    if (isIOS || nfBefore > 0.014) {
      try { denoise(x); } catch (e) {}
    }
    // 轻量级平滑噪声门
    var nf = floorOf(x, sr), gate = Math.max(0.0025, nf * 1.6);
    var blk = Math.max(32, Math.round(sr * 0.005)), g = 1;
    for (i = 0; i < n; i += blk) {
      var pk = 0, end = Math.min(n, i + blk);
      for (j = i; j < end; j++) pk = Math.max(pk, Math.abs(x[j]));
      var target = pk <= gate ? Math.max(0.12, pk / gate * 0.5) : 1;
      g += (target - g) * 0.5;
      for (j = i; j < end; j++) x[j] *= g;
    }
    if (isRobot) {
      for (i = 0; i < n; i++) x[i] *= (0.55 + 0.45 * Math.sin(2 * Math.PI * 58 * i / sr));
    }
    var vals = [];
    for (i = 0; i < n; i += 7) vals.push(Math.abs(x[i]));
    vals.sort(function (p, q) { return p - q; });
    var peak = Math.max(0.002, vals[Math.floor(vals.length * 0.98)] || 0.002);
    var gain = Math.max(0.7, Math.min(4.8, 0.65 / peak));
    for (i = 0; i < n; i++) x[i] = Math.max(-0.97, Math.min(0.97, x[i] * gain));
    return { gain: gain, peak: peak };
  }

  function getVoiceMode() {
    var list = window.LELE_DATA.VOICE_MODES;
    for (var i = 0; i < list.length; i++) if (list[i].id === voiceModeId) return list[i];
    return list[0];
  }

  function playBack(x, sr, nfBefore) {
    var t0Proc = performance.now();
    var vm = getVoiceMode();
    var info = prepareClip(x, sr, vm.robot, nfBefore || 0);
    var rate = vm.rate;
    var dur = x.length / sr / rate * 1000;
    callbacks.onDbg('学话[' + vm.name + '] ' + (x.length / sr).toFixed(1) + 's · 处理 ' + Math.round(performance.now() - t0Proc) + 'ms');
    callbacks.onBubble('学给你听喵～', dur + 350);
    holdSet(dur + 450);

    var finished = false;
    function stopLip() {
      cancelAnimationFrame(lipRaf); lipRaf = 0;
      callbacks.onLipSync(0);
    }
    function done() {
      if (finished) return;
      finished = true;
      stopLip();
      callbacks.onRepeatDone();

      if (isIOS) {
        if (continuous && callbacks.canAutoResume()) {
          resumeTimer = setTimeout(function () {
            if (continuous && callbacks.canAutoResume() && !listening) {
              startListen(true).catch(function () {});
            }
          }, 260);
        }
      } else {
        // 安卓端：单次模式关麦；连聊模式只需 220ms 消回声后直接恢复监听（零重启！）
        if (!continuous || !callbacks.canAutoResume()) {
          stopListen();
        } else {
          resetRec();
          holdSet(220);
          resumeTimer = setTimeout(function () {
            pausedForPlayback = false;
            resetRec();
            holdSet(0);
          }, 220);
        }
      }
    }

    if (muted) {
      var t0 = performance.now();
      (function fakeLip() {
        var el = performance.now() - t0;
        if (el >= dur || finished) { done(); return; }
        callbacks.onLipSync(0.35 + 0.5 * Math.abs(Math.sin(el * 0.02)));
        lipRaf = requestAnimationFrame(fakeLip);
      })();
      return;
    }

    try {
      try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e1) {}
      var c = ctx || audio();
      if (c.state !== 'running') { var rp = c.resume(); if (rp && rp.catch) rp.catch(function () {}); }
      var buf = c.createBuffer(1, x.length, sr);
      buf.copyToChannel(x, 0);

      var s = c.createBufferSource();
      s.buffer = buf;
      s.playbackRate.value = rate;

      var analyser = c.createAnalyser();
      analyser.fftSize = 256;
      var td = new Float32Array(analyser.fftSize);

      s.connect(analyser);
      analyser.connect(master);
      s.onended = done;
      s.start();

      (function pumpLip() {
        if (finished) return;
        analyser.getFloatTimeDomainData(td);
        var sq = 0;
        for (var i = 0; i < td.length; i++) sq += td[i] * td[i];
        var amp = Math.sqrt(sq / td.length);
        var open = Math.max(0, Math.min(1, (amp - 0.014) * 4.4));
        callbacks.onLipSync(open);
        lipRaf = requestAnimationFrame(pumpLip);
      })();

      setTimeout(done, dur + 900);
    } catch (e) {
      viaAudioElement();
    }

    function viaAudioElement() {
      if (finished) return;
      try {
        var el = new Audio();
        el.setAttribute('playsinline', '');
        var url = URL.createObjectURL(toWav(x, sr));
        el.src = url; el.playbackRate = rate; el.volume = 1;
        el.onended = function () { try { URL.revokeObjectURL(url); } catch (e3) {} done(); };
        el.onerror = done;
        var p = el.play(); if (p && p.catch) p.catch(done);
        var t0 = performance.now();
        (function fallbackLip() {
          if (finished) return;
          callbacks.onLipSync(0.3 + 0.55 * Math.abs(Math.sin((performance.now() - t0) * 0.022)));
          lipRaf = requestAnimationFrame(fallbackLip);
        })();
        setTimeout(done, dur + 1200);
      } catch (e2) { done(); }
    }
  }

  function toWav(x, sr) {
    var n = x.length, ab = new ArrayBuffer(44 + n * 2), v = new DataView(ab), i;
    function str(o, t) { for (var k = 0; k < t.length; k++) v.setUint8(o + k, t.charCodeAt(k)); }
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true);
    v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
    for (i = 0; i < n; i++) {
      var q = Math.max(-1, Math.min(1, x[i]));
      v.setInt16(44 + i * 2, q < 0 ? q * 32768 : q * 32767, true);
    }
    return new Blob([ab], { type: 'audio/wav' });
  }

  return {
    init: function (cbs) {
      for (var k in cbs) if (Object.prototype.hasOwnProperty.call(cbs, k)) callbacks[k] = cbs[k];
    },
    audio: audio,
    S: S,
    tone: tone,
    speak: speak,
    react: react,
    hold: hold,
    vibrate: vibrate,
    startListen: startListen,
    stopListen: stopListen,
    isListening: function () { return listening; },
    setMuted: function (m) {
      muted = !!m;
      if (master) master.gain.value = muted ? 0 : 0.88;
      if (muted && window.speechSynthesis) try { speechSynthesis.cancel(); } catch (e) {}
    },
    isMuted: function () { return muted; },
    setContinuous: function (c) { continuous = !!c; },
    isContinuous: function () { return continuous; },
    setVoiceMode: function (id) { voiceModeId = id; },
    getVoiceMode: getVoiceMode
  };
})();
