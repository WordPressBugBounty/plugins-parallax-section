import { createBlock, store as blocksStore } from '@wordpress/blocks';
import { BlockIcon } from '@wordpress/block-editor';
import { useDispatch, useSelect } from '@wordpress/data';
import { __, sprintf } from '@wordpress/i18n';

import { parallaxIcon, parallaxLayersIcon } from '../../utils/icons';

// The section blocks a shortcode can hold (the Pro sections come with
// Parallax Section Pro, a separate plugin).
const SECTIONS = [
	{ name: 'psb/parallax', label: __( 'Parallax Section', 'parallax-section' ), icon: parallaxIcon },
	{ name: 'psb/parallax-layers', label: __( 'Parallax Layers', 'parallax-section' ), icon: parallaxLayersIcon },
];

/**
 * Choose which section this shortcode renders. The CPT is locked to one block
 * ('insert' template lock — see includes/PostType.php), so the swap goes through
 * resetEditorBlocks, which marks the post dirty and is undoable.
 *
 * Registered blocks are selectable; a section switched off in the dashboard
 * (Parallax Layers) drops out.
 */
const SectionPicker = () => {
	const current = useSelect( ( select ) => select( 'core/block-editor' ).getBlocks().find( ( b ) => b?.name )?.name, [] );
	// Reactive, so blocks registered after the panel first renders still show up.
	const registered = useSelect( ( select ) => SECTIONS.map( ( s ) => select( blocksStore ).getBlockType( s.name ) ), [] );
	const { resetEditorBlocks } = useDispatch( 'core/editor' );
	const { selectBlock } = useDispatch( 'core/block-editor' );

	const items = SECTIONS
		.map( ( s, i ) => ( { ...s, type: registered[ i ], available: !! registered[ i ] } ) )
		.filter( ( s ) => s.available );

	const choose = ( section ) => {
		if ( section.name === current ) {
			return;
		}
		// eslint-disable-next-line no-alert
		const ok = window.confirm(
			/* translators: %s: section block name */
			sprintf( __( 'Switch this shortcode to "%s"? The current section and its settings will be replaced (you can undo with Ctrl+Z).', 'parallax-section' ), section.label )
		);
		if ( ! ok ) {
			return;
		}
		const block = createBlock( section.name );
		resetEditorBlocks( [ block ] );
		selectBlock( block.clientId );
	};

	return (
		<div className="psbPicker">
			<p className="psbPicker__help">
				{ __( 'Pick the section this shortcode shows. The shortcode stays the same.', 'parallax-section' ) }
			</p>
			<div className="psbPicker__grid" role="radiogroup" aria-label={ __( 'Section block', 'parallax-section' ) }>
				{ items.map( ( s ) => {
					const active = s.name === current;
					return (
						<button
							key={ s.name }
							type="button"
							role="radio"
							aria-checked={ active }
							className={ `psbPicker__item${ active ? ' is-active' : '' }` }
							onClick={ () => choose( s ) }
						>
							<BlockIcon icon={ s.type?.icon || s.icon } />
							<span>{ s.label }</span>
						</button>
					);
				} ) }
			</div>
		</div>
	);
};

export default SectionPicker;
