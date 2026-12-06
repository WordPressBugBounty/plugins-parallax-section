/**
 * Cinematic Reveal motion. The section is made (screen + travel) tall and its
 * pin is `position: sticky`, so the page's own scroll drives the reveal — no
 * wheel or touch hijacking. One paint( p ) function draws every style at any
 * progress p (0 = start shape, 1 = full screen). The editor runs the same pin
 * and scroll as the live page, so both always look and move the same.
 *
 * Root CSS variables the styles build on:
 *   --psb-p    reveal progress 0–1 (eased)
 *   --psb-in   intro visibility 1 → 0 over the first third
 *   --psb-out  overlay content 0 → 1 over the last quarter
 *   --psb-hint scroll hint 1 → 0 right at the start
 *
 * Static mode (reduced motion, Mobile = "Simple" on phones): no pin, the media
 * is shown full with the intro above it. Returns a cleanup function.
 */
import { clipsSticky, holdPin, prefersReducedMotion, trackPin, viewOf } from './engine';

const clamp = ( v, min = 0, max = 1 ) => Math.max( min, Math.min( max, v ) );
const ease = ( t ) => ( t < 0.5 ? 2 * t * t : 1 - Math.pow( -2 * t + 2, 2 ) / 2 );
const mix = ( a, b, t ) => a + ( b - a ) * t;

const STRIP_STAGGER = 0.07; // each shutter strip starts this much later
const MASK_SAMPLE = 72; // grid used to find the thickest point of the mask letter

const deviceOf = ( win ) => {
	if ( win.matchMedia?.( '(max-width: 640px)' ).matches ) {
		return 'mobile';
	}
	return win.matchMedia?.( '(max-width: 1024px)' ).matches ? 'tablet' : 'desktop';
};

export const initReveal = ( root, settings = {} ) => {
	const { win, doc } = viewOf( root );
	const pin = root?.querySelector( ':scope > .psbReveal__pin' );
	const stage = pin?.querySelector( ':scope > .psbReveal__stage' );
	const media = stage?.querySelector( ':scope > .psbReveal__media' );
	if ( ! media ) {
		return () => {};
	}
	const style = settings.style || 'card';
	const editor = !! settings.editor;
	const hasIntro = !! pin.querySelector( ':scope > .psbReveal__intro' );
	const zoom = clamp( ( Number( settings.zoom ) || 0 ) / 100, 0, 0.4 );
	const distance = clamp( Number( settings.distance ) || 150, 50, 300 ) / 100;
	const hold = clamp( Number( settings.hold ) || 0, 0, 100 ) / 100;
	const reduced = prefersReducedMotion( win );
	const isPhone = () => !! win.matchMedia?.( '(max-width: 767px)' ).matches;
	const adminBar = () => parseFloat( win.getComputedStyle( doc.documentElement ).getPropertyValue( '--wp-admin--admin-bar--height' ) ) || 0;

	const fills = [ ...media.querySelectorAll( '.psbReveal__img' ) ];
	const frame = media.querySelector( ':scope > .psbReveal__frame' ) || media;
	const strips = [ ...frame.querySelectorAll( ':scope > .psbReveal__strip' ) ];
	const blinds = [ ...stage.querySelectorAll( ':scope > .psbReveal__blinds > span' ) ];
	const tiles = [ ...stage.querySelectorAll( ':scope > .psbReveal__side > .psbReveal__tile' ) ];
	const canvas = stage.querySelector( ':scope > .psbReveal__mask' );
	const videos = [ ...root.querySelectorAll( 'video' ) ];

	// Start size for the current screen (tablet / mobile fall back to the larger device).
	const startFrac = ( fallback ) => {
		const sw = settings.startWidth || {};
		const dev = deviceOf( win );
		const v = 'mobile' === dev ? sw.mobile ?? sw.tablet ?? sw.desktop : 'tablet' === dev ? sw.tablet ?? sw.desktop : sw.desktop;
		return clamp( ( Number( v ) || fallback ) / 100, 0.1, 1 );
	};

	let W = 0;
	let H = 0;
	let stop = null;
	let travel = 1;

	// ── Text mask (canvas): solid cover with the word cut out, scaled around the
	// thickest point of one letter so the zoom ends inside the picture. ───────
	const mask = { ctx: null, font: '', size: 0, x: 0, y: 0, max: 1, dpr: 1, color: '#000', text: '' };
	const layoutMask = () => {
		if ( ! canvas ) {
			return;
		}
		const cs = win.getComputedStyle( canvas );
		mask.text = ( canvas.dataset.text || '' ).trim() || ' ';
		mask.color = cs.color || '#000';
		mask.dpr = Math.min( 2, win.devicePixelRatio || 1 );
		canvas.width = Math.max( 1, Math.round( W * mask.dpr ) );
		canvas.height = Math.max( 1, Math.round( H * mask.dpr ) );
		mask.ctx = canvas.getContext( '2d' );
		const family = cs.fontFamily || 'sans-serif';
		const weight = canvas.dataset.weight || '900';
		const ctx = mask.ctx;

		// Size the word to the start width (and at most 70% of the height).
		ctx.font = `${ weight } 100px ${ family }`;
		const w100 = Math.max( 1, ctx.measureText( mask.text ).width );
		const width = W * startFrac( 86 );
		mask.size = Math.max( 12, Math.min( ( 100 * width ) / w100, H * 0.7 ) );
		mask.font = `${ weight } ${ mask.size }px ${ family }`;

		// Target letter (1-based setting; 0 = middle letter) and its thickest point.
		ctx.font = mask.font;
		const chars = [ ...mask.text ];
		const total = ctx.measureText( mask.text ).width;
		let idx = Number( settings.maskLetter ) || 0;
		idx = idx > 0 ? Math.min( idx, chars.length ) - 1 : Math.floor( ( chars.length - 1 ) / 2 );
		const before = ctx.measureText( chars.slice( 0, idx ).join( '' ) ).width;
		const letterW = Math.max( 1, ctx.measureText( chars[ idx ] || ' ' ).width );
		const x0 = W / 2 - total / 2 + before;
		const cy = H / 2 + ( hasIntro ? H * 0.04 : 0 );
		const box = { x: x0, y: cy - mask.size * 0.5, w: letterW, h: mask.size };

		const probe = doc.createElement( 'canvas' );
		probe.width = MASK_SAMPLE;
		probe.height = MASK_SAMPLE;
		const pc = probe.getContext( '2d', { willReadFrequently: true } );
		const sx = MASK_SAMPLE / box.w;
		const sy = MASK_SAMPLE / box.h;
		pc.setTransform( sx, 0, 0, sy, -box.x * sx, -box.y * sy );
		pc.font = mask.font;
		pc.textAlign = 'center';
		pc.textBaseline = 'middle';
		pc.fillText( mask.text, W / 2, cy );
		const data = pc.getImageData( 0, 0, MASK_SAMPLE, MASK_SAMPLE ).data;
		const filled = ( i, j ) => i >= 0 && j >= 0 && i < MASK_SAMPLE && j < MASK_SAMPLE && data[ ( j * MASK_SAMPLE + i ) * 4 + 3 ] > 128;
		let best = { d: 0, i: MASK_SAMPLE / 2, j: MASK_SAMPLE / 2 };
		for ( let j = 1; j < MASK_SAMPLE - 1; j += 2 ) {
			for ( let i = 1; i < MASK_SAMPLE - 1; i += 2 ) {
				if ( ! filled( i, j ) ) {
					continue;
				}
				let d = 1;
				while ( d < MASK_SAMPLE && filled( i + d, j ) && filled( i - d, j ) && filled( i, j + d ) && filled( i, j - d ) ) {
					d++;
				}
				if ( d > best.d ) {
					best = { d, i, j };
				}
			}
		}
		mask.x = box.x + best.i / sx;
		mask.y = box.y + best.j / sy;
		mask.cy = cy;
		const radius = Math.max( 2, Math.min( best.d / sx, best.d / sy ) );
		mask.max = Math.max( 2, ( Math.hypot( W, H ) / radius ) * 1.15 );
	};
	const paintMask = ( e ) => {
		const ctx = mask.ctx;
		if ( ! ctx ) {
			return;
		}
		const s = Math.exp( e * Math.log( mask.max ) );
		ctx.setTransform( 1, 0, 0, 1, 0, 0 );
		ctx.clearRect( 0, 0, canvas.width, canvas.height );
		canvas.style.opacity = String( clamp( ( 1 - e ) / 0.08 ) );
		if ( e >= 1 ) {
			return;
		}
		ctx.globalCompositeOperation = 'source-over';
		ctx.fillStyle = mask.color;
		ctx.fillRect( 0, 0, canvas.width, canvas.height );
		ctx.globalCompositeOperation = 'destination-out';
		const d = mask.dpr;
		ctx.setTransform( s * d, 0, 0, s * d, ( mask.x - mask.x * s ) * d, ( mask.y - mask.y * s ) * d );
		ctx.font = mask.font;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText( mask.text, W / 2, mask.cy );
		ctx.globalCompositeOperation = 'source-over';
	};

	// ── Start shape of the media (card / gallery / portal) ──────────────────────
	const startBox = () => {
		const sw = startFrac( 56 );
		const w = W * sw;
		const h = Math.min( H * ( hasIntro ? 0.56 : 0.7 ), w * ( 'gallery' === style ? 1.25 : 9 / 16 ) );
		const cy = H / 2 + ( hasIntro ? H * 0.11 : 0 );
		return { w, h, cy, left: ( W - w ) / 2, top: cy - h / 2 };
	};

	const paint = ( raw ) => {
		const p = clamp( raw );
		const e = ease( p );
		root.classList.toggle( 'is-done', p >= 0.8 ); // overlay button clickable once it is visible
		root.style.setProperty( '--psb-p', e.toFixed( 4 ) );
		root.style.setProperty( '--psb-in', ( 1 - clamp( p / 0.35 ) ).toFixed( 4 ) );
		root.style.setProperty( '--psb-out', clamp( ( p - 0.72 ) / 0.28 ).toFixed( 4 ) );
		root.style.setProperty( '--psb-hint', ( 1 - clamp( p / 0.06 ) ).toFixed( 4 ) );
		if ( settings.textParallax ) {
			root.style.setProperty( '--psb-rise', `${ ( -p * H * 0.12 ).toFixed( 1 ) }px` );
		}
		const scale = ( 1 + zoom * ( 1 - e ) ).toFixed( 4 );
		fills.forEach( ( f ) => ( f.style.transform = `scale(${ scale })` ) );

		const endInset = Number( settings.endInset ) || 0;
		const endRadius = Number( settings.endRadius ) || 0;
		if ( 'card' === style || 'gallery' === style ) {
			const b = startBox();
			const t = mix( b.top, endInset, e );
			const l = mix( b.left, endInset, e );
			const bt = mix( H - b.top - b.h, endInset, e );
			const r = mix( Number( settings.startRadius ) || 0, endRadius, e );
			media.style.clipPath = `inset(${ t.toFixed( 1 ) }px ${ l.toFixed( 1 ) }px ${ bt.toFixed( 1 ) }px ${ l.toFixed( 1 ) }px round ${ r.toFixed( 1 ) }px)`;
		} else if ( 'portal' === style ) {
			const b = startBox();
			const r = mix( b.w / 2, Math.hypot( W, H ) / 2 + 4, e );
			media.style.clipPath = `circle(${ r.toFixed( 1 ) }px at ${ ( W / 2 ).toFixed( 1 ) }px ${ mix( b.cy, H / 2, e ).toFixed( 1 ) }px)`;
		} else if ( 'textmask' === style ) {
			media.style.clipPath = '';
			paintMask( e );
		} else if ( 'shutter' === style ) {
			media.style.clipPath = '';
			const list = strips.length ? strips : blinds;
			const n = list.length || 1;
			const span = Math.max( 0.2, 1 - STRIP_STAGGER * ( n - 1 ) );
			list.forEach( ( el, i ) => {
				const q = ease( clamp( ( p - STRIP_STAGGER * i ) / span ) );
				const dir = i % 2 ? 1 : -1;
				// Image strips slide IN (start off-screen); colour blinds over a video slide OUT.
				const off = strips.length ? ( 1 - q ) * 105 * dir : q * 105 * dir;
				el.style.transform = `translate3d(0, ${ off.toFixed( 2 ) }%, 0)`;
			} );
		}
		// End frame for the styles whose shape doesn't include it (card / gallery do).
		if ( frame !== media && 'card' !== style && 'gallery' !== style ) {
			frame.style.clipPath = endInset || endRadius ? `inset(${ ( endInset * e ).toFixed( 1 ) }px round ${ ( endRadius * e ).toFixed( 1 ) }px)` : '';
		}

		if ( tiles.length ) {
			tiles.forEach( ( el ) => {
				const cx = el.offsetLeft + el.offsetWidth / 2 - W / 2;
				const cy = el.offsetTop + el.offsetHeight / 2 - H / 2;
				const len = Math.hypot( cx, cy ) || 1;
				const push = e * Math.max( W, H ) * 0.75;
				el.style.transform = `translate3d(${ ( ( cx / len ) * push ).toFixed( 1 ) }px, ${ ( ( cy / len ) * push ).toFixed( 1 ) }px, 0) scale(${ ( 1 + e * 0.35 ).toFixed( 3 ) })`;
				el.style.opacity = String( ( 1 - clamp( e * 1.4 ) ).toFixed( 3 ) );
			} );
		}
	};

	// ── Layout: pin (front end and editor alike) or static ─────────────────────
	const isStatic = () => reduced || ( 'simple' === settings.mobileMode && isPhone() );
	// Where the pin sticks: below the admin bar on the live page; in the editor,
	// the top of its scrolling panel when the canvas isn't an iframe (else 0).
	const scroller = editor ? root.closest( '.interface-interface-skeleton__content' ) : null;
	const pinTop = () => ( scroller ? scroller.getBoundingClientRect().top : adminBar() );
	let holder = null;
	const unpin = () => {
		stop?.();
		stop = null;
		holder?.();
		holder = null;
		root.classList.remove( 'is-pinned' );
		root.style.height = '';
	};
	const layout = () => {
		unpin();
		const still = isStatic();
		root.classList.toggle( 'is-static', still );
		root.classList.toggle( 'is-pinned', ! still );
		root.classList.add( 'is-ready' );
		W = stage.clientWidth;
		H = stage.clientHeight;
		layoutMask();
		if ( still ) {
			paint( 1 );
			return;
		}
		// The pin is one screen high, so H is the screen: the reveal takes `distance` screens of scrolling.
		travel = Math.max( 1, H * ( distance + hold ) );
		root.style.height = `${ Math.round( H + travel ) }px`;
		const share = distance / ( distance + hold );
		stop = trackPin( root, ( v ) => paint( v / share ), {
			smooth: false !== settings.smooth,
			top: pinTop,
			travel: () => travel,
		} );
		// The theme clips overflow on a wrapper → sticky can't stick; hold the pin ourselves.
		if ( clipsSticky( root ) ) {
			holder = holdPin( root, pin, { top: pinTop, travel: () => travel } );
		}
	};

	// ── Video: play only while on screen ───────────────────────────────────────
	let io = null;
	if ( videos.length && 'IntersectionObserver' in win ) {
		io = new win.IntersectionObserver( ( entries ) => {
			entries.forEach( ( en ) => {
				videos.forEach( ( v ) => {
					v.muted = true;
					if ( en.isIntersecting ) {
						v.play?.()?.catch?.( () => {} );
					} else {
						v.pause?.();
					}
				} );
			} );
		}, { threshold: 0.05 } );
		io.observe( root );
	}

	layout();
	let raf = 0;
	const relayout = () => {
		win.cancelAnimationFrame( raf );
		raf = win.requestAnimationFrame( () => {
			const w = stage.clientWidth;
			const h = stage.clientHeight;
			if ( w !== W || h !== H || ( isStatic() !== root.classList.contains( 'is-static' ) ) ) {
				layout();
			}
		} );
	};
	const ro = 'ResizeObserver' in win ? new win.ResizeObserver( relayout ) : null;
	ro?.observe( stage );
	win.addEventListener( 'resize', relayout );
	// Web fonts change the mask word's width — measure again once they are in.
	doc.fonts?.ready?.then( () => canvas && layout() );

	return () => {
		unpin();
		ro?.disconnect();
		io?.disconnect();
		win.removeEventListener( 'resize', relayout );
		win.cancelAnimationFrame( raf );
		root.classList.remove( 'is-ready', 'is-static', 'is-done' );
		// Clear everything paint() drew: in the editor the same elements are reused
		// when the style changes (e.g. Portal → Shutter must not keep the circle).
		media.style.clipPath = '';
		frame.style.clipPath = '';
		[ ...fills, ...strips, ...blinds, ...tiles ].forEach( ( el ) => {
			el.style.transform = '';
			el.style.opacity = '';
		} );
		if ( canvas ) {
			canvas.style.opacity = '';
		}
		[ '--psb-p', '--psb-in', '--psb-out', '--psb-hint', '--psb-rise' ].forEach( ( v ) => root.style.removeProperty( v ) );
	};
};
