// The classic page and the studio render the same case templates.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let galleryCount = 0;
  const arrow = '<svg class="pager-arrow" aria-hidden="true" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h19m-7-7 7 7-7 7"/></svg>';
  let animation;
  function stopAnimation() {
    animation?.cancel();
    animation = undefined;
  }

  function moveSlide(media, step, focusChoice = false) {
    const choices = [...media.querySelectorAll('.case-choices [data-screen]')];
    if (choices.length < 2) return;
    const active = choices.findIndex(button => button.getAttribute('aria-pressed') === 'true');
    const next = choices[(active + choices.length + step) % choices.length];
    next.click();
    if (focusChoice) next.focus({ preventScroll: true });
  }

  class CasePager extends HTMLElement {
    connectedCallback() {
      if (this.childElementCount) return;
      const media = this.closest('.case-media');
      const tray = media.querySelector('.case-choices');
      const choices = [...tray.querySelectorAll('[data-screen]')];
      const count = choices.length;
      if (count < 2) return;
      this.setAttribute('role', 'group');
      this.setAttribute('aria-label', 'Листать галерею');
      this.innerHTML = `<button type="button" data-step="-1" aria-label="Предыдущий кадр">${arrow}</button>
        <button type="button" class="frame-picker" aria-expanded="false"><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="1.5" y="2" width="9" height="10" rx="1.5"/><path d="M13.5 5v8a1.5 1.5 0 0 1-1.5 1.5H5"/></svg><strong></strong><span></span></button>
        <button type="button" data-step="1" aria-label="Следующий кадр">${arrow}</button>`;
      const picker = this.querySelector('.frame-picker');
      tray.id = 'case-frames-' + ++galleryCount;
      tray.hidden = true;
      picker.setAttribute('aria-controls', tray.id);
      if (!media.querySelector('.case-caption')) picker.querySelector('span').setAttribute('aria-live', 'polite');
      this.showFrame(choices.find(button => button.getAttribute('aria-pressed') === 'true') || choices[0], choices);
      this.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (button === picker) {
          if (tray.hidden) {
            for (const choice of choices) {
              if (choice.querySelector('img')) continue;
              const thumbnail = new Image();
              thumbnail.alt = '';
              thumbnail.decoding = 'async';
              thumbnail.src = 'apple-media/' + choice.dataset.screen;
              const name = document.createElement('strong');
              name.textContent = choice.textContent.trim();
              choice.replaceChildren(thumbnail, name);
            }
            tray.hidden = false;
            picker.setAttribute('aria-expanded', 'true');
            tray.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
            tray.scrollIntoView({ block: 'nearest', behavior: 'instant' });
          } else this.closePicker();
        } else if (button?.hasAttribute('data-step')) moveSlide(media, Number(button.dataset.step));
      });
    }
    showFrame(button, choices) {
      const picker = this.querySelector('.frame-picker');
      const name = button.textContent.trim();
      const index = choices.indexOf(button) + 1;
      picker.querySelector('strong').textContent = name;
      picker.querySelector('span').textContent = index + ' / ' + choices.length;
      picker.setAttribute('aria-label', `Выбрать кадр. ${name}. Кадр ${index} из ${choices.length}`);
    }
    closePicker() {
      const picker = this.querySelector('.frame-picker');
      const tray = this.closest('.case-media').querySelector('.case-choices');
      if (tray.hidden) return;
      tray.hidden = true;
      picker.setAttribute('aria-expanded', 'false');
      picker.focus();
    }
  }
  customElements.define('case-pager', CasePager);

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const picker = document.querySelector('dialog[open] .frame-picker[aria-expanded="true"]');
    if (!picker) return;
    event.preventDefault();
    event.stopPropagation();
    picker.closest('case-pager').closePicker();
  }, true);

  document.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const control = event.target.closest?.('dialog[open] .case-choices button, dialog[open] case-pager button');
    if (!control || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    moveSlide(control.closest('.case-media'), event.key === 'ArrowLeft' ? -1 : 1,
      Boolean(control.closest('.case-choices')));
  });

  let swipe;
  document.addEventListener('pointerdown', event => {
    const image = event.target.closest?.('dialog[open] .case-screen img');
    swipe = event.pointerType === 'touch' && event.isPrimary && image
      ? { id: event.pointerId, media: image.closest('.case-media'), x: event.clientX, y: event.clientY } : null;
  }, { passive: true });
  document.addEventListener('pointercancel', () => { swipe = null; }, { passive: true });
  document.addEventListener('pointerup', event => {
    if (!swipe || swipe.id !== event.pointerId) return;
    const { media, x, y } = swipe;
    swipe = null;
    const distance = event.clientX - x;
    if (Math.abs(distance) > 44 && Math.abs(distance) > Math.abs(event.clientY - y) * 1.5) {
      moveSlide(media, distance < 0 ? 1 : -1);
    }
  }, { passive: true });

  document.addEventListener('click', event => {
    const button = event.target.closest?.('dialog[open] .case-choices [data-screen]');
    if (!button) return;
    const media = button.closest('.case-media');
    const pager = media.querySelector('case-pager');
    if (event.isTrusted) pager?.closePicker();
    if (button.getAttribute('aria-pressed') === 'true') return;
    const image = media.querySelector('.case-screen img');
    const video = media.querySelector('.case-tutorial');
    const tutorial = Boolean(video && button.hasAttribute('data-tutorial'));
    const choices = [...media.querySelectorAll('.case-choices [data-screen]')];
    for (const choice of choices) {
      choice.setAttribute('aria-pressed', String(choice === button));
    }
    pager?.showFrame(button, choices);
    for (const error of media.querySelectorAll('[role="status"]')) error.hidden = true;
    if (video) {
      video.pause();
      video.hidden = !tutorial;
      if (tutorial && video.error && !video.hasAttribute('data-case-video-managed')) video.load();
    }
    image.hidden = tutorial;
    const label = button.textContent.trim();
    if (!tutorial) {
      image.src = 'apple-media/' + button.dataset.screen;
      image.alt = label;
    }
    const caption = media.querySelector('.case-caption');
    if (caption) caption.textContent = button.dataset.caption || label;
    media.dispatchEvent(new Event('case:frame-changed'));
    stopAnimation();
    if (!reduced.matches && !tutorial && image.animate) {
      animation = image.animate([{ opacity: .45, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }],
        { duration: 210, easing: 'ease-out' });
    }
  });

  document.addEventListener('error', event => {
    const video = event.target;
    if (!(video instanceof HTMLVideoElement) || !video.matches('.case-tutorial:not([data-case-video-managed])') || video.hidden) return;
    const media = video.closest('.case-media');
    video.hidden = true;
    const image = media.querySelector('img');
    image.src = video.poster;
    image.alt = 'Чат с задачей и предпросмотр мини-приложения';
    image.hidden = false;
    media.querySelector('.tutorial-error').hidden = false;
  }, true);
  document.addEventListener('close', stopAnimation, true);
  reduced.addEventListener('change', () => { if (reduced.matches) stopAnimation(); });
})();
