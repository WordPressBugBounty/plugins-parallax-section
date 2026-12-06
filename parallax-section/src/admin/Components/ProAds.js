import { linksFor } from '../promo/links';
import { videoScrubIcon, cinematicRevealIcon, horizontalScrollIcon, tiltCardIcon, parallaxTestimonialsIcon, parallaxCtaIcon, parallaxCubeIcon, parallaxSkillsIcon } from '../../utils/icons';

import './ProAds.scss';

/**
 * Welcome-page "More in Pro" card. Replaces the shared bpl-tools ProAds with a
 * short, scannable list of what Parallax Section Pro (a separate plugin) adds:
 * the 8 Pro blocks and the Pro themes of the core block, then Pricing.
 */
const proBlocks = [
	{ key: 'videoScrub', icon: videoScrubIcon, title: 'Video Scrub', hook: 'Scroll plays your video, Apple style — 5 scenes' },
	{ key: 'reveal', icon: cinematicRevealIcon, title: 'Cinematic Reveal', hook: 'Your photo or video opens to full screen — 5 styles' },
	{ key: 'hscroll', icon: horizontalScrollIcon, title: 'Horizontal Scroll', hook: 'Pinned panels slide sideways — 4 designed styles' },
	{ key: 'tilt', icon: tiltCardIcon, title: 'Tilt Card', hook: 'Cards that tilt toward the cursor' },
	{ key: 'cube', icon: parallaxCubeIcon, title: 'Cube', hook: 'A 3D cube that turns as you scroll' },
	{ key: 'testi', icon: parallaxTestimonialsIcon, title: 'Testimonials', hook: 'Pinned reviews flip on scroll' },
	{ key: 'cta', icon: parallaxCtaIcon, title: 'CTA', hook: 'Call to action with aurora depth' },
	{ key: 'skills', icon: parallaxSkillsIcon, title: 'Skills Cloud', hook: 'Floating bubbles that react to the cursor' },
];

const proThemes = ['Scroll Zoom', 'Blur', 'Sticky', 'Particle', 'Leaf'];

const external = { target: '_blank', rel: 'noopener noreferrer' };

const ProAds = () => <div className='psbProAds bPlDashboardCard'>
	<div className='psbProAds__head'>
		<span className='psbProAds__badge'>PRO</span>
		<h3>More in Parallax Section Pro</h3>
		<p>Parallax Section Pro is a separate plugin with 8 more parallax sections and extra themes, ready to drop into any page.</p>
	</div>

	<ul className='psbProAds__blocks'>
		{proBlocks.map(({ key, icon, title, hook }) => <li key={key}>
			<a href={linksFor(key).demo} {...external} className='psbProAds__block'>
				<span className='psbProAds__icon'>{icon}</span>
				<span className='psbProAds__text'>
					<strong>{title}</strong>
					<span>{hook}</span>
				</span>
			</a>
		</li>)}
	</ul>

	<div className='psbProAds__effects'>
		<span className='psbProAds__label'>Plus Pro themes:</span>
		{proThemes.map((e) => <span key={e} className='psbProAds__chip'>{e}</span>)}
	</div>

	<div className='psbProAds__actions'>
		<a href='#/pricing' className='psbProAds__btn is-primary'>View Pricing Plan</a>
	</div>
</div>;

export default ProAds;
