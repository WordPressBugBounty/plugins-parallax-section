<?php
/**
 * Plugin Name: Parallax Section Block – Add Parallax Scrolling Effects to Sections
 * Description: Makes background element scrolls slower than foreground content.
 * Version: 2.6.0
 * Requires at least: 6.5
 * Requires PHP: 7.1
 * Author: bPlugins
 * Author URI: https://bplugins.com
 * License: GPLv3 or later
 * License URI: https://www.gnu.org/licenses/gpl-3.0.html
 * Text Domain: parallax-section
 */

// ABS PATH
if ( !defined( 'ABSPATH' ) ) { exit; }

// Parallax Section Pro is a separate plugin (repo: parallax-section-pro). When it
// is active it loads first (WordPress loads parallax-section-pro/ before
// parallax-section/), defines ps_fs() and takes over: this free copy steps aside
// instead of loading twice. Pro contains everything this plugin does, so saved
// content keeps working.
if ( function_exists( 'ps_fs' ) ) {
	ps_fs()->set_basename( false, __FILE__ );
} else {
define( 'PSB_VERSION', isset( $_SERVER['HTTP_HOST'] ) && 'localhost' === sanitize_text_field( wp_unslash( $_SERVER['HTTP_HOST'] ) ) ? time() : '2.6.0' );
define( 'PSB_DIR_URL', plugin_dir_url( __FILE__ ) );
define( 'PSB_DIR_PATH', plugin_dir_path( __FILE__ ) );

require_once PSB_DIR_PATH . 'includes/fs-lite.php';

	// ... Your plugin's main file logic ...
require_once PSB_DIR_PATH . 'includes/GetCSS.php';

if( !class_exists( 'PSBPlugin' ) ){
	class PSBPlugin{
		function __construct(){
			add_action( 'init', [ $this, 'onInit' ] );
			add_action('enqueue_block_editor_assets', [$this, "enqueueBlockEditorAssets"]);
			add_filter( 'default_title', [$this, 'defaultTitle'], 10, 2 );
			add_filter( 'default_content', [$this, 'defaultContent'], 10, 2 );
			add_filter( 'block_categories_all', [ $this, 'registerBlockCategory' ], 10, 2 );
			add_filter( 'register_block_type_args', [ $this, 'addLayerAttribute' ] );
		}

		/**
		 * Register the "Parallax Sections" block category so every psb/* block
		 * groups under it in the editor inserter. Each block points at this via
		 * its block.json `"category": "parallax-sections"`.
		 */
		function registerBlockCategory( $categories, $context ) {
			foreach ( $categories as $cat ) {
				if ( isset( $cat['slug'] ) && 'parallax-sections' === $cat['slug'] ) {
					return $categories; // already registered
				}
			}
			return array_merge(
				[
					[
						'slug'  => 'parallax-sections',
						'title' => __( 'Parallax Sections', 'parallax-section' ),
						'icon'  => null,
					],
				],
				$categories
			);
		}

		// "Create page" link from the dashboard (post-new.php?post_type=page&title=…&content=…&nonce=…).
		function isCreatePageRequest( $post ) {
			if ( 'page' !== $post->post_type || ! isset( $_GET['nonce'] ) ) {
				return false;
			}
			return (bool) wp_verify_nonce( sanitize_text_field( wp_unslash( $_GET['nonce'] ) ), 'psbCreatePage' );
		}

		function defaultTitle( $title, $post ) {
			if ( $this->isCreatePageRequest( $post ) && isset( $_GET['title'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- verified in isCreatePageRequest()
				return sanitize_text_field( wp_unslash( $_GET['title'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			}
			return $title;
		}

		function defaultContent( $content, $post ) {
			if ( $this->isCreatePageRequest( $post ) && isset( $_GET['content'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- verified in isCreatePageRequest()
				return wp_kses_post( wp_unslash( $_GET['content'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			}
			return $content;
		}

		// Parallax Layers stores each inner block's layer settings in a
		// `psbLayer` attribute (see src/blocks/parallax-layers/layerControls.js).
		// Declare it for every block so server-rendered blocks accept it.
		function addLayerAttribute( $args ) {
			if ( ! isset( $args['attributes'] ) || ! is_array( $args['attributes'] ) ) {
				$args['attributes'] = [];
			}
			if ( ! isset( $args['attributes']['psbLayer'] ) ) {
				$args['attributes']['psbLayer'] = [ 'type' => 'object' ];
			}
			return $args;
		}

		/**
		 * Editor data for the block: where the "Parallax Section Pro" link in the
		 * theme note points (a block saved with a Pro theme shows that note), and
		 * the plugin URL for the bundled default background image
		 * (src/utils/defaultBackground.js).
		 */
		function enqueueBlockEditorAssets() {
			wp_add_inline_script(
				'psb-parallax-editor-script',
				'window.psbEditor = ' . wp_json_encode( [
					'pluginUrl' => PSB_DIR_URL,
					'proUrl' => current_user_can( 'manage_options' )
						? admin_url( 'edit.php?post_type=parallax-section&page=parallax-section-dashboard#/pricing' )
						: 'https://bplugins.com/products/parallax-section/pricing/',
				] ) . ';',
				'before'
			);
		}

		function onInit(){
			$disabled = class_exists( 'PSB_DisabledBlocks' ) ? PSB_DisabledBlocks::get() : [];

			// Core block — always available (marked "required" in the dashboard).
			register_block_type( __DIR__ . '/build' );

			// Free effect blocks — available to everyone, can be switched off
			// from the dashboard Blocks page.
			foreach ( [ 'parallax-layers' ] as $slug ) {
				if ( ! in_array( 'psb/' . $slug, $disabled, true ) ) {
					register_block_type( __DIR__ . '/build/blocks/' . $slug );
				}
			}

			// The Pro blocks are in Parallax Section Pro, a separate plugin.
			// None of their code is in this one.
		}
	}
	new PSBPlugin();
}

// "Help & Demos" and, during the sale, a short sale link beside Deactivate on
// the Plugins screen. Plain WordPress link styling (wordpress.org Guideline 11).
add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), function( $links ) {
	if ( current_user_can( 'manage_options' ) ) {
		$links[] = '<a href="' . esc_url( admin_url( 'edit.php?post_type=parallax-section&page=parallax-section-dashboard#/welcome' ) ) . '">' . esc_html__( 'Help & Demos', 'parallax-section' ) . '</a>';

		// Black Friday: opens the in-admin sale page (includes/Deal.php) while the sale runs on a free site.
		if ( class_exists( '\PSB\Admin\Deal' ) && \PSB\Admin\Deal::isActive() ) {
			$links['bfcm-deal'] = sprintf(
				'<a href="%s">%s</a>',
				esc_url( \PSB\Admin\Deal::url() ),
				esc_html(
					sprintf(
						/* translators: %s: The discount, e.g. "45%" or "up to 60%". */
						__( 'Save %s on Pro', 'parallax-section' ),
						\PSB\Admin\Deal::offText()
					)
				)
			);
		}
	}
	return $links;
} );

// Shortcode generator: a locked single-block CPT that outputs a reusable
// [parallax_section id=N] shortcode (mirrors the Video Player Block architecture).
require_once PSB_DIR_PATH . 'includes/PostType.php';
require_once PSB_DIR_PATH . 'includes/ShortCode.php';
require_once PSB_DIR_PATH . 'includes/CustomColumn.php';
require_once PSB_DIR_PATH . 'includes/Enqueue.php';
require_once PSB_DIR_PATH . 'includes/DisabledBlocks.php';

new PSB_PostType();
new PSB_ShortCode();
new PSB_CustomColumn();
new PSB_Enqueue();
new PSB_DisabledBlocks();

// Black Friday sale page (bpl-tools DealPage). Holds the sale facts the campaign card and the plugins-page link read.
require_once PSB_DIR_PATH . 'includes/Deal.php';
require_once PSB_DIR_PATH . 'includes/BFCMCamping.php';

// Inside the else: when Pro has taken over, the code above is skipped and
// Pro loads its own copies of these files.
require_once PSB_DIR_PATH . 'includes/Menu.php';
}



