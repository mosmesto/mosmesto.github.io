(function () {
  'use strict';
  const selector = '[data-spaceik-mascot]';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const desktopPointer = matchMedia('(min-width: 961px) and (any-hover: hover) and (any-pointer: fine)');
  const frames = 48;
  const waveFrames = 20;
  const waveDuration = 1500;
  let waveAtlas;
  let waveReady = false;
  let greetedOnEntry = false;
  const idleAfter = 5 * 60 * 1000;
  const welcomeDuration = 2400;
  const lines = {
    happy: [
      'Хорошо, что ты здесь!', 'Ловлю твою улыбку!', 'Поделюсь с тобой хорошим настроением.',
      'Заходи почаще, мне приятно тебя видеть!', 'От твоего нажатия я даже заулыбался.'
    ],
    surprised: [
      'Ой, щекотно!', 'Так неожиданно, что я чуть не подпрыгнул!', 'Ой, ты меня застал врасплох!',
      'Я вздрогнул, но всё равно рад тебе!'
    ],
    wink: [
      'Держи подмигивание на удачу.', 'Псс, это моё секретное подмигивание.',
      'У меня для тебя маленький привет. Вот он!', 'Подмигнул тебе, а теперь твоя очередь.'
    ],
    caring: [
      'Можно не спешить. Я рядом.', 'Если сегодня много дел, можно на минутку выдохнуть.',
      'Держи немного хорошего настроения на потом.', 'Заглядывай, даже если просто захочется улыбнуться.'
    ]
  };
  const chatBox = document.querySelector('#concierge');
  let chatFace;
  const miniFaces = [...document.querySelectorAll('[data-spaceik-mini]')].map(mascot => ({
    mascot,canvas:mascot.querySelector('canvas'),blinkAt:performance.now()+1500,until:0
  }));
  const wardrobePreview = document.querySelector('#spaceik-wardrobe-preview');
  if (wardrobePreview) miniFaces.push({mascot:wardrobePreview,canvas:wardrobePreview.querySelector('canvas'),blinkAt:performance.now()+1500,until:0});
  let sprite;
  let loading;
  let artReady = false;
  let current;
  let drag;
  let cursor = null;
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
    if (loading) return;
    sprite = new Image();
    sprite.src = 'spaceik-mos-orbit.webp?v=smooth-helmet';
    loading = sprite.decode().then(() => {
      artReady = true;
      schedule();
    }).catch(() => { /* Keep the fallback picture visible. */ });
  }

  function loadWave() {
    if (waveAtlas || greetedOnEntry || !motionAllowed()) return;
    waveAtlas = new Image();
    waveAtlas.src = 'spaceik-mos-wave.webp?v=1';
    waveAtlas.decode().then(() => {
      waveReady = true;
      schedule();
    }).catch(() => { /* Keep the usual idle pose if the animation cannot load. */ });
  }

  function stateFor(mascot) {
    if (current?.mascot === mascot) return current;
    current = {
      mascot, canvas:mascot.querySelector('canvas'), angle:0, goal:0, gazeX:0, gazeY:0,
      mood:'neutral', idleMood:'neutral', until:0, last:0, blinkAt:performance.now()+1650,
      blinkLength:180, signature:''
    };
    return current;
  }

  function schedule() {
    if (!frameRequest && !document.hidden) frameRequest = requestAnimationFrame(render);
  }

  function render(time) {
    frameRequest = 0;
    if (!artReady) return;
    if (chatFace && !chatBox.classList.contains('hidden')) renderChat(time);
    for (const avatar of miniFaces) {
      if (!avatar.mascot.getClientRects().length) continue;
      const progress = (time-avatar.blinkAt)/160;
      const blink = motionAllowed() && progress >= 0 && progress < 1 ? 1-.93*Math.sin(progress*Math.PI) : 1;
      if (progress >= 1) avatar.blinkAt = time + 1700 + Math.random()*2200;
      paint(avatar,time,0,time < avatar.until ? avatar.mood : 'neutral',blink,0);
      if (motionAllowed() || time < avatar.until) schedule();
    }
    if (current?.mascot.isConnected && visible.has(current.mascot)) renderMascot(current,time);
  }

  function paint(state, time, index, mood, blink, glance, waveFrame = -1, glanceY = 0) {
    const {skin,color} = SpaceikWardrobe.settings();
    const outfit = SpaceikWardrobe.atlas(skin,schedule);
    const animated = motionAllowed();
    if (state.drawnMood !== mood) {
      state.previousMood = state.drawnMood || mood;
      state.drawnMood = mood;
      state.moodAt = time;
    }
    const blend = animated ? Math.min(1,(time-state.moodAt)/150) : 1;
    const elapsed = time-state.speechAt;
    const syllable = animated && elapsed >= 0 ? state.syllables?.[Math.floor(elapsed/125)] : undefined;
    const speech = syllable ? syllable * Math.sin(Math.PI * (elapsed%125)/125) : 0;
    const signature = [index,mood,blink.toFixed(2),glance.toFixed(3),glanceY.toFixed(3),color,skin,Boolean(outfit),blend.toFixed(2),speech.toFixed(2),waveFrame].join(':');
    if (signature === state.signature) return;
    SpaceikFace.draw(state.canvas,sprite,{index,mood,blink,glance,glanceY,color,speech,blend,previousMood:state.previousMood,waveAtlas,waveFrame,outfit});
    state.signature = signature;
    state.mascot.dataset.spaceikMood = mood;
    state.mascot.setAttribute('data-live-face','');
  }

  function speak(state, line) {
    const groups = line.toLowerCase().match(/[аеёиоуыэюя]+|[,.!?…]/g) || [];
    state.syllables = groups.slice(0,20).map(group => /^[,.!?…]/.test(group) ? 0
      : /[оую]/.test(group) ? .65 : /[ая]/.test(group) ? 1 : .45);
    state.speechAt = performance.now();
  }

  function renderChat(time) {
    const avatar = chatFace;
    const mood = time < avatar.until ? avatar.mood
      : chatBox.querySelector('.is-typing') ? 'thinking' : 'neutral';
    const progress = (time-avatar.blinkAt)/170;
    const blink = motionAllowed() && progress >= 0 && progress < 1 ? 1-.93*Math.sin(progress*Math.PI) : 1;
    if (progress >= 1) avatar.blinkAt = time + 1800 + Math.random()*1600;
    paint(avatar,time,0,mood,blink,mood==='thinking' ? -.025 : 0);
    if (motionAllowed() || time < avatar.until) schedule();
  }

  window.SpaceikMascot = {
    preview(mascot, mood, line) {
      const avatar = miniFaces.find(entry => entry.mascot === mascot);
      if (!avatar) return;
      avatar.mood = mood;
      avatar.until = performance.now() + 2700;
      speak(avatar,line);
      loadArt();
      schedule();
    },
    chat(avatar, mood, line = '') {
      const canvas = avatar.querySelector('canvas');
      if (!canvas) return;
      if (chatFace?.canvas !== canvas) {
        chatFace = {mascot:avatar,canvas,blinkAt:performance.now()+360};
      }
      chatFace.mood = mood;
      chatFace.until = performance.now() + (line ? 2700 : 0);
      speak(chatFace,line);
      loadArt();
      schedule();
    }
  };

  function updateGaze(state, elapsed, animated) {
    const target = animated && desktopPointer.matches && !drag && state.mascot === homeMascot ? cursor : null;
    const blend = animated ? 1 - Math.exp(-elapsed / 95) : 1;
    state.gazeX += ((target?.x ?? 0) - state.gazeX) * blend;
    state.gazeY += ((target?.y ?? 0) - state.gazeY) * blend;
  }

  function trackCursor(event) {
    const rect = homeMascot.getBoundingClientRect();
    const clamp = value => Math.max(-1, Math.min(1, value));
    cursor = {
      x:.13 * clamp((event.clientX - rect.left - rect.width / 2) / Math.max(130, innerWidth * .30)),
      y:.075 * clamp((event.clientY - rect.top - rect.height * .41) / Math.max(95, innerHeight * .29))
    };
  }

  function resetCursor() {
    cursor = null;
    schedule();
  }

  function renderMascot(state, time) {
    const {mascot} = state;
    const animated = motionAllowed();
    const elapsed = state.last ? Math.min(time - state.last,50) : 16;
    state.last = time;
    if (waveReady && animated && !greetedOnEntry) {
      greetedOnEntry = true;
      state.waveAt = time;
    }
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
    const waving = animated && state.waveAt != null && time - state.waveAt < waveDuration;
    const waveFrame = waving ? Math.min(waveFrames-1,Math.floor((time-state.waveAt)/waveDuration*waveFrames)) : -1;
    const mood = waving ? 'happy' : state.until > time ? state.mood : state.idleMood;
    updateGaze(state,elapsed,animated);
    paint(state,time,index,mood,blink,state.gazeX,waveFrame,state.gazeY);
    if (waving) mascot.dataset.spaceikWave = waveFrame;
    else if (mascot.hasAttribute('data-spaceik-wave')) mascot.removeAttribute('data-spaceik-wave');
    mascot.dataset.angle = index;
    mascot.toggleAttribute('data-blinking',blink<.72);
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

  function cancelWave(mascot) {
    greetedOnEntry = true;
    stateFor(mascot).waveAt = undefined;
    schedule();
  }

  function react(mascot) {
    cancelWave(mascot);
    const state=stateFor(mascot);
    if (state.idleMood === 'happy') return;
    const {mood,line:reaction}=selectMood(mascot);
    const line=window.SpaceikAddress.say(reaction,window.SpaceikAddress.get());
    recentMood=mood;
    state.mood=mood;
    const duration = Math.max(2400,Math.min(4200,1600+line.length*38));
    state.until=performance.now()+duration;
    const showLine = document.documentElement.dataset.spaceikReactions !== 'off';
    speak(state,showLine ? line : '');
    const bubble = mascot.querySelector('.spaceik-reaction');
    bubble.textContent=showLine ? line : '';
    const expires = state.until;
    setTimeout(() => {
      if (state.until !== expires) return;
      bubble.textContent = '';
      mascot.removeAttribute('data-reacting');
      state.until = 0;
      schedule();
    }, duration + 50);
    if (showLine) mascot.setAttribute('data-reacting',mood);
    highlightLauncher();
    loadArt();
    schedule();
  }

  document.addEventListener('pointerdown', event => {
    const mascot=event.target.closest(selector);
    if (!mascot || !event.isPrimary || event.button!==0) return;
    cancelWave(mascot);
    const state=stateFor(mascot);
    loadArt();
    drag={state,id:event.pointerId,x:event.clientX,start:state.goal,moved:false};
    mascot.setPointerCapture(event.pointerId);
  });
  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' && desktopPointer.matches && homeMascot &&
        !event.target.closest('dialog[open], .modal.open, #concierge')) {
      trackCursor(event);
    } else if (cursor) {
      resetCursor();
    }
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
  document.addEventListener('pointerout', event => {
    if (!event.relatedTarget) resetCursor();
  });
  window.addEventListener('blur', resetCursor);
  window.addEventListener('resize', resetCursor);
  window.addEventListener('scroll', resetCursor, {passive:true});
  desktopPointer.addEventListener('change', resetCursor);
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
    cancelWave(mascot);
    const state=stateFor(mascot);
    resetCursor();
    state.goal=event.key==='Home' ? Math.round(state.goal/frames)*frames
      : state.goal+(event.key==='ArrowLeft'?-2:2);
    loadArt();
    schedule();
  });
  for (const type of ['pointermove', 'pointerdown', 'touchmove', 'wheel', 'scroll', 'keydown', 'click']) {
    window.addEventListener(type, noteActivity, {capture:type !== 'scroll', passive:true});
  }
  new MutationObserver(schedule).observe(document.documentElement,{
    attributes: true, attributeFilter:['data-theme', 'data-spaceik-eyes', 'data-spaceik-skin', 'data-ms-motion']
  });
  document.addEventListener('visibilitychange', () => {
    resetCursor();
    resetIdleClock();
    schedule();
  });
  const watch = () => {
    const mascot = document.querySelector(selector);
    if (mascot === homeMascot) return;
    if (homeMascot) observer.unobserve(homeMascot);
    homeMascot = mascot;
    resetCursor();
    if (mascot) {
      observer.observe(mascot);
      loadWave();
    }
    resetIdleClock();
  };
  new MutationObserver(watch).observe(document.querySelector('main'),{childList:true});
  document.addEventListener('spaceik:preview', () => { loadArt(); schedule(); });
  watch();
  loadArt();
})();
