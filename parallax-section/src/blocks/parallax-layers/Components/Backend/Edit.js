import { useEffect, useRef } from 'react';
import { __ } from '@wordpress/i18n';
import { useBlockProps, useInnerBlocksProps } from '@wordpress/block-editor';
import { useSelect, withSelect } from '@wordpress/data';

import Settings from './Settings/Settings';
import { initLayers } from '../../../../utils/motion/layers';
import { bgStyle, layersClasses, layersVars, motionSettings } from '../../utils/style';
import { MotionNote } from '../../../../utils/MotionNote';

// Inserted with Auto depth on, so it shows real depth straight away.
const TEMPLATE = [
	[ 'core/heading', { level: 2, textAlign: 'center', content: __( 'Depth you can feel', 'parallax-section' ) } ],
	[ 'core/paragraph', { align: 'center', content: __( 'Every block in this section is its own layer. Select one to set its parallax speed — or leave Auto depth on.', 'parallax-section' ) } ],
	[ 'core/buttons', { layout: { type: 'flex', justifyContent: 'center' } }, [
		[ 'core/button', { text: __( 'Get started', 'parallax-section' ) } ],
	] ],
];

const Edit = ( { attributes, setAttributes, clientId, device, isSelected } ) => {
	const { background, editorMotion, intensity, bgSpeed, autoDepth, smooth, mobileMode } = attributes;
	const ref = useRef( null );
	const innerRef = useRef( null );

	const blockProps = useBlockProps( { ref, className: layersClasses( attributes ), style: layersVars( attributes ) } );
	const innerBlocksProps = useInnerBlocksProps(
		{ ref: innerRef, className: 'psbLayers__inner' },
		// Own lock: the shortcode editor locks its root block, layers stay editable.
		{ template: TEMPLATE, templateLock: false }
	);

	// Direct inner blocks + their "Parallax Layer" settings (order = layer order).
	const layers = useSelect(
		( select ) => select( 'core/block-editor' ).getBlocks( clientId ).map( ( b ) => ( { id: b.clientId, ...( b.attributes?.psbLayer || {} ) } ) ),
		[ clientId ]
	);
	const layersKey = JSON.stringify( layers );

	useEffect( () => {
		if ( ! editorMotion ) {
			return undefined;
		}
		const root = ref.current;
		const bg = root?.querySelector( ':scope > .psbLayers__backdrop > .psbLayers__bg' );
		const list = layers.map( ( l ) => ( {
			el: () => innerRef.current?.querySelector( `:scope > [data-block="${ l.id }"]` ),
			speed: l.speed ?? null,
			axis: 'x' === l.axis ? 'x' : 'y',
			fade: !! l.fade,
		} ) );
		return initLayers( root, bg, list, motionSettings( attributes ) );
	}, [ layersKey, editorMotion, intensity, bgSpeed, autoDepth, smooth, mobileMode ] );

	return (
		<>
			<Settings attributes={ attributes } setAttributes={ setAttributes } device={ device } />

			<div { ...blockProps }>
				<MotionNote isSelected={ isSelected } />
				<div className="psbLayers__backdrop" aria-hidden="true">
					<div className="psbLayers__bg" style={ bgStyle( background ) } />
					<div className="psbLayers__overlay" />
				</div>
				<div { ...innerBlocksProps } />
			</div>
		</>
	);
};

export default withSelect( ( select ) => ( {
	device: select( 'core/editor' )?.getDeviceType?.()?.toLowerCase() || 'desktop',
} ) )( Edit );
