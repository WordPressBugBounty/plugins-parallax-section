import { __ } from '@wordpress/i18n';
import { InspectorControls } from '@wordpress/block-editor';
import { TabPanel } from '@wordpress/components';

import { tabController } from '../../../../../../../bpl-tools/utils/functions';
import General from './General';
import Style from './Style';

const tabs = [
	{ name: 'general', title: __( 'General', 'parallax-section' ) },
	{ name: 'style', title: __( 'Style', 'parallax-section' ) },
];

const Settings = ( props ) => (
	<InspectorControls>
		<TabPanel className="bPlTabPanel" activeClass="activeTab" tabs={ tabs } onSelect={ tabController }>
			{ ( tab ) => ( 'general' === tab.name ? <General { ...props } /> : <Style { ...props } /> ) }
		</TabPanel>
	</InspectorControls>
);

export default Settings;
