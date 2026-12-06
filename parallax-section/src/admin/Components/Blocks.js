import BplBlocks from '../../../../bpl-tools/Admin/Blocks';
import { demoIcon } from '../../../../bpl-tools/utils/icons';

import { proBlocks } from '../utils/data';

/**
 * Dashboard "Blocks" page.
 *
 * Top: the blocks in this plugin, with the usual on/off switches (Parallax
 * Section is required; Parallax Layers can be switched off).
 *
 * Below: the blocks in Parallax Section Pro, a separate plugin, for
 * information only. They are plain cards with a demo link: no switches and
 * no locked controls, and none of their code is in this plugin.
 */
const ProBlockCard = ( { icon, title, demo } ) => <div className='block'>
	<div className='icon'>{icon}</div>

	<div className='name'>
		<p className='blockTitle'>{title}</p>
	</div>

	{demo && <a className='actionBtn' href={demo} target='_blank' rel='noopener noreferrer' title='Live demo' aria-label={`${title} live demo`}>
		{demoIcon}
	</a>}

	<p className='blockBadge blockProBadge'>Pro</p>
</div>;

const Blocks = ( props ) => {
	const { allBlocks = [] } = props;

	return <>
		<BplBlocks {...props} pageTitle={`All Blocks (${allBlocks.length})`} />

		<div className='bPlDashboardBlocks psbProBlocksPage'>
			<div className='blocksContent'>
				<div className='blocksGroup'>
					<h3 className='groupTitle'>In Parallax Section Pro</h3>
					<p className='psbProBlocksNote'>These blocks come with Parallax Section Pro, a separate plugin. Open a demo to see one in action.</p>

					<div className='dashboardBlocks'>
						{proBlocks.map( ( { name, icon, title, demo } ) => <ProBlockCard key={name} icon={icon} title={title} demo={demo} /> )}
					</div>

					<p className='psbProBlocksCta'>
						<a href='#/pricing' className='button button-primary'>View Pricing Plan</a>
					</p>
				</div>
			</div>
		</div>
	</>;
};

export default Blocks;
