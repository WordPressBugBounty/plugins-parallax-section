/**
 * Block settings made safe to put inside a CSS declaration. Removes the
 * characters that could end the declaration or the rule, or the <style>
 * element (; { } < > " \), and control characters. Normal values (lengths,
 * colours, keywords, gradients) contain none of them, so they are unchanged.
 * Mirrors PSB\GetCSS::val() in includes/GetCSS.php.
 */
export const cssVal = ( value ) => {
	if ( 'number' === typeof value ) {
		return Number.isFinite( value ) ? String( value ) : '';
	}
	if ( 'string' !== typeof value ) {
		return '';
	}
	// eslint-disable-next-line no-control-regex
	return value.replace( /[\u0000-\u001F\u007F]+/g, ' ' ).replace( /[;{}<>"\\]/g, '' ).trim();
};

/**
 * The same for every string in a settings object (background, padding).
 * The image URL is left to bpl-tools' getBackgroundCSS, which cleans it and
 * puts it in quotes.
 */
export const cssObj = ( obj ) => {
	if ( ! obj || 'object' !== typeof obj ) {
		return obj;
	}
	const out = {};
	Object.keys( obj ).forEach( ( key ) => {
		const v = obj[ key ];
		out[ key ] = 'string' === typeof v ? cssVal( v ) : v;
	} );
	return out;
};
