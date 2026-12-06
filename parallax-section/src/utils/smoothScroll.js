import { onScrollOf, scrollYOf, viewOf } from './functions';

const EASE = 0.12; // share of the remaining distance covered per frame

/**
 * "Smooth motion" for the Parallax Section effects: instead of jumping to the
 * new scroll position, effects follow an eased copy of it.
 *
 * Calls onFrame( y, lag ) on every animation frame until it settles, where
 *   y   = the (eased) scroll position to drive the effect with, and
 *   lag = real scroll − y, for effects that work from getBoundingClientRect():
 *         use rect.top + lag as the eased top.
 * With smooth off (or reduced motion) y is the real scroll and lag is 0.
 * Returns a cleanup function.
 */
export const smoothScroll = ( el, onFrame, { smooth = true } = {} ) => {
	if ( ! el ) {
		return () => {};
	}
	const { win } = viewOf( el );
	const eased = smooth && ! win.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches;

	let current = null;
	let raf = 0;

	const frame = () => {
		raf = 0;
		const target = scrollYOf( el );
		if ( null === current || ! eased ) {
			current = target;
		} else {
			current += ( target - current ) * EASE;
			if ( Math.abs( target - current ) < 0.5 ) {
				current = target;
			}
		}
		onFrame( current, target - current );
		if ( current !== target ) {
			raf = win.requestAnimationFrame( frame );
		}
	};

	const wake = () => {
		if ( ! raf ) {
			raf = win.requestAnimationFrame( frame );
		}
	};

	const offScroll = onScrollOf( el, wake );
	win.addEventListener( 'resize', wake );
	wake();

	return () => {
		offScroll();
		win.removeEventListener( 'resize', wake );
		if ( raf ) {
			win.cancelAnimationFrame( raf );
		}
	};
};

// Blocks saved before the option existed have no `smooth` value → on.
export const isSmooth = ( attributes ) => false !== attributes?.smooth;
