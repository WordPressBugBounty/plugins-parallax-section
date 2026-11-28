<?php
/**
 * Video Scrub — the whole section is printed here (SEO, no-JS); view.js only adds motion.
 *
 * Mirrors utils/render.js (getScrubVars / getScrubClasses / getScrubData / safeSrc / safeHref)
 * and Components/Common/VideoScrub.js — same keys, same order, same rounding. KEEP IN SYNC.
 *
 * @var array $attributes
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

if ( ! function_exists( 'psb_vs_vars' ) ) {
	/** Plain text of a scalar (JS str). */
	function psb_vs_s( $v ) {
		return is_string( $v ) || is_int( $v ) || is_float( $v ) ? trim( (string) $v ) : '';
	}

	/** CSS value with the characters that could break out of it stripped (JS val). */
	function psb_vs_val( $v ) {
		return trim( str_replace( [ ';', '{', '}', '<', '>', '"' ], '', psb_vs_s( $v ) ) );
	}

	/** Strict number, clamped; $d when not numeric (JS num). */
	function psb_vs_n( $v, $d, $lo = -INF, $hi = INF ) {
		return is_numeric( $v ) && is_finite( (float) $v ) ? max( $lo, min( $hi, (float) $v ) ) : $d;
	}

	/** Round to 3 decimals, half away from zero — byte-identical to JS r3(); whole numbers as int. */
	function psb_vs_r( $v ) {
		$x = floor( abs( $v ) * 1000 + 0.5 + 1e-6 ) / 1000;
		$x = $v < 0 ? -$x : $x;
		return (int) $x == $x ? (int) $x : $x;
	}

	/** $o[ $k ] when $o is an array, else null. */
	function psb_vs_g( $o, $k ) {
		return is_array( $o ) ? ( $o[ $k ] ?? null ) : null;
	}

	/** Boolean attribute with its default (JS bool). */
	function psb_vs_b( $a, $k, $d ) {
		return (bool) ( $a[ $k ] ?? $d );
	}

	/** Whitelisted enum: the value if allowed, else the default (first entry) — JS pick(). */
	function psb_vs_p( $a, $k ) {
		$lists = [
			'styleSl'      => [ 'keynote', 'odyssey', 'atelier', 'chroma', 'drive' ],
			'layout'       => [ 'overlay', 'split' ],
			'splitSide'    => [ 'right', 'left' ],
			'contentPos'   => [ 'center', 'bottom-left', 'bottom-center', 'left', 'right' ],
			'textAlign'    => [ 'center', 'left', 'right' ],
			'stepEffect'   => [ 'blur', 'fade-up', 'fade', 'scale', 'wipe' ],
			'progress'     => [ 'line', 'none', 'chapters' ],
			'progressPos'  => [ 'bottom', 'right' ],
			'zoomDir'      => [ 'out', 'in' ],
			'mediaFit'     => [ 'cover', 'contain' ],
			'mobileMode'   => [ 'scrub', 'autoplay', 'poster' ],
			'reducedMode'  => [ 'poster', 'video' ],
			'stepTiming'   => [ 'auto', 'manual' ],
			'counter'      => [ 'none', 'steps', 'time', 'percent' ],
			'bigWordBlend' => [ 'difference', 'overlay', 'screen', 'normal' ],
			'titleTag'     => [ 'h3', 'h2', 'h4', 'p' ],
			'pos'          => [ 'inherit', 'center', 'bottom-left', 'bottom-center', 'left', 'right' ],
			'tone'         => [ 'inherit', 'light', 'dark' ],
		];
		$v = $a[ $k ] ?? '';
		return in_array( $v, $lists[ $k ], true ) ? $v : $lists[ $k ][0];
	}

	/** 4-side box → "top right bottom left" (empty side → 0). */
	function psb_vs_box( $b ) {
		if ( ! is_array( $b ) ) { return ''; }
		$out = [];
		foreach ( [ 'top', 'right', 'bottom', 'left' ] as $side ) {
			$out[] = psb_vs_val( $b[ $side ] ?? '' ) ?: '0';
		}
		return implode( ' ', $out );
	}

	/** Background object (solid / gradient) → one CSS value. */
	function psb_vs_bg( $b ) {
		if ( ! is_array( $b ) ) { return ''; }
		return psb_vs_val( 'gradient' === ( $b['type'] ?? '' ) ? ( $b['gradient'] ?? '' ) : ( $b['color'] ?? '' ) );
	}

	/** Typography object → --{p}-fw/-lh/-ls/-tt/-fst/-td/-fs-d/-fs-t/-fs-m (JS typoVars). */
	function psb_vs_typo( $p, $t ) {
		if ( ! is_array( $t ) ) { return []; }
		$o = [];
		foreach ( [ 'fw' => 'fontWeight', 'lh' => 'lineHeight', 'ls' => 'letterSpace', 'tt' => 'textTransform', 'fst' => 'fontStyle', 'td' => 'textDecoration' ] as $k => $field ) {
			$o[ "$p-$k" ] = psb_vs_val( $t[ $field ] ?? '' );
		}
		$fs = $t['fontSize'] ?? '';
		foreach ( [ 'desktop' => 'd', 'tablet' => 't', 'mobile' => 'm' ] as $device => $k ) {
			$v = is_array( $fs ) ? ( $fs[ $device ] ?? '' ) : ( 'd' === $k ? $fs : '' );
			$o[ "$p-fs-$k" ] = is_int( $v ) || is_float( $v ) ? psb_vs_r( $v ) . 'px' : psb_vs_val( $v );
		}
		return $o;
	}

	/** The <section>'s inline CSS variables (JS getScrubVars) — empty values omitted. */
	function psb_vs_vars( $a ) {
		$devices = [ 'desktop' => 'd', 'tablet' => 't', 'mobile' => 'm' ];
		$num     = function ( $k, $d, $lo, $hi, $div = 1 ) use ( $a ) {
			return psb_vs_r( psb_vs_n( $a[ $k ] ?? $d, $d, $lo, $hi ) / $div );
		};
		$video = $a['video'] ?? null;
		$focal = $a['focal'] ?? null;
		$btn   = is_array( $a['btnColors'] ?? null ) ? $a['btnColors'] : [];
		$w     = psb_vs_n( psb_vs_g( $video, 'width' ), 0, 0 );
		$h     = psb_vs_n( psb_vs_g( $video, 'height' ), 0, 0 );

		$o = [
			'len' => $num( 'scrollLength', 300, 100, 800, 100 ),
			'ar'  => $w > 0 && $h > 0 ? psb_vs_r( $w ) . '/' . psb_vs_r( $h ) : '16/9',
			'cw'  => psb_vs_val( $a['contentWidth'] ?? '' ),
		];
		foreach ( $devices as $device => $k ) {
			$o[ "sw-$k" ] = psb_vs_val( psb_vs_g( $a['stepWidth'] ?? null, $device ) );
		}
		foreach ( $devices as $device => $k ) {
			$fw           = psb_vs_n( psb_vs_g( $a['frameWidth'] ?? null, $device ), null, 10, 100 );
			$o[ "fw-$k" ] = null === $fw ? '' : psb_vs_r( $fw ) . '%';
		}
		$o['fit']         = psb_vs_p( $a, 'mediaFit' );
		$o['pos']         = psb_vs_r( psb_vs_n( psb_vs_g( $focal, 'x' ), 50, 0, 100 ) ) . '% ' . psb_vs_r( psb_vs_n( psb_vs_g( $focal, 'y' ), 50, 0, 100 ) ) . '%';
		$o['rise']        = $num( 'stepRise', 40, 0, 120 ) . 'px';
		$o['zoom']        = $num( 'mediaZoom', 10, 0, 30, 100 );
		$o['word-travel'] = $num( 'bigWordSpeed', 40, 0, 120 ) . 'vw';
		$o['blend']       = psb_vs_p( $a, 'bigWordBlend' );
		$o['scrim']       = psb_vs_bg( $a['scrim'] ?? null );
		$o['boost']       = $num( 'scrimBoost', 25, 0, 60, 100 );
		$o['bg']          = psb_vs_bg( $a['background'] ?? null );
		foreach ( $devices as $device => $k ) {
			$o[ "pad-$k" ] = psb_vs_box( psb_vs_g( $a['sectionPadding'] ?? null, $device ) );
		}
		foreach ( [ 'mt' => 'top', 'mb' => 'bottom' ] as $m => $side ) {
			foreach ( $devices as $device => $k ) {
				$o[ "$m-$k" ] = psb_vs_val( psb_vs_g( psb_vs_g( $a['sectionMargin'] ?? null, $device ), $side ) );
			}
		}
		foreach ( [ 'text' => 'textColor', 'muted' => 'mutedColor', 'accent' => 'accentColor', 'track' => 'railTrack' ] as $k => $field ) {
			$o[ $k ] = psb_vs_val( $a[ $field ] ?? '' );
		}
		foreach ( [ 'ey' => 'eyebrowTypo', 'h' => 'introTitleTypo', 'st' => 'stepTitleTypo', 'tx' => 'textTypo', 'bw' => 'bigWordTypo', 'bt' => 'btnTypo' ] as $k => $field ) {
			$o += psb_vs_typo( $k, $a[ $field ] ?? null );
		}
		$o['btn-c']   = psb_vs_val( $btn['color'] ?? '' );
		$o['btn-bg']  = psb_vs_val( 'gradient' === ( $btn['bgType'] ?? '' ) ? ( $btn['gradient'] ?? '' ) : ( $btn['bg'] ?? '' ) );
		$o['btn-hc']  = psb_vs_val( $btn['hoverColor'] ?? '' );
		$o['btn-hbg'] = psb_vs_val( 'gradient' === ( $btn['hoverBgType'] ?? '' ) ? ( $btn['hoverGradient'] ?? '' ) : ( $btn['hoverBg'] ?? '' ) );
		$o['btn-pad'] = psb_vs_box( $a['btnPadding'] ?? null );
		$o['btn-r']   = psb_vs_val( $a['btnRadius'] ?? '' );
		foreach ( $devices as $device => $k ) {
			$o[ "inset-$k" ] = psb_vs_val( psb_vs_g( $a['mediaInset'] ?? null, $device ) );
		}
		$o['radius'] = psb_vs_val( $a['mediaRadius'] ?? '' );

		$css = '';
		foreach ( $o as $k => $v ) {
			if ( '' !== (string) $v ) {
				$css .= "--psb-vs-$k:$v;";
			}
		}
		return $css;
	}

	/** The <section>'s classes (JS getScrubClasses). */
	function psb_vs_classes( $a ) {
		$c = [ 'psbScrub' ];
		foreach ( [ 'styleSl' => '', 'layout' => '', 'splitSide' => 'media-', 'contentPos' => 'pos-', 'textAlign' => 'align-', 'stepEffect' => 'fx-', 'progress' => 'progress-', 'progressPos' => 'rail-', 'zoomDir' => 'zoom-', 'mediaFit' => 'fit-', 'mobileMode' => 'm-', 'reducedMode' => 'rm-' ] as $k => $prefix ) {
			$c[] = "psbScrub--$prefix" . psb_vs_p( $a, $k );
		}
		$c[] = 'outline' === ( $a['bigWordStyle'] ?? '' ) ? 'psbScrub--word-outline' : '';
		// Flag classes: attribute => [ class, default ].
		foreach ( [ 'showNumbers' => [ 'numbers', false ], 'scrimFollow' => [ 'scrim-follow', true ], 'scrollHint' => [ 'hint', true ], 'letterbox' => [ 'letterbox', false ], 'bigWord' => [ 'bigword', null ], 'textShadow' => [ 'text-shadow', false ], 'frameShadow' => [ 'frame-shadow', false ], 'railOnMobile' => [ 'rail-mobile', true ] ] as $k => $flag ) {
			$on  = 'bigWord' === $k ? '' !== psb_vs_s( $a[ $k ] ?? '' ) : psb_vs_b( $a, $k, $flag[1] );
			$c[] = $on ? 'has-' . $flag[0] : '';
		}
		return implode( ' ', array_filter( $c ) );
	}

	/** Motion settings printed as data-scrub (JS getScrubData). */
	function psb_vs_data( $a ) {
		$num = function ( $k, $d, $lo, $hi ) use ( $a ) {
			return psb_vs_r( psb_vs_n( $a[ $k ] ?? $d, $d, $lo, $hi ) );
		};
		return [
			'hs'    => $num( 'holdStart', 4, 0, 40 ),
			'he'    => $num( 'holdEnd', 10, 0, 40 ),
			'sm'    => $num( 'smoothing', 75, 0, 95 ),
			'ts'    => $num( 'trimStart', 0, 0, 3600 ),
			'te'    => $num( 'trimEnd', 0, 0, 3600 ),
			'dir'   => 'reverse' === ( $a['direction'] ?? '' ) ? 'r' : 'f',
			'tm'    => psb_vs_p( $a, 'stepTiming' ),
			'io'    => $num( 'introOut', 10, 3, 40 ),
			'intro' => psb_vs_b( $a, 'showIntro', true ),
			'f'     => $num( 'stepFade', 5, 1, 15 ),
			'hl'    => psb_vs_b( $a, 'holdLast', true ),
			'ct'    => psb_vs_p( $a, 'counter' ),
			'ld'    => $num( 'loadDistance', 150, 50, 300 ),
			'fl'    => psb_vs_b( $a, 'fullLoad', true ),
			'fm'    => $num( 'fullLoadMax', 15, 2, 40 ),
			'mm'    => psb_vs_p( $a, 'mobileMode' ),
			'rm'    => psb_vs_p( $a, 'reducedMode' ),
		];
	}

	/** JSON with short floats (1.235, not 1.2350000000000001) whatever serialize_precision the host sets. */
	function psb_vs_json( $data ) {
		$precision = ini_get( 'serialize_precision' );
		ini_set( 'serialize_precision', '-1' ); // phpcs:ignore WordPress.PHP.IniSet.Risky -- restored right below.
		$json = wp_json_encode( $data );
		ini_set( 'serialize_precision', $precision ); // phpcs:ignore WordPress.PHP.IniSet.Risky
		return $json;
	}

	/** Link URL: http(s), mailto, tel, relative, #anchor — anything else → '#' (JS safeHref). */
	function psb_vs_href( $u ) {
		$u = trim( str_replace( [ "\t", "\n", "\r" ], '', psb_vs_s( $u ) ) );
		if ( '' === $u ) { return '#'; }
		if ( preg_match( '/^([a-z][a-z0-9+.-]*):/i', $u, $m ) && ! in_array( strtolower( $m[1] ), [ 'http', 'https', 'mailto', 'tel' ], true ) ) {
			return '#';
		}
		return $u;
	}

	/** Media URL: http(s), protocol- or root-relative only — anything else → '' (JS safeSrc). */
	function psb_vs_src( $u ) {
		$u = trim( str_replace( [ "\t", "\n", "\r" ], '', psb_vs_s( $u ) ) );
		return preg_match( '#^(https?:|/)#i', $u ) ? $u : '';
	}
}

$a     = is_array( $attributes ?? null ) ? $attributes : [];
$video = $a['video'] ?? null;
$intro = $a['intro'] ?? null;
$it    = [ psb_vs_s( psb_vs_g( $intro, 'eyebrow' ) ), psb_vs_s( psb_vs_g( $intro, 'title' ) ), psb_vs_s( psb_vs_g( $intro, 'text' ) ) ];

// Printed steps: empty ones skipped, survivors renumbered 0-based (one index space everywhere).
$steps = [];
foreach ( is_array( $a['steps'] ?? null ) ? $a['steps'] : [] as $s ) {
	$t = is_array( $s ) ? [ psb_vs_s( $s['eyebrow'] ?? '' ), psb_vs_s( $s['title'] ?? '' ), psb_vs_s( $s['text'] ?? '' ), psb_vs_s( $s['btnText'] ?? '' ) ] : [];
	if ( '' !== implode( '', $t ) ) {
		$steps[] = [ $s, $t ];
	}
}

$w     = psb_vs_n( psb_vs_g( $video, 'width' ), 0, 0 );
$h     = psb_vs_n( psb_vs_g( $video, 'height' ), 0, 0 );
$dims  = $w > 0 && $h > 0 ? sprintf( ' width="%d" height="%d"', round( $w ), round( $h ) ) : '';
$deco  = psb_vs_b( $a, 'videoDecorative', true );
$vl    = psb_vs_s( $a['videoLabel'] ?? '' );
$src   = esc_url( psb_vs_src( psb_vs_g( $video, 'url' ) ) );
$src_m = esc_url( psb_vs_src( psb_vs_g( $a['videoMobile'] ?? null, 'url' ) ) );
$word  = psb_vs_s( $a['bigWord'] ?? '' );
$prog  = psb_vs_p( $a, 'progress' );
$tag   = psb_vs_p( $a, 'titleTag' );
$label = psb_vs_s( $a['sectionLabel'] ?? '' );
$ctr   = [ 'none' => '', 'steps' => sprintf( '01 / %02d', count( $steps ) ), 'time' => '00:00', 'percent' => '0%' ][ psb_vs_p( $a, 'counter' ) ];

// Poster: a Media Library image adds srcset / sizes (the only permitted editor ↔ front difference).
$poster_url = psb_vs_src( psb_vs_g( $a['poster'] ?? null, 'url' ) );
$poster_id  = (int) psb_vs_n( psb_vs_g( $a['poster'] ?? null, 'id' ), 0, 0 );
$poster_set = '';
$img        = $poster_id > 0 ? wp_get_attachment_image_src( $poster_id, 'full' ) : false;
if ( $img ) {
	$poster_url = psb_vs_src( $img[0] );
	$srcset     = (string) wp_get_attachment_image_srcset( $poster_id, 'full' );
	$poster_set = '' === $srcset ? '' : ' srcset="' . esc_attr( $srcset ) . '" sizes="' . esc_attr( (string) wp_get_attachment_image_sizes( $poster_id, 'full' ) ) . '"';
}
$poster_url = esc_url( $poster_url ); // Escaped first, then tested: an unsafe URL prints no <img> at all.

$wrap = get_block_wrapper_attributes( [
	'class'      => psb_vs_classes( $a ),
	'id'         => wp_unique_id( 'psbScrub-' ),
	'aria-label' => '' !== $label ? $label : ( '' !== $it[1] ? $it[1] : __( 'Video story', 'parallax-section' ) ),
	'data-scrub' => psb_vs_json( psb_vs_data( $a ) ),
] );

// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- every value is escaped where it is built; $tag is whitelisted, $dims numeric.
?>
<section style="<?php echo esc_attr( psb_vs_vars( $a ) ); ?>" <?php echo $wrap; ?>><div class="psbScrub__pin"><div class="psbScrub__stage">
<figure class="psbScrub__media" <?php echo $deco ? 'aria-hidden="true"' : 'role="img" aria-label="' . esc_attr( $vl ) . '"'; ?>>
<?php if ( '' !== $poster_url ) : ?>
<img class="psbScrub__poster" src="<?php echo $poster_url; ?>"<?php echo $poster_set . $dims; ?> alt="<?php echo esc_attr( $deco ? '' : $vl ); ?>" decoding="async" loading="<?php echo 'lazy' === ( $a['posterLoading'] ?? '' ) ? 'lazy' : 'eager" fetchpriority="high'; ?>">
<?php endif; ?>
<video class="psbScrub__video"<?php echo $dims; ?> muted playsinline preload="<?php echo '' !== $poster_url ? 'none' : 'metadata'; ?>" disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true"<?php echo ( '' !== $src ? ' data-src="' . $src . '"' : '' ) . ( '' !== $src_m ? ' data-src-m="' . $src_m . '"' : '' ); ?>></video>
</figure>
<div class="psbScrub__scrim" aria-hidden="true"></div>
<?php echo psb_vs_b( $a, 'letterbox', false ) ? '<div class="psbScrub__bars" aria-hidden="true"><span></span><span></span></div>' : ''; ?>
</div>
<?php
echo '' !== $word ? '<div class="psbScrub__word" aria-hidden="true"><span>' . esc_html( $word ) . '</span></div>' : '';

echo '<div class="psbScrub__content">';
if ( psb_vs_b( $a, 'showIntro', true ) && '' !== implode( '', $it ) ) {
	echo '<header class="psbScrub__intro">';
	echo '' !== $it[0] ? '<p class="psbScrub__eyebrow">' . esc_html( $it[0] ) . '</p>' : '';
	echo '' !== $it[1] ? '<h2 class="psbScrub__heading">' . esc_html( $it[1] ) . '</h2>' : '';
	echo '' !== $it[2] ? '<p class="psbScrub__lead">' . esc_html( $it[2] ) . '</p>' : '';
	echo '</header>';
}
echo '<ol class="psbScrub__steps">';
foreach ( $steps as $i => list( $s, $t ) ) {
	$pos  = psb_vs_p( $s, 'pos' );
	$tone = psb_vs_p( $s, 'tone' );
	printf(
		'<li class="psbScrub__step%s%s" data-start="%s" data-end="%s">',
		'inherit' !== $pos ? " psbScrub__step--pos-$pos" : '',
		'inherit' !== $tone ? " psbScrub__step--tone-$tone" : '',
		psb_vs_r( psb_vs_n( $s['start'] ?? 0, 0, 0, 100 ) ),
		psb_vs_r( psb_vs_n( $s['end'] ?? 100, 100, 0, 100 ) )
	);
	echo psb_vs_b( $a, 'showNumbers', false ) ? sprintf( '<span class="psbScrub__num" aria-hidden="true">%02d</span>', $i + 1 ) : '';
	echo '' !== $t[0] ? '<p class="psbScrub__eyebrow">' . esc_html( $t[0] ) . '</p>' : '';
	echo '' !== $t[1] ? "<$tag class=\"psbScrub__title\">" . esc_html( $t[1] ) . "</$tag>" : '';
	echo '' !== $t[2] ? '<p class="psbScrub__text">' . esc_html( $t[2] ) . '</p>' : '';
	if ( '' !== $t[3] ) {
		$new_tab = empty( $s['newTab'] ) ? '' : ' target="_blank" rel="noopener noreferrer"';
		echo '<a class="psbScrub__btn" href="' . esc_url( psb_vs_href( $s['btnUrl'] ?? '' ) ) . '"' . $new_tab . '>' . esc_html( $t[3] ) . '</a>';
	}
	echo '</li>';
}
echo '</ol></div>';

if ( 'none' !== $prog ) {
	echo '<div class="psbScrub__rail" aria-hidden="true"><span class="psbScrub__fill"></span>';
	foreach ( 'chapters' === $prog ? $steps : [] as $i => list( $s, $t ) ) {
		printf( '<i class="psbScrub__tick" style="--i:%d"><b>%s</b></i>', $i, esc_html( '' !== $t[0] ? $t[0] : sprintf( '%02d', $i + 1 ) ) );
	}
	echo '</div>';
}
echo '' !== $ctr ? '<span class="psbScrub__counter" aria-hidden="true">' . esc_html( $ctr ) . '</span>' : '';
echo psb_vs_b( $a, 'scrollHint', true ) ? '<span class="psbScrub__hint" aria-hidden="true">' . esc_html( psb_vs_s( $a['scrollHintText'] ?? '' ) ) . '</span>' : '';
?>
<button class="psbScrub__toggle" type="button" hidden aria-pressed="false" data-l-play="<?php esc_attr_e( 'Play video', 'parallax-section' ); ?>" data-l-pause="<?php esc_attr_e( 'Pause video', 'parallax-section' ); ?>" aria-label="<?php esc_attr_e( 'Pause video', 'parallax-section' ); ?>"></button>
</div></section>
<?php
// Safety net: if view.js never ran (blocked / failed) once the page has loaded, switch to the
// static layout (all text readable). No CSS animation, so nothing non-composited runs.
// It stands down when the previous element isn't our section (JS aggregation moved it) and
// when a "delay JS" plugin deliberately held view.js back (non-JS type, or src moved to data-*),
// so those sites don't flip to static and back (layout shift) when the visitor starts scrolling.
// No "&" or "<" in this code: post content filters turn "&&" into "&#038;&#038;" (syntax error).
echo wp_get_inline_script_tag( '(function(s){if(!s||!s.classList.contains("psbScrub"))return;var d=0;[].forEach.call(document.scripts,function(e){[].forEach.call(e.attributes,function(a){if(/video-scrub\/view/.test(a.value))if(!e.src||(e.type?!/^(text|application)\/javascript$|^module$/i.test(e.type):0))d=1})});if(d)return;function f(){setTimeout(function(){s.classList.contains("is-js")||s.classList.add("is-static")},1500)}"complete"===document.readyState?f():addEventListener("load",f)})((document.currentScript||{}).previousElementSibling);' );
