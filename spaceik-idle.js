(function () {
  'use strict';
  const selector = '[data-spaceik-mascot]';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const frames = 48;
  const idleAfter = 5 * 60 * 1000;
  const welcomeDuration = 2400;
  const lines = {
    happy: ['Привет! Я здесь.', 'Рад тебя видеть!', 'Давай найдём хорошее место.', 'Как здорово, что ты заглянул!', 'Улыбка включена.', 'Можно начинать поиск!'],
    surprised: ['О, привет!', 'Ой, щекотно!', 'Вот это поворот!', 'Ух ты, неожиданно!', 'На секунду задумался.', 'Кажется, я чуть не подпрыгнул!'],
    wink: ['Если что, я рядом.', 'Готов помочь!', 'Подмигнул. Заметил?', 'Я тут, если нужен совет.', 'Можем поискать вместе.', 'Открывай чат, поговорим.'],
    curious: ['Хм, что у тебя в планах?', 'Что будем искать?', 'Интересно, какой район тебе нравится?', 'Уже знаешь, сколько человек будет?', 'Есть идея для встречи?', 'Куда отправимся?'],
    thinking: ['Задумался о чём-то важном.', 'Дай-ка собраться с мыслями.', 'С чего начнём?', 'Сверяюсь с внутренним компасом.', 'Можем начать с метро или бюджета.', 'Так, что у нас по плану?'],
    caring: ['Можно не спешить. Я рядом.', 'Подскажу, если запутаешься.', 'Разберёмся вместе.', 'Если сложно решить, начнём с простого.', 'Напиши, когда будешь готов.', 'Хорошо, что заглянул.']
  };
  let sprite;
  let loading;
  let loadFailed = false;
  let current;
  let drag;
  let frameRequest = 0;
  let highlightTimer = 0;
  let suppressClickUntil = 0;
  let homeMascot = null;
  let lastActivity = 0;
  let idleTimer = 0;
  let welcomeTimer = 0;
  let recentMood;
  let previousLine;
  let remainingLines = [];
  const visible = new WeakSet();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        visible.add(entry.target);
        stateFor(entry.target);
        loadArt();
        schedule();
      } else visible.delete(entry.target);
    }
  });

  function selectMood(mascot) {
    if (!remainingLines.length) {
      remainingLines = Object.entries(lines).flatMap(([mood, phrases]) =>
        phrases.map(line => ({mood,line}))
      );
    }
    const firstGreeting = !mascot.dataset.spaceikGreeted;
    const differentMood = remainingLines.filter(option =>
      option.mood !== recentMood && option.line !== previousLine
    );
    const differentLine = remainingLines.filter(option => option.line !== previousLine);
    const pool = differentMood.length ? differentMood : differentLine.length ? differentLine : remainingLines;
    const selected = firstGreeting
      ? remainingLines.find(option => option.line === lines.happy[0])
      : pool[Math.floor(Math.random()*pool.length)];
    const result = selected || pool[0];
    mascot.dataset.spaceikGreeted = 'true';
    remainingLines.splice(remainingLines.indexOf(result),1);
    previousLine = result.line;
    return result;
  }

  function motionAllowed() {
    return !reduced.matches && document.documentElement.dataset.msMotion !== 'off';
  }

  function loadArt() {
    if (loading || loadFailed) return;
    sprite = new Image();
    sprite.src = 'spaceik-face-atlas.webp';
    loading = sprite.decode().then(() => {
      if (current) current.ready = true;
      schedule();
    }).catch(() => { loadFailed = true; });
  }

  function stateFor(mascot) {
    if (current?.mascot === mascot) return current;
    current = {
      mascot, canvas:mascot.querySelector('canvas'), angle:0, goal:0,
      mood:'neutral', idleMood:'neutral', until:0, last:0, blinkAt:performance.now()+1650,
      blinkLength:180, signature:'', ready:Boolean(sprite?.complete && sprite.naturalWidth)
    };
    return current;
  }

  function schedule() {
    if (!frameRequest && !document.hidden) frameRequest = requestAnimationFrame(render);
  }

  function render(time) {
    frameRequest = 0;
    const state = current;
    if (!state?.mascot.isConnected || !visible.has(state.mascot) || !state.ready) return;
    const {mascot, canvas} = state;
    const animated = motionAllowed();
    const elapsed = state.last ? Math.min(time - state.last,50) : 16;
    state.last = time;
    const diff = state.goal - state.angle;
    state.angle = !animated || Math.abs(diff) < .04 ? state.goal : state.angle + diff*(1-Math.exp(-elapsed/50));
    const index = ((Math.round(state.angle)%frames)+frames)%frames;
    const blinkProgress = (time-state.blinkAt)/state.blinkLength;
    const blink = animated && blinkProgress>=0 && blinkProgress<1
      ? 1-.93*Math.sin(blinkProgress*Math.PI)**1.5 : 1;
    if (blinkProgress>=1) {
      state.blinkAt = time + 1550 + Math.random()*2200;
      state.blinkLength = 142 + Math.random()*66;
    }
    const mood = state.until > time ? state.mood : state.idleMood;
    const glance = animated && mood==='curious' ? .027*Math.sin(time/350) : 0;
    const signature = [index,mood,blink.toFixed(2),glance.toFixed(2)].join(':');
    if (signature !== state.signature) {
      SpaceikFace.draw(canvas,sprite,{index,mood,blink,glance});
      state.signature = signature;
      mascot.dataset.angle = index;
      mascot.dataset.spaceikMood = mood;
      mascot.toggleAttribute('data-blinking',blink<.72);
      mascot.setAttribute('data-live-face','');
    }
    if (state.until && state.until<=time) {
      mascot.querySelector('.spaceik-reaction').textContent='';
      mascot.removeAttribute('data-reacting');
      state.until=0;
    }
    if (animated || diff || state.until) schedule();
  }

  function setIdleMood(mascot, mood) {
    stateFor(mascot).idleMood = mood;
    if (mood === 'neutral') mascot.removeAttribute('data-spaceik-idle');
    else mascot.dataset.spaceikIdle = mood;
    schedule();
  }

  function checkIdle() {
    idleTimer = 0;
    if (!homeMascot?.isConnected || document.hidden) return;
    const remaining = idleAfter - (performance.now() - lastActivity);
    if (remaining > 0) {
      idleTimer = setTimeout(checkIdle, remaining);
      return;
    }
    setIdleMood(homeMascot, 'sad');
  }

  function noteActivity() {
    const mascot = homeMascot;
    if (!mascot?.isConnected || document.hidden) return;
    lastActivity = performance.now();
    if (stateFor(mascot).idleMood === 'sad') {
      setIdleMood(mascot, 'happy');
      welcomeTimer = setTimeout(() => {
        if (homeMascot === mascot) setIdleMood(mascot, 'neutral');
      }, welcomeDuration);
    }
    if (!idleTimer) idleTimer = setTimeout(checkIdle, idleAfter);
  }

  function resetIdleClock() {
    clearTimeout(idleTimer);
    clearTimeout(welcomeTimer);
    idleTimer = 0;
    if (!homeMascot?.isConnected) return;
    setIdleMood(homeMascot, 'neutral');
    if (!document.hidden) noteActivity();
  }

  function highlightLauncher() {
    const launcher=document.querySelector('.ms-spaceik-trigger');
    if (!launcher) return;
    clearTimeout(highlightTimer);
    launcher.classList.add('spaceik-invite');
    highlightTimer=setTimeout(() => launcher.classList.remove('spaceik-invite'),2600);
  }

  function react(mascot) {
    const state=stateFor(mascot);
    if (state.idleMood === 'happy') return;
    const {mood,line}=selectMood(mascot);
    recentMood=mood;
    state.mood=mood;
    state.until=performance.now()+2200;
    const bubble = mascot.querySelector('.spaceik-reaction');
    bubble.textContent=line;
    const expires = state.until;
    setTimeout(() => {
      if (state.until !== expires) return;
      bubble.textContent = '';
      mascot.removeAttribute('data-reacting');
      state.until = 0;
      schedule();
    }, 2250);
    mascot.removeAttribute('data-reacting');
    if (motionAllowed()) requestAnimationFrame(() => mascot.setAttribute('data-reacting',mood));
    highlightLauncher();
    loadArt();
    schedule();
  }

  document.addEventListener('pointerdown', event => {
    const mascot=event.target.closest(selector);
    if (!mascot || !event.isPrimary || event.button!==0) return;
    const state=stateFor(mascot);
    loadArt();
    drag={state,id:event.pointerId,x:event.clientX,start:state.goal,moved:false};
    mascot.setPointerCapture(event.pointerId);
  });
  document.addEventListener('pointermove', event => {
    if (!drag || drag.id!==event.pointerId) return;
    const delta=event.clientX-drag.x;
    if (Math.abs(delta)>7) drag.moved=true;
    if (!drag.moved) return;
    drag.state.goal=drag.start-delta/4.5;
    schedule();
  });
  function endDrag(event) {
    if (!drag || drag.id!==event.pointerId) return;
    if (drag.moved) suppressClickUntil=performance.now()+320;
    drag=null;
  }
  document.addEventListener('pointerup',endDrag);
  document.addEventListener('pointercancel',endDrag);
  document.addEventListener('lostpointercapture',endDrag);
  document.addEventListener('click', event => {
    const mascot=event.target.closest(selector);
    if (mascot && performance.now()>=suppressClickUntil) react(mascot);
    if (event.target.closest('.ms-spaceik-trigger')) document.querySelector('.ms-spaceik-trigger').classList.remove('spaceik-invite');
  });
  document.addEventListener('keydown', event => {
    const mascot=event.target.closest(selector);
    if (!mascot) return;
    if (event.key==='Enter'||event.key===' ') {
      event.preventDefault();
      if (!event.repeat) react(mascot);
    }
    if (!['ArrowLeft','ArrowRight','Home'].includes(event.key)) return;
    event.preventDefault();
    const state=stateFor(mascot);
    state.goal=event.key==='Home' ? Math.round(state.goal/frames)*frames
      : state.goal+(event.key==='ArrowLeft'?-2:2);
    loadArt();
    schedule();
  });
  for (const type of ['pointermove', 'pointerdown', 'touchmove', 'wheel', 'scroll', 'keydown', 'click']) {
    window.addEventListener(type, noteActivity, {capture:type !== 'scroll', passive:true});
  }
  document.addEventListener('visibilitychange', () => {
    resetIdleClock();
    schedule();
  });
  const watch = () => {
    const mascot = document.querySelector(selector);
    if (mascot === homeMascot) return;
    if (homeMascot) observer.unobserve(homeMascot);
    homeMascot = mascot;
    if (mascot) observer.observe(mascot);
    resetIdleClock();
  };
  new MutationObserver(watch).observe(document.querySelector('main'),{childList:true});
  watch();
})();
