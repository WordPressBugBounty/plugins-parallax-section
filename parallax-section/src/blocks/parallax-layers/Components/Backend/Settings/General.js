import { __ } from '@wordpress/i18n';
import { PanelBody, PanelRow, RangeControl, SelectControl, ToggleControl, __experimentalUnitControl as UnitControl } from '@wordpress/components';

import { BButtonGroup, BoxControl, Device, Label } from '../../../../../../../bpl-tools/Components';

const General = ( { attributes, setAttributes, device } ) => {
	const { minHeight, contentWidth, maxWidth, verticalAlign, textAlign, padding, gap, intensity, autoDepth, smooth, mobileMode, clip, editorMotion } = attributes;
	const set = ( key ) => ( v ) => setAttributes( { [ key ]: v } );
	const setDevice = ( key, value ) => ( v ) => setAttributes( { [ key ]: { ...( value || {} ), [ device ]: v } } );

	return (
		<>
			<PanelBody className="bPlPanelBody" title={ __( 'Layout', 'parallax-section' ) } initialOpen={ true }>
				<PanelRow>
					<Label className="">{ __( 'Min height', 'parallax-section' ) }</Label>
					<Device />
				</PanelRow>
				<UnitControl
					value={ minHeight?.[ device ] || '' }
					onChange={ setDevice( 'minHeight', minHeight ) }
					units={ [ { value: 'vh', label: 'vh' }, { value: 'px', label: 'px' }, { value: 'em', label: 'em' } ] }
				/>

				<BButtonGroup
					className="mt20"
					label={ __( 'Content width', 'parallax-section' ) }
					value={ contentWidth }
					onChange={ set( 'contentWidth' ) }
					options={ [ { label: __( 'Boxed', 'parallax-section' ), value: 'boxed' }, { label: __( 'Full', 'parallax-section' ), value: 'full' } ] }
				/>
				{ 'boxed' === contentWidth && (
					<UnitControl label={ __( 'Max width', 'parallax-section' ) } labelPosition="left" value={ maxWidth } onChange={ set( 'maxWidth' ) } />
				) }

				<SelectControl
					className="mt20"
					label={ __( 'Vertical align', 'parallax-section' ) }
					labelPosition="left"
					value={ verticalAlign }
					onChange={ set( 'verticalAlign' ) }
					options={ [ { label: __( 'Top', 'parallax-section' ), value: 'top' }, { label: __( 'Center', 'parallax-section' ), value: 'center' }, { label: __( 'Bottom', 'parallax-section' ), value: 'bottom' } ] }
				/>
				<BButtonGroup
					className="mt20"
					label={ __( 'Text align', 'parallax-section' ) }
					value={ textAlign }
					onChange={ set( 'textAlign' ) }
					options={ [ { label: __( 'Left', 'parallax-section' ), value: 'left' }, { label: __( 'Center', 'parallax-section' ), value: 'center' }, { label: __( 'Right', 'parallax-section' ), value: 'right' } ] }
				/>
				<UnitControl className="mt20" label={ __( 'Gap between layers', 'parallax-section' ) } labelPosition="left" value={ gap } onChange={ set( 'gap' ) } />

				<PanelRow className="mt20">
					<Label className="">{ __( 'Padding', 'parallax-section' ) }</Label>
					<Device />
				</PanelRow>
				<BoxControl values={ padding?.[ device ] } onChange={ setDevice( 'padding', padding ) } />
			</PanelBody>

			<PanelBody className="bPlPanelBody" title={ __( 'Parallax motion', 'parallax-section' ) } initialOpen={ true }>
				<p className="psbLayersHelp">
					{ __( 'Every block inside is a layer. Select one to set its own speed in its "Parallax Layer" panel.', 'parallax-section' ) }
				</p>
				<RangeControl
					label={ __( 'Intensity (%)', 'parallax-section' ) }
					value={ intensity }
					onChange={ set( 'intensity' ) }
					min={ 0 }
					max={ 200 }
					step={ 5 }
				/>
				<ToggleControl
					label={ __( 'Auto depth', 'parallax-section' ) }
					help={ __( 'Layers without their own speed get a front-to-back stagger.', 'parallax-section' ) }
					checked={ autoDepth }
					onChange={ set( 'autoDepth' ) }
				/>
				<ToggleControl label={ __( 'Smooth motion', 'parallax-section' ) } checked={ smooth } onChange={ set( 'smooth' ) } />
				<BButtonGroup
					className="mt10"
					label={ __( 'On mobile', 'parallax-section' ) }
					value={ mobileMode }
					onChange={ set( 'mobileMode' ) }
					options={ [ { label: __( 'Full', 'parallax-section' ), value: 'full' }, { label: __( 'Reduced', 'parallax-section' ), value: 'reduced' }, { label: __( 'Off', 'parallax-section' ), value: 'off' } ] }
				/>
				<ToggleControl
					className="mt10"
					label={ __( 'Clip overflow', 'parallax-section' ) }
					help={ __( 'Keep moving layers inside the section.', 'parallax-section' ) }
					checked={ clip }
					onChange={ set( 'clip' ) }
				/>
				<ToggleControl
					label={ __( 'Preview motion in the editor', 'parallax-section' ) }
					help={ __( 'Turn off to keep layers still while editing.', 'parallax-section' ) }
					checked={ editorMotion }
					onChange={ set( 'editorMotion' ) }
				/>
			</PanelBody>
		</>
	);
};

export default General;
