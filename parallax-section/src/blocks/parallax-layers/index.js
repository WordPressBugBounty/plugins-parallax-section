import { registerBlockType } from '@wordpress/blocks';
import { InnerBlocks } from '@wordpress/block-editor';

import './layerControls';
import './editor.scss';
import './style.scss';
import metadata from './block.json';
import Edit from './Components/Backend/Edit';
import { parallaxLayersIcon } from '../../utils/icons';

registerBlockType( metadata, {
	icon: parallaxLayersIcon,
	edit: Edit,
	save: () => <InnerBlocks.Content />,
} );
