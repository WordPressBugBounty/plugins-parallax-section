import { __ } from '@wordpress/i18n';

import { externalIcon } from '../../../../bpl-tools/Admin/utils/icons';
import '../../../../bpl-tools/Admin/Demos/style.scss';

/**
 * Dashboard "Demos" page: one card per block. Each card is a plain link that
 * opens the live demo on sectionswp.com in a new tab. Nothing from another site
 * is framed inside wp-admin (WordPress.org guideline 8), which is why this page
 * is used instead of the bpl-tools Demos page (it opens demos in an iframe).
 *
 * The Pro cards are information only: Parallax Section Pro is a separate plugin.
 */
const ACCENT = { free: '#3b82f6', pro: '#8b5cf6' };

const Demos = ( { demoInfo } ) => {
	const { demos = [], allInOneLink } = demoInfo;

	return <div className='bPlDashboardDemos'>
		<header className='hero'>
			<span className='eyebrow'>{ __( 'Live Demos', 'parallax-section' ) }</span>
			<h1>{ __( 'See Parallax Section in action', 'parallax-section' ) }</h1>
			<p>{ __( 'Each demo opens on sectionswp.com in a new tab.', 'parallax-section' ) }</p>
		</header>

		<div className='grid'>
			{ demos.map( ( { name, title, icon, url, isPro } ) => <a
				key={ name }
				className='card'
				href={ url }
				target='_blank'
				rel='noopener noreferrer'
				style={ { '--accent': isPro ? ACCENT.pro : ACCENT.free, textDecoration: 'none' } }
			>
				{ icon && <div className='cardIcon'>{ icon }</div> }
				<span className='cardCat'>{ isPro ? __( 'Pro', 'parallax-section' ) : __( 'Free', 'parallax-section' ) }</span>
				<h3 className='cardTitle'>{ title }</h3>
				<span className='cardAction'>
					{ __( 'Open demo', 'parallax-section' ) }
					{ externalIcon }
					<span className='screen-reader-text'>{ __( '(opens in a new tab)', 'parallax-section' ) }</span>
				</span>
			</a> ) }
		</div>

		{ allInOneLink && <p style={ { textAlign: 'center', marginTop: 24 } }>
			<a className='button button-primary' href={ allInOneLink } target='_blank' rel='noopener noreferrer'>
				{ __( 'See all demos', 'parallax-section' ) }
				<span className='screen-reader-text'>{ __( '(opens in a new tab)', 'parallax-section' ) }</span>
			</a>
		</p> }
	</div>;
};

export default Demos;
