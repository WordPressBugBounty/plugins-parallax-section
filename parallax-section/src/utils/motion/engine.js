/**
 * Shared scroll-motion engine for the effect blocks (Parallax Layers first;
 * future effect blocks reuse it). Works on the front end and inside the
 * editor iframe: it always uses the element's own window/document.
 *
 * trackScroll( el, onProgress, options ) calls onProgress( p ) on every frame
 * the value changes, where p is the element's position relative to the
 * viewport centre:  -1 = its centre is one "travel" below the viewport centre,
 * 0 = centred, 1 = one travel above. Clamped to [-1.25, 1.25].
 *
 * It sleeps while the element is off-screen, eases toward the target when
 * `smooth` is on, and reports a single 0 (no motion) for reduced motion.
 * Returns a cleanup function.
 */
// Kept dependency-free (no utils/functions → immer) so front-end bundles stay small.
export const viewOf = ( el ) => {
	const doc = el?.ownerDocument || document;
	return { doc, win: doc.defaultView || window };
};

// Scroll events from ANY scroller (window, or the editor's scrolling panel)
// reach the document in the capture phase.
const onScrollOf = ( el, fn ) => {
	const { doc } = viewOf( el );
	doc.addEventListener( 'scroll', fn, { passive: true, capture: true } );
	return () => doc.removeEventListener( 'scroll', fn, { capture: true } );
};

const EASE = 0.12; // share of the remaining distance covered per frame
const EPS = 0.0005;

export const prefersReducedMotion = ( win ) => !! win?.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches;

/**
 * Motion scale for the current screen: 1 = full, 0.5 = reduced, 0 = off.
 * mode: 'full' | 'reduced' | 'off' (applies at ≤ 767px wide).
 */
export const mobileScale = ( win, mode = 'reduced' ) => {
	if ( ! win?.matchMedia?.( '(max-width: 767px)' ).matches ) {
		return 1;
	}
	return { full: 1, reduced: 0.5, off: 0 }[ mode ] ?? 0.5;
};

export const trackScroll = ( el, onProgress, { smooth = true } = {} ) => {
	if ( ! el ) {
		return () => {};
	}
	const { win } = viewOf( el );

	if ( prefersReducedMotion( win ) ) {
		onProgress( 0 );
		return () => {};
	}

	return follow( el, () => {
		const rect = el.getBoundingClientRect();
		const vh = win.innerHeight || 1;
		const travel = ( vh + rect.height ) / 2 || 1;
		const centre = rect.top + rect.height / 2;
		return Math.max( -1.25, Math.min( 1.25, ( vh / 2 - centre ) / travel ) );
	}, onProgress, { smooth, eps: EPS } );
};

/**
 * Pinned-section progress: onProgress( p ) with p = 0 while the element's top
 * is at or below `top()` px from the viewport top, rising to 1 once it has
 * scrolled `travel()` px past that point. For sections whose inner panel is
 * `position: sticky` — the extra height is the scroll that drives the effect.
 * The caller decides about reduced motion (it usually skips pinning entirely).
 */
export const trackPin = ( el, onProgress, { smooth = true, top = () => 0, travel = () => 1 } = {} ) => {
	if ( ! el ) {
		return () => {};
	}
	return follow( el, () => {
		const p = ( top() - el.getBoundingClientRect().top ) / Math.max( 1, travel() );
		return Math.max( 0, Math.min( 1, p ) );
	}, onProgress, { smooth, eps: 0.00005 } );
};

/**
 * `position: sticky` only sticks when no wrapper between the section and the
 * page clips overflow. Many themes put `overflow: hidden` (or overflow-x) on a
 * page wrapper or on html + body; sticky then silently stops sticking.
 * clipsSticky( el ) detects that (`overflow: clip` is fine and not counted).
 */
export const clipsSticky = ( el ) => {
	const { win, doc } = viewOf( el );
	const clips = ( n ) => {
		const cs = win.getComputedStyle( n );
		return /hidden|auto|scroll/.test( `${ cs.overflowX } ${ cs.overflowY }` );
	};
	for ( let n = el?.parentElement; n && n !== doc.body && n !== doc.documentElement; n = n.parentElement ) {
		if ( n.classList.contains( 'interface-interface-skeleton__content' ) ) {
			return false; // the editor's own scrolling panel — sticky works there
		}
		if ( clips( n ) ) {
			return true;
		}
	}
	// <body> overflow only clips when <html> has its own (else it goes to the viewport).
	return !! doc.body && clips( doc.body ) && clips( doc.documentElement );
};

/**
 * Fallback pin for when sticky can't stick: hold `pin` in place inside `root`
 * with a transform, updated in the scroll event itself (before the next paint),
 * so it doesn't lag. top() = where it sticks; travel() = px it stays pinned.
 * Returns a cleanup function that restores the pin's own styles.
 */
export const holdPin = ( root, pin, { top = () => 0, travel = () => 0 } = {} ) => {
	const { win } = viewOf( root );
	const before = { position: pin.style.position, top: pin.style.top, transform: pin.style.transform };
	pin.style.position = 'relative';
	pin.style.top = '0px';
	const place = () => {
		const off = Math.max( 0, Math.min( travel(), top() - root.getBoundingClientRect().top ) );
		pin.style.transform = `translate3d(0, ${ off.toFixed( 1 ) }px, 0)`;
	};
	place();
	const offScroll = onScrollOf( root, place );
	win.addEventListener( 'resize', place );
	root.classList.add( 'is-held' );
	return () => {
		offScroll();
		win.removeEventListener( 'resize', place );
		Object.assign( pin.style, before );
		root.classList.remove( 'is-held' );
	};
};

// The shared loop: measure() → target, eased (or not) toward it every frame;
// sleeps while `el` is off-screen. Returns a cleanup function.
const follow = ( el, measure, onProgress, { smooth, eps } ) => {
	const { win } = viewOf( el );
	let target = 0;
	let current = null;
	let raf = 0;
	let visible = true;

	const frame = () => {
		raf = 0;
		if ( null === current || ! smooth ) {
			current = target;
		} else {
			current += ( target - current ) * EASE;
			if ( Math.abs( target - current ) < eps ) {
				current = target;
			}
		}
		onProgress( current );
		if ( current !== target ) {
			raf = win.requestAnimationFrame( frame );
		}
	};

	const wake = () => {
		if ( ! visible ) {
			return;
		}
		target = measure();
		if ( ! raf ) {
			raf = win.requestAnimationFrame( frame );
		}
	};

	let io = null;
	if ( win.IntersectionObserver ) {
		io = new win.IntersectionObserver( ( entries ) => {
			visible = entries.some( ( e ) => e.isIntersecting );
			wake();
		}, { rootMargin: '25% 0px' } );
		io.observe( el );
	}

	const offScroll = onScrollOf( el, wake );
	win.addEventListener( 'resize', wake );
	wake();

	return () => {
		offScroll();
		win.removeEventListener( 'resize', wake );
		io?.disconnect();
		if ( raf ) {
			win.cancelAnimationFrame( raf );
		}
	};
};
