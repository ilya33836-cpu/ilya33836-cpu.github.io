// The blank capsule stays in WebGL; its type and mark share the projected link.
// Expansion changes the capsule's straight middle, never the letters or endcaps.
export const CONTACT_KEY_GROWTH = .14;
const bindings = new WeakMap();

export function paintContactKey(context, width, height, label, layout) {
  const { width: w, height: h } = layout.button;
  context.clearRect(0, 0, width, height);
  context.save();
  context.scale(width / w, height / h);
  const glass = context.createLinearGradient(0, 0, 0, h);
  glass.addColorStop(0, '#fcfdfb');
  glass.addColorStop(.52, '#f0f5f2');
  glass.addColorStop(1, '#e2eae7');
  context.fillStyle = glass;
  // The actual capsule geometry clips the rectangular gradient. Its alpha must
  // not introduce horizontally stretched rounded corners during expansion.
  context.fillRect(0, 0, w, h);
  context.restore();
}

export function bindContactKey({ element, onPress = () => {}, onEngage = () => {} }) {
  if (!element) throw new TypeError('Contact key requires an existing link');
  if (bindings.has(element)) return bindings.get(element);
  element.dataset.contactKey = '';
  let pressed = false;
  let hovered = false;
  let engaged = false;
  const listeners = [];
  const listen = (target, event, handler, options) => {
    target.addEventListener(event, handler, options);
    listeners.push(() => target.removeEventListener(event, handler, options));
  };
  function setPressed(value) {
    if (pressed === value) return;
    pressed = value;
    element.dataset.keyPressed = String(value);
    onPress(value);
  }
  function updateEngagement() {
    const value = hovered || element.matches(':focus-visible');
    if (engaged === value) return;
    engaged = value;
    element.dataset.keyEngaged = String(value);
    onEngage(value);
  }
  const release = () => setPressed(false);
  listen(element, 'pointerenter', event => {
    hovered = event.pointerType !== 'touch';
    updateEngagement();
  });
  listen(element, 'pointerdown', event => {
    if (event.isPrimary !== false && event.button === 0) setPressed(true);
  });
  listen(element, 'pointerleave', () => {
    hovered = false;
    release();
    updateEngagement();
  });
  listen(element, 'focus', updateEngagement);
  listen(element, 'keydown', event => {
    if (event.key === 'Enter') setPressed(true);
  });
  listen(element, 'keyup', release);
  listen(element, 'blur', () => { release(); updateEngagement(); });
  listen(window, 'pointerup', release, { passive: true });
  listen(window, 'pointercancel', release, { passive: true });
  const deactivate = () => { hovered = false; release(); updateEngagement(); };
  listen(window, 'blur', deactivate);
  listen(document, 'visibilitychange', () => { if (document.hidden) deactivate(); });
  const binding = {
    dispose() {
      release();
      if (engaged) onEngage(false);
      listeners.forEach(remove => remove());
      delete element.dataset.contactKey;
      delete element.dataset.keyPressed;
      delete element.dataset.keyEngaged;
      bindings.delete(element);
    },
  };
  bindings.set(element, binding);
  return binding;
}
