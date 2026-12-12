// 배경음악, 황소 소리, 관중 함성. 소리 파일 없이 Web Audio로 직접 만든다.
// game.js의 state, bulls, player 값을 읽기만 하고 게임 코드는 바꾸지 않는다.
(() => {
  const KEY = 'ole-sound';
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch {}
  let ac = null, master, musicBus, sfxBus, crowdGain, noiseBuf;
  const button = document.querySelector('#sound');

  const paint = () => {
    if (!button) return;
    button.textContent = on ? '♪' : '✕';
    button.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
    button.classList.toggle('muted', !on);
  };
  paint();

  function boot() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // 아이폰 무음 스위치가 켜져 있어도 게임 소리가 나게 한다(지원하는 기기만).
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    ac = new AC();
    master = ac.createGain(); master.gain.value = on ? 0.9 : 0; master.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startCrowdBed();
    next = ac.currentTime + 0.1;
    setInterval(schedule, 25);
  }
  for (const type of ['pointerdown', 'keydown', 'touchend'])
    window.addEventListener(type, boot, { passive: true });

  function toggle() {
    on = !on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
    paint();
    if (ac) master.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, 0.05);
  }
  button?.addEventListener('click', e => { e.stopPropagation(); boot(); toggle(); });
  window.addEventListener('keydown', e => {
    if (e.target instanceof HTMLElement && e.target.matches('input, textarea, select')) return;
    if (e.key.toLowerCase() === 'm' && !e.repeat) toggle();
  });

  // ---------- 소리 재료 ----------
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const noise = () => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s; };
  const env = (g, t, a, peak, hold, rel) => {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  };

  // 트럼펫 느낌의 멜로디
  function horn(m, t, dur, vol = 0.22) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    const vib = ac.createOscillator(), vg = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'square';
    o.frequency.value = hz(m); o2.frequency.value = hz(m) * 1.003;
    vib.frequency.value = 5.5; vg.gain.value = hz(m) * 0.006;
    vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    f.type = 'lowpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(2600, t + 0.05);
    f.frequency.linearRampToValueAtTime(1500, t + dur);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(musicBus);
    env(g, t, 0.025, vol, Math.max(0.01, dur - 0.08), 0.12);
    for (const x of [o, o2, vib]) { x.start(t); x.stop(t + dur + 0.2); }
  }
  // 기타 줄 튕기는 소리
  function pluck(m, t, vol = 0.09) {
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = hz(m);
    f.type = 'lowpass'; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(400, t + 0.3);
    o.connect(f); f.connect(g); g.connect(musicBus);
    env(g, t, 0.004, vol, 0, 0.35);
    o.start(t); o.stop(t + 0.45);
  }
  function bass(m, t) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = hz(m);
    o.connect(g); g.connect(musicBus);
    env(g, t, 0.01, 0.32, 0.12, 0.2);
    o.start(t); o.stop(t + 0.4);
  }
  // 캐스터네츠
  function click(t, vol = 0.06) {
    const s = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.frequency.value = 3800; f.Q.value = 3;
    s.connect(f); f.connect(g); g.connect(musicBus);
    env(g, t, 0.002, vol, 0, 0.04);
    s.start(t, Math.random()); s.stop(t + 0.08);
  }

  // ---------- 배경음악: 안달루시아 진행(Dm-C-Bb-A), 투우장 분위기 ----------
  const STEP = 0.125;                       // 16분음표 한 칸(초), 120 BPM
  const chords = [[50, [62, 65, 69]], [48, [60, 64, 67]], [46, [58, 62, 65]], [45, [57, 61, 64]]];
  const _ = null;
  const tune = [
    69,_,_,69,70,69,67,65,  64,_,_,_,67,_,64,_,  65,_,_,65,67,65,64,62,  61,_,_,_,64,_,_,_,
    74,_,_,74,72,70,69,_,   67,_,_,69,67,65,64,_, 65,_,_,67,65,64,62,_,  61,_,62,_,64,_,_,_,
  ];
  let next = 0, step = 0;
  function schedule() {
    if (!ac) return;
    const playing = typeof state !== 'undefined' && state === 'playing';
    musicBus.gain.setTargetAtTime(playing ? 0.32 : 0.2, ac.currentTime, 0.3);
    crowdGain.gain.setTargetAtTime(playing ? 0.05 : 0.018, ac.currentTime, 0.5);
    while (next < ac.currentTime + 0.12) {
      const s = step % tune.length, inBar = s % 8, [root, chord] = chords[Math.floor(s / 8) % 4];
      if (inBar === 0) bass(root - 12, next);
      if (inBar === 4) bass(root - 5, next);
      if (inBar === 2 || inBar === 6) chord.forEach((m, i) => pluck(m, next + i * 0.012));
      if ([0, 2, 3, 4, 6].includes(inBar)) click(next, inBar === 0 ? 0.08 : 0.05);
      const m = tune[s];
      if (m !== null) {
        let len = 1;
        while (len < 8 && tune[(s + len) % tune.length] === null) len++;
        horn(m, next, len * STEP);
      }
      next += STEP; step++;
    }
  }

  // ---------- 관중 ----------
  function startCrowdBed() {
    const s = noise(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter();
    crowdGain = ac.createGain(); crowdGain.gain.value = 0.018;
    f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 0.6;
    f2.type = 'lowpass'; f2.frequency.value = 2200;
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = 0.17; lg.gain.value = 180; lfo.connect(lg); lg.connect(f.frequency);
    s.connect(f); f.connect(f2); f2.connect(crowdGain); crowdGain.connect(sfxBus);
    s.start(); lfo.start();
  }
  // 여러 사람 목소리를 겹친 함성. vowels: [[모음 필터 Hz, 길이], ...]
  function voices(t, vowels, { count = 14, base = 230, glide = 1.25, vol = 0.05 } = {}) {
    const total = vowels.reduce((a, v) => a + v[1], 0);
    const f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.Q.value = 1.4;
    let at = t;
    f.frequency.setValueAtTime(vowels[0][0], t);
    for (const [freq, len] of vowels) { f.frequency.linearRampToValueAtTime(freq, at + 0.06); at += len; }
    f.connect(g); g.connect(sfxBus);
    env(g, t, 0.08, vol, total - 0.25, 0.6);
    for (let i = 0; i < count; i++) {
      const o = ac.createOscillator(), p = base * (0.75 + Math.random() * 0.6), d = Math.random() * 0.08;
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(p, t + d);
      o.frequency.linearRampToValueAtTime(p * glide, t + total);
      o.connect(f); o.start(t + d); o.stop(t + total + 0.8);
    }
    // 웅성거리는 숨소리
    const s = noise(), nf = ac.createBiquadFilter(), ng = ac.createGain();
    nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 0.8;
    s.connect(nf); nf.connect(ng); ng.connect(sfxBus);
    env(ng, t, 0.15, vol * 2.4, total - 0.2, 0.8);
    s.start(t, Math.random()); s.stop(t + total + 1);
  }
  const ole = t => voices(t, [[550, 0.28], [1900, 0.75]], { base: 240, glide: 1.3, vol: 0.055 });
  const gasp = t => voices(t, [[700, 0.2], [500, 1.1]], { base: 260, glide: 0.62, vol: 0.05 });

  // ---------- 황소 ----------
  function snort(t, vol = 0.35) {
    for (const [d, len] of [[0, 0.16], [0.2, 0.26]]) {
      const s = noise(), f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = 'bandpass'; f.Q.value = 1.2;
      f.frequency.setValueAtTime(420, t + d); f.frequency.exponentialRampToValueAtTime(160, t + d + len);
      s.connect(f); f.connect(g); g.connect(sfxBus);
      env(g, t + d, 0.02, vol, len * 0.3, len * 0.7);
      s.start(t + d, Math.random()); s.stop(t + d + len + 0.1);
    }
  }
  function bellow(t) {
    const shaper = ac.createWaveShaper(), curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 3); }
    shaper.curve = curve;
    const f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(900, t + 0.25); f.frequency.linearRampToValueAtTime(350, t + 1);
    shaper.connect(f); f.connect(g); g.connect(sfxBus);
    env(g, t, 0.08, 0.28, 0.55, 0.45);
    for (const det of [1, 1.012]) {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(92 * det, t); o.frequency.linearRampToValueAtTime(128 * det, t + 0.25); o.frequency.linearRampToValueAtTime(70 * det, t + 1.05);
      o.connect(shaper); o.start(t); o.stop(t + 1.2);
    }
    // 부딪히는 쿵 소리
    const k = ac.createOscillator(), kg = ac.createGain();
    k.frequency.setValueAtTime(120, t); k.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    k.connect(kg); kg.connect(sfxBus); env(kg, t, 0.005, 0.6, 0, 0.3);
    k.start(t); k.stop(t + 0.35);
  }

  // ---------- 게임 상황 읽기 ----------
  const seen = new WeakSet(), closest = new WeakMap();
  let lastState = null, lastSnort = 0, lastOle = 0;
  function watch() {
    requestAnimationFrame(watch);
    if (!ac || typeof state === 'undefined') return;
    const now = ac.currentTime;
    if (state !== lastState) {
      if (state === 'over' && lastState === 'playing') { bellow(now); gasp(now + 0.15); }
      if (state === 'playing' && lastState !== 'paused') snort(now + 0.05, 0.25);
      lastState = state;
    }
    if (state !== 'playing' || typeof bulls === 'undefined' || !player) return;
    for (const b of bulls) {
      const dist = Math.hypot(player.x - b.x, player.y - b.y);
      if (!seen.has(b)) {
        seen.add(b);
        if (now - lastSnort > 0.6) { snort(now, 0.22); lastSnort = now; }
      }
      const c = closest.get(b);
      if (c === undefined || dist < c.min) closest.set(b, { min: dist, done: c?.done });
      else if (!c.done && c.min < 62 && dist > c.min + 40) {
        // 황소가 아슬아슬하게 스쳐 지나가면 "올레!"
        c.done = true;
        if (now - lastOle > 1.4) { ole(now); lastOle = now; }
      }
    }
  }
  requestAnimationFrame(watch);
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) ac.suspend(); else if (on) ac.resume();
  });
})();
