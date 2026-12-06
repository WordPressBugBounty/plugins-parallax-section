/**
 * Parallax Layers motion: moves a background element and a list of layer
 * elements by scroll progress (see engine.js). Shared by the front end
 * (layers = server-rendered .psbLayer wrappers) and the editor (layers = the
 * inner block elements).
 *
 * settings: { intensity, bgSpeed, autoDepth, smooth, mobileMode }
 * layers:   [ { el, speed: number|null, axis: 'y'|'x', fade: bool } ]
 *           el may be a function returning the element (the editor's inner
 *           blocks can mount after the container), resolved on every frame.
 */
import { mobileScale, trackScroll, viewOf } from './engine';

export const RANGE = 240; // px a speed-1 layer travels at full intensity, from centre to edge

// Speed for layers left on "Auto": a gentle front-to-back stagger.
export const autoSpeed = ( index ) => Math.min( 0.12 + index * 0.1, 0.6 );

export const resolveSpeed = ( layer, index, autoDepth ) => {
	const speed = Number( layer.speed );
	if ( null !== layer.speed && '' !== layer.speed && undefined !== layer.speed && ! Number.isNaN( speed ) ) {
		return speed;
	}
	return autoDepth ? autoSpeed( index ) : 0;
};

// How far the background must overhang so it never shows an edge (px).
export const bgOverhang = ( bgSpeed, intensity ) => Math.ceil( Math.abs( Number( bgSpeed ) || 0 ) * RANGE * ( ( Number( intensity ) || 0 ) / 100 ) * 1.25 ) + 2;

export const initLayers = ( root, bg, layers, settings = {} ) => {
	if ( ! root ) {
		return () => {};
	}
	const { win } = viewOf( root );
	const { intensity = 100, bgSpeed = 0.3, autoDepth = true, smooth = true, mobileMode = 'reduced' } = settings;

	const items = layers.map( ( layer, i ) => ( { ...layer, speed: resolveSpeed( layer, i, autoDepth ) } ) );
	const nodeOf = ( el ) => ( 'function' === typeof el ? el() : el );

	const apply = ( p ) => {
		const scale = mobileScale( win, mobileMode ) * ( ( Number( intensity ) || 0 ) / 100 );
		if ( bg ) {
			bg.style.translate = `0 ${ ( p * ( Number( bgSpeed ) || 0 ) * RANGE * scale ).toFixed( 2 ) }px`;
		}
		items.forEach( ( { el: ref, speed, axis, fade } ) => {
			const el = nodeOf( ref );
			if ( ! el ) {
				return;
			}
			const d = ( -p * speed * RANGE * scale ).toFixed( 2 );
			el.style.translate = 'x' === axis ? `${ d }px 0` : `0 ${ d }px`;
			el.style.opacity = fade ? String( Math.max( 0.15, 1 - Math.abs( p ) * 0.85 ) ) : '';
		} );
	};

	const stop = trackScroll( root, apply, { smooth } );

	return () => {
		stop();
		if ( bg ) {
			bg.style.translate = '';
		}
		items.forEach( ( { el: ref } ) => {
			const el = nodeOf( ref );
			if ( el ) {
				el.style.translate = '';
				el.style.opacity = '';
			}
		} );
	};
};
