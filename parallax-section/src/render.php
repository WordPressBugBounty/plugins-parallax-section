<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }

$prefix = 'psbParallaxSection';
$id = wp_unique_id( "$prefix-" );

use PSB\GetCSS as GetCSS;

// The bundled default background image: view.js redraws the styles from
// data-attributes, so it needs the real URL, not the block.json marker.
if ( isset( $attributes['background']['image']['url'] ) ) {
	$attributes['background']['image']['url'] = GetCSS::bgUrl( $attributes['background']['image']['url'] );
}

// Every value that goes into the CSS below is cleaned by GetCSS (no ; { } < > "),
// so a setting cannot end its declaration or the <style> element.
$minHeight     = GetCSS::val( $attributes['minHeight'] ?? '' );
$verticalAlign = GetCSS::val( $attributes['verticalAlign'] ?? '' );
$textAlign     = GetCSS::val( $attributes['textAlign'] ?? '' );
$speed         = $attributes['speed'] ?? '';

// Styles
$bgCSS = GetCSS::getBackgroundCSS( $attributes['background'] ?? [] );
$paddingCSS = GetCSS::getSpaceCSS( $attributes['padding'] ?? [] );

$mainSl = "#$id";
// Default effect: the 1920px-tall background layer must stay inside the section
// from the first paint (before view.js runs), not spill over the page.
// The free plugin has only the Default theme: a block saved with a theme from
// Parallax Section Pro is drawn as Default too, and its saved theme is kept
// (same rule as src/utils/theme.js).
$clipCSS = 'position: relative; overflow: hidden;';
$styles = "
  $mainSl{
    min-height: $minHeight;
    $clipCSS
  }
  $mainSl .psbParallaxSection{
    justify-content: $verticalAlign;
    text-align: $textAlign;
    min-height: $minHeight;
    padding: $paddingCSS;
  }
  $mainSl .psbParallaxImg{
    $bgCSS
  }
";

?>
<div
	<?php // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- get_block_wrapper_attributes() is properly escaped ?>
	<?php echo get_block_wrapper_attributes(); ?>
	id='<?php echo esc_attr( $id ); ?>'
	data-attributes='<?php echo( esc_attr( wp_json_encode( $attributes) ) ); ?>'
>
  <style>
    <?php
    // CSS, not HTML: esc_html() would turn the quotes and & in url("…") into
    // entities and break the image. The values are cleaned above; stripping
    // tags as well keeps </style> out (the same as core's Additional CSS).
    // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
    echo wp_strip_all_tags( $styles );
    ?>
  </style>

  <div class='psbParallaxImg' data-speed='<?php echo esc_attr( $speed ) ?>'></div>

  <div class='psbParallaxSection'>
    <?php // One wrapper inside the flex column (as in the editor), so the blocks' margins collapse normally instead of doubling. ?>
    <div class='psbParallaxSection__content'>
    <?php
    // $content is the inner blocks, already rendered (and filtered when saved) by
    // WordPress — print it as is, like core container blocks do. Running it through
    // wp_kses() again stripped SVG (social icons), form fields, video sources, etc.
    // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
    echo $content;
    ?>
    </div>
  </div>
</div>