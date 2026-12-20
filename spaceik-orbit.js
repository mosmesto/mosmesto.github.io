(function () {
  'use strict';
  const selector = '[data-spaceik-mascot]';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const frames = 24;
  let spriteReady = false;
  let loading = null;
  let drag = null;
  let suppressClickUntil = 0;
  let reactionCount = 0;
  let timer;

  function warmOrbit() {
    if (loading) return loading;
    const sprite = new Image();
    sprite.src = 'spaceik-orbit.webp';
    loading = sprite.decode().then(() => { spriteReady = true; }).catch(() => { loading = null; });
    return loading;
  }

  function turn(mascot, value) {
    const index = ((Math.round(value) % frames) + frames) % frames;
    mascot.dataset.angle = index;
    if (!spriteReady && index) {
      warmOrbit().then(() => { if (mascot.isConnected && spriteReady) turn(mascot, Number(mascot.dataset.angle)); });
      return;
    }
    const sprite = mascot.querySelector('.spaceik-orbit');
    sprite.style.backgroundPosition = ((index % 6) * 20) + '% ' + (Math.floor(index / 6) * 100 / 3) + '%';
    mascot.toggleAttribute('data-turned', index !== 0);
  }

  function react(mascot) {
    const bubble = mascot.querySelector('.spaceik-reaction');
    clearTimeout(timer);
    bubble.textContent = ['Привет! Я здесь.', 'Ха, щекотно!', 'Готов помочь!'][reactionCount++ % 3];
    mascot.removeAttribute('data-reacting');
    if (!reduced.matches && document.documentElement.dataset.msMotion !== 'off') {
      requestAnimationFrame(() => { if (bubble.textContent) mascot.setAttribute('data-reacting', ''); });
    }
    timer = setTimeout(() => {
      bubble.textContent = '';
      mascot.removeAttribute('data-reacting');
    }, 1700);
  }

  document.addEventListener('pointerover', event => {
    if (event.target.closest(selector)) warmOrbit();
  });

  document.addEventListener('pointerdown', event => {
    const mascot = event.target.closest(selector);
    if (!mascot || !event.isPrimary || event.button !== 0) return;
    warmOrbit();
    drag = { mascot, id:event.pointerId, x:event.clientX, start:Number(mascot.dataset.angle || 0), moved:false };
    mascot.setPointerCapture(event.pointerId);
  });

  document.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const delta = event.clientX - drag.x;
    if (Math.abs(delta) > 7) drag.moved = true;
    if (drag.moved) turn(drag.mascot, drag.start - delta / 8);
  });

  function endDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    if (drag.moved) suppressClickUntil = performance.now() + 350;
    drag = null;
  }

  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);
  document.addEventListener('lostpointercapture', endDrag);
  document.addEventListener('click', event => {
    const mascot = event.target.closest(selector);
    if (mascot && performance.now() >= suppressClickUntil) react(mascot);
  });

  document.addEventListener('keydown', event => {
    const mascot = event.target.closest(selector);
    if (!mascot) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) react(mascot);
    }
    if (['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) {
      event.preventDefault();
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      turn(mascot, event.key === 'Home' ? 0 : Number(mascot.dataset.angle || 0) + direction);
    }
  });
})();
