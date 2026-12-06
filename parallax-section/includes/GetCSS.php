<?php
namespace PSB;

if ( ! defined( 'ABSPATH' ) ) { exit; }

class GetCSS{
	/**
	 * A block setting made safe to put inside a CSS declaration. Removes the
	 * characters that could end the declaration or the rule, or the <style>
	 * element (; { } < > " \), and control characters. Normal values (lengths,
	 * colours, keywords, gradients) contain none of them, so they are unchanged.
	 * Mirrors src/utils/css.js.
	 */
	static function val( $value ) {
		if ( is_int( $value ) || is_float( $value ) ) {
			return (string) $value;
		}
		if ( ! is_string( $value ) ) {
			return '';
		}
		$value = preg_replace( '/[\x00-\x1F\x7F]+/', ' ', $value );
		return trim( str_replace( [ ';', '{', '}', '<', '>', '"', '\\' ], '', $value ) );
	}

	static function isValidCSS($property, $value) {
		if ( empty( $value ) && $value !== '0' && $value !== 0 ) {
			return '';
		}
		$value = self::val( $value );
		return '' === $value ? '' : "$property: $value;";
	}

	/**
	 * The default background image ships with the plugin. block.json stores the
	 * marker "psb-default-background" (it cannot know the plugin URL), and blocks
	 * saved by earlier versions may hold the old remote URL of the same image: both are
	 * drawn from the bundled file. Any other URL is returned unchanged.
	 * Mirrors src/utils/defaultBackground.js.
	 */
	static function bgUrl( $url ) {
		$url = is_string( $url ) ? $url : '';
		if ( 'psb-default-background' === $url || preg_match( '#^https?://templates\.bplugins\.com/.+/parallax-section-default\.jpg$#', $url ) ) {
			return PSB_DIR_URL . 'public/images/parallax-section-default.jpg';
		}
		return $url;
	}

	static function getBackgroundCSS( $bg, $isSolid = true, $isGradient = true, $isImage = true ) {
		$bg = is_array( $bg ) ? $bg : [];
		$type = $bg['type'] ?? 'solid';
		$color = $bg['color'] ?? '';
		$gradient = $bg['gradient'] ?? 'linear-gradient(135deg, #0040E3, #18D4FD)';
		$image = is_array( $bg['image'] ?? null ) ? $bg['image'] : [];
		$position = $bg['position'] ?? 'center center';
		$attachment = $bg['attachment'] ?? '';
		$repeat = $bg['repeat'] ?? '';
		$size = $bg['size'] ?? '';
		$overlayColor = $bg['overlayColor'] ?? '';

		if ( 'gradient' === $type && $isGradient ) {
			$styles = self::isValidCSS('background', $gradient);
		} elseif ( 'image' === $type && $isImage ) {
			// A URL with only URL characters, in double quotes; no " or \ that could end the string.
			$imgUrl = str_replace( [ '"', '\\' ], '', sanitize_url( self::bgUrl( $image['url'] ?? '' ) ) );
			$styles = "background: url(\"$imgUrl\");"
				. self::isValidCSS('background-color', $overlayColor)
				. self::isValidCSS('background-position', $position)
				. self::isValidCSS('background-size', $size)
				. self::isValidCSS('background-repeat', $repeat)
				. self::isValidCSS('background-attachment', $attachment)
				. self::isValidCSS('background-repeat', $repeat)
				. "background-blend-mode: overlay;";
		} else {
			$styles = $isSolid ? self::isValidCSS('background', $color) : '';
		}

		return $styles;
	}

	static function getSpaceCSS( $space ) {
		$space = is_array( $space ) ? $space : [];
		$side = $space['side'] ?? 2;
		$v = function ( $key ) use ( $space ) {
			return self::val( $space[ $key ] ?? '0px' );
		};

		$styles = ( 2 === $side ) ? $v( 'vertical' ) . ' ' . $v( 'horizontal' ) : $v( 'top' ) . ' ' . $v( 'right' ) . ' ' . $v( 'bottom' ) . ' ' . $v( 'left' );

		return $styles;
	}
}
