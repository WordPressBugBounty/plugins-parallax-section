import { __ } from '@wordpress/i18n';

import './post.scss';

window.copyBPlAdminShortcode = (id) => {
	const input = document.querySelector(`#bPlAdminShortcode-${id} input`);
	const tooltip = document.querySelector(`#bPlAdminShortcode-${id} .tooltip`);

	if (!input || !tooltip) return;

	const setTooltip = (text) => {
		tooltip.innerHTML = text;
	};

	const reset = () => {
		setTimeout(() => {
			setTooltip(__('Copy To Clipboard', 'parallax-section'));
		}, 1500);
	};

	const onSuccess = () => {
		setTooltip(__('Copied Successfully!', 'parallax-section'));
		reset();
	};

	const onFailure = () => {
		setTooltip(__('Copy failed — please copy manually.', 'parallax-section'));
		reset();
	};

	if (navigator.clipboard?.writeText) {
		navigator.clipboard.writeText(input.value).then(onSuccess, onFailure);
		return;
	}

	// Fallback for older browsers without the Clipboard API.
	input.select();
	input.setSelectionRange(0, input.value.length);
	try {
		const ok = document.execCommand('copy');
		ok ? onSuccess() : onFailure();
	} catch (e) {
		onFailure();
	}
};
