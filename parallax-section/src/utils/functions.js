import { produce } from "immer";

export const updateData = (attr, value, ...props) => {
  if (props.length === 0) {
    return value;
  }
  const [currentProp, ...remainingProps] = props;
  if (remainingProps.length === 0) {
    return produce(attr, (draft) => {
      if (
        Array.isArray(draft[currentProp]) &&
        (draft === null || draft === undefined)
      ) {
        draft = {};
      }
      draft[currentProp] = value;
    });
  }
  return produce(attr, (draft) => {
    if (draft === null || draft === undefined) {
      draft = {};
    }
    if (!Object.prototype.hasOwnProperty.call(draft, currentProp)) {
      draft[currentProp] = {};
    }
    draft[currentProp] = updateData(
      draft[currentProp],
      value,
      ...remainingProps
    );
  });
};

// Accessibility helper: true when the visitor asked for reduced motion.
export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The window / document an element lives in. The block editor renders blocks in
 * an iframe, so the global `window` is the admin page (which never scrolls
 * there) — effects must listen to the element's own window to run in the editor.
 */
export const viewOf = (el) => {
  const doc = el?.ownerDocument || document;
  return { doc, win: doc.defaultView || window };
};

// The element that scrolls an element's page: a scrollable ancestor (the
// non-iframe block editor scrolls a panel div, not the window) or null for the
// window itself. Cached per element; "none" is re-checked at most once a second
// (a one-block editor canvas only becomes scrollable once content is added).
const scrollerCache = new WeakMap();
export const scrollerOf = (el) => {
  if (!el) return null;
  const cached = scrollerCache.get(el);
  if (cached) {
    if (cached.node && cached.node.scrollHeight > cached.node.clientHeight + 1) return cached.node;
    if (!cached.node && Date.now() - cached.at < 1000) return null;
  }
  const { doc, win } = viewOf(el);
  let found = null;
  for (let n = el.parentElement; n && n !== doc.body && n !== doc.documentElement; n = n.parentElement) {
    const oy = win.getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 1) {
      found = n;
      break;
    }
  }
  scrollerCache.set(el, { node: found, at: Date.now() });
  return found;
};

// Scroll offset of that scroller — window.scrollY on a normal page.
export const scrollYOf = (el) => {
  const s = scrollerOf(el);
  return s ? s.scrollTop : viewOf(el).win.scrollY;
};

// Scroll events from ANY scroller reach the document in the capture phase.
export const onScrollOf = (el, fn) => {
  const { doc } = viewOf(el);
  doc.addEventListener('scroll', fn, { passive: true, capture: true });
  return () => doc.removeEventListener('scroll', fn, { capture: true });
};

export const parallaxInit = (el, parentEl, scrollTop = false) => {
  // Respect reduced-motion: keep the image centered, skip the effect.
  if (prefersReducedMotion()) {
    if (el) {
      el.style.top = "50%";
      el.style.transform = "translate(-50%, -50%)";
    }
    return;
  }
  const { win } = viewOf(el);
  // 0 is a real setting ("no parallax"): only a missing / invalid value falls back to -1.
  const parsedSpeed = parseFloat(el?.dataset?.speed);
  const speed = Number.isFinite(parsedSpeed) ? parsedSpeed : -1;
  // scrollTop: an eased scroll position from "Smooth motion" (smoothScroll.js).
  const realScrollY = scrollYOf(el);
  const windowScrollY = false === scrollTop ? realScrollY : scrollTop;
  const windowHeight = win.innerHeight;
  const parentHeight = parentEl?.clientHeight;
  // Page position, not offsetTop: offsetTop is relative to the nearest
  // positioned ancestor, and the block editor makes every block wrapper
  // position:relative (offsetTop would be ~0 there, breaking the maths).
  const parentOffsetTop = parentEl ? parentEl.getBoundingClientRect().top + realScrollY : 0;
  const winBottom = windowScrollY + windowHeight;
  if (
    winBottom > parentOffsetTop &&
    windowScrollY < parentOffsetTop + parentHeight
  ) {
    const imgBottom = (winBottom - parentOffsetTop) * speed;
    const imgTop = windowHeight + parentHeight;
    let imgPercent = (imgBottom / imgTop) * 100 + (50 - speed * 50);
    el.style.top = imgPercent + "%";
    el.style.transform = "translate(-50%, -" + imgPercent + "%)";
  }
};

