/**
 * Video Scrub motion — the page's own scroll drives the video's playhead
 * (forward and back) and the timed text steps. Used by the front end (view.js,
 * on server-rendered markup) and the editor ({ editor: true }). Plain JS, no
 * WordPress / React imports, so the front-end bundle has no dependencies.
 *
 * Layout is decided by CSS from the first paint (pinned vs static); this only
 * confirms it (`is-js`) and adds the motion. One smoothed progress `s` drives
 * everything — video time, steps, rail, counter, zoom, bars, giant word — so
 * text and film never drift apart.
 *
 * Root variables: --psb-vs-p (s), --psb-vs-vp (video progress), --psb-vs-a
 * (highest text visibility, for the scrim follow). Each step / the intro get
 * --v (0–1). Runtime classes: is-js is-loading is-ready is-fallback is-static
 * is-held is-playing (+ is-active on the current step / tick).
 *
 * initScrub( root, settings ) → cleanup. settings = data-scrub (see
 * src/blocks/video-scrub/utils/render.js getScrubData) + { editor, showAll }.
 */
import { clipsSticky, holdPin, prefersReducedMotion, trackPin, viewOf } from './engine';

const clamp = ( v, a = 0, b = 1 ) => Math.max( a, Math.min( b, v ) );
const ramp = ( x, a, b ) => ( b > a ? clamp( ( x - a ) / ( b - a ) ) : Number( x >= b ) );
const smooth = ( t ) => t * t * ( 3 - 2 * t );
const pad2 = ( n ) => String( n ).padStart( 2, '0' );
const numOr = ( v, d ) => ( Number.isFinite( Number( v ) ) && '' !== v && null !== v ? Number( v ) : d );

const RUNTIME = [ 'is-js', 'is-loading', 'is-ready', 'is-fallback', 'is-static', 'is-held', 'is-playing' ];
const instances = new WeakMap();
const editorBlobs = new Map(); // editor: url → Promise<blob URL>, so re-renders never download twice

/** Editor helpers: scroll the canvas so step i is at its moment / read the current progress. */
export const scrollToStep = ( root, i ) => instances.get( root )?.scrollTo( i );
export const scrubProgress = ( root ) => instances.get( root )?.progress() ?? 0;
/** Re-apply the runtime classes after React re-rendered the block wrapper's className. */
export const syncScrub = ( root ) => instances.get( root )?.sync();

/** Fetch the whole file as a Blob (smooth reverse seeking), up to `cap` bytes. */
const fetchBlob = async ( win, url, cap, signal ) => {
	const res = await win.fetch( url, { mode: 'cors', credentials: 'same-origin', signal } );
	if ( ! res.ok ) {
		throw new Error( 'http' );
	}
	const type = res.headers.get( 'content-type' ) || 'video/mp4';
	if ( ( Number( res.headers.get( 'content-length' ) ) || 0 ) > cap ) {
		throw new Error( 'cap' );
	}
	if ( ! res.body?.getReader ) {
		const b = await res.blob();
		if ( b.size > cap ) {
			throw new Error( 'cap' );
		}
		return b;
	}
	const reader = res.body.getReader();
	const parts = [];
	let total = 0;
	for ( ;; ) {
		const { done, value } = await reader.read();
		if ( done ) {
			break;
		}
		total += value.length;
		if ( total > cap ) {
			reader.cancel();
			throw new Error( 'cap' );
		}
		parts.push( value );
	}
	return new win.Blob( parts, { type } );
};

export const initScrub = ( root, settings = {} ) => {
	const pin = root?.querySelector( ':scope > .psbScrub__pin' );
	if ( ! pin ) {
		return () => {};
	}
	const { win, doc } = viewOf( root );
	const q = ( s ) => pin.querySelector( s );
	const media = q( '.psbScrub__media' );
	const video = q( '.psbScrub__video' );
	const poster = q( '.psbScrub__poster' );
	const intro = q( '.psbScrub__intro' );
	const steps = [ ...pin.querySelectorAll( '.psbScrub__step' ) ];
	const ticks = [ ...pin.querySelectorAll( '.psbScrub__tick' ) ];
	const counter = q( '.psbScrub__counter' );
	const toggle = q( '.psbScrub__toggle' );
	const editor = !! settings.editor;

	const cfg = {
		hs: clamp( numOr( settings.hs, 4 ), 0, 40 ) / 100,
		he: clamp( numOr( settings.he, 10 ), 0, 40 ) / 100,
		sm: clamp( numOr( settings.sm, 75 ), 0, 95 ) / 100,
		ts: Math.max( 0, numOr( settings.ts, 0 ) ),
		te: Math.max( 0, numOr( settings.te, 0 ) ),
		rev: 'r' === settings.dir,
		manual: 'manual' === settings.tm,
		io: clamp( numOr( settings.io, 10 ), 3, 40 ) / 100,
		intro: false !== settings.intro && !! intro,
		f: clamp( numOr( settings.f, 5 ), 1, 15 ) / 100,
		hl: false !== settings.hl,
		ct: settings.ct || 'none',
		ld: clamp( numOr( settings.ld, 150 ), 50, 300 ),
		fl: false !== settings.fl,
		fm: clamp( numOr( settings.fm, 15 ), 2, 40 ) * 1048576,
		mm: settings.mm || 'scrub',
		rm: settings.rm || 'poster',
	};

	// ── Runtime classes (kept in a set so the editor can re-apply them) ──────
	const on = new Set();
	const cls = ( c, v = true ) => {
		if ( v ) {
			on.add( c );
		} else {
			on.delete( c );
		}
		root.classList.toggle( c, v );
	};
	let active = -1;
	const sync = () => {
		on.forEach( ( c ) => root.classList.add( c ) );
		steps.forEach( ( li, i ) => li.classList.toggle( 'is-active', i === active ) );
		ticks.forEach( ( t, i ) => t.classList.toggle( 'is-active', i === active ) );
	};

	const vars = {};
	const setVar = ( el, name, v, key = name ) => {
		if ( vars[ key ] !== v ) {
			vars[ key ] = v;
			el.style.setProperty( name, v );
		}
	};

	// ── Step timing (E5): one window per step, in the 0–1 progress of the scene ─
	const N = steps.length;
	const wins = steps.map( ( li, i ) => {
		let a;
		let b;
		if ( cfg.manual ) {
			a = clamp( numOr( li.dataset.start, 0 ) / 100 );
			b = clamp( numOr( li.dataset.end, 100 ) / 100 );
			if ( b <= a ) {
				b = Math.min( 1, a + 0.05 );
			}
		} else {
			const w0 = cfg.intro ? cfg.io : cfg.hs;
			const seg = Math.max( 0.001, 1 - cfg.he / 2 - w0 ) / Math.max( 1, N );
			a = w0 + i * seg;
			b = a + seg;
		}
		const hold = cfg.hl && i === N - 1;
		return { a, b: hold ? 1 : b, f: Math.min( cfg.f, ( ( hold ? 1 : b ) - a ) / 2 ), hold };
	} );
	const visOf = ( w, s ) => Math.min( smooth( ramp( s, w.a, w.a + w.f ) ), w.hold ? 1 : 1 - smooth( ramp( s, w.b - w.f, w.b ) ) );
	const introVis = ( s ) => 1 - smooth( ramp( s, cfg.io - cfg.f, cfg.io ) );

	// ── Video: target time + one seek in flight (E3) ──────────────────────────
	let want = 0;
	const span = () => {
		const d = Number.isFinite( video?.duration ) ? video.duration : 0;
		const t0 = Math.min( cfg.ts, d );
		return [ t0, cfg.te > 0 ? Math.max( t0, Math.min( cfg.te, d ) ) : d ];
	};
	// Smooth playback: seeking must decode from the previous keyframe, and most
	// stock / camera files have one only every 2–6 s, so seek-scrubbing such a file
	// shows ~10 fps. Scrolling forward therefore *plays* the film at the scroll's
	// speed (the decoder runs every frame, so any file is smooth); only
	// backward moves, big jumps and play failures use seeks.
	let canPlay = true; // false once the browser refused play() (e.g. iOS Low Power Mode)
	let driving = false; // we started the current playback (never pause the iOS prime)
	let played = false; // reached the current spot by playing (small overshoot is fine)
	let wantVel = 0; // video seconds per second the scroll currently asks for
	let wantPrev = null;
	let wantT = 0;
	let chase = 0;
	const PLAY_GAP = 2.5; // further ahead than this (s) → jump instead
	const now = () => win.performance?.now() ?? Date.now();
	const stopPlay = () => {
		if ( chase ) {
			win.cancelAnimationFrame( chase );
			chase = 0;
		}
		if ( driving ) {
			driving = false;
			if ( video && ! video.paused && 'scrub' === mode ) {
				video.pause();
			}
		}
	};
	const chaseFrame = () => {
		chase = 0;
		if ( now() - wantT > 60 ) {
			wantVel = 0; // the scroll has settled
		}
		seekNow();
	};
	const seekNow = () => {
		if ( ! video || video.readyState < 1 || 'scrub' !== mode ) {
			return;
		}
		const gap = want - video.currentTime;
		// Keep rolling (no pause/play every frame) while the scroll still moves forward.
		const rolling = driving && ! video.paused && wantVel > 0.15 && gap > -0.08;
		if ( canPlay && primed && ! video.seeking && video.readyState >= 2 && ( gap > 1 / 30 || rolling ) && gap < PLAY_GAP ) {
			// Ahead: play toward the target — the scroll's own speed plus a catch-up term.
			const rate = clamp( Math.max( 0, wantVel ) + gap / 0.12, 0.25, 16 );
			if ( Math.abs( video.playbackRate - rate ) > rate * 0.06 ) {
				try {
					video.playbackRate = rate;
				} catch ( e ) {
					// rate out of the browser's range — the clamp keeps this rare
				}
			}
			driving = true;
			if ( video.paused ) {
				const pr = video.play?.();
				pr?.catch?.( ( e ) => {
					if ( 'NotAllowedError' === e?.name || 'NotSupportedError' === e?.name ) {
						canPlay = false; // e.g. iOS Low Power Mode: seeks only
					}
				} );
			}
			played = true;
			if ( ! chase ) {
				chase = win.requestAnimationFrame( chaseFrame );
			}
			return;
		}
		stopPlay();
		if ( video.seeking ) {
			return;
		}
		// A hair past the target after playing is invisible — seeking back would stall.
		if ( played && gap <= 1 / 30 && gap > -0.15 ) {
			return;
		}
		if ( Math.abs( gap ) > 1 / 60 ) {
			played = false;
			try {
				video.currentTime = want;
			} catch ( e ) {
				// not seekable yet — the next seeked / scroll retries
			}
		}
	};

	// ── Paint everything from the smoothed progress s ─────────────────────────
	let lastS = 0;
	const lastV = steps.map( () => -1 );
	let lastIntro = -1;
	let counterText = counter?.textContent || '';
	const setActive = ( i ) => {
		if ( i !== active ) {
			active = i;
			sync();
		}
	};
	const writeV = ( el, v, prev ) => {
		if ( Math.abs( v - prev ) > 0.001 || ( v !== prev && ( 0 === v || 1 === v ) ) ) {
			el.style.setProperty( '--v', v.toFixed( 3 ) );
			return v;
		}
		return prev;
	};
	const paint = ( s ) => {
		lastS = s;
		const vp = ramp( s, cfg.hs, 1 - cfg.he );
		const dir = cfg.rev ? 1 - vp : vp;
		let best = -1;
		let bestV = 0.5;
		let amax = 0;
		wins.forEach( ( w, i ) => {
			const v = visOf( w, s );
			lastV[ i ] = writeV( steps[ i ], v, lastV[ i ] );
			if ( v > bestV ) {
				bestV = v;
				best = i;
			}
			amax = Math.max( amax, v );
		} );
		if ( intro ) {
			const v = cfg.intro ? introVis( s ) : 0;
			lastIntro = writeV( intro, v, lastIntro );
			amax = Math.max( amax, v );
		}
		setActive( best );
		setVar( root, '--psb-vs-p', s.toFixed( 4 ) );
		setVar( root, '--psb-vs-vp', vp.toFixed( 4 ) );
		setVar( root, '--psb-vs-a', amax.toFixed( 3 ) );

		const [ t0, t1 ] = span();
		want = t0 + dir * ( t1 - t0 );
		const tNow = now();
		if ( null !== wantPrev && tNow > wantT ) {
			const v = ( ( want - wantPrev ) / ( tNow - wantT ) ) * 1000;
			wantVel += ( v - wantVel ) * 0.3; // light filter: frame times jitter
		}
		wantPrev = want;
		wantT = tNow;
		seekNow();

		if ( counter && 'none' !== cfg.ct ) {
			const t = Math.floor( want );
			const text = 'steps' === cfg.ct ? `${ best < 0 ? '00' : pad2( best + 1 ) } / ${ pad2( N ) }` : 'time' === cfg.ct ? `${ pad2( Math.floor( t / 60 ) ) }:${ pad2( t % 60 ) }` : `${ Math.round( s * 100 ) }%`;
			if ( text !== counterText ) {
				counterText = text;
				counter.textContent = text;
			}
		}
	};

	// ── Smoothing (E2): s follows the raw pin progress p on a critically damped spring ─
	// A plain "ease toward the target" jumps at every wheel notch and then slows down,
	// so the film ran fast-slow-fast. The spring carries its speed (vel) between
	// notches: steady pace while scrolling, gentle start and stop, no overshoot.
	let p = 0;
	let s = null;
	let vel = 0;
	let raf = 0;
	let lastT = 0;
	const glide = cfg.sm * 0.4; // seconds to catch up (Smoothness 75% → 0.3 s)
	const frame = ( now ) => {
		raf = 0;
		const dt = ( lastT ? Math.min( 100, now - lastT ) : 16.67 ) / 1000;
		lastT = now;
		if ( null === s || glide <= 0.01 ) {
			s = p;
			vel = 0;
		} else {
			// Critically damped spring step (Game Programming Gems 4, "smooth damp").
			const w = 2 / glide;
			const x = w * dt;
			const e = 1 / ( 1 + x + 0.48 * x * x + 0.235 * x * x * x );
			const d = s - p;
			const tmp = ( vel + w * d ) * dt;
			vel = ( vel - w * tmp ) * e;
			s = clamp( p + ( d + tmp ) * e );
			if ( Math.abs( p - s ) < 0.0002 && Math.abs( vel ) < 0.002 ) {
				s = p;
				vel = 0;
			}
		}
		paint( s );
		if ( s !== p ) {
			raf = win.requestAnimationFrame( frame );
		} else {
			lastT = 0; // settled: the loop sleeps until the next scroll
		}
	};

	// ── Layout (scrub = pinned, or one of the static modes) ───────────────────
	const reduced = prefersReducedMotion( win );
	const isPhone = () => !! win.matchMedia?.( '(max-width: 767px)' ).matches;
	const modeOf = () => {
		if ( settings.showAll ) {
			return 'static';
		}
		if ( reduced ) {
			return 'reduced';
		}
		return isPhone() && 'scrub' !== cfg.mm ? cfg.mm : 'scrub';
	};
	const scroller = editor ? root.closest( '.interface-interface-skeleton__content' ) : null;
	const adminBar = () => parseFloat( win.getComputedStyle( doc.documentElement ).getPropertyValue( '--wp-admin--admin-bar--height' ) ) || 0;
	const pinTop = () => ( scroller ? scroller.getBoundingClientRect().top : adminBar() );
	const travel = () => Math.max( 1, root.offsetHeight - pin.offsetHeight );

	let mode = '';
	let stopPin = null;
	let holder = null;
	let pinChecked = false;
	const onProgress = ( v ) => {
		p = v;
		// Sticky silently fails under a wrapper that clips (or a transformed one): hold the pin ourselves.
		if ( ! holder && ! pinChecked && v > 0.02 && v < 0.98 ) {
			pinChecked = true;
			if ( Math.abs( pin.getBoundingClientRect().top - pinTop() ) > 2 ) {
				holder = holdPin( root, pin, { top: pinTop, travel } );
				on.add( 'is-held' );
			}
		}
		if ( null === s ) {
			s = v; // no glide on load / reload mid-section
			paint( s );
		} else if ( ! raf ) {
			raf = win.requestAnimationFrame( frame );
		}
	};
	const unpin = () => {
		stopPlay();
		if ( video ) {
			video.playbackRate = 1;
		}
		played = false;
		wantPrev = null;
		wantVel = 0;
		stopPin?.();
		holder?.();
		stopPin = null;
		holder = null;
		on.delete( 'is-held' );
		if ( raf ) {
			win.cancelAnimationFrame( raf );
			raf = 0;
		}
	};

	// ── Loading (E4): nothing but the poster until the section is near ────────
	let dead = false;
	let requested = false;
	let primed = false;
	let inView = false;
	let blobUrl = '';
	let userPaused = false;
	const timers = [];
	const fetchCtl = win.AbortController ? new win.AbortController() : null;
	const conn = win.navigator?.connection;
	const lowData = !! conn && ( !! conn.saveData || /2g$/.test( conn.effectiveType || '' ) );

	const fallback = () => {
		cls( 'is-fallback' );
		cls( 'is-loading', false );
	};
	const ready = () => {
		if ( ! on.has( 'is-fallback' ) ) {
			cls( 'is-ready' );
		}
		cls( 'is-loading', false );
	};
	const prep = () => {
		video.muted = true;
		video.defaultMuted = true;
		video.playsInline = true;
		video.setAttribute( 'muted', '' );
		video.setAttribute( 'playsinline', '' );
	};
	const setSrc = ( url, stream ) => {
		if ( stream ) {
			video.preload = 'reduced' === mode ? 'metadata' : 'auto';
		}
		video.src = url;
		cls( 'is-loading' );
		const isBlob = url.startsWith( 'blob:' );
		// iOS Low Power Mode never paints; slow or broken loads give up after 8 s → poster.
		// (readyState dips while seeking, so only a video that never painted counts.)
		const stuck = () => ! on.has( 'is-ready' ) && video.readyState < 2 && 'scrub' === mode;
		timers.push( win.setTimeout( () => inView && isBlob && stuck() && fallback(), 3000 ) );
		timers.push( win.setTimeout( () => stuck() && fallback(), 8000 ) );
	};
	const load = async () => {
		const url = ( isPhone() && video?.dataset.srcM ) || video?.dataset.src || '';
		if ( requested || ! url ) {
			return;
		}
		requested = true;
		prep();
		if ( ! cfg.fl || 'scrub' !== mode || ! win.fetch || ! win.URL?.createObjectURL ) {
			setSrc( url, true );
			return;
		}
		try {
			let src;
			if ( editor ) {
				if ( ! editorBlobs.has( url ) ) {
					editorBlobs.set( url, fetchBlob( win, url, cfg.fm ).then( ( b ) => win.URL.createObjectURL( b ) ) );
				}
				src = await editorBlobs.get( url );
			} else {
				blobUrl = win.URL.createObjectURL( await fetchBlob( win, url, cfg.fm, fetchCtl?.signal ) );
				src = blobUrl;
			}
			if ( ! dead ) {
				setSrc( src, false );
			}
		} catch ( e ) {
			if ( editor ) {
				editorBlobs.delete( url );
			}
			if ( ! dead ) {
				setSrc( url, true ); // CORS / network / too big → stream it
			}
		}
	};

	const onMeta = () => {
		if ( 'scrub' !== mode ) {
			cls( 'is-loading', false ); // autoplay / reduced-motion video: nothing to scrub
			return;
		}
		if ( ! primed ) {
			primed = true;
			// iOS paints seeked frames only once the video has played: play → pause ("prime").
			const pr = video.play?.();
			if ( pr?.then ) {
				pr.then( () => {
					if ( ! driving ) {
						video.pause();
					}
					seekNow();
				}, ( e ) => {
					if ( 'NotAllowedError' === e?.name ) {
						canPlay = false;
					}
				} );
			}
		}
		paint( lastS );
	};
	const onData = () => {
		if ( 'scrub' === mode ) {
			seekNow();
			ready();
		} else {
			autoplay();
		}
	};
	const onSeeked = () => {
		ready();
		seekNow(); // only the latest target is kept while a seek is in flight
	};
	const onPlayState = () => {
		if ( ! toggle || toggle.hidden ) {
			return;
		}
		const playing = ! video.paused;
		toggle.setAttribute( 'aria-pressed', String( ! playing ) );
		toggle.setAttribute( 'aria-label', ( playing ? toggle.dataset.lPause : toggle.dataset.lPlay ) || '' );
		cls( 'is-playing', playing );
		if ( playing ) {
			ready();
		}
	};
	const autoplay = () => {
		if ( 'autoplay' !== mode ) {
			return;
		}
		if ( visibleRatio >= 0.35 && ! userPaused ) {
			video.play?.()?.catch?.( () => {} );
		} else {
			video.pause();
		}
	};
	const onToggle = () => {
		if ( video.paused ) {
			userPaused = false;
			video.play?.()?.catch?.( () => {} );
		} else {
			userPaused = true; // sticky: no auto-resume
			video.pause();
		}
	};
	if ( video ) {
		video.addEventListener( 'loadedmetadata', onMeta );
		video.addEventListener( 'loadeddata', onData );
		video.addEventListener( 'seeked', onSeeked );
		video.addEventListener( 'error', fallback );
		video.addEventListener( 'play', onPlayState );
		video.addEventListener( 'pause', onPlayState );
	}
	toggle?.addEventListener( 'click', onToggle );

	// Near-viewport loader + on-screen ratio (autoplay, Low Power check).
	let visibleRatio = 0;
	let near = null;
	let seen = null;
	if ( win.IntersectionObserver ) {
		near = new win.IntersectionObserver( ( en ) => en.some( ( e ) => e.isIntersecting ) && wantsVideo() && load(), { rootMargin: `${ cfg.ld }% 0px` } );
		seen = new win.IntersectionObserver( ( en ) => {
			en.forEach( ( e ) => {
				inView = e.isIntersecting;
				visibleRatio = e.intersectionRatio;
			} );
			autoplay();
		}, { threshold: [ 0, 0.35 ] } );
		seen.observe( root );
	}
	const wantsVideo = () => ! lowData && ( 'scrub' === mode || 'autoplay' === mode || ( 'reduced' === mode && 'video' === cfg.rm ) );

	const layout = () => {
		const next = modeOf();
		if ( next === mode ) {
			return;
		}
		unpin();
		mode = next;
		cls( 'is-static', 'static' === mode );
		if ( toggle ) {
			toggle.hidden = 'autoplay' !== mode;
			onPlayState();
		}
		if ( video ) {
			video.loop = 'autoplay' === mode;
			if ( 'autoplay' !== mode && ! video.paused && primed ) {
				video.pause();
			}
		}
		if ( 'reduced' === mode ) {
			setVar( root, '--psb-vs-a', '1' );
			if ( 'video' === cfg.rm && video && ! lowData ) {
				// The visitor may play it themselves; it never autoplays.
				video.controls = true;
				video.preload = 'metadata';
				video.removeAttribute( 'aria-hidden' );
				video.removeAttribute( 'tabindex' );
				media?.removeAttribute( 'aria-hidden' );
				if ( poster?.currentSrc || poster?.src ) {
					video.poster = poster.currentSrc || poster.src;
				}
				ready();
			}
		}
		if ( 'scrub' === mode ) {
			wins.forEach( ( w, i ) => ticks[ i ]?.style.setProperty( '--at', w.a.toFixed( 4 ) ) );
			s = null;
			vel = 0;
			stopPin = trackPin( root, onProgress, { smooth: false, top: pinTop, travel } );
			if ( clipsSticky( root ) ) {
				holder = holdPin( root, pin, { top: pinTop, travel } );
				on.add( 'is-held' );
			}
		} else {
			setActive( -1 );
		}
		if ( video && lowData && 'poster' !== mode ) {
			fallback(); // Save-Data / 2G: poster only
		}
		if ( wantsVideo() ) {
			if ( editor || ! near ) {
				load();
			} else {
				near.unobserve( root );
				near.observe( root );
			}
		}
		autoplay();
	};

	// Keyboard (E5): focusing content of a hidden step scrolls to its moment.
	const scrollToProgress = ( x ) => {
		const delta = root.getBoundingClientRect().top - pinTop() + x * travel();
		( scroller || win ).scrollBy( { top: delta, behavior: reduced ? 'auto' : 'smooth' } );
	};
	const scrollTo = ( i ) => {
		if ( 'scrub' === mode && wins[ i ] ) {
			scrollToProgress( ( wins[ i ].a + wins[ i ].b ) / 2 );
		}
	};
	const onFocus = ( e ) => {
		if ( 'scrub' !== mode ) {
			return;
		}
		const host = e.target?.closest?.( '.psbScrub__step, .psbScrub__intro' );
		if ( ! host ) {
			return;
		}
		if ( host === intro ) {
			if ( lastIntro < 0.5 ) {
				scrollToProgress( 0 );
			}
		} else if ( ! host.classList.contains( 'is-active' ) ) {
			scrollTo( steps.indexOf( host ) );
		}
	};
	pin.addEventListener( 'focusin', onFocus );

	cls( 'is-js' );
	layout();
	const ro = win.ResizeObserver ? new win.ResizeObserver( layout ) : null;
	ro?.observe( root );
	win.addEventListener( 'resize', layout );
	instances.set( root, { sync, scrollTo, progress: () => lastS } );

	return () => {
		dead = true;
		unpin();
		ro?.disconnect();
		near?.disconnect();
		seen?.disconnect();
		timers.forEach( ( t ) => win.clearTimeout( t ) );
		fetchCtl?.abort();
		win.removeEventListener( 'resize', layout );
		pin.removeEventListener( 'focusin', onFocus );
		toggle?.removeEventListener( 'click', onToggle );
		if ( toggle ) {
			toggle.hidden = true;
		}
		if ( video ) {
			[ [ 'loadedmetadata', onMeta ], [ 'loadeddata', onData ], [ 'seeked', onSeeked ], [ 'error', fallback ], [ 'play', onPlayState ], [ 'pause', onPlayState ] ].forEach( ( [ ev, fn ] ) => video.removeEventListener( ev, fn ) );
			video.pause();
			video.controls = false;
			video.loop = false;
			video.removeAttribute( 'poster' );
			if ( video.getAttribute( 'src' ) ) {
				video.removeAttribute( 'src' );
				video.load();
			}
		}
		if ( blobUrl ) {
			win.URL.revokeObjectURL( blobUrl );
		}
		instances.delete( root );
		root.classList.remove( ...RUNTIME );
		[ '--psb-vs-p', '--psb-vs-vp', '--psb-vs-a' ].forEach( ( v ) => root.style.removeProperty( v ) );
		[ ...steps, intro ].forEach( ( el ) => el?.style.removeProperty( '--v' ) );
		steps.forEach( ( li ) => li.classList.remove( 'is-active' ) );
		ticks.forEach( ( t ) => {
			t.classList.remove( 'is-active' );
			t.style.removeProperty( '--at' );
		} );
	};
};
