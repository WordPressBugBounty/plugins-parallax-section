import { useRef } from 'react';
import { __ } from '@wordpress/i18n';
import { useSelect } from '@wordpress/data';

import './FrontShortCode.scss';

// The shortcode-generator CPT registered in includes/PostType.php.
const SHORTCODE_POST_TYPE = 'parallax-section';

/**
 * Shortcode copy bar shown above the block when it's being edited inside the
 * Parallax Section shortcode-generator CPT. Mirrors the Video Player Block
 * experience: configure one parallax section, then copy its
 * [parallax_section id=N] shortcode to use anywhere.
 */
const FrontShortCode = () => {
	const inputRef = useRef(null);
	const tooltipRef = useRef(null);

	const { postType, postId } = useSelect((select) => {
		const editor = select('core/editor');
		return {
			postType: editor?.getCurrentPostType(),
			postId: editor?.getCurrentPostId(),
		};
	}, []);

	if (postType !== SHORTCODE_POST_TYPE || !postId) return null;

	const shortCode = `[parallax_section id=${postId}]`;

	const setTooltip = (text) => {
		if (tooltipRef.current) tooltipRef.current.innerHTML = text;
	};

	const handleCopy = () => {
		const reset = () => setTimeout(() => setTooltip(__('Copy To Clipboard', 'parallax-section')), 1500);
		const onSuccess = () => { setTooltip(__('Copied Successfully!', 'parallax-section')); reset(); };
		const onFailure = () => { setTooltip(__('Copy failed — copy manually.', 'parallax-section')); reset(); };

		// The bar lives in the editor iframe while this code runs in the admin
		// page, so use the iframe's own window/document: the page's clipboard is
		// refused while focus is inside the iframe.
		const input = inputRef.current;
		const doc = input?.ownerDocument || document;
		const win = doc.defaultView || window;

		const legacyCopy = () => {
			if (!input) return onFailure();
			input.focus();
			input.select();
			input.setSelectionRange(0, shortCode.length);
			try {
				doc.execCommand('copy') ? onSuccess() : onFailure();
			} catch (e) {
				onFailure();
			}
		};

		if (win.navigator.clipboard?.writeText && win.isSecureContext) {
			win.navigator.clipboard.writeText(shortCode).then(onSuccess, legacyCopy);
			return;
		}
		legacyCopy();
	};

	return (
		<div className="psb-shortcode-bar">
			<div className="psb-shortcode-input-group">
				<input ref={inputRef} readOnly value={shortCode} onClick={handleCopy} />

				<button type="button" onClick={handleCopy} className="psb-copy-button">
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
						<rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
						<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
					</svg>

					<span ref={tooltipRef} className="psb-tooltip">
						{__('Copy To Clipboard', 'parallax-section')}
					</span>
				</button>
			</div>

			<span className="psb-shortcode-label">
				{__('Copy the shortcode and use it anywhere.', 'parallax-section')}
			</span>
		</div>
	);
};

export default FrontShortCode;
