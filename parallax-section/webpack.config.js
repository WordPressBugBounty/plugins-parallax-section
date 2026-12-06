const defaultConfig = require('@wordpress/scripts/config/webpack.config');
const ESLintPlugin = require('eslint-webpack-plugin');
const path = require('path');

const plugins = defaultConfig.plugins.filter(p => {
	if (Object.values(p).length === 2 && Object.values(p)?.[1]['filename'] && Object.values(p)?.[1]['filename'] === '[name]-rtl.css') {
		return false;
	}
	return true;
});

// wordpress.org: no Pro-lock styling in the free plugin (the "Pro" label next to
// locked controls, the "premium" notice). These selectors come from the shared
// bpl-tools stylesheets; free never renders those classes, so drop them from our
// built CSS. A rule left with no selector is removed; a rule that also targets
// other selectors keeps those. Temporary until bpl-tools itself changes (see
// WPORG-AUDIT.md, item 1.7). Same approach as Alert Box Block.
//
// Also wordpress.org: no fonts or styles loaded from other servers (guideline 8).
// bpl-tools/Admin/style.scss imports Google Fonts (Lato, Roboto); drop any
// @import of a remote URL, so the dashboard uses the system fonts instead.
const REMOTE_IMPORT = /@import\s+(url\()?\s*['"]?(https?:)?\/\//i;
//
// Also wordpress.org: don't hide other plugins' or WordPress's admin notices
// (guideline 11). bpl-tools/Admin/style.scss hides every `.notice` on the
// dashboard page; drop exactly those selectors.
const HIDE_NOTICES = new Set(['.notice', '.fs-notice', '.fs-has-title', '.fs_notice_board', 'div.fs-notice.promotion', 'div.fs-notice.success', 'div.fs-notice.updated']);
const HIDE_NOTICES_TEST = /\.fs_notice_board|(^|[,}])\s*\.notice\s*[,{]/;
const PRO_LOCK_SELECTOR = /\.(labelPro|labelProActive|bplProIdentifier|bPlProBadge)\b|\.bPlNotice\.premium\b/;
class StripProLockSelectors {
	apply(compiler) {
		const { Compilation, sources } = compiler.webpack;
		const postcss = require('postcss');
		compiler.hooks.thisCompilation.tap('StripProLockSelectors', (compilation) => {
			compilation.hooks.processAssets.tap({ name: 'StripProLockSelectors', stage: Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE + 1 }, (assets) => {
				for (const name of Object.keys(assets)) {
					if (!name.endsWith('.css')) {
						continue;
					}
					const css = assets[name].source().toString();
					if (!PRO_LOCK_SELECTOR.test(css) && !REMOTE_IMPORT.test(css) && !HIDE_NOTICES_TEST.test(css)) {
						continue;
					}
					const root = postcss.parse(css);
					root.walkAtRules('import', (at) => {
						if (REMOTE_IMPORT.test(`@import ${at.params}`)) {
							at.remove();
						}
					});
					root.walkRules((rule) => {
						const keep = rule.selectors.filter((s) => !PRO_LOCK_SELECTOR.test(s) && !HIDE_NOTICES.has(s.trim()));
						if (!keep.length) {
							rule.remove();
						} else if (keep.length !== rule.selectors.length) {
							rule.selectors = keep;
						}
					});
					// Drop @media / @supports blocks left empty.
					root.walkAtRules((at) => {
						if (at.nodes && !at.nodes.length) {
							at.remove();
						}
					});
					compilation.updateAsset(name, new sources.RawSource(root.toString()));
				}
			});
		});
	}
}

// wordpress.org: every PHP file stops when loaded directly. wp-scripts writes
// the *.asset.php files without the ABSPATH guard; add it (same as Alert Box Block).
const ABSPATH_GUARD = "if ( ! defined( 'ABSPATH' ) ) { exit; }";
class GuardAssetPhp {
	apply(compiler) {
		const { Compilation, sources } = compiler.webpack;
		compiler.hooks.thisCompilation.tap('GuardAssetPhp', (compilation) => {
			compilation.hooks.processAssets.tap({ name: 'GuardAssetPhp', stage: Compilation.PROCESS_ASSETS_STAGE_REPORT }, (assets) => {
				for (const name of Object.keys(assets)) {
					if (!name.endsWith('.asset.php')) {
						continue;
					}
					const php = assets[name].source().toString();
					if (php.startsWith('<?php') && !php.includes('ABSPATH')) {
						compilation.updateAsset(name, new sources.RawSource(php.replace(/^<\?php\s*/, `<?php ${ABSPATH_GUARD} `)));
					}
				}
			});
		});
	}
}

module.exports = {
  ...defaultConfig,
  entry: {
    ...defaultConfig.entry(),
    "admin-dashboard": "./src/admin/dashboard.js",
    "admin-post": "./src/admin/post.js",
    "admin-promo": "./src/admin/promo/index.js",
    // Free effect block. The Pro blocks are in Parallax Section Pro, a separate plugin.
    "blocks/parallax-layers/index": "./src/blocks/parallax-layers/index.js",
    "blocks/parallax-layers/view": "./src/blocks/parallax-layers/view.js",
  },
  plugins: [...plugins, new ESLintPlugin(), new StripProLockSelectors(), new GuardAssetPhp()],
  // Files imported from ../bpl-tools resolve their packages from this plugin's
  // node_modules first, so `npm ci` here is all a rebuild needs (bpl-tools only
  // has to be checked out next to this folder; see readme.txt "Source code").
  resolve: {
    ...defaultConfig.resolve,
    modules: [ path.resolve( __dirname, 'node_modules' ), 'node_modules' ],
  },
  module: {
    ...defaultConfig.module,
    rules: [
      ...defaultConfig.module.rules,
      // bpl-tools is built against Immer 11; this plugin's own code uses Immer
      // 10. Give each the version it was written for (immer-bpl-tools is an
      // npm alias for immer@11.2.14 in package.json), so the output matches
      // what shipped before.
      {
        include: path.resolve( __dirname, '../bpl-tools' ),
        resolve: { alias: { immer: 'immer-bpl-tools' } },
      },
      // wordpress.org: every translatable string needs this plugin's text domain.
      // bpl-tools calls __() without one; add it before Babel compiles the file
      // (build-tools/add-text-domain-loader.js). Runs on our own src too, as a
      // safety net. Same as Alert Box Block.
      {
        test: /\.jsx?$/,
        enforce: 'pre',
        include: [ path.resolve( __dirname, '../bpl-tools' ), path.resolve( __dirname, 'src' ) ],
        exclude: /node_modules/,
        use: {
          loader: path.resolve( __dirname, 'build-tools/add-text-domain-loader.js' ),
          options: { domain: 'parallax-section' },
        },
      },
      // wordpress.org: no premium branches in the free build. The bpl-tools
      // components branch on an isPremium prop that is always false here; make
      // it a constant so the minifier drops those branches
      // (build-tools/strip-premium-loader.js).
      {
        test: /\.jsx?$/,
        enforce: 'pre',
        include: [ path.resolve( __dirname, '../bpl-tools' ), path.resolve( __dirname, 'src' ) ],
        exclude: /node_modules/,
        use: { loader: path.resolve( __dirname, 'build-tools/strip-premium-loader.js' ) },
      },
    ],
  },
  optimization: {},
};
