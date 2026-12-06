import './style.scss';
import { initLayers } from '../../utils/motion/layers';

// Front end: the HTML is server-rendered; this only adds the motion.
const init = ( root ) => {
	let settings = {};
	try {
		settings = JSON.parse( root.dataset.motion || '{}' );
	} catch ( e ) {
		settings = {}; // malformed data → defaults
	}

	const bg = root.querySelector( ':scope > .psbLayers__backdrop > .psbLayers__bg' );
	const layers = [ ...root.querySelectorAll( ':scope > .psbLayers__inner > .psbLayer' ) ].map( ( el ) => ( {
		el,
		speed: '' === el.dataset.speed || undefined === el.dataset.speed ? null : parseFloat( el.dataset.speed ),
		axis: 'x' === el.dataset.axis ? 'x' : 'y',
		fade: '1' === el.dataset.fade,
	} ) );

	initLayers( root, bg, layers, settings );
};

const start = () => document.querySelectorAll( '.wp-block-psb-parallax-layers' ).forEach( init );

if ( 'loading' === document.readyState ) {
	document.addEventListener( 'DOMContentLoaded', start );
} else {
	start();
}
