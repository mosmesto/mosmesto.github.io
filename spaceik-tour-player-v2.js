(function () {
  'use strict';
  const dialog = document.querySelector('#spaceik-tour-player');
  if (!dialog) return;
  const video = dialog.querySelector('video');
  const copy = dialog.querySelector('.spaceik-tour-copy');
  const title = dialog.querySelector('#spaceik-tour-step');
  const tip = dialog.querySelector('#spaceik-tour-tip');
  const progress = dialog.querySelector('progress');
  const playback = dialog.querySelector('[data-spaceik-tour-play]');
  const error = dialog.querySelector('.spaceik-tour-error');
  const fallback = dialog.querySelector('[data-spaceik-tour-fallback]');
  const routes = ['index','index/search','map','offers','favorites','subscriptions','account','business','landlords','articles','terms','app'];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // The cut starts every seven seconds, with a sixteen-frame crossfade at 24 fps.
  const sceneDuration = 7;
  const transitionHalf = 8 / 24;
  const scenes = [
    { title: 'Главная', tip: 'Опиши, что ищешь, и нажми «Подобрать». Я помогу начать поиск.' },
    { title: 'Фильтры', tip: 'Укажи бюджет, метро и площадь. В технических параметрах можно задать высоту потолков и мощность.' },
    { title: 'Карта', tip: 'Сравни расположение помещений на карте. Нажми на метку, чтобы узнать цену и ближайшее метро.' },
    { title: 'Спецпредложения', tip: 'Здесь собраны акции, скидки на длительную аренду и отдельные предложения.' },
    { title: 'Избранное', tip: 'Нажимай на сердечки в каталоге. Сохранённые варианты будут ждать тебя здесь.' },
    { title: 'Подписки', tip: 'Сравни стоимость, комиссии и лимиты бронирований. «Показать полностью» откроет все условия тарифа.' },
    { title: 'Личный кабинет', tip: 'Здесь можно проверить активные брони, открыть историю и найти документы.' },
    { title: 'Для бизнеса', tip: 'Здесь компании могут подобрать площадку и перейти в кабинет организации.' },
    { title: 'Арендодателям', tip: 'Нажми «Разместить помещение», чтобы заполнить заявку на размещение.' },
    { title: 'Статьи', tip: 'Здесь есть советы по выбору помещения и проверке его технических параметров.' },
    { title: 'Условия аренды', tip: 'Узнай, как выбрать вариант, согласовать сроки и оформить бронирование.' },
    { title: 'Приложение', tip: 'Здесь можно скачать приложение для Android или открыть веб-версию.' },
    { title: 'Чат со Spaceik', tip: 'Нажми на мой значок внизу экрана и спроси про бронирование, тарифы или поддержку.' }
  ].map((scene, index) => ({...scene, time: index ? index * sceneDuration + transitionHalf : 0}));
  let sceneIndex = -1;
  let animationFrame;
  let farewellTimer;
  let restoreFocus;
  const mascot = dialog.querySelector('.spaceik-tour-model');
  const farewell = 'На этом всё! Увидимся на сайте. Если что, я рядом.';

  function clearFarewell() {
    clearTimeout(farewellTimer);
    copy.classList.remove('spaceik-tour-farewell');
    sceneIndex = -1;
  }

  function showFarewell() {
    farewellTimer = setTimeout(() => {
      if (!dialog.open || !video.ended) return;
      title.textContent = 'До встречи!';
      tip.textContent = farewell;
      copy.classList.add('spaceik-tour-farewell');
      window.SpaceikMascot?.preview(mascot, 'happy', farewell);
    }, 2500);
  }

  function sync() {
    const time = video.currentTime;
    const index = Math.max(0, scenes.findLastIndex(scene => time >= scene.time));
    if (sceneIndex !== index) {
      sceneIndex = index;
      title.textContent = scenes[index].title;
      tip.textContent = scenes[index].tip;
    }

    const fade = reducedMotion.matches || document.documentElement.dataset.msMotion === 'off'
      ? null
      : scenes.find(scene => scene.time > 0 && Math.abs(time - scene.time) < transitionHalf);
    copy.style.opacity = fade ? Math.abs(time - fade.time) / transitionHalf : 1;
    progress.value = Number.isFinite(video.duration) ? time / video.duration : 0;
  }

  function tick() {
    sync();
    animationFrame = video.paused || video.ended ? undefined : requestAnimationFrame(tick);
  }

  function updatePlayback() {
    playback.textContent = video.error ? 'Повторить' : video.ended ? 'Сначала' : video.paused ? 'Пуск' : 'Пауза';
  }

  function play() {
    error.hidden = true;
    fallback.hidden = true;
    if (!video.hasAttribute('src') || video.error) {
      video.src = video.dataset.src;
    }
    video.muted = true;
    video.play().catch(exception => {
      if (exception.name === 'AbortError' || !dialog.open) return;
      if (video.error || exception.name === 'NotSupportedError') showFallback();
      updatePlayback();
    });
  }

  function start(trigger) {
    clearFarewell();
    restoreFocus = trigger;
    if (video.readyState) video.currentTime = 0;
    sync();
    if (!dialog.open) dialog.showModal();
    document.dispatchEvent(new Event('spaceik:preview'));
    play();
  }

  playback.addEventListener('click', () => {
    if (video.paused || video.ended) {
      if (video.ended) {
        clearFarewell();
        video.currentTime = 0;
        sync();
      }
      play();
    } else {
      video.pause();
    }
  });
  video.addEventListener('playing', () => {
    updatePlayback();
    if (animationFrame === undefined) tick();
  });
  for (const event of ['pause', 'ended', 'seeked', 'loadedmetadata']) {
    video.addEventListener(event, () => {
      sync();
      updatePlayback();
    });
  }
  video.addEventListener('ended', showFarewell);
  function showFallback() {
    if (!dialog.open) return;
    error.hidden = false;
    fallback.hidden = false;
    fallback.replaceChildren(...scenes.map((scene, index) => {
      const row = document.createElement('li');
      const heading = document.createElement(routes[index] ? 'a' : 'strong');
      heading.textContent = scene.title;
      if (routes[index]) heading.href = '#/' + routes[index];
      row.append(heading, document.createTextNode(' — ' + scene.tip));
      return row;
    }));
    updatePlayback();
  }
  video.addEventListener('error', showFallback);
  fallback.addEventListener('click', event => { if (event.target.closest('a')) dialog.close(); });

  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-spaceik-tour]');
    if (trigger) start(trigger);
    if (event.target.closest('[data-spaceik-player-close]') || event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    clearFarewell();
    video.pause();
    cancelAnimationFrame(animationFrame);
    animationFrame = undefined;
    const fallback = ['.site-header [data-ms-settings]', '#ms-more'];
    const candidates = [restoreFocus, ...fallback.map(selector => document.querySelector(selector))];
    candidates.find(button => button?.getClientRects().length)?.focus();
  });
})();
