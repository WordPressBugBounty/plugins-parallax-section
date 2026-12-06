import { registerBlockType } from '@wordpress/blocks';
import { InnerBlocks } from '@wordpress/block-editor';
import { addFilter } from '@wordpress/hooks';
import { createHigherOrderComponent } from '@wordpress/compose';

import metadata from './block.json';
import Edit from './Components/Backend/Edit';
import FrontShortCode from './Components/Common/FrontShortCode/FrontShortCode';
import './editor.scss';
import { parallaxIcon } from './utils/icons';

registerBlockType(metadata, {
	icon: parallaxIcon,

	edit: Edit,

	save: () => <InnerBlocks.Content />
});

// Shortcode editor: the Parallax Section block draws its own copy bar, so give
// the other sections (chosen in the "Section Block" panel) the same bar.
// FrontShortCode renders nothing outside the parallax-section post type.
addFilter(
	'editor.BlockEdit',
	'psb/shortcode-bar',
	createHigherOrderComponent((BlockEdit) => (props) => {
		if (!props.name?.startsWith('psb/') || 'psb/parallax' === props.name) {
			return <BlockEdit {...props} />;
		}
		return (
			<>
				<FrontShortCode />
				<BlockEdit {...props} />
			</>
		);
	}, 'withPsbShortcodeBar')
);
