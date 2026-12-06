import { __ } from '@wordpress/i18n';
import { PanelBody, RangeControl } from '@wordpress/components';

import { Background, ColorControl } from '../../../../../../../bpl-tools/Components';
import { withBgUrl, withoutBgUrl } from '../../../../../utils/defaultBackground';

const Style = ( { attributes, setAttributes } ) => {
	const { background, overlayColor, bgSpeed, textColor } = attributes;
	const set = ( key ) => ( v ) => setAttributes( { [ key ]: v } );

	return (
		<PanelBody className="bPlPanelBody" title={ __( 'Background', 'parallax-section' ) } initialOpen={ true }>
			<Background label={ __( 'Background', 'parallax-section' ) } value={ withBgUrl( background ) } onChange={ ( v ) => setAttributes( { background: withoutBgUrl( v ) } ) } />
			<ColorControl className="mt20" label={ __( 'Overlay', 'parallax-section' ) } value={ overlayColor } defaultColor="rgba(7, 11, 24, 0.55)" onChange={ set( 'overlayColor' ) } />
			<RangeControl
				className="mt20"
				label={ __( 'Background speed', 'parallax-section' ) }
				help={ __( 'The background moves as its own layer. 0 = still, negative = opposite direction.', 'parallax-section' ) }
				value={ bgSpeed }
				onChange={ set( 'bgSpeed' ) }
				min={ -1 }
				max={ 1 }
				step={ 0.05 }
			/>
			<ColorControl className="mt20" label={ __( 'Text colour', 'parallax-section' ) } value={ textColor } defaultColor="#ffffff" onChange={ set( 'textColor' ) } />
		</PanelBody>
	);
};

export default Style;
