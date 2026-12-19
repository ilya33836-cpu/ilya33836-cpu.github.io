let videoModule;
function loadVideoModule() {
  return videoModule ||= import('./case-video.js?v=gallery-7').catch(error => { videoModule = null; throw error; });
}

const CASE_IDS = new Set([
  'builder', 'fitness', 'learning', 'analytics', 'knowledge', 'messenger', 'community', 'medical',
]);
const CASE_FEATURES = {
  builder: [[0,'Чат и предпросмотр'], [2,'Корзина кофейни'], [4,'Изменение цены']],
  fitness: [[0,'История тренировок'], [1,'Подходы и отдых'], [2,'Разбор с ИИ']],
  learning: [[0,'Уроки и практика'], [1,'Разбор наставника'], [2,'Мастерская эскизов']],
  analytics: [[0,'Сводка по объектам'], [1,'Находки и статусы проверок']],
  knowledge: [[0,'Ответ с источниками'], [1,'Библиотека документов']],
  messenger: [[0,'Отправка сообщения'], [1,'Участники и материалы группы']],
  community: [[0,'Обзор сообщества'], [1,'Обсуждения на форуме'], [2,'Статус игрового сервера']],
  medical: [[0,'Учебный случай'], [1,'Запись приёма'], [2,'Разбор гипотезы']],
};
const CLASSIC_URL = new URL('index.html', import.meta.url);

function loadTemplates() {
  return Promise.resolve(new Map([...document.querySelectorAll('template[data-story]')]
    .map(template => [template.dataset.story, template])));
}

function caseFromHash(isKnownCase) {
  try {
    const hash = decodeURIComponent(location.hash.slice(1));
    const id = hash.startsWith('case-') ? hash.slice(5) : '';
    return isKnownCase(id) ? id : '';
  } catch {
    return '';
  }
}

function classicHref(id) {
  const url = new URL(CLASSIC_URL);
  url.hash = id;
  return url.href;
}

const MONTAGES = {
  learning: 'case-triptych',
  analytics: 'case-dashboard-pair',
  messenger: 'case-conversations',
  community: 'case-community-wall',
};

function showMontage(display, choices, id) {
  display.classList.add('case-montage', MONTAGES[id]);
  CASE_FEATURES[id].forEach(([index, label], position) => {
    const choice = choices[index];
    const figure = document.createElement('figure');
    figure.className = 'case-proof';
    const screen = document.createElement('a');
    screen.className = 'case-proof-screen';
    screen.href = new URL('apple-media/' + choice.dataset.screen, CLASSIC_URL).href;
    screen.target = '_blank';
    screen.rel = 'noopener';
    screen.setAttribute('aria-label', `Полный размер: ${label}`);
    const image = document.createElement('img');
    image.src = screen.href;
    image.alt = choice.textContent.trim();
    image.decoding = 'async';
    if (position > 0) image.loading = 'lazy';
    screen.append(image);
    const caption = document.createElement('figcaption');
    const name = document.createElement('strong');
    name.textContent = label;
    caption.append(name);
    if (choice.dataset.caption && choice.dataset.caption !== label) {
      const context = document.createElement('p');
      context.textContent = choice.dataset.caption;
      caption.append(context);
    }
    figure.append(screen, caption);
    display.append(figure);
  });
}

function labelList(className, label, values) {
  const list = document.createElement('ol');
  list.className = className;
  list.setAttribute('aria-label', label);
  for (const value of values) {
    const item = document.createElement('li');
    item.textContent = value;
    list.append(item);
  }
  return list;
}

function attachInteractiveMedia(display, media, choices, article, id) {
  display.append(media);
  const path = document.createElement(id === 'medical' ? 'ol' : 'ul');
  path.className = 'case-path';
  path.setAttribute('aria-label', id === 'medical' ? 'Ход учебного случая' : 'Кадры проекта');
  const highlighted = CASE_FEATURES[id].map(([index, label]) => {
    const choice = choices[index];
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    if (id === 'builder' || id === 'fitness') {
      const thumbnail = document.createElement('img');
      thumbnail.src = new URL('apple-media/' + choice.dataset.screen, CLASSIC_URL).href;
      thumbnail.alt = '';
      thumbnail.loading = 'lazy';
      thumbnail.decoding = 'async';
      button.append(thumbnail);
    }
    const title = document.createElement('span');
    title.textContent = label;
    button.append(title);
    button.addEventListener('click', () => {
      choice.click();
      const screen = media.querySelector('.case-screen');
      const bounds = screen.getBoundingClientRect();
      if (bounds.bottom < 100 || bounds.top > innerHeight * .78) screen.scrollIntoView({ block: 'start' });
    });
    item.append(button);
    path.append(item);
    return { choice, button };
  });

  const gallery = media.querySelector('figure');
  let caption = gallery.querySelector('.case-caption');
  if (!caption) {
    caption = document.createElement('figcaption');
    caption.className = 'case-caption';
    caption.setAttribute('aria-live', 'polite');
    caption.textContent = choices.find(choice => choice.getAttribute('aria-pressed') === 'true').textContent.trim();
  }
  gallery.prepend(caption);
  const openFrame = document.createElement('a');
  openFrame.className = 'case-open-frame';
  openFrame.target = '_blank';
  openFrame.rel = 'noopener';
  openFrame.textContent = 'Полный размер ↗';
  gallery.append(openFrame);
  const syncHighlights = () => {
    for (const { choice, button } of highlighted) button.setAttribute('aria-pressed', choice.getAttribute('aria-pressed'));
    const active = choices.find(choice => choice.getAttribute('aria-pressed') === 'true');
    openFrame.href = new URL('apple-media/' + active.dataset.screen, CLASSIC_URL).href;
  };
  syncHighlights();
  media.addEventListener('case:frame-changed', syncHighlights);

  if (id === 'knowledge') {
    const dossier = document.createElement('div');
    dossier.className = 'case-dossier';
    const definition = document.createElement('p');
    definition.textContent = 'Агент работает на локальной модели. В ответе видны документы, на которые он опирался.';
    dossier.append(definition, path);
    display.prepend(dossier);
  } else if (id === 'medical') {
    display.prepend(path);
  } else {
    display.append(path);
  }
  if (id === 'fitness') {
    const clip = article.querySelector('.case-reels figure');
    if (clip) {
      clip.classList.add('case-side-clip');
      display.prepend(clip);
    }
  }
}

function arrangeProject(fragment, id) {
  const article = fragment.querySelector('.case-body');
  const head = article.querySelector('.case-head');
  const media = article.querySelector('.case-media');
  const opening = document.createElement('div');
  opening.className = 'case-opening';
  const stage = document.createElement('div');
  stage.className = 'case-stage';
  const display = document.createElement('div');
  display.className = 'case-display case-display-' + id;
  article.classList.add('case-project');
  article.dataset.project = id;
  head.before(opening);
  opening.append(stage);
  stage.append(head, display);
  head.querySelector('.case-category')?.remove();
  if (id === 'builder') {
    head.after(labelList('case-release-flow', 'Путь от запроса до запуска', ['Один запрос', 'Разработка приложения', 'Проверка запуска', 'Деплой']));
  }

  const choices = [...media.querySelectorAll('.case-choices [data-screen]')];
  if (MONTAGES[id]) {
    showMontage(display, choices, id);
    media.remove();
  } else {
    attachInteractiveMedia(display, media, choices, article, id);
  }

  const projects = [...CASE_IDS];
  const index = projects.indexOf(id);
  const nav = document.createElement('nav');
  nav.className = 'case-neighbors';
  nav.setAttribute('aria-label', 'Другие проекты');
  for (const [offset, label] of [[-1, 'Предыдущий проект'], [1, 'Следующий проект']]) {
    const project = projects[(index + offset + projects.length) % projects.length];
    const heading = document.querySelector(`[data-chapter="${project}"] h2`);
    const name = heading?.getAttribute('aria-label') || heading?.textContent.trim();
    const link = document.createElement('a');
    link.href = '#case-' + project;
    link.dataset.case = project;
    const hint = document.createElement('span');
    hint.textContent = label;
    const title = document.createElement('strong');
    title.textContent = name;
    link.append(hint, title);
    nav.append(link);
  }
  const narrative = document.createElement('div');
  narrative.className = 'case-narrative';
  for (const section of [...article.children]) {
    if (section !== opening) narrative.append(section);
  }
  narrative.append(nav);
  article.append(narrative);
}

/** Shares one detail view between local studio stories and classic project cases. */
export function createStudioCases({ onOpen, onClose } = {}) {
  const stories = new Map();
  for (const template of document.querySelectorAll('template[data-story]')) {
    if (template instanceof HTMLTemplateElement && template.dataset.story) {
      stories.set(template.dataset.story, template);
    }
  }
  const isKnownCase = (id) => CASE_IDS.has(id) || stories.has(id);
  const dialog = document.createElement('dialog');
  dialog.className = 'case-dialog';
  dialog.setAttribute('aria-labelledby', 'studio-case-title');
  dialog.innerHTML = '<div class="case-close-bar"><span class="case-studio-name">Илья / Web Developer</span><button class="case-close" type="button" aria-label="Закрыть подробности" autofocus><span>Закрыть</span></button></div><div class="case-content"></div>';
  document.body.append(dialog);
  const closeButton = dialog.querySelector('.case-close');
  const content = dialog.querySelector('.case-content');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const openers = new Map();
  const contentFocus = new Map();
  let activeId = '';
  let returnFocus = null;
  let generation = 0;
  let historyReady = false;
  let dismissing = false;
  let caseVideos;
  async function activateVideos() {
    if (!content.querySelector('video')) return;
    const request = generation;
    try {
      const { createVideoPlayback } = await loadVideoModule();
      if (request !== generation || !dialog.open) return;
      caseVideos ||= createVideoPlayback({ root: content, dialog });
      caseVideos.refresh();
    } catch {
      if (request !== generation || !dialog.open) return;
      for (const video of content.querySelectorAll('video')) video.controls = true;
      for (const control of content.querySelectorAll('.film-play, [data-film-sound]')) control.hidden = true;
    }
  }
  let entranceAnimation = null;

  function cancelAnimations() {
    entranceAnimation?.cancel();
    entranceAnimation = null;
  }

  function canFocus(element) {
    return element instanceof HTMLElement && element.isConnected &&
      !element.matches(':disabled, [hidden]') && !element.closest('[inert], [hidden]') &&
      element.getClientRects().length > 0;
  }

  function focusTarget(id, preferred) {
    const route = document.querySelector('.chapter-nav [data-jump="' + id + '"]');
    const caseLink = document.querySelector('a[data-case="' + id + '"]');
    const choices = preferred instanceof HTMLCanvasElement
      ? [route, caseLink, preferred]
      : [preferred, route, caseLink];
    return choices.find(canFocus);
  }

  function containFocus() {
    requestAnimationFrame(() => {
      if (!window.studioBoot?.active && dialog.open && !dialog.contains(document.activeElement)) closeButton.focus({ preventScroll: true });
    });
  }

  function hideCase(alignStation = false) {
    if (!activeId && !dialog.open) return;
    const id = activeId;
    const opener = returnFocus;
    generation += 1;
    caseVideos?.stop({ reset: true });
    cancelAnimations();
    activeId = '';
    returnFocus = null;
    dismissing = false;
    if (dialog.open) dialog.close();
    content.replaceChildren();
    content.removeAttribute('aria-busy');
    dialog.removeAttribute('data-case-state');
    onClose?.(id, alignStation);
    const restoreGeneration = generation;
    const restoreFocus = () => {
      if (dialog.open || generation !== restoreGeneration) return;
      const active = document.activeElement;
      // Do not take focus back after the user has moved to another control.
      if (active && active !== document.body && active !== opener) return;
      focusTarget(id, opener)?.focus({ preventScroll: true });
    };
    // GPU work/background tabs can postpone RAF; keyboard focus must not wait for a rendered frame.
    setTimeout(restoreFocus, 0);
    requestAnimationFrame(restoreFocus);
  }

  function clearCaseState() {
    const state = history.state && typeof history.state === 'object' ? { ...history.state } : {};
    delete state.studioCase;
    delete state.studioOpener;
    return state;
  }

  function replaceWithStation(id) {
    const url = new URL(location.href);
    url.hash = stories.has(id) ? id : 'chapter-' + id;
    try {
      history.replaceState(clearCaseState(), '', url);
    } catch {
      location.hash = url.hash;
    }
  }

  function dismissCase() {
    if (!dialog.open || dismissing) return;
    const id = activeId;
    const hasPreviousEntry = history.state?.studioCase === id;
    if (hasPreviousEntry) {
      // Keep the same dialog open when Back returns to another detail view.
      dismissing = true;
      history.back();
      return;
    }
    const alignStation = caseFromHash(isKnownCase) === id;
    if (alignStation) replaceWithStation(id);
    hideCase(alignStation);
  }

  function showStatus(id, failed = false) {
    const article = document.createElement('article');
    article.className = 'case-body case-status';
    const header = document.createElement('header');
    header.className = 'case-head';
    const title = document.createElement('h2');
    title.id = 'studio-case-title';
    title.textContent = failed ? 'Кейс не загрузился' : 'Загружаем кейс';
    const message = document.createElement('p');
    message.textContent = failed
      ? 'Откройте проект в классической версии портфолио.'
      : 'Сейчас здесь появятся экраны, описание и записи проекта.';
    message.setAttribute('role', 'status');
    const fallback = document.createElement('a');
    fallback.className = 'case-fallback';
    fallback.href = classicHref(id);
    fallback.textContent = 'Открыть классическую версию';
    header.append(title, message);
    article.append(header, fallback);
    content.replaceChildren(article);
    content.setAttribute('aria-busy', String(!failed));
    dialog.dataset.caseState = failed ? 'error' : 'loading';
  }

  function mediaError(container, className, message) {
    let error = container.querySelector('.' + className);
    if (!error) {
      error = document.createElement('p');
      error.className = 'case-media-error ' + className;
      error.setAttribute('role', 'status');
      error.textContent = message;
      error.hidden = true;
      container.append(error);
    }
    return error;
  }

  function prepareCase(template, id, baseUrl = CLASSIC_URL) {
    const fragment = template.content.cloneNode(true);
    fragment.querySelector('.case-head h2').id = 'studio-case-title';
    for (const element of fragment.querySelectorAll('[src], [poster]')) {
      for (const attribute of ['src', 'poster']) {
        const value = element.getAttribute(attribute);
        if (value) element.setAttribute(attribute, new URL(value, baseUrl).href);
      }
    }
    for (const media of fragment.querySelectorAll('.case-media')) {
      mediaError(media, 'case-gallery-error', 'Изображение не удалось загрузить. Выберите другой экран.');
    }
    for (const recording of fragment.querySelectorAll('.case-recording')) {
      mediaError(recording, 'case-recording-error', 'Видео не удалось воспроизвести.');
    }
    for (const video of fragment.querySelectorAll('video')) video.muted = true;
    if (CASE_IDS.has(id) && !stories.has(id)) arrangeProject(fragment, id);
    return fragment;
  }

  async function showCase(id, opener, restoreFocus = false) {
    if (!isKnownCase(id)) return false;
    if (typeof dialog.showModal !== 'function') {
      location.assign(classicHref(stories.get(id)?.dataset.fallback || id));
      return false;
    }
    if (dialog.open && activeId === id) {
      containFocus();
      return true;
    }
    const wasOpen = dialog.open;
    const request = ++generation;
    caseVideos?.stop({ reset: true });
    cancelAnimations();
    activeId = id;
    dismissing = false;
    returnFocus = opener || openers.get(id) || null;
    if (opener instanceof HTMLElement) openers.set(id, opener);
    const story = stories.get(id);
    if (!story) showStatus(id);
    dialog.scrollTop = 0;
    if (!wasOpen) {
      if (window.studioBoot?.active) {
        // Prepare the direct case underneath the loader. A native modal would
        // make the loader's slow-connection exit inert until the poster arrived.
        dialog.open = true;
        addEventListener('studio:revealed', () => {
          if (!dialog.open || dialog.matches(':modal')) return;
          dialog.open = false;
          dialog.showModal();
          closeButton.focus({ preventScroll: true });
        }, { once: true });
      } else dialog.showModal();
      onOpen?.(id);
    }
    if (!window.studioBoot?.active) {
      closeButton.focus({ preventScroll: true });
      containFocus();
    }

    try {
      // Local story content is ready in this task, without fetching apple.html.
      const template = story || (await loadTemplates()).get(id);
      // A close, a different case, or browser history can supersede this request.
      if (request !== generation || !dialog.open || activeId !== id) return false;
      content.replaceChildren(prepareCase(template, id, story ? story.baseURI : CLASSIC_URL));
      content.removeAttribute('aria-busy');
      dialog.dataset.caseState = 'ready';
      void activateVideos();
      const rememberedFocus = restoreFocus && contentFocus.get(id);
      if (rememberedFocus) {
        dialog.scrollTop = rememberedFocus.scrollTop;
        const link = content.querySelector('a[data-case="' + rememberedFocus.caseId + '"]');
        if (canFocus(link)) link.focus({ preventScroll: true });
      }
      if (!reducedMotion.matches && typeof content.animate === 'function') {
        entranceAnimation = content.animate(
          [{ opacity: 0.5, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 300, easing: 'cubic-bezier(.22,.72,.2,1)' }
        );
      }
      return true;
    } catch {
      if (request !== generation || !dialog.open || activeId !== id) return false;
      showStatus(id, true);
      return false;
    }
  }

  function open(id, opener) {
    if (!isKnownCase(id)) return Promise.resolve(false);
    if (typeof dialog.showModal !== 'function') return showCase(id, opener);
    historyReady = true;
    if (activeId && opener instanceof HTMLElement && dialog.contains(opener) && opener.dataset.case) {
      contentFocus.set(activeId, { caseId: opener.dataset.case, scrollTop: dialog.scrollTop });
    }
    if (caseFromHash(isKnownCase) !== id) {
      const state = history.state && typeof history.state === 'object' ? { ...history.state } : {};
      try {
        history.pushState({ ...state, studioCase: id, studioOpener: opener?.id || '' }, '', '#case-' + id);
      } catch {
        location.hash = 'case-' + id;
      }
    }
    return showCase(id, opener);
  }

  function syncHash() {
    historyReady = true;
    dismissing = false;
    const id = caseFromHash(isKnownCase);
    if (!id) {
      hideCase();
      return Promise.resolve(false);
    }
    const opener = history.state?.studioCase === id && history.state.studioOpener
      ? document.getElementById(history.state.studioOpener)
      : openers.get(id);
    return showCase(id, opener, true);
  }

  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('a[data-case]');
    if (!link || !isKnownCase(link.dataset.case) || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.hasAttribute('download') ||
        (link.target && link.target !== '_self')) return;
    event.preventDefault();
    void open(link.dataset.case, link);
  });

  closeButton.addEventListener('click', dismissCase);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    dismissCase();
  });
  dialog.addEventListener('close', () => {
    // A queued close event can arrive after another case has already opened.
    if (dialog.open || !activeId) return;
    const id = activeId;
    const alignStation = caseFromHash(isKnownCase) === id;
    if (alignStation) replaceWithStation(id);
    hideCase(alignStation);
  });
  dialog.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dismissCase();
  });
  content.addEventListener('error', (event) => {
    const media = event.target;
    if (media instanceof HTMLVideoElement) {
      const error = media.closest('[data-film]')?.querySelector('.film-error') ||
        media.closest('.case-recording')?.querySelector('.case-recording-error');
      if (error) error.hidden = false;
    } else if (media instanceof HTMLImageElement && media.closest('.case-screen')) {
      const error = media.closest('.case-media')?.querySelector('.case-gallery-error');
      if (error) error.hidden = false;
    }
  }, true);
  content.addEventListener('load', (event) => {
    if (!(event.target instanceof HTMLImageElement) || !event.target.closest('.case-screen')) return;
    const error = event.target.closest('.case-media')?.querySelector('.case-gallery-error');
    if (error) error.hidden = true;
  }, true);
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) cancelAnimations();
  });
  const handleHistory = () => {
    if (historyReady) void syncHash();
  };
  addEventListener('popstate', handleHistory);
  addEventListener('hashchange', handleHistory);

  const prefetch = () => {
    if (!navigator.connection?.saveData) void loadTemplates().catch(() => {});
  };
  document.addEventListener('pointerover', event => {
    const opener = event.target.closest('[data-case], [data-jump]');
    if (opener && CASE_IDS.has(opener.dataset.case || opener.dataset.jump)) prefetch();
  }, { passive: true });
  document.addEventListener('focusin', event => {
    const opener = event.target.closest('[data-case], [data-jump]');
    if (opener && CASE_IDS.has(opener.dataset.case || opener.dataset.jump)) prefetch();
  });
  return { open, syncHash, prefetch, isOpen: () => dialog.open };
}
