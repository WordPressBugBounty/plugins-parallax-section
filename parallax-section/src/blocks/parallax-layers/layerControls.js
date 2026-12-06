/**
 * "Parallax Layer" settings for the blocks inside Parallax Layers.
 *
 * Stored on the inner block itself as a `psbLayer` attribute ({ speed, axis,
 * fade }). It only lives in the block's comment delimiter, never in its saved
 * HTML, so the content stays valid if this plugin is turned off. The attribute
 * is also registered server-side (PHP `register_block_type_args`) so dynamic
 * blocks don't reject it.
 */
import { __ } from '@wordpress/i18n';
import { addFilter } from '@wordpress/hooks';
import { createHigherOrderComponent } from '@wordpress/compose';
import { InspectorControls } from '@wordpress/block-editor';
import { dispatch, useSelect } from '@wordpress/data';
import { getBlockTypes, store as blocksStore } from '@wordpress/blocks';
import { Button, PanelBody, RangeControl, SelectControl, ToggleControl } from '@wordpress/components';

import { autoSpeed } from '../../utils/motion/layers';

const PARENT = 'psb/parallax-layers';
const ATTR = { psbLayer: { type: 'object' } };

// Blocks registered from now on…
addFilter( 'blocks.registerBlockType', 'psb/parallax-layers/attribute', ( settings ) => (
	settings.attributes?.psbLayer ? settings : { ...settings, attributes: { ...settings.attributes, ...ATTR } }
) );

// …and blocks some other script registered before this one loaded.
const missing = getBlockTypes().filter( ( t ) => ! t.attributes?.psbLayer );
if ( missing.length ) {
	dispatch( blocksStore ).addBlockTypes( missing.map( ( t ) => ( { ...t, attributes: { ...t.attributes, ...ATTR } } ) ) );
}

const LayerPanel = ( { attributes, setAttributes, index, autoDepth } ) => {
	const layer = attributes.psbLayer || {};
	const set = ( patch ) => {
		const next = { ...layer, ...patch };
		Object.keys( next ).forEach( ( k ) => ( undefined === next[ k ] || null === next[ k ] || false === next[ k ] || ( 'axis' === k && 'y' === next[ k ] ) ) && delete next[ k ] );
		setAttributes( { psbLayer: Object.keys( next ).length ? next : undefined } );
	};
	const isAuto = 'number' !== typeof layer.speed;
	const shown = isAuto ? ( autoDepth ? autoSpeed( index ) : 0 ) : layer.speed;

	return (
		<InspectorControls>
			<PanelBody className="bPlPanelBody psbLayerPanel" title={ __( 'Parallax Layer', 'parallax-section' ) } initialOpen={ true }>
				<RangeControl
					label={ isAuto ? __( 'Speed (Auto)', 'parallax-section' ) : __( 'Speed', 'parallax-section' ) }
					help={ __( 'Higher = moves more. Negative = moves against the scroll.', 'parallax-section' ) }
					value={ shown }
					onChange={ ( v ) => set( { speed: 'number' === typeof v ? v : undefined } ) }
					min={ -1 }
					max={ 1 }
					step={ 0.05 }
				/>
				{ ! isAuto && (
					<Button variant="link" onClick={ () => set( { speed: undefined } ) }>
						{ __( 'Back to Auto', 'parallax-section' ) }
					</Button>
				) }
				<SelectControl
					className="mt10"
					label={ __( 'Direction', 'parallax-section' ) }
					value={ layer.axis || 'y' }
					onChange={ ( v ) => set( { axis: v } ) }
					options={ [ { label: __( 'Vertical', 'parallax-section' ), value: 'y' }, { label: __( 'Horizontal', 'parallax-section' ), value: 'x' } ] }
				/>
				<ToggleControl
					label={ __( 'Fade while moving', 'parallax-section' ) }
					checked={ !! layer.fade }
					onChange={ ( v ) => set( { fade: v } ) }
				/>
			</PanelBody>
		</InspectorControls>
	);
};

addFilter(
	'editor.BlockEdit',
	'psb/parallax-layers/layer-panel',
	createHigherOrderComponent( ( BlockEdit ) => ( props ) => {
		const info = useSelect(
			( select ) => {
				if ( ! props.isSelected ) {
					return null;
				}
				const store = select( 'core/block-editor' );
				const parentId = store.getBlockRootClientId( props.clientId );
				if ( ! parentId || PARENT !== store.getBlockName( parentId ) ) {
					return null;
				}
				return {
					index: store.getBlockIndex( props.clientId ),
					autoDepth: false !== store.getBlockAttributes( parentId )?.autoDepth,
				};
			},
			[ props.clientId, props.isSelected ]
		);

		return (
			<>
				<BlockEdit { ...props } />
				{ info && <LayerPanel { ...props } { ...info } /> }
			</>
		);
	}, 'withPsbLayerPanel' )
);
