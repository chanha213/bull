// 스마트폰용 가상 조이스틱. game.js의 update()가 window.joystick 값을 읽어 이동한다.
(() => {
  const app = document.querySelector('.app');
  const zone = document.querySelector('#joystick');
  const base = zone.querySelector('.joystick-base');
  const knob = zone.querySelector('.joystick-knob');
  const RADIUS = 56;      // 손잡이가 움직일 수 있는 최대 거리(px)
  const DEAD = 0.12;      // 이 안쪽은 정지
  const FULL = 0.65;      // 이만큼 밀면 최고 속도
  const stick = window.joystick = { x: 0, y: 0, active: false };

  const markTouch = () => app.classList.add('touch');
  if (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0) markTouch();
  window.addEventListener('touchstart', markTouch, { once: true, passive: true });
  if (!document.fullscreenEnabled) document.querySelector('#fullscreen').hidden = true;

  let pid = null, ox = 0, oy = 0;
  const place = () => {
    const r = zone.getBoundingClientRect();
    base.style.left = (ox - r.left) + 'px';
    base.style.top = (oy - r.top) + 'px';
  };
  const rest = () => {
    pid = null;
    stick.x = stick.y = 0; stick.active = false;
    base.style.left = base.style.top = '';
    knob.style.transform = '';
    zone.classList.remove('active');
  };
  const move = e => {
    if (e.pointerId !== pid) return;
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const d = Math.hypot(dx, dy);
    if (d > RADIUS) {
      // 손가락이 원 밖으로 나가면 조이스틱이 손가락을 따라온다.
      ox += dx - dx / d * RADIUS; oy += dy - dy / d * RADIUS;
      dx = dx / d * RADIUS; dy = dy / d * RADIUS;
      place();
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const m = Math.min(d / RADIUS, 1);
    if (m < DEAD) { stick.x = stick.y = 0; return; }
    const power = Math.min(1, (m - DEAD) / (FULL - DEAD));
    const len = Math.hypot(dx, dy);
    stick.x = dx / len * power;
    stick.y = dy / len * power;
  };

  zone.addEventListener('pointerdown', e => {
    if (pid !== null) return;
    e.preventDefault();
    pid = e.pointerId;
    zone.setPointerCapture(pid);
    ox = e.clientX; oy = e.clientY;
    place();
    zone.classList.add('active');
    stick.active = true;
    move(e);
  });
  zone.addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    zone.addEventListener(type, e => { if (e.pointerId === pid) rest(); });
  window.addEventListener('blur', rest);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { rest(); if (typeof state !== 'undefined' && state === 'playing') pause(); }
  });
  // 길게 누를 때 뜨는 메뉴와 화면 확대를 막는다.
  app.addEventListener('contextmenu', e => { if (app.classList.contains('touch')) e.preventDefault(); });
})();
