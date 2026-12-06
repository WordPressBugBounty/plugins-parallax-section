import { useState } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

import Pricing from '../../../../bpl-tools/Admin/Pricing';
import FeatureCompare from '../../../../bpl-tools/Admin/FeatureCompare';
import OurPlugins from '../../../../bpl-tools/Admin/OurPlugins';

import Layout from './Layout';
import Welcome from './Welcome';
import Blocks from './Blocks';
import Demos from './Demos';
import { demoInfo, pricingInfo } from '../utils/data';

const App = (props) => {
	const { disabledBlocks: initialDisabledBlocks, disabledBlocksNonce, adminUrl } = props;

	const [disabledBlocks, setDisabledBlocks] = useState(initialDisabledBlocks || []);
	const [status, setStatus] = useState('');

	// Persist enable/disable changes to wp_options via admin-ajax.
	const handleBlocksChange = (updatedBlocks) => {
		setDisabledBlocks(updatedBlocks);
		setStatus('loading');

		const formData = new FormData();
		formData.append('action', 'psb_disabled_blocks');
		formData.append('_wpnonce', disabledBlocksNonce);
		formData.append('data', JSON.stringify(updatedBlocks));

		fetch(`${adminUrl}admin-ajax.php`, { method: 'POST', body: formData })
			.then((res) => res.json())
			.then((data) => setStatus(data?.success ? 'success' : 'error'))
			.catch(() => setStatus('error'));
	};

	const appProps = { ...props, disabledBlocks, status, onChange: handleBlocksChange };

	return (
		<Router>
			<Routes>
				<Route path='/' element={<Layout {...appProps} />}>
					<Route index element={<Welcome {...appProps} />} />

					<Route path='welcome' element={<Welcome {...appProps} />} />

					<Route path='blocks' element={<Blocks {...appProps} />} />

					<Route path='demos' element={<Demos demoInfo={demoInfo} {...appProps} />} />

					<Route path='pricing' element={<Pricing pricingInfo={pricingInfo(props)}options={{}} {...appProps} />} />

					<Route path='feature-comparison' element={<FeatureCompare plans={['free', 'pro']} {...appProps} />} />

					<Route path='our-plugins' element={<OurPlugins {...appProps} />} />

					<Route path='*' element={<Navigate to='/welcome' replace />} />
				</Route>
			</Routes>
		</Router>
	);
};
export default App;
