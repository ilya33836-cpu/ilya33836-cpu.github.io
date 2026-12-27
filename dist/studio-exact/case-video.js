// Visible MP4 loops share one lifecycle in classic cases, studio stories and films.
const styleUrl = new URL('./case-video.css', import.meta.url);
styleUrl.search = new URL(import.meta.url).search;
if (!document.querySelector('link[data-case-video-style]')) {
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = styleUrl.href;
  style.dataset.caseVideoStyle = '';
  document.head.append(style);
}

export function createVideoPlayback({ root, dialog = null, isActive = () => true, activityTarget = null }) {
  const states = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  let enabled = true;
  let groupMotion = null;
  const active = () => enabled && !document.hidden && (!dialog || dialog.open) && isActive();
  const allowed = state => state.userStarted || (groupMotion !== false &&
    (groupMotion === true || (!reduced.matches && !connection?.saveData)));
  const displayed = state => state.video.isConnected && !state.video.hidden && !state.video.closest('[hidden]') && state.video.getClientRects().length > 0;
  const hidden = (element, value) => { if (element.hidden !== value) element.hidden = value; };
  const text = (element, value) => { if (element.textContent !== value) element.textContent = value; };

  function paint(state) {
    const { video, controls, button, icon, label, sound, advanced } = state;
    hidden(controls, !displayed(state));
    if (state.posterImage) hidden(state.posterImage, !state.failed || !displayed(state));
    if (state.failed && displayed(state)) hidden(state.error, false);
    const preview = state.host.hasAttribute('data-auto-film');
    state.controlHost.dataset.videoCompact = String(preview || state.controlHost.clientWidth < 180);
    state.controlHost.dataset.videoNarrow = String(state.controlHost.clientWidth < 110);
    controls.style.right = preview ? '10px' : `${Math.max(8, state.host.clientWidth - video.offsetLeft - video.offsetWidth + 10)}px`;
    controls.style.top = preview ? '10px' : '';
    controls.style.bottom = preview ? 'auto' : `${Math.max(8, state.host.clientHeight - video.offsetTop - video.offsetHeight + 10) + (video.controls ? 44 : 0)}px`;
    const running = !video.paused || state.pending;
    const action = state.failed ? 'Повторить' : running ? 'Пауза' : 'Смотреть';
    text(label, action);
    text(icon, running ? 'Ⅱ' : '▶');
    button.setAttribute('aria-label', `${running ? 'Поставить на паузу' : 'Воспроизвести'}: ${video.getAttribute('aria-label') || 'Видео'}`);
    button.setAttribute('aria-pressed', String(running));
    if (sound) {
      text(sound, video.muted ? 'Звук' : 'Без звука');
      sound.setAttribute('aria-pressed', String(!video.muted));
      sound.setAttribute('aria-label', video.muted ? 'Включить звук' : 'Выключить звук');
    }
    if (advanced) advanced.setAttribute('aria-pressed', String(video.controls));
    state.host.dataset.nativeControls = String(video.controls);
  }
  function pause(state, reset = false) {
    state.request++;
    state.pending = false;
    if (!state.video.paused) {
      state.internalPause = true;
      state.video.pause();
    }
    if (reset) {
      try { state.video.currentTime = 0; } catch { /* Unloaded media has no seekable range. */ }
    }
    paint(state);
  }
  async function play(state) {
    if (state.pending || !state.video.paused || state.failed || state.blocked) return;
    const request = ++state.request;
    state.pending = true;
    paint(state);
    try {
      await state.video.play();
      if (request !== state.request || !active() || !displayed(state) || !state.visible || state.manualPaused || !allowed(state)) {
        pause(state);
        return;
      }
    } catch (error) {
      if (request !== state.request) return;
      // Autoplay denial keeps a usable poster and an explicit play button.
      if (error.name === 'NotAllowedError' || error.name === 'AbortError') state.blocked = true;
      else fail(state);
    } finally {
      if (request === state.request) {
        state.pending = false;
        paint(state);
      }
    }
  }
  function sync() {
    for (const state of states.values()) {
      if (active() && displayed(state) && state.visible && allowed(state) && !state.manualPaused && !state.failed) void play(state);
      else pause(state);
    }
  }
  function fail(state) {
    state.failed = true;
    pause(state);
    state.host.dataset.videoError = 'true';
    if (!state.posterImage && state.video.poster) {
      const image = document.createElement('img');
      image.className = 'case-video-poster';
      image.alt = '';
      image.src = state.video.poster;
      state.host.append(image);
      state.posterImage = image;
    }
    if (state.posterImage) hidden(state.posterImage, false);
    hidden(state.error, false);
  }
  function toggle(state) {
    if (!active() || !displayed(state)) return;
    if (state.pending || !state.video.paused) {
      state.manualPaused = true;
      pause(state);
      return;
    }
    if (state.failed) {
      state.failed = false;
      state.host.dataset.videoError = 'false';
      if (state.posterImage) hidden(state.posterImage, true);
      hidden(state.error, true);
      state.video.load();
    }
    state.userStarted = true;
    state.manualPaused = false;
    state.blocked = false;
    void play(state);
  }
  const visibility = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const state = states.get(entry.target);
      if (state) state.visible = entry.isIntersecting && entry.intersectionRatio >= .15;
    }
    sync();
  }, { root: dialog, threshold: [0, .15] }) : null;

  function attach(video) {
    const host = video.parentElement;
    const controlHost = host.hasAttribute('data-auto-film') ? host.closest('.film-card') || host : host;
    const hadControls = video.controls;
    const controls = document.createElement('div');
    controls.className = 'case-video-controls';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', 'Управление видео');
    let button = host.querySelector('.film-play');
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = '<span data-film-icon aria-hidden="true"></span><span data-film-label></span>';
    }
    button.classList.add('case-video-toggle');
    button.hidden = false;
    const icon = button.querySelector('[data-film-icon]');
    const label = button.querySelector('[data-film-label]');
    controls.append(button);
    let sound = host.querySelector('[data-film-sound]');
    if (!sound && video.hasAttribute('data-video-sound')) {
      sound = document.createElement('button');
      sound.type = 'button';
      sound.dataset.filmSound = '';
      sound.textContent = 'Звук';
    }
    if (sound) { sound.hidden = false; sound.classList.add('case-video-sound'); controls.append(sound); }
    let advanced;
    if (hadControls) {
      advanced = document.createElement('button');
      advanced.type = 'button';
      advanced.className = 'case-video-advanced';
      advanced.textContent = '⋯';
      advanced.setAttribute('aria-label', 'Показать или скрыть шкалу и дополнительные настройки видео');
      controls.append(advanced);
    }
    const error = host.querySelector('.film-error, .case-video-error, .case-recording-error') ||
      host.closest('.case-media')?.querySelector('.tutorial-error') || document.createElement('p');
    if (!error.isConnected) {
      error.className = 'case-video-error';
      error.setAttribute('role', 'status');
      error.hidden = true;
      error.textContent = 'Видео не удалось воспроизвести. Можно повторить запуск.';
      host.append(error);
    }
    if (getComputedStyle(host).position !== 'static') host.dataset.videoPositioned = '';
    host.classList.add('case-video-managed');
    if (controlHost !== host) {
      if (getComputedStyle(controlHost).position !== 'static') controlHost.dataset.videoPositioned = '';
      controlHost.classList.add('case-video-managed');
    }
    controlHost.append(controls);
    video.controls = false;
    video.autoplay = false;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'none';
    video.dataset.caseVideoManaged = '';
    const state = { video, host, controlHost, controls, button, icon, label, sound, advanced, error, visible: false,
      manualPaused: false, userStarted: false, failed: false, blocked: false, pending: false, internalPause: false, request: 0, remove: [] };
    const listen = (element, type, handler) => {
      element.addEventListener(type, handler);
      state.remove.push(() => element.removeEventListener(type, handler));
    };
    listen(button, 'click', () => toggle(state));
    if (sound) listen(sound, 'click', () => {
      video.muted = !video.muted;
      if (!video.muted && video.paused) { state.userStarted = true; state.manualPaused = false; state.blocked = false; void play(state); }
      paint(state);
    });
    if (advanced) listen(advanced, 'click', () => { video.controls = !video.controls; paint(state); });
    listen(video, 'play', () => {
      if (!state.pending) { state.userStarted = true; state.manualPaused = false; }
      if (!active() || !displayed(state)) pause(state);
      else paint(state);
    });
    listen(video, 'pause', () => {
      if (state.internalPause) state.internalPause = false;
      else if (active() && displayed(state) && state.visible) state.manualPaused = true;
      paint(state);
    });
    listen(video, 'error', () => fail(state));
    listen(video, 'volumechange', () => paint(state));
    listen(video, 'playing', () => hidden(state.error, true));
    states.set(video, state);
    visibility?.observe(video);
    paint(state);
  }
  function scan() {
    for (const [video, state] of states) if (!root.contains(video)) {
      pause(state);
      visibility?.unobserve(video);
      sizes?.unobserve(video);
      sizes?.unobserve(state.host);
      sizes?.unobserve(state.controlHost);
      state.remove.forEach(remove => remove());
      states.delete(video);
    }
    for (const video of root.querySelectorAll('video')) if (!states.has(video)) attach(video);
    if (!visibility) for (const state of states.values()) {
      const rect = state.video.getBoundingClientRect();
      state.visible = rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
    }
    sync();
  }
  const mutations = new MutationObserver(scan);
  const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    for (const state of states.values()) paint(state);
  }) : null;
  const observeSizes = () => { for (const state of states.values()) { sizes?.observe(state.host); sizes?.observe(state.controlHost); sizes?.observe(state.video); } };
  mutations.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  if (dialog || activityTarget) mutations.observe(dialog || activityTarget, { attributes: true, attributeFilter: ['open'] });
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  connection?.addEventListener?.('change', sync);
  if (!visibility) addEventListener('scroll', scan, { passive: true, capture: true });
  scan();
  observeSizes();
  return {
    refresh() { enabled = true; scan(); observeSizes(); },
    stop({ reset = false } = {}) { enabled = false; for (const state of states.values()) pause(state, reset); },
    setMotionPreference(value) {
      groupMotion = value;
      for (const state of states.values()) {
        // A group pause must never become an individual's persistent choice.
        if (value !== true) state.userStarted = false;
        if (value === true) { state.blocked = false; state.manualPaused = false; }
      }
      sync();
    },
  };
}
