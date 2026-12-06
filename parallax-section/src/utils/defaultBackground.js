/**
 * The default background image ships with the plugin
 * (public/images/parallax-section-default.jpg), so a new block loads nothing
 * from another server.
 *
 * block.json cannot know the plugin's URL, so its default stores the marker
 * DEFAULT_BG. The real URL is filled in only when the block is drawn, here in
 * the editor and in PHP (PSB\GetCSS::bgUrl()). Saved content therefore never
 * holds this plugin's folder path, and keeps working in Parallax Section Pro.
 *
 * Blocks saved by earlier versions may hold the old remote URL of the same image;
 * it is drawn from the bundled file too.
 */
export const DEFAULT_BG = 'psb-default-background';

const OLD_DEFAULT = /^https?:\/\/templates\.bplugins\.com\/.+\/parallax-section-default\.jpg$/;

const bundledUrl = () => `${ window.psbEditor?.pluginUrl || '' }public/images/parallax-section-default.jpg`;

const isDefault = ( url ) => DEFAULT_BG === url || OLD_DEFAULT.test( url || '' );

// For drawing and for the Background control: the marker becomes the bundled file.
export const withBgUrl = ( bg ) => isDefault( bg?.image?.url )
	? { ...bg, image: { ...bg.image, url: bundledUrl() } }
	: bg;

// For saving: the bundled file goes back to the marker.
export const withoutBgUrl = ( bg ) => bg?.image?.url && bundledUrl() === bg.image.url
	? { ...bg, image: { ...bg.image, url: DEFAULT_BG } }
	: bg;
