/**
 * Editor-side builders for the block's CSS variables, classes and background.
 * render.php builds the exact same output in PHP — keep the two in sync.
 */
import { bgOverhang } from '../../../utils/motion/layers';
import { withBgUrl } from '../../../utils/defaultBackground';

const VALIGN = { top: 'flex-start', center: 'center', bottom: 'flex-end' };

// Strip characters that could break out of a CSS value.
export const cssVal = ( v ) => String( v ?? '' ).replace( /[;{}<>"]/g, '' ).trim();

const box = ( b ) => ( b ? [ 'top', 'right', 'bottom', 'left' ].map( ( s ) => cssVal( b[ s ] ) || '0' ).join( ' ' ) : '' );

export const bgStyle = ( bg = {} ) => {
	const { type = 'solid', color = '', gradient = '', image = {}, position = 'center center', size = 'cover', repeat = 'no-repeat', attachment = '', overlayColor = '' } = withBgUrl( bg ) || {};
	if ( 'gradient' === type ) {
		return { backgroundImage: cssVal( gradient ) };
	}
	if ( 'image' === type && image?.url ) {
		const s = {
			backgroundImage: `url("${ String( image.url ).replace( /["\\\s<>]/g, encodeURIComponent ) }")`,
			backgroundPosition: cssVal( position ),
			backgroundSize: cssVal( size ) || 'cover',
			backgroundRepeat: cssVal( repeat ) || 'no-repeat',
		};
		if ( attachment ) {
			s.backgroundAttachment = cssVal( attachment );
		}
		if ( overlayColor ) {
			s.backgroundColor = cssVal( overlayColor );
			s.backgroundBlendMode = 'overlay';
		}
		return s;
	}
	return { backgroundColor: cssVal( color ) };
};

export const layersVars = ( a ) => {
	const vars = {
		'--psb-mh-d': cssVal( a.minHeight?.desktop ),
		'--psb-mh-t': cssVal( a.minHeight?.tablet ),
		'--psb-mh-m': cssVal( a.minHeight?.mobile ),
		'--psb-pad-d': box( a.padding?.desktop ),
		'--psb-pad-t': box( a.padding?.tablet ),
		'--psb-pad-m': box( a.padding?.mobile ),
		'--psb-gap': cssVal( a.gap ),
		'--psb-max': 'boxed' === a.contentWidth ? cssVal( a.maxWidth ) || '1140px' : 'none',
		'--psb-valign': VALIGN[ a.verticalAlign ] || 'center',
		'--psb-talign': cssVal( a.textAlign ) || 'center',
		'--psb-color': cssVal( a.textColor ),
		'--psb-overlay': cssVal( a.overlayColor ) || 'transparent',
		'--psb-bg-over': `${ bgOverhang( a.bgSpeed, a.intensity ) }px`,
	};
	Object.keys( vars ).forEach( ( k ) => ! vars[ k ] && delete vars[ k ] );
	return vars;
};

export const layersClasses = ( a ) => [ 'psbLayers', a.clip ? 'has-clip' : '', a.textColor ? 'has-layer-color' : '' ].filter( Boolean ).join( ' ' );

export const motionSettings = ( a ) => ( {
	intensity: a.intensity,
	bgSpeed: a.bgSpeed,
	autoDepth: a.autoDepth,
	smooth: a.smooth,
	mobileMode: a.mobileMode,
} );
