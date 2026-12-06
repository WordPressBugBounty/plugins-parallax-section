import { __, sprintf } from '@wordpress/i18n';

import { linksFor } from './links';

// One card per Pro block: a live mini preview (pure CSS in promo.scss) + a one-line hook.
const slides = [
	{
		key: 'tilt',
		title: __( 'Parallax Tilt Card', 'parallax-section' ),
		hook: __( 'Cards that tilt toward the cursor and drift as you scroll.', 'parallax-section' ),
		preview: (
			<div className="psbPromo__tilt">
				<i /><i /><i />
			</div>
		),
	},
	{
		key: 'cube',
		title: __( 'Parallax Cube', 'parallax-section' ),
		hook: __( 'A real 3D cube that turns face by face as visitors scroll.', 'parallax-section' ),
		preview: (
			<div className="psbPromo__cube">
				<div className="psbPromo__cubeSolid">
					<i>01</i><i>02</i><i>03</i><i>04</i>
				</div>
			</div>
		),
	},
	{
		key: 'testi',
		title: __( 'Parallax Testimonials', 'parallax-section' ),
		hook: __( 'The section pins and scrolling flips through every review.', 'parallax-section' ),
		preview: (
			<div className="psbPromo__testi">
				<i /><i className="is-front"><b>“</b><em /><em /><s>★★★★★</s></i><i />
			</div>
		),
	},
	{
		key: 'cta',
		title: __( 'Parallax CTA', 'parallax-section' ),
		hook: __( 'A call to action with layered aurora, orbs and depth.', 'parallax-section' ),
		preview: (
			<div className="psbPromo__cta">
				<span className="psbPromo__orb is-a" />
				<span className="psbPromo__orb is-b" />
				<span className="psbPromo__orb is-c" />
				<div className="psbPromo__ctaCard">
					<em /><em />
					<b>{ __( 'Get started', 'parallax-section' ) }</b>
				</div>
			</div>
		),
	},
	{
		key: 'skills',
		title: __( 'Parallax Skills Cloud', 'parallax-section' ),
		hook: __( 'Floating skill bubbles that scatter from the cursor in 3D depth.', 'parallax-section' ),
		preview: (
			<div className="psbPromo__skills">
				{ [ 'React', 'Figma', 'SEO', 'Node.js', 'CSS', 'Motion' ].map( ( s, i ) => (
					<i key={ s } style={ { '--i': i } }>{ s }</i>
				) ) }
			</div>
		),
	},
];

const external = { target: '_blank', rel: 'noopener noreferrer' };

const demoIcon = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14V3zM5 5h6v2H5v12h12v-6h2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" /></svg>;
const videoIcon = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-2 6v8l6-4-6-4z" /></svg>;

const ProPromo = ( { links } ) => {
	// What Parallax Section Pro (a separate plugin) adds → the dashboard pricing page.
	const mainHref = links.pricing || '#';

	return (
		<div className="psbPromo">
			<div className="psbPromo__glow" aria-hidden="true" />

			<div className="psbPromo__top">
				<span className="psbPromo__badge">
					{ __( 'PRO', 'parallax-section' ) }
				</span>
				<span className="psbPromo__count">
					{ /* translators: %d: number of Pro blocks */ }
					{ sprintf( __( '%d premium blocks', 'parallax-section' ), slides.length ) }
				</span>
			</div>

			<h3 className="psbPromo__title">
				{ __( 'Make every section', 'parallax-section' ) }{ ' ' }
				<span>{ __( 'move.', 'parallax-section' ) }</span>
			</h3>

			<p className="psbPromo__note">
				{ __( 'These blocks come with Parallax Section Pro, a separate plugin.', 'parallax-section' ) }
			</p>

			<ul className="psbPromo__cards">
				{ slides.map( ( slide, i ) => (
					<li key={ slide.key } className="psbPromo__card" style={ { '--n': i } }>
						<div className={ `psbPromo__preview is-${ slide.key }` } aria-hidden="true">
							{ slide.preview }
						</div>
						<div className="psbPromo__cardText">
							<strong>
								{ slide.title }
								<span className="psbPromo__tag">
									{ __( 'Pro', 'parallax-section' ) }
								</span>
							</strong>
							<span>{ slide.hook }</span>
						</div>
						<div className="psbPromo__links">
							<a className="psbPromo__link" href={ linksFor( slide.key ).demo } { ...external }>
								{ demoIcon }
								{ __( 'Live demo', 'parallax-section' ) }
								{ /* translators: %s: block name */ }
								<span className="screen-reader-text">{ sprintf( __( 'of %s (opens in a new tab)', 'parallax-section' ), slide.title ) }</span>
							</a>
							<a className="psbPromo__link" href={ linksFor( slide.key ).video } { ...external }>
								{ videoIcon }
								{ __( 'Watch video', 'parallax-section' ) }
								{ /* translators: %s: block name */ }
								<span className="screen-reader-text">{ sprintf( __( 'of %s (opens in a new tab)', 'parallax-section' ), slide.title ) }</span>
							</a>
						</div>
					</li>
				) ) }
			</ul>

			<a className="psbPromo__buy" href={ mainHref }>
				<span>{ __( 'See Parallax Section Pro', 'parallax-section' ) }</span>
				<span className="psbPromo__buyArrow" aria-hidden="true">→</span>
			</a>
		</div>
	);
};

export default ProPromo;
