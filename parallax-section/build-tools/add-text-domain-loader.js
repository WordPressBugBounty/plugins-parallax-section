/**
 * Webpack loader: adds this plugin's text domain to translation calls that
 * have none.
 *
 * The shared bpl-tools library calls __( 'Text' ), _x(), _n() and _nx() from
 * @wordpress/i18n without a text domain, so those strings could not be
 * translated with the plugin (wordpress.org). This loader turns
 * __( 'Text' ) into __( 'Text', 'parallax-section' ) as the files are bundled.
 * Calls that already pass a domain are left alone.
 *
 * Temporary until bpl-tools takes the text domain from the plugin (see
 * WPORG-AUDIT.md, item 7.1). Used in webpack.config.js.
 */
const babel = require( '@babel/core' );

// Number of arguments before the domain, per function.
const DOMAIN_POSITION = { __: 1, _x: 2, _n: 3, _nx: 4 };

const addTextDomain = ( domain ) => ( { types: t } ) => ( {
	visitor: {
		CallExpression( path ) {
			const { callee } = path.node;
			if ( ! t.isIdentifier( callee ) || ! ( callee.name in DOMAIN_POSITION ) ) {
				return;
			}
			// Only the functions imported from @wordpress/i18n.
			const binding = path.scope.getBinding( callee.name );
			const imported = binding && binding.path.isImportSpecifier() &&
				binding.path.parentPath.node.source.value === '@wordpress/i18n';
			if ( ! imported ) {
				return;
			}
			const args = path.node.arguments;
			if ( args.length === DOMAIN_POSITION[ callee.name ] && ! args.some( ( a ) => t.isSpreadElement( a ) ) ) {
				args.push( t.stringLiteral( domain ) );
			}
		},
	},
} );

module.exports = function addTextDomainLoader( source, inputMap ) {
	const { domain } = this.getOptions();
	if ( ! /\b(__|_x|_n|_nx)\s*\(/.test( source ) ) {
		return this.callback( null, source, inputMap );
	}
	const result = babel.transformSync( source, {
		filename: this.resourcePath,
		babelrc: false,
		configFile: false,
		retainLines: true,
		sourceMaps: this.sourceMap,
		inputSourceMap: inputMap || undefined,
		parserOpts: { sourceType: 'module', plugins: [ 'jsx' ] },
		plugins: [ addTextDomain( domain ) ],
	} );
	this.callback( null, result.code, result.map || undefined );
};
