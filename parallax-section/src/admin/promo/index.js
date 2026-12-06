import { registerPlugin } from '@wordpress/plugins';
import { PluginDocumentSettingPanel as EditorPanel } from '@wordpress/editor';
import { PluginDocumentSettingPanel as EditPostPanel } from '@wordpress/edit-post';
import { useEffect } from 'react';
import { dispatch, select as selectStore, useSelect } from '@wordpress/data';
import { __ } from '@wordpress/i18n';

import './promo.scss';
import ProPromo from './ProPromo';
import SectionPicker from './SectionPicker';

// WordPress 6.6+ ships the panel slot in @wordpress/editor; older versions only in edit-post.
const DocumentPanel = EditorPanel || EditPostPanel;

const PLUGIN = 'psb-pro-promo';
const PICKER = 'psb-section-block';
// The ids the editor stores panel open/closed state under: `${ plugin }/${ panel }`.
const panelId = ( name ) => `${ PLUGIN }/${ name }`;

// Document panels start closed unless the editor's saved state says otherwise
// (`initialOpen` is ignored), so open the Section Block picker when the editor
// loads. The "More in Pro" panel is never opened for the user: it stays as
// they left it.
const openPanels = ( names ) => {
	for ( const store of [ 'core/editor', 'core/edit-post' ] ) {
		const sel = selectStore( store );
		if ( sel?.isEditorPanelOpened && dispatch( store )?.toggleEditorPanelOpened ) {
			names.forEach( ( name ) => {
				if ( ! sel.isEditorPanelOpened( panelId( name ) ) ) {
					dispatch( store ).toggleEditorPanelOpened( panelId( name ) );
				}
			} );
			return;
		}
	}
};

/**
 * Sidebar panels of the Parallax Section shortcode editor (loaded by PHP —
 * PSB_Enqueue — on the parallax-section post type only):
 *  - "Section Block" (everyone): choose which section the shortcode renders
 *    (the free sections);
 *  - "More in Parallax Section Pro" (users who can manage plugins): what the
 *    separate Pro plugin adds, with live demos.
 * The post-type check here is a second guard.
 */
const ShortcodePanels = () => {
	const { showPromo } = window.psbPromo || {};
	const postType = useSelect( ( select ) => select( 'core/editor' )?.getCurrentPostType?.(), [] );
	const isOurs = !! DocumentPanel && 'parallax-section' === postType;

	useEffect( () => {
		if ( isOurs ) {
			openPanels( [ PICKER ] );
		}
	}, [ isOurs ] );

	if ( ! isOurs ) {
		return null;
	}

	return (
		<>
			<DocumentPanel name={ PICKER } title={ __( 'Section Block', 'parallax-section' ) } className="psbPickerPanel">
				<SectionPicker />
			</DocumentPanel>
			{ showPromo && (
				<DocumentPanel
					name={ PLUGIN }
					title={ __( 'More in Parallax Section Pro', 'parallax-section' ) }
					className="psbPromoPanel"
				>
					<ProPromo links={ window.psbPromo || {} } />
				</DocumentPanel>
			) }
		</>
	);
};

registerPlugin( PLUGIN, { render: ShortcodePanels, icon: null } );
