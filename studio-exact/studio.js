import { clipPhoneDisplay, createDeviceHardware } from './studio-device-hardware.js?v=interior-audit-40';
import { createCourtyard } from './studio-courtyard.js?v=courtyard-43';
import { createWindowOptics } from './studio-window-optics.js?v=courtyard-43';
import { addStudioDepth, cullDarkLightContributions, indexExtrudedPanel, sortStudioOpaque } from './studio-rendering.js?v=studio-fps-46';
import { bakeFloorDaylight, bakeFloorOcclusionPair, bakeSurfaceOcclusion } from './studio-surface-occlusion.js?v=fast-start-1';
import { createDeskProps } from './studio-desk-props.js?v=interior-audit-39';
import { addOfficeDaylight, addWindowFill, captureOfficeReflections, loadOfficeReflection } from './studio-lighting.js?v=fast-start-1';
import { createOfficeSurfaces } from './studio-room-materials.js?v=boot-guard-2';
import {
  advanceStudioProgress, createStudioRoute, cursorLookAngles, sampleStudioRoute, studioCameraFov, DESK_ROUTE_END,
  GALLERY_ENTRY, GALLERY_OVERVIEW, GALLERY_STANDS, GALLERY_STAND_SIZE, GALLERY_TEXT_START, GALLERY_WALL, STUDIO_ARCH,
} from './studio-route.js?v=exhibits-6';
import { createStudioCases } from './studio-cases.js?v=exhibits-37';
import { bindContactKey, CONTACT_KEY_GROWTH, paintContactKey } from './studio-contact-key.js?v=case-send-2';
import {
  CONTACT_SURFACE, PORTRAIT_CONTACT_SURFACE, TEAM_SURFACE, galleryLinkTransform,
  paintContactWall, paintGallerySign, paintTeamPlate,
  PANEL_WIDTH, PANEL_HEIGHT,
} from './studio-gallery.js?v=service-projects-1';

const entryBoot = window.studioBoot;
await entryBoot?.stylesReady();
const body = document.body;
const experience = document.querySelector('.experience');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const chapterNav = document.querySelector('.chapter-nav');
const viewToggle = document.querySelector('.view-toggle');
const progressBar = chapterNav.querySelector('.route-progress');
const corridorSignLayer = document.querySelector('.corridor-signs');
const corridorSigns = [...document.querySelectorAll('.corridor-sign')];
const contactCopy = document.querySelector('.chapter-outro .chapter-copy');
const contactAction = contactCopy.querySelector('.contact-wall-action');
const contactSection = contactCopy.closest('.chapter-outro');
contactSection.addEventListener('pointerdown', event => {
  if (event.isPrimary && event.pointerType !== 'mouse' && !body.classList.contains('scene-ready')) {
    contactSection.toggleAttribute('data-drawing', true);
  }
}, { passive: true });
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
  contactSection.addEventListener(type, event => {
    if (event.isPrimary) contactSection.removeAttribute('data-drawing');
  });
}
const teamLink = contactCopy.querySelector('.wall-team-link');
if (teamLink) teamLink.style.display = 'none';
document.querySelectorAll('[data-jump="wall-team"]').forEach(link => link.remove());
const reelIndices = corridorSigns.flatMap((sign, index) => sign.hasAttribute('data-reel') ? [index] : []);
const headerLinks = new Map([...document.querySelectorAll('.header [data-jump]')].map(link => [link.dataset.jump, link]));
const routeButtons = [...chapterNav.querySelectorAll('[data-jump]')];
const stopStrip = chapterNav.querySelector('.route-stops');
let stopPositions = [];
let routePosition = 0;
let routeAutoScrollTarget;

function cancelRouteAutoScroll() {
  if (routeAutoScrollTarget === undefined) return;
  routeAutoScrollTarget = undefined;
  stopStrip.scrollTo({ left: stopStrip.scrollLeft, behavior: 'instant' });
}

function paintRouteProgress() {
  if (!stopPositions.length) return;
  let next = routeButtons.findIndex(button => chapterStops[button.dataset.jump] >= routePosition);
  if (next < 0) next = routeButtons.length - 1;
  const previous = Math.max(0, next - 1);
  const start = chapterStops[routeButtons[previous].dataset.jump];
  const end = chapterStops[routeButtons[next].dataset.jump];
  const mix = end === start ? 0 : Math.min(1, (routePosition - start) / (end - start));
  const edge = stopPositions[previous] + mix * (stopPositions[next] - stopPositions[previous]);
  progressBar.style.setProperty('--route-edge', `${edge - stopStrip.scrollLeft}px`);
  const percent = String(Math.round((previous + mix) * 100 / (routeButtons.length - 1)));
  if (progressBar.getAttribute('aria-valuenow') !== percent) progressBar.setAttribute('aria-valuenow', percent);
}

function revealRouteStop(button, behavior = motionPreference.matches ? 'instant' : 'smooth') {
  if (!button || !stopStrip.clientWidth) return;
  const inset = 8;
  const start = button.offsetLeft;
  const end = start + button.offsetWidth;
  const visibleStart = stopStrip.scrollLeft;
  const visibleEnd = visibleStart + stopStrip.clientWidth;
  let target = visibleStart;
  if (start < visibleStart + inset) target = start - inset;
  else if (end > visibleEnd - inset) target = end - stopStrip.clientWidth + inset;
  target = Math.max(0, Math.min(target, stopStrip.scrollWidth - stopStrip.clientWidth));
  if (Math.abs(target - visibleStart) > 1) {
    routeAutoScrollTarget = behavior === 'smooth' ? target : undefined;
    stopStrip.scrollTo({ left: target, behavior });
  } else if (routeAutoScrollTarget !== undefined &&
      (start < routeAutoScrollTarget - 1 || end > routeAutoScrollTarget + stopStrip.clientWidth + 1)) {
    // A newly active, already visible stop must not inherit a stale smooth-scroll destination.
    cancelRouteAutoScroll();
  }
}

function measureRouteStops() {
  cancelRouteAutoScroll();
  const track = progressBar.getBoundingClientRect();
  const origin = track.left - stopStrip.scrollLeft;
  stopPositions = routeButtons.map(button => {
    // The contact stop finishes the whole track, including the end padding of the scrollable strip.
    if (button.dataset.jump === 'contact') return Math.ceil(track.width) + stopStrip.scrollWidth - stopStrip.clientWidth;
    const marker = button.querySelector('.route-tick') || button;
    const bounds = marker.getBoundingClientRect();
    return bounds.left + bounds.width / 2 - origin;
  });
  if (body.classList.contains('scene-in-view')) {
    revealRouteStop(routeButtons.find(button => button.getAttribute('aria-current') === 'step'), 'instant');
  }
  paintRouteProgress();
}
stopStrip.addEventListener('scroll', () => {
  if (routeAutoScrollTarget !== undefined && Math.abs(stopStrip.scrollLeft - routeAutoScrollTarget) <= 1) {
    routeAutoScrollTarget = undefined;
  }
  paintRouteProgress();
}, { passive: true });
for (const type of ['pointerdown', 'wheel', 'keydown']) {
  stopStrip.addEventListener(type, cancelRouteAutoScroll, { passive: true });
}
if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(measureRouteStops);
  for (const element of [stopStrip, ...routeButtons]) observer.observe(element);
}
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const deskScrollShare = .66;
// The two phones share the front edge with the first laptop.
const deskLayout = {
  builder:       {x: -.65, z:  2.68, yaw: -.26},
  fitness:   {x: 1.15, z:  2.62, yaw: -.08},
  learning:   {x: 2.85, z:  2.20, yaw: .23},
  analytics:   {x: 4.12, z:  -.18, yaw: 1.53},
  knowledge: {x: 2.14, z: -2.46, yaw: 2.58},
  messenger: {x: -.47, z: -2.65, yaw: -3.10},
  community:     {x: -3.22,z: -2.02, yaw: -2.40},
  medical: {x: -3.42,z:  1.66, yaw: -1.02}
};
const projectDefinitions = chapters.filter(chapter => chapter.dataset.device).map((chapter, index) => ({
  id: chapter.dataset.chapter,
  kind: chapter.dataset.device,
  poster: chapter.dataset.poster,
  recording: chapter.dataset.recording,
  aspect: Number(chapter.dataset.aspect),
  name: chapter.dataset.shortName,
  number: String(index + 1).padStart(2, '0'),
  ...deskLayout[chapter.dataset.chapter],
  stop: Number((.14 + index * .10).toFixed(2))
}));
const deskStops = { overview: 0, ...Object.fromEntries(projectDefinitions.map(project => [project.id, project.stop * DESK_ROUTE_END])) };
const wallStops = Object.fromEntries(corridorSigns.map((sign, index) => [
  sign.dataset.case, GALLERY_STANDS[index].stop,
]));
const videoWallStart = (wallStops['offer-updates'] + wallStops['wall-video']) / 2;
const chapterStops = { ...deskStops, passage: GALLERY_OVERVIEW, ...wallStops, 'wall-team': 1, contact: 1 };
const sectionLinks = { services: 'offer-web', videos: 'wall-video' };
const deskCopyEnd = DESK_ROUTE_END * .90;
corridorSignLayer.style.setProperty('--panel-width', `${PANEL_WIDTH}px`);
corridorSignLayer.style.setProperty('--panel-height', `${PANEL_HEIGHT}px`);
let engine;
let engineCreation;
let cancelSceneStartup;
bindContactKey({
  element: contactAction,
  onPress: pressed => engine?.pressContact(pressed),
  onEngage: engaged => engine?.setContactKeyExpanded(engaged),
});
let starting;
let cancelStartupMedia;
let pendingJump;
let lastScrollFraction = 0;
// Keep an explicit destination while smooth scrolling; resize must not preserve
// an intermediate frame of that animation as the visitor's final position.
let navigationDestination;
const openFlat = new URLSearchParams(location.search).get('view') === 'flat';
const fastMobileEntry = () => innerWidth <= 760 || (innerWidth <= 1024 && matchMedia('(pointer: coarse)').matches);
let staticView = openFlat || motionPreference.matches || navigator.connection?.saveData === true || entryBoot?.mode === 'fallback';
let activeChapter = 'overview';
let activeHeader;
const caseViewer = createStudioCases({
  onOpen: suspendStudio,
  onClose(id, alignStation) {
    if (staticView) {
      if (!body.hasAttribute('data-single-stand')) showStatic();
      jumpTo(chapterFromHash(location.hash) || 'overview', 'instant');
    } else if (!staticView && !engine && !starting) {
      const requested = chapterFromHash(location.hash);
      pendingJump = Object.hasOwn(chapterStops, requested) ? requested : 'overview';
      void showScene();
    } else if (alignStation && engine) {
      jumpTo(id, 'instant');
    } else {
      updateJourney();
    }
  },
});

function sceneProgress(scrollProgress) {
  if (scrollProgress <= deskScrollShare) return scrollProgress / deskScrollShare * DESK_ROUTE_END;
  return DESK_ROUTE_END + (scrollProgress - deskScrollShare) / (1 - deskScrollShare) * (1 - DESK_ROUTE_END);
}

function scrollProgress(scenePosition) {
  if (scenePosition <= DESK_ROUTE_END) return scenePosition / DESK_ROUTE_END * deskScrollShare;
  return deskScrollShare + (scenePosition - DESK_ROUTE_END) / (1 - DESK_ROUTE_END) * (1 - deskScrollShare);
}

function highlightHeader(jump) {
  body.classList.toggle('route-hidden-by-header', ['offer-web', 'wall-video', 'wall-team', 'contact'].includes(jump));
  const current = headerLinks.get(jump);
  if (current === activeHeader) return;
  activeHeader?.removeAttribute('aria-current');
  current?.setAttribute('aria-current', 'location');
  activeHeader = current;
}

function updateJourney() {
  if (staticView) return;
  if (!engine) {
    const previewInView = body.classList.contains('is-loading') &&
      chapters[0].getBoundingClientRect().bottom > innerHeight * .55;
    body.classList.toggle('preview-in-view', previewInView);
    chapterNav.inert = !previewInView;
    return;
  }
  if (caseViewer.isOpen()) return;
  const bounds = experience.getBoundingClientRect();
  const inView = bounds.bottom > innerHeight * .6 && bounds.top < innerHeight * .6;
  const scroll = Math.max(0, Math.min(1, -bounds.top / Math.max(1, bounds.height - innerHeight)));
  if (inView) lastScrollFraction = scroll;
  if (navigationDestination !== undefined && Math.abs(scroll - navigationDestination) * Math.max(1, bounds.height - innerHeight) < 2) navigationDestination = undefined;
  engine.update(sceneProgress(scroll), inView);
}

// Only the opening pair shares this transition. Scrub both headings from the
// rendered camera position so a wheel reversal retraces the same wave.
const openingChapters = [document.querySelector('#chapter-overview'), document.querySelector('#chapter-builder')];
let openingTitlesPrepared = false;
let lastOpeningPhase = null;

function prepareOpeningTitle(heading) {
  heading.setAttribute('aria-label', heading.textContent.trim());
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const glyphCount = heading.textContent.replace(/\s/g, '').length;
  let index = 0;
  for (const node of nodes) {
    const line = document.createElement('span');
    line.setAttribute('aria-hidden', 'true');
    for (const token of node.data.split(/(\s+)/).filter(Boolean)) {
      if (!token.trim()) { line.append(token); continue; }
      const word = document.createElement('span');
      word.className = 'ripple-word';
      for (const letter of token) {
        const glyph = document.createElement('span');
        glyph.className = 'ripple-glyph';
        glyph.textContent = letter;
        glyph.style.setProperty('--lag', `${(.36 * index++ / (glyphCount - 1)).toFixed(3)}s`);
        word.append(glyph);
      }
      line.append(word);
    }
    node.replaceWith(line);
  }
}

function updateOpeningRipple(progress, inView) {
  const fraction = progress / deskStops.builder;
  const phase = inView && !motionPreference.matches && fraction > .06 && fraction < .94
    ? Math.round(fraction * 1000) : null;
  if (phase === lastOpeningPhase) return;
  lastOpeningPhase = phase;
  if (phase === null) {
    body.classList.remove('opening-ripple');
    return;
  }
  if (!openingTitlesPrepared) {
    openingChapters.forEach(chapter => prepareOpeningTitle(chapter.querySelector('h1, h2')));
    openingTitlesPrepared = true;
  }
  const clamp = n => Math.max(0, Math.min(1, n));
  openingChapters.forEach((chapter, i) => {
    const time = clamp((fraction - (i ? .44 : .06)) / (i ? .50 : .49));
    chapter.style.setProperty('--ripple-time', `${-time}s`);
    const ink = clamp(i ? (time - .15) / .85 : 1 - time / .8);
    chapter.style.setProperty('--ripple-ink', String(ink * ink * (3 - 2 * ink)));
  });
  body.classList.add('opening-ripple');
}

function showChapter(value, inView) {
  updateOpeningRipple(value, inView);
  const previousChapter = body.dataset.sceneChapter;
  if (value >= GALLERY_TEXT_START) activeChapter = 'contact';
  else if (value > deskCopyEnd) activeChapter = 'passage';
  else activeChapter = Object.keys(deskStops).reduce((nearest, key) =>
    Math.abs(value - deskStops[key]) < Math.abs(value - deskStops[nearest]) ? key : nearest, 'overview');
  if (previousChapter !== activeChapter || inView !== body.classList.contains('scene-in-view')) {
    body.classList.toggle('scene-in-view', inView);
    body.dataset.sceneChapter = activeChapter;
    body.classList.toggle('is-project', Object.hasOwn(deskLayout, activeChapter));
    chapters.forEach(chapter => {
      const current = chapter.dataset.chapter === activeChapter;
      chapter.dataset.current = String(current);
      chapter.inert = !current || !inView;
    });
    chapterNav.inert = !inView;
    const active = routeButtons.find(button => button.dataset.jump === activeChapter);
    routeButtons.forEach(button => {
      if (button === active) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    if (active && inView) revealRouteStop(active);
  }
  const header = activeChapter === 'passage' ? (value >= videoWallStart ? 'wall-video' : 'offer-web')
    : activeChapter === 'contact' ? (chapterFromHash(location.hash) === 'wall-team' ? 'wall-team' : 'contact') : 'builder';
  highlightHeader(header);
}

function jumpTo(chapter, behavior = motionPreference.matches ? 'instant' : 'smooth') {
  if (!Object.hasOwn(chapterStops, chapter)) return;
  if (staticView && desktopFlat) return;
  engine?.centerGaze();
  if (staticView || !engine) {
    if (!staticView) pendingJump = chapter;
    const destination = chapter === 'wall-team' ? teamLink : Object.hasOwn(wallStops, chapter)
      ? document.getElementById(chapter)
      : document.querySelector(`[data-chapter="${chapter}"]`);
    if (staticView) {
      const selected = destination?.closest('.chapter');
      if (!selected) return;
      activeChapter = selected.dataset.chapter;
      chapters.forEach(item => {
        item.dataset.current = String(item === selected);
        item.inert = item !== selected;
      });
      body.classList.toggle('is-project', Object.hasOwn(deskLayout, activeChapter));
      const stop = routeButtons.find(button => button.dataset.jump === activeChapter);
      routeButtons.forEach(button => {
        if (button === stop) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      });
      routePosition = chapterStops[chapter];
      if (stop) revealRouteStop(stop, 'instant');
      paintRouteProgress();
      highlightHeader(chapter === 'wall-team' || chapter === 'contact' ? chapter :
        activeChapter !== 'passage' ? 'builder' : chapterStops[chapter] >= videoWallStart ? 'wall-video' : 'offer-web');
      destination.scrollIntoView({ behavior: 'instant', block: 'start' });
    } else destination?.scrollIntoView({ behavior, block: 'start' });
    return;
  }
  navigationDestination = scrollProgress(chapterStops[chapter]);
  const y = scrollY + experience.getBoundingClientRect().top + (experience.offsetHeight - innerHeight) * navigationDestination;
  window.scrollTo({top:y, behavior});
  if (behavior === 'instant') updateJourney();
}

function suspendStudio() {
  cancelStartupMedia?.();
  engine?.suspend();
}

let desktopFlat;
let desktopFlatLoading;
let desktopFlatVersion = 0;
let switchingView = false;
let portfolioViewQueue = Promise.resolve();
let desktopFlatAssets;
function prepareDesktopFlat() {
  if (desktopFlatAssets) return desktopFlatAssets;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./desktop-flat.css?v=studio-desk-4', document.baseURI).href;
  const styled = new Promise((resolve, reject) => {
    css.onload = resolve;
    css.onerror = reject;
  });
  document.head.appendChild(css);
  desktopFlatAssets = Promise.all([
    import(new URL('./desktop-flat.js?v=studio-desk-4', document.baseURI).href), styled,
  ]).then(([module]) => module).catch(error => {
    css.remove();
    desktopFlatAssets = undefined;
    throw error;
  });
  return desktopFlatAssets;
}
function prepareStudio() {
  return engine ? Promise.resolve(engine) : engineCreation ||= createStudio().then(created => {
    engine = created;
    if (!body.classList.contains('is-loading')) created.suspend();
    return created;
  }).catch(error => { engineCreation = undefined; throw error; });
}
function loadRenderer() {
  const file = typeof STUDIO_RUNTIME === 'string' ? STUDIO_RUNTIME : './studio-vendor/runtime.js';
  return import(new URL(file, document.baseURI).href);
}
async function enterSceneWithTransition() {
  // Start the 3D route immediately; load high-resolution scene details afterward.
  await switchPortfolioView(() => showScene(), false);
}
async function switchPortfolioView(changeView, useTransition = true) {
  const operation = portfolioViewQueue.then(async () => {
    switchingView = true;
    try {
      if (!useTransition || !document.startViewTransition || motionPreference.matches) {
        await changeView();
        return;
      }
      // Keep slow scene startup outside the browser's DOM-update timeout. The
      // view changes synchronously, then the scene finishes in the background.
      let updateCompletion = Promise.resolve();
      const transition = document.startViewTransition(() => {
        try { updateCompletion = Promise.resolve(changeView()); }
        catch (error) { updateCompletion = Promise.reject(error); }
      });
      await transition.finished.catch(() => {});
      await updateCompletion;
    } finally { switchingView = false; }
  });
  portfolioViewQueue = operation.catch(() => {});
  await operation;
}
function showStatic() {
  navigationDestination = undefined;
  cancelSceneStartup?.();
  updateOpeningRipple(0, false);
  staticView = true;
  suspendStudio();
  engine?.resetPosition();
  body.classList.remove('scene-ready', 'scene-in-view', 'is-loading', 'scene-starting', 'preview-in-view');
  delete body.dataset.sceneChapter;
  corridorSigns.forEach(sign => {
    sign.id = sign.dataset.case;
    sign.hidden = false;
  });
  contactAction.hidden = false;
  teamLink.id = 'wall-team';
  teamLink.hidden = false;
  body.classList.add('is-static');
  body.toggleAttribute('data-single-stand', true);
  chapterNav.inert = false;
  jumpTo(activeChapter, 'instant');
  viewToggle.hidden = false;
  viewToggle.setAttribute('aria-pressed', 'true');
  viewToggle.querySelector('.view-toggle-label').textContent = 'Включить 3D';
  if (innerWidth > 760 && !matchMedia('(pointer: coarse) and (max-width: 1024px)').matches && !desktopFlatLoading) {
    const version = ++desktopFlatVersion;
    desktopFlatLoading = prepareDesktopFlat().then(module => {
      if (version !== desktopFlatVersion || !staticView) return;
      desktopFlat = module.mountDesktopFlat(() => {
        pendingJump = 'overview';
        return enterSceneWithTransition();
      });
    }).catch(error => {
      document.documentElement.classList.remove('flat-start');
      console.warn('Desktop catalogue could not start.', error);
      desktopFlatLoading = undefined;
    });
  }
}

async function showScene() {
  desktopFlatVersion++;
  if (starting) return starting;
  const entryButton = document.querySelector('.d-return-studio') || viewToggle;
  const entryLabel = entryButton === viewToggle ? viewToggle.querySelector('.view-toggle-label') : entryButton.lastChild;
  const entryLabelBefore = entryLabel?.textContent;
  entryButton.disabled = true;
  entryButton.setAttribute('aria-busy', 'true');
  if (entryLabel) entryLabel.textContent = 'Открываем 3D…';
  let cancel;
  const cancelled = new Promise(resolve => { cancel = () => { pendingJump = undefined; resolve(undefined); }; });
  cancelSceneStartup = cancel;
  starting = (async () => {
    try {
      body.classList.add('is-loading','scene-starting');
      viewToggle.hidden = false;
      viewToggle.setAttribute('aria-pressed', 'false');
      // Let the busy label paint. Keep the ordinary page in place until the
      // first live WebGL frame is ready, then reveal that frame directly.
      if (staticView && !engine) await new Promise(resolve => requestAnimationFrame(resolve));
      if (!body.classList.contains('is-loading')) return;
      const creation = prepareStudio();
      const created = await Promise.race([creation, cancelled]);
      if (!created) return;
      if (!body.classList.contains('is-loading')) {
        engine.suspend();
        return;
      }
      // Keep the portfolio visible until the full studio materials are ready.
      if (!fastMobileEntry()) {
        const ready = await Promise.race([created.startDetails().then(() => true), cancelled]);
        if (!ready) return;
      }
      document.documentElement.classList.remove('flat-start');
      desktopFlat?.unmount();
      desktopFlat = undefined;
      desktopFlatLoading = undefined;

      // Preserve the viewed chapter or section when the scroll route expands.
      const readingLine = innerHeight * .55;
      const deskBottom = experience.getBoundingClientRect().bottom;
      const current = chapters.find(chapter => chapter.getBoundingClientRect().bottom > readingLine);
      staticView = false;
      // Deep-link stops in 3D are route positions, not positions in document flow.
      corridorSigns.forEach(sign => sign.removeAttribute('id'));
      teamLink.removeAttribute('id');
      body.classList.remove('is-static', 'is-loading', 'preview-in-view');
      body.removeAttribute('data-single-stand');
      body.classList.add('scene-ready');
      engine.resize();
      viewToggle.hidden = false;
      viewToggle.setAttribute('aria-pressed', 'false');
      viewToggle.querySelector('.view-toggle-label').textContent = 'Без движения';
      if (pendingJump) {
        jumpTo(pendingJump, 'instant');
        pendingJump = undefined;
      } else if (deskBottom <= readingLine) {
        const shift = experience.getBoundingClientRect().bottom - deskBottom;
        window.scrollTo({ top: scrollY + shift, behavior: 'instant' });
      } else if (current && current !== chapters[0]) {
        jumpTo(current.dataset.chapter, 'instant');
      }
      updateJourney();
      const stage = experience.getBoundingClientRect();
      if (switchingView) engine.renderNow();
      if (stage.bottom > innerHeight * .6 && stage.top < innerHeight * .6) {
        const rendered = await Promise.race([engine.firstFrame.then(() => true), cancelled]);
        if (!rendered) return;
      }
      engine.renderNow();
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (entryBoot?.active) body.classList.remove('scene-starting');
      entryBoot?.finish('scene');
      performance.mark('studio-scene-ready');
      const startDetails = () => { void engine?.startDetails().catch(error => console.warn('Studio details could not finish loading.', error)); };
      if (fastMobileEntry()) {
        if ('requestIdleCallback' in window) requestIdleCallback(startDetails, { timeout: 900 });
        else setTimeout(startDetails, 250);
      }

      if (body.classList.contains('scene-starting')) {
        requestAnimationFrame(() => body.classList.remove('scene-starting'));
      }
    } catch (error) {
      if (entryBoot?.active) {
        engine?.suspend();
        body.classList.remove('scene-ready', 'is-loading', 'scene-starting');
        entryBoot.fail(error);
        return;
      }
      console.warn('Studio could not start.', error);
      showStatic();
      jumpTo(chapterFromHash(location.hash) || 'overview', 'instant');
    } finally {
      if (entryButton.isConnected) {
        entryButton.disabled = false;
        entryButton.removeAttribute('aria-busy');
        if (entryLabel && (entryButton !== viewToggle || staticView)) entryLabel.textContent = entryLabelBefore;
      }
      cancelStartupMedia = undefined;
      if (cancelSceneStartup === cancel) cancelSceneStartup = undefined;
      starting = undefined;
    }
  })();
  return starting;
}

document.querySelectorAll('[data-jump]').forEach(control => {
  control.addEventListener('click', event => {
    if (control.closest('.d-original-hero')) return;
    event.preventDefault();
    const mobileMenu = control.closest('.mobile-nav');
    if (mobileMenu) mobileMenu.open = false;
    if (control.dataset.jump === 'wall-team') {
      highlightHeader('wall-team');
      void caseViewer.open('wall-team', control);
      return;
    }
    if (starting && !engine && Object.hasOwn(deskLayout, control.dataset.jump)) {
      void caseViewer.open(control.dataset.jump, control);
      return;
    }
    const jump = control.dataset.jump;
    const hash = jump === 'overview' ? '#studio' : Object.hasOwn(wallStops, jump) || jump === 'wall-team' ? `#${jump}` : `#chapter-${jump}`;
    try { history.replaceState(null, '', hash); } catch {}
    jumpTo(jump);
  });
});
const mobileNav = document.querySelector('.mobile-nav');
document.addEventListener('pointerdown', event => {
  if (mobileNav?.open && !mobileNav.contains(event.target)) mobileNav.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mobileNav?.open) {
    mobileNav.open = false;
    mobileNav.querySelector('summary')?.focus();
  }
});
function primeFlat() {
  if (!staticView && !fastMobileEntry()) void prepareDesktopFlat().catch(() => {});
}
viewToggle.addEventListener('pointerenter', primeFlat);
viewToggle.addEventListener('focus', primeFlat);
viewToggle.addEventListener('click', async () => {
  if (staticView) {
    pendingJump = activeChapter;
    await enterSceneWithTransition();
  } else {
    if (fastMobileEntry() && new URLSearchParams(location.search).has('phoneDialog')) {
      window.parent.postMessage({ type: 'portfolio:close-studio' }, location.origin);
      return;
    }
    if (fastMobileEntry() && window === window.top) {
      location.assign('../?view=flat' + location.hash);
      return;
    }
    const chapter = activeChapter;
    viewToggle.disabled = true;
    viewToggle.setAttribute('aria-busy', 'true');
    try {
      if (innerWidth > 760) {
        const module = await prepareDesktopFlat();
        await module.prepareFlatView();
      }
    await switchPortfolioView(async () => {
      showStatic();
      jumpTo(chapter, 'instant');
      await desktopFlatLoading;
    });
    } finally {
      viewToggle.disabled = false;
      viewToggle.removeAttribute('aria-busy');
    }
  }
});
motionPreference.addEventListener('change', event => {
  if (event.matches) {
    const chapter = activeChapter;
    showStatic();
    jumpTo(chapter, 'instant');
  }
});
window.addEventListener('scroll', updateJourney, {passive:true});
for (const input of ['wheel', 'touchstart', 'pointerdown']) {
  window.addEventListener(input, () => { navigationDestination = undefined; }, { passive: true });
}
window.addEventListener('keydown', event => {
  if (['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key)
    && !event.target.closest?.('input,textarea,select,[contenteditable="true"]')) navigationDestination = undefined;
});
window.addEventListener('resize', () => {
  if (!staticView) engine?.resize();
  if (engine && !staticView && !caseViewer.isOpen() && body.classList.contains('scene-in-view')) {
    const start = scrollY + experience.getBoundingClientRect().top;
    const fraction = navigationDestination ?? lastScrollFraction;
    window.scrollTo({ top: start + fraction * (experience.offsetHeight - innerHeight), behavior: 'instant' });
  }
  updateJourney();
}, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspendStudio();
  else updateJourney();
});
function chapterFromHash(hash) {
  const id = hash.slice(1).replace(/^(?:chapter-|case-)/, '');
  if (id === 'studio') return 'overview';
  return sectionLinks[id] ?? id;
}

window.addEventListener('hashchange', event => {
  if (location.hash.startsWith('#case-') || new URL(event.oldURL).hash.startsWith('#case-')) return;
  jumpTo(chapterFromHash(location.hash), 'instant');
});

async function startJourney() {
  const requestedHash = location.hash;
  const requested = chapterFromHash(requestedHash);
  if (!staticView && Object.hasOwn(chapterStops, requested)) pendingJump = requested;
  if (requestedHash.startsWith('#case-')) {
    await caseViewer.syncHash();
    // A direct case visit needs the player first. Start the room when the dialog closes.
    if (caseViewer.isOpen()) {
      await revealInitialContent('dialog', document.querySelector('.case-dialog[open]'));
      return;
    }
  }
  if (staticView) {
    showStatic();
    await desktopFlatLoading;
  }
  else await showScene();
  if (location.hash !== requestedHash || caseViewer.isOpen()) return;
  if (Object.hasOwn(chapterStops, requested)) {
    jumpTo(requested, 'instant');
    if (!staticView) {
      const initialHash = location.hash;
      let interacted = false;
      for (const type of ['pointerdown', 'wheel', 'keydown']) {
        addEventListener(type, () => { interacted = true; }, { once: true, passive: true });
      }
      const alignChapter = () => {
        if (interacted) return;
        if (location.hash === initialHash && !caseViewer.isOpen()) jumpTo(requested, 'instant');
      };
      if (document.readyState === 'complete') alignChapter();
      else addEventListener('load', alignChapter, {once:true});
    }
  }
  caseViewer.syncHash();
  if (staticView) {
    const target = chapters.find(chapter => chapter.dataset.chapter === requested) || chapters[0];
    await revealInitialContent('static', target, () => jumpTo(requested || 'overview', 'instant'));

  }
}

async function revealInitialContent(mode, target, align) {
  if (!entryBoot?.active) return;
  entryBoot.advance(62);
  const media = target?.dataset.chapter === 'overview' ? null : [...(target?.querySelectorAll(
    '.fallback-screen img, .case-screen img, .case-proof-screen img, .case-screen video, .case-tutorial, .case-recording video') || [])]
    .find(element => !element.hidden && !element.closest('[hidden]') && element.getClientRects().length);
  const assets = [document.fonts?.ready, desktopFlat?.ready];
  if (media instanceof HTMLImageElement) {
    media.loading = 'eager';
    media.fetchPriority = 'high';
    assets.push(media.decode());
  } else if (media instanceof HTMLVideoElement) {
    // Gallery image slots may be hidden and have no src while a tutorial is
    // active. Its decoded poster (or an actual video frame) is the first view.
    assets.push(new Promise(resolve => {
      const done = () => {
        media.removeEventListener('loadeddata', done);
        media.removeEventListener('error', done);
        removeEventListener('studio:revealed', done);
        resolve();
      };
      if (media.readyState >= 2 || media.error) return done();
      media.addEventListener('loadeddata', done, { once: true });
      media.addEventListener('error', done, { once: true });
      addEventListener('studio:revealed', done, { once: true });
      if (media.poster) {
        const poster = new Image();
        poster.src = media.poster;
        poster.decode().then(done, done);
      }
    }));
  }
  await Promise.race([Promise.allSettled(assets), new Promise(resolve => setTimeout(resolve, 1400))]);
  if (!entryBoot.active) return;
  entryBoot.advance(93);
  align?.();
  await new Promise(resolve => requestAnimationFrame(() => { entryBoot.finish(mode); resolve(); }));
}
await startJourney();

async function createStudio() {
  const mobileBootProfile = fastMobileEntry();
  const yieldToPage = () => new Promise(resolve => setTimeout(resolve, 0));
  const [{ THREE, RoundedBoxGeometry, RoomEnvironment }, { buildStudioRoom }, { batchStaticMeshes }] = await Promise.all([
    loadRenderer(),
    import('./studio-room.js?v=boot-guard-2'),
    import('./studio-batching.js?v=fast-start-1'),
  ]);
  entryBoot?.advance(42);
  const canvas = document.querySelector('#studio-canvas');
  const renderer = new THREE.WebGLRenderer({canvas, antialias:!mobileBootProfile, alpha:false, powerPreference:'high-performance'});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0xf3f6fa);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf3f6fa);
  scene.fog = new THREE.Fog(0xedece7, 42, 78);
  const deskFov = studioCameraFov(0, 1);
  // The route stays well clear of the exhibits. A tighter near plane keeps
  // millimetre-scale layers distinct on distant plates and laptop panels.
  const camera = new THREE.PerspectiveCamera(deskFov, innerWidth / innerHeight, .18, 65);
  let textureMotionUntil = 0;
  let textureUploadQueue = Promise.resolve();
  let preparedTextures = 0;
  // Install one scan at a time, after camera motion settles. Upload immediately
  // so the next visible draw never has to upload all completed scans together.
  const installTexture = install => {
    const next = textureUploadQueue.then(() => new Promise((resolve, reject) => {
      const attempt = () => {
        if (performance.now() < textureMotionUntil) {
          setTimeout(attempt, 120);
          return;
        }
        requestAnimationFrame(() => {
          if (performance.now() < textureMotionUntil) { attempt(); return; }
          try { renderer.initTexture(install()); entryBoot?.advance(Math.min(93, 77 + ++preparedTextures)); requestFrame(); resolve(); }
          catch (error) { reject(error); }
        });
      };
      setTimeout(attempt, 0);
    }));
    textureUploadQueue = next.catch(() => {});
    return next;
  };
  const officeSurfaces = createOfficeSurfaces(THREE, textureCanvas, renderer.capabilities.getMaxAnisotropy(), { installTexture });
  const reflection = loadOfficeReflection(THREE, innerWidth <= 760);
  entryBoot?.advance(45);
  // Queue uploads of the room scans before building the geometry. The GPU
  // can prepare mipmaps while the main thread builds the devices and room.
  for (const kind of ['stone', 'plaster', 'oak', 'oakFloor', 'fabric']) {
    const surface = officeSurfaces.maps[kind];
    for (const map of [surface.color, surface.normal, surface.roughness]) {
      if (map) renderer.initTexture(map);
    }
  }
  await yieldToPage();
  const materials = {
    porcelain: new THREE.MeshPhysicalMaterial({color:0xfcfdff, roughness:.39, metalness:0, clearcoat:.18, clearcoatRoughness:.35}),
    white: new THREE.MeshStandardMaterial({color:0xf7f9fc, roughness:.42}),
    silver: new THREE.MeshPhysicalMaterial({color:0xb9bfc3, metalness:.90, roughness:.35, anisotropy:.67,anisotropyRotation:Math.PI/2,clearcoat:.12,clearcoatRoughness:.32}),
    rim: new THREE.MeshStandardMaterial({color:0x8e99a8, metalness:.92, roughness:.23}),
    bezel: new THREE.MeshStandardMaterial({color:0x111824, roughness:.3, metalness:.25}),
    key: new THREE.MeshStandardMaterial({color:0x202731, metalness:.08, roughness:.54}),
    paleBlue: new THREE.MeshStandardMaterial({color:0xd3e2f5, roughness:.48}),
  };

  const hemi = new THREE.HemisphereLight(0xe7eff7, 0xa59c8c, .52);
  scene.add(hemi);
  addOfficeDaylight(THREE, scene, innerWidth <= 760);
  const blueFill = new THREE.DirectionalLight(0xe1eaf0, .16);
  blueFill.position.set(5,5,-5);
  scene.add(blueFill);

  function mesh(geometry, material, parent = scene, position = [0,0,0]) {
    // Catch small hardware created by secondary modules too. Optical glass,
    // emissive objects, printed maps and product screens retain their own finish.
    for (const surface of Array.isArray(material) ? material : [material]) {
      if (surface?.isMeshStandardMaterial && !surface.map && !surface.bumpMap &&
          !surface.transparent && surface.roughness >= .25) {
        officeSurfaces.finish(surface, surface.metalness > .35 ? 'metal' : 'ceramic',
          { world: false, albedo: false, bump: .0006 });
      }
    }
    const object = new THREE.Mesh(geometry,material);
    object.position.set(...position);
    parent.add(object);
    return object;
  }
  // The six laptops share their housing profiles. Keep one immutable buffer
  // per physical shape, including the original geometry used for picking.
  const shapes = new Map();
  function sharedGeometry(key, build) {
    if (!shapes.has(key)) shapes.set(key, build());
    return shapes.get(key);
  }
  function box(width,height,depth,radius,material,parent,position,detail=2) {
    const segments = Math.min(width, height, depth) < .065 ? 1 : detail;
    const geometry = sharedGeometry(`box/${width}/${height}/${depth}/${radius}/${segments}`,
      () => new RoundedBoxGeometry(width,height,depth,segments,radius));
    const object = mesh(geometry,material,parent,position);
    object.castShadow = true;
    object.receiveShadow = true;
    return object;
  }
  function roundedShape(width,height,radius) {
    const shape = new THREE.Shape();
    const x = -width/2, y = -height/2, r = Math.min(radius,width/2,height/2);
    shape.moveTo(x+r,y);
    shape.lineTo(x+width-r,y); shape.quadraticCurveTo(x+width,y,x+width,y+r);
    shape.lineTo(x+width,y+height-r); shape.quadraticCurveTo(x+width,y+height,x+width-r,y+height);
    shape.lineTo(x+r,y+height); shape.quadraticCurveTo(x,y+height,x,y+height-r);
    shape.lineTo(x,y+r); shape.quadraticCurveTo(x,y,x+r,y);
    return shape;
  }
  function roundedPlane(width,height,radius) {
    return sharedGeometry(`face/${width}/${height}/${radius}`, () => {
      const geometry = new THREE.ShapeGeometry(roundedShape(width,height,radius),16);
      const positions = geometry.attributes.position;
      const uv = geometry.attributes.uv;
      for (let i=0;i<positions.count;i++) uv.setXY(i,positions.getX(i)/width+.5,positions.getY(i)/height+.5);
      return geometry;
    });
  }
  function solidPanel(width,height,depth,radius,material,parent,position,bevel=.003) {
    const geometry = sharedGeometry(`panel/${width}/${height}/${depth}/${radius}/${bevel}`, () => {
      const panel = new THREE.ExtrudeGeometry(roundedShape(width, height, radius), {
        depth, steps: 1, curveSegments: 9, bevelEnabled: true, bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel,
      });
      return indexExtrudedPanel(THREE, panel.translate(0,0,-depth/2));
    });
    const object=mesh(geometry,material,parent,position);
    object.castShadow=true;object.receiveShadow=true;
    return object;
  }
  function textureCanvas(width,height,draw) {
    const surface = document.createElement('canvas'); surface.width=width; surface.height=height;
    draw(surface.getContext('2d'),width,height);
    const texture = new THREE.CanvasTexture(surface);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  // Share one small set of material maps across architecture, furniture and devices.
  const ceramicSurface = officeSurfaces.maps.ceramic.height;
  const metalSurface = officeSurfaces.maps.metal.height;
  for (const [name, kind, tile, bump, albedo] of [
    ['porcelain', 'stone', [2.8, 2.8], .009, true],
    ['white', 'ceramic', [.5, .5], .0015, false],
    ['silver', 'metal', [.55, .55], .0008, false],
    ['rim', 'metal', [.3, .3], .0005, false],
    ['bezel', 'ceramic', [.3, .3], .0004, false],
    ['key', 'ceramic', [.15, .15], .0007, false],
    ['paleBlue', 'ceramic', [.3, .3], .002, false],
  ]) officeSurfaces.finish(materials[name], kind, { tile, bump, albedo });
  function textPlane(text,width,height,size,color,parent,position,weight=450) {
    const texture = textureCanvas(1536,256,(context,w,h) => {
      context.fillStyle = color;
      context.font = `${weight} ${size}px "Golos Text Variable", sans-serif`;
      context.textBaseline = 'middle'; context.textAlign = 'center';
      context.fillText(text,w/2,h/2);
    });
    return mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false}),parent,position);
  }
  const softShadow = textureCanvas(256,256,(context,w,h) => {
    const gradient = context.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.5);
    gradient.addColorStop(0,'rgba(29,37,31,.27)');gradient.addColorStop(.45,'rgba(29,37,31,.12)');gradient.addColorStop(1,'rgba(29,37,31,0)');
    context.fillStyle=gradient;context.fillRect(0,0,w,h);
  });
  function contactShadow(parent,width,depth,position,opacity=.65) {
    const shadow = mesh(new THREE.PlaneGeometry(width,depth),new THREE.MeshBasicMaterial({map:softShadow,transparent:true,opacity,depthWrite:false,toneMapped:false}),parent,position);
    shadow.rotation.x = -Math.PI/2;
    return shadow;
  }

  const tableStretch = 1.42;
  const fontsPending = document.fonts.status !== 'loaded';
  const galleryPreviews = new Map();
  const standTextures = corridorSigns.map((sign, index) => {
    const texture = textureCanvas(PANEL_WIDTH * 2, PANEL_HEIGHT * 2, (context, width, height) =>
      paintGallerySign(context, width, height, sign, GALLERY_STANDS[index].side));
    texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    return texture;
  });
  const galleryPreviewFiles={web:'portfolio-community.webp',teams:'portfolio-analytics.webp',ai:'portfolio-knowledge.webp',updates:'lumi-dashboard.webp'};
  const galleryPreviewsReady=Promise.all(corridorSigns.map(async(sign,index)=>{
    const file=galleryPreviewFiles[sign.dataset.art];if(!file)return;
    try {
      const preview=await new THREE.ImageLoader().loadAsync('apple-media/'+file);
      galleryPreviews.set(index,preview);
      const texture=standTextures[index],canvas=texture.image;
      paintGallerySign(canvas.getContext('2d'),canvas.width,canvas.height,sign,GALLERY_STANDS[index].side,preview);
      texture.needsUpdate=true;
    } catch(error) {console.warn('Gallery preview unavailable:',sign.dataset.art,error);}
  }));
  const contactTextures = new Map();
  const drawingTools = new Map();
  let drawingLayer, contactPen, contactAssembly, assemblyStartedAt;
  const keyTextures = new Map();
  const keyLabel = contactAction.querySelector('.contact-action-label').textContent.trim();
  function contactTextureFor(layout) {
    if (contactTextures.has(layout)) return contactTextures.get(layout);
    const texture = textureCanvas(layout.width, layout.height, (context, width, height) =>
      paintContactWall(context, width, height, contactCopy, layout));
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    contactTextures.set(layout, texture);
    const key = textureCanvas(layout.button.width, layout.button.height, (ctx, w, h) =>
      paintContactKey(ctx, w, h, keyLabel, layout));
    key.anisotropy = texture.anisotropy;
    keyTextures.set(layout, key);
    return texture;
  }
  const teamTexture = textureCanvas(TEAM_SURFACE.width, TEAM_SURFACE.height, (context, width, height) =>
    paintTeamPlate(context, width, height, teamLink.querySelector('.team-label').textContent));
  teamTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const { standFaces, reelScreens, contactPanel, contactFace, teamFace, contactKey, contactKeyFace, layoutStands, updateStandPoses,
    layoutContact: layoutHardware, setContactKeyExpansion: expandContactKey, windowTextureReady, studioFloor } = buildStudioRoom({
    THREE, scene, mesh, box, textureCanvas, roundedPlane, solidPanel, contactShadow, standTextures,
    maxAnisotropy: renderer.capabilities.getMaxAnisotropy(), officeSurfaces, batchStaticMeshes,
    contactTexture: contactTextureFor(CONTACT_SURFACE), teamTexture, reelIndices,
  });
  await yieldToPage();
  const reelStations = reelIndices.map(index => {
    const { reel, reelPoster, case: id } = corridorSigns[index].dataset;
    return { screen: reelScreens.get(index), videoFile: reel, reelPoster, stop: wallStops[id] };
  });
  // The long oval retains the ceramic edge profile and rests on two sculpted supports.
  const table = new THREE.Group();scene.add(table);
  const tableScale=1.27;
  const topSection=new THREE.Path();
  topSection.moveTo(0,-.085);topSection.lineTo(2.99,-.085);
  topSection.bezierCurveTo(3.065,-.085,3.12,-.05,3.12,0);
  topSection.bezierCurveTo(3.12,.05,3.065,.085,2.99,.085);topSection.lineTo(0,.085);
  const topProfile=topSection.getPoints(20).map(point=>new THREE.Vector2(point.x*tableScale,point.y));
  const tableStone = officeSurfaces.finish(materials.porcelain.clone(), 'stone', { tile: [12, 12], normal: .27 });
  addWindowFill(THREE, tableStone, studioFloor.windowOpening, .92);
  tableStone.roughness = .57;
  tableStone.clearcoat = .22;
  tableStone.clearcoatRoughness = .38;
  const tabletop=mesh(new THREE.LatheGeometry(topProfile,160),tableStone,table,[0,1.40,0]);tabletop.castShadow=true;tabletop.receiveShadow=true;
  tabletop.name = 'Oval tabletop';
  tabletop.scale.x = tableStretch;
  const baseSection=new THREE.Path();
  baseSection.moveTo(0,0);baseSection.lineTo(1.12,0);
  baseSection.bezierCurveTo(1.18,0,1.21,.035,1.20,.10);
  baseSection.bezierCurveTo(1.19,.22,.72,.54,.70,.88);
  baseSection.bezierCurveTo(.69,1.08,.76,1.26,.93,1.30);baseSection.lineTo(0,1.30);
  const baseGeometry = new THREE.LatheGeometry(baseSection.getPoints(20), 100);
  const trimGeometry = new THREE.TorusGeometry(1.183, .012, 8, 100);
  const pedestalCenters = [-2.02, 2.02];
  for (const x of pedestalCenters) {
    const pedestal = mesh(baseGeometry, materials.porcelain, table, [x, .006, 0]);
    pedestal.scale.y=1.01;
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    const trim = mesh(trimGeometry, materials.paleBlue, table, [x, .066, 0]);
    trim.rotation.x = Math.PI / 2;
  }
  const loader = new THREE.TextureLoader();
  const pendingTextures = [];
  const hiddenPosters = [];
  const firstViewScreens = new Set(fastMobileEntry()
    ? ['builder', location.hash.replace(/^#chapter-/, '')]
    : ['builder', 'fitness', 'learning', 'medical', 'messenger', 'analytics', 'community', 'knowledge', location.hash.replace(/^#chapter-/, '')]);
  const stations={};
  const screens=[];
  function fitScreenTexture(texture,screen) {
    const source=texture.image;
    const width=source.videoWidth||source.naturalWidth||source.width;
    const height=source.videoHeight||source.naturalHeight||source.height;
    if(!width||!height)return;
    const mediaAspect=width/height,screenAspect=screen.userData.width/screen.userData.height;
    if (screen.userData.case === 'messenger') {
      // The LUMI display matches the source screenshot aspect ratio.
      texture.repeat.set(1,1);
      texture.offset.set(0,0);
      return;
    }
    texture.repeat.set(Math.max(1,screenAspect/mediaAspect),Math.max(1,mediaAspect/screenAspect));
    texture.offset.set((1-texture.repeat.x)/2,(1-texture.repeat.y)/2);
  }
  function imageScreen(file,width,height,radius,parent,position,id,geometry) {
    const material=new THREE.MeshBasicMaterial({color:0x172b32,toneMapped:false});
    const screen=mesh(geometry ?? roundedPlane(width,height,radius),material,parent,position);
    screen.userData.case=id;
    screen.userData.width=width;
    screen.userData.height=height;
    let originalPromise;
    let originalReady = false;
    function showPoster(texture) {
      const previous = screen.userData.imageTexture;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(12, renderer.capabilities.getMaxAnisotropy());
      fitScreenTexture(texture, screen);
      screen.userData.imageTexture = texture;
      if (!material.map?.isVideoTexture) {
        material.color.set(0xffffff);
        material.map = texture;
        material.needsUpdate = true;
      }
      previous?.dispose();
      requestFrame();
    }
    screen.userData.loadOriginal = () => {
      if (!originalPromise) {
        originalPromise = loader.loadAsync('apple-media/' + file).then(texture => {
          originalReady = true;
          showPoster(texture);
        }).catch(() => { originalPromise = undefined; });
      }
      return originalPromise;
    };
    const posterFile = id === 'messenger' ? 'desk-messenger-dashboard.webp' : id === 'builder' ? 'desk-builder.jpg' : `desk-${id}.webp`;
    const loadPoster = () => originalReady ? Promise.resolve() :
      loader.loadAsync(`apple-media/${posterFile}?v=lumi-dashboard-1`).then(texture => {
        if (originalReady) texture.dispose();
        else showPoster(texture);
      }).catch(screen.userData.loadOriginal);
    if (firstViewScreens.has(id)) pendingTextures.push(loadPoster());
    else hiddenPosters.push(loadPoster);
    screens.push(screen);
    return screen;
  }
  const deviceHardware=createDeviceHardware({THREE,box,mesh,roundedPlane,textureCanvas,materials,
    anisotropy:Math.min(8,renderer.capabilities.getMaxAnisotropy())});
  const speakerGeometry=new THREE.CircleGeometry(.006,6);
  const speakerMaterial=officeSurfaces.finish(new THREE.MeshStandardMaterial({color:0x3e4850,roughness:.94}), 'fabric', {tile:[.12,.12],bump:.001,albedo:false});
  function laptop(id,file,aspect,position,rotation,title,videoFile) {
    const root=new THREE.Group();root.position.set(...position);root.rotation.y=rotation;table.add(root);
    root.name=`station-${id}`;root.userData.station=id;
    const chassis=solidPanel(2.22,1.52,.074,.085,materials.silver,root,[0,.053,.16],.004);chassis.rotation.x=-Math.PI/2;
    box(2.13,.012,1.45,.035,materials.rim,root,[0,.018,.16]);
    const hinge=mesh(new THREE.CylinderGeometry(.043,.043,1.95,32),materials.rim,root,[0,.092,-.55]);hinge.rotation.z=Math.PI/2;
    box(1.88,.009,.61,.035,materials.bezel,root,[0,.093,-.12]);
    deviceHardware.addLaptop(root);
    const transform=new THREE.Object3D();
    const speakers=new THREE.InstancedMesh(speakerGeometry,speakerMaterial,180);
    let speakerIndex=0;
    for(const side of [-1,1])for(let row=0;row<18;row++)for(let column=0;column<5;column++){
      transform.position.set(side*(.968+column*.019),.096,-.37+row*.030);
      transform.rotation.set(-Math.PI/2,0,0);transform.updateMatrix();speakers.setMatrixAt(speakerIndex++,transform.matrix);
    }
    root.add(speakers);
    const trackpadEdge=mesh(roundedPlane(.735,.335,.032),materials.rim,root,[0,.095,.60]);trackpadEdge.rotation.x=-Math.PI/2;trackpadEdge.receiveShadow=true;
    const trackpad=mesh(roundedPlane(.725,.325,.028),materials.silver,root,[0,.0965,.60]);trackpad.rotation.x=-Math.PI/2;trackpad.receiveShadow=true;
    box(.31,.008,.022,.009,materials.rim,root,[0,.092,.913]);
    const displayWidth=2.164,displayHeight=displayWidth/aspect,outerHeight=displayHeight+.060;
    const display=new THREE.Group();display.position.set(0,.112,-.55);display.rotation.x=-.145;root.add(display);
    solidPanel(2.22,outerHeight,.042,.054,materials.silver,display,[0,outerHeight/2,0]);
    solidPanel(2.204,outerHeight-.014,.009,.047,materials.bezel,display,[0,outerHeight/2,.024],.001);
    const screen=imageScreen(file,displayWidth,displayHeight,.029,display,[0,outerHeight/2,.032],id);
    mesh(new THREE.CircleGeometry(.005,16),materials.bezel,display,[0,outerHeight-.016,.033]);
    mesh(new THREE.CircleGeometry(.0025,12),new THREE.MeshBasicMaterial({color:0x27446e}),display,[0,outerHeight-.016,.034]);
    // A separate satin inset, engraved project description and real hinge details
    // make the back of each device as finished as its screen, without a vendor logo.
    solidPanel(2.10,outerHeight-.15,.005,.042,materials.rim,display,[0,outerHeight/2,-.025],.0006);
    solidPanel(2.084,outerHeight-.166,.004,.038,materials.silver,display,[0,outerHeight/2,-.029],.0005);
    const signature=textPlane(title,1.72,.17,85,'#485953',display,[0,outerHeight*.48,-.035],500);signature.rotation.y=Math.PI;
    for(const x of [-.75,.75]) {
      const hinge=mesh(new THREE.CylinderGeometry(.026,.026,.24,20),materials.rim,display,[x,.018,-.006]);hinge.rotation.z=Math.PI/2;
      for(const y of [.09,outerHeight-.09]) {
        const screw=mesh(new THREE.CircleGeometry(.008,12),materials.rim,display,[x*1.28,y,-.034]);screw.rotation.y=Math.PI;
      }
    }
    const badge=textPlane(title,1.12,.144,60,'#7291ba',root,[0,.010,1.06],450);badge.rotation.x=-Math.PI/2;
    stations[id] = {root, screen, kind: 'laptop', videoFile};
  }

  const titanium=new THREE.MeshPhysicalMaterial({color:0xb4bac3,metalness:.94,roughness:.29,roughnessMap:officeSurfaces.maps.metal.roughness,bumpMap:metalSurface,bumpScale:.0006,clearcoat:.16});
  const satinGlass=new THREE.MeshPhysicalMaterial({color:0xdce3ec,metalness:.12,roughness:.38,roughnessMap:officeSurfaces.maps.ceramic.roughness,bumpMap:ceramicSurface,bumpScale:.0008,clearcoat:.22,clearcoatRoughness:.32});
  const phoneGlass = new THREE.MeshPhysicalMaterial({
    color: 0x111820, metalness: .04, roughness: .54, specularIntensity: .18,
    clearcoat: .06, clearcoatRoughness: .56,
  });
  const cameraInset = new THREE.MeshBasicMaterial({ color: 0x141922, toneMapped: false });
  const lensGlass=new THREE.MeshPhysicalMaterial({color:0x142238,metalness:.48,roughness:.12,clearcoat:1});
  const phoneHeight = 1.70;
  const phoneCenter = 1.071;
  const phoneTop = phoneCenter + phoneHeight / 2 + .005;

  function phoneStation(project, position) {
    const {id, poster, recording, aspect, yaw} = project;
    const root = new THREE.Group();
    root.position.set(...position);
    root.rotation.y = yaw;
    root.name = `station-${id}`;
    root.userData.station = id;
    table.add(root);

    const base = solidPanel(.86, .72, .044, .085, materials.silver, root, [0, .025, 0], .002);
    base.rotation.x = -Math.PI / 2;
    const support = box(.24, .65, .074, .025, materials.silver, root, [0, .36, -.14]);
    support.rotation.x = .24;
    box(.29, .10, .042, .018, materials.rim, root, [0, .65, -.045]);
    box(.58, .076, .15, .025, materials.rim, root, [0, .184, .055]);

    const phone = new THREE.Group();
    phone.position.set(0, phoneCenter, .02);
    phone.rotation.x = -.045;
    phone.name = 'iPhone Pro';
    root.add(phone);
    const panel = (width, height, depth, radius, material, at, bevel) => solidPanel(width, height, depth, radius, material, phone, at, bevel);
    panel(.795, phoneHeight, .086, .123, titanium, [0, 0, 0], .005);
    panel(.765, 1.668, .006, .111, satinGlass, [0, 0, -.047], .001);
    panel(.765, 1.672, .019, .111, phoneGlass, [0, 0, .049], .002);

    // The recording stays in its own viewport between the camera and home indicator.
    const displayWidth = .757, displayHeight = 1.65, glassRadius = .093;
    const topInset = .106, bottomInset = .024;
    const display = new THREE.MeshBasicMaterial({color: id === 'learning' ? 0xcfd0cb : 0xf1f1ed, toneMapped:false});
    mesh(roundedPlane(displayWidth, displayHeight, glassRadius), display, phone, [0, 0, .063]);
    const inset = .005;
    const videoHeight = Math.min(displayHeight - topInset - bottomInset, (displayWidth - inset) / aspect);
    const videoWidth = videoHeight * aspect;
    const videoY = (bottomInset - topInset) / 2;
    const glassOutline = roundedShape(displayWidth - inset, displayHeight - inset, glassRadius);
    const videoGeometry = clipPhoneDisplay(THREE, glassOutline, videoWidth, videoHeight, videoY);
    const screen = imageScreen(poster, videoWidth, videoHeight, .012, phone, [0, videoY, .0645], id, videoGeometry);

    const islandY = .768;
    const island = panel(.205, .055, .005, .026, cameraInset, [0, islandY, .071], .001);
    island.name = 'Dynamic Island';
    mesh(new THREE.CircleGeometry(.010, 24), new THREE.MeshBasicMaterial({color:0x20394e}), phone, [.070, islandY, .075]);
    mesh(new THREE.CircleGeometry(.003, 16), new THREE.MeshBasicMaterial({color:0x6c8caa}), phone, [.072, islandY+.003, .076]);
    box(.14, .004, .004, .002, materials.bezel, phone, [0, .825, .060]);
    const home = new THREE.MeshBasicMaterial({color:0x151820, toneMapped:false});
    mesh(roundedPlane(.222, .009, .0045), home, phone, [0, -.808, .068]);
    box(.014, .18, .035, .006, titanium, phone, [.402, .27, 0]);
    box(.014, .105, .035, .005, titanium, phone, [-.402, .30, 0]);
    box(.014, .105, .035, .005, titanium, phone, [-.402, .14, 0]);
    box(.014, .058, .035, .005, titanium, phone, [-.402, .53, 0]);
    for (const x of [-.399, .399]) {
      for (const y of [-.64, .65]) box(.006, .014, .084, .002, materials.paleBlue, phone, [x, y, 0]);
    }
    const port = panel(.090, .018, .003, .008, materials.bezel, [0, -.851, 0]);
    port.rotation.x = -Math.PI / 2;
    const microphoneGeometry = new THREE.CircleGeometry(.006, 10);
    for (const x of [-.19, -.16, -.13, .13, .16, .19]) {
      const microphone = mesh(microphoneGeometry, materials.bezel, phone, [x, -.853, 0]);
      microphone.rotation.x = Math.PI / 2;
    }
    panel(.325, .385, .020, .065, satinGlass, [-.206, .56, -.056], .002);
    for (const [x, y] of [[-.275, .67], [-.118, .56], [-.275, .45]]) {
      const rim = mesh(new THREE.CylinderGeometry(.067, .067, .018, 48), titanium, phone, [x, y, -.078]);
      rim.rotation.x = Math.PI / 2;
      const inset = mesh(new THREE.CircleGeometry(.060, 48), materials.bezel, phone, [x, y, -.088]);
      inset.rotation.y = Math.PI;
      const lens = mesh(new THREE.CircleGeometry(.047, 48), lensGlass, phone, [x, y, -.089]);
      lens.rotation.y = Math.PI;
      const reflection = mesh(new THREE.CircleGeometry(.012, 24), new THREE.MeshBasicMaterial({color:0x477596}), phone, [x + .016, y + .016, -.090]);
      reflection.rotation.y = Math.PI;
    }
    deviceHardware.addPhone(phone);
    stations[id] = {root, screen, kind: 'phone', videoFile: recording};
  }

  for (const project of projectDefinitions) {
    const position = [project.x, 1.486, project.z];
    if (project.kind === 'phone') {
      phoneStation(project, position);
    } else {
      const title = `${project.number} — ${project.name.toUpperCase()}`;
      laptop(project.id, project.poster, project.aspect, position, project.yaw, title, project.recording);
      stations[project.id].root.scale.setScalar(.82);
    }
  }

  const { cup, mat, hub, waterSet } = createDeskProps({ THREE, table, mesh, box, textureCanvas, surfaces: officeSurfaces });
  await yieldToPage();
  const footprint = (object, localZ, halfWidth, halfDepth, softness, strength, round = 0, ellipse = false) => {
    const { x, z } = object.localToWorld(new THREE.Vector3(0, 0, localZ));
    return { x, z, halfWidth, halfDepth, softness, strength, round, ellipse, yaw: object.rotation.y };
  };
  const deskBlockers = Object.values(stations).map(({ root, kind }) => kind === 'phone'
    ? footprint(root, 0, .43, .36, .11, .54, .085)
    : footprint(root, .16, 1.11 * .82, .76 * .82, .12, .57, .085 * .82));
  deskBlockers.push(
    footprint(cup, 0, .29, .29, .11, .47, 0, true),
    footprint(mat, 0, .64, .74, .07, .30, .06),
    footprint(hub, 0, .385, .125, .05, .30, .035),
    footprint(waterSet, 0, .405, .325, .085, .44, .10),
  );
  const tableRadius = 3.12 * tableScale;
  const tableHalfWidth = tableRadius * tableStretch;
  const phoneSized = innerWidth <= 760;
  bakeSurfaceOcclusion(THREE, tabletop,
    { minX: -tableHalfWidth, minZ: -tableRadius, width: 2 * tableHalfWidth, depth: 2 * tableRadius },
    deskBlockers, phoneSized ? 320 : 576);
  const { withFurniture: floorOcclusion, withoutFurniture: emptyFloorOcclusion } = bakeFloorOcclusionPair(
    THREE, studioFloor.mesh, studioFloor.bounds, studioFloor.blockers, [
    { x: .18, z: .22, halfWidth: tableHalfWidth * .87, halfDepth: tableRadius * .87, ellipse: true, softness: 1.52, strength: .29 },
    ...pedestalCenters.map(x => ({ x, z: 0, halfWidth: 1.17, halfDepth: 1.17, ellipse: true, softness: .24, strength: .71 })),
  ], phoneSized ? 320 : 640, 1.42);
  bakeFloorDaylight(THREE, studioFloor.mesh, studioFloor.bounds, studioFloor.windowOpening, 96);
  await yieldToPage();

  batchStaticMeshes(THREE, table, { exclude: node => screens.includes(node), preservePicking: true });
  scene.updateMatrixWorld(true);
  // Device transforms are fixed in world space. Videos swap textures and
  // the camera travels around the desk without moving its meshes.
  table.traverse(object => {
    object.matrixAutoUpdate = false;
    object.matrixWorldAutoUpdate = false;
  });
  let readyPosters = 0;
  const pendingPostersReady = Promise.allSettled(pendingTextures.map(task => task.then(() => {
    entryBoot?.advance(Math.round(45 + 32 * ++readyPosters / pendingTextures.length));
  })));
  renderer.shadowMap.needsUpdate=true;
  let route;
  let lastTravel = -1;
  let targetProgress=0,currentProgress=0;
  let visible=false,frame=0,lastTime=0;
  let initialPosition = true;
  let resolveFirstFrame;
  const firstFrame = new Promise(resolve => { resolveFirstFrame = resolve; });
  let stageWidth = innerWidth, stageHeight = innerHeight;
  const viewPosition=new THREE.Vector3(),viewTarget=new THREE.Vector3();
  const worldUp=new THREE.Vector3(0,1,0);
  const compact=()=>innerWidth<=760;
  const pixelRatioCap=()=>fastMobileEntry()?(innerWidth<=480?1.25:1.5):1.65;
  const saveData=navigator.connection?.saveData;

  function focusPhone(station) {
    const mobile = compact();
    const top = mobile ? 108 : Math.max(110, innerHeight * .15);
    const textSpace = innerHeight < 625 ? 337 : 310;
    const bottom = mobile ? Math.min(innerHeight * .625, innerHeight - textSpace) : Math.min(innerHeight * .85, innerHeight - 103);
    const height = Math.max(110, bottom - top);
    const tan = Math.tan(THREE.MathUtils.degToRad(deskFov / 2));
    const distance = (phoneTop + .09) / (2 * tan * height / innerHeight);
    const yaw = station.root.rotation.y;
    const normal = new THREE.Vector3(Math.sin(yaw), .12, Math.cos(yaw)).normalize();
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const up = new THREE.Vector3().crossVectors(normal, right);
    const center = station.root.localToWorld(new THREE.Vector3(0, phoneTop / 2, .04));
    const visibleHeight = 2 * distance * tan;
    const centerY = (top + height / 2) / innerHeight;
    const target = center.addScaledVector(up, (centerY - .5) * visibleHeight);
    if (!mobile) target.addScaledVector(right, -Math.min(1.65, .19 * visibleHeight * camera.aspect));
    return {position: target.clone().addScaledVector(normal, distance), target};
  }

  function focus(id) {
    const station=stations[id];
    if (station.kind === 'phone') return focusPhone(station);
    const center=station.screen.getWorldPosition(new THREE.Vector3());
    const quaternion=station.screen.getWorldQuaternion(new THREE.Quaternion());
    const normal=new THREE.Vector3(0,0,1).applyQuaternion(quaternion);
    const right=new THREE.Vector3(1,0,0).applyQuaternion(quaternion);
    const up=new THREE.Vector3(0,1,0).applyQuaternion(quaternion);
    const mobile=compact();
    const scale=station.screen.getWorldScale(new THREE.Vector3());
    const width=station.screen.userData.width*scale.x,height=station.screen.userData.height*scale.y;
    const fraction=mobile ? .87 : .49;
    const fit=width/(2*Math.tan(THREE.MathUtils.degToRad(deskFov/2))*camera.aspect*fraction);
    const verticalFraction=mobile ? .46 : .68;
    const fitHeight=height/(2*Math.tan(THREE.MathUtils.degToRad(deskFov/2))*verticalFraction);
    const distance=mobile ? Math.max(5.5,fit,fitHeight) : Math.max(3.0,fit,fitHeight);
    const position=center.clone().addScaledVector(normal,distance);
    const target=center.clone();
    if(mobile)target.addScaledVector(up,innerHeight<740 ? -.98 : -.62);
    else {
      const visibleWidth=2*Math.tan(THREE.MathUtils.degToRad(deskFov/2))*distance*camera.aspect;
      target.addScaledVector(right,-visibleWidth*.18);
    }
    return {position,target};
  }
  function buildPath() {
    // The reference's desktop fit puts portrait-tablet cameras behind the room wall.
    // Use its portrait overview pose while keeping the desk and corridor routes intact.
    const mobile=compact() || camera.aspect < 1;
    const fitWidth = Math.max(1, 1.55 / camera.aspect);
    const overview = {
      position: new THREE.Vector3(...(mobile ? [-7.0, 7.1, 16.5] : [-4.9 * fitWidth, 4.35 + (fitWidth - 1) * 2.4, 11.85 * fitWidth])),
      target: new THREE.Vector3(...(mobile ? [1.40, innerHeight < 740 ? 3.87 : 3.44, -.25] : [-1.55, 1.96, -.33]))
    };
    const pose=(at,view)=>({at,position:view.position.toArray(),target:view.target.toArray()});
    route = createStudioRoute([pose(0, overview), ...projectDefinitions.map(project => pose(project.stop, focus(project.id)))], camera.aspect);
    lastTravel = -1;
  }
  const pointerLook = new THREE.Vector2();
  const gazeAngle = new THREE.Vector2();
  const heldLook = new THREE.Vector2();
  let lookDrag;
  let consumeDragClick = false;
  let cameraRoute, cameraStop, cameraYaw, cameraPitch;
  let projectContactLinks = true;

  function applyCamera(value) {
    if (route === cameraRoute && value === cameraStop && gazeAngle.x === cameraYaw && gazeAngle.y === cameraPitch) return false;
    cameraRoute = route;
    cameraStop = value;
    cameraYaw = gazeAngle.x;
    cameraPitch = gazeAngle.y;
    const view = sampleStudioRoute(route, value);
    const fov = studioCameraFov(value, camera.aspect);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    viewPosition.fromArray(view.position);viewTarget.fromArray(view.target);
    camera.position.copy(viewPosition);
    camera.up.copy(worldUp);
    camera.lookAt(viewTarget);
    camera.rotateY(-gazeAngle.x);
    camera.rotateX(gazeAngle.y);
    camera.updateMatrixWorld();
    return true;
  }
  function requestFrame() {
    if(!frame&&visible&&!document.hidden&&!staticView)frame=requestAnimationFrame(renderFrame);
  }
  void pendingPostersReady.then(requestFrame);
  void galleryPreviewsReady.then(requestFrame);
  void windowTextureReady.then(requestFrame);
  function pressContact(pressed) {
    const { restZ, pressDepth } = contactKey.userData;
    const z = restZ - (pressed ? pressDepth : 0);
    if (contactKey.position.z !== z) {
      contactKey.position.z = z;
      contactCorners = faceCorners(contactKeyFace);
      projectContactLinks = true;
      requestFrame();
    }
  }
  let contactKeyExpansion = 0;
  let contactKeyTarget = contactAction.dataset.keyEngaged === 'true' ? 1 : 0;
  function setContactKeyExpanded(expanded) {
    contactKeyTarget = expanded ? 1 : 0;
    requestFrame();
  }
  function animateContactKey(elapsed) {
    const difference = contactKeyTarget - contactKeyExpansion;
    if (!difference) return false;
    contactKeyExpansion = Math.abs(difference) < .0003 ? contactKeyTarget
      : contactKeyExpansion + difference * -Math.expm1(-elapsed * 14);
    const factor = 1 + CONTACT_KEY_GROWTH * contactKeyExpansion;
    expandContactKey(factor);
    contactCorners = faceCorners(contactKeyFace);
    projectContactLinks = true;
    contactAction.style.setProperty('--contact-button-width', `${contactSurface.button.width * factor}px`);
    return contactKeyExpansion !== contactKeyTarget;
  }
  let playingStation;
  let preparedStation;
  let videoFrameHandle;
  let lastVideoPaint = 0;

  function watchScreenFrames(station) {
    const video = station.video;
    if (!video.requestVideoFrameCallback) return;
    videoFrameHandle = video.requestVideoFrameCallback(now => {
      if (station !== playingStation) return;
      videoFrameHandle = undefined;
      if (video.paused || !visible || document.hidden) return;
      if (now - lastVideoPaint >= 1000 / 30) {
        lastVideoPaint = now;
        requestFrame();
      }
      watchScreenFrames(station);
    });
  }

  function ensureVideo(station) {
    const video = station.video ||= document.createElement('video');
    if (!video.getAttribute('src')) {
      video.muted = true;
      video.defaultMuted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'none';
      video.src = station.reelPoster ? station.videoFile : 'apple-media/' + station.videoFile;
    }
    return video;
  }

  const videoStops = [
    ...Object.entries(stations).filter(([, station]) => station.videoFile).map(([id, station]) => ({ stop: deskStops[id], station })),
    ...reelStations.map(station => ({ stop: station.stop, station })),
  ];
  function prepareVideo(value) {
    if (saveData || motionPreference.matches || staticView || document.hidden || caseViewer.isOpen()) return;
    const nearest = videoStops.reduce((best, item) => Math.abs(item.stop - value) < Math.abs(best.stop - value) ? item : best);
    const firstLaptop = value < deskStops.builder && nearest.station === stations.builder;
    const station = Math.abs(nearest.stop - value) < .10 || firstLaptop ? nearest.station : undefined;
    if (preparedStation === station) return;
    if (preparedStation && preparedStation !== playingStation && !preparedStation.hasPlayed) {
      preparedStation.video.removeAttribute('src');
      preparedStation.video.load();
    }
    preparedStation = station;
    if (station && station !== playingStation) {
      const video = ensureVideo(station);
      video.preload = 'auto';
      if (video.readyState === 0) video.load();
    }
  }

  function setPlayingStation(station) {
    if (station === playingStation) return;
    if (playingStation) {
      const previous = playingStation;
      if (videoFrameHandle !== undefined) previous.video.cancelVideoFrameCallback?.(videoFrameHandle);
      videoFrameHandle = undefined;
      previous.video.pause();
      if (previous.posterMaterial) previous.screen.material = previous.posterMaterial;
      previous.screen.material.map = previous.screen.userData.imageTexture ?? null;
      if (previous.reelPoster) previous.screen.material.visible = Boolean(previous.screen.material.map);
      previous.screen.material.needsUpdate = true;
    }
    playingStation = station;
    if (!station) return;

    const video = ensureVideo(station);
    video.play().then(async () => {
      if (station !== playingStation || document.hidden || staticView || motionPreference.matches || !visible) {
        video.pause();
        return;
      }
      station.hasPlayed = true;
      if (!station.videoTexture) {
        station.videoTexture = new THREE.VideoTexture(video);
        station.videoTexture.colorSpace = THREE.SRGBColorSpace;
        station.videoTexture.minFilter = THREE.LinearFilter;
        station.videoTexture.magFilter = THREE.LinearFilter;
        fitScreenTexture(station.videoTexture, station.screen);
        station.posterMaterial = station.screen.material;
        station.videoMaterial = station.posterMaterial.clone();
        station.videoMaterial.map = station.videoTexture;
        station.videoMaterial.visible = true;
        const preview = new THREE.Mesh(station.screen.geometry, station.videoMaterial);
        station.shaderReady = renderer.compileAsync(preview, camera, scene);
      }
      await station.shaderReady;
      if (station !== playingStation || document.hidden || staticView || motionPreference.matches || !visible) {
        video.pause();
        return;
      }
      station.screen.material = station.videoMaterial;
      watchScreenFrames(station);
      requestFrame();
    }).catch(() => { /* The poster is already visible. */ });
  }

  let reelPostersRequested = false;
  function loadReelPoster({ screen, reelPoster }) {
    loader.load(reelPoster, texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      fitScreenTexture(texture, screen);
      screen.userData.imageTexture = texture;
      if (!screen.material.map?.isVideoTexture) {
        screen.material.map = texture;
        screen.material.visible = true;
        screen.material.needsUpdate = true;
      }
      requestFrame();
    });
  }

  function syncVideos() {
    if (!reelPostersRequested && currentProgress >= GALLERY_ENTRY - .02) {
      reelPostersRequested = true;
      reelStations.forEach(loadReelPoster);
    }
    if (saveData || motionPreference.matches || document.hidden) {
      setPlayingStation(undefined);
      return;
    }
    if (activeChapter === 'passage') {
      const nearest = reelStations.reduce((best, reel) =>
        Math.abs(currentProgress - reel.stop) < Math.abs(currentProgress - best.stop) ? reel : best);
      setPlayingStation(Math.abs(currentProgress - nearest.stop) < .015 ? nearest : undefined);
      return;
    }
    const station = stations[activeChapter];
    const closeToScreen = Math.abs(currentProgress - deskStops[activeChapter]) < .029;
    setPlayingStation(closeToScreen && station?.videoFile ? station : undefined);
  }

  function faceCorners(face, { width, height } = face.userData) {
    return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) =>
      face.localToWorld(new THREE.Vector3(x * width / 2, y * height / 2, 0)));
  }
  let renderedStands;
  const point = new THREE.Vector3();
  const cameraToStand = new THREE.Vector3();
  let contactSurface;
  let contactCorners, teamCorners;

  function layoutContact() {
    const portrait = camera.aspect < .77;
    const layout = portrait ? PORTRAIT_CONTACT_SURFACE : CONTACT_SURFACE;
    if (layout === contactSurface) return;
    endContactDrawing();
    contactSurface = layout;
    const { width, height, button } = layout;
    const scale = portrait ? .64 : 1;
    const heightScale = scale * GALLERY_WALL.width * height / (GALLERY_WALL.height * width);
    contactPanel.scale.set(scale, heightScale, 1);
    contactFace.material.map = contactTextureFor(layout);
    layoutHardware(layout, keyTextures.get(layout));
    contactCorners = faceCorners(contactKeyFace);
    teamCorners = faceCorners(teamFace);
    contactAction.style.setProperty('--contact-button-width', `${button.width * (1 + CONTACT_KEY_GROWTH * contactKeyExpansion)}px`);
    contactAction.style.setProperty('--contact-button-height', `${button.height}px`);
    teamLink.style.setProperty('--team-width', `${TEAM_SURFACE.width}px`);
    teamLink.style.setProperty('--team-height', `${TEAM_SURFACE.height}px`);
    renderer.shadowMap.needsUpdate = true;
  }

  function visibleThroughEntrance(center) {
    if (camera.position.z <= STUDIO_ARCH.z) return true;
    const portion = (STUDIO_ARCH.z - camera.position.z) / (center.z - camera.position.z);
    const x = camera.position.x + (center.x - camera.position.x) * portion - STUDIO_ARCH.x;
    const y = camera.position.y + (center.y - camera.position.y) * portion - STUDIO_ARCH.spring;
    return Math.hypot(x, Math.max(0, y)) < STUDIO_ARCH.radius;
  }

  function projectLink(corners, designWidth, designHeight) {
    const positions = [];
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const corner of corners) {
      point.copy(corner).project(camera);
      if (point.z < -1 || point.z > 1) return;
      const x = (point.x * .5 + .5) * stageWidth;
      const y = (-point.y * .5 + .5) * stageHeight;
      positions.push(x, y);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    const width = Math.min(stageWidth, right) - Math.max(0, left);
    const height = Math.min(stageHeight, bottom) - Math.max(0, top);
    if (width > 15 && height > 15) return galleryLinkTransform(positions, designWidth, designHeight);
  }

  function positionStandLinks() {
    for (const [index, stand] of renderedStands.entries()) {
      cameraToStand.copy(camera.position).sub(stand.center);
      const facing = stand.normal.dot(cameraToStand) > .025;
      const transform = facing && visibleThroughEntrance(stand.center) ? projectLink(stand.corners) : undefined;
      stand.link.hidden = !transform;
      if (transform) {
        stand.link.style.setProperty('--panel-transform', transform);
        stand.link.style.setProperty('--panel-z', renderedStands.length - index);
      }
    }
  }

  function measureStands() {
    renderedStands = standFaces.map((face, index) => ({
      link: corridorSigns[index],
      center: face.getWorldPosition(new THREE.Vector3()),
      normal: face.getWorldDirection(new THREE.Vector3()),
      corners: faceCorners(face, GALLERY_STAND_SIZE),
    }));
  }

  function positionContact() {
    const { button } = contactSurface;
    const transform = projectLink(contactCorners, button.width * (1 + CONTACT_KEY_GROWTH * contactKeyExpansion), button.height);
    contactAction.hidden = !transform;
    if (transform) contactAction.style.setProperty('--contact-transform', transform);
    const teamTransform = projectLink(teamCorners, TEAM_SURFACE.width, TEAM_SURFACE.height);
    teamLink.hidden = !teamTransform;
    if (teamTransform) teamLink.style.setProperty('--team-transform', teamTransform);
  }

  let contactModules, loadingContact, pendingInk;
  function loadContactDrawing() {
    if (contactModules || loadingContact) return;
    loadingContact = Promise.all([
      import('./studio-contact-blueprint.js?v=circuit-2'),
      import('./studio-contact-assembly.js?v=rotor-1'),
    ]).then(modules => {
      contactModules = modules;
      if (pendingInk && visible && !staticView && activeChapter === 'contact' && !caseViewer.isOpen()) {
        drawContactAt(...pendingInk);
      }
    }).catch(() => { /* The board and its contact link also work without the illustration. */ })
      .finally(() => { loadingContact = undefined; });
  }
  function endContactDrawing() {
    pendingInk = undefined;
    if (!drawingLayer?.visible) return;
    drawingLayer.visible = false;
    contactPen.reset();
    contactAssembly.reset();
    requestFrame();
  }

  function drawContactAt(x, y) {
    if (!contactModules) {
      pendingInk = [x, y];
      loadContactDrawing();
      return;
    }
    pendingInk = undefined;
    // Allocate the drawing surface on first interaction, even on a direct contact visit.
    if (!drawingTools.has(contactSurface)) {
      drawingTools.set(contactSurface, {
        pen: contactModules[0].createContactPen(THREE, contactSurface),
        assembly: contactModules[1].createContactAssembly(THREE, contactFace, contactSurface),
      });
    }
    ({ pen: contactPen, assembly: contactAssembly } = drawingTools.get(contactSurface));
    if (!drawingLayer?.visible) {
      assemblyStartedAt = performance.now();
      contactAssembly.update(0);
    }
    if (!drawingLayer) {
      const material = new THREE.MeshBasicMaterial({
        map: contactPen.texture, transparent: true, opacity: .34, depthWrite: false, toneMapped: false, fog: false,
      });
      drawingLayer = new THREE.Mesh(contactFace.geometry, material);
      drawingLayer.position.z = .002;
      contactFace.add(drawingLayer);
    }
    drawingLayer.material.map = contactPen.texture;
    drawingLayer.visible = true;
    if (contactPen.seed(x, y)) requestFrame();
  }

  function settleGaze(elapsed) {
    const [yaw, pitch] = cursorLookAngles(pointerLook.x, pointerLook.y, currentProgress);
    const blend = -Math.expm1(-elapsed * 6);
    const moveX = Math.abs(yaw - gazeAngle.x) > .00006;
    const moveY = Math.abs(pitch - gazeAngle.y) > .00006;
    gazeAngle.set(moveX ? gazeAngle.x + (yaw - gazeAngle.x) * blend : yaw,
      moveY ? gazeAngle.y + (pitch - gazeAngle.y) * blend : pitch);
    return moveX || moveY;
  }

  let detailChapter;
  let windowOptics;
  let motionPixelRatio = 1.65;
  let slowFrames = 0;
  function applyRenderResolution(ratio) {
    if (Math.abs(renderer.getPixelRatio() - ratio) < .01) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(stageWidth, stageHeight, false);
  }
  function renderFrame(time) {
    frame = 0;
    if (!visible || document.hidden || staticView) return;
    const inkElapsed = lastTime ? (time - lastTime) / 1000 : 1 / 60;
    const elapsed = Math.min(inkElapsed, .05);
    lastTime = time;
    currentProgress = advanceStudioProgress(route, currentProgress, targetProgress, elapsed, camera.aspect);
    showChapter(currentProgress, true);
    if (activeChapter !== detailChapter) {
      detailChapter = activeChapter;
      if (detailChapter === 'passage' || detailChapter === 'contact') loadContactDrawing();
      if (!saveData && stations[detailChapter]) stations[detailChapter].screen.userData.loadOriginal().then(requestFrame);
    }
    const gazeMoving = settleGaze(elapsed);
    const moving = currentProgress !== targetProgress || gazeMoving;
    if (moving) textureMotionUntil = time + 180;
    if (moving && inkElapsed < .2 && inkElapsed > .020) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames >= 6) {
      motionPixelRatio = Math.max(.8, motionPixelRatio * .8);
      slowFrames = 0;
    }
    const fullRatio = Math.min(devicePixelRatio || 1, pixelRatioCap());
    applyRenderResolution(moving && compact() ? Math.min(fullRatio, motionPixelRatio) : fullRatio);
    const cameraMoved = applyCamera(currentProgress);
    const contactKeyMoving = animateContactKey(elapsed);
    const standsMoved = updateStandPoses(currentProgress);
    if (standsMoved) {measureStands();renderer.shadowMap.needsUpdate=true;}
    const tableInView=currentProgress<GALLERY_ENTRY;
    if (table.visible !== tableInView) {
      table.visible = tableInView;
      studioFloor.mesh.material.aoMap = tableInView ? floorOcclusion : emptyFloorOcclusion;
      renderer.shadowMap.needsUpdate = true;
    }
    syncVideos();
    if (lastTravel !== currentProgress) {
      lastTravel = currentProgress;
      routePosition = currentProgress;
      paintRouteProgress();
    }
    if (activeChapter === 'contact') {
      contactPen?.update(inkElapsed);
      if (contactAssembly?.active) contactAssembly.update(Math.max(0, time - assemblyStartedAt) / 1000);
      contactPanel.updateMatrixWorld();
    } else endContactDrawing();
    if (activeChapter === 'passage' && (cameraMoved || standsMoved)) positionStandLinks();
    if (activeChapter === 'contact' && (cameraMoved || projectContactLinks)) {
      positionContact();
      projectContactLinks = false;
    }
    // Capture with this frame's camera: reusing an older view makes the courtyard
    // stutter against the window frame. update() skips unchanged/off-screen views.
    windowOptics?.update(camera,stageWidth,stageHeight,compact());
    renderer.render(scene, camera);
    resolveFirstFrame?.();
    resolveFirstFrame = undefined;

    const video = playingStation?.video;
    const needsFallbackVideo = video && !video.paused && !video.requestVideoFrameCallback;
    if (currentProgress !== targetProgress || gazeMoving || needsFallbackVideo || contactKeyMoving || contactPen?.active || contactAssembly?.active) requestFrame();
    else lastTime = 0;
  }

  function resize() {
    measureRouteStops();
    stageWidth = canvas.clientWidth || document.documentElement.clientWidth;
    stageHeight = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, pixelRatioCap()));
    renderer.setSize(stageWidth, stageHeight, false);
    camera.aspect = stageWidth / stageHeight;
    camera.updateProjectionMatrix();
    layoutStands(camera.aspect);
    measureStands();
    layoutContact();
    buildPath();
    requestFrame();
  }

  function suspend() {
    cameraRoute = undefined;
    endLookDrag();
    endContactDrawing();
    visible = false;
    lastTime = 0;
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    setPlayingStation(undefined);
    if (preparedStation && !preparedStation.hasPlayed) {
      preparedStation.video.removeAttribute('src');
      preparedStation.video.load();
    }
    preparedStation = undefined;
  }
  const raycaster=new THREE.Raycaster();
  const mouse=new THREE.Vector2();
  const screenHits = [], tableHits = [];
  let pickFrame = 0, pickX = 0, pickY = 0;
  function centerGaze() {
    endLookDrag();
    heldLook.set(0, 0);
    pointerLook.set(0, 0);
    requestFrame();
  }
  function endLookDrag() {
    if (!lookDrag) return;
    if (lookDrag.target.hasPointerCapture(lookDrag.id)) lookDrag.target.releasePointerCapture(lookDrag.id);
    lookDrag = undefined;
    body.classList.remove('inspecting-stand');
  }
  const skipLook = '.contact-wall-action, .wall-team-link, .header, .chapter-nav, .view-toggle, dialog';
  const contactRay = new THREE.Raycaster(), contactPointer = new THREE.Vector2(), contactHits = [];
  function drawAtContactPointer(event) {
    if (!visible || activeChapter !== 'contact' || motionPreference.matches || caseViewer.isOpen() ||
        event.target.closest?.('.wall-team-link, .header, .chapter-nav, .view-toggle, dialog')) {
      endContactDrawing();
      return false;
    }
    const bounds = canvas.getBoundingClientRect();
    contactPointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (event.clientY - bounds.top) / bounds.height * 2);
    contactRay.setFromCamera(contactPointer, camera);
    contactHits.length = 0;
    const hit = contactRay.intersectObject(contactFace, false, contactHits)[0];
    if (!hit?.uv) {
      endContactDrawing();
      return false;
    }
    drawContactAt(hit.uv.x * contactSurface.width, (1 - hit.uv.y) * contactSurface.height);
    // The actual face intersection accounts for portrait scaling, perspective and
    // camera gaze. Keep it steady while drafting instead of dragging the room.
    return true;
  }
  contactAction.addEventListener('focus', () => {
    if (visible && activeChapter === 'contact' && contactAction.matches(':focus-visible')) {
      drawContactAt(contactSurface.width / 2, contactSurface.button.top);
    }
  });
  contactAction.addEventListener('blur', endContactDrawing);
  document.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' && !experience.contains(event.target)) endContactDrawing();
  }, { passive: true });
  experience.addEventListener('pointerdown', event => {
    consumeDragClick = false;
    if (event.button === 0 && drawAtContactPointer(event)) return;
    if (event.button !== 0 || event.pointerType !== 'mouse' || !visible || currentProgress < DESK_ROUTE_END ||
        event.target.closest(skipLook)) return;
    lookDrag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: pointerLook.clone(), target: event.target };
  });
  experience.addEventListener('dragstart', event => { if (lookDrag) event.preventDefault(); });
  window.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' || event.buttons) {
      if (drawAtContactPointer(event)) return;
    }
    if (!visible || event.pointerType !== 'mouse' || currentProgress < DESK_ROUTE_END || caseViewer.isOpen()) return;
    const x = (2 * event.clientX / stageWidth - 1) * .47;
    const y = (1 - 2 * event.clientY / stageHeight) * .47;
    if (lookDrag?.id === event.pointerId) {
      const dx = event.clientX - lookDrag.x, dy = event.clientY - lookDrag.y;
      if (!consumeDragClick && Math.hypot(dx, dy) < 6) return;
      if (!consumeDragClick) {
        consumeDragClick = true;
        lookDrag.target.setPointerCapture(lookDrag.id);
        body.classList.add('inspecting-stand');
      }
      pointerLook.set(lookDrag.start.x - 2.5 * dx / stageWidth, lookDrag.start.y + 2.5 * dy / stageHeight)
        .clampScalar(-1, 1);
      heldLook.set(pointerLook.x - x, pointerLook.y - y);
    } else {
      if (event.target.closest?.(skipLook + ', .corridor-sign')) return;
      pointerLook.set(heldLook.x + x, heldLook.y + y).clampScalar(-1, 1);
    }
    requestFrame();
  }, { passive: true });
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, endLookDrag);
  window.addEventListener('pointercancel', event => {
    if (event.pointerType !== 'mouse') endContactDrawing();
  }, { passive: true });
  experience.addEventListener('click', event => {
    if (!consumeDragClick || event.detail === 0) return;
    consumeDragClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  document.documentElement.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') { endContactDrawing(); centerGaze(); }
  });
  window.addEventListener('blur', () => { endContactDrawing(); centerGaze(); });
  function screenAt(event) {
    if (currentProgress >= deskCopyEnd) return undefined;
    mouse.set(event.clientX/stageWidth*2-1,1-event.clientY/stageHeight*2);
    raycaster.setFromCamera(mouse,camera);
    // Most pointer positions miss every screen. Avoid walking all keys/speakers there.
    screenHits.length = 0;
    if (!raycaster.intersectObjects(screens, false, screenHits).length) return undefined;
    tableHits.length = 0;
    const hit=raycaster.intersectObject(table,true,tableHits).find(hit=>hit.object.material?.opacity!==0);
    return hit&&screens.includes(hit.object)?hit.object:undefined;
  }
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||!visible)return;
    pickX = event.clientX; pickY = event.clientY;
    if (pickFrame) return;
    pickFrame = requestAnimationFrame(() => {
      pickFrame = 0;
      canvas.style.cursor = visible && screenAt({clientX: pickX, clientY: pickY}) ? 'pointer' : 'default';
    });
  },{passive:true});
  canvas.addEventListener('pointerleave', () => {
    if (pickFrame) cancelAnimationFrame(pickFrame);
    pickFrame = 0;
    canvas.style.cursor = 'default';
  });
  canvas.addEventListener('click',event=>{
    const screen=screenAt(event);
    if(screen)caseViewer.open(screen.userData.case,document.querySelector(`.chapter-nav [data-jump="${screen.userData.case}"]`));
  });
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();showStatic();});
  resize();
  applyCamera(0);
  await yieldToPage();
  cancelStartupMedia = suspend;
  // One architectural probe supplies the real window shape and room colours.
  const courtyard=scene.getObjectByName('Courtyard backplate beyond window recess');
  try {
    const bakedReflection = await reflection;
    if (!bakedReflection) throw new Error('Baked reflection unavailable');
    scene.environment = bakedReflection;
    scene.environmentIntensity=1.25;
  } catch(error) {
    console.warn('Architectural reflection capture unavailable; using the studio environment.',error);
    const fallbackGenerator=new THREE.PMREMGenerator(renderer),fallbackRoom=new RoomEnvironment();
    try {
      scene.environment=fallbackGenerator.fromScene(fallbackRoom,.018).texture;
      scene.environmentIntensity=.76;
    } finally {fallbackRoom.dispose();fallbackGenerator.dispose();}
  }
  const courtyardScene = createCourtyard(THREE, officeSurfaces, courtyard.material.map);
  cullDarkLightContributions(THREE, scene, courtyardScene);
  renderer.setOpaqueSort(sortStudioOpaque);
  addStudioDepth(THREE, scene, [studioFloor.mesh]);
  addStudioDepth(THREE, table, [tabletop, ...screens]);
  windowOptics = createWindowOptics({ THREE, renderer, scene, exterior: courtyardScene,
    opening: studioFloor.windowOpening, fallback: courtyard, compact: innerWidth <= 760 });
  // Freeze only after the depth meshes and the window pane are attached.
  // The hinges and contact panel update their own subtrees when their poses change.
  scene.updateMatrixWorld(true);
  scene.matrixWorldAutoUpdate = false;
  courtyardScene.updateMatrixWorld(true);
  courtyardScene.matrixWorldAutoUpdate = false;
  // Screens are essential first-frame content. Load their small posters before
  // dismissing the loader; room scans start only after that frame is visible.
  await pendingPostersReady;
  windowOptics.pane.visible = true;
  if (!mobileBootProfile) await Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(courtyardScene, camera)]);
  windowOptics.pane.visible = false;
  const labelsReady = fontsPending ? document.fonts.ready.then(() => {
    standTextures.forEach((texture, index) => {
      const canvas = texture.image;
      paintGallerySign(canvas.getContext('2d'), canvas.width, canvas.height, corridorSigns[index], GALLERY_STANDS[index].side,galleryPreviews.get(index));
      texture.needsUpdate = true;
    });
    for (const [layout, texture] of contactTextures) {
      const canvas = texture.image;
      paintContactWall(canvas.getContext('2d'), canvas.width, canvas.height, contactCopy, layout);
      texture.needsUpdate = true;
      const key = keyTextures.get(layout);
      const face = key.image;
      paintContactKey(face.getContext('2d'), face.width, face.height, keyLabel, layout);
      key.needsUpdate = true;
    }
    const teamCanvas = teamTexture.image;
    paintTeamPlate(teamCanvas.getContext('2d'), teamCanvas.width, teamCanvas.height, teamLink.querySelector('.team-label').textContent);
    teamTexture.needsUpdate = true;
    requestFrame();
  }) : Promise.resolve();
  let detailsReady;
  return {
    firstFrame,
    startDetails() {
      if (!detailsReady) detailsReady = (async () => {
        officeSurfaces.startDetails();
        await Promise.all([
          officeSurfaces.ready, labelsReady, windowTextureReady, galleryPreviewsReady,
          ...screens.map(screen => screen.userData.loadOriginal()),
        ]);
        await textureUploadQueue;
        entryBoot?.advance(94);
        await renderer.compileAsync(scene, camera);
        renderer.shadowMap.needsUpdate = true;
        requestFrame();
        entryBoot?.advance(98);
      })();
      return detailsReady;
    },
    renderNow() {
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      renderFrame(performance.now());
    },
    update(value, inView) {
      targetProgress = value;
      if (!inView) {
        showChapter(currentProgress, false);
        suspend();
        return;
      }
      visible = true;
      prepareVideo(value);
      if (initialPosition) {
        currentProgress = value;
        initialPosition = false;
      }
      requestFrame();
    },
    resetPosition() { initialPosition = true; },
    centerGaze,
    pressContact,
    setContactKeyExpanded,
    resize,
    suspend
  };
}
