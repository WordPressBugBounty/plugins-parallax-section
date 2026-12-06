/**
 * Horizontal Scroll Parallax motion. The section is made (pinned panel height +
 * sideways travel × distance) tall and its panel is `position: sticky`, so the
 * page's own scroll drives the slide — no wheel or touch hijacking.
 *
 * Pins only when it makes sense: not in the editor, not with reduced motion,
 * not on phones unless Mobile = "Pinned", and not when every card already fits.
 * Otherwise the row scrolls natively (swipe row / stack) and navigation, arrows,
 * keyboard and drag scroll that row instead.
 *
 * Each panel gets CSS variables the styles build effects from:
 *   --psb-d   signed distance of its centre from the screen centre (screen widths)
 *   --psb-ad  the same, absolute, 0–1
 *   --psb-in  how far it has come into view, 0–1 (reveal)
 *   --psb-reached 1 once the timeline line has reached it
 *   --psb-img-x image drift (image depth)
 * Returns a cleanup function.
 */
import { clipsSticky, holdPin, prefersReducedMotion, trackPin, viewOf } from './engine';

const clamp = ( v, min, max ) => Math.max( min, Math.min( max, v ) );
const pad2 = ( n ) => String( n ).padStart( 2, '0' );

// Image parallax: at most 12.5% of the image width, matching the 1 + 25%
// enlargement (--psb-img-s) so an image edge never shows.
const IMG_SHIFT = 12.5;
const BIG_TEXT_SPEED = 0.35; // the headline behind the cards moves at 35% of the track
const SNAP_IDLE = 140;
const SNAP_NUDGE = 0.12; // share of the way to a neighbour that already counts as "go there"
const DRAG_THRESHOLD = 6;

export const initHScroll = ( root, settings = {} ) => {
	const { win, doc } = viewOf( root );
	const pin = root?.querySelector( ':scope > .psbHScroll__pin' );
	const viewport = pin?.querySelector( ':scope > .psbHScroll__viewport' );
	const track = viewport?.querySelector( ':scope > .psbHScroll__track' );
	if ( ! track ) {
		return () => {};
	}
	const counter = pin.querySelector( '.psbHScroll__counter b' );
	const navItems = [ ...pin.querySelectorAll( '.psbHScroll__navItem' ) ];
	const prevBtn = pin.querySelector( '.psbHScroll__arrow.is-prev' );
	const nextBtn = pin.querySelector( '.psbHScroll__arrow.is-next' );
	const bigText = pin.querySelector( ':scope > .psbHScroll__bigText > span' );
	const shiftLayers = [ ...pin.querySelectorAll( '.psbHScroll__shift > span' ) ];
	const line = track.querySelector( ':scope > .psbHScroll__line' );

	const editor = !! settings.editor;
	const ltr = 'ltr' === settings.direction;
	const distance = clamp( Number( settings.distance ) || 100, 30, 300 ) / 100;
	const depth = clamp( Number( settings.imageDepth ) || 0, 0, 100 ) / 100;
	const smooth = false !== settings.smooth;
	const mobileMode = settings.mobileMode || 'swipe';
	const reduced = prefersReducedMotion( win );

	let stop = null; // trackPin cleanup while pinned
	let pinned = false;
	let stickTop = 0; // viewport y where the panel sticks
	let travelX = 0; // px the track slides
	let pinTravel = 1; // px of page scroll that slide takes
	let geo = []; // [{ el, centre }] — panel centres in track coordinates
	let active = -1;
	let anchor = 0; // the card the snap last rested on
	let snapTimer = 0;
	let dragging = false;

	const panels = () => [ ...track.querySelectorAll( ':scope > .psbHScroll__panel' ) ];
	const cards = () => [ ...track.querySelectorAll( ':scope > .psbHScroll__card' ) ];
	const adminBar = () => parseFloat( win.getComputedStyle( doc.documentElement ).getPropertyValue( '--wp-admin--admin-bar--height' ) ) || 0;
	const isPhone = () => !! win.matchMedia?.( '(max-width: 767px)' ).matches;
	const wantPin = () => ! editor && ! reduced && ( 'pin' === mobileMode || ! isPhone() );

	// ── Active card: nav, counter, arrows ──────────────────────────────────
	const setActive = ( i ) => {
		if ( i === active ) {
			return;
		}
		active = i;
		if ( counter ) {
			counter.textContent = pad2( i + 1 );
		}
		navItems.forEach( ( b, k ) => {
			b.classList.toggle( 'is-active', k === i );
			if ( k === i ) {
				b.setAttribute( 'aria-current', 'true' );
			} else {
				b.removeAttribute( 'aria-current' );
			}
		} );
		const last = panels().length - 1;
		if ( prevBtn ) {
			prevBtn.disabled = i <= 0;
		}
		if ( nextBtn ) {
			nextBtn.disabled = i >= last;
		}
	};

	// Timeline: the line runs from the first card's dot to the last one's and
	// fills with the progress (0–1); each dot lights up as the fill reaches it.
	const placeLine = () => {
		const list = cards();
		if ( ! line || list.length < 2 ) {
			return;
		}
		const dot = ( el ) => el.offsetLeft + ( el.querySelector( '.psbHScroll__dot' )?.offsetLeft || 0 ) + 9;
		const a = dot( list[ 0 ] );
		const b = dot( list[ list.length - 1 ] ); // left of `a` when left-to-right (row reversed)
		line.style.left = `${ Math.min( a, b ) }px`;
		line.style.width = `${ Math.abs( b - a ) }px`;
	};
	const paintLine = ( f ) => {
		if ( ! line ) {
			return;
		}
		line.style.setProperty( '--psb-fill', f.toFixed( 4 ) );
		const list = cards();
		const n = list.length - 1 || 1;
		list.forEach( ( el, k ) => el.style.setProperty( '--psb-reached', f + 0.001 >= k / n ? '1' : '0' ) );
	};

	// Stops: one position per panel (0–1 of the slide, or of the row's scroll),
	// strictly increasing. Panels near the ends can't reach the screen centre,
	// so several would share 0 or 1 — those get spread out, so every panel has
	// its own stop for nav / arrows / keys and the active one is always clear.
	let stops = [];
	const makeStops = ( raw ) => {
		const n = raw.length;
		const gap = clamp( 0.5 / Math.max( 1, n - 1 ), 0.02, 0.2 );
		const s = raw.map( ( v ) => clamp( v, 0, 1 ) );
		for ( let i = 1; i < n; i++ ) {
			if ( raw[ i ] <= 0 ) {
				s[ i ] = Math.max( s[ i ], s[ i - 1 ] + gap );
			}
		}
		for ( let i = n - 2; i >= 0; i-- ) {
			if ( raw[ i ] >= 1 ) {
				s[ i ] = Math.min( s[ i ], s[ i + 1 ] - gap );
			}
		}
		return s;
	};
	const nearestStop = ( pos ) => stops.reduce( ( best, s, i ) => ( Math.abs( s - pos ) < Math.abs( stops[ best ] - pos ) ? i : best ), 0 );

	// Per-panel effect variables + background colour shift, from each panel's
	// centre position on screen (px, relative to the screen centre); `pos` is
	// where the slide / row is (0–1) — the active panel is the nearest stop.
	const paint = ( offsets, pos ) => {
		const vw = viewport.clientWidth || 1;
		const list = panels();
		let best = 0;
		offsets.forEach( ( d, i ) => {
			if ( Math.abs( d ) < Math.abs( offsets[ best ] ) ) {
				best = i;
			}
			const el = list[ i ];
			if ( ! el ) {
				return;
			}
			const dn = d / vw;
			el.style.setProperty( '--psb-d', clamp( dn, -1.5, 1.5 ).toFixed( 3 ) );
			el.style.setProperty( '--psb-ad', clamp( Math.abs( dn ) * 1.4, 0, 1 ).toFixed( 3 ) );
			// Fully in once it's well on screen; starts as its edge comes in.
			el.style.setProperty( '--psb-in', clamp( ( 0.9 - Math.abs( dn ) ) / 0.32, 0, 1 ).toFixed( 3 ) );
			if ( depth ) {
				el.style.setProperty( '--psb-img-x', `${ ( -clamp( dn, -1, 1 ) * depth * IMG_SHIFT ).toFixed( 2 ) }%` );
			}
		} );
		if ( stops.length === offsets.length ) {
			best = nearestStop( pos );
		}
		setActive( best );

		if ( shiftLayers.length ) {
			// Continuous position between the two panels nearest the screen centre.
			let f = best;
			const nb = offsets[ best ] > 0 ? best - 1 : best + 1;
			if ( offsets[ nb ] !== undefined ) {
				const span = Math.abs( offsets[ nb ] - offsets[ best ] ) || 1;
				f = best + ( nb - best ) * clamp( Math.abs( offsets[ best ] ) / span, 0, 1 );
			}
			const lo = Math.floor( f );
			const t = f - lo;
			const n = shiftLayers.length;
			const weights = new Array( n ).fill( 0 );
			weights[ ( ( lo % n ) + n ) % n ] += 1 - t;
			weights[ ( ( ( lo + 1 ) % n ) + n ) % n ] += t;
			shiftLayers.forEach( ( s, k ) => {
				s.style.opacity = weights[ k ].toFixed( 3 );
			} );
		}
	};

	// Not pinned (editor, swipe row): measure panels where they are.
	const paintFromLayout = () => {
		const vr = viewport.getBoundingClientRect();
		const half = vr.left + vr.width / 2;
		const max = viewport.scrollWidth - viewport.clientWidth;
		const pos = max < 2 ? 0 : clamp( viewport.scrollLeft / max, 0, 1 );
		paint( panels().map( ( el ) => {
			const r = el.getBoundingClientRect();
			return r.left + r.width / 2 - half;
		} ), pos );
		paintLine( max < 2 ? 1 : pos );
	};
	const rowStops = () => {
		const max = viewport.scrollWidth - viewport.clientWidth;
		const half = viewport.clientWidth / 2;
		return makeStops( panels().map( ( el ) => ( max < 2 ? 0 : ( el.offsetLeft + el.offsetWidth / 2 - half ) / max ) ) );
	};

	const xFor = ( p ) => ( ltr ? -( 1 - p ) * travelX : -p * travelX );

	const render = ( p ) => {
		const x = xFor( p );
		track.style.transform = `translate3d(${ x.toFixed( 2 ) }px, 0, 0)`;
		root.style.setProperty( '--psb-p', p.toFixed( 4 ) );
		if ( bigText ) {
			bigText.style.transform = `translate3d(${ ( x * BIG_TEXT_SPEED ).toFixed( 2 ) }px, 0, 0)`;
		}
		const half = viewport.clientWidth / 2;
		paint( geo.map( ( g ) => g.centre + x - half ), p );
		paintLine( p );
	};

	// Progress (unclamped) that would put panel i in the middle of the screen.
	const rawProgressFor = ( i ) => {
		if ( ! travelX || ! geo[ i ] ) {
			return 0;
		}
		const x = viewport.clientWidth / 2 - geo[ i ].centre;
		return ltr ? 1 + x / travelX : -x / travelX;
	};
	const progressFor = ( i ) => stops[ i ] ?? 0;
	const scrollYFor = ( p ) => root.getBoundingClientRect().top + win.scrollY - stickTop + p * pinTravel;
	const rawProgress = () => ( stickTop - root.getBoundingClientRect().top ) / pinTravel;

	// Go to panel i: page scroll while pinned, the row's own scroll otherwise.
	const go = ( i ) => {
		const list = panels();
		const k = clamp( i, 0, list.length - 1 );
		const behavior = reduced ? 'auto' : 'smooth';
		anchor = k;
		if ( pinned ) {
			win.scrollTo( { top: scrollYFor( progressFor( k ) ), behavior } );
		} else if ( list[ k ] ) {
			const max = Math.max( 0, viewport.scrollWidth - viewport.clientWidth );
			viewport.scrollTo( { left: ( stops[ k ] ?? 0 ) * max, behavior } );
		}
	};

	let hold = null;
	const unpin = () => {
		stop?.();
		stop = null;
		hold?.();
		hold = null;
		pinned = false;
		root.classList.remove( 'is-pinned' );
		root.style.removeProperty( 'height' );
		root.style.removeProperty( '--psb-p' );
		pin.style.removeProperty( 'top' );
		track.style.removeProperty( 'transform' );
		bigText?.style.removeProperty( 'transform' );
		geo = [];
	};

	const layout = () => {
		unpin();
		root.classList.add( 'is-ready' );
		if ( wantPin() ) {
			root.classList.add( 'is-pinned' );
			viewport.scrollLeft = 0;
			travelX = Math.max( 0, track.offsetWidth - viewport.clientWidth );
			if ( travelX < 2 ) {
				unpin(); // everything fits — nothing to slide
			}
		}
		placeLine();
		if ( ! root.classList.contains( 'is-pinned' ) ) {
			stops = rowStops();
			paintFromLayout();
			return;
		}
		const screen = win.innerHeight - adminBar();
		const panelH = pin.offsetHeight;
		// Taller than the screen: stick by the bottom edge instead of the top.
		stickTop = adminBar() + Math.min( 0, screen - panelH );
		pin.style.top = `${ stickTop }px`;
		pinTravel = Math.max( 1, travelX * distance );
		root.style.height = `${ Math.round( panelH + pinTravel ) }px`;
		geo = panels().map( ( el ) => ( { el, centre: el.offsetLeft + el.offsetWidth / 2 } ) );
		stops = makeStops( geo.map( ( _, i ) => rawProgressFor( i ) ) );
		pinned = true;
		stop = trackPin( root, render, { smooth, top: () => stickTop, travel: () => pinTravel } );
		// The theme clips overflow on a wrapper → sticky can't stick; hold the panel ourselves.
		if ( clipsSticky( root ) ) {
			hold = holdPin( root, pin, { top: () => stickTop, travel: () => pinTravel } );
		}
	};

	// ── Snap: once scrolling stops inside the pinned range, move on to the next
	// card in the scroll direction (a small nudge is enough) — or back.
	const onScroll = () => {
		if ( ! settings.snap || ! pinned ) {
			return;
		}
		win.clearTimeout( snapTimer );
		snapTimer = win.setTimeout( () => {
			const raw = rawProgress();
			if ( raw <= 0 || raw >= 1 || dragging ) {
				return;
			}
			const last = geo.length - 1;
			const here = progressFor( anchor );
			const dir = raw > here ? 1 : -1;
			const next = clamp( anchor + dir, 0, last );
			const span = Math.abs( progressFor( next ) - here ) || 1;
			let target = Math.abs( raw - here ) / span > SNAP_NUDGE ? next : anchor;
			// A long scroll may pass several cards: never snap back behind the nearest one.
			geo.forEach( ( g, i ) => {
				if ( Math.abs( progressFor( i ) - raw ) < Math.abs( progressFor( target ) - raw ) && ( i - anchor ) * dir > 1 ) {
					target = i;
				}
			} );
			anchor = target;
			const top = scrollYFor( progressFor( target ) );
			if ( Math.abs( top - win.scrollY ) > 4 ) {
				win.scrollTo( { top, behavior: 'smooth' } );
			}
		}, SNAP_IDLE );
	};

	// ── Keyboard: ← / → step through the cards while the section is on screen
	// (pinned) or has focus; focus moving into a card brings it into view.
	const inView = () => {
		if ( pinned ) {
			const raw = rawProgress();
			return raw > -0.02 && raw < 1.02;
		}
		const r = root.getBoundingClientRect();
		return r.top < win.innerHeight / 2 && r.bottom > win.innerHeight / 2;
	};
	const onKey = ( e ) => {
		if ( ! settings.keyboard || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || ! [ 'ArrowLeft', 'ArrowRight' ].includes( e.key ) ) {
			return;
		}
		if ( e.target.closest?.( 'input, textarea, select, [contenteditable="true"], [contenteditable=""]' ) ) {
			return;
		}
		const focusInside = root.contains( doc.activeElement );
		if ( ! focusInside && ( editor || ! inView() ) ) {
			return;
		}
		e.preventDefault();
		go( Math.max( 0, active ) + ( 'ArrowRight' === e.key ? 1 : -1 ) );
	};
	const onFocus = ( e ) => {
		if ( ! pinned ) {
			return;
		}
		viewport.scrollLeft = 0; // focusing can scroll the clipped viewport itself
		const i = panels().findIndex( ( el ) => el.contains( e.target ) );
		if ( i > -1 ) {
			anchor = i;
			win.scrollTo( { top: scrollYFor( progressFor( i ) ), behavior: 'auto' } );
		}
	};

	// ── Navigation buttons.
	const onNav = ( e ) => {
		const item = e.target.closest( '.psbHScroll__navItem' );
		if ( item ) {
			e.preventDefault();
			go( Number( item.dataset.i ) || 0 );
		} else if ( e.target.closest( '.psbHScroll__arrow.is-prev' ) ) {
			e.preventDefault();
			go( active - 1 );
		} else if ( e.target.closest( '.psbHScroll__arrow.is-next' ) ) {
			e.preventDefault();
			go( active + 1 );
		}
	};

	// ── Drag to scroll (mouse / pen), with a grab cursor.
	let moved = 0;
	let lastX = 0;
	const onDown = ( e ) => {
		if ( ! settings.drag || 'touch' === e.pointerType || 0 !== e.button || e.target.closest( 'a, button, input, textarea, select, [contenteditable="true"]' ) ) {
			return;
		}
		dragging = true;
		moved = 0;
		lastX = e.clientX;
		root.classList.add( 'is-dragging' );
	};
	const onMove = ( e ) => {
		if ( ! dragging ) {
			return;
		}
		const dx = e.clientX - lastX;
		lastX = e.clientX;
		moved += Math.abs( dx );
		if ( moved > DRAG_THRESHOLD ) {
			win.getSelection?.()?.removeAllRanges(); // a drag is not a text selection
		}
		if ( pinned ) {
			win.scrollBy( 0, -dx * ( pinTravel / ( travelX || 1 ) ) * ( ltr ? -1 : 1 ) );
		} else {
			viewport.scrollLeft -= dx;
		}
	};
	const onUp = () => {
		if ( dragging ) {
			dragging = false;
			root.classList.remove( 'is-dragging' );
			onScroll();
		}
	};
	// A drag must not end in a click on whatever is under the pointer.
	const onClickCapture = ( e ) => {
		if ( moved > DRAG_THRESHOLD ) {
			e.preventDefault();
			e.stopPropagation();
			moved = 0;
		}
	};
	const onRowScroll = () => ! pinned && paintFromLayout();

	// Re-measure when the size changes (resize, rotation, late images / fonts).
	let relayout = 0;
	const scheduleLayout = () => {
		win.cancelAnimationFrame( relayout );
		relayout = win.requestAnimationFrame( layout );
	};
	const ro = win.ResizeObserver ? new win.ResizeObserver( scheduleLayout ) : null;
	ro?.observe( track );

	const listeners = [
		[ doc, 'scroll', onScroll, { passive: true, capture: true } ],
		[ doc, 'keydown', onKey ],
		[ win, 'resize', scheduleLayout ],
		[ win, 'load', scheduleLayout ],
		[ root, 'focusin', onFocus ],
		[ pin, 'click', onNav ],
		[ viewport, 'pointerdown', onDown ],
		[ win, 'pointermove', onMove, { passive: true } ],
		[ win, 'pointerup', onUp ],
		[ win, 'pointercancel', onUp ],
		[ viewport, 'click', onClickCapture, true ],
		[ viewport, 'dragstart', ( e ) => settings.drag && e.preventDefault() ],
		[ viewport, 'scroll', onRowScroll, { passive: true } ],
	];
	listeners.forEach( ( [ t, ev, fn, o ] ) => t.addEventListener( ev, fn, o ) );
	root.classList.toggle( 'is-editor', editor );
	layout();

	return () => {
		unpin();
		ro?.disconnect();
		win.cancelAnimationFrame( relayout );
		win.clearTimeout( snapTimer );
		listeners.forEach( ( [ t, ev, fn, o ] ) => t.removeEventListener( ev, fn, o ) );
		root.classList.remove( 'is-ready', 'is-dragging', 'is-editor' );
	};
};
