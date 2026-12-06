import { createRoot } from 'react-dom/client';

import DealPage from '../../../bpl-tools/Admin/DealPage';

import './dashboard.scss';
import App from './Components/App';
import { dashboardInfo, dealPageInfo } from './utils/data';

// Reads the JSON printed on the container, renders into it, then removes the attribute.
// The script loads on every plugin admin page (Account, Contact…) — only some have a mount.
const mount = (id, render) => {
	const el = document.getElementById(id);
	if (!el) {
		return;
	}

	let info = {};
	try {
		const raw = el.dataset.info;
		if (raw && raw !== 'undefined' && raw !== '') {
			info = JSON.parse(raw);
		}
	} catch (e) {
		// eslint-disable-next-line no-console
		console.warn('Parallax Section: Invalid data JSON', e);
	}

	createRoot(el).render(render(info));

	el.removeAttribute('data-info');
};

document.addEventListener('DOMContentLoaded', () => {
	mount('psbDashboard', (info) => <App {...dashboardInfo(info)} />);

	// The sale page, shown under its own submenu while a sale runs (includes/Deal.php)
	mount('psbDeal', (info) => <DealPage {...dealPageInfo(info)} />);
});
