import { useDispatch, useSelect } from '@wordpress/data';
import { __ } from '@wordpress/i18n';

import './MotionNote.scss';

const PREF_SCOPE = 'parallax-section';
const PREF_KEY = 'motionHintDismissed';

/**
 * A small note in the corner of a selected Parallax Section block: some effects
 * (scroll pinning, reveals, autoplay) don't play while editing, so people know
 * to check the live page instead of assuming the block is broken. Dismissed
 * once per user (stored in core/preferences).
 */
export const MotionNote = ( { isSelected } ) => {
	const dismissed = useSelect( ( select ) => !! select( 'core/preferences' )?.get?.( PREF_SCOPE, PREF_KEY ), [] );
	const prefs = useDispatch( 'core/preferences' );

	if ( ! isSelected || dismissed ) {
		return null;
	}

	return (
		<div className="psbMotionHint" role="note">
			<span className="psbMotionHint__spark" aria-hidden="true">✦</span>
			<span className="psbMotionHint__text">
				{ __( 'Some effects may not work in the editor — view the page for the full experience.', 'parallax-section' ) }
			</span>
			<button
				type="button"
				className="psbMotionHint__close"
				onClick={ () => prefs?.set?.( PREF_SCOPE, PREF_KEY, true ) }
				aria-label={ __( 'Dismiss this note', 'parallax-section' ) }
			>
				×
			</button>
		</div>
	);
};
