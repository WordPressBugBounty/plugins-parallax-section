// Demo / video links — used by the Pro showcase panel in the shortcode editor
// and by the dashboard (Blocks + Demos pages). The pricing / blocks URLs of the
// panel come from PHP (window.psbPromo) because they are admin URLs.

// Fallbacks for any block below without its own link.
export const promoLinks = {
	demo: 'https://sectionswp.com/demo/parallax-section/',
	video: '', // No general Parallax Section video yet (milYZrqLJsE was an Advanced Post Block video).
};

// Per-block "Live demo" / "Watch video" links on each card.
// Free block has no video of its own yet; it falls back to promoLinks.video.
export const blockLinks = {
	parallax: { demo: 'https://sectionswp.com/demo/parallax-section/', video: '' }, // Parallax Section (free)
	layers: { demo: 'https://sectionswp.com/demo/parallax-section-parallax-layers/', video: '' }, // Parallax Layers (free) — TODO: add its video
	videoScrub: { demo: 'https://sectionswp.com/demo/parallax-section-video-scrub/', video: '' }, // Video Scrub (Pro) — TODO: add its video
	reveal: { demo: 'https://sectionswp.com/demo/parallax-section-cinematic-reveal/', video: '' }, // Cinematic Reveal (Pro) — TODO: add its video
	hscroll: { demo: 'https://sectionswp.com/demo/parallax-section-horizontal-scroll-parallax/', video: '' }, // Horizontal Scroll Parallax (Pro) — TODO: add its video
	tilt: { demo: 'https://sectionswp.com/demo/parallax-section-parallax-tilt-card', video: 'https://youtu.be/VJfZNlwhmEk' }, // Parallax Tilt Card
	cube: { demo: 'https://sectionswp.com/demo/parallax-section-parallax-cube', video: 'https://youtu.be/lMvaUL1wZq0' }, // Parallax Cube
	testi: { demo: 'https://sectionswp.com/demo/parallax-section-parallax-testimonials', video: 'https://youtu.be/6G55xMcI4jw' }, // Parallax Testimonials
	cta: { demo: 'https://sectionswp.com/demo/parallax-section-parallax-cta', video: 'https://youtu.be/JzNxl7eIovM' }, // Parallax CTA
	skills: { demo: 'https://sectionswp.com/demo/parallax-section-parallax-skills-cloud/', video: 'https://youtu.be/ZIG7XPQgjpw' }, // Parallax Skills Cloud
};

export const linksFor = ( key ) => ( {
	demo: blockLinks[ key ]?.demo || promoLinks.demo,
	video: blockLinks[ key ]?.video || promoLinks.video,
} );
