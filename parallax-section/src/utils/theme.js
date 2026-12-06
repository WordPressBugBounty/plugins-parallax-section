/**
 * Themes in the free plugin.
 *
 * The free plugin has the Default parallax theme. A block saved with another
 * theme (made with an older version or with Parallax Section Pro) is shown as
 * Default here: same background, content and settings, with no lock. The saved
 * `selectedTheme` value is never changed, so if Parallax Section Pro is
 * installed later, the block shows its theme again.
 *
 * The same rule is in src/render.php (front end, server side).
 */
export const FREE_THEMES = [ 'default' ];

// Names of the themes that come with Parallax Section Pro, for the editor note.
export const PRO_THEME_NAMES = {
	theme1: 'Blur Effect',
	theme2: 'Sticky Effect',
	theme3: 'Particle Effect',
	theme4: 'Leaf Effect',
	theme7: 'Scroll Zoom',
};

export const shownTheme = ( theme ) => ( FREE_THEMES.includes( theme ) ? theme : 'default' );

// Name of the saved Pro theme, or '' when the saved theme is a free one.
export const savedProTheme = ( theme ) => ( theme && ! FREE_THEMES.includes( theme ) ? PRO_THEME_NAMES[ theme ] || theme : '' );
